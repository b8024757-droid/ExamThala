// ============================================================================
// Pure TypeScript Platform Policy & File Validation Helpers (Phase 7D)
// Node 22 compatible for direct unit testing.
// ============================================================================

import type {
  AdvertisementPlacementResponse,
  PublicAdConfigResponse,
  SeoMetadataResponse,
} from '../types/api.ts';

export const DEFAULT_AD_PROHIBITED_PATTERNS = [
  '/admin',
  '/admin/**',
  '/mock-tests/*/attempt',
  '/mock-tests/*/attempt/**',
] as const;

export const MANDATORY_NOINDEX_PAGE_IDS = new Set([
  'admin-console',
  'mock-test-attempt',
  'mock-test-results',
  'search',
]);

export const STUDY_RESOURCE_MAX_PDF_MB = 25;
export const STUDY_RESOURCE_MAX_PDF_BYTES = STUDY_RESOURCE_MAX_PDF_MB * 1024 * 1024;
export const STUDY_RESOURCE_ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/x-pdf',
  'application/octet-stream',
  '',
]);

/**
 * Normalizes a route path for policy matching (strips query/hash & trailing slashes).
 */
export function normalizePolicyPath(rawPath: string): string {
  const withoutQuery = (rawPath || '/').split('?')[0].split('#')[0].trim() || '/';
  const withLeadingSlash = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
  if (withLeadingSlash.length > 1 && withLeadingSlash.endsWith('/')) {
    return withLeadingSlash.replace(/\/+$/, '');
  }
  return withLeadingSlash;
}

/**
 * Evaluates whether a route must always enforce `noindex, nofollow`,
 * independent of backend or admin preferences.
 */
export function isMandatoryNoindexPath(pathname: string, pageId?: string): boolean {
  const normalized = normalizePolicyPath(pathname).toLowerCase();
  const normalizedPageId = (pageId || '').trim().toLowerCase();

  if (normalizedPageId && (MANDATORY_NOINDEX_PAGE_IDS.has(normalizedPageId) || normalizedPageId.startsWith('admin-'))) {
    return true;
  }
  if (normalized === '/admin' || normalized.startsWith('/admin/')) {
    return true;
  }
  if (normalized === '/search' || normalized.startsWith('/search/')) {
    return true;
  }
  if (/^\/mock-tests\/[^/]+\/(attempt|results)(\/.*)?$/.test(normalized)) {
    return true;
  }
  return false;
}

export interface ResolvedRobotsPolicy {
  shouldNoIndex: boolean;
  directive: string;
}

/**
 * Computes the effective robots meta directive for a route.
 * Safe non-indexing default (`noindex, nofollow`) applies whenever backend SEO
 * configuration is unavailable, mandatoryNoindex is true, or effectiveAllowIndexing is false.
 */
export function resolveRobotsPolicy(params: {
  pathname: string;
  pageId?: string;
  explicitNoIndex?: boolean;
  routeIndexable?: boolean;
  seoRecord?: SeoMetadataResponse | null;
}): ResolvedRobotsPolicy {
  const { pathname, pageId, explicitNoIndex, routeIndexable, seoRecord } = params;

  if (
    explicitNoIndex ||
    isMandatoryNoindexPath(pathname, pageId) ||
    routeIndexable === false ||
    !seoRecord
  ) {
    return { shouldNoIndex: true, directive: 'noindex, nofollow' };
  }

  const rawDirective = (seoRecord.robotsDirective || '').trim().toLowerCase();
  const directiveAllowsIndex =
    rawDirective.length > 0
      ? rawDirective.includes('index') && !rawDirective.includes('noindex')
      : false;

  const backendAllowsIndexing =
    seoRecord.effectiveAllowIndexing === true &&
    seoRecord.mandatoryNoindex !== true &&
    directiveAllowsIndex;

  if (!backendAllowsIndexing) {
    return { shouldNoIndex: true, directive: 'noindex, nofollow' };
  }

  return {
    shouldNoIndex: false,
    directive: seoRecord.robotsDirective || 'index, follow',
  };
}

/**
 * Matches a pathname against backend-provided wildcard patterns (supports `*` and `**`).
 */
