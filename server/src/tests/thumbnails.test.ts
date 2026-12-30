import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import sharp from 'sharp';
import { createApp } from '../app.js';
import { setDatabaseMockDisconnected } from '../config/database.js';
import { ProjectModel } from '../models/Project.js';
import { ProjectThumbnailModel } from '../models/ProjectThumbnail.js';
import {
  GithubFetcher,
  GithubProjectSyncService,
} from '../services/githubProjectSyncService.js';
import { ProjectStore } from '../services/projectStore.js';
import {
  analyzeRepositoryContext,
  normalizeTags,
  RepoAiAnalyzerService,
} from '../services/repoAnalyzer.js';
import {
  inspectRepositoryVisuals,
  isSafePublicHttpsUrl,
  rankRepoVisualCandidates,
} from '../services/repoAssetInspector.js';
import {
  buildHonestThumbnailPrompt,
  ThumbnailGeneratorService,
} from '../services/thumbnailGeneratorService.js';
import {
  processToResponsiveThumbnails,
  renderCyberSchematicWebpVariants,
} from '../services/thumbnailImageProcessor.js';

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

async function createTestPng(width: number, height: number, color = { r: 24, g: 38, b: 52 }): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: color,
    },
  })
    .png()
    .toBuffer();
}

async function runTests() {
  console.log('\n====================================================');
  console.log('🧪 Starting Project Sync & Thumbnail System Test Suite');
  console.log('====================================================\n');

  setDatabaseMockDisconnected(true);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-thumb-test-'));

  try {
    // ----------------------------------------------------
    // 1. Repository Asset Inspector & Security Tests
    // ----------------------------------------------------
    console.log('1. Repository Asset Inspector & SSRF Guardrail Tests:');

    const sampleReadme = [
      '# Smart Telemetry System',
      '![Build Status](https://img.shields.io/github/actions/workflow/status/AzizSaddique/demo/ci.yml)',
      '![Profile Views](https://komarev.com/ghpvc/?username=AzizSaddique)',
      '![Architecture Overview](https://github.com/AzizSaddique/demo/blob/main/docs/system-architecture-diagram.png)',
      '<img src="./screenshots/live-dashboard-ui.png" alt="Live Dashboard Screenshot" />',
      '![Unsafe Local](http://127.0.0.1:5000/internal.png)',
      '![Unsafe Metadata](https://169.254.169.254/latest/meta-data/)',
      '![Traversal](../../etc/passwd.png)',
    ].join('\n');

    const sampleTreePaths = [
      'src-tauri/icons/Square310x310Logo.png',
      'android/app/src/main/res/mipmap-hdpi/ic_launcher.png',
      'frontend/public/vite.svg',
      'frontend/public/placeholder.svg',
      'frontend/src/assets/gloves/14.jpg',
      'docs/bench-banner.webp',
    ];

    const ranked = rankRepoVisualCandidates({
      owner: 'AzizSaddique',
      repo: 'demo',
      defaultBranch: 'main',
      readmeText: sampleReadme,
      treePaths: sampleTreePaths,
    });

    assert(ranked.length === 3, 'Extracts genuine visuals while rejecting badges, icons, catalog items, and unsafe URLs');
    assert(
      ranked[0]?.source === 'repo_screenshot' &&
        ranked[0].url === 'https://raw.githubusercontent.com/AzizSaddique/demo/main/screenshots/live-dashboard-ui.png',
      'Ranks genuine README screenshot first and resolves relative path to raw.githubusercontent.com'
    );
    assert(
      ranked[1]?.source === 'repo_diagram' &&
        ranked[1].url === 'https://raw.githubusercontent.com/AzizSaddique/demo/main/docs/system-architecture-diagram.png',
      'Converts GitHub /blob/ URL to raw.githubusercontent.com and classifies diagram accurately'
    );
    assert(!isSafePublicHttpsUrl('http://example.com/image.png'), 'Rejects non-HTTPS external image URLs');
    assert(!isSafePublicHttpsUrl('https://localhost/image.png'), 'Rejects localhost SSRF targets');
    assert(!isSafePublicHttpsUrl('https://169.254.169.254/latest/meta-data'), 'Rejects IP literal / cloud metadata SSRF targets');
    assert(isSafePublicHttpsUrl('https://raw.githubusercontent.com/AzizSaddique/demo/main/ui.png'), 'Accepts valid HTTPS raw.githubusercontent.com URL');

    const tinyPng = await createTestPng(64, 64);
    const validScreenshotPng = await createTestPng(960, 540);
    const maliciousSvg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><script>alert(1)</script></svg>',
      'utf8'
    );

    const inspectedSkipTinyAndScript = await inspectRepositoryVisuals({
      owner: 'AzizSaddique',
      repo: 'demo',
      defaultBranch: 'main',
      readmeText: [
        '![Diagram](./docs/architecture-diagram.svg)',
        '![Tiny](./screenshots/tiny-ui.png)',
        '![Real UI](./screenshots/dashboard-preview.png)',
      ].join('\n'),
      fetchBinary: async (url) => {
        if (url.endsWith('architecture-diagram.svg')) {
          return { ok: true, contentType: 'image/svg+xml', buffer: maliciousSvg };
        }
        if (url.endsWith('tiny-ui.png')) {
          return { ok: true, contentType: 'image/png', buffer: tinyPng };
        }
        return { ok: true, contentType: 'image/png', buffer: validScreenshotPng };
      },
    });

    assert(
      Boolean(
        inspectedSkipTinyAndScript &&
          inspectedSkipTinyAndScript.originalUrl.endsWith('dashboard-preview.png') &&
          inspectedSkipTinyAndScript.width === 960
      ),
      'Rejects scripted SVGs and <320x180 icons, selecting verified full-size screenshot'
    );

    // ----------------------------------------------------
    // 2. Repository Analyzer & Honest Prompt Tests
    // ----------------------------------------------------
    console.log('\n2. Repository Analyzer & Honest Cyber-Industrial Prompt Tests:');

    const sqlContext = analyzeRepositoryContext(
      {
        id: 101,
        name: 'Airbnb-Database-project',
        full_name: 'AzizSaddique/Airbnb-Database-project',
        html_url: 'https://github.com/AzizSaddique/Airbnb-Database-project',
        language: 'TSQL',
        description: 'Table of Contents 1. Introduction 2. Database Implementation',
      },
      '',
      ['schema/tables.sql', 'procedures/booking.sql']
    );
    assert(sqlContext.domain === 'database', 'Classifies T-SQL repository into database domain');

    const tauriContext = analyzeRepositoryContext(
      {
        id: 102,
        name: 'MultiAgentDesk',
        full_name: 'AzizSaddique/MultiAgentDesk',
        html_url: 'https://github.com/AzizSaddique/MultiAgentDesk',
        language: 'Python',
      },
      '',
      ['src-tauri/Cargo.toml', 'src/App.tsx']
    );
    assert(tauriContext.domain === 'ai_desktop', 'Classifies Tauri + multi-agent repository into ai_desktop domain');

    const rosContext = analyzeRepositoryContext(
      {
        id: 103,
        name: 'ROS2',
        full_name: 'AzizSaddique/ROS2',
        html_url: 'https://github.com/AzizSaddique/ROS2',
        language: 'Python',
        description: 'ROS2 autonomous navigation nodes and LiDAR SLAM setup',
      },
      '',
      ['src/lidar_node.py']
    );
    assert(rosContext.domain === 'robotics', 'Classifies ROS 2 repository into robotics domain');

    const aiAnalyzer = new RepoAiAnalyzerService();
    aiAnalyzer.setClient({
      models: {
        generateContent: async () => ({
          text: JSON.stringify({
            subtitle: 'Normalized T-SQL Booking & Relational Schema Suite',
            domain: 'database',
            summary: 'Relational database implementation for property bookings featuring normalized tables, triggers, views, and T-SQL stored procedures.',
            tags: ['T-SQL', 'SQL Server', 'Stored Procedures', 'Triggers'],
            highlights: [
              'Engineered relational schema with foreign-key integrity constraints.',
              'Implemented automated booking validation triggers and views.',
            ],
          }),
        }),
      },
    });
    const enrichedSql = await aiAnalyzer.analyze(
      {
        id: 101,
        name: 'Airbnb-Database-project',
        full_name: 'AzizSaddique/Airbnb-Database-project',
        html_url: 'https://github.com/AzizSaddique/Airbnb-Database-project',
        language: 'TSQL',
      },
      '# Airbnb Database\nRelational database with triggers, stored procedures, and views.',
      ['schema.sql']
    );
    assert(
      enrichedSql.subtitle.includes('Normalized T-SQL') && enrichedSql.tags.includes('Stored Procedures'),
      'AI README analyzer enriches repository summary, subtitle, and tags when configured'
    );

    const promptText = buildHonestThumbnailPrompt(enrichedSql);
    assert(
      promptText.includes('#060f17') && promptText.includes('#aae02e'),
      'Generated prompt enforces portfolio dark cyber-industrial + electric-lime palette'
    );
    assert(
      promptText.includes('NOT a product UI') &&
        promptText.includes('Do NOT draw any fake application screenshots'),
      'Generated prompt strictly forbids fake UI screenshots, browser chrome, and text'
    );

    // 2b: Project data quality — tag normalization, domain accuracy, boilerplate filtering
    const normalizedSql = normalizeTags(['TSQL', 'SQL / T-SQL', 'sql', 'Database']);
    assert(
      normalizedSql.length === 2 &&
        normalizedSql.includes('SQL / T-SQL') &&
        normalizedSql.includes('Database'),
      'normalizeTags merges TSQL, SQL, and SQL / T-SQL into a single canonical label'
    );

    const normalizedRn = normalizeTags(['react-native', 'React Native', 'typescript', 'TypeScript', 'custom-topic']);
    assert(
      normalizedRn.length === 3 &&
        normalizedRn[0] === 'React Native' &&
        normalizedRn[1] === 'TypeScript' &&
        normalizedRn[2] === 'custom-topic',
      'normalizeTags deduplicates case-insensitively and preserves repo-specific topics'
    );

    const pwGenContext = analyzeRepositoryContext(
      {
        id: 104,
        name: 'Password-Generator-app',
        full_name: 'AzizSaddique/Password-Generator-app',
        html_url: 'https://github.com/AzizSaddique/Password-Generator-app',
        language: 'TypeScript',
        description:
          'I recently began my React Native journey to build cross-platform mobile apps. My goal is to integrate AI and IoT (Arduino) for automation.',
      },
      'This is a new React Native project, bootstrapped using @react-native-community/cli.',
      ['App.tsx', 'android/app/build.gradle', 'ios/Podfile', 'metro.config.js']
    );
    assert(
      pwGenContext.domain === 'mobile_app' &&
        !pwGenContext.summary.includes('@react-native-community/cli') &&
        !pwGenContext.fullDescription.includes('Engineered with'),
      'Password-Generator-app classifies as mobile_app, filters RN CLI boilerplate, and omits template suffix'
    );

    const aiDeskGuard = new RepoAiAnalyzerService();
    aiDeskGuard.setClient({
      models: {
        generateContent: async () => ({
          text: JSON.stringify({
            subtitle: 'Multi-phase audit pipeline',
            domain: 'data_science',
            summary: 'Multi-phase workspace coordinating structured audit outputs and verification workflows.',
            tags: ['python', 'Python', 'tauri', 'Tauri'],
            highlights: [
              'Coordinates multi-phase verification workflows.',
              'Provides desktop packaging structure via src-tauri.',
            ],
          }),
        }),
      },
    });
    const aiDeskContext = await aiDeskGuard.analyze(
      {
        id: 105,
        name: 'MultiAgentDesk',
        full_name: 'AzizSaddique/MultiAgentDesk',
        html_url: 'https://github.com/AzizSaddique/MultiAgentDesk',
        language: 'Python',
      },
      '# MultiAgentDesk\nMulti-agent desktop workspace built with Tauri and Python.',
      ['audit_output/a.csv', 'audit_output/b.csv', 'src-tauri/Cargo.toml', 'package.json']
    );
    assert(
      aiDeskContext.domain === 'ai_desktop' &&
        aiDeskContext.tags.length === 2 &&
        aiDeskContext.tags.includes('Python') &&
        aiDeskContext.tags.includes('Tauri') &&
        !aiDeskContext.fullDescription.includes('Engineered with'),
      'MultiAgentDesk preserves structural ai_desktop domain against AI override and normalizes AI tags'
    );

    const bloodDbContext = analyzeRepositoryContext(
      {
        id: 106,
        name: 'Blood-doonation-Database-project',
        full_name: 'AzizSaddique/Blood-doonation-Database-project',
        html_url: 'https://github.com/AzizSaddique/Blood-doonation-Database-project',
        language: null,
        description: null,
      },
      'Blood Donation Management System Database  The Blood Donation Management System database tracks donor records and supply levels.',
      ['schema.sql']
    );
    assert(
      !bloodDbContext.summary.includes('  ') &&
        !bloodDbContext.summary.startsWith('Blood Donation Management System Database The'),
      'cleanText removes duplicated title prefix and collapses malformed double spaces'
    );

    const noLangContext = analyzeRepositoryContext(
      {
        id: 107,
        name: 'Full-Stack-Project',
        full_name: 'AzizSaddique/Full-Stack-Project',
        html_url: 'https://github.com/AzizSaddique/Full-Stack-Project',
        language: null,
        description: null,
      },
      '',
      ['README.md']
    );
    assert(
      !noLangContext.summary.includes('TypeScript'),
      'Fallback description does not fabricate TypeScript when GitHub language is null'
    );

    // ----------------------------------------------------
    // 3. Sharp Image Normalization & Fallback Variants
    // ----------------------------------------------------
    console.log('\n3. Sharp Responsive 16:9 WebP Processing Tests:');

    const landscapeInput = await createTestPng(1600, 900, { r: 15, g: 25, b: 35 });
    const portraitDiagramInput = await createTestPng(600, 1000, { r: 25, g: 40, b: 55 });

    const landscapeVariants = await processToResponsiveThumbnails(landscapeInput);
    const l640Meta = await sharp(landscapeVariants.w640.buffer).metadata();
    const l1280Meta = await sharp(landscapeVariants.w1280.buffer).metadata();
    assert(
      l640Meta.format === 'webp' && l640Meta.width === 640 && l640Meta.height === 360,
      'Landscape input produces exact 640x360 WebP card variant'
    );
    assert(
      l1280Meta.format === 'webp' && l1280Meta.width === 1280 && l1280Meta.height === 720,
      'Landscape input produces exact 1280x720 WebP high-DPI variant'
    );

    const portraitVariants = await processToResponsiveThumbnails(portraitDiagramInput);
    const p640Meta = await sharp(portraitVariants.w640.buffer).metadata();
    const p1280Meta = await sharp(portraitVariants.w1280.buffer).metadata();
    assert(
      p640Meta.format === 'webp' && p640Meta.width === 640 && p640Meta.height === 360 &&
      p1280Meta.format === 'webp' && p1280Meta.width === 1280 && p1280Meta.height === 720,
      'Portrait/diagram input is letterboxed cleanly into exact 640x360 and 1280x720 WebP variants'
    );

    const schematicVariants = await renderCyberSchematicWebpVariants(rosContext);
    const sMeta = await sharp(schematicVariants.w640.buffer).metadata();
    assert(
      sMeta.format === 'webp' && sMeta.width === 640 && sMeta.height === 360,
      'Cyber-industrial SVG schematic fallback rasterizes to valid 640x360 WebP'
    );

    // ----------------------------------------------------
    // 4. Mongoose Schema Validation Tests
    // ----------------------------------------------------
    console.log('\n4. Mongoose Schema Validation Tests:');

    const validProjectDoc = new ProjectModel({
      slug: 'ros2',
      title: 'ROS 2 Autonomous Robotics Workspace',
      subtitle: 'Autonomous Navigation Stack',
      category: 'ROBOTICS & AUTONOMY // ROS 2',
      domain: 'robotics',
      period: '2026',
      summary: 'ROS 2 nodes and SLAM kinematics.',
      fullDescription: 'Full description of ROS 2 robotics project.',
      imageUrl: '/api/projects/thumbnails/ros2?w=640',
      thumbnail: {
        url: '/api/projects/thumbnails/ros2?w=640',
        source: 'ai_generated',
        isManual: false,
        alt: 'ROS 2 conceptual thumbnail',
        width: 640,
        height: 360,
        aspectRatio: '16:9',
      },
      tags: ['ROS 2', 'Python'],
      isCurated: false,
      displayOrder: 100,
    });
    const validDocErr = await validProjectDoc.validate().then(() => null, (e: unknown) => e);
    assert(validDocErr === null, 'Valid ProjectModel document passes Mongoose validation');

    const invalidProjectDoc = new ProjectModel({
      slug: '',
      title: 'Broken Project',
      subtitle: 'Sub',
      category: 'CAT',
      domain: 'robotics',
      summary: 'Summary',
      fullDescription: 'Full',
      imageUrl: '',
      thumbnail: {
        url: '/x.webp',
        source: 'fake_source_not_allowed',
        isManual: false,
        alt: 'Alt',
      },
    });
    const invalidDocErr = await invalidProjectDoc.validate().then(() => null, (e: unknown) => e);
    assert(Boolean(invalidDocErr), 'Invalid thumbnail.source / missing slug fails ProjectModel validation');

    const validThumbDoc = new ProjectThumbnailModel({
      key: 'ros2:640w',
      slug: 'ros2',
      variant: '640w',
      mimeType: 'image/webp',
      width: 640,
      height: 360,
      sizeBytes: schematicVariants.w640.sizeBytes,
      sha256: schematicVariants.w640.sha256,
      source: 'ai_generated',
      data: schematicVariants.w640.buffer,
    });
    const validThumbErr = await validThumbDoc.validate().then(() => null, (e: unknown) => e);
    assert(validThumbErr === null, 'Valid ProjectThumbnailModel binary document passes Mongoose validation');

    // ----------------------------------------------------
    // 5. End-to-End Sync, Reuse, & Manual Lock Protection
    // ----------------------------------------------------
    console.log('\n5. GitHub Sync Pipeline, Caching Reuse, & Manual Lock Tests:');

    const tempStore = new ProjectStore({ storageDir: tmpDir, publicMirrorDir: null });
    const tempGenerator = new ThumbnailGeneratorService();
    const mockAiPngBuffer = await createTestPng(1280, 720, { r: 12, g: 24, b: 32 });
    let aiCallCount = 0;

    tempGenerator.setClient({
      models: {
        generateContent: async () => {
          aiCallCount++;
          return {
            candidates: [
              {
                content: {
                  parts: [
                    {
                      inlineData: {
                        data: mockAiPngBuffer.toString('base64'),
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

    const disabledAiTextAnalyzer = new RepoAiAnalyzerService();
    disabledAiTextAnalyzer.setForceDisabled(true);

    let needsAiPushedAt = '2026-10-01T12:00:00Z';
    const mockRepoScreenshotPng = await createTestPng(800, 500, { r: 18, g: 42, b: 28 });

    const mockFetcher: GithubFetcher = {
      listUserRepos: async () => ({
        rateLimitRemaining: 59,
        repos: [
          {
            id: 201,
            name: 'WithScreenshot',
            full_name: 'AzizSaddique/WithScreenshot',
            html_url: 'https://github.com/AzizSaddique/WithScreenshot',
            description: 'IoT telemetry dashboard with live hardware monitoring.',
            language: 'TypeScript',
            default_branch: 'main',
            pushed_at: '2026-10-01T10:00:00Z',
            updated_at: '2026-10-01T10:00:00Z',
          },
          {
            id: 202,
            name: 'NeedsAiConcept',
            full_name: 'AzizSaddique/NeedsAiConcept',
            html_url: 'https://github.com/AzizSaddique/NeedsAiConcept',
            description: 'Backend MQTT message broker and telemetry API.',
            language: 'TypeScript',
            default_branch: 'main',
            pushed_at: needsAiPushedAt,
            updated_at: needsAiPushedAt,
          },
          {
            id: 203,
            name: 'Yexon_impex',
            full_name: 'AzizSaddique/Yexon_impex',
            html_url: 'https://github.com/AzizSaddique/Yexon_impex',
            description: 'Enterprise logistics portal.',
            language: 'TypeScript',
            default_branch: 'main',
            pushed_at: '2026-10-02T09:00:00Z',
            updated_at: '2026-10-02T09:00:00Z',
          },
          {
            id: 204,
            name: 'AzizSaddique',
            full_name: 'AzizSaddique/AzizSaddique',
            html_url: 'https://github.com/AzizSaddique/AzizSaddique',
            description: 'Profile README',
            default_branch: 'main',
            pushed_at: '2026-10-02T09:00:00Z',
          },
        ],
      }),
      fetchReadme: async (_owner, repo) => {
        if (repo === 'WithScreenshot') {
          return '# WithScreenshot\n![Live App Screenshot](./docs/app-dashboard.png)';
        }
        return '# NeedsAiConcept\nHeadless MQTT backend service without screenshots.';
      },
      fetchTreePaths: async (_owner, repo) => ({
        rateLimitRemaining: 55,
        paths: repo === 'WithScreenshot' ? ['docs/app-dashboard.png', 'src/index.ts'] : ['src/server.ts'],
      }),
      fetchBinary: async (url) => {
        if (url.includes('WithScreenshot') && url.endsWith('app-dashboard.png')) {
          return { ok: true, contentType: 'image/png', buffer: mockRepoScreenshotPng };
        }
        return { ok: false, contentType: '', buffer: Buffer.alloc(0) };
      },
    };

    const tempSync = new GithubProjectSyncService({
      store: tempStore,
      generator: tempGenerator,
      fetcher: mockFetcher,
      analyzer: disabledAiTextAnalyzer,
    });

    const firstSync = await tempSync.syncAllRepositories();
    assert(firstSync.totalDiscovered === 3, 'Excludes profile README repo and discovers 3 eligible repositories');
    assert(firstSync.repoVisuals === 1, 'Selects genuine repository screenshot when available');
    assert(firstSync.aiGenerated === 1 && aiCallCount === 1, 'Invokes AI thumbnail generator only for repo lacking genuine visuals');
    assert(firstSync.skippedManual === 1, 'Skips overwriting manually locked curated Yexon_impex project');

    const withScreenshotProj = await tempStore.getProjectBySlug('withscreenshot');
    const needsAiProj = await tempStore.getProjectBySlug('needsaiconcept');
    const curatedYexon = await tempStore.getProjectBySlug('yexon-impex');
    const curatedEco = await tempStore.getProjectBySlug('ecoplugify');

    assert(withScreenshotProj?.thumbnail.source === 'repo_screenshot', 'WithScreenshot saved with source="repo_screenshot"');
    assert(needsAiProj?.thumbnail.source === 'ai_generated', 'NeedsAiConcept saved with source="ai_generated"');
    assert(
      curatedYexon?.thumbnail.isManual === true && curatedYexon.imageUrl === '/images/workspaceImage.webp',
      'Curated Yexon Impex retains manual thumbnail "/images/workspaceImage.webp"'
    );
    assert(
      curatedEco?.thumbnail.isManual === true && curatedEco.imageUrl === '/images/ecoplugify/hardware-prototype-640.webp',
      'Curated EcoPlugify retains manual hardware prototype photo'
    );

    // Second sync (unchanged pushed_at) -> zero AI calls
    const secondSync = await tempSync.syncAllRepositories();
    assert(secondSync.reused === 2 && aiCallCount === 1, 'Second sync reuses stored repo & AI thumbnails with 0 new AI calls');

    // Third sync (pushed_at updated on NeedsAiConcept, still no repo screenshot) -> still reuses stored AI thumbnail!
    needsAiPushedAt = '2026-11-15T18:30:00Z';
    const thirdSync = await tempSync.syncAllRepositories();
    assert(thirdSync.reused === 2 && aiCallCount === 1, 'New commit on repo without screenshots still reuses cached AI thumbnail');

    // ----------------------------------------------------
    // 6. Express HTTP Endpoints, Headers, & Manual Override API
    // ----------------------------------------------------
    console.log('\n6. Express HTTP Endpoints, Security Headers, & Manual Override API Tests:');

    const app = createApp({ projectStore: tempStore, syncService: tempSync });
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, () => resolve()));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const listRes = await fetch(`${baseUrl}/api/projects`, {
        headers: { Origin: 'http://127.0.0.1:3000' },
      });
      const listJson = await listRes.json();
      assert(listRes.status === 200 && listJson.status === 'ok', 'GET /api/projects returns HTTP 200 ok');
      assert(
        listRes.headers.get('access-control-allow-origin') === 'http://127.0.0.1:3000',
        'GET /api/projects permits local dev CORS origin (http://127.0.0.1:3000)'
      );
      assert(
        Array.isArray(listJson.projects) &&
          listJson.projects.length === 5 &&
          listJson.projects.every((p: any) => Boolean(p.imageUrl && p.thumbnail?.url)),
        'GET /api/projects returns all 3 curated + 2 imported projects with valid visuals'
      );

      const singleRes = await fetch(`${baseUrl}/api/projects/needsaiconcept`);
      assert(singleRes.status === 200, 'GET /api/projects/:slug returns HTTP 200 for imported project');

      const notFoundProjRes = await fetch(`${baseUrl}/api/projects/non-existent-repo`);
      assert(notFoundProjRes.status === 404, 'GET /api/projects/:slug returns HTTP 404 for unknown slug');

      // Thumbnail binary 640w + headers + ETag 304
      const thumb640Res = await fetch(`${baseUrl}/api/projects/thumbnails/needsaiconcept?w=640&v=abcd1234`);
      const thumb640Buf = Buffer.from(await thumb640Res.arrayBuffer());
      const thumb640Meta = await sharp(thumb640Buf).metadata();
      const etag = thumb640Res.headers.get('etag');

      assert(thumb640Res.status === 200, 'GET /api/projects/thumbnails/:slug?w=640 returns HTTP 200');
      assert(thumb640Res.headers.get('content-type') === 'image/webp', 'Thumbnail response has Content-Type: image/webp');
      assert(
        thumb640Res.headers.get('cross-origin-resource-policy') === 'cross-origin',
        'Thumbnail response sets Cross-Origin-Resource-Policy: cross-origin'
      );
      assert(
        Boolean(thumb640Res.headers.get('cache-control')?.includes('immutable')),
        'Versioned thumbnail response sets immutable Cache-Control header'
      );
      assert(
        thumb640Meta.width === 640 && thumb640Meta.height === 360,
        'Served 640w thumbnail binary is exact 640x360 WebP'
      );

      if (etag) {
        const cached304Res = await fetch(`${baseUrl}/api/projects/thumbnails/needsaiconcept?w=640&v=abcd1234`, {
          headers: { 'If-None-Match': etag },
        });
        assert(cached304Res.status === 304, 'Matching If-None-Match ETag returns HTTP 304 Not Modified');
      }

      const thumb1280Res = await fetch(`${baseUrl}/api/projects/thumbnails/withscreenshot?w=1280&v=abcd1234`);
      const thumb1280Buf = Buffer.from(await thumb1280Res.arrayBuffer());
      const thumb1280Meta = await sharp(thumb1280Buf).metadata();
      assert(
        thumb1280Res.status === 200 && thumb1280Meta.width === 1280 && thumb1280Meta.height === 720,
        'Served 1280w thumbnail binary is exact 1280x720 WebP'
      );

      // Graceful SVG schematic fallback on unknown slug
      const fallbackRes = await fetch(`${baseUrl}/api/projects/thumbnails/unknown-missing-slug`);
      const fallbackBody = await fallbackRes.text();
      assert(
        fallbackRes.status === 200 &&
          Boolean(fallbackRes.headers.get('content-type')?.includes('image/svg+xml')) &&
          fallbackBody.includes('<svg'),
        'Unknown thumbnail slug returns graceful 200 image/svg+xml cyber schematic fallback'
      );

      // Security validation on PATCH manual thumbnail
      const unsafePatchRes = await fetch(`${baseUrl}/api/projects/needsaiconcept/thumbnail`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl: 'http://127.0.0.1:8080/internal.png' }),
      });
      assert(unsafePatchRes.status === 400, 'Rejects unsafe loopback/HTTP URL in PATCH /:slug/thumbnail with HTTP 400');

      const protocolRelPatchRes = await fetch(`${baseUrl}/api/projects/needsaiconcept/thumbnail`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl: '//evil.example.com/spoof.webp' }),
      });
      assert(protocolRelPatchRes.status === 400, 'Rejects protocol-relative // URL in PATCH /:slug/thumbnail with HTTP 400');

      // Valid manual override & sync lock verification
      const manualPatchRes = await fetch(`${baseUrl}/api/projects/needsaiconcept/thumbnail`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageUrl: '/images/custom-manual-cover.webp',
          alt: 'Manually selected engineering photograph',
        }),
      });
      const manualPatchJson = await manualPatchRes.json();
      assert(
        manualPatchRes.status === 200 &&
          manualPatchJson.project?.thumbnail?.isManual === true &&
          manualPatchJson.project?.thumbnail?.source === 'manual',
        'PATCH /:slug/thumbnail sets manual thumbnail with isManual=true and source="manual"'
      );

      const postManualSync = await tempSync.syncAllRepositories({ forceRegenerateAi: true });
      const lockedAfterSync = await tempStore.getProjectBySlug('needsaiconcept');
      assert(
        postManualSync.skippedManual === 2 &&
          lockedAfterSync?.imageUrl === '/images/custom-manual-cover.webp' &&
          lockedAfterSync?.thumbnail.isManual === true &&
          aiCallCount === 1,
        'Automatic sync with forceRegenerateAi=true never overwrites manually selected project thumbnail'
      );

      // Non-destructive curated metadata refresh preserving manual thumbnail locks & non-curated repos
      const staleStoreDir = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-curated-refresh-'));
      try {
        const staleProjectsPath = path.join(staleStoreDir, 'projects.json');
        fs.writeFileSync(
          staleProjectsPath,
          JSON.stringify(
            [
              {
                id: 'autonomous-rover',
                slug: 'autonomous-rover',
                title: 'Autonomous Navigation Rover',
                subtitle: 'Old subtitle',
                category: 'OLD CATEGORY',
                domain: 'robotics',
                period: 'Active',
                summary: 'Stale summary',
                fullDescription: 'Stale full desc',
                imageUrl: '/images/custom-rover-manual.webp',
                thumbnail: {
                  url: '/images/custom-rover-manual.webp',
                  source: 'manual',
                  isManual: true,
                  alt: 'Custom manual rover photo',
                  width: 640,
                  height: 360,
                  aspectRatio: '16:9',
                },
                tags: ['ROS 2 Humble', 'Python'],
                metrics: [],
                highlights: [],
                isCurated: true,
                displayOrder: 2,
              },
              {
                id: 'custom-imported',
                slug: 'custom-imported',
                title: 'Custom Imported Repo',
                subtitle: 'Imported',
                category: 'SOFTWARE ENGINEERING',
                domain: 'software_engineering',
                period: '2026',
                summary: 'Imported repo should remain intact.',
                fullDescription: 'Imported repo should remain intact.',
                imageUrl: '/api/projects/thumbnails/custom-imported?w=640',
                thumbnail: {
                  url: '/api/projects/thumbnails/custom-imported?w=640',
                  source: 'fallback',
                  isManual: false,
                  alt: 'Custom imported',
                  width: 640,
                  height: 360,
                  aspectRatio: '16:9',
                },
                tags: ['Python'],
                metrics: [],
                highlights: [],
                isCurated: false,
                displayOrder: 100,
              },
            ],
            null,
            2
          ),
          'utf8'
        );

        const refreshStore = new ProjectStore({ storageDir: staleStoreDir, publicMirrorDir: null });
        await refreshStore.ensureSeeded();
        const refreshedRover = await refreshStore.getProjectBySlug('autonomous-rover');
        const preservedImported = await refreshStore.getProjectBySlug('custom-imported');
        assert(
          Boolean(
            refreshedRover &&
              refreshedRover.tags.includes('ROS 2') &&
              !refreshedRover.tags.includes('ROS 2 Humble') &&
              refreshedRover.imageUrl === '/images/custom-rover-manual.webp' &&
              refreshedRover.thumbnail.isManual === true &&
              preservedImported?.slug === 'custom-imported'
          ),
          'ensureSeeded refreshes stale curated metadata while preserving manual thumbnail locks and non-curated projects'
        );
      } finally {
        fs.rmSync(staleStoreDir, { recursive: true, force: true });
      }
    } finally {
      server.close();
    }
  } finally {
    setDatabaseMockDisconnected(false);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log('\n====================================================');
  console.log(`📊 Thumbnail & Sync Test Summary: ${passed} Passed, ${failed} Failed`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal error during thumbnail & sync test suite:', err);
  process.exit(1);
});
