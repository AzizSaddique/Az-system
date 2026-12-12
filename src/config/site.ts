import { PORTFOLIO_FAQ_ITEMS } from '../data/faqData';

export const SITE_URL = 'https://azizsaddique.site';
export const SITE_NAME = 'Muhammad Aziz Saddique';
export const SITE_OG_IMAGE = `${SITE_URL}/cover.jpg`;
export const SITE_EMAIL = 'azizsaddiquesaddique@gmail.com';
export const SITE_GITHUB = 'https://github.com/AzizSaddique';
export const SITE_LINKEDIN = 'https://www.linkedin.com/in/muhammad-aziz-saddique-5a8626298';

export interface RouteSeoConfig {
  path: string;
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  breadcrumbName: string;
  pageType: 'ProfilePage' | 'CollectionPage' | 'AboutPage' | 'ContactPage' | 'WebPage';
}

export const ROUTE_SEO: Record<string, RouteSeoConfig> = {
  '/': {
    path: '/',
    title: 'Muhammad Aziz Saddique | Full-Stack & Embedded Systems Engineer',
    description:
      'Portfolio of Muhammad Aziz Saddique — Full-Stack & Embedded Systems Engineer specializing in React Native, Node.js, Python, ESP32, IoT, and Robotics.',
    canonicalUrl: `${SITE_URL}/`,
    robots: 'index, follow',
    breadcrumbName: 'Home',
    pageType: 'ProfilePage',
  },
  '/about': {
    path: '/about',
    title: 'About Muhammad Aziz Saddique | Systems, Embedded IoT & Robotics Engineer',
    description:
      'Learn about Muhammad Aziz Saddique — BS Computer Science graduate from University of Gujrat building React Native apps, Node.js systems, ESP32 IoT hardware, and ROS 2 robotics.',
    canonicalUrl: `${SITE_URL}/about`,
    robots: 'index, follow',
    breadcrumbName: 'About',
    pageType: 'AboutPage',
  },
  '/projects': {
    path: '/projects',
    title: 'Engineering Projects | EcoPlugify, Yexon Impex & ROS 2 Robotics — Muhammad Aziz Saddique',
    description:
      'Explore EcoPlugify (2nd Position UOG FYP 2026), Yexon Impex logistics platform, Autonomous Navigation Rover, and synced open-source GitHub engineering repositories.',
    canonicalUrl: `${SITE_URL}/projects`,
    robots: 'index, follow',
    breadcrumbName: 'Projects',
    pageType: 'CollectionPage',
  },
  '/journey': {
    path: '/journey',
    title: 'Engineering Journey & Milestones | Muhammad Aziz Saddique',
    description:
      'Chronological engineering timeline from BS Computer Science at the University of Gujrat through full-stack platforms, EcoPlugify ESP32 hardware, FYP 2nd Position, and ROS 2 robotics.',
    canonicalUrl: `${SITE_URL}/journey`,
    robots: 'index, follow',
    breadcrumbName: 'Journey',
    pageType: 'WebPage',
  },
  '/contact': {
    path: '/contact',
    title: 'Contact Muhammad Aziz Saddique | Collaborate on Software, IoT & Robotics',
    description:
      'Connect with Muhammad Aziz Saddique for full-stack software engineering, React Native mobile apps, ESP32 IoT prototyping, and robotics development opportunities.',
    canonicalUrl: `${SITE_URL}/contact`,
    robots: 'index, follow',
    breadcrumbName: 'Contact',
    pageType: 'ContactPage',
  },
};

export const NOT_FOUND_SEO: RouteSeoConfig = {
  path: '/404',
  title: 'Page Not Found | Muhammad Aziz Saddique',
  description: 'The requested portfolio route could not be found.',
  canonicalUrl: `${SITE_URL}/`,
  robots: 'noindex, follow',
  breadcrumbName: 'Not Found',
  pageType: 'WebPage',
};

export function resolveRouteSeo(pathname: string): RouteSeoConfig {
  const normalized = pathname !== '/' ? pathname.replace(/\/+$/, '') : '/';
  return ROUTE_SEO[normalized] || NOT_FOUND_SEO;
}

export function buildRouteStructuredData(seo: RouteSeoConfig): Record<string, unknown> {
  const breadcrumbItems =
    seo.path === '/' || seo.path === '/404'
      ? [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: `${SITE_URL}/`,
          },
        ]
      : [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: `${SITE_URL}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: seo.breadcrumbName,
            item: seo.canonicalUrl,
          },
        ];

  const graph: Array<Record<string, unknown>> = [
    {
      '@type': seo.pageType,
      '@id': `${seo.canonicalUrl}#webpage`,
      url: seo.canonicalUrl,
      name: seo.title,
      description: seo.description,
      isPartOf: { '@id': `${SITE_URL}/#website` },
      about: { '@id': `${SITE_URL}/#person` },
      mainEntity: { '@id': `${SITE_URL}/#person` },
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbItems,
      },
    },
  ];

  // Include FAQPage schema only on the route where the visible FAQ section is rendered (Home)
  if (seo.path === '/') {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${SITE_URL}/#faq`,
      url: `${SITE_URL}/#faq`,
      mainEntity: PORTFOLIO_FAQ_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
