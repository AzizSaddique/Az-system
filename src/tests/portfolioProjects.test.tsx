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

  assert(
    matchesFilter(multiAgentProj, 'all') && matchesFilter(multiAgentProj, 'data_db'),
    'MultiAgentDesk matches ALL REPOS and DATA & DATABASES domain filter'
  );
  assert(
    matchesFilter(ros2Proj, 'all') && matchesFilter(ros2Proj, 'iot_robotics'),
    'ROS 2 matches ALL REPOS and IOT & ROBOTICS domain filter'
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

  const indexablePaths = ['/', '/about', '/projects', '/journey', '/contact'];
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
  const preloadedNotFound = await preloadRoutePages('/nonexistent-ssr-check');

  assert(
    Object.keys(preloadedHome).length === 0 &&
      typeof preloadedAbout.AboutPage === 'function' &&
      typeof preloadedAboutSlash.AboutPage === 'function' &&
      typeof preloadedProjects.ProjectsPage === 'function' &&
      typeof preloadedProjectsQuery.ProjectsPage === 'function' &&
      typeof preloadedJourney.JourneyPage === 'function' &&
      typeof preloadedContact.ContactPage === 'function' &&
      typeof preloadedNotFound.NotFoundPage === 'function',
    'preloadRoutePages resolves expected route components for /, /about, /about/, /projects, /projects?tab=all, /journey, /contact, and 404'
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
