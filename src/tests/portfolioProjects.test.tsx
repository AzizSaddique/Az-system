import fs from 'fs';
import path from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { isLocalDevHostname, resolveApiBaseUrl } from '../config/api';
import { PORTFOLIO_DATA, Project } from '../data/portfolioData';
import {
  mergeProjectsWithCurated,
  partitionPortfolioProjects,
  PortfolioProjectsOverrideProvider,
  PortfolioProjectsState,
} from '../hooks/usePortfolioProjects';
import { HomePage } from '../pages/HomePage';
import { matchesFilter, ProjectsPage } from '../pages/ProjectsPage';
import { buildRouteStructuredData, resolveRouteSeo, ROUTE_SEO, SITE_URL } from '../config/site';
import { PORTFOLIO_FAQ_ITEMS } from '../data/faqData';
import { PortfolioFaq } from '../components/PortfolioFaq';
import { VERIFIED_TESTIMONIALS } from '../data/testimonialsData';
import { TestimonialsSection } from '../components/TestimonialsSection';
import { preloadRoutePages } from '../App';
import { render as renderServerRoute } from '../entry-server';
import {
  isCloudflareDummySiteKey,
  resolveTurnstileSiteKey,
} from '../components/TurnstileWidget';
import { EcoplugifyAppAnnouncement } from '../components/EcoplugifyAppAnnouncement';
import { Footer } from '../components/Footer';

declare const __SYNCED_SERVER_PROJECTS__: Project[];

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string): void {
  if (condition) {
    console.log(`  ✓ ${testName}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${testName}`);
    failed++;
  }
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  return haystack.split(needle).length - 1;
}

