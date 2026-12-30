import fs from 'fs';
import path from 'path';
import { connectDatabase, isDatabaseConnected } from '../config/database.js';
import { CURATED_PROJECTS } from '../data/curatedProjects.js';
import {
  ProjectModel,
  ProjectRecord,
  ThumbnailSource,
} from '../models/Project.js';
import {
  ProjectThumbnailModel,
  ThumbnailVariant,
} from '../models/ProjectThumbnail.js';
import { normalizeTags } from './repoAnalyzer.js';

export interface ProcessedVariantBuffer {
  buffer: Buffer;
  width: number;
  height: number;
  sha256: string;
  sizeBytes: number;
}

export interface ThumbnailVariantsBundle {
  w640: ProcessedVariantBuffer;
  w1280: ProcessedVariantBuffer;
}

export interface StoredThumbnailBinary {
  buffer: Buffer;
  mimeType: string;
  sha256: string;
}

export interface ProjectStoreOptions {
  storageDir?: string;
  publicMirrorDir?: string | null;
}

const resolveDefaultStorageDir = (): string => {
  try {
    return path.resolve(__dirname, '../../data');
  } catch {
    return path.resolve(process.cwd(), 'data');
  }
};

const resolveDefaultPublicMirrorDir = (): string | null => {
  if (process.env.NODE_ENV === 'test') {
    return null;
  }
  try {
    return path.resolve(__dirname, '../../../public/images/projects');
  } catch {
    return null;
  }
};

const toIsoString = (value: unknown): string | undefined => {
  if (!value) return undefined;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') return value;
  return undefined;
};

const normalizeRecord = (raw: any): ProjectRecord => {
  const slug = String(raw.slug || raw.id || '').toLowerCase();
  const thumb = raw.thumbnail || {
    url: raw.imageUrl || '/images/workspaceImage.webp',
    source: 'fallback',
    isManual: false,
    alt: raw.title || slug,
    width: 640,
    height: 360,
    aspectRatio: '16:9',
  };

  return {
    id: raw.id || slug,
    slug,
    githubId: typeof raw.githubId === 'number' ? raw.githubId : undefined,
    repoFullName: raw.repoFullName || undefined,
    title: raw.title,
    subtitle: raw.subtitle || '',
    category: raw.category || 'SOFTWARE ENGINEERING',
    domain: raw.domain || 'software_engineering',
    badge: raw.badge || undefined,
    period: raw.period || 'Active',
    summary: raw.summary || '',
    fullDescription: raw.fullDescription || raw.summary || '',
    imageUrl: raw.imageUrl || thumb.url,
    thumbnail: {
      url: thumb.url || raw.imageUrl,
      urlLarge: thumb.urlLarge || undefined,
      fallbackStaticUrl: thumb.fallbackStaticUrl || undefined,
      source: (thumb.source || 'fallback') as ThumbnailSource,
      isManual: Boolean(thumb.isManual),
      alt: thumb.alt || raw.title || slug,
      width: Number(thumb.width) || 640,
      height: Number(thumb.height) || 360,
      aspectRatio: thumb.aspectRatio || '16:9',
      originalRepoAssetUrl: thumb.originalRepoAssetUrl || undefined,
      storageKey: thumb.storageKey || undefined,
      sha256: thumb.sha256 || undefined,
      promptHash: thumb.promptHash || undefined,
      generatedModel: thumb.generatedModel || undefined,
      generatedAt: toIsoString(thumb.generatedAt),
      lastVerifiedAt: toIsoString(thumb.lastVerifiedAt),
    },
    tags: Array.isArray(raw.tags)
      ? raw.isCurated
        ? raw.tags
        : normalizeTags(raw.tags, 8)
      : [],
    metrics: Array.isArray(raw.metrics) ? raw.metrics : [],
    highlights: Array.isArray(raw.highlights) ? raw.highlights : [],
    architectureDetails: Array.isArray(raw.architectureDetails) ? raw.architectureDetails : undefined,
    supervisor: raw.supervisor || undefined,
    institution: raw.institution || undefined,
    achievement: raw.achievement || undefined,
    hardwarePhotos: Array.isArray(raw.hardwarePhotos) ? raw.hardwarePhotos : undefined,
    appScreenshots: Array.isArray(raw.appScreenshots) ? raw.appScreenshots : undefined,
    awardPhotos: Array.isArray(raw.awardPhotos) ? raw.awardPhotos : undefined,
    demoUrl: raw.demoUrl || undefined,
    repoUrl: raw.repoUrl || undefined,
    isCurated: Boolean(raw.isCurated),
    displayOrder: typeof raw.displayOrder === 'number' ? raw.displayOrder : 100,
    githubMeta: raw.githubMeta
      ? {
          owner: raw.githubMeta.owner,
          repo: raw.githubMeta.repo,
          defaultBranch: raw.githubMeta.defaultBranch || 'main',
          language: raw.githubMeta.language ?? null,
          topics: Array.isArray(raw.githubMeta.topics) ? raw.githubMeta.topics : [],
          stars: Number(raw.githubMeta.stars) || 0,
          forks: Number(raw.githubMeta.forks) || 0,
          pushedAt: toIsoString(raw.githubMeta.pushedAt),
          updatedAt: toIsoString(raw.githubMeta.updatedAt),
          lastSyncedAt: toIsoString(raw.githubMeta.lastSyncedAt),
        }
      : undefined,
  };
};

