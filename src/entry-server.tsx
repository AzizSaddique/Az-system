import React from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { AppShell, type AppPages } from './App';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { JourneyPage } from './pages/JourneyPage';
import { ContactPage } from './pages/ContactPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { NotFoundPage } from './pages/NotFoundPage';
import VoiceAgentPage from './pages/VoiceAgentPage';
import {
  buildRouteStructuredData,
  resolveRouteSeo,
  type RouteSeoConfig,
} from './config/site';

const SERVER_PAGES: AppPages = {
  HomePage,
  AboutPage,
  ProjectsPage,
  JourneyPage,
  ContactPage,
  PrivacyPage,
  VoiceAgentPage,
  NotFoundPage,
};

export interface ServerRenderResult {
  appHtml: string;
  seo: RouteSeoConfig;
  structuredData: Record<string, unknown> | null;
  statusCode: number;
}

export function render(url: string): ServerRenderResult {
  const normalizedUrl = url || '/';
  const pathname = normalizedUrl.split(/[?#]/)[0] || '/';
  const seo = resolveRouteSeo(pathname);
  const structuredData = buildRouteStructuredData(seo);
  const statusCode = seo.path === '/404' || !seo.canonicalUrl ? 404 : 200;

  const appHtml = renderToString(
    <StaticRouter
      location={normalizedUrl}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <AppShell pages={SERVER_PAGES} />
    </StaticRouter>
  );

  return {
    appHtml,
    seo,
    structuredData,
    statusCode,
  };
}