async function runFrontendTests(): Promise<void> {
  const originalConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    if (typeof args[0] === 'string' && args[0].includes('useLayoutEffect does nothing on the server')) {
      return;
    }
    originalConsoleError(...args);
  };

  console.log('\n========================================================');
  console.log('🧪 Starting Frontend Portfolio & GitHub Sync Test Suite');
  console.log('========================================================\n');

  // --------------------------------------------------------
  // 1. API Base URL Resolution Tests (Root-Cause Regression)
  // --------------------------------------------------------
  console.log('1. API Base URL & Localhost Environment Resolution Tests:');

  assert(isLocalDevHostname('localhost'), 'Recognizes "localhost" as local development host');
  assert(isLocalDevHostname('127.0.0.1'), 'Recognizes "127.0.0.1" as local development host');
  assert(isLocalDevHostname('192.168.1.105'), 'Recognizes private LAN IP as local development host');
  assert(!isLocalDevHostname('frontend-bay-chi-32.vercel.app'), 'Does not treat Vercel domain as local host');

  assert(
    resolveApiBaseUrl({
      isProd: false,
      rawViteApiUrl: 'https://az-system.onrender.com',
      browserHostname: 'localhost',
    }) === '',
    'Local dev on localhost ignores remote production VITE_API_URL and uses Vite /api proxy ("")'
  );

  assert(
    resolveApiBaseUrl({
      isProd: true,
      rawViteApiUrl: 'https://az-system.onrender.com',
      browserHostname: 'localhost',
    }) === '',
    'Local vite preview on localhost ignores remote production VITE_API_URL and uses preview /api proxy ("")'
  );

  assert(
    resolveApiBaseUrl({
      isProd: false,
      rawViteApiUrl: 'http://localhost:5000',
      browserHostname: 'localhost',
    }) === 'http://localhost:5000',
    'Local dev on localhost preserves matching local backend URL http://localhost:5000'
  );

  assert(
    resolveApiBaseUrl({
      isProd: false,
      rawViteApiUrl: 'http://localhost:5000',
      browserHostname: '127.0.0.1',
    }) === '',
    'Local dev on 127.0.0.1 routes through Vite /api proxy when VITE_API_URL specifies localhost'
  );

  assert(
    resolveApiBaseUrl({
      isProd: true,
      rawViteApiUrl: 'https://az-system.onrender.com',
      browserHostname: 'frontend-bay-chi-32.vercel.app',
    }) === 'https://az-system.onrender.com',
    'Production Vercel hostname resolves to https://az-system.onrender.com'
  );

  assert(
    resolveApiBaseUrl({
      isProd: true,
      rawViteApiUrl: '',
      browserHostname: 'frontend-bay-chi-32.vercel.app',
    }) === 'https://az-system.onrender.com',
    'Production Vercel hostname falls back to https://az-system.onrender.com when VITE_API_URL is unset'
  );

  // --------------------------------------------------------
  // 2. Curated Merging, Ordering, & Deduplication Tests
  // --------------------------------------------------------
  console.log('\n2. Curated Preservation, Deduplication, & Partitioning Tests:');

  const syncedFromDisk: Project[] =
    Array.isArray(__SYNCED_SERVER_PROJECTS__) && __SYNCED_SERVER_PROJECTS__.length > 0
      ? __SYNCED_SERVER_PROJECTS__
      : [];

  assert(
    syncedFromDisk.some((p) => p.slug === 'multiagentdesk') &&
      syncedFromDisk.some((p) => p.slug === 'ros2'),
    'server/data/projects.json contains synced "multiagentdesk" and "ros2" records'
  );

  // Simulate an extra duplicate GitHub entry with underscore slug matching curated Yexon_impex
  const remoteWithDuplicateVariant: Project[] = [
    ...syncedFromDisk,
    {
      id: 'yexon_impex',
      slug: 'yexon_impex',
      repoFullName: 'AzizSaddique/Yexon_impex',
      repoUrl: 'https://github.com/AzizSaddique/Yexon_impex',
      title: 'Overwritten Title Should Not Replace Curated',
      subtitle: 'Overwritten Subtitle',
      category: 'OVERWRITTEN',
      period: '2026',
      summary: 'Overwritten summary should be ignored for curated project.',
      fullDescription: 'Overwritten description',
      imageUrl: '/api/projects/thumbnails/yexon_impex?w=640',
      tags: ['React'],
      metrics: [],
      highlights: [],
      isCurated: false,
    },
  ];

  const merged = mergeProjectsWithCurated(remoteWithDuplicateVariant);
  const { curatedProjects, importedProjects } = partitionPortfolioProjects(merged);

  assert(curatedProjects.length === 3, 'Preserves exact 3 curated projects with zero duplicates');
  assert(
    curatedProjects[0]?.id === 'ecoplugify' &&
      curatedProjects[1]?.id === 'yexon-impex' &&
      curatedProjects[2]?.id === 'autonomous-rover',
    'Preserves authored curated project ordering (EcoPlugify -> Yexon Impex -> Autonomous Rover)'
  );
  assert(
    Boolean(curatedProjects[0]?.appScreenshots && curatedProjects[0].appScreenshots.length > 0),
    'Preserves rich EcoPlugify client-side appScreenshots gallery after merge'
  );
  assert(
    curatedProjects[1]?.title === 'Yexon Impex Platform' &&
      curatedProjects[1]?.imageUrl === '/images/workspaceImage.webp' &&
      curatedProjects[1]?.summary === PORTFOLIO_DATA.projects[1].summary,
    'Preserves curated Yexon Impex title, summary, and manual thumbnail when matched by repoFullName'
  );
  assert(
    importedProjects.some((p) => p.id === 'multiagentdesk') &&
      importedProjects.some((p) => p.id === 'ros2') &&
      !importedProjects.some((p) => p.id === 'yexon_impex' || p.id === 'yexon-impex'),
    'Partitions newly imported GitHub projects (multiagentdesk, ros2) without duplicating curated repos'
  );

  // --------------------------------------------------------
  // 3. Domain Filtering & React Page Rendering Tests
  // --------------------------------------------------------
  console.log('\n3. ProjectsPage & HomePage Rendering Verification (MultiAgentDesk & ROS 2):');

  const multiAgentProj = importedProjects.find((p) => p.id === 'multiagentdesk')!;
  const ros2Proj = importedProjects.find((p) => p.id === 'ros2')!;
  const passwordGenProj = importedProjects.find((p) => p.id === 'password-generator-app');

  assert(
    matchesFilter(multiAgentProj, 'all') && matchesFilter(multiAgentProj, 'mobile_desktop'),
    'MultiAgentDesk matches ALL REPOS and MOBILE & DESKTOP domain filter'
  );
  if (passwordGenProj) {
    assert(
      matchesFilter(passwordGenProj, 'all') && matchesFilter(passwordGenProj, 'mobile_desktop'),
      'Password-Generator-app matches ALL REPOS and MOBILE & DESKTOP domain filter'
    );
  }
  assert(
    matchesFilter(ros2Proj, 'all') && matchesFilter(ros2Proj, 'iot_robotics'),
    'ROS 2 matches ALL REPOS and IOT & ROBOTICS domain filter'
  );
  const learningSlugs = [
    'first-web-project',
    'all-web-deta',
    'chronoswatchs',
    'password-generator-app',
    'react-all-projects',
  ];
  assert(
    learningSlugs.every((slug) => importedProjects.some((p) => p.slug === slug)),
    'All 5 learning/beginner repositories remain present in imported projects'
  );

  const hydratedState: PortfolioProjectsState = {
    allProjects: merged,
    curatedProjects,
    importedProjects,
    isLoading: false,
    isSyncing: false,
    lastSyncedAt: '2026-12-07T17:49:48.192Z',
  };

  const projectsPageHtml = renderToStaticMarkup(
    <MemoryRouter initialEntries={['/projects']}>
      <PortfolioProjectsOverrideProvider value={hydratedState}>
        <ProjectsPage />
      </PortfolioProjectsOverrideProvider>
    </MemoryRouter>
  );

  assert(
    projectsPageHtml.includes('Imported GitHub Repositories') &&
      projectsPageHtml.includes('id="github-repositories"'),
    'ProjectsPage renders the "Imported GitHub Repositories" section'
  );
  assert(
    projectsPageHtml.includes(`${importedProjects.length} GITHUB REPOS SYNCED`),
    'ProjectsPage hero header displays dynamic synced GitHub repository count badge'
  );
  assert(
    projectsPageHtml.includes('MultiAgentDesk') &&
      projectsPageHtml.includes('https://github.com/AzizSaddique/MultiAgentDesk') &&
      projectsPageHtml.includes('/api/projects/thumbnails/multiagentdesk?w=640'),
    'ProjectsPage renders MultiAgentDesk card with title, GitHub link, and 640w thumbnail image'
  );
  assert(
    projectsPageHtml.includes('ROS 2 Autonomous Robotics Workspace') &&
      projectsPageHtml.includes('https://github.com/AzizSaddique/ROS2') &&
      projectsPageHtml.includes('/api/projects/thumbnails/ros2?w=640'),
    'ProjectsPage renders ROS 2 Autonomous Robotics Workspace card with title, GitHub link, and 640w thumbnail image'
  );
  assert(
    countOccurrences(projectsPageHtml, '>Yexon Impex Platform</h3>') === 1,
    'ProjectsPage renders Yexon Impex Platform card heading exactly once (no duplicate card)'
  );

  const homePageHtml = renderToStaticMarkup(
    <MemoryRouter initialEntries={['/']}>
      <PortfolioProjectsOverrideProvider value={hydratedState}>
        <HomePage />
      </PortfolioProjectsOverrideProvider>
    </MemoryRouter>
  );

  assert(
    homePageHtml.includes(`Explore All GitHub Repositories (${importedProjects.length})`) &&
      homePageHtml.includes('/projects#github-repositories'),
    'HomePage renders live "Explore All GitHub Repositories (N)" deep link to ProjectsPage'
  );
  assert(
    homePageHtml.includes('EcoPlugify') &&
      homePageHtml.includes('Yexon Impex Platform') &&
      homePageHtml.includes('Autonomous Navigation Rover'),
    'HomePage preserves Flagship EcoPlugify and curated Ecosystem cards'
  );

  // --------------------------------------------------------
  // 4. Phase 3 SEO, Domain Migration, FAQ (AEO) & Testimonials Guard Tests
  // --------------------------------------------------------
  console.log('\n4. SEO Route Config, FAQ (AEO), & Verified Testimonials Tests:');

  const indexablePaths = ['/', '/about', '/projects', '/journey', '/contact', '/privacy'];
  const routeTitles = new Set(indexablePaths.map((p) => ROUTE_SEO[p]?.title));
  const routeDescriptions = new Set(indexablePaths.map((p) => ROUTE_SEO[p]?.description));
  const allCanonicalPrimary = indexablePaths.every(
    (p) =>
      typeof ROUTE_SEO[p]?.canonicalUrl === 'string' &&
      ROUTE_SEO[p].canonicalUrl.startsWith(SITE_URL) &&
      ROUTE_SEO[p]?.robots === 'index, follow'
  );
  const notFoundSeo = resolveRouteSeo('/unknown-missing-route');

  assert(
    SITE_URL === 'https://azizsaddique.site' &&
      routeTitles.size === indexablePaths.length &&
      routeDescriptions.size === indexablePaths.length &&
      allCanonicalPrimary,
    'ROUTE_SEO defines unique titles, descriptions, and https://azizsaddique.site canonicals for all 5 routes'
  );
  assert(
    notFoundSeo.robots === 'noindex, follow' &&
      notFoundSeo.canonicalUrl === null &&
      buildRouteStructuredData(notFoundSeo) === null,
    'Unknown/404 routes enforce robots="noindex, follow", omit canonical, and emit no route JSON-LD'
  );

  const homeSchema = buildRouteStructuredData(ROUTE_SEO['/']) as {
    '@graph': Array<Record<string, unknown>>;
  };
  const homeProfileNode = homeSchema['@graph'].find((node) => node['@type'] === 'ProfilePage') as
    | { mainEntity?: { '@id'?: string }; breadcrumb?: { '@type'?: string } }
    | undefined;
  assert(
    Boolean(
      homeSchema['@graph'].some((node) => node['@type'] === 'FAQPage') &&
        homeProfileNode &&
        homeProfileNode.mainEntity?.['@id'] === 'https://azizsaddique.site/#person' &&
        homeProfileNode.breadcrumb?.['@type'] === 'BreadcrumbList'
    ),
    'Home route structured data includes ProfilePage (mainEntity=#person), BreadcrumbList, and FAQPage'
  );

  const projectsSchema = buildRouteStructuredData(ROUTE_SEO['/projects']) as {
    '@graph': Array<Record<string, unknown>>;
  };
  const projectsCollectionNode = projectsSchema['@graph'].find(
    (node) => node['@type'] === 'CollectionPage'
  ) as
    | {
        mainEntity?: {
          '@type'?: string;
          itemListElement?: Array<{ item?: { '@id'?: string } }>;
        };
      }
    | undefined;
  const projectListIds =
    projectsCollectionNode?.mainEntity?.itemListElement?.map((entry) => entry.item?.['@id']) || [];
  assert(
    projectsCollectionNode?.mainEntity?.['@type'] === 'ItemList' &&
      projectListIds.includes('https://azizsaddique.site/#project-ecoplugify') &&
      projectListIds.includes('https://azizsaddique.site/#project-yexon-impex') &&
      projectListIds.includes('https://azizsaddique.site/#project-autonomous-rover'),
    'Projects CollectionPage mainEntity uses an ItemList referencing all 3 verified projects'
  );

  const indexHtmlPath = path.join(process.cwd(), 'index.html');
  const indexHtmlContent = fs.readFileSync(indexHtmlPath, 'utf8');
  const staticLdMatch = indexHtmlContent.match(
    /<script[^>]+id="static-portfolio-jsonld"[^>]*>([\s\S]*?)<\/script>/i
  );
  const staticLdParsed = staticLdMatch
    ? (JSON.parse(staticLdMatch[1]) as { '@graph': Array<Record<string, unknown>> })
    : { '@graph': [] };
  const yexonStaticNode = staticLdParsed['@graph'].find(
    (n) => n['@id'] === 'https://azizsaddique.site/#project-yexon-impex'
  );
  const staticIds = staticLdParsed['@graph'].map((n) => String(n['@id'] || '')).filter(Boolean);
  const noDuplicateGraphIds = indexablePaths.every((routePath) => {
    const routeGraph =
      (buildRouteStructuredData(ROUTE_SEO[routePath]) as {
        '@graph': Array<Record<string, unknown>>;
      } | null)?.['@graph'] || [];
    const routeIds = routeGraph.map((n) => String(n['@id'] || '')).filter(Boolean);
    const combined = [...staticIds, ...routeIds];
    return new Set(combined).size === combined.length;
  });

  assert(
    Array.isArray(yexonStaticNode?.['@type']) &&
      yexonStaticNode['@type'].includes('SoftwareApplication') &&
      yexonStaticNode['@type'].includes('SoftwareSourceCode') &&
      noDuplicateGraphIds &&
      !indexHtmlContent.includes('frontend-bay-chi-32.vercel.app'),
    'Static JSON-LD validates SoftwareSourceCode typing, zero duplicate @ids across routes, and zero old Vercel URLs'
  );

  assert(
    PORTFOLIO_FAQ_ITEMS.length === 8 &&
      PORTFOLIO_FAQ_ITEMS.some((i) => i.question.includes('Who is Muhammad Aziz Saddique')) &&
      PORTFOLIO_FAQ_ITEMS.some((i) => i.question.includes('EcoPlugify')) &&
      PORTFOLIO_FAQ_ITEMS.some((i) => i.question.includes('ROS 2 and ESP32')),
    'PORTFOLIO_FAQ_ITEMS includes all 8 verified technical and collaboration questions'
  );

  const faqHtml = renderToStaticMarkup(
    <MemoryRouter>
      <PortfolioFaq />
    </MemoryRouter>
  );
  assert(
    homePageHtml.includes('id="faq"') &&
      faqHtml.includes('Frequently Asked Questions') &&
      faqHtml.includes('University of Gujrat Final Year Project Competition 2026'),
    'HomePage renders factual PortfolioFaq section with semantic disclosure markup'
  );

  const emptyTestimonialsHtml = renderToStaticMarkup(
    <TestimonialsSection testimonials={VERIFIED_TESTIMONIALS} />
  );
  const unconfirmedTestimonialsHtml = renderToStaticMarkup(
    <TestimonialsSection
      testimonials={[
        {
          id: 'unconfirmed',
          quote: 'Should not render without consent.',
          authorName: 'Test Name',
          authorRole: 'Role',
          organization: 'Org',
          consentConfirmed: false as unknown as true,
        },
      ]}
    />
  );
  const confirmedTestimonialsHtml = renderToStaticMarkup(
    <TestimonialsSection
      testimonials={[
        {
          id: 'verified-1',
          quote: 'Verified project collaboration note.',
          authorName: 'A. Reviewer',
          authorRole: 'Engineering Lead',
          organization: 'Sample Org',
          consentConfirmed: true,
        },
      ]}
    />
  );
  assert(
    emptyTestimonialsHtml === '' &&
      unconfirmedTestimonialsHtml === '' &&
      confirmedTestimonialsHtml.includes('Verified project collaboration note.') &&
      !confirmedTestimonialsHtml.includes('AggregateRating'),
    'TestimonialsSection renders nothing when empty/unconfirmed and emits no fake review/rating schema'
  );

  // --------------------------------------------------------
  // 5. Phase 1B-A / Stage A — SSR Entry & Route Preload Tests
  // --------------------------------------------------------
  console.log('\n5. Server-Side Rendering (entry-server.tsx) & Route Preloader Tests:');

  const validSsrCases: Array<{
    url: string;
    canonicalKey: string;
    expectedSnippets: string[];
  }> = [
    {
      url: '/',
      canonicalKey: '/',
      expectedSnippets: ['Muhammad Aziz Saddique', 'EcoPlugify'],
    },
    {
      url: '/about',
      canonicalKey: '/about',
      expectedSnippets: ['University of Gujrat', 'Curious About Systems'],
    },
    {
      url: '/about/',
      canonicalKey: '/about',
      expectedSnippets: ['University of Gujrat', 'Curious About Systems'],
    },
    {
      url: '/projects',
      canonicalKey: '/projects',
      expectedSnippets: ['EcoPlugify', 'Yexon Impex Platform'],
    },
    {
      url: '/projects?tab=all',
      canonicalKey: '/projects',
      expectedSnippets: ['EcoPlugify', 'Yexon Impex Platform'],
    },
    {
      url: '/journey',
      canonicalKey: '/journey',
      expectedSnippets: ['The Cumulative', 'University of Gujrat'],
    },
    {
      url: '/contact',
      canonicalKey: '/contact',
      expectedSnippets: ['<form', 'azizsaddiquesaddique@gmail.com'],
    },
    {
      url: '/privacy',
      canonicalKey: '/privacy',
      expectedSnippets: ['Privacy', 'Cloudflare Turnstile', 'Resend', 'Google Gemini'],
    },
  ];

  for (const testCase of validSsrCases) {
    const result = renderServerRoute(testCase.url);
    const expectedSeo = ROUTE_SEO[testCase.canonicalKey];
    const hasSuspenseFallback =
      result.appHtml.includes('PROGRESSIVE ROUTE MOUNT') ||
      result.appHtml.includes('LOADING ROUTE TELEMETRY');
    const hasExpected = testCase.expectedSnippets.every((snippet) =>
      result.appHtml.includes(snippet)
    );
    const structuredGraph = (result.structuredData as { '@graph'?: unknown[] } | null)?.['@graph'];

    assert(
      result.statusCode === 200 &&
        result.appHtml.length > 500 &&
        !hasSuspenseFallback &&
        hasExpected,
      `SSR renders complete non-fallback HTML (${result.appHtml.length} chars, HTTP 200) for ${testCase.url}`
    );
    assert(
      result.seo.title === expectedSeo.title &&
        typeof result.seo.canonicalUrl === 'string' &&
        result.seo.canonicalUrl === expectedSeo.canonicalUrl &&
        result.seo.robots === 'index, follow' &&
        Array.isArray(structuredGraph) &&
        structuredGraph.length > 0,
      `SSR returns exact title, canonicalUrl, indexable robots, and non-empty structuredData @graph for ${testCase.url}`
    );
  }

  const notFoundSsr = renderServerRoute('/nonexistent-ssr-check');
  const notFoundHasFallback =
    notFoundSsr.appHtml.includes('PROGRESSIVE ROUTE MOUNT') ||
    notFoundSsr.appHtml.includes('LOADING ROUTE TELEMETRY');
  assert(
    notFoundSsr.statusCode === 404 &&
      notFoundSsr.appHtml.length > 500 &&
      !notFoundHasFallback &&
      notFoundSsr.appHtml.includes('404') &&
      notFoundSsr.seo.path === '/404' &&
      notFoundSsr.seo.robots === 'noindex, follow' &&
      notFoundSsr.seo.canonicalUrl === null &&
      notFoundSsr.structuredData === null,
    'SSR renders NotFoundPage (HTTP 404, no Suspense fallback) and enforces noindex, null canonicalUrl, and null structuredData'
  );

  const preloadedHome = await preloadRoutePages('/');
  const preloadedAbout = await preloadRoutePages('/about');
  const preloadedAboutSlash = await preloadRoutePages('/about/');
  const preloadedProjects = await preloadRoutePages('/projects');
  const preloadedProjectsQuery = await preloadRoutePages('/projects?tab=all');
  const preloadedJourney = await preloadRoutePages('/journey');
  const preloadedContact = await preloadRoutePages('/contact');
  const preloadedPrivacy = await preloadRoutePages('/privacy');
  const preloadedNotFound = await preloadRoutePages('/nonexistent-ssr-check');

  assert(
    Object.keys(preloadedHome).length === 0 &&
      typeof preloadedAbout.AboutPage === 'function' &&
      typeof preloadedAboutSlash.AboutPage === 'function' &&
      typeof preloadedProjects.ProjectsPage === 'function' &&
      typeof preloadedProjectsQuery.ProjectsPage === 'function' &&
      typeof preloadedJourney.JourneyPage === 'function' &&
      typeof preloadedContact.ContactPage === 'function' &&
      typeof preloadedPrivacy.PrivacyPage === 'function' &&
      typeof preloadedNotFound.NotFoundPage === 'function',
    'preloadRoutePages resolves expected route components for /, /about, /about/, /projects, /projects?tab=all, /journey, /contact, /privacy, and 404'
  );

  // --------------------------------------------------------
  // 6. Phase 1B-B — AI Search, Crawler Policy, Catalog & Sitemap Tests
  // --------------------------------------------------------
  console.log('\n6. AI Search, Crawler Policy, Catalog, Sitemap & Discovery Tests:');

  const publicDir = path.join(process.cwd(), 'public');
  const robotsPath = path.join(publicDir, 'robots.txt');
  const llmsPath = path.join(publicDir, 'llms.txt');
  const llmsFullPath = path.join(publicDir, 'llms-full.txt');
  const catalogPath = path.join(publicDir, 'ai-catalog.json');
  const wellKnownCatalogPath = path.join(publicDir, '.well-known', 'ai-catalog.json');
  const sitemapPath = path.join(publicDir, 'sitemap.xml');

  const robotsContent = fs.readFileSync(robotsPath, 'utf8');
  const robotsGroups = new Map<string, { allow: string[]; disallow: string[] }>();
  let activeAgents: string[] = [];
  let seenDirectiveForActive = false;

  for (const rawLine of robotsContent.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const val = line.slice(colonIdx + 1).trim();
    if (key === 'user-agent') {
      if (seenDirectiveForActive) {
        activeAgents = [];
        seenDirectiveForActive = false;
      }
      activeAgents.push(val);
      if (!robotsGroups.has(val)) {
        robotsGroups.set(val, { allow: [], disallow: [] });
      }
    } else if (key === 'allow' || key === 'disallow') {
      seenDirectiveForActive = true;
      for (const agent of activeAgents) {
        robotsGroups.get(agent)![key].push(val);
      }
    }
  }

  const allowedSearchAgents = [
    'Googlebot',
    'Bingbot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'PerplexityBot',
    'Claude-SearchBot',
    '*',
  ];
  const blockedTrainingAgents = [
    'GPTBot',
    'Google-Extended',
    'CCBot',
    'ClaudeBot',
    'Applebot-Extended',
    'Bytespider',
    'Meta-ExternalAgent',
  ];
  const protectedPublicPaths = [
    '/',
    '/projects',
    '/about',
    '/contact',
    '/journey',
    '/images/',
    '/assets/',
    '/llms.txt',
    '/llms-full.txt',
    '/ai-catalog.json',
    '/sitemap.xml',
  ];

  const allowedRulesValid = allowedSearchAgents.every((agent) => {
    const group = robotsGroups.get(agent);
    return (
      Boolean(group) &&
      group!.allow.includes('/') &&
      group!.disallow.includes('/api/') &&
      !protectedPublicPaths.some((p) => group!.disallow.includes(p))
    );
  });
  const trainingRulesValid = blockedTrainingAgents.every((agent) => {
    const group = robotsGroups.get(agent);
    return Boolean(group) && group!.disallow.includes('/');
  });

  assert(
    allowedRulesValid &&
      trainingRulesValid &&
      robotsContent.includes(`Sitemap: ${SITE_URL}/sitemap.xml`),
    'robots.txt allows search/AI retrieval bots + wildcard with Disallow: /api/, blocks AI training bots, and declares canonical Sitemap'
  );

  assert(
    fs.existsSync(llmsPath) && fs.existsSync(llmsFullPath),
    'Both public/llms.txt and public/llms-full.txt exist'
  );

  const llmsContent = fs.readFileSync(llmsPath, 'utf8');
  const llmsFullContent = fs.readFileSync(llmsFullPath, 'utf8');

  const requiredLlmsLinks = [
    `${SITE_URL}/llms-full.txt`,
    `${SITE_URL}/sitemap.xml`,
    `${SITE_URL}/ai-catalog.json`,
    `${SITE_URL}/projects`,
    `${SITE_URL}/about`,
    `${SITE_URL}/#faq`,
    `${SITE_URL}/contact`,
  ];
  assert(
    requiredLlmsLinks.every((link) => llmsContent.includes(link)) &&
      llmsContent.includes('Python-for-Robotics') &&
      llmsContent.includes('Ecoplugify-backend'),
    'llms.txt includes required discovery/page links and accurate GitHub repository casing'
  );

  const allFaqPairsInFull = PORTFOLIO_FAQ_ITEMS.every(
    (item) => llmsFullContent.includes(item.question) && llmsFullContent.includes(item.answer)
  );
  assert(
    allFaqPairsInFull &&
      llmsFullContent.includes('EcoPlugify') &&
      llmsFullContent.includes('10A') &&
      llmsFullContent.includes('HLW8012 pulse-frequency transducer') &&
      llmsFullContent.includes('PZEM-004T') &&
      llmsFullContent.includes('Yexon Impex Platform') &&
      llmsFullContent.includes('Autonomous Navigation Rover') &&
      llmsFullContent.includes('Active R&D') &&
      llmsFullContent.includes('Automated appliance load classification') &&
      llmsFullContent.includes('Autonomous overload trip') &&
      llmsFullContent.includes('Offline telemetry caching') &&
      llmsFullContent.includes('Voice assistant control') &&
      llmsFullContent.includes('ROS 2') &&
      !llmsFullContent.includes('250VAC') &&
      !llmsFullContent.includes('CF/CF1/SEL') &&
      !llmsFullContent.includes('basic appliance telemetry classification view'),
    'llms-full.txt matches verified project specs, R&D rover status, roadmapped enhancements, and all 8 FAQ question-answer pairs'
  );

  const catalogBytes = fs.readFileSync(catalogPath);
  const wellKnownCatalogBytes = fs.readFileSync(wellKnownCatalogPath);
  const catalogRaw = catalogBytes.toString('utf8');
  const sitemapContent = fs.readFileSync(sitemapPath, 'utf8');

  const catalogParsed = JSON.parse(catalogRaw) as {
    $schema?: string;
    host?: { url?: string; documentationUrl?: string };
    entries: Array<{ url: string; mediaType?: string }>;
  };
  const expectedCatalogEntries: Array<{ url: string; mediaType: string }> = [
    { url: `${SITE_URL}/llms.txt`, mediaType: 'text/plain' },
    { url: `${SITE_URL}/llms-full.txt`, mediaType: 'text/plain' },
    { url: `${SITE_URL}/projects`, mediaType: 'text/html' },
    { url: `${SITE_URL}/about`, mediaType: 'text/html' },
    { url: `${SITE_URL}/sitemap.xml`, mediaType: 'application/xml' },
  ];

  assert(
    Buffer.compare(catalogBytes, wellKnownCatalogBytes) === 0 &&
      catalogParsed.$schema === undefined &&
      catalogParsed.host?.url === `${SITE_URL}/` &&
      catalogParsed.host?.documentationUrl === `${SITE_URL}/llms.txt` &&
      catalogParsed.entries.length === 5 &&
      !catalogParsed.entries.some((entry) => entry.url.includes('/api/')) &&
      expectedCatalogEntries.every((expected) =>
        catalogParsed.entries.some(
          (entry) => entry.url === expected.url && entry.mediaType === expected.mediaType
        )
      ),
    'ai-catalog.json and .well-known/ai-catalog.json pass Buffer byte parity, host metadata, exact 5 GET entries, and zero /api/ URLs'
  );

  const urlsetMatch = sitemapContent.match(
    /^<\?xml version="1\.0" encoding="UTF-8"\?>\s*<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">([\s\S]*?)<\/urlset>\s*$/
  );
  const urlBlocks = urlsetMatch ? [...urlsetMatch[1].matchAll(/<url>([\s\S]*?)<\/url>/g)] : [];
  const sitemapLocs = urlBlocks.map((b) => b[1].match(/<loc>([^<]+)<\/loc>/)?.[1] || '');
  const expectedSitemapLocs = [
    `${SITE_URL}/`,
    `${SITE_URL}/projects`,
    `${SITE_URL}/about`,
    `${SITE_URL}/contact`,
    `${SITE_URL}/journey`,
    `${SITE_URL}/privacy`,
  ];

  assert(
    Boolean(urlsetMatch) &&
      urlBlocks.length === expectedSitemapLocs.length &&
      new Set(sitemapLocs).size === expectedSitemapLocs.length &&
      expectedSitemapLocs.every((loc) => sitemapLocs.includes(loc)),
    'sitemap.xml parses cleanly with valid urlset/url structure and exactly 6 unique canonical routes'
  );

  const forbiddenPatterns = [
    /\b16\s*A\b/i,
    /\b(Humble|Jazzy|Foxy|Iron|Galactic)\b/i,
    /\bSTM32\b/i,
    /\bGraphQL\b/i,
    /frontend-bay-chi-32\.vercel\.app/i,
    /http:\/\/azizsaddique\.site/i,
    /https?:\/\/www\.azizsaddique\.site/i,
    /\b(Narowal|Pakistan|Pakistani|Punjab|PKT)\b/i,
    /(\+92|03\d{2}[\s-]?\d{7})/,
    /#UOG-CS/i,
    /HLW8012-004T/i,
    /(?<![-/])\bEcoplugify\b(?!-backend)/,
  ];
  const machineDocs = [robotsContent, llmsContent, llmsFullContent, catalogRaw, sitemapContent];
  const hasForbiddenClaim = machineDocs.some((doc) =>
    forbiddenPatterns.some((pattern) => pattern.test(doc))
  );
  assert(
    !hasForbiddenClaim,
    'AI search, catalog, sitemap, and robots docs contain zero forbidden or unverified claims'
  );

  const updatedIndexHtml = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
  assert(
    updatedIndexHtml.includes(`href="${SITE_URL}/llms.txt"`) &&
      updatedIndexHtml.includes(`href="${SITE_URL}/llms-full.txt"`),
    'index.html includes alternate discovery links for both llms.txt and llms-full.txt'
  );

  // --------------------------------------------------------
  // 7. Phase 1 — Production Credibility Regression Tests
  // --------------------------------------------------------
  console.log('\n7. Phase 1 Production Credibility Regression Tests:');

  const prodDummyKey = resolveTurnstileSiteKey({
    envSiteKey: '1x00000000000000000000AA',
    isDev: false,
    isProd: true,
  });
  const prodMissingKey = resolveTurnstileSiteKey({
    envSiteKey: '',
    isDev: false,
    isProd: true,
  });
  const devMissingKey = resolveTurnstileSiteKey({
    envSiteKey: '',
    isDev: true,
    isProd: false,
  });
  const prodRealKey = resolveTurnstileSiteKey({
    envSiteKey: '0x4AAAAAAA_real_site_key_example',
    isDev: false,
    isProd: true,
  });

  assert(
    isCloudflareDummySiteKey('1x00000000000000000000AA') &&
      isCloudflareDummySiteKey('2x00000000000000000000AB') &&
      !isCloudflareDummySiteKey('0x4AAAAAAA_real_site_key_example') &&
      prodDummyKey.siteKey === '' &&
      Boolean(prodDummyKey.errorMessage?.includes('rejected')) &&
      prodMissingKey.siteKey === '' &&
      Boolean(prodMissingKey.errorMessage) &&
      devMissingKey.siteKey === '1x00000000000000000000AA' &&
      devMissingKey.errorMessage === null &&
      prodRealKey.siteKey === '0x4AAAAAAA_real_site_key_example' &&
      prodRealKey.errorMessage === null,
    'Turnstile site key resolver rejects dummy/empty keys in production while preserving dev fallback and real prod keys'
  );

  const contactSsr = renderServerRoute('/contact');
  assert(
    contactSsr.appHtml.includes(PORTFOLIO_DATA.personalInfo.email) &&
      !contactSsr.appHtml.includes(">azizsaddique.site<"),
    'ContactPage CHANNEL_03 renders verified email address instead of website domain'
  );

  const ecoAnnouncementHtml = renderToStaticMarkup(<EcoplugifyAppAnnouncement />);
  assert(
    homePageHtml.includes('PORTFOLIO NODE') &&
      homePageHtml.includes('ACTIVE') &&
      homePageHtml.includes('SAMPLE TELEMETRY UI') &&
      homePageHtml.includes('ILLUSTRATIVE STREAM') &&
      homePageHtml.includes('DEMO: 238V / 4.1A') &&
      homePageHtml.includes('DIRECT EMAIL DISPATCH') &&
      !homePageHtml.includes('LIVE TELEMETRY FEED') &&
      !homePageHtml.includes('LATENCY: 12.4ms') &&
      !homePageHtml.includes('RESPONSE TIME &lt; 24H') &&
      ecoAnnouncementHtml.includes('MQTT Telemetry Feed') &&
      ecoAnnouncementHtml.includes('APP INTERFACE PREVIEW') &&
      !ecoAnnouncementHtml.includes('Sub-100ms MQTT Feed') &&
      !ecoAnnouncementHtml.includes('LIVE CLIENT TELEMETRY'),
    'HomePage and EcoplugifyAppAnnouncement use factual non-misleading labels instead of simulated live metrics'
  );

  const footerHtml = renderToStaticMarkup(
    <MemoryRouter>
      <Footer />
    </MemoryRouter>
  );
  assert(
    footerHtml.includes('OPEN FOR COLLABORATION') &&
      footerHtml.includes('PORTFOLIO STATUS: ACTIVE') &&
      !footerHtml.includes('ALL SYSTEMS NOMINAL') &&
      !footerHtml.includes('TELEMETRY ACTIVE') &&
      footerHtml.includes('aria-label="Footer navigation"') &&
      footerHtml.includes('href="/privacy"') &&
      footerHtml.includes('href="/about"') &&
      footerHtml.includes('href="/projects"') &&
      footerHtml.includes('href="/journey"') &&
      footerHtml.includes('href="/contact"') &&
      footerHtml.includes('href="/"'),
    'Footer renders factual status wording and compact navigation links for all 6 routes including /privacy'
  );

  const privacySsr = renderServerRoute('/privacy');
  assert(
    privacySsr.appHtml.includes('Cloudflare Turnstile') &&
      privacySsr.appHtml.includes('Resend') &&
      privacySsr.appHtml.includes('Google Gemini API') &&
      privacySsr.appHtml.includes('az_portfolio_projects_v2') &&
      privacySsr.appHtml.includes('az_app_booted') &&
      privacySsr.appHtml.includes('portfolio-theme') &&
      !/\b(GDPR|CCPA)\b/i.test(privacySsr.appHtml),
    'PrivacyPage discloses verified processors and storage keys with zero unsupported GDPR/CCPA claims'
  );

  console.log('\n========================================================');
  console.log(`📊 Frontend Test Summary: ${passed} Passed, ${failed} Failed`);
  console.log('========================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runFrontendTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
