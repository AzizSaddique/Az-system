import { useEffect, useState } from 'react';
import { API_URL } from '../config/api';
import { PORTFOLIO_DATA, Project } from '../data/portfolioData';

interface ProjectsApiResponse {
  status: string;
  syncStatus?: 'idle' | 'syncing' | 'completed' | 'error';
  lastSyncedAt?: string | null;
  projects?: Project[];
}

export interface PortfolioProjectsState {
  allProjects: Project[];
  curatedProjects: Project[];
  importedProjects: Project[];
  isSyncing: boolean;
  lastSyncedAt: string | null;
}

const CACHE_KEY = 'az_portfolio_projects_v1';
const CURATED_IDS = new Set(PORTFOLIO_DATA.projects.map((p) => p.id));

function readSessionCache(): Project[] | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return mergeProjectsWithCurated(parsed as Project[]);
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

function mergeProjectsWithCurated(remoteProjects: Project[]): Project[] {
  const curatedMap = new Map(PORTFOLIO_DATA.projects.map((p) => [p.id, p]));
  const seen = new Set<string>();
  const merged: Project[] = [];

  for (const remote of remoteProjects) {
    const key = remote.slug || remote.id;
    if (!key || seen.has(key)) continue;
    seen.add(key);

    const localCurated = curatedMap.get(key);
    if (localCurated) {
      merged.push({
        ...localCurated,
        ...remote,
        id: localCurated.id,
        // Preserve rich static case study media collections authored on client
        hardwarePhotos: localCurated.hardwarePhotos,
        appScreenshots: localCurated.appScreenshots,
        awardPhotos: localCurated.awardPhotos,
        architectureDetails: localCurated.architectureDetails ?? remote.architectureDetails,
        isCurated: true,
      });
    } else {
      merged.push({
        ...remote,
        id: key,
        isCurated: Boolean(remote.isCurated),
      });
    }
  }

  for (const local of PORTFOLIO_DATA.projects) {
    if (!seen.has(local.id)) {
      merged.push(local);
    }
  }

  return merged;
}

/**
 * Loads curated projects immediately (preserving instant LCP) and hydrates with
 * MongoDB/GitHub-synced repositories and automatic thumbnails from the backend API.
 */
export function usePortfolioProjects(): PortfolioProjectsState {
  const [projects, setProjects] = useState<Project[]>(
    () => readSessionCache() || PORTFOLIO_DATA.projects
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let pollTimer: number | undefined;
    let pollCount = 0;
    const MAX_POLLS = 15;

    const fetchProjects = async () => {
      try {
        const res = await fetch(`${API_URL}/api/projects`, {
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) return;

        const data = (await res.json()) as ProjectsApiResponse;
        if (cancelled || !Array.isArray(data.projects) || data.projects.length === 0) {
          return;
        }

        const merged = mergeProjectsWithCurated(data.projects);
        setProjects(merged);
        setLastSyncedAt(data.lastSyncedAt || null);
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify(merged));
        } catch {
          // Ignore storage quota errors
        }

        const syncingNow = data.syncStatus === 'syncing';
        setIsSyncing(syncingNow);

        if (syncingNow && pollCount < MAX_POLLS) {
          pollCount += 1;
          pollTimer = window.setTimeout(fetchProjects, 4000);
        }
      } catch {
        // Silent graceful fallback to static PORTFOLIO_DATA.projects when backend is offline
        if (!cancelled) {
          setIsSyncing(false);
        }
      }
    };

    void fetchProjects();

    return () => {
      cancelled = true;
      if (pollTimer !== undefined) {
        window.clearTimeout(pollTimer);
      }
    };
  }, []);

  const curatedProjects = projects.filter((p) => p.isCurated || CURATED_IDS.has(p.id));
  const importedProjects = projects.filter((p) => !p.isCurated && !CURATED_IDS.has(p.id));

  return {
    allProjects: projects,
    curatedProjects,
    importedProjects,
    isSyncing,
    lastSyncedAt,
  };
}
