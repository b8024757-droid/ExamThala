// ============================================================================
// Anonymous CBT Attempt Credential Store (sessionStorage ONLY)
// - Stores strictly the minimum attempt identifiers and X-Attempt-Token needed
//   to resume an anonymous learner attempt across page refreshes within the tab.
// - NEVER places attempt tokens in URLs, logs, analytics, or localStorage.
// - Strictly isolated from administrator JWT authentication.
// - Pure TypeScript module (Node 22 compatible for unit testing).
// ============================================================================

import type { AttemptMode } from '../types/cbtApi.ts';

export const ATTEMPT_TOKEN_HEADER = 'X-Attempt-Token';
const STORAGE_KEY = 'examthala_cbt_attempt_sessions_v1';

export interface StoredAttemptSession {
  attemptId: string;
  mockTestId: string;
  slug: string;
  attemptToken: string;
  mode: AttemptMode;
  deadlineAt: string | null;
  updatedAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultSessionStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readAllSessions(storage: StorageLike | null): Record<string, StoredAttemptSession> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, StoredAttemptSession> = {};
    for (const [id, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (
        entry &&
        typeof entry === 'object' &&
        typeof (entry as StoredAttemptSession).attemptId === 'string' &&
        typeof (entry as StoredAttemptSession).attemptToken === 'string'
      ) {
        result[id] = entry as StoredAttemptSession;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeAllSessions(
  storage: StorageLike | null,
  sessions: Record<string, StoredAttemptSession>
): void {
  if (!storage) return;
  try {
    if (Object.keys(sessions).length === 0) {
      storage.removeItem(STORAGE_KEY);
    } else {
      storage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    }
  } catch {
    // Ignore quota or storage restriction failures without throwing or logging tokens.
  }
}

export function createAttemptCredentialStore(storageProvider: () => StorageLike | null = getDefaultSessionStorage) {
  return {
    saveAttemptSession(
      session: Omit<StoredAttemptSession, 'updatedAt'> & { updatedAt?: string }
    ): void {
      if (!session.attemptId || !session.attemptToken) return;
      const storage = storageProvider();
      const all = readAllSessions(storage);
      all[session.attemptId] = {
        attemptId: session.attemptId,
        mockTestId: session.mockTestId,
        slug: session.slug,
        attemptToken: session.attemptToken,
        mode: session.mode,
        deadlineAt: session.deadlineAt ?? null,
        updatedAt: session.updatedAt ?? new Date().toISOString(),
      };
      writeAllSessions(storage, all);
    },

    getAttemptSession(attemptId: string | null | undefined): StoredAttemptSession | null {
      if (!attemptId) return null;
      const all = readAllSessions(storageProvider());
      return all[attemptId] ?? null;
    },

    getLatestAttemptForSlug(slug: string | null | undefined): StoredAttemptSession | null {
      if (!slug) return null;
      const all = Object.values(readAllSessions(storageProvider()))
        .filter((s) => s.slug === slug)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return all[0] ?? null;
    },

    listAttemptSessions(): StoredAttemptSession[] {
      return Object.values(readAllSessions(storageProvider())).sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt)
      );
    },

    removeAttemptSession(attemptId: string | null | undefined): void {
      if (!attemptId) return;
      const storage = storageProvider();
      const all = readAllSessions(storage);
      if (attemptId in all) {
        delete all[attemptId];
        writeAllSessions(storage, all);
      }
    },

    clearAllAttemptSessions(): void {
      const storage = storageProvider();
      if (!storage) return;
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage restrictions.
      }
    },
  };
}

export const attemptCredentialStore = createAttemptCredentialStore();
export const {
  saveAttemptSession,
  getAttemptSession,
  getLatestAttemptForSlug,
  listAttemptSessions,
  removeAttemptSession,
  clearAllAttemptSessions,
} = attemptCredentialStore;
