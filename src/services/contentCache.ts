// ============================================================================
// Separated Public & Privileged Admin In-Memory Content Caches
// - Public cache holds ONLY published public API responses (never admin drafts).
// - Admin cache holds privileged CMS responses and MUST be cleared immediately
//   on logout, session expiry, or user/permission changes.
// - Pure TypeScript module (Node 22 compatible for unit testing).
// ============================================================================

interface CacheEntry<T> {
  value: T;
  tags: readonly string[];
  expiresAt: number;
}

const DEFAULT_PUBLIC_TTL_MS = 60_000;
const DEFAULT_ADMIN_TTL_MS = 30_000;

export class ScopedContentCache {
  private readonly entries = new Map<string, CacheEntry<unknown>>();
  private readonly defaultTtlMs: number;
  private version = 0;

  constructor(defaultTtlMs: number) {
    this.defaultTtlMs = defaultTtlMs;
  }

  get<T>(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, tags: readonly string[] = [], ttlMs?: number): void {
    this.entries.set(key, {
      value,
      tags,
      expiresAt: Date.now() + (ttlMs ?? this.defaultTtlMs),
    });
  }

  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  invalidateKey(key: string): void {
    if (this.entries.delete(key)) {
      this.version += 1;
    }
  }

  invalidateTags(tags: readonly string[]): void {
    if (tags.length === 0) return;
    const tagSet = new Set(tags);
    let removed = false;
    for (const [key, entry] of this.entries.entries()) {
      if (entry.tags.some((t) => tagSet.has(t))) {
        this.entries.delete(key);
        removed = true;
      }
    }
    if (removed) {
      this.version += 1;
    }
  }

  clear(): void {
    if (this.entries.size > 0) {
      this.entries.clear();
      this.version += 1;
    }
  }

  size(): number {
    return this.entries.size;
  }

  getVersion(): number {
    return this.version;
  }
}

export type ContentCacheTag =
  | 'homepage'
  | 'categories'
  | 'recruiting-bodies'
  | 'examinations'
  | 'notifications'
  | 'exam-calendar'
  | 'syllabi'
  | 'exam-patterns'
  | 'study-resources'
  | 'roadmaps'
  | 'strategies'
  | 'cutoffs'
  | 'current-affairs'
  | 'search'
  | 'approvals'
  | 'dashboard'
  | 'mock-tests'
  | 'questions'
  | 'issue-reports'
  | 'pdf-imports'
  | 'daily-practice'
  | 'seo'
  | 'ad-placements'
  | 'settings'
  | 'contact-enquiries'
  | 'audit-logs';

export const publicContentCache = new ScopedContentCache(DEFAULT_PUBLIC_TTL_MS);
export const adminContentCache = new ScopedContentCache(DEFAULT_ADMIN_TTL_MS);

export function buildCacheKey(
  namespace: string,
  params?: Record<string, string | number | boolean | null | undefined>
): string {
  if (!params) return namespace;
  const sorted = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return sorted.length > 0 ? `${namespace}?${sorted.join('&')}` : namespace;
}

/**
 * Invalidates affected tags in both admin and public caches after a successful
 * backend mutation. Always clears dashboard/approvals on content mutations so
 * operational counts never stay stale.
 */
export function invalidateContentCaches(tags: readonly ContentCacheTag[]): void {
  const expanded = new Set<ContentCacheTag>(tags);
  expanded.add('dashboard');
  expanded.add('approvals');
  expanded.add('homepage');
  expanded.add('search');
  if (expanded.has('notifications')) {
    expanded.add('exam-calendar');
  }
  const tagList = Array.from(expanded);
  adminContentCache.invalidateTags(tagList);
  publicContentCache.invalidateTags(tagList);
}

/**
 * Clears all privileged administrative caches immediately (logout, session
 * expiry, 401/403 identity change, or permission update). Public cache is
 * untouched because it contains only unauthenticated published content.
 */
export function clearPrivilegedAdminCaches(): void {
  adminContentCache.clear();
}

export function createCacheController(
  publicCache = new ScopedContentCache(DEFAULT_PUBLIC_TTL_MS),
  adminCache = new ScopedContentCache(DEFAULT_ADMIN_TTL_MS)
) {
  return {
    publicCache,
    adminCache,
    invalidate(tags: readonly ContentCacheTag[]) {
      const expanded = new Set<ContentCacheTag>(tags);
      expanded.add('dashboard');
      expanded.add('approvals');
      expanded.add('homepage');
      expanded.add('search');
      if (expanded.has('notifications')) expanded.add('exam-calendar');
      const list = Array.from(expanded);
      adminCache.invalidateTags(list);
      publicCache.invalidateTags(list);
    },
    clearAdmin() {
      adminCache.clear();
    },
  };
}
