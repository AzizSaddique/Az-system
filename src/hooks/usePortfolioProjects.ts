import React, { createContext, useContext, useEffect, useState } from 'react';
import { API_URL } from '../config/api';
import { PORTFOLIO_DATA, Project } from '../data/portfolioData';

export interface ProjectsApiResponse {
  status: string;
  syncStatus?: 'idle' | 'syncing' | 'completed' | 'error';
  lastSyncedAt?: string | null;
  projects?: Project[];
}

export interface PortfolioProjectsState {
  allProjects: Project[];
  curatedProjects: Project[];
  importedProjects: Project[];
  isLoading: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
}

const LEGACY_CACHE_KEY = 'az_portfolio_projects_v1';
const CACHE_KEY = 'az_portfolio_projects_v2';
const CURATED_IDS = new Set(PORTFOLIO_DATA.projects.map((p) => p.id.toLowerCase()));

const normalizeRepoUrl = (url?: string): string => {
  if (!url) return '';
  return url.trim().toLowerCase().replace(/\/+$/, '').replace(/\.git$/, '');
};

const normalizeSlugKey = (val?: string): string => {
  if (!val) return '';
  return val.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
};

function findMatchingCuratedProject(remote: Project): Project | undefined {
  const slugCandidate = normalizeSlugKey(remote.slug || remote.id);
  const remoteFullName = (remote.repoFullName || '').trim().toLowerCase();
  const remoteRepoUrl = normalizeRepoUrl(remote.repoUrl);

  for (const curated of PORTFOLIO_DATA.projects) {
    if (
      slugCandidate &&
      (slugCandidate === curated.id.toLowerCase() ||
        slugCandidate === normalizeSlugKey(curated.slug))
    ) {
      return curated;
    }
    if (
      remoteFullName &&
      curated.repoFullName &&
      remoteFullName === curated.repoFullName.trim().toLowerCase()
    ) {
      return curated;
    }
    if (
      remoteRepoUrl &&
      curated.repoUrl &&
      remoteRepoUrl === normalizeRepoUrl(curated.repoUrl)
    ) {
      return curated;
    }
  }
  return undefined;
}

/**
 * Merges dynamic backend/MongoDB projects with static curated portfolio entries:
 * - Preserves curated project descriptions, media galleries, ordering, and manual thumbnail locks.
 * - Deduplicates GitHub repositories that correspond to an existing curated project.
 * - Appends all dynamically imported GitHub repositories after curated projects.
 */
export function mergeProjectsWithCurated(remoteProjects: Project[]): Project[] {
  const curatedMergedById = new Map<string, Project>();
  const imported: Project[] = [];
  const seenImportedKeys = new Set<string>();

  for (const remote of remoteProjects) {
    const matchedCurated = findMatchingCuratedProject(remote);
    if (matchedCurated) {
      if (curatedMergedById.has(matchedCurated.id)) continue;

      const remoteHasExplicitCustomManual =
        Boolean(remote.thumbnail?.isManual || remote.thumbnail?.source === 'manual') &&
        Boolean(remote.imageUrl);

      curatedMergedById.set(matchedCurated.id, {
        ...matchedCurated,
        repoFullName: matchedCurated.repoFullName || remote.repoFullName,
        repoUrl: matchedCurated.repoUrl || remote.repoUrl,
        demoUrl: matchedCurated.demoUrl || remote.demoUrl,
        githubMeta: remote.githubMeta ?? matchedCurated.githubMeta,
        imageUrl: remoteHasExplicitCustomManual ? remote.imageUrl : matchedCurated.imageUrl,
        thumbnail: remoteHasExplicitCustomManual
          ? remote.thumbnail
          : matchedCurated.thumbnail,
        isCurated: true,
        displayOrder: matchedCurated.displayOrder ?? 0,
      });
      continue;
    }

    const rawKey = (remote.slug || remote.id || '').trim();
    if (!rawKey) continue;
    const dedupeKey = rawKey.toLowerCase();
    if (seenImportedKeys.has(dedupeKey)) continue;
    seenImportedKeys.add(dedupeKey);

    imported.push({
      ...remote,
      id: rawKey,
      slug: remote.slug || rawKey,
      isCurated: false,
    });
  }

  // Keep curated projects in their authored order first, followed by imported GitHub repositories
  const orderedCurated: Project[] = PORTFOLIO_DATA.projects.map(
    (local) => curatedMergedById.get(local.id) || local
  );

  return [...orderedCurated, ...imported];
}

