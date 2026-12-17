import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { PUBLIC_ROUTES } from '@/routes/routeRegistry';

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
  const { state } = useExamThalaStore();

  useEffect(() => {
    const pathname = location.pathname;
    const isAdminRoute = pathname.startsWith('/admin');
    const isAttemptOrResult =
      /^\/mock-tests\/[^/]+\/(attempt|results)/.test(pathname);

    const routeMeta = options.pageId
      ? PUBLIC_ROUTES.find((r) => r.id === options.pageId)
      : PUBLIC_ROUTES.find((r) => r.path === pathname);

    const seoRecord = options.pageId
      ? state.seoMetadata.find((item) => item.pageId === options.pageId)
      : state.seoMetadata.find((item) => item.canonicalPath === pathname);

    const siteName = state.websiteSettings.siteName || 'ExamThala';
    const resolvedTitle =
      options.title ||
      seoRecord?.metaTitle ||
      (routeMeta ? `${routeMeta.label} | ${siteName}` : `${siteName} — Competitive Exam Preparation`);

    const resolvedDescription =
      options.description ||
      seoRecord?.metaDescription ||
      state.websiteSettings.tagline;

    const shouldNoIndex =
      options.noIndex ||
      isAdminRoute ||
      isAttemptOrResult ||
      (seoRecord ? !seoRecord.allowIndexing : false) ||
      (routeMeta ? !routeMeta.indexable : false);

    document.title = resolvedTitle;
    upsertMeta('name', 'description', resolvedDescription);
    upsertMeta(
      'name',
      'robots',
      shouldNoIndex ? 'noindex, nofollow' : 'index, follow'
    );
    upsertMeta('property', 'og:title', seoRecord?.ogTitle || resolvedTitle);
    upsertMeta(
      'property',
      'og:description',
      seoRecord?.ogDescription || resolvedDescription
    );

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
    state.seoMetadata,
    state.websiteSettings.siteName,
    state.websiteSettings.tagline,
  ]);
}
