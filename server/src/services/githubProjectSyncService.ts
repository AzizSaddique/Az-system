import { env } from '../config/env.js';
import { ProjectRecord, ThumbnailSource } from '../models/Project.js';
import { ProjectStore, projectStore } from './projectStore.js';
import {
  GitHubRepoInput,
  RepoAiAnalyzerService,
  repoAiAnalyzerService,
  toProjectSlug,
} from './repoAnalyzer.js';
import {
  FetchBinaryFn,
  inspectRepositoryVisuals,
} from './repoAssetInspector.js';
import {
  ThumbnailGeneratorService,
  thumbnailGeneratorService,
} from './thumbnailGeneratorService.js';
import { processToResponsiveThumbnails } from './thumbnailImageProcessor.js';

export type SyncTriggerSource = 'manual' | 'startup' | 'scheduled' | 'webhook' | 'lazy';

export interface SyncOptions {
  forceRegenerateAi?: boolean;
  forceRefreshMetadata?: boolean;
  repos?: string[];
  trigger?: SyncTriggerSource;
}

export interface SyncedRepoOutcome {
  slug: string;
  repoFullName: string;
  source: ThumbnailSource;
  action: 'reused' | 'manual_locked' | 'repo_visual' | 'ai_generated' | 'fallback';
}

export interface SyncSummary {
  totalDiscovered: number;
  processed: number;
  added: number;
  updated: number;
  skipped: number;
  removed: number;
  repoVisuals: number;
  aiGenerated: number;
  fallbackGenerated: number;
  reused: number;
  skippedManual: number;
  skippedRateLimited?: boolean;
  trigger?: SyncTriggerSource;
  errors: Array<{ repo: string; message: string }>;
  outcomes: SyncedRepoOutcome[];
  startedAt: string;
  finishedAt: string;
}

export interface SyncRuntimeState {
  status: 'idle' | 'syncing' | 'completed' | 'error';
  lastSyncedAt?: string;
  lastError?: string;
  lastSummary?: SyncSummary;
  schedulerActive?: boolean;
  syncIntervalMs?: number | null;
  rateLimitResetAt?: string;
}

export class GitHubRateLimitError extends Error {
  public readonly isRateLimit = true;
  public readonly resetAtMs?: number;

  constructor(message: string, resetAtMs?: number) {
    super(message);
    this.name = 'GitHubRateLimitError';
    this.resetAtMs = resetAtMs;
  }
}

export interface GithubFetcher {
  listUserRepos: (username: string) => Promise<{
    repos: GitHubRepoInput[];
    rateLimitRemaining: number;
  }>;
  fetchSingleRepo?: (
    owner: string,
    repo: string
  ) => Promise<{
    repo: GitHubRepoInput | null;
    rateLimitRemaining: number;
  }>;
  fetchReadme: (owner: string, repo: string, defaultBranch: string) => Promise<string>;
  fetchTreePaths: (
    owner: string,
    repo: string,
    defaultBranch: string
  ) => Promise<{ paths: string[]; rateLimitRemaining: number }>;
  fetchBinary?: FetchBinaryFn;
}

const buildGitHubHeaders = (accept = 'application/vnd.github+json'): Record<string, string> => {
  const headers: Record<string, string> = {
    'User-Agent': 'stitch-portfolio-sync',
    Accept: accept,
  };
  if (env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  }
  return headers;
};

const parseRateLimitHeaders = (headers: Headers): {
  rateLimitRemaining: number;
  resetAtMs?: number;
} => {
  const remainingHeader = headers.get('x-ratelimit-remaining');
  const resetHeader = headers.get('x-ratelimit-reset');
  const rateLimitRemaining = remainingHeader !== null ? Number(remainingHeader) : 60;
  const parsedResetSec = resetHeader !== null ? Number(resetHeader) : NaN;
  const resetAtMs =
    Number.isFinite(parsedResetSec) && parsedResetSec > 0 ? parsedResetSec * 1000 : undefined;
  return { rateLimitRemaining, resetAtMs };
};

const userReposEtagCache = new Map<string, { etag: string; repos: GitHubRepoInput[] }>();

