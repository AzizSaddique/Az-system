import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import sharp from 'sharp';
import { createApp } from '../app.js';
import { setDatabaseMockDisconnected } from '../config/database.js';
import { verifyGitHubWebhookSignature } from '../controllers/githubWebhookController.js';
import {
  GithubFetcher,
  GithubProjectSyncService,
  GitHubRateLimitError,
} from '../services/githubProjectSyncService.js';
import { ProjectStore } from '../services/projectStore.js';
import { GitHubRepoInput, RepoAiAnalyzerService } from '../services/repoAnalyzer.js';
import { ThumbnailGeneratorService } from '../services/thumbnailGeneratorService.js';

let passed = 0;
let failed = 0;

const assert = (condition: boolean, testName: string) => {
  if (condition) {
    console.log(`  ✓ ${testName}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${testName}`);
    failed++;
  }
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const signWebhookBody = (rawBody: string | Buffer, secret: string): string => {
  const buf = typeof rawBody === 'string' ? Buffer.from(rawBody, 'utf8') : rawBody;
  return 'sha256=' + crypto.createHmac('sha256', secret).update(buf).digest('hex');
};

async function createMockAiPng(): Promise<Buffer> {
  return sharp({
    create: {
      width: 800,
      height: 450,
      channels: 3,
      background: { r: 6, g: 15, b: 23 },
    },
  })
    .png()
    .toBuffer();
}

async function waitUntil(predicate: () => boolean | Promise<boolean>, timeoutMs = 2500): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return true;
    await sleep(25);
  }
  return Boolean(await predicate());
}

function createMockThumbnailGenerator(mockAiPng: Buffer, onGenerate?: () => void): ThumbnailGeneratorService {
  const gen = new ThumbnailGeneratorService();
  gen.setClient({
    models: {
      generateContent: async () => {
        onGenerate?.();
        return {
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      data: mockAiPng.toString('base64'),
                      mimeType: 'image/png',
                    },
                  },
                ],
              },
            },
          ],
        };
      },
    },
  });
  return gen;
}

