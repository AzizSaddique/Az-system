import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  buildRouteStructuredData,
  resolveRouteSeo,
  SITE_OG_IMAGE,
} from '../config/site';

const setMetaTag = (
  attribute: 'name' | 'property',
  key: string,
  content: string
): void => {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(
    `meta[${attribute}="${key}"]`
  ) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attribute, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
};

const setCanonicalLink = (href: string): void => {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector(
    'link[rel="canonical"]'
  ) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
};

export const RouteSeoManager: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const seo = resolveRouteSeo(pathname);

    document.title = seo.title;
    setCanonicalLink(seo.canonicalUrl);
    setMetaTag('name', 'description', seo.description);
    setMetaTag('name', 'robots', seo.robots);

    setMetaTag('property', 'og:url', seo.canonicalUrl);
    setMetaTag('property', 'og:title', seo.title);
    setMetaTag('property', 'og:description', seo.description);
    setMetaTag('property', 'og:image', SITE_OG_IMAGE);

    setMetaTag('name', 'twitter:url', seo.canonicalUrl);
    setMetaTag('name', 'twitter:title', seo.title);
    setMetaTag('name', 'twitter:description', seo.description);
    setMetaTag('name', 'twitter:image', SITE_OG_IMAGE);

    let jsonLdScript = document.getElementById(
      'route-seo-jsonld'
    ) as HTMLScriptElement | null;
    if (!jsonLdScript) {
      jsonLdScript = document.createElement('script');
      jsonLdScript.id = 'route-seo-jsonld';
      jsonLdScript.type = 'application/ld+json';
      document.head.appendChild(jsonLdScript);
    }
    jsonLdScript.textContent = JSON.stringify(buildRouteStructuredData(seo));
  }, [pathname]);

  return null;
};

export default RouteSeoManager;