const sortProjects = (projects: ProjectRecord[]): ProjectRecord[] => {
  return [...projects].sort((a, b) => {
    if (a.isCurated !== b.isCurated) return a.isCurated ? -1 : 1;
    if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder;
    const aPush = a.githubMeta?.pushedAt ? Date.parse(a.githubMeta.pushedAt) : 0;
    const bPush = b.githubMeta?.pushedAt ? Date.parse(b.githubMeta.pushedAt) : 0;
    if (bPush !== aPush) return bPush - aPush;
    return a.title.localeCompare(b.title);
  });
};

const buildCuratedMetadataFields = (curated: ProjectRecord) => ({
  title: curated.title,
  subtitle: curated.subtitle,
  category: curated.category,
  domain: curated.domain,
  badge: curated.badge,
  period: curated.period,
  summary: curated.summary,
  fullDescription: curated.fullDescription,
  tags: curated.tags,
  metrics: curated.metrics,
  highlights: curated.highlights,
  architectureDetails: curated.architectureDetails,
  supervisor: curated.supervisor,
  institution: curated.institution,
  achievement: curated.achievement,
  demoUrl: curated.demoUrl,
  repoUrl: curated.repoUrl,
  repoFullName: curated.repoFullName,
  displayOrder: curated.displayOrder,
  isCurated: true,
});

const mergeCuratedMetadata = (
  existing: ProjectRecord,
  curated: ProjectRecord
): { merged: ProjectRecord; changed: boolean } => {
  const metadata = buildCuratedMetadataFields(curated);
  const manualLocked = Boolean(existing.thumbnail.isManual || existing.thumbnail.source === 'manual');
  const merged = normalizeRecord({
    ...existing,
    ...metadata,
    githubId: existing.githubId,
    githubMeta: existing.githubMeta,
    imageUrl: manualLocked ? existing.imageUrl : curated.imageUrl,
    thumbnail: manualLocked ? existing.thumbnail : curated.thumbnail,
  });

  const comparableKeys: Array<keyof typeof metadata> = [
    'title',
    'subtitle',
    'category',
    'domain',
    'badge',
    'period',
    'summary',
    'fullDescription',
    'tags',
    'metrics',
    'highlights',
    'architectureDetails',
    'supervisor',
    'institution',
    'achievement',
    'demoUrl',
    'repoUrl',
    'repoFullName',
    'displayOrder',
    'isCurated',
  ];

  const changed = comparableKeys.some(
    (key) => JSON.stringify(existing[key]) !== JSON.stringify(merged[key])
  );

  return { merged, changed };
};

export class ProjectStore {
  private storageDir: string;
  private publicMirrorDir: string | null;
  private writeChain: Promise<void> = Promise.resolve();
  private seeded = false;