async function runTests() {
  console.log('\n====================================================');
  console.log('🧪 Starting Automatic GitHub Sync & Webhook Test Suite');
  console.log('====================================================\n');

  setDatabaseMockDisconnected(true);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-sync-auto-test-'));

  try {
    const mockAiPng = await createMockAiPng();
    const heuristicOnlyAnalyzer = new RepoAiAnalyzerService();
    heuristicOnlyAnalyzer.setForceDisabled(true);

    // ----------------------------------------------------
    // 1. Startup & Periodic Scheduler Lifecycle Tests
    // ----------------------------------------------------
    console.log('1. Startup & Periodic Scheduler Lifecycle Tests:');
    {
      const schedDir = path.join(tmpDir, 'scheduler');
      const store = new ProjectStore({ storageDir: schedDir, publicMirrorDir: null });
      const generator = createMockThumbnailGenerator(mockAiPng);

      const recordedTriggers: string[] = [];
      let listCallCount = 0;

      const fetcher: GithubFetcher = {
        listUserRepos: async () => {
          listCallCount++;
          return {
            rateLimitRemaining: 4900,
            repos: [
              {
                id: 1001,
                name: 'TelemetryCore',
                full_name: 'AzizSaddique/TelemetryCore',
                html_url: 'https://github.com/AzizSaddique/TelemetryCore',
                description: 'Real-time CAN bus telemetry streaming engine.',
                language: 'Rust',
                default_branch: 'main',
                pushed_at: '2026-11-01T10:00:00Z',
                updated_at: '2026-11-01T10:00:00Z',
              },
            ],
          };
        },
        fetchReadme: async () => '# TelemetryCore\nHigh-throughput Rust telemetry service.',
        fetchTreePaths: async () => ({ paths: ['Cargo.toml', 'src/main.rs'], rateLimitRemaining: 4899 }),
      };

      const syncService = new GithubProjectSyncService({
        store,
        generator,
        fetcher,
        analyzer: heuristicOnlyAnalyzer,
      });

      const origSync = syncService.enqueueSync.bind(syncService);
      syncService.enqueueSync = (opts = {}) => {
        recordedTriggers.push(opts.trigger || 'manual');
        return origSync(opts);
      };

      syncService.startScheduler({ intervalMs: 55, runOnStartup: true });
      assert(syncService.isSchedulerRunning(), 'startScheduler activates periodic timer');
      assert(
        syncService.getStatus().schedulerActive === true &&
          syncService.getStatus().syncIntervalMs === 55,
        'getStatus reports schedulerActive=true and configured intervalMs'
      );

      // Calling startScheduler again replaces timer cleanly without duplicate timer leaks
      syncService.startScheduler({ intervalMs: 55, runOnStartup: false });

      const reachedTicks = await waitUntil(() => listCallCount >= 3, 1500);
      syncService.stopScheduler();

      assert(reachedTicks, 'Scheduler executes initial startup sync and recurring interval ticks');
      assert(
        recordedTriggers[0] === 'startup' && recordedTriggers.includes('scheduled'),
        'Scheduler tags initial run as "startup" and interval runs as "scheduled"'
      );
      assert(
        !syncService.isSchedulerRunning() && syncService.getStatus().schedulerActive === false,
        'stopScheduler cleanly halts periodic timer'
      );

      const countAtStop = listCallCount;
      await sleep(130);
      assert(listCallCount === countAtStop, 'No further scheduled sync ticks fire after stopScheduler()');
    }

    // ----------------------------------------------------
    // 2. Single-Flight Lock & Coalesced Queue Concurrency Tests
    // ----------------------------------------------------
    console.log('\n2. Single-Flight Execution Lock & Coalesced Queue Tests:');
    {
      const queueDir = path.join(tmpDir, 'queue');
      const store = new ProjectStore({ storageDir: queueDir, publicMirrorDir: null });
      const generator = createMockThumbnailGenerator(mockAiPng);

      let activeExecutions = 0;
      let maxConcurrentExecutions = 0;

      const allRepos: GitHubRepoInput[] = [
        {
          id: 2001,
          name: 'AlphaEngine',
          full_name: 'AzizSaddique/AlphaEngine',
          html_url: 'https://github.com/AzizSaddique/AlphaEngine',
          description: 'Distributed worker scheduler in Go.',
          language: 'Go',
          default_branch: 'main',
          pushed_at: '2026-11-05T10:00:00Z',
          updated_at: '2026-11-05T10:00:00Z',
        },
        {
          id: 2002,
          name: 'BetaVision',
          full_name: 'AzizSaddique/BetaVision',
          html_url: 'https://github.com/AzizSaddique/BetaVision',
          description: 'Edge computer vision pipeline.',
          language: 'Python',
          default_branch: 'main',
          pushed_at: '2026-11-05T11:00:00Z',
          updated_at: '2026-11-05T11:00:00Z',
        },
        {
          id: 2003,
          name: 'GammaControl',
          full_name: 'AzizSaddique/GammaControl',
          html_url: 'https://github.com/AzizSaddique/GammaControl',
          description: 'Embedded motor controller firmware.',
          language: 'C++',
          default_branch: 'main',
          pushed_at: '2026-11-05T12:00:00Z',
          updated_at: '2026-11-05T12:00:00Z',
        },
        {
          id: 2004,
          name: 'SecretInternalVault',
          full_name: 'AzizSaddique/SecretInternalVault',
          html_url: 'https://github.com/AzizSaddique/SecretInternalVault',
          description: 'Private repository that must never be imported.',
          private: true,
          language: 'TypeScript',
          default_branch: 'main',
          pushed_at: '2026-11-05T12:00:00Z',
          updated_at: '2026-11-05T12:00:00Z',
        },
      ];

      const fetcher: GithubFetcher = {
        listUserRepos: async () => {
          activeExecutions++;
          maxConcurrentExecutions = Math.max(maxConcurrentExecutions, activeExecutions);
          await sleep(70);
          activeExecutions--;
          return { repos: allRepos, rateLimitRemaining: 4500 };
        },
        fetchReadme: async (_owner, repo) => `# ${repo}\nProduction engineering documentation for ${repo}.`,
        fetchTreePaths: async () => ({ paths: ['README.md'], rateLimitRemaining: 4490 }),
      };

      const syncService = new GithubProjectSyncService({
        store,
        generator,
        fetcher,
        analyzer: heuristicOnlyAnalyzer,
      });

      // Fire overlapping targeted and duplicate syncs simultaneously
      const [run1, run2, run3, run4] = await Promise.all([
        syncService.enqueueSync({ repos: ['AlphaEngine'], trigger: 'webhook' }),
        syncService.enqueueSync({ repos: ['BetaVision'], trigger: 'webhook' }),
        syncService.enqueueSync({ repos: ['BetaVision'], trigger: 'webhook' }),
        syncService.enqueueSync({ repos: ['GammaControl'], trigger: 'webhook' }),
      ]);

      assert(
        maxConcurrentExecutions === 1,
        'Single-flight lock enforces max concurrency === 1 across overlapping sync triggers'
      );
      assert(
        run1.processed === 1 && run2.processed === 2 && run3 === run2 && run4 === run2,
        'Pending webhook syncs coalesce into a single batched follow-up execution without dropping repos'
      );

      const projects = await store.listProjects();
      const slugs = projects.map((p) => p.slug);
      const uniqueSlugs = new Set(slugs);
      assert(
        slugs.length === uniqueSlugs.size &&
          uniqueSlugs.has('alphaengine') &&
          uniqueSlugs.has('betavision') &&
          uniqueSlugs.has('gammacontrol'),
        'All queued public repositories are imported with zero duplicate records'
      );
      assert(
        !uniqueSlugs.has('secretinternalvault'),
        'Private repositories (private: true) are strictly excluded from public portfolio import'
      );
    }

    // ----------------------------------------------------
    // 3. Webhook X-Hub-Signature-256 Auth, Deduplication, & Metadata Re-Analysis
    // ----------------------------------------------------
    console.log('\n3. GitHub Webhook Authentication, Duplicate Delivery, & Re-Analysis Tests:');
    {
      const webhookSecret = 'whsec_test_9f8e7d6c5b4a3210fedcba9876543210';
      const rawSample = Buffer.from('{"zen":"Keep it logically awesome."}', 'utf8');
      const validSig = signWebhookBody(rawSample, webhookSecret);

      assert(
        verifyGitHubWebhookSignature(rawSample, validSig, webhookSecret) === true,
        'verifyGitHubWebhookSignature accepts valid HMAC-SHA256 signature'
      );
      assert(
        verifyGitHubWebhookSignature(rawSample, undefined, webhookSecret) === false,
        'verifyGitHubWebhookSignature rejects missing signature'
      );
      assert(
        verifyGitHubWebhookSignature(rawSample, 'sha256=not-hex', webhookSecret) === false,
        'verifyGitHubWebhookSignature rejects malformed signature header'
      );
      assert(
        verifyGitHubWebhookSignature(rawSample, signWebhookBody(rawSample, 'wrong-secret'), webhookSecret) === false,
        'verifyGitHubWebhookSignature rejects HMAC signed with wrong secret'
      );
      assert(
        verifyGitHubWebhookSignature(Buffer.from('{"zen":"Tampered"}', 'utf8'), validSig, webhookSecret) === false,
        'verifyGitHubWebhookSignature rejects tampered payload bytes'
      );

      const hookDir = path.join(tmpDir, 'webhooks');
      const store = new ProjectStore({ storageDir: hookDir, publicMirrorDir: null });
      let aiImageCalls = 0;
      const generator = createMockThumbnailGenerator(mockAiPng, () => {
        aiImageCalls++;
      });

      let dynamicDesc = 'Initial v1 autonomous navigation stack.';
      let dynamicReadme =
        '# NavStack\n\nInitial v1 autonomous navigation stack built with ROS 2 and C++ for indoor SLAM.';
      let dynamicTopics = ['ros2', 'robotics'];
      let dynamicPushedAt = '2026-11-10T09:00:00Z';
      let createDynamicRepoEnabled = false;
      let syncExecutionCount = 0;

      const repoMap = (): GitHubRepoInput[] => {
        const list: GitHubRepoInput[] = [
          {
            id: 3001,
            name: 'NavStack',
            full_name: 'AzizSaddique/NavStack',
            html_url: 'https://github.com/AzizSaddique/NavStack',
            description: dynamicDesc,
            language: 'C++',
            topics: dynamicTopics,
            default_branch: 'main',
            pushed_at: dynamicPushedAt,
            updated_at: dynamicPushedAt,
            owner: { login: 'AzizSaddique' },
          },
          {
            id: 3002,
            name: 'Yexon_impex',
            full_name: 'AzizSaddique/Yexon_impex',
            html_url: 'https://github.com/AzizSaddique/Yexon_impex',
            description: 'Attempted overwrite of curated Yexon Impex description',
            language: 'TypeScript',
            default_branch: 'main',
            pushed_at: '2026-12-01T00:00:00Z',
            updated_at: '2026-12-01T00:00:00Z',
            owner: { login: 'AzizSaddique' },
          },
        ];
        if (createDynamicRepoEnabled) {
          list.push({
            id: 3003,
            name: 'RealtimeEdgeMesh',
            full_name: 'AzizSaddique/RealtimeEdgeMesh',
            html_url: 'https://github.com/AzizSaddique/RealtimeEdgeMesh',
            description: 'Zero-trust WebRTC & MQTT mesh router for edge gateways.',
            language: 'TypeScript',
            topics: ['mqtt', 'webrtc', 'iot'],
            default_branch: 'main',
            pushed_at: '2026-12-05T15:00:00Z',
            updated_at: '2026-12-05T15:00:00Z',
            owner: { login: 'AzizSaddique' },
          });
        }
        return list;
      };

      const fetcher: GithubFetcher = {
        listUserRepos: async () => {
          syncExecutionCount++;
          return { repos: repoMap(), rateLimitRemaining: 4950 };
        },
        fetchSingleRepo: async (_owner, repoName) => {
          syncExecutionCount++;
          const found = repoMap().find((r) => r.name.toLowerCase() === repoName.toLowerCase()) || null;
          return { repo: found, rateLimitRemaining: 4950 };
        },
        fetchReadme: async (_owner, repoName) => {
          if (repoName === 'NavStack') return dynamicReadme;
          return `# ${repoName}\nZero-trust WebRTC & MQTT mesh router for industrial edge gateways.`;
        },
        fetchTreePaths: async () => ({ paths: ['README.md', 'src/index.ts'], rateLimitRemaining: 4949 }),
      };

      const syncService = new GithubProjectSyncService({
        store,
        generator,
        fetcher,
        analyzer: heuristicOnlyAnalyzer,
      });

      // Perform initial sync before webhook updates
      await syncService.syncAllRepositories();
      const initialNav = await store.getProjectBySlug('navstack');
      assert(
        Boolean(initialNav && initialNav.summary.includes('Initial v1') && aiImageCalls === 1),
        'Initial sync imports NavStack with v1 README summary and generates 1 AI thumbnail'
      );

      // Verify 503 when webhook secret is unconfigured
      const unconfiguredApp = createApp({
        projectStore: store,
        syncService,
        webhookOptions: { webhookSecret: '', githubUsername: 'AzizSaddique' },
      });
      const unconfServer = http.createServer(unconfiguredApp);
      await new Promise<void>((resolve) => unconfServer.listen(0, () => resolve()));
      const unconfPort = (unconfServer.address() as { port: number }).port;
      try {
        const res503 = await fetch(`http://127.0.0.1:${unconfPort}/api/webhooks/github`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-GitHub-Event': 'ping',
          },
          body: JSON.stringify({ zen: 'test' }),
        });
        assert(res503.status === 503, 'Returns HTTP 503 when GITHUB_WEBHOOK_SECRET is not configured');
      } finally {
        unconfServer.close();
      }

      // Spin up configured webhook server
      const app = createApp({
        projectStore: store,
        syncService,
        webhookOptions: {
          webhookSecret,
          githubUsername: 'AzizSaddique',
          excludedRepos: 'AzizSaddique',
        },
      });
      const server = http.createServer(app);
      await new Promise<void>((resolve) => server.listen(0, () => resolve()));
      const port = (server.address() as { port: number }).port;
      const webhookUrl = `http://127.0.0.1:${port}/api/webhooks/github`;

      try {
        // Unsigned request -> 401
        const unsignedRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-GitHub-Event': 'ping',
          },
          body: '{"zen":"unsigned"}',
        });
        assert(unsignedRes.status === 401, 'Rejects unsigned webhook POST with HTTP 401');

        // Wrong signature -> 401
        const badSigRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-GitHub-Event': 'ping',
            'X-Hub-Signature-256': signWebhookBody('{"zen":"signed"}', 'wrong_secret'),
          },
          body: '{"zen":"signed"}',
        });
        assert(badSigRes.status === 401, 'Rejects invalid X-Hub-Signature-256 with HTTP 401');

        // Valid signed ping -> 200 pong
        const pingBody = JSON.stringify({ zen: 'Responsive is better than fast.' });
        const pingRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-GitHub-Event': 'ping',
            'X-GitHub-Delivery': 'delivery-ping-001',
            'X-Hub-Signature-256': signWebhookBody(pingBody, webhookSecret),
          },
          body: pingBody,
        });
        const pingJson = await pingRes.json();
        assert(
          pingRes.status === 200 && pingJson.action === 'pong',
          'Accepts valid signed GitHub ping event with HTTP 200 pong'
        );

        // Large (> 18 KB) signed push webhook on NavStack updating README & metadata
        dynamicDesc = 'Upgraded v2 multi-sensor fusion LiDAR + VIO navigation stack.';
        dynamicReadme =
          '# NavStack\n\nUpgraded v2 multi-sensor fusion LiDAR + VIO navigation stack with TensorRT obstacle avoidance.';
        dynamicTopics = ['ros2', 'robotics', 'lidar', 'tensorrt'];
        dynamicPushedAt = '2026-12-06T18:00:00Z';

        const countBeforePush = syncExecutionCount;
        const largeCommitPadding = 'x'.repeat(18 * 1024); // > 10kb global JSON body limit
        const pushPayload = JSON.stringify({
          ref: 'refs/heads/main',
          repository: {
            name: 'NavStack',
            full_name: 'AzizSaddique/NavStack',
            private: false,
            fork: false,
            archived: false,
            default_branch: 'main',
            owner: { login: 'AzizSaddique' },
          },
          commits: [{ id: 'abc1234', message: `Update README (${largeCommitPadding})` }],
        });

        const pushRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-GitHub-Event': 'push',
            'X-GitHub-Delivery': 'delivery-push-navstack-v2',
            'X-Hub-Signature-256': signWebhookBody(pushPayload, webhookSecret),
          },
          body: pushPayload,
        });
        const pushJson = await pushRes.json();
        assert(
          pushRes.status === 202 && pushJson.action === 'sync_queued',
          'Accepts >18 KB signed push webhook payload with HTTP 202 Accepted'
        );

        const updatedReady = await waitUntil(async () => {
          const proj = await store.getProjectBySlug('navstack');
          return Boolean(proj && proj.summary.includes('Upgraded v2'));
        });

        const updatedNav = await store.getProjectBySlug('navstack');
        assert(
          updatedReady &&
            Boolean(updatedNav?.summary.includes('Upgraded v2')) &&
            Boolean(updatedNav?.tags.some((t) => t.toLowerCase().includes('tensorrt') || t.toLowerCase().includes('lidar'))),
          'Webhook push re-analyzes updated README summary and repository metadata tags'
        );
        assert(
          aiImageCalls === 1 && updatedNav?.thumbnail.source === 'ai_generated',
          'README re-analysis reuses cached AI thumbnail without burning duplicate AI image quota'
        );

        // Duplicate delivery ID replay -> 200 ignored_duplicate, 0 extra sync runs
        const countAfterPush = syncExecutionCount;
        const dupRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-GitHub-Event': 'push',
            'X-GitHub-Delivery': 'delivery-push-navstack-v2',
            'X-Hub-Signature-256': signWebhookBody(pushPayload, webhookSecret),
          },
          body: pushPayload,
        });
        const dupJson = await dupRes.json();
        await sleep(60);
        assert(
          dupRes.status === 200 &&
            dupJson.action === 'ignored_duplicate' &&
            syncExecutionCount === countAfterPush &&
            countAfterPush > countBeforePush,
          'Duplicate X-GitHub-Delivery UUID is deduplicated and triggers 0 extra sync runs'
        );

        // Non-default branch push -> ignored
        const devBranchPayload = JSON.stringify({
          ref: 'refs/heads/feature/experimental',
          repository: {
            name: 'NavStack',
            full_name: 'AzizSaddique/NavStack',
            private: false,
            default_branch: 'main',
            owner: { login: 'AzizSaddique' },
          },
        });
        const devBranchRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-GitHub-Event': 'push',
            'X-GitHub-Delivery': 'delivery-dev-branch-001',
            'X-Hub-Signature-256': signWebhookBody(devBranchPayload, webhookSecret),
          },
          body: devBranchPayload,
        });
        const devBranchJson = await devBranchRes.json();
        assert(
          devBranchRes.status === 200 &&
            devBranchJson.action === 'ignored_branch' &&
            syncExecutionCount === countAfterPush,
          'Ignores pushes to non-default branches without triggering sync'
        );

        // Private repository webhook -> ignored
        const privateRepoPayload = JSON.stringify({
          action: 'created',
          repository: {
            name: 'PrivateStealthRepo',
            full_name: 'AzizSaddique/PrivateStealthRepo',
            private: true,
            default_branch: 'main',
            owner: { login: 'AzizSaddique' },
          },
        });
        const privRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-GitHub-Event': 'repository',
            'X-GitHub-Delivery': 'delivery-private-001',
            'X-Hub-Signature-256': signWebhookBody(privateRepoPayload, webhookSecret),
          },
          body: privateRepoPayload,
        });
        const privJson = await privRes.json();
        assert(
          privRes.status === 200 && privJson.action === 'ignored_private',
          'Ignores webhook events for private repositories'
        );

        // Newly created public repository event (urlencoded form format test too!)
        createDynamicRepoEnabled = true;
        const createdJsonObj = {
          action: 'created',
          repository: {
            name: 'RealtimeEdgeMesh',
            full_name: 'AzizSaddique/RealtimeEdgeMesh',
            private: false,
            fork: false,
            archived: false,
            default_branch: 'main',
            owner: { login: 'AzizSaddique' },
          },
        };
        const urlEncodedBody = new URLSearchParams({
          payload: JSON.stringify(createdJsonObj),
        }).toString();

        const createdRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'X-GitHub-Event': 'repository',
            'X-GitHub-Delivery': 'delivery-repo-created-001',
            'X-Hub-Signature-256': signWebhookBody(urlEncodedBody, webhookSecret),
          },
          body: urlEncodedBody,
        });
        assert(
          createdRes.status === 202,
          'Accepts signed application/x-www-form-urlencoded repository.created webhook with HTTP 202'
        );

        const edgeImported = await waitUntil(async () => {
          const p = await store.getProjectBySlug('realtimeedgemesh');
          return Boolean(p);
        });
        assert(edgeImported, 'Webhook repository.created automatically imports new public repository');

        // Curated project webhook push -> preserves curated description & manual thumbnail lock
        const curatedBefore = await store.getProjectBySlug('yexon-impex');
        const yexonPushBody = JSON.stringify({
          ref: 'refs/heads/main',
          repository: {
            name: 'Yexon_impex',
            full_name: 'AzizSaddique/Yexon_impex',
            private: false,
            default_branch: 'main',
            owner: { login: 'AzizSaddique' },
          },
        });
        const countBeforeYexon = syncExecutionCount;
        await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-GitHub-Event': 'push',
            'X-GitHub-Delivery': 'delivery-yexon-push-001',
            'X-Hub-Signature-256': signWebhookBody(yexonPushBody, webhookSecret),
          },
          body: yexonPushBody,
        });
        await waitUntil(() => syncExecutionCount > countBeforeYexon);
        await sleep(40);

        const curatedAfter = await store.getProjectBySlug('yexon-impex');
        assert(
          curatedAfter?.summary === curatedBefore?.summary &&
            curatedAfter?.imageUrl === '/images/workspaceImage.webp' &&
            curatedAfter?.thumbnail.isManual === true,
          'Webhook push on curated project strictly preserves curated copy and manual thumbnail'
        );
      } finally {
        server.close();
      }
    }

    // ----------------------------------------------------
    // 4. Rate-Limit Backoff & Graceful Sync Failure Handling Tests
    // ----------------------------------------------------
    console.log('\n4. GitHub Rate-Limit Backoff & Graceful Failure Recovery Tests:');
    {
      const errDir = path.join(tmpDir, 'failures');
      const store = new ProjectStore({ storageDir: errDir, publicMirrorDir: null });
      const generator = createMockThumbnailGenerator(mockAiPng);

      let simulateRateLimit = false;
      let simulateBrokenRepoReadme = true;
      let upstreamApiCalls = 0;

      const fetcher: GithubFetcher = {
        listUserRepos: async () => {
          upstreamApiCalls++;
          if (simulateRateLimit) {
            throw new GitHubRateLimitError(
              'GitHub API rate limit reached (HTTP 403).',
              Date.now() + 120_000
            );
          }
          return {
            rateLimitRemaining: 50,
            repos: [
              {
                id: 4001,
                name: 'BrokenRepo',
                full_name: 'AzizSaddique/BrokenRepo',
                html_url: 'https://github.com/AzizSaddique/BrokenRepo',
                description: 'Repo whose README fetch throws transiently.',
                language: 'Python',
                default_branch: 'main',
                pushed_at: '2026-11-20T10:00:00Z',
                updated_at: '2026-11-20T10:00:00Z',
              },
              {
                id: 4002,
                name: 'HealthySiblingRepo',
                full_name: 'AzizSaddique/HealthySiblingRepo',
                html_url: 'https://github.com/AzizSaddique/HealthySiblingRepo',
                description: 'Healthy sibling repository that must still succeed.',
                language: 'TypeScript',
                default_branch: 'main',
                pushed_at: '2026-11-20T11:00:00Z',
                updated_at: '2026-11-20T11:00:00Z',
              },
            ],
          };
        },
        fetchReadme: async (_owner, repo) => {
          if (repo === 'BrokenRepo' && simulateBrokenRepoReadme) {
            throw new Error('Simulated upstream network socket hang up');
          }
          return `# ${repo}\nResilient distributed system service.`;
        },
        fetchTreePaths: async () => ({ paths: ['README.md'], rateLimitRemaining: 48 }),
      };

      const syncService = new GithubProjectSyncService({
        store,
        generator,
        fetcher,
        analyzer: heuristicOnlyAnalyzer,
      });

      // Partial per-repo failure test
      const partialSummary = await syncService.syncAllRepositories();
      const healthyProj = await store.getProjectBySlug('healthysiblingrepo');
      assert(
        partialSummary.errors.length === 1 &&
          partialSummary.errors[0].repo === 'AzizSaddique/BrokenRepo' &&
          partialSummary.processed === 1 &&
          Boolean(healthyProj),
        'Per-repository failure is isolated in summary.errors while healthy sibling repos sync cleanly'
      );

      // Full upstream GitHub rate-limit error test
      simulateRateLimit = true;
      const beforeProjects = await store.listProjects();
      const rateLimitSummary = await syncService.syncAllRepositories();
      const afterProjects = await store.listProjects();

      assert(
        syncService.getStatus().status === 'error' &&
          rateLimitSummary.errors.length === 1 &&
          afterProjects.length === beforeProjects.length,
        'Upstream GitHub 403 rate-limit failure does not crash server or delete existing projects'
      );
      assert(
        syncService.isRateLimited() === true &&
          Boolean(syncService.getStatus().rateLimitResetAt) &&
          syncService.shouldAutoSync(afterProjects) === false,
        'Rate-limit error activates backoff window and suppresses lazy auto-sync'
      );

      // Scheduled background sync skips upstream GitHub calls while rate-limited
      const callsDuringCooldownStart = upstreamApiCalls;
      const skippedScheduled = await syncService.enqueueSync({ trigger: 'scheduled' });
      assert(
        skippedScheduled.skippedRateLimited === true &&
          upstreamApiCalls === callsDuringCooldownStart,
        'Scheduled sync skips upstream GitHub API requests during active rate-limit backoff'
      );

      // Recovery once rate-limit resets
      syncService.clearRateLimitCooldown();
      simulateRateLimit = false;
      simulateBrokenRepoReadme = false;
      const recoveredSummary = await syncService.syncAllRepositories();
      const recoveredBroken = await store.getProjectBySlug('brokenrepo');
      assert(
        recoveredSummary.errors.length === 0 &&
          Boolean(recoveredBroken) &&
          syncService.getStatus().status === 'completed',
        'Sync recovers cleanly once rate-limit backoff clears and imports previously failed repo'
      );
    }

    // ----------------------------------------------------
    // 5. Renamed, Archived, Deleted & Privatized Repository Safety + Counters
    // ----------------------------------------------------
    console.log('\n5. Renamed, Archived, Deleted & Privatized Repository Safety + Summary Counters:');
    {
      const lifecycleDir = path.join(tmpDir, 'lifecycle');
      const store = new ProjectStore({ storageDir: lifecycleDir, publicMirrorDir: null });
      const generator = createMockThumbnailGenerator(mockAiPng);

      let currentRepos: GitHubRepoInput[] = [
        {
          id: 5001,
          name: 'OldRoboticsTool',
          full_name: 'AzizSaddique/OldRoboticsTool',
          html_url: 'https://github.com/AzizSaddique/OldRoboticsTool',
          description: 'Autonomous navigation visualizer in Python and ROS 2.',
          language: 'Python',
          topics: ['ros2', 'robotics'],
          default_branch: 'main',
          pushed_at: '2026-11-15T10:00:00Z',
          updated_at: '2026-11-15T10:00:00Z',
          owner: { login: 'AzizSaddique' },
        },
        {
          id: 5002,
          name: 'ArchiveCandidateRepo',
          full_name: 'AzizSaddique/ArchiveCandidateRepo',
          html_url: 'https://github.com/AzizSaddique/ArchiveCandidateRepo',
          description: 'Temporary telemetry sandbox repository.',
          language: 'TypeScript',
          default_branch: 'main',
          pushed_at: '2026-11-15T10:00:00Z',
          updated_at: '2026-11-15T10:00:00Z',
          owner: { login: 'AzizSaddique' },
        },
        {
          id: 5003,
          name: 'WebhookDeleteTarget',
          full_name: 'AzizSaddique/WebhookDeleteTarget',
          html_url: 'https://github.com/AzizSaddique/WebhookDeleteTarget',
          description: 'Repository later deleted/privatized via GitHub webhook.',
          language: 'Go',
          default_branch: 'main',
          pushed_at: '2026-11-15T10:00:00Z',
          updated_at: '2026-11-15T10:00:00Z',
          owner: { login: 'AzizSaddique' },
        },
      ];
      let failFetch = false;

      const fetcher: GithubFetcher = {
        listUserRepos: async () => {
          if (failFetch) {
            throw new Error('Transient GitHub outage');
          }
          return { repos: currentRepos, rateLimitRemaining: 4900 };
        },
        fetchReadme: async (_owner, repoName) => `# ${repoName}\nVerified project README for ${repoName}.`,
        fetchTreePaths: async () => ({ paths: ['README.md'], rateLimitRemaining: 4899 }),
      };

      const syncService = new GithubProjectSyncService({
        store,
        generator,
        fetcher,
        analyzer: heuristicOnlyAnalyzer,
      });

      const firstRun = await syncService.syncAllRepositories();
      assert(
        firstRun.added === 3 &&
          firstRun.updated === 0 &&
          firstRun.skipped === 0 &&
          firstRun.removed === 0,
        'Initial sync reports added=3, updated=0, skipped=0, removed=0'
      );

      // Repeat unchanged sync -> skipped=3, added=0, updated=0, removed=0
      const repeatRun = await syncService.syncAllRepositories();
      assert(
        repeatRun.added === 0 &&
          repeatRun.updated === 0 &&
          repeatRun.skipped === 3 &&
          repeatRun.removed === 0,
        'Unchanged repeat sync reports skipped=3 with 0 additions or re-generations'
      );

      // Rename repo 5001 (OldRoboticsTool -> NewRoboticsTool) + archive repo 5002
      const countBeforeRename = (await store.listProjects()).length;
      currentRepos = [
        {
          id: 5001,
          name: 'NewRoboticsTool',
          full_name: 'AzizSaddique/NewRoboticsTool',
          html_url: 'https://github.com/AzizSaddique/NewRoboticsTool',
          description: 'Renamed autonomous navigation visualizer in Python and ROS 2.',
          language: 'Python',
          topics: ['ros2', 'robotics'],
          default_branch: 'main',
          pushed_at: '2026-12-07T12:00:00Z',
          updated_at: '2026-12-07T12:00:00Z',
          owner: { login: 'AzizSaddique' },
        },
        {
          id: 5002,
          name: 'ArchiveCandidateRepo',
          full_name: 'AzizSaddique/ArchiveCandidateRepo',
          html_url: 'https://github.com/AzizSaddique/ArchiveCandidateRepo',
          description: 'Temporary telemetry sandbox repository.',
          language: 'TypeScript',
          archived: true,
          default_branch: 'main',
          pushed_at: '2026-11-15T10:00:00Z',
          updated_at: '2026-11-15T10:00:00Z',
          owner: { login: 'AzizSaddique' },
        },
        {
          id: 5003,
          name: 'WebhookDeleteTarget',
          full_name: 'AzizSaddique/WebhookDeleteTarget',
          html_url: 'https://github.com/AzizSaddique/WebhookDeleteTarget',
          description: 'Repository later deleted/privatized via GitHub webhook.',
          language: 'Go',
          default_branch: 'main',
          pushed_at: '2026-11-15T10:00:00Z',
          updated_at: '2026-11-15T10:00:00Z',
          owner: { login: 'AzizSaddique' },
        },
      ];

      const renameAndArchiveRun = await syncService.syncAllRepositories();
      const afterRenameProjects = await store.listProjects();
      assert(
        renameAndArchiveRun.updated === 1 &&
          renameAndArchiveRun.skipped === 1 &&
          renameAndArchiveRun.removed === 1 &&
          renameAndArchiveRun.added === 0,
        'Rename + archive run reports updated=1, skipped=1, removed=1, added=0'
      );
      assert(
        !(await store.getProjectBySlug('oldroboticstool')) &&
          Boolean(await store.getProjectBySlug('newroboticstool')) &&
          !(await store.getProjectBySlug('archivecandidaterepo')) &&
          afterRenameProjects.length === countBeforeRename - 1,
        'Renamed repo replaces old slug with zero duplicates and archived repo is safely removed'
      );
      assert(
        afterRenameProjects.filter((p) => p.isCurated).length === 3,
        'All 3 curated projects remain intact even when not present in upstream listUserRepos'
      );

      // Upstream error must never remove existing projects
      failFetch = true;
      const errRun = await syncService.syncAllRepositories();
      failFetch = false;
      assert(
        errRun.errors.length === 1 &&
          errRun.removed === 0 &&
          (await store.listProjects()).length === afterRenameProjects.length,
        'GitHub API failure aborts reconciliation safely with removed=0 and preserves existing projects'
      );

      // Webhook privatized / deleted / archived event safely removes non-curated repo while protecting curated repos
      const webhookSecret = 'whsec_lifecycle_1234567890abcdef1234567890abcdef';
      const app = createApp({
        projectStore: store,
        syncService,
        webhookOptions: { webhookSecret, githubUsername: 'AzizSaddique' },
      });
      const server = http.createServer(app);
      await new Promise<void>((resolve) => server.listen(0, () => resolve()));
      const port = (server.address() as { port: number }).port;
      const hookUrl = `http://127.0.0.1:${port}/api/webhooks/github`;

      try {
        const privatizedBody = JSON.stringify({
          action: 'privatized',
          repository: {
            id: 5003,
            name: 'WebhookDeleteTarget',
            full_name: 'AzizSaddique/WebhookDeleteTarget',
            private: true,
            owner: { login: 'AzizSaddique' },
          },
        });
        const privRes = await fetch(hookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-GitHub-Event': 'repository',
            'X-GitHub-Delivery': 'delivery-privatize-5003',
            'X-Hub-Signature-256': signWebhookBody(privatizedBody, webhookSecret),
          },
          body: privatizedBody,
        });
        const privJson = await privRes.json();
        const removedOk = await waitUntil(
          async () => !(await store.getProjectBySlug('webhookdeletetarget'))
        );
        assert(
          privRes.status === 202 && privJson.action === 'removal_queued' && removedOk,
          'Webhook repository.privatized queues removal and deletes non-curated project'
        );

        // Curated project must NEVER be removed by a repository.deleted webhook
        const curatedDeleteBody = JSON.stringify({
          action: 'deleted',
          repository: {
            name: 'Yexon_impex',
            full_name: 'AzizSaddique/Yexon_impex',
            private: false,
            owner: { login: 'AzizSaddique' },
          },
        });
        await fetch(hookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-GitHub-Event': 'repository',
            'X-GitHub-Delivery': 'delivery-curated-delete-guard',
            'X-Hub-Signature-256': signWebhookBody(curatedDeleteBody, webhookSecret),
          },
          body: curatedDeleteBody,
        });
        await sleep(50);
        const curatedStillPresent = await store.getProjectBySlug('yexon-impex');
        assert(
          Boolean(curatedStillPresent && curatedStillPresent.isCurated === true),
          'Curated project is strictly protected from webhook deletion'
        );
      } finally {
        server.close();
      }
    }
  } finally {
    setDatabaseMockDisconnected(false);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log('\n====================================================');
  console.log(`📊 Sync Automation & Webhook Test Summary: ${passed} Passed, ${failed} Failed`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal error during sync automation test suite:', err);
  process.exit(1);
});
