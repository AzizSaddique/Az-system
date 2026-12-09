import crypto from 'crypto';
import { Request, Response } from 'express';
import { env } from '../config/env.js';
import {
  GithubProjectSyncService,
  githubProjectSyncService,
} from '../services/githubProjectSyncService.js';
import { toProjectSlug } from '../services/repoAnalyzer.js';

const SIGNATURE_FORMAT_REGEX = /^sha256=[0-9a-f]{64}$/i;

/**
 * Verifies GitHub's X-Hub-Signature-256 header over the exact raw request bytes
 * using HMAC-SHA256 and constant-time comparison.
 */
export const verifyGitHubWebhookSignature = (
  rawBody: Buffer,
  signatureHeader: string | undefined,
  secret: string
): boolean => {
  const cleanSecret = secret.trim();
  if (!cleanSecret || !Buffer.isBuffer(rawBody) || !signatureHeader) {
    return false;
  }

  const candidate = signatureHeader.trim().toLowerCase();
  if (!SIGNATURE_FORMAT_REGEX.test(candidate)) {
    return false;
  }

  const expected =
    'sha256=' + crypto.createHmac('sha256', cleanSecret).update(rawBody).digest('hex').toLowerCase();

  const candidateBuf = Buffer.from(candidate, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (candidateBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
};

/**
 * Bounded in-memory deduplicator for X-GitHub-Delivery UUIDs to prevent
 * duplicate imports or redundant background syncs on webhook retries.
 */
export class DeliveryDeduplicator {
  private seen = new Map<string, number>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;

  constructor(ttlMs = 60 * 60 * 1000, maxEntries = 500) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
  }

  public hasSeen(deliveryId: string): boolean {
    const key = deliveryId.trim();
    if (!key) return false;
    this.evictExpired();
    const expiresAt = this.seen.get(key);
    if (expiresAt === undefined) return false;
    if (Date.now() > expiresAt) {
      this.seen.delete(key);
      return false;
    }
    return true;
  }

  public record(deliveryId: string): void {
    const key = deliveryId.trim();
    if (!key) return;
    this.evictExpired();
    if (this.seen.size >= this.maxEntries) {
      const oldestKey = this.seen.keys().next().value;
      if (oldestKey) {
        this.seen.delete(oldestKey);
      }
    }
    this.seen.set(key, Date.now() + this.ttlMs);
  }

  private evictExpired(): void {
    const now = Date.now();
    for (const [key, expiresAt] of this.seen.entries()) {
      if (now > expiresAt) {
        this.seen.delete(key);
      }
    }
  }
}

export interface GithubWebhookHandlerOptions {
  webhookSecret?: string;
  githubUsername?: string;
  excludedRepos?: string;
  includeForks?: boolean;
  deduplicator?: DeliveryDeduplicator;
}

interface GitHubWebhookRepoPayload {
  id?: number;
  name?: string;
  full_name?: string;
  private?: boolean;
  fork?: boolean;
  archived?: boolean;
  default_branch?: string;
  owner?: {
    login?: string;
    name?: string;
  };
}

interface GitHubWebhookPayload {
  action?: string;
  ref?: string;
  deleted?: boolean;
  repository?: GitHubWebhookRepoPayload;
}

const parseWebhookJsonPayload = (rawBody: Buffer, contentType: string | undefined): GitHubWebhookPayload => {
  const rawText = rawBody.toString('utf8');
  if (contentType && contentType.toLowerCase().includes('application/x-www-form-urlencoded')) {
    const params = new URLSearchParams(rawText);
    const encodedPayload = params.get('payload');
    if (!encodedPayload) {
      throw new Error('Missing "payload" field in urlencoded webhook body');
    }
    return JSON.parse(encodedPayload) as GitHubWebhookPayload;
  }
  return JSON.parse(rawText) as GitHubWebhookPayload;
};

const REPOSITORY_SYNC_ACTIONS = new Set([
  'created',
  'edited',
  'publicized',
  'renamed',
  'unarchived',
]);

const REPOSITORY_REMOVAL_ACTIONS = new Set([
  'deleted',
  'archived',
  'privatized',
]);

export const createGithubWebhookHandler = (
  syncService: GithubProjectSyncService = githubProjectSyncService,
  options?: GithubWebhookHandlerOptions
) => {
  const deduplicator = options?.deduplicator || new DeliveryDeduplicator();

  return (req: Request, res: Response): void => {
    const secret = (
      options?.webhookSecret !== undefined ? options.webhookSecret : env.GITHUB_WEBHOOK_SECRET
    ).trim();

    if (!secret) {
      res.status(503).json({
        status: 'error',
        message: 'GitHub webhook integration is not configured on this server.',
      });
      return;
    }

    const rawBody = Buffer.isBuffer(req.body) ? req.body : null;
    const signatureHeader =
      typeof req.headers['x-hub-signature-256'] === 'string'
        ? req.headers['x-hub-signature-256']
        : undefined;

    if (!rawBody || !verifyGitHubWebhookSignature(rawBody, signatureHeader, secret)) {
      res.status(401).json({
        status: 'error',
        message: 'Invalid or missing X-Hub-Signature-256 webhook signature.',
      });
      return;
    }

    const event =
      typeof req.headers['x-github-event'] === 'string'
        ? req.headers['x-github-event'].trim().toLowerCase()
        : '';

    if (!event) {
      res.status(400).json({
        status: 'error',
        message: 'Missing X-GitHub-Event header.',
      });
      return;
    }

    const deliveryId =
      typeof req.headers['x-github-delivery'] === 'string'
        ? req.headers['x-github-delivery'].trim()
        : '';

    if (deliveryId && deduplicator.hasSeen(deliveryId)) {
      res.status(200).json({
        status: 'ok',
        action: 'ignored_duplicate',
        deliveryId,
      });
      return;
    }

    let payload: GitHubWebhookPayload;
    try {
      payload = parseWebhookJsonPayload(rawBody, req.headers['content-type']);
    } catch {
      res.status(400).json({
        status: 'error',
        message: 'Malformed GitHub webhook payload.',
      });
      return;
    }

    if (deliveryId) {
      deduplicator.record(deliveryId);
    }

    if (event === 'ping') {
      res.status(200).json({
        status: 'ok',
        action: 'pong',
      });
      return;
    }

    if (event !== 'push' && event !== 'repository' && event !== 'release') {
      res.status(200).json({
        status: 'ok',
        action: 'ignored_event',
        event,
      });
      return;
    }

    const repo = payload.repository;
    const repoName = typeof repo?.name === 'string' ? repo.name.trim() : '';
    if (!repo || !repoName) {
      res.status(400).json({
        status: 'error',
        message: 'Webhook payload is missing repository metadata.',
      });
      return;
    }

    const targetUsername = (options?.githubUsername ?? env.GITHUB_USERNAME ?? 'AzizSaddique').trim();
    const ownerLogin = (repo.owner?.login || repo.owner?.name || '').trim();
    if (ownerLogin && ownerLogin.toLowerCase() !== targetUsername.toLowerCase()) {
      res.status(200).json({
        status: 'ok',
        action: 'ignored_owner',
        repo: repoName,
      });
      return;
    }

    const excludedSet = new Set(
      (options?.excludedRepos ?? env.GITHUB_EXCLUDED_REPOS ?? targetUsername)
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    );
    excludedSet.add(targetUsername.toLowerCase());

    if (excludedSet.has(repoName.toLowerCase())) {
      res.status(200).json({
        status: 'ok',
        action: 'ignored_excluded',
        repo: repoName,
      });
      return;
    }

    if (
      event === 'repository' &&
      REPOSITORY_REMOVAL_ACTIONS.has((payload.action || '').toLowerCase())
    ) {
      const action = (payload.action || '').toLowerCase();
      void syncService.handleRepositoryRemoval(
        {
          githubId: typeof repo.id === 'number' ? repo.id : undefined,
          repoFullName: repo.full_name,
          slug: toProjectSlug(repoName),
        },
        'webhook'
      );

      res.status(202).json({
        status: 'accepted',
        action: 'removal_queued',
        event: 'repository',
        repositoryAction: action,
        repo: repoName,
      });
      return;
    }

    if (repo.private === true) {
      res.status(200).json({
        status: 'ok',
        action: 'ignored_private',
        repo: repoName,
      });
      return;
    }

    const includeForks = options?.includeForks ?? env.GITHUB_INCLUDE_FORKS;
    if (repo.fork === true && !includeForks) {
      res.status(200).json({
        status: 'ok',
        action: 'ignored_fork',
        repo: repoName,
      });
      return;
    }

    if (event === 'push') {
      if (repo.archived === true) {
        res.status(200).json({
          status: 'ok',
          action: 'ignored_archived',
          repo: repoName,
        });
        return;
      }

      const defaultBranch = repo.default_branch || 'main';
      if (payload.ref && payload.ref !== `refs/heads/${defaultBranch}`) {
        res.status(200).json({
          status: 'ok',
          action: 'ignored_branch',
          ref: payload.ref,
          repo: repoName,
        });
        return;
      }

      if (payload.deleted === true) {
        res.status(200).json({
          status: 'ok',
          action: 'ignored_deleted_ref',
          repo: repoName,
        });
        return;
      }

      syncService.triggerBackgroundSync({
        repos: [repoName],
        forceRefreshMetadata: true,
        trigger: 'webhook',
      });

      res.status(202).json({
        status: 'accepted',
        action: 'sync_queued',
        event: 'push',
        repo: repoName,
      });
      return;
    }

    if (event === 'repository') {
      const action = (payload.action || '').toLowerCase();
      if (!REPOSITORY_SYNC_ACTIONS.has(action) || repo.archived === true) {
        res.status(200).json({
          status: 'ok',
          action: 'ignored_action',
          repositoryAction: action,
          repo: repoName,
        });
        return;
      }

      syncService.triggerBackgroundSync({
        repos: [repoName],
        forceRefreshMetadata: true,
        trigger: 'webhook',
      });

      res.status(202).json({
        status: 'accepted',
        action: 'sync_queued',
        event: 'repository',
        repositoryAction: action,
        repo: repoName,
      });
      return;
    }

    // event === 'release'
    const releaseAction = (payload.action || '').toLowerCase();
    if ((releaseAction !== 'published' && releaseAction !== 'edited') || repo.archived === true) {
      res.status(200).json({
        status: 'ok',
        action: 'ignored_action',
        releaseAction,
        repo: repoName,
      });
      return;
    }

    syncService.triggerBackgroundSync({
      repos: [repoName],
      forceRefreshMetadata: true,
      trigger: 'webhook',
    });

    res.status(202).json({
      status: 'accepted',
      action: 'sync_queued',
      event: 'release',
      releaseAction,
      repo: repoName,
    });
  };
};
