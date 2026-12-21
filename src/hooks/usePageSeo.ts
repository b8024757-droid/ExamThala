import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { usePublicBootstrap } from '@/contexts/PublicBootstrapContext';
import { PUBLIC_ROUTES } from '@/routes/routeRegistry';
import {
  resolveRobotsPolicy,
  stripPlaceholderContactFromSeoText,
} from '@/services/platformPolicy';

interface PageSeoOptions {
  pageId?: string;
  title?: string;
  description?: string;
  canonicalPath?: string;
  noIndex?: boolean;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function usePageSeo(options: PageSeoOptions = {}) {
  const location = useLocation();
  const { settings, seoMetadata } = usePublicBootstrap();

  useEffect(() => {
    const pathname = location.pathname;

    const routeMeta = options.pageId
      ? PUBLIC_ROUTES.find((r) => r.id === options.pageId)
      : PUBLIC_ROUTES.find((r) => r.path === pathname);

    const seoRecord = options.pageId
      ? seoMetadata.find((item) => item.pageId === options.pageId)
      : seoMetadata.find((item) => item.canonicalPath === pathname);

    const siteName = settings?.siteName || 'ExamThala';
    const fallbackTitle = routeMeta
      ? `${routeMeta.label} | ${siteName}`
      : `${siteName} — Competitive Exam Preparation`;
    const fallbackDescription =
      'Prepare for Indian government examinations with verified notifications, syllabus guides, and mock tests.';

    const resolvedTitle =
      stripPlaceholderContactFromSeoText(
        options.title || seoRecord?.metaTitle || fallbackTitle
      ) || fallbackTitle;

    const resolvedDescription =
      stripPlaceholderContactFromSeoText(
        options.description ||
          seoRecord?.metaDescription ||
          settings?.tagline ||
          fallbackDescription
      ) || fallbackDescription;

    const resolvedOgTitle =
      stripPlaceholderContactFromSeoText(seoRecord?.ogTitle || resolvedTitle) ||
      resolvedTitle;
    const resolvedOgDescription =
      stripPlaceholderContactFromSeoText(
        seoRecord?.ogDescription || resolvedDescription
      ) || resolvedDescription;

    const robots = resolveRobotsPolicy({
      pathname,
      pageId: options.pageId,
      explicitNoIndex: options.noIndex,
      routeIndexable: routeMeta ? routeMeta.indexable : false,
      seoRecord: seoRecord ?? null,
    });

    document.title = resolvedTitle;
    upsertMeta('name', 'description', resolvedDescription);
    upsertMeta('name', 'robots', robots.directive);
    upsertMeta('property', 'og:title', resolvedOgTitle);
    upsertMeta('property', 'og:description', resolvedOgDescription);
    upsertMeta('name', 'twitter:title', resolvedOgTitle);
    upsertMeta('name', 'twitter:description', resolvedOgDescription);

    const canonicalPath = options.canonicalPath || seoRecord?.canonicalPath || pathname;
    if (typeof window !== 'undefined') {
      upsertCanonical(`${window.location.origin}${canonicalPath}`);
    }
  }, [
    location.pathname,
    options.canonicalPath,
    options.description,
    options.noIndex,
    options.pageId,
    options.title,
    seoMetadata,
    settings?.siteName,
    settings?.tagline,
  ]);
}
