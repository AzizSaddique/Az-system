const prefetched = new Set<string>();

/**
 * Prefetches lazy route component chunks on link hover/focus/touch
 * without increasing initial bundle payload.
 */
export function prefetchRoute(path: string): void {
  if (prefetched.has(path)) return;
  prefetched.add(path);

  switch (path) {
    case '/about':
      void import('../pages/AboutPage');
      break;
    case '/projects':
      void import('../pages/ProjectsPage');
      break;
    case '/journey':
      void import('../pages/JourneyPage');
      break;
    case '/contact':
      void import('../pages/ContactPage');
      break;
    case '/privacy':
      void import('../pages/PrivacyPage');
      break;
    default:
      break;
  }
}