export function matchesProhibitedRoutePattern(pathname: string, patterns: readonly string[]): boolean {
  const normalized = normalizePolicyPath(pathname);
  return patterns.some((raw) => {
    const pattern = raw.trim();
    if (!pattern) return false;
    const escaped = pattern
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*\*/g, '__DOUBLE_STAR__')
      .replace(/\*/g, '[^/]*')
      .replace(/__DOUBLE_STAR__/g, '.*');
    try {
      return new RegExp(`^${escaped}$`).test(normalized);
    } catch {
      return false;
    }
  });
}

/**
 * Strictly forbids advertisement rendering inside admin routes, active CBT attempts,
 * or any pattern listed in backend `prohibitedRoutePatterns`.
 */
export function isAdRouteProhibited(pathname: string, backendPatterns?: readonly string[]): boolean {
  const normalized = normalizePolicyPath(pathname).toLowerCase();
  if (normalized === '/admin' || normalized.startsWith('/admin/')) {
    return true;
  }
  if (/^\/mock-tests\/[^/]+\/attempt(\/.*)?$/.test(normalized)) {
    return true;
  }
  if (matchesProhibitedRoutePattern(normalized, DEFAULT_AD_PROHIBITED_PATTERNS)) {
    return true;
  }
  if (backendPatterns && backendPatterns.length > 0) {
    return matchesProhibitedRoutePattern(normalized, backendPatterns);
  }
  return false;
}

/**
 * Resolves whether an ad placement container may render on the current route.
 * Keeps Google AdSense strictly disabled unless explicitly activated by valid server config.
 */
export function resolveRenderableAdPlacement(
  pathname: string,
  placementId: string,
  adConfig: PublicAdConfigResponse | null | undefined
): AdvertisementPlacementResponse | null {
  if (!adConfig || !Array.isArray(adConfig.placements)) {
    return null;
  }
  if (isAdRouteProhibited(pathname, adConfig.prohibitedRoutePatterns)) {
    return null;
  }
  const slot = adConfig.placements.find((p) => p.id === placementId);
  if (!slot || !slot.enabled) {
    return null;
  }
  if (!slot.desktopEnabled && !slot.mobileEnabled) {
    return null;
  }
  return slot;
}

/**
 * Client-side pre-validation for study resource PDF uploads.
 * Does NOT replace authoritative server-side PDFBox/magic-byte validation.
 */
export function validateStudyResourcePdfFile(file: {
  name: string;
  size: number;
  type?: string;
}): string | null {
  const name = (file.name || '').trim();
  if (!name) {
    return 'Please select a valid PDF file.';
  }
  if (!name.toLowerCase().endsWith('.pdf')) {
    return 'Only .pdf study resource files are supported.';
  }
  const mime = (file.type || '').trim().toLowerCase();
  if (mime && !STUDY_RESOURCE_ALLOWED_MIME_TYPES.has(mime)) {
    return 'Unsupported file type. Please upload an application/pdf document.';
  }
  if (file.size <= 0) {
    return 'The selected PDF file is empty.';
  }
  if (file.size > STUDY_RESOURCE_MAX_PDF_BYTES) {
    return `Study resource PDF exceeds the ${STUDY_RESOURCE_MAX_PDF_MB} MB limit.`;
  }
  return null;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Sanitizes a filename for browser download attributes.
 */
export function sanitizeDownloadFilename(rawName?: string | null, fallback = 'study-resource.pdf'): string {
  const trimmed = (rawName || '').trim();
  if (!trimmed) return fallback;
  const cleaned = trimmed.replace(/[^A-Za-z0-9._-]/g, '_');
  if (!cleaned || cleaned === '.' || cleaned === '..') return fallback;
  return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned}.pdf`;
}

/**
 * Downloads a Blob in the browser using a temporary Object URL and revokes it immediately after.
 */
export function triggerSafeBlobDownload(blob: Blob, fileName: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof URL === 'undefined') {
    return;
  }
  const safeName = sanitizeDownloadFilename(fileName);
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = safeName;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    // Defer slightly so browsers begin reading the stream before revoking
    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 1000);
  }
}

/**
 * Redacts common secret key/value pairs in case any upstream log text contains them.
 */
export function redactAuditSummary(raw?: string | null): string {
  if (!raw) return '';
  return raw.replace(
    /(password|secret|token|authorization|cookie|bearer|api[_-]?key|invite[_-]?code)\s*[:=]\s*\S+/gi,
    '$1=[REDACTED]'
  );
}
