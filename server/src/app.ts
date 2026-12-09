import express, { Express } from 'express';
import helmet from 'helmet';
import { GithubWebhookHandlerOptions } from './controllers/githubWebhookController.js';
import { corsMiddleware } from './middleware/cors.js';
import {
  globalRateLimiter,
  contactRateLimiter,
  chatRateLimiter,
  thumbnailRateLimiter,
  webhookRateLimiter,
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
import { createWebhooksRouter, webhooksRouter } from './routes/webhooks.js';
import { GithubProjectSyncService } from './services/githubProjectSyncService.js';
import { ProjectStore } from './services/projectStore.js';

export interface CreateAppOptions {
  projectStore?: ProjectStore;
  syncService?: GithubProjectSyncService;
  webhookOptions?: GithubWebhookHandlerOptions;
}

export const createApp = (options?: CreateAppOptions): Express => {
  const app = express();

  // Trust the single reverse proxy hop (Render edge load balancer) so req.ip and
  // express-rate-limit resolve real client IPs from X-Forwarded-For without allowing IP spoofing.
  app.set('trust proxy', 1);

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

  // 4. GitHub Webhooks mounted BEFORE express.json({ limit: '10kb' }) so X-Hub-Signature-256
  //    is verified over exact raw payload bytes and realistic GitHub push payloads (up to 256 KB) succeed.
  const activeWebhooksRouter =
    options?.syncService || options?.webhookOptions
      ? createWebhooksRouter(options?.syncService, options?.webhookOptions)
      : webhooksRouter;
  app.use(
    '/api/webhooks',
    webhookRateLimiter,
    express.raw({
      type: ['application/json', 'application/x-www-form-urlencoded'],
      limit: '256kb',
    }),
    activeWebhooksRouter
  );

  // 5. Global Rate Limiter
  app.use(globalRateLimiter);

  // 6. Body Parser with 10 KB limit for standard JSON API routes
  app.use(express.json({ limit: '10kb' }));

  // 7. API Routes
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

  // 8. 404 Handler for Unmatched Routes
  app.use(notFoundHandler);

  // 9. Centralized Error Handler
  app.use(errorHandler);

  return app;
};

// Instantiate default app instance for Vercel Express runtime entrypoint
const app = createApp();

export default app;
