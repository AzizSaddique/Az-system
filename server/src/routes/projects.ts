import { Router } from 'express';
import { createProjectHandlers } from '../controllers/projectController.js';
import { syncRateLimiter } from '../middleware/rateLimit.js';
import {
  GithubProjectSyncService,
  githubProjectSyncService,
} from '../services/githubProjectSyncService.js';
import { ProjectStore, projectStore } from '../services/projectStore.js';

export const createThumbnailRouter = (
  store: ProjectStore = projectStore,
  syncService: GithubProjectSyncService = githubProjectSyncService
): Router => {
  const router = Router();
  const handlers = createProjectHandlers(store, syncService);
  router.get('/:slug', handlers.getThumbnail);
  return router;
};

export const createProjectsRouter = (
  store: ProjectStore = projectStore,
  syncService: GithubProjectSyncService = githubProjectSyncService
): Router => {
  const router = Router();
  const handlers = createProjectHandlers(store, syncService);

  router.get('/', handlers.listProjects);
  router.get('/:slug', handlers.getProjectBySlug);
  router.post('/sync', syncRateLimiter, handlers.triggerSync);
  router.patch('/:slug/thumbnail', syncRateLimiter, handlers.updateManualThumbnail);

  return router;
};

export const thumbnailRouter = createThumbnailRouter();
export const projectsRouter = createProjectsRouter();