const defaultGithubFetcher: GithubFetcher = {
  listUserRepos: async (username: string) => {
    const cacheKey = username.trim().toLowerCase();
    const cached = userReposEtagCache.get(cacheKey);
    const headers = buildGitHubHeaders();
    if (cached?.etag) {
      headers['If-None-Match'] = cached.etag;
    }

    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`,
      {
        headers,
        signal: AbortSignal.timeout(10000),
      }
    );

    const { rateLimitRemaining, resetAtMs } = parseRateLimitHeaders(res.headers);

    if (res.status === 304 && cached) {
      return { repos: cached.repos, rateLimitRemaining };
    }

    if (!res.ok) {
      if ((res.status === 403 && rateLimitRemaining === 0) || res.status === 429) {
        throw new GitHubRateLimitError(
          env.GITHUB_TOKEN
            ? `GitHub API rate limit reached (HTTP ${res.status}).`
            : 'GitHub API unauthenticated rate limit reached (HTTP 403). Configure GITHUB_TOKEN for 5,000 requests/hour.',
          resetAtMs
        );
      }
      throw new Error(`GitHub repos API returned HTTP ${res.status}`);
    }

    const data = await res.json();
    if (!Array.isArray(data)) {
      throw new Error('Unexpected response format from GitHub repos API');
    }

    const repos = data as GitHubRepoInput[];
    const etag = res.headers.get('etag');
    if (etag) {
      userReposEtagCache.set(cacheKey, { etag, repos });
    }

    return { repos, rateLimitRemaining };
  },

  fetchSingleRepo: async (owner: string, repo: string) => {
    const res = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      {
        headers: buildGitHubHeaders(),
        signal: AbortSignal.timeout(10000),
      }
    );

    const { rateLimitRemaining, resetAtMs } = parseRateLimitHeaders(res.headers);

    if (res.status === 404) {
      return { repo: null, rateLimitRemaining };
    }

    if (!res.ok) {
      if ((res.status === 403 && rateLimitRemaining === 0) || res.status === 429) {
        throw new GitHubRateLimitError(
          `GitHub API rate limit reached while fetching ${owner}/${repo} (HTTP ${res.status}).`,
          resetAtMs
        );
      }
      throw new Error(`GitHub repo detail API returned HTTP ${res.status}`);
    }

    const data = (await res.json()) as GitHubRepoInput;
    return { repo: data, rateLimitRemaining };
  },

  fetchReadme: async (owner: string, repo: string, defaultBranch: string) => {
    const candidates = ['README.md', 'readme.md', 'Readme.md'];
    for (const fileName of candidates) {
      try {
        const res = await fetch(
          `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(defaultBranch)}/${fileName}`,
          {
            headers: { 'User-Agent': 'stitch-portfolio-sync' },
            signal: AbortSignal.timeout(6000),
          }
        );
        if (res.ok) {
          return await res.text();
        }
      } catch {
        // Try next candidate
      }
    }
    return '';
  },

  fetchTreePaths: async (owner: string, repo: string, defaultBranch: string) => {
    const res = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`,
      {
        headers: buildGitHubHeaders(),
        signal: AbortSignal.timeout(8000),
      }
    );
    const { rateLimitRemaining } = parseRateLimitHeaders(res.headers);

    if (!res.ok) {
      return { paths: [], rateLimitRemaining };
    }

    const data = (await res.json()) as { tree?: Array<{ path?: string; type?: string }> };
    const paths = (data.tree || [])
      .filter((item) => item.type === 'blob' && typeof item.path === 'string')
      .map((item) => item.path as string);

    return { paths, rateLimitRemaining };
  },
};

const runWithConcurrency = async <T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> => {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, Math.max(1, items.length)) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      await worker(items[idx]);
    }
  });
  await Promise.all(runners);
};

const isRateLimitError = (err: unknown): { matched: boolean; resetAtMs?: number } => {
  if (err instanceof GitHubRateLimitError) {
    return { matched: true, resetAtMs: err.resetAtMs };
  }
  if (err && typeof err === 'object') {
    const maybe = err as { isRateLimit?: boolean; resetAtMs?: number; message?: string };
    if (maybe.isRateLimit) {
      return { matched: true, resetAtMs: maybe.resetAtMs };
    }
    const msg = typeof maybe.message === 'string' ? maybe.message : '';
    if (/rate limit|HTTP 429|\b403\b.*rate/i.test(msg)) {
      return { matched: true, resetAtMs: maybe.resetAtMs };
    }
  }
  return { matched: false };
};

interface PendingSyncBatch {
  fullSync: boolean;
  repos: Set<string>;
  forceRegenerateAi: boolean;
  forceRefreshMetadata: boolean;
  trigger: SyncTriggerSource;
  promise: Promise<SyncSummary>;
  resolve: (summary: SyncSummary) => void;
  reject: (err: unknown) => void;
}

export class GithubProjectSyncService {
  private store: ProjectStore;
  private generator: ThumbnailGeneratorService;
  private fetcher: GithubFetcher;
  private analyzer: RepoAiAnalyzerService;
  private defaultRateLimitCooldownMs: number;