export function partitionPortfolioProjects(projects: Project[]): {
  curatedProjects: Project[];
  importedProjects: Project[];
} {
  const curatedProjects = projects.filter(
    (p) => p.isCurated === true || CURATED_IDS.has(p.id.toLowerCase())
  );
  const importedProjects = projects.filter(
    (p) => p.isCurated !== true && !CURATED_IDS.has(p.id.toLowerCase())
  );
  return { curatedProjects, importedProjects };
}

function readCachedProjects(): Project[] | null {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(LEGACY_CACHE_KEY);
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return mergeProjectsWithCurated(parsed as Project[]);
        }
      }
    }
  } catch {
    // Ignore sessionStorage access errors
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(LEGACY_CACHE_KEY);
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return mergeProjectsWithCurated(parsed as Project[]);
        }
      }
    }
  } catch {
    // Ignore localStorage access errors
  }

  return null;
}

function writeCachedProjects(merged: Project[]): void {
  const serialized = JSON.stringify(merged);
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(CACHE_KEY, serialized);
    }
  } catch {
    // Ignore sessionStorage quota errors
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CACHE_KEY, serialized);
    }
  } catch {
    // Ignore localStorage quota errors
  }
}

const PortfolioProjectsOverrideContext = createContext<PortfolioProjectsState | null>(null);

export const PortfolioProjectsOverrideProvider: React.FC<{
  value: PortfolioProjectsState;
  children: React.ReactNode;
}> = ({ value, children }) =>
  React.createElement(PortfolioProjectsOverrideContext.Provider, { value }, children);

/**
 * Loads curated projects immediately (preserving instant LCP) and hydrates with
 * MongoDB/GitHub-synced repositories and automatic thumbnails from the backend API.
 */
export function usePortfolioProjects(): PortfolioProjectsState {
  const override = useContext(PortfolioProjectsOverrideContext);

  const [projects, setProjects] = useState<Project[]>(
    () => override?.allProjects || PORTFOLIO_DATA.projects
  );
  const [isLoading, setIsLoading] = useState<boolean>(!override);
  const [isSyncing, setIsSyncing] = useState<boolean>(override?.isSyncing ?? false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(override?.lastSyncedAt ?? null);

  useEffect(() => {
    if (override) return;

    const cached = readCachedProjects();
    if (cached && cached.length > 0) {
      setProjects(cached);
    }

    let cancelled = false;
    let pollTimer: ReturnType<typeof setTimeout> | undefined;
    let pollCount = 0;
    const MAX_POLLS = 15;

    const fetchProjects = async () => {
      try {
        const res = await fetch(`${API_URL}/api/projects`, {
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) {
          if (!cancelled) setIsLoading(false);
          return;
        }

        const data = (await res.json()) as ProjectsApiResponse;
        if (cancelled || !Array.isArray(data.projects) || data.projects.length === 0) {
          if (!cancelled) setIsLoading(false);
          return;
        }

        const merged = mergeProjectsWithCurated(data.projects);
        setProjects(merged);
        setLastSyncedAt(data.lastSyncedAt || null);
        setIsLoading(false);

        writeCachedProjects(merged);

        const syncingNow = data.syncStatus === 'syncing';
        setIsSyncing(syncingNow);

        if (syncingNow && pollCount < MAX_POLLS) {
          pollCount += 1;
          pollTimer = setTimeout(fetchProjects, 4000);
        }
      } catch {
        // Silent graceful fallback to static PORTFOLIO_DATA.projects when backend is offline
        if (!cancelled) {
          setIsSyncing(false);
          setIsLoading(false);
        }
      }
    };

    void fetchProjects();

    return () => {
      cancelled = true;
      if (pollTimer !== undefined) {
        clearTimeout(pollTimer);
      }
    };
  }, [override]);

  if (override) {
    return override;
  }

  const { curatedProjects, importedProjects } = partitionPortfolioProjects(projects);

  return {
    allProjects: projects,
    curatedProjects,
    importedProjects,
    isLoading,
    isSyncing,
    lastSyncedAt,
  };
}