  constructor(options: ProjectStoreOptions = {}) {
    this.storageDir = options.storageDir || resolveDefaultStorageDir();
    this.publicMirrorDir =
      options.publicMirrorDir !== undefined
        ? options.publicMirrorDir
        : resolveDefaultPublicMirrorDir();
  }

  public configurePaths(options: ProjectStoreOptions): void {
    if (options.storageDir) this.storageDir = options.storageDir;
    if (options.publicMirrorDir !== undefined) this.publicMirrorDir = options.publicMirrorDir;
    this.seeded = false;
  }

  private get projectsJsonPath(): string {
    return path.join(this.storageDir, 'projects.json');
  }

  private get thumbnailsDir(): string {
    return path.join(this.storageDir, 'thumbnails');
  }

  private getThumbnailFilePath(slug: string, variant: ThumbnailVariant): string {
    const suffix = variant === '1280w' ? '1280' : '640';
    return path.join(this.thumbnailsDir, `${slug}-${suffix}.webp`);
  }

  private enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
    const next = this.writeChain.then(task, task);
    this.writeChain = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  private readDiskProjects(): ProjectRecord[] {
    try {
      if (!fs.existsSync(this.projectsJsonPath)) return [];
      const content = fs.readFileSync(this.projectsJsonPath, 'utf8');
      const parsed = JSON.parse(content);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(normalizeRecord);
    } catch {
      return [];
    }
  }