  private activeSyncPromise: Promise<SyncSummary> | null = null;
  private activeRunOptions: SyncOptions | null = null;
  private pendingBatch: PendingSyncBatch | null = null;

  private schedulerTimer: ReturnType<typeof setInterval> | null = null;
  private schedulerIntervalMs: number | null = null;
  private rateLimitResetAtMs = 0;

  private state: SyncRuntimeState = { status: 'idle' };

  constructor(deps?: {
    store?: ProjectStore;
    generator?: ThumbnailGeneratorService;
    fetcher?: GithubFetcher;
    analyzer?: RepoAiAnalyzerService;
    defaultRateLimitCooldownMs?: number;
  }) {
    this.store = deps?.store || projectStore;
    this.generator = deps?.generator || thumbnailGeneratorService;
    this.fetcher = deps?.fetcher || defaultGithubFetcher;
    this.analyzer = deps?.analyzer || repoAiAnalyzerService;
    this.defaultRateLimitCooldownMs = deps?.defaultRateLimitCooldownMs ?? 15 * 60 * 1000;
  }

  public setDependencies(deps: {
    store?: ProjectStore;
    generator?: ThumbnailGeneratorService;
    fetcher?: GithubFetcher;
    analyzer?: RepoAiAnalyzerService;
  }): void {
    if (deps.store) this.store = deps.store;
    if (deps.generator) this.generator = deps.generator;
    if (deps.fetcher) this.fetcher = deps.fetcher;
    if (deps.analyzer) this.analyzer = deps.analyzer;
  }

  public isRateLimited(): boolean {
    return Date.now() < this.rateLimitResetAtMs;
  }

  public clearRateLimitCooldown(): void {
    this.rateLimitResetAtMs = 0;
  }

  public isSchedulerRunning(): boolean {
    return this.schedulerTimer !== null;
  }

  public startScheduler(options?: { intervalMs?: number; runOnStartup?: boolean }): void {
    this.stopScheduler();

    const rawInterval = options?.intervalMs ?? env.GITHUB_SYNC_INTERVAL_MS;
    const intervalMs = Number.isFinite(rawInterval) && rawInterval > 0 ? rawInterval : 60 * 60 * 1000;
    const runOnStartup = options?.runOnStartup !== false;

    this.schedulerIntervalMs = intervalMs;

    if (runOnStartup && !this.isRateLimited()) {
      this.triggerBackgroundSync({ trigger: 'startup' });
    }

    this.schedulerTimer = setInterval(() => {
      if (!this.isRateLimited()) {
        this.triggerBackgroundSync({ trigger: 'scheduled' });
      }
    }, intervalMs);

    // Ensure background timer never blocks graceful Node.js process exit
    this.schedulerTimer.unref?.();
  }

  public stopScheduler(): void {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.schedulerIntervalMs = null;
  }

  public getStatus(): SyncRuntimeState {
    return {
      ...this.state,
      schedulerActive: this.isSchedulerRunning(),
      syncIntervalMs: this.schedulerIntervalMs,
      rateLimitResetAt: this.isRateLimited()
        ? new Date(this.rateLimitResetAtMs).toISOString()
        : undefined,
    };
  }

  public shouldAutoSync(projects?: ProjectRecord[], maxAgeMs: number = 60 * 60 * 1000): boolean {
    if (this.state.status === 'syncing' || this.activeSyncPromise !== null) return false;
    if (this.isRateLimited()) return false;
    if (this.state.lastSyncedAt) {
      const elapsed = Date.now() - Date.parse(this.state.lastSyncedAt);
      return Number.isNaN(elapsed) || elapsed > maxAgeMs;
    }
    if (projects && projects.length > 0) {
      const latestMs = projects.reduce((acc, p) => {
        const syncedMs = p.githubMeta?.lastSyncedAt ? Date.parse(p.githubMeta.lastSyncedAt) : 0;
        return Number.isFinite(syncedMs) && syncedMs > acc ? syncedMs : acc;
      }, 0);
      if (latestMs > 0) {
        return Date.now() - latestMs > maxAgeMs;
      }
    }
    return true;
  }

