import React, { useEffect, useMemo, useRef, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { Navbar } from './components/Navbar';
import { MobileTabBar } from './components/MobileTabBar';
import { Footer } from './components/Footer';
import { CustomCursor } from './components/CustomCursor';
import { RouteLoadingFallback } from './components/RouteLoadingFallback';
import { HomePage } from './pages/HomePage';

import { PageTransition } from './components/PageTransition';
import { InitialBootLoaderManager } from './components/InitialBootLoader';
import { RouteSeoManager } from './components/RouteSeoManager';

// Route-level code-splitting: keep HomePage immediate for instant 1-hop LCP, defer other routes
const LazyAboutPage = lazy(() => import('./pages/AboutPage').then(m => ({ default: m.AboutPage })));
const LazyProjectsPage = lazy(() => import('./pages/ProjectsPage').then(m => ({ default: m.ProjectsPage })));
const LazyJourneyPage = lazy(() => import('./pages/JourneyPage').then(m => ({ default: m.JourneyPage })));
const LazyContactPage = lazy(() => import('./pages/ContactPage').then(m => ({ default: m.ContactPage })));
const LazyPrivacyPage = lazy(() => import('./pages/PrivacyPage').then(m => ({ default: m.PrivacyPage })));
const VoiceAgentPage = lazy(() => import('./pages/VoiceAgentPage'));
const LazyNotFoundPage = lazy(() => import('./pages/NotFoundPage').then(m => ({ default: m.NotFoundPage })));

export interface AppPages {
  HomePage: React.ComponentType;
  AboutPage: React.ComponentType;
  ProjectsPage: React.ComponentType;
  JourneyPage: React.ComponentType;
  ContactPage: React.ComponentType;
  PrivacyPage: React.ComponentType;
  VoiceAgentPage: React.ComponentType;
  NotFoundPage: React.ComponentType;
}

const CLIENT_LAZY_PAGES: AppPages = {
  HomePage,
  AboutPage: LazyAboutPage,
  ProjectsPage: LazyProjectsPage,
  JourneyPage: LazyJourneyPage,
  ContactPage: LazyContactPage,
  PrivacyPage: LazyPrivacyPage,
  VoiceAgentPage,
  NotFoundPage: LazyNotFoundPage,
};

function normalizeRoutePath(pathname: string): string {
  const cleanPath = (pathname || '/').split(/[?#]/)[0] || '/';
  return cleanPath === '/' ? '/' : cleanPath.replace(/\/+$/, '') || '/';
}

export async function preloadRoutePages(pathname: string): Promise<Partial<AppPages>> {
  switch (normalizeRoutePath(pathname)) {
    case '/':
      return {};
    case '/about': {
      const m = await import('./pages/AboutPage');
      return { AboutPage: m.AboutPage };
    }
    case '/projects': {
      const m = await import('./pages/ProjectsPage');
      return { ProjectsPage: m.ProjectsPage };
    }
    case '/journey': {
      const m = await import('./pages/JourneyPage');
      return { JourneyPage: m.JourneyPage };
    }
    case '/contact': {
      const m = await import('./pages/ContactPage');
      return { ContactPage: m.ContactPage };
    }
    case '/privacy': {
      const m = await import('./pages/PrivacyPage');
      return { PrivacyPage: m.PrivacyPage };
    }
    case '/voice-agent': {
      const m = await import('./pages/VoiceAgentPage');
      return { VoiceAgentPage: m.default };
    }
    default: {
      const m = await import('./pages/NotFoundPage');
      return { NotFoundPage: m.NotFoundPage };
    }
  }
}

// Lightweight AI launcher: defers full chat dependencies until user interaction
import { AiChatLauncher } from './components/AiChatLauncher';

const ScrollToTop = () => {
  const { pathname, hash } = useLocation();
  const prevPathnameRef = useRef<string | null>(null);

  useEffect(() => {
    if (hash) {
      const element = document.querySelector(hash);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
        prevPathnameRef.current = pathname;
        return;
      }
    }

    // Only scroll to top if navigating to a different route.
    // Avoid running on initial mount / reload so browser scroll restoration and wheel input aren't blocked.
    if (prevPathnameRef.current !== null && prevPathnameRef.current !== pathname) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
    prevPathnameRef.current = pathname;
  }, [pathname, hash]);

  return null;
};

export interface AppShellProps {
  pages?: AppPages;
}

export const AppShell: React.FC<AppShellProps> = ({ pages = CLIENT_LAZY_PAGES }) => {
  const {
    HomePage: Home,
    AboutPage: About,
    ProjectsPage: Projects,
    JourneyPage: Journey,
    ContactPage: Contact,
    PrivacyPage: Privacy,
    VoiceAgentPage: VoiceAgent,
    NotFoundPage: NotFound,
  } = pages;

  return (
    <ThemeProvider>
      <InitialBootLoaderManager />
      <RouteSeoManager />
      <ScrollToTop />
      <CustomCursor />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-secondary focus:text-on-secondary focus:font-mono-code focus:text-xs focus:font-bold focus:shadow-lg"
      >
        Skip to main content
      </a>
      <div className="bg-background font-body-regular text-body-regular text-on-surface min-h-screen selection:bg-secondary selection:text-on-secondary flex flex-col justify-between overflow-x-clip">
        <Navbar />
        <main
          id="main-content"
          className="w-full max-w-[1200px] mx-auto pt-20 sm:pt-24 pb-24 lg:pb-12 px-3 sm:px-space-md lg:px-space-xl bg-background flex-grow"
        >
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              <Route path="/" element={<PageTransition><Home /></PageTransition>} />
              <Route path="/about" element={<PageTransition><About /></PageTransition>} />
              <Route path="/projects" element={<PageTransition><Projects /></PageTransition>} />
              <Route path="/journey" element={<PageTransition><Journey /></PageTransition>} />
              <Route path="/contact" element={<PageTransition><Contact /></PageTransition>} />
              <Route path="/privacy" element={<PageTransition><Privacy /></PageTransition>} />
          <Route path="/voice-agent" element={<PageTransition><VoiceAgent /></PageTransition>} />
              <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
            </Routes>
          </Suspense>
        </main>
        <Footer />
        <AiChatLauncher />
        <MobileTabBar />
      </div>
    </ThemeProvider>
  );
};

export interface AppProps {
  initialPages?: Partial<AppPages>;
}

export const App: React.FC<AppProps> = ({ initialPages }) => {
  const pages = useMemo(
    () => (initialPages ? { ...CLIENT_LAZY_PAGES, ...initialPages } : CLIENT_LAZY_PAGES),
    [initialPages]
  );

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AppShell pages={pages} />
    </BrowserRouter>
  );
};

export default App;
