import express, { Express } from 'express';
import helmet from 'helmet';
import { corsMiddleware } from './middleware/cors.js';
import {
  globalRateLimiter,
  contactRateLimiter,
  chatRateLimiter,
  thumbnailRateLimiter,
} from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.js';
import { contactRouter } from './routes/contact.js';
import { chatRouter } from './routes/chat.js';
import {
  createProjectsRouter,
  createThumbnailRouter,
  projectsRouter,
  thumbnailRouter,
} from './routes/projects.js';
import { GithubProjectSyncService } from './services/githubProjectSyncService.js';
import { ProjectStore } from './services/projectStore.js';

export interface CreateAppOptions {
  projectStore?: ProjectStore;
  syncService?: GithubProjectSyncService;
}

export const createApp = (options?: CreateAppOptions): Express => {
  const app = express();

  // 1. Security Headers (allow cross-origin embedding for served thumbnail images)
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // 2. Cross-Origin Resource Sharing
  app.use(corsMiddleware);

  // 3. Project Thumbnails endpoint mounted before globalRateLimiter so image grids never hit 429
  const activeThumbRouter =
    options?.projectStore || options?.syncService
      ? createThumbnailRouter(options.projectStore, options.syncService)
      : thumbnailRouter;
  app.use('/api/projects/thumbnails', thumbnailRateLimiter, activeThumbRouter);

  // 4. Global Rate Limiter
  app.use(globalRateLimiter);

  // 5. Body Parser with 10 KB limit
  app.use(express.json({ limit: '10kb' }));

  // 6. API Routes
  app.get('/', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api/health', healthRouter);
  app.use('/api/contact', contactRateLimiter, contactRouter);
  app.use('/api/chat', chatRateLimiter, chatRouter);

  const activeProjectsRouter =
    options?.projectStore || options?.syncService
      ? createProjectsRouter(options.projectStore, options.syncService)
      : projectsRouter;
  app.use('/api/projects', activeProjectsRouter);

  // 7. 404 Handler for Unmatched Routes
  app.use(notFoundHandler);

  // 8. Centralized Error Handler
  app.use(errorHandler);

  return app;
};

// Instantiate default app instance for Vercel Express runtime entrypoint
const app = createApp();

export default app;