  public triggerBackgroundSync(options: SyncOptions = {}): void {
    const trigger = options.trigger || 'lazy';
    if (
      (trigger === 'scheduled' || trigger === 'startup' || trigger === 'lazy') &&
      this.isRateLimited()
    ) {
      return;
    }

    void this.enqueueSync({ ...options, trigger }).catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[GithubSync] Background sync (${trigger}) finished with error: ${msg}`);
    });
  }

  public async enqueueSync(options: SyncOptions = {}): Promise<SyncSummary> {
    if (!this.activeSyncPromise) {
      return this.startSingleFlightRun(options);
    }

    // If an identical or broader full sync is already running with matching flags,
    // attach to the active promise instead of scheduling a redundant back-to-back full run.
    const activeIsFullSync = !this.activeRunOptions?.repos || this.activeRunOptions.repos.length === 0;
    const incomingIsFullSync = !options.repos || options.repos.length === 0;
    const incomingNeedsStrongerFlags =
      (Boolean(options.forceRegenerateAi) && !this.activeRunOptions?.forceRegenerateAi) ||
      (Boolean(options.forceRefreshMetadata) && !this.activeRunOptions?.forceRefreshMetadata);

    if (activeIsFullSync && incomingIsFullSync && !incomingNeedsStrongerFlags) {
      return this.activeSyncPromise;
    }

    // Coalesce incoming sync request into a single pending follow-up batch
    if (!this.pendingBatch) {
      let resolveFn!: (summary: SyncSummary) => void;
      let rejectFn!: (err: unknown) => void;
      const promise = new Promise<SyncSummary>((resolve, reject) => {
        resolveFn = resolve;
        rejectFn = reject;
      });

      this.pendingBatch = {
        fullSync: incomingIsFullSync,
        repos: new Set(
          (options.repos || []).map((r) => r.trim()).filter(Boolean)
        ),
        forceRegenerateAi: Boolean(options.forceRegenerateAi),
        forceRefreshMetadata: Boolean(options.forceRefreshMetadata),
        trigger: options.trigger || 'manual',
        promise,
        resolve: resolveFn,
        reject: rejectFn,
      };
    } else {
      if (incomingIsFullSync) {
        this.pendingBatch.fullSync = true;
      } else if (options.repos) {
        for (const r of options.repos) {
          const trimmed = r.trim();
          if (trimmed) this.pendingBatch.repos.add(trimmed);
        }
      }
      this.pendingBatch.forceRegenerateAi =
        this.pendingBatch.forceRegenerateAi || Boolean(options.forceRegenerateAi);
      this.pendingBatch.forceRefreshMetadata =
        this.pendingBatch.forceRefreshMetadata || Boolean(options.forceRefreshMetadata);
      if (options.trigger === 'webhook' || options.trigger === 'manual') {
        this.pendingBatch.trigger = options.trigger;
      }
    }

    return this.pendingBatch.promise;
  }

  public async syncAllRepositories(options: SyncOptions = {}): Promise<SyncSummary> {
    return this.enqueueSync({
      ...options,
      trigger: options.trigger || 'manual',
    });
  }

  private startSingleFlightRun(options: SyncOptions): Promise<SyncSummary> {
    this.activeRunOptions = options;
    const runPromise = this.executeSync(options).finally(() => {
      if (this.pendingBatch) {
        const nextBatch = this.pendingBatch;
        this.pendingBatch = null;
        const nextOptions: SyncOptions = {
          repos: nextBatch.fullSync ? undefined : Array.from(nextBatch.repos),
          forceRegenerateAi: nextBatch.forceRegenerateAi,
          forceRefreshMetadata: nextBatch.forceRefreshMetadata,
          trigger: nextBatch.trigger,
        };
        this.startSingleFlightRun(nextOptions).then(nextBatch.resolve, nextBatch.reject);
      } else {
        this.activeSyncPromise = null;
        this.activeRunOptions = null;
      }
    });

    this.activeSyncPromise = runPromise;
    return runPromise;
  }

  private recordRateLimitBackoff(resetAtMs?: number): void {
    const now = Date.now();
    const maxCapMs = now + 65 * 60 * 1000;
    if (resetAtMs && Number.isFinite(resetAtMs) && resetAtMs > now) {
      this.rateLimitResetAtMs = Math.min(resetAtMs, maxCapMs);
    } else {
      this.rateLimitResetAtMs = Math.min(now + this.defaultRateLimitCooldownMs, maxCapMs);
    }
  }

  public async handleRepositoryRemoval(
    identifier: { githubId?: number; repoFullName?: string; slug?: string },
    trigger: SyncTriggerSource = 'webhook'
  ): Promise<boolean> {
    const removed = await this.store.removeNonCuratedProject(identifier);
    if (removed && env.NODE_ENV !== 'test') {
      console.info(
        `[GithubSync] Trigger=${trigger} removed non-curated project "${removed.slug}" (${removed.repoFullName || 'unknown'})`
      );
    }
    return Boolean(removed);
  }

  private async executeSync(options: SyncOptions): Promise<SyncSummary> {
    const startedAt = new Date().toISOString();
    const trigger = options.trigger || 'manual';

    if (
      (trigger === 'scheduled' || trigger === 'startup' || trigger === 'lazy') &&
      this.isRateLimited()
    ) {
      return {
        totalDiscovered: 0,
        processed: 0,
        added: 0,
        updated: 0,
        skipped: 0,
        removed: 0,
        repoVisuals: 0,
        aiGenerated: 0,
        fallbackGenerated: 0,
        reused: 0,
        skippedManual: 0,
        skippedRateLimited: true,
        trigger,
        errors: [],
        outcomes: [],
        startedAt,
        finishedAt: startedAt,
      };
    }

    this.state = {
      ...this.state,
      status: 'syncing',
      lastError: undefined,
    };

    const summary: SyncSummary = {
      totalDiscovered: 0,
      processed: 0,
      added: 0,
      updated: 0,
      skipped: 0,
      removed: 0,
      repoVisuals: 0,
      aiGenerated: 0,
      fallbackGenerated: 0,
      reused: 0,
      skippedManual: 0,
      trigger,
      errors: [],
      outcomes: [],
      startedAt,
      finishedAt: startedAt,
    };

    try {
      await this.store.ensureSeeded();

      const username = env.GITHUB_USERNAME || 'AzizSaddique';
      const excludedSet = new Set(
        (env.GITHUB_EXCLUDED_REPOS || username)
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      );
      excludedSet.add(username.toLowerCase());

      let rawRepos: GitHubRepoInput[] = [];
      let rateLimitRemaining = 60;

      // Optimization for targeted single-repo webhook syncs: query /repos/:owner/:repo directly
      // when supported by the fetcher, falling back to listUserRepos if unavailable or not found.
      if (
        options.repos &&
        options.repos.length === 1 &&
        this.fetcher.fetchSingleRepo &&
        !options.repos[0].includes('/')
      ) {
        const singleName = options.repos[0].trim();
        if (!excludedSet.has(singleName.toLowerCase())) {
          const singleRes = await this.fetcher.fetchSingleRepo(username, singleName);
          rateLimitRemaining = singleRes.rateLimitRemaining;
          if (singleRes.repo) {
            rawRepos = [singleRes.repo];
          }
        }
      }

      if (rawRepos.length === 0) {
        const listRes = await this.fetcher.listUserRepos(username);
        rawRepos = listRes.repos;
        rateLimitRemaining = listRes.rateLimitRemaining;
      }

      if (rateLimitRemaining <= 0) {
        this.recordRateLimitBackoff();
      }

      const targetFilter = options.repos
        ? new Set(options.repos.map((r) => r.trim().toLowerCase()))
        : null;

      const eligibleRepos = rawRepos.filter((repo) => {
        // Never import private repositories onto the public portfolio
        if (repo.private) return false;
        if (!env.GITHUB_INCLUDE_FORKS && repo.fork) return false;
        if (repo.archived) return false;
        if (excludedSet.has(repo.name.toLowerCase())) return false;
        if (targetFilter) {
          const slug = toProjectSlug(repo.name);
          return (
            targetFilter.has(repo.name.toLowerCase()) ||
            targetFilter.has(slug) ||
            targetFilter.has(repo.full_name.toLowerCase())
          );
        }
        return true;
      });

      summary.totalDiscovered = eligibleRepos.length;

      await runWithConcurrency(eligibleRepos, 2, async (repo) => {
        try {
          const owner = repo.owner?.login || username;
          const defaultBranch = repo.default_branch || 'main';
          const candidateSlug = toProjectSlug(repo.name);

          const existingById =
            typeof repo.id === 'number'
              ? await this.store.getProjectByGithubId(repo.id)
              : null;
          const existingByRepo =
            existingById || (await this.store.getProjectByRepoFullName(repo.full_name));
          const existing =
            existingByRepo || (await this.store.getProjectBySlug(candidateSlug));
          const slug = existing?.isCurated ? existing.slug : candidateSlug;
          const existingThumbSlug = existing?.slug || slug;
          const wasRenamed = Boolean(
            existing && !existing.isCurated && existing.slug !== candidateSlug
          );
          const nowIso = new Date().toISOString();

          const githubMeta = {
            owner,
            repo: repo.name,
            defaultBranch,
            language: repo.language ?? null,
            topics: repo.topics || [],
            stars: repo.stargazers_count || 0,
            forks: repo.forks_count || 0,
            pushedAt: repo.pushed_at,
            updatedAt: repo.updated_at,
            lastSyncedAt: nowIso,
          };

          // 1. Preserve curated projects intact (never overwrite curated copy or locked thumbnails)
          if (existing?.isCurated && (existing.thumbnail.isManual || existing.thumbnail.source === 'manual')) {
            await this.store.upsertSyncedProject({
              ...existing,
              githubId: repo.id,
              repoFullName: repo.full_name,
              repoUrl: existing.repoUrl || repo.html_url,
              githubMeta,
            });
            summary.processed++;
            summary.skippedManual++;
            summary.skipped++;
            summary.outcomes.push({
              slug,
              repoFullName: repo.full_name,
              source: 'manual',
              action: 'manual_locked',
            });
            return;
          }

          // Determine whether repository commits or metadata timestamps changed since last sync
          const repoPushedMs = repo.pushed_at ? Date.parse(repo.pushed_at) : 0;
          const prevPushedMs = existing?.githubMeta?.pushedAt
            ? Date.parse(existing.githubMeta.pushedAt)
            : 0;
          const pushedSame = Boolean(existing && repoPushedMs > 0 && repoPushedMs === prevPushedMs);

          const repoUpdatedMs = repo.updated_at ? Date.parse(repo.updated_at) : 0;
          const prevUpdatedMs = existing?.githubMeta?.updatedAt
            ? Date.parse(existing.githubMeta.updatedAt)
            : 0;
          const updatedSame =
            repoUpdatedMs > 0 && prevUpdatedMs > 0 ? repoUpdatedMs === prevUpdatedMs : true;

          const repoUnchanged =
            pushedSame && updatedSame && !wasRenamed && !options.forceRefreshMetadata;
          const isManualLocked = Boolean(
            existing && (existing.thumbnail.isManual || existing.thumbnail.source === 'manual')
          );

          // 2. Non-curated project with a manually locked thumbnail:
          //    - Fast-path skip when repository has not changed.
          //    - If repository changed (e.g. README / description edit), re-analyze metadata
          //      while strictly preserving the manually locked thumbnail.
          if (isManualLocked && existing) {
            if (repoUnchanged) {
              await this.store.upsertSyncedProject({
                ...existing,
                githubId: repo.id,
                repoFullName: repo.full_name,
                repoUrl: existing.repoUrl || repo.html_url,
                githubMeta,
              });
              summary.processed++;
              summary.skippedManual++;
              summary.skipped++;
              summary.outcomes.push({
                slug,
                repoFullName: repo.full_name,
                source: 'manual',
                action: 'manual_locked',
              });
              return;
            }

            const readmeText = await this.fetcher.fetchReadme(owner, repo.name, defaultBranch);
            let treePaths: string[] = [];
            if (rateLimitRemaining > 3 || Boolean(env.GITHUB_TOKEN)) {
              const treeResult = await this.fetcher.fetchTreePaths(owner, repo.name, defaultBranch);
              treePaths = treeResult.paths;
              rateLimitRemaining = treeResult.rateLimitRemaining;
            }
            const context = await this.analyzer.analyze(repo, readmeText, treePaths);

            await this.store.upsertSyncedProject({
              ...existing,
              githubId: repo.id,
              repoFullName: repo.full_name,
              title: context.title,
              subtitle: context.subtitle,
              category: context.category,
              domain: context.domain,
              period: context.period,
              summary: context.summary,
              fullDescription: context.fullDescription,
              tags: context.tags,
              metrics: context.metrics,
              highlights: context.highlights,
              demoUrl: context.demoUrl,
              repoUrl: context.repoUrl || existing.repoUrl,
              githubMeta,
            });
            summary.processed++;
            summary.skippedManual++;
            summary.updated++;
            summary.outcomes.push({
              slug,
              repoFullName: repo.full_name,
              source: 'manual',
              action: 'manual_locked',
            });
            return;
          }

          // 3. Check whether stored thumbnail & metadata can be reused with zero re-inspection / AI calls
          const hasStoredBinary = existing
            ? await this.store.hasStoredThumbnailBinary(existingThumbSlug)
            : false;
          const isStoredReusableSource = Boolean(
            existing &&
              ['repo_screenshot', 'repo_diagram', 'repo_asset', 'ai_generated', 'fallback'].includes(
                existing.thumbnail.source
              )
          );

          if (repoUnchanged && hasStoredBinary && isStoredReusableSource && !options.forceRegenerateAi) {
            await this.store.upsertSyncedProject({
              ...existing!,
              githubId: repo.id,
              repoFullName: repo.full_name,
              githubMeta,
            });
            summary.processed++;
            summary.reused++;
            summary.skipped++;
            summary.outcomes.push({
              slug,
              repoFullName: repo.full_name,
              source: existing!.thumbnail.source,
              action: 'reused',
            });
            return;
          }

          // 4. Repository is new or changed -> Fetch README & repository file tree and re-analyze
          const readmeText = await this.fetcher.fetchReadme(owner, repo.name, defaultBranch);
          let treePaths: string[] = [];
          if (rateLimitRemaining > 3 || Boolean(env.GITHUB_TOKEN)) {
            const treeResult = await this.fetcher.fetchTreePaths(owner, repo.name, defaultBranch);
            treePaths = treeResult.paths;
            rateLimitRemaining = treeResult.rateLimitRemaining;
          }

          const context = await this.analyzer.analyze(repo, readmeText, treePaths);
          const inspectedVisual = await inspectRepositoryVisuals({
            owner,
            repo: repo.name,
            defaultBranch,
            readmeText,
            treePaths,
            fetchBinary: this.fetcher.fetchBinary,
          });

          let finalThumbnail: ProjectRecord['thumbnail'];
          let action: SyncedRepoOutcome['action'];

          if (inspectedVisual) {
            // Priority 1: Genuine screenshot, hardware photo, or diagram from the repo
            const variants = await processToResponsiveThumbnails(inspectedVisual.buffer);
            await this.store.saveThumbnailVariants(slug, inspectedVisual.source, variants);
            const vTag = variants.w640.sha256.slice(0, 8);
            finalThumbnail = {
              url: `/api/projects/thumbnails/${slug}?w=640&v=${vTag}`,
              urlLarge: `/api/projects/thumbnails/${slug}?w=1280&v=${vTag}`,
              fallbackStaticUrl: `/images/projects/${slug}-640.webp`,
              source: inspectedVisual.source,
              isManual: false,
              alt: inspectedVisual.alt || `${context.title} visual`,
              width: 640,
              height: 360,
              aspectRatio: '16:9',
              originalRepoAssetUrl: inspectedVisual.originalUrl,
              storageKey: `${slug}:640w`,
              sha256: variants.w640.sha256,
              lastVerifiedAt: nowIso,
            };
            summary.repoVisuals++;
            action = 'repo_visual';
          } else if (
            existing &&
            ['ai_generated', 'fallback'].includes(existing.thumbnail.source) &&
            hasStoredBinary &&
            !options.forceRegenerateAi
          ) {
            // Reuse previously generated AI/fallback thumbnail while saving newly re-analyzed README metadata
            const vTag = existing.thumbnail.sha256 ? existing.thumbnail.sha256.slice(0, 8) : '';
            finalThumbnail = {
              ...existing.thumbnail,
              url: vTag
                ? `/api/projects/thumbnails/${slug}?w=640&v=${vTag}`
                : `/api/projects/thumbnails/${slug}?w=640`,
              urlLarge: vTag
                ? `/api/projects/thumbnails/${slug}?w=1280&v=${vTag}`
                : `/api/projects/thumbnails/${slug}?w=1280`,
              fallbackStaticUrl: `/images/projects/${slug}-640.webp`,
              storageKey: `${slug}:640w`,
              lastVerifiedAt: nowIso,
            };
            summary.reused++;
            action = 'reused';
          } else {
            // Priority 2: Generate conceptual dark cyber-industrial thumbnail via Gemini (or deterministic fallback)
            const generated = await this.generator.generateThumbnail(context);
            await this.store.saveThumbnailVariants(slug, generated.source, generated.variants);
            const vTag = generated.variants.w640.sha256.slice(0, 8);
            finalThumbnail = {
              url: `/api/projects/thumbnails/${slug}?w=640&v=${vTag}`,
              urlLarge: `/api/projects/thumbnails/${slug}?w=1280&v=${vTag}`,
              fallbackStaticUrl: `/images/projects/${slug}-640.webp`,
              source: generated.source,
              isManual: false,
              alt: `${context.title} conceptual engineering thumbnail`,
              width: 640,
              height: 360,
              aspectRatio: '16:9',
              storageKey: `${slug}:640w`,
              sha256: generated.variants.w640.sha256,
              promptHash: context.promptHash,
              generatedModel: generated.modelUsed,
              generatedAt: nowIso,
              lastVerifiedAt: nowIso,
            };
            if (generated.source === 'ai_generated') {
              summary.aiGenerated++;
              action = 'ai_generated';
            } else {
              summary.fallbackGenerated++;
              action = 'fallback';
            }
          }

          // Preserve curated text fields if a curated project ever unlocked its thumbnail
          const record: ProjectRecord = existing?.isCurated
            ? {
                ...existing,
                githubId: repo.id,
                repoFullName: repo.full_name,
                repoUrl: existing.repoUrl || context.repoUrl,
                imageUrl: finalThumbnail.url,
                thumbnail: finalThumbnail,
                githubMeta,
              }
            : {
                id: slug,
                slug,
                githubId: repo.id,
                repoFullName: repo.full_name,
                title: context.title,
                subtitle: context.subtitle,
                category: context.category,
                domain: context.domain,
                period: context.period,
                summary: context.summary,
                fullDescription: context.fullDescription,
                imageUrl: finalThumbnail.url,
                thumbnail: finalThumbnail,
                tags: context.tags,
                metrics: context.metrics,
                highlights: context.highlights,
                demoUrl: context.demoUrl,
                repoUrl: context.repoUrl,
                isCurated: false,
                displayOrder: existing?.displayOrder ?? 100,
                githubMeta,
              };

          await this.store.upsertSyncedProject(record);
          summary.processed++;
          if (existing) {
            summary.updated++;
          } else {
            summary.added++;
          }
          summary.outcomes.push({
            slug,
            repoFullName: repo.full_name,
            source: finalThumbnail.source,
            action,
          });
        } catch (err: unknown) {
          const rateCheck = isRateLimitError(err);
          if (rateCheck.matched) {
            this.recordRateLimitBackoff(rateCheck.resetAtMs);
          }
          const msg = err instanceof Error ? err.message : String(err);
          summary.errors.push({ repo: repo.full_name, message: msg });
        }
      });

      // Safe reconciliation of archived, deleted, or privatized non-curated repositories.
      // Runs ONLY after an unfiltered full sync with >0 upstream repos and zero errors.
      if (!options.repos && rawRepos.length > 0 && summary.errors.length === 0) {
        const eligibleIds = new Set<number>(
          eligibleRepos.map((r) => r.id).filter((id): id is number => typeof id === 'number')
        );
        const eligibleFullNames = new Set<string>(
          eligibleRepos.map((r) => r.full_name.toLowerCase())
        );
        const eligibleSlugs = new Set<string>(eligibleRepos.map((r) => toProjectSlug(r.name)));

        const currentProjects = await this.store.listProjects();
        for (const proj of currentProjects) {
          if (proj.isCurated) continue;
          const isGithubImported = Boolean(proj.githubId || proj.repoFullName);
          if (!isGithubImported) continue;

          const stillEligible =
            (typeof proj.githubId === 'number' && eligibleIds.has(proj.githubId)) ||
            (proj.repoFullName ? eligibleFullNames.has(proj.repoFullName.toLowerCase()) : false) ||
            eligibleSlugs.has(proj.slug);

          if (!stillEligible) {
            const removed = await this.store.removeNonCuratedProject({
              githubId: proj.githubId,
              repoFullName: proj.repoFullName,
              slug: proj.slug,
            });
            if (removed) {
              summary.removed++;
            }
          }
        }
      }

      summary.finishedAt = new Date().toISOString();
      this.state = {
        status: 'completed',
        lastSyncedAt: summary.finishedAt,
        lastSummary: summary,
      };
      if (env.NODE_ENV !== 'test') {
        console.info(
          `[GithubSync] Completed trigger=${trigger} at=${summary.finishedAt} fetched=${summary.totalDiscovered} added=${summary.added} updated=${summary.updated} skipped=${summary.skipped} removed=${summary.removed} errors=${summary.errors.length}`
        );
      }
      return summary;
    } catch (err: unknown) {
      const rateCheck = isRateLimitError(err);
      if (rateCheck.matched) {
        this.recordRateLimitBackoff(rateCheck.resetAtMs);
      }
      const msg = err instanceof Error ? err.message : String(err);
      summary.finishedAt = new Date().toISOString();
      summary.errors.push({ repo: '*', message: msg });
      this.state = {
        status: 'error',
        lastSyncedAt: this.state.lastSyncedAt,
        lastError: msg,
        lastSummary: summary,
      };
      if (env.NODE_ENV !== 'test') {
        console.warn(
          `[GithubSync] Failed trigger=${trigger} at=${summary.finishedAt} errors=${summary.errors.length} message="${msg}"`
        );
      }
      return summary;
    }
  }
}

export const githubProjectSyncService = new GithubProjectSyncService();