  private writeDiskProjects(projects: ProjectRecord[]): void {
    fs.mkdirSync(this.storageDir, { recursive: true });
    const sorted = sortProjects(projects.map(normalizeRecord));
    const tmpPath = `${this.projectsJsonPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(sorted, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.projectsJsonPath);
  }

  /**
   * Ensures the 3 curated projects exist in persistence without overwriting
   * any existing manual thumbnail selections or synced GitHub metadata.
   */
  public async ensureSeeded(): Promise<void> {
    await connectDatabase();

    if (this.seeded && !isDatabaseConnected() && fs.existsSync(this.projectsJsonPath)) {
      return;
    }

    await this.enqueueWrite(async () => {
      const diskProjects = this.readDiskProjects();
      const bySlug = new Map<string, ProjectRecord>(diskProjects.map((p) => [p.slug, p]));

      let diskChanged = false;
      const curatedSlugs = new Set<string>();
      for (const curated of CURATED_PROJECTS) {
        curatedSlugs.add(curated.slug);
        const existing = bySlug.get(curated.slug);
        if (!existing) {
          bySlug.set(curated.slug, normalizeRecord(curated));
          diskChanged = true;
        } else {
          const { merged, changed } = mergeCuratedMetadata(existing, curated);
          if (changed) {
            bySlug.set(curated.slug, merged);
            diskChanged = true;
          }
        }
      }

      if (diskChanged || !fs.existsSync(this.projectsJsonPath)) {
        this.writeDiskProjects(Array.from(bySlug.values()));
      }

      if (isDatabaseConnected()) {
        for (const curated of CURATED_PROJECTS) {
          const normalizedCurated = normalizeRecord(curated);
          const metadata = buildCuratedMetadataFields(normalizedCurated);
          await ProjectModel.updateOne(
            { slug: normalizedCurated.slug },
            {
              $set: metadata,
              $setOnInsert: {
                id: normalizedCurated.id,
                slug: normalizedCurated.slug,
                imageUrl: normalizedCurated.imageUrl,
                thumbnail: normalizedCurated.thumbnail,
              },
            },
            { upsert: true }
          );
        }

        for (const record of bySlug.values()) {
          if (curatedSlugs.has(record.slug)) continue;
          await ProjectModel.updateOne(
            { slug: record.slug },
            { $setOnInsert: record },
            { upsert: true }
          );
        }
      }

      this.seeded = true;
    });
  }

  public async listProjects(): Promise<ProjectRecord[]> {
    await this.ensureSeeded();

    if (isDatabaseConnected()) {
      const docs = await ProjectModel.find({}).lean();
      if (docs.length > 0) {
        return sortProjects(docs.map(normalizeRecord));
      }
    }

    return sortProjects(this.readDiskProjects());
  }

  public async getProjectBySlug(slug: string): Promise<ProjectRecord | null> {
    await this.ensureSeeded();
    const normalized = slug.trim().toLowerCase();

    if (isDatabaseConnected()) {
      const doc = await ProjectModel.findOne({ slug: normalized }).lean();
      if (doc) return normalizeRecord(doc);
    }

    const found = this.readDiskProjects().find((p) => p.slug === normalized);
    return found || null;
  }

  public async getProjectByGithubId(githubId: number): Promise<ProjectRecord | null> {
    await this.ensureSeeded();
    if (!Number.isFinite(githubId)) return null;

    if (isDatabaseConnected()) {
      const doc = await ProjectModel.findOne({ githubId }).lean();
      if (doc) return normalizeRecord(doc);
    }

    const found = this.readDiskProjects().find((p) => p.githubId === githubId);
    return found || null;
  }

  public async getProjectByRepoFullName(fullName: string): Promise<ProjectRecord | null> {
    await this.ensureSeeded();
    const target = fullName.trim().toLowerCase();

    if (isDatabaseConnected()) {
      const docs = await ProjectModel.find({
        repoFullName: { $exists: true, $ne: null },
      }).lean();
      const match = docs.find(
        (d: any) => typeof d.repoFullName === 'string' && d.repoFullName.toLowerCase() === target
      );
      if (match) return normalizeRecord(match);
    }

    const match = this.readDiskProjects().find(
      (p) => p.repoFullName && p.repoFullName.toLowerCase() === target
    );
    return match || null;
  }

  /**
   * Upserts a repository imported from GitHub while strictly honoring manual
   * thumbnail locks, curated project copy, and githubId-based rename continuity.
   */
  public async upsertSyncedProject(incomingRaw: ProjectRecord): Promise<ProjectRecord> {
    await this.ensureSeeded();
    const incoming = normalizeRecord(incomingRaw);

    return this.enqueueWrite(async () => {
      const diskProjects = this.readDiskProjects();
      const matchProject = (p: ProjectRecord): boolean =>
        (typeof incoming.githubId === 'number' &&
          typeof p.githubId === 'number' &&
          p.githubId === incoming.githubId) ||
        p.slug === incoming.slug ||
        Boolean(
          incoming.repoFullName &&
            p.repoFullName &&
            p.repoFullName.toLowerCase() === incoming.repoFullName.toLowerCase()
        );

      const existingIndex = diskProjects.findIndex(matchProject);

      let existing: ProjectRecord | null = existingIndex >= 0 ? diskProjects[existingIndex] : null;
      if (!existing && isDatabaseConnected()) {
        const dbOr: Array<Record<string, unknown>> = [{ slug: incoming.slug }];
        if (typeof incoming.githubId === 'number') {
          dbOr.unshift({ githubId: incoming.githubId });
        }
        if (incoming.repoFullName) {
          dbOr.push({
            repoFullName: new RegExp(
              `^${incoming.repoFullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
              'i'
            ),
          });
        }
        const dbDoc = await ProjectModel.findOne({ $or: dbOr }).lean();
        if (dbDoc) existing = normalizeRecord(dbDoc);
      }

      const previousNonCuratedSlug =
        existing && !existing.isCurated && existing.slug !== incoming.slug
          ? existing.slug
          : null;

      let merged: ProjectRecord;
      if (existing) {
        const manualLocked = existing.thumbnail.isManual || existing.thumbnail.source === 'manual';

        merged = {
          ...existing,
          githubId: incoming.githubId ?? existing.githubId,
          repoFullName: incoming.repoFullName ?? existing.repoFullName,
          repoUrl: existing.isCurated
            ? existing.repoUrl || incoming.repoUrl
            : incoming.repoUrl || existing.repoUrl,
          githubMeta: incoming.githubMeta ?? existing.githubMeta,
        };

        if (!existing.isCurated) {
          merged.id = incoming.slug;
          merged.slug = incoming.slug;
          merged.title = incoming.title;
          merged.subtitle = incoming.subtitle;
          merged.category = incoming.category;
          merged.domain = incoming.domain;
          merged.period = incoming.period;
          merged.summary = incoming.summary;
          merged.fullDescription = incoming.fullDescription;
          merged.tags = incoming.tags;
          merged.metrics = incoming.metrics;
          merged.highlights = incoming.highlights;
          merged.demoUrl = incoming.demoUrl || existing.demoUrl;
        }

        // Critical requirement: never overwrite manually selected project images during automatic sync.
        if (manualLocked) {
          merged.imageUrl = existing.imageUrl;
          merged.thumbnail = existing.thumbnail;
        } else {
          merged.imageUrl = incoming.imageUrl;
          merged.thumbnail = incoming.thumbnail;
        }
      } else {
        merged = incoming;
      }

      merged = normalizeRecord(merged);

      // Preserve disk thumbnails cleanly across repository renames before removing old files
      if (previousNonCuratedSlug) {
        for (const variant of ['640w', '1280w'] as ThumbnailVariant[]) {
          const oldPath = this.getThumbnailFilePath(previousNonCuratedSlug, variant);
          const newPath = this.getThumbnailFilePath(merged.slug, variant);
          if (fs.existsSync(oldPath) && !fs.existsSync(newPath)) {
            try {
              fs.mkdirSync(this.thumbnailsDir, { recursive: true });
              fs.copyFileSync(oldPath, newPath);
            } catch {
              // Non-fatal
            }
          }
          if (fs.existsSync(oldPath)) {
            try {
              fs.unlinkSync(oldPath);
            } catch {
              // Non-fatal
            }
          }
        }
      }

      if (existingIndex >= 0) {
        diskProjects[existingIndex] = merged;
      } else {
        diskProjects.push(merged);
      }
      this.writeDiskProjects(diskProjects);

      if (isDatabaseConnected()) {
        await ProjectModel.findOneAndUpdate(
          { slug: merged.slug },
          { $set: merged },
          { upsert: true, new: true }
        );
        if (previousNonCuratedSlug) {
          await ProjectModel.deleteOne({
            slug: previousNonCuratedSlug,
            isCurated: { $ne: true },
          });
        }
      }

      return merged;
    });
  }

  /**
   * Safely removes a non-curated GitHub-imported project (e.g. archived, deleted,
   * or privatized repo). Strictly refuses to delete any curated project.
   */
  public async removeNonCuratedProject(identifier: {
    githubId?: number;
    repoFullName?: string;
    slug?: string;
  }): Promise<ProjectRecord | null> {
    await this.ensureSeeded();
    const targetSlug = identifier.slug?.trim().toLowerCase();
    const targetRepo = identifier.repoFullName?.trim().toLowerCase();
    const targetGithubId =
      typeof identifier.githubId === 'number' ? identifier.githubId : undefined;

    if (!targetSlug && !targetRepo && targetGithubId === undefined) {
      return null;
    }

    return this.enqueueWrite(async () => {
      const diskProjects = this.readDiskProjects();
      const idx = diskProjects.findIndex((p) => {
        if (targetGithubId !== undefined && p.githubId === targetGithubId) return true;
        if (targetRepo && p.repoFullName && p.repoFullName.toLowerCase() === targetRepo) return true;
        if (targetSlug && p.slug === targetSlug) return true;
        return false;
      });

      let target: ProjectRecord | null = idx >= 0 ? diskProjects[idx] : null;
      if (!target && isDatabaseConnected()) {
        const dbOr: Array<Record<string, unknown>> = [];
        if (targetGithubId !== undefined) dbOr.push({ githubId: targetGithubId });
        if (targetSlug) dbOr.push({ slug: targetSlug });
        if (targetRepo) {
          dbOr.push({
            repoFullName: new RegExp(
              `^${targetRepo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
              'i'
            ),
          });
        }
        if (dbOr.length > 0) {
          const doc = await ProjectModel.findOne({ $or: dbOr }).lean();
          if (doc) target = normalizeRecord(doc);
        }
      }

      // Hard safety guard: never delete curated portfolio projects
      if (!target || target.isCurated === true) {
        return null;
      }

      if (idx >= 0) {
        diskProjects.splice(idx, 1);
        this.writeDiskProjects(diskProjects);
      }

      if (isDatabaseConnected()) {
        await ProjectModel.deleteOne({ slug: target.slug, isCurated: { $ne: true } });
        await ProjectThumbnailModel.deleteMany({ slug: target.slug });
      }

      for (const suffix of ['640', '1280']) {
        const diskThumb = path.join(this.thumbnailsDir, `${target.slug}-${suffix}.webp`);
        if (fs.existsSync(diskThumb)) {
          try {
            fs.unlinkSync(diskThumb);
          } catch {
            // Non-fatal
          }
        }
        if (this.publicMirrorDir) {
          const mirrorThumb = path.join(this.publicMirrorDir, `${target.slug}-${suffix}.webp`);
          if (fs.existsSync(mirrorThumb)) {
            try {
              fs.unlinkSync(mirrorThumb);
            } catch {
              // Non-fatal
            }
          }
        }
      }

      return target;
    });
  }

  /**
   * Manually selects a thumbnail for a project and sets isManual: true so future
   * automatic GitHub synchronizations never overwrite it.
   */
  public async setManualThumbnail(
    slug: string,
    payload: { imageUrl: string; urlLarge?: string; alt?: string }
  ): Promise<ProjectRecord | null> {
    await this.ensureSeeded();
    const targetSlug = slug.trim().toLowerCase();

    return this.enqueueWrite(async () => {
      const diskProjects = this.readDiskProjects();
      const idx = diskProjects.findIndex((p) => p.slug === targetSlug);
      let current: ProjectRecord | null = idx >= 0 ? diskProjects[idx] : null;

      if (!current && isDatabaseConnected()) {
        const dbDoc = await ProjectModel.findOne({ slug: targetSlug }).lean();
        if (dbDoc) current = normalizeRecord(dbDoc);
      }

      if (!current) {
        return null;
      }

      const updated: ProjectRecord = normalizeRecord({
        ...current,
        imageUrl: payload.imageUrl,
        thumbnail: {
          ...current.thumbnail,
          url: payload.imageUrl,
          urlLarge: payload.urlLarge || payload.imageUrl,
          source: 'manual',
          isManual: true,
          alt: payload.alt?.trim() || current.thumbnail.alt || current.title,
          lastVerifiedAt: new Date().toISOString(),
        },
      });

      if (idx >= 0) {
        diskProjects[idx] = updated;
      } else {
        diskProjects.push(updated);
      }
      this.writeDiskProjects(diskProjects);

      if (isDatabaseConnected()) {
        await ProjectModel.findOneAndUpdate(
          { slug: targetSlug },
          { $set: updated },
          { upsert: true }
        );
      }

      return updated;
    });
  }

  /**
   * Unlocks a manually selected thumbnail so the next GitHub synchronization
   * re-evaluates repository visuals or AI generation.
   */
  public async clearManualThumbnailLock(slug: string): Promise<ProjectRecord | null> {
    await this.ensureSeeded();
    const targetSlug = slug.trim().toLowerCase();

    return this.enqueueWrite(async () => {
      const diskProjects = this.readDiskProjects();
      const idx = diskProjects.findIndex((p) => p.slug === targetSlug);
      let current: ProjectRecord | null = idx >= 0 ? diskProjects[idx] : null;

      if (!current && isDatabaseConnected()) {
        const dbDoc = await ProjectModel.findOne({ slug: targetSlug }).lean();
        if (dbDoc) current = normalizeRecord(dbDoc);
      }

      if (!current) {
        return null;
      }

      const updated: ProjectRecord = normalizeRecord({
        ...current,
        thumbnail: {
          ...current.thumbnail,
          isManual: false,
          source: current.thumbnail.source === 'manual' ? 'fallback' : current.thumbnail.source,
        },
      });

      if (idx >= 0) {
        diskProjects[idx] = updated;
      } else {
        diskProjects.push(updated);
      }
      this.writeDiskProjects(diskProjects);

      if (isDatabaseConnected()) {
        await ProjectModel.findOneAndUpdate(
          { slug: targetSlug },
          { $set: updated },
          { upsert: true }
        );
      }

      return updated;
    });
  }

  /**
   * Saves both 640w and 1280w WebP thumbnail binaries to disk, optional static
   * public mirror directory, and MongoDB (when connected).
   */
  public async saveThumbnailVariants(
    slug: string,
    source: ThumbnailSource,
    variants: ThumbnailVariantsBundle
  ): Promise<void> {
    const normalizedSlug = slug.trim().toLowerCase();
    fs.mkdirSync(this.thumbnailsDir, { recursive: true });

    const w640Path = this.getThumbnailFilePath(normalizedSlug, '640w');
    const w1280Path = this.getThumbnailFilePath(normalizedSlug, '1280w');

    fs.writeFileSync(w640Path, variants.w640.buffer);
    fs.writeFileSync(w1280Path, variants.w1280.buffer);

    if (this.publicMirrorDir) {
      try {
        fs.mkdirSync(this.publicMirrorDir, { recursive: true });
        fs.writeFileSync(path.join(this.publicMirrorDir, `${normalizedSlug}-640.webp`), variants.w640.buffer);
        fs.writeFileSync(path.join(this.publicMirrorDir, `${normalizedSlug}-1280.webp`), variants.w1280.buffer);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[ProjectStore] Unable to mirror static thumbnail to public dir: ${msg}`);
      }
    }

    if (isDatabaseConnected()) {
      const entries: Array<{ variant: ThumbnailVariant; data: ProcessedVariantBuffer }> = [
        { variant: '640w', data: variants.w640 },
        { variant: '1280w', data: variants.w1280 },
      ];

      for (const entry of entries) {
        const key = `${normalizedSlug}:${entry.variant}`;
        await ProjectThumbnailModel.findOneAndUpdate(
          { key },
          {
            $set: {
              key,
              slug: normalizedSlug,
              variant: entry.variant,
              mimeType: 'image/webp',
              width: entry.data.width,
              height: entry.data.height,
              sizeBytes: entry.data.sizeBytes,
              sha256: entry.data.sha256,
              source,
              data: entry.data.buffer,
            },
          },
          { upsert: true }
        );
      }
    }
  }

  /**
   * Retrieves stored WebP bytes for a project slug and width variant.
   * Checks local disk cache first, then hydrates from MongoDB if available.
   */
  public async getThumbnailBinary(
    slug: string,
    variant: ThumbnailVariant = '640w'
  ): Promise<StoredThumbnailBinary | null> {
    const normalizedSlug = slug.trim().toLowerCase();
    const diskPath = this.getThumbnailFilePath(normalizedSlug, variant);

    if (fs.existsSync(diskPath)) {
      const buffer = fs.readFileSync(diskPath);
      const project = await this.getProjectBySlug(normalizedSlug);
      return {
        buffer,
        mimeType: 'image/webp',
        sha256: project?.thumbnail.sha256 || `${normalizedSlug}-${variant}-${buffer.length}`,
      };
    }

    if (isDatabaseConnected()) {
      const doc = await ProjectThumbnailModel.findOne({
        key: `${normalizedSlug}:${variant}`,
      }).lean();

      if (doc && doc.data) {
        const rawData = Buffer.isBuffer(doc.data)
          ? doc.data
          : Buffer.from((doc.data as any).buffer || doc.data);
        try {
          fs.mkdirSync(this.thumbnailsDir, { recursive: true });
          fs.writeFileSync(diskPath, rawData);
        } catch {
          // Non-fatal if disk cache is read-only
        }
        return {
          buffer: rawData,
          mimeType: doc.mimeType || 'image/webp',
          sha256: doc.sha256,
        };
      }
    }

    return null;
  }

  public async hasStoredThumbnailBinary(slug: string): Promise<boolean> {
    const normalizedSlug = slug.trim().toLowerCase();
    const has640Disk = fs.existsSync(this.getThumbnailFilePath(normalizedSlug, '640w'));
    const has1280Disk = fs.existsSync(this.getThumbnailFilePath(normalizedSlug, '1280w'));
    if (has640Disk && has1280Disk) return true;

    if (isDatabaseConnected()) {
      const count = await ProjectThumbnailModel.countDocuments({
        slug: normalizedSlug,
        variant: { $in: ['640w', '1280w'] },
      });
      return count >= 2;
    }

    return false;
  }
}

export const projectStore = new ProjectStore();
