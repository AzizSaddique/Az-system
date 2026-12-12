import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource/geist/latin-400.css'
import '@fontsource/geist/latin-500.css'
import '@fontsource/geist/latin-600.css'
import '@fontsource/geist/latin-700.css'
import '@fontsource/geist-mono/latin-400.css'
import '@fontsource/geist-mono/latin-500.css'
import '@fontsource/geist-mono/latin-600.css'
import '@fontsource/geist-mono/latin-700.css'
import App, { preloadRoutePages, type AppPages } from './App.tsx'
import './index.css'

const rootEl = document.getElementById('root')!;
const hasPrerenderedContent = rootEl.firstElementChild !== null;

async function bootstrap(): Promise<void> {
  if (hasPrerenderedContent) {
    let initialPages: Partial<AppPages> | undefined;
    try {
      initialPages = await preloadRoutePages(window.location.pathname);
    } catch (err) {
      // Allow hydration to continue via AppShell + Suspense if route chunk preloading fails
      console.error('Route preload before hydration failed; falling back to Suspense:', err);
    }

    ReactDOM.hydrateRoot(
      rootEl,
      <React.StrictMode>
        <App initialPages={initialPages} />
      </React.StrictMode>,
    );
    return;
  }

  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

void bootstrap();
