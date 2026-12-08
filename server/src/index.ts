import app, { createApp } from './app.js';
import { connectDatabase, disconnectDatabase, isDatabaseConnected } from './config/database.js';
import { env } from './config/env.js';
import { allowedOrigins } from './middleware/cors.js';
import { aiService } from './services/aiService.js';
import { githubProjectSyncService } from './services/githubProjectSyncService.js';
import { projectStore } from './services/projectStore.js';

// Start standalone HTTP server when executed directly (Render / local dev)
const port = Number(process.env.PORT) || env.PORT || 5000;

async function bootstrap() {
  await connectDatabase();
  await projectStore.ensureSeeded();

  if (!process.env.VERCEL) {
    const intervalMinutes = Math.round(env.GITHUB_SYNC_INTERVAL_MS / 60000);
    const server = app.listen(port, () => {
      console.log('----------------------------------------------------');
      console.log(`🚀 Portfolio Backend running in [${env.NODE_ENV}] mode`);
      console.log(`📡 Server URL:    http://localhost:${port}`);
      console.log(`🩺 Health check:  http://localhost:${port}/api/health`);
      console.log(`🔒 Allowed CORS:  ${allowedOrigins.join(', ')} (+ Vercel preview regex)`);
      console.log(`🤖 Gemini Key:    ${aiService.isConfigured()}`);
      console.log(`🗄️ MongoDB Ready: ${isDatabaseConnected()}`);
      console.log(`🔄 Auto-Sync:     ${env.AUTO_SYNC_ON_STARTUP} (interval: ${intervalMinutes}m)`);
      console.log(`🪝 Webhook Auth:  ${Boolean(env.GITHUB_WEBHOOK_SECRET)}`);
      console.log('----------------------------------------------------');

      if (env.AUTO_SYNC_ON_STARTUP) {
        githubProjectSyncService.startScheduler({
          intervalMs: env.GITHUB_SYNC_INTERVAL_MS,
          runOnStartup: true,
        });
      }
    });

    // Graceful shutdown handling
    const handleShutdown = (signal: string) => {
      console.log(`\nReceived ${signal}. Gracefully terminating server...`);
      githubProjectSyncService.stopScheduler();
      server.close(async () => {
        await disconnectDatabase().catch(() => undefined);
        console.log('HTTP server closed cleanly.');
        process.exit(0);
      });

      // Force close if graceful shutdown takes too long
      setTimeout(() => {
        console.error('Forcefully terminating process after timeout.');
        process.exit(1);
      }, 5000).unref();
    };

    process.on('SIGTERM', () => handleShutdown('SIGTERM'));
    process.on('SIGINT', () => handleShutdown('SIGINT'));
  }
}

void bootstrap().catch((err) => {
  console.error('Fatal bootstrap error:', err);
  process.exit(1);
});

export { createApp };
export default app;
