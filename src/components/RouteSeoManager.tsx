import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  buildRouteStructuredData,
  resolveRouteSeo,
  SITE_NAME,
  SITE_OG_IMAGE,
  SITE_OG_IMAGE_ALT,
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

const removeMetaTag = (attribute: 'name' | 'property', key: string): void => {
  if (typeof document === 'undefined') return;
  const el = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (el) el.remove();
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

const removeCanonicalLink = (): void => {
  if (typeof document === 'undefined') return;
  const link = document.head.querySelector('link[rel="canonical"]');
  if (link) link.remove();
};

export const RouteSeoManager: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const seo = resolveRouteSeo(pathname);

    document.title = seo.title;
    setMetaTag('name', 'description', seo.description);
    setMetaTag('name', 'robots', seo.robots);

    if (seo.canonicalUrl) {
      setCanonicalLink(seo.canonicalUrl);
      setMetaTag('property', 'og:url', seo.canonicalUrl);
      setMetaTag('name', 'twitter:url', seo.canonicalUrl);
    } else {
      removeCanonicalLink();
      removeMetaTag('property', 'og:url');
      removeMetaTag('name', 'twitter:url');
    }

    setMetaTag('property', 'og:type', 'website');
    setMetaTag('property', 'og:site_name', SITE_NAME);
    setMetaTag('property', 'og:title', seo.title);
    setMetaTag('property', 'og:description', seo.description);
    setMetaTag('property', 'og:image', SITE_OG_IMAGE);
    setMetaTag('property', 'og:image:secure_url', SITE_OG_IMAGE);
    setMetaTag('property', 'og:image:alt', SITE_OG_IMAGE_ALT);

    setMetaTag('name', 'twitter:card', 'summary_large_image');
    setMetaTag('name', 'twitter:title', seo.title);
    setMetaTag('name', 'twitter:description', seo.description);
    setMetaTag('name', 'twitter:image', SITE_OG_IMAGE);
    setMetaTag('name', 'twitter:image:alt', SITE_OG_IMAGE_ALT);

    const structuredData = buildRouteStructuredData(seo);
    const existingScript = document.getElementById(
      'route-seo-jsonld'
    ) as HTMLScriptElement | null;

    if (!structuredData) {
      if (existingScript) existingScript.remove();
      return;
    }

    let jsonLdScript = existingScript;
    if (!jsonLdScript) {
      jsonLdScript = document.createElement('script');
      jsonLdScript.id = 'route-seo-jsonld';
      jsonLdScript.type = 'application/ld+json';
      document.head.appendChild(jsonLdScript);
    }
    jsonLdScript.textContent = JSON.stringify(structuredData);
  }, [pathname]);

  return null;
};

export default RouteSeoManager;
