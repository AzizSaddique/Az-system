import { Router } from 'express';
import {
  createGithubWebhookHandler,
  GithubWebhookHandlerOptions,
} from '../controllers/githubWebhookController.js';
import {
  GithubProjectSyncService,
  githubProjectSyncService,
} from '../services/githubProjectSyncService.js';

export const createWebhooksRouter = (
  syncService: GithubProjectSyncService = githubProjectSyncService,
  options?: GithubWebhookHandlerOptions
): Router => {
  const router = Router();
  router.post('/github', createGithubWebhookHandler(syncService, options));
  return router;
};

export const webhooksRouter = createWebhooksRouter();
