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

export interface SyncOptions {
  forceRegenerateAi?: boolean;
  repos?: string[];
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
  repoVisuals: number;
  aiGenerated: number;
  fallbackGenerated: number;
  reused: number;
  skippedManual: number;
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
}

export interface GithubFetcher {
  listUserRepos: (username: string) => Promise<{
    repos: GitHubRepoInput[];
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

const defaultGithubFetcher: GithubFetcher = {
  listUserRepos: async (username: string) => {
    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`,
      {
        headers: buildGitHubHeaders(),
        signal: AbortSignal.timeout(10000),
      }
    );

    const remainingHeader = res.headers.get('x-ratelimit-remaining');
    const rateLimitRemaining = remainingHeader !== null ? Number(remainingHeader) : 60;

    if (!res.ok) {
      if (res.status === 403 && remainingHeader === '0') {
        throw new Error(
          'GitHub API unauthenticated rate limit reached (HTTP 403). Configure GITHUB_TOKEN for 5,000 requests/hour.'
        );
      }
      throw new Error(`GitHub repos API returned HTTP ${res.status}`);
    }

    const data = await res.json();
    if (!Array.isArray(data)) {
      throw new Error('Unexpected response format from GitHub repos API');
    }

    return { repos: data as GitHubRepoInput[], rateLimitRemaining };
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
    const remainingHeader = res.headers.get('x-ratelimit-remaining');
    const rateLimitRemaining = remainingHeader !== null ? Number(remainingHeader) : 60;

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

export class GithubProjectSyncService {
  private store: ProjectStore;
  private generator: ThumbnailGeneratorService;
  private fetcher: GithubFetcher;
  private analyzer: RepoAiAnalyzerService;
  private activeSyncPromise: Promise<SyncSummary> | null = null;
  private state: SyncRuntimeState = { status: 'idle' };

  constructor(deps?: {
    store?: ProjectStore;
    generator?: ThumbnailGeneratorService;
    fetcher?: GithubFetcher;
    analyzer?: RepoAiAnalyzerService;
  }) {
    this.store = deps?.store || projectStore;
    this.generator = deps?.generator || thumbnailGeneratorService;
    this.fetcher = deps?.fetcher || defaultGithubFetcher;
    this.analyzer = deps?.analyzer || repoAiAnalyzerService;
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

  public getStatus(): SyncRuntimeState {
    return { ...this.state };
  }

  public shouldAutoSync(projects?: ProjectRecord[], maxAgeMs: number = 60 * 60 * 1000): boolean {
    if (this.state.status === 'syncing') return false;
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
    if (this.activeSyncPromise) return;
    void this.syncAllRepositories(options).catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[GithubSync] Background sync finished with error: ${msg}`);
    });
  }

  public async syncAllRepositories(options: SyncOptions = {}): Promise<SyncSummary> {
    if (this.activeSyncPromise) {
      return this.activeSyncPromise;
    }

    this.activeSyncPromise = this.executeSync(options).finally(() => {
      this.activeSyncPromise = null;
    });
    return this.activeSyncPromise;
  }

  private async executeSync(options: SyncOptions): Promise<SyncSummary> {
    const startedAt = new Date().toISOString();
    this.state = {
      ...this.state,
      status: 'syncing',
      lastError: undefined,
    };

    const summary: SyncSummary = {
      totalDiscovered: 0,
      processed: 0,
      repoVisuals: 0,
      aiGenerated: 0,
      fallbackGenerated: 0,
      reused: 0,
      skippedManual: 0,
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

      const { repos: rawRepos, rateLimitRemaining: initialRemaining } =
        await this.fetcher.listUserRepos(username);

      let rateLimitRemaining = initialRemaining;
      const targetFilter = options.repos
        ? new Set(options.repos.map((r) => r.trim().toLowerCase()))
        : null;

      const eligibleRepos = rawRepos.filter((repo) => {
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

          const existingByRepo = await this.store.getProjectByRepoFullName(repo.full_name);
          const existing = existingByRepo || (await this.store.getProjectBySlug(candidateSlug));
          const slug = existing?.slug || candidateSlug;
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

          // 1. Strict manual thumbnail lock enforcement
          if (existing && (existing.thumbnail.isManual || existing.thumbnail.source === 'manual')) {
            await this.store.upsertSyncedProject({
              ...existing,
              githubId: repo.id,
              repoFullName: repo.full_name,
              repoUrl: existing.repoUrl || repo.html_url,
              githubMeta,
            });
            summary.processed++;
            summary.skippedManual++;
            summary.outcomes.push({
              slug,
              repoFullName: repo.full_name,
              source: 'manual',
              action: 'manual_locked',
            });
            return;
          }

          // 2. Check whether stored thumbnail can be reused with zero re-inspection / AI calls
          const repoPushedMs = repo.pushed_at ? Date.parse(repo.pushed_at) : 0;
          const prevPushedMs = existing?.githubMeta?.pushedAt
            ? Date.parse(existing.githubMeta.pushedAt)
            : 0;
          const repoUnchanged = Boolean(existing && repoPushedMs > 0 && repoPushedMs === prevPushedMs);
          const hasStoredBinary = existing
            ? await this.store.hasStoredThumbnailBinary(slug)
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
            summary.outcomes.push({
              slug,
              repoFullName: repo.full_name,
              source: existing!.thumbnail.source,
              action: 'reused',
            });
            return;
          }

          // 3. Fetch README & repository file tree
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
            existing.thumbnail.source === 'ai_generated' &&
            hasStoredBinary &&
            !options.forceRegenerateAi
          ) {
            // Reuse previously generated AI thumbnail even if repo commits changed
            finalThumbnail = {
              ...existing.thumbnail,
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

          const record: ProjectRecord = {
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
            isCurated: existing?.isCurated ?? false,
            displayOrder: existing?.displayOrder ?? 100,
            githubMeta,
          };

          await this.store.upsertSyncedProject(record);
          summary.processed++;
          summary.outcomes.push({
            slug,
            repoFullName: repo.full_name,
            source: finalThumbnail.source,
            action,
          });
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          summary.errors.push({ repo: repo.full_name, message: msg });
        }
      });

      summary.finishedAt = new Date().toISOString();
      this.state = {
        status: 'completed',
        lastSyncedAt: summary.finishedAt,
        lastSummary: summary,
      };
      return summary;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      summary.finishedAt = new Date().toISOString();
      summary.errors.push({ repo: '*', message: msg });
      this.state = {
        status: 'error',
        lastError: msg,
        lastSummary: summary,
      };
      return summary;
    }
  }
}

export const githubProjectSyncService = new GithubProjectSyncService();
