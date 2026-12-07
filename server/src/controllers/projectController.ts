import crypto from 'crypto';
import { Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { ThumbnailVariant } from '../models/ProjectThumbnail.js';
import {
  GithubProjectSyncService,
  githubProjectSyncService,
} from '../services/githubProjectSyncService.js';
import { ProjectStore, projectStore } from '../services/projectStore.js';
import { toProjectSlug } from '../services/repoAnalyzer.js';
import { isSafePublicHttpsUrl } from '../services/repoAssetInspector.js';
import { renderCyberSchematicSvg } from '../services/thumbnailImageProcessor.js';

const syncBodySchema = z.object({
  forceRegenerateAi: z.boolean().optional(),
  repos: z.array(z.string().trim().min(1).max(120)).max(50).optional(),
});

const isSafeManualImageRef = (val: string): boolean => {
  if (val.startsWith('/')) {
    return !val.startsWith('//') && !val.includes('..') && /^\/[a-zA-Z0-9._\-/]+$/.test(val);
  }
  return isSafePublicHttpsUrl(val);
};

const manualThumbnailSchema = z
  .object({
    imageUrl: z
      .string()
      .trim()
      .min(1, 'imageUrl is required')
      .max(1000)
      .refine(
        isSafeManualImageRef,
        'imageUrl must be a safe local relative path (/images/...) or a public https:// URL'
      )
      .optional(),
    urlLarge: z
      .string()
      .trim()
      .max(1000)
      .refine(
        isSafeManualImageRef,
        'urlLarge must be a safe local relative path (/images/...) or a public https:// URL'
      )
      .optional(),
    alt: z.string().trim().max(300).optional(),
    resetToAuto: z.boolean().optional(),
  })
  .refine((data) => data.resetToAuto === true || Boolean(data.imageUrl), {
    message: 'imageUrl is required unless resetToAuto is true',
    path: ['imageUrl'],
  });

const timingSafeMatch = (candidate: string, secret: string): boolean => {
  if (!candidate || !secret) return false;
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(secret, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

const isAuthorizedWrite = (req: Request): boolean => {
  const configuredSecret = env.SYNC_API_SECRET?.trim();
  if (!configuredSecret) {
    // In production, write endpoints require SYNC_API_SECRET to be configured
    return env.NODE_ENV !== 'production';
  }

  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const headerSecret =
    typeof req.headers['x-sync-secret'] === 'string'
      ? req.headers['x-sync-secret'].trim()
      : typeof req.headers['x-sync-key'] === 'string'
        ? req.headers['x-sync-key'].trim()
        : '';

  return (
    timingSafeMatch(bearerToken, configuredSecret) ||
    timingSafeMatch(headerSecret, configuredSecret)
  );
};

export const createProjectHandlers = (
  store: ProjectStore = projectStore,
  syncService: GithubProjectSyncService = githubProjectSyncService
) => {
  const listProjects = async (_req: Request, res: Response): Promise<void> => {
    try {
      const projects = await store.listProjects();
      const syncState = syncService.getStatus();

      if (env.AUTO_SYNC_ON_STARTUP && syncService.shouldAutoSync(projects)) {
        syncService.triggerBackgroundSync();
      }

      res.status(200).json({
        status: 'ok',
        syncStatus: syncState.status,
        lastSyncedAt: syncState.lastSyncedAt || null,
        projects,
      });
    } catch (err: unknown) {
      console.error('[ProjectController] Failed to list projects:', err);
      res.status(500).json({
        status: 'error',
        message: 'Unable to retrieve portfolio projects at this time.',
      });
    }
  };

  const getProjectBySlug = async (req: Request, res: Response): Promise<void> => {
    try {
      const slug = toProjectSlug(String(req.params.slug || ''));
      const project = await store.getProjectBySlug(slug);
      if (!project) {
        res.status(404).json({
          status: 'error',
          message: `Project "${slug}" was not found.`,
        });
        return;
      }
      res.status(200).json({
        status: 'ok',
        project,
      });
    } catch (err: unknown) {
      console.error('[ProjectController] Failed to retrieve project:', err);
      res.status(500).json({
        status: 'error',
        message: 'Unable to retrieve project details at this time.',
      });
    }
  };

  const getThumbnail = async (req: Request, res: Response): Promise<void> => {
    const rawSlug = String(req.params.slug || '');
    const slug = toProjectSlug(rawSlug);
    const widthParam = String(req.query.w || '640');
    const variant: ThumbnailVariant = widthParam === '1280' ? '1280w' : '640w';
    const hasVersionParam = typeof req.query.v === 'string' && req.query.v.trim().length > 0;

    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Access-Control-Allow-Origin', '*');

    try {
      const binary = await store.getThumbnailBinary(slug, variant);
      if (binary) {
        const etag = `"${binary.sha256}-${variant}"`;
        res.setHeader('Content-Type', binary.mimeType || 'image/webp');
        res.setHeader('ETag', etag);
        res.setHeader(
          'Cache-Control',
          hasVersionParam ? 'public, max-age=31536000, immutable' : 'public, max-age=3600'
        );
        if (req.headers['if-none-match'] === etag) {
          res.status(304).end();
          return;
        }
        res.status(200).send(binary.buffer);
        return;
      }

      const project = await store.getProjectBySlug(slug);
      const svg = renderCyberSchematicSvg({
        slug,
        title: project?.title || rawSlug || 'Engineering Project',
        category: project?.category || 'ENGINEERING SYSTEM',
        domain: project?.domain || 'software_engineering',
        tags: project?.tags || ['TypeScript', 'Systems'],
      });

      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.status(200).send(svg);
    } catch (err: unknown) {
      console.error('[ProjectController] Thumbnail lookup error:', err);
      const fallbackSvg = renderCyberSchematicSvg({
        slug,
        title: rawSlug || 'Engineering Project',
        category: 'ENGINEERING SYSTEM',
        domain: 'software_engineering',
        tags: [],
      });
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
      res.setHeader('Cache-Control', 'no-cache');
      res.status(200).send(fallbackSvg);
    }
  };

  const triggerSync = async (req: Request, res: Response): Promise<void> => {
    if (!isAuthorizedWrite(req)) {
      res.status(401).json({
        status: 'error',
        message: 'Unauthorized synchronization request.',
      });
      return;
    }

    const parsed = syncBodySchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({
        status: 'error',
        message: 'Invalid synchronization request payload.',
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const summary = await syncService.syncAllRepositories(parsed.data);
      const projects = await store.listProjects();
      res.status(200).json({
        status: 'ok',
        summary,
        projectsCount: projects.length,
      });
    } catch (err: unknown) {
      console.error('[ProjectController] Sync failed:', err);
      res.status(502).json({
        status: 'error',
        message: 'Repository synchronization failed due to an upstream error.',
      });
    }
  };

  const updateManualThumbnail = async (req: Request, res: Response): Promise<void> => {
    if (!isAuthorizedWrite(req)) {
      res.status(401).json({
        status: 'error',
        message: 'Unauthorized thumbnail update request.',
      });
      return;
    }

    const slug = toProjectSlug(String(req.params.slug || ''));
    const parsed = manualThumbnailSchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({
        status: 'error',
        message: 'Invalid manual thumbnail payload.',
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const updated = parsed.data.resetToAuto
        ? await store.clearManualThumbnailLock(slug)
        : await store.setManualThumbnail(slug, {
            imageUrl: parsed.data.imageUrl!,
            urlLarge: parsed.data.urlLarge,
            alt: parsed.data.alt,
          });
      if (!updated) {
        res.status(404).json({
          status: 'error',
          message: `Project "${slug}" was not found.`,
        });
        return;
      }

      res.status(200).json({
        status: 'ok',
        project: updated,
      });
    } catch (err: unknown) {
      console.error('[ProjectController] Manual thumbnail update failed:', err);
      res.status(500).json({
        status: 'error',
        message: 'Unable to update manual thumbnail selection.',
      });
    }
  };

  return {
    listProjects,
    getProjectBySlug,
    getThumbnail,
    triggerSync,
    updateManualThumbnail,
  };
};
