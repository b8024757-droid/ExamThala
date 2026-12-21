import type {
  AuthTokenResponse,
  ChangePasswordRequest,
  CsrfTokenResponse,
  CurrentUserResponse,
  LoginRequest,
} from '../types/api.ts';
import { ApiClient, ApiError, type CsrfHeaderValue } from './apiClient.ts';

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated';

export interface AuthSessionSnapshot {
  status: AuthStatus;
  user: CurrentUserResponse | null;
  accessTokenExpiresAt: string | null;
  sessionMessage: string | null;
  backendUnavailable: boolean;
}

type AuthBroadcastMessage =
  | { type: 'login'; timestamp: number }
  | { type: 'logout'; timestamp: number; reason?: string }
  | { type: 'password_changed'; timestamp: number }
  | { type: 'session_invalidated'; timestamp: number };

const AUTH_CHANNEL_NAME = 'examthala-auth';
const REFRESH_LOCK_NAME = 'examthala-auth-refresh';

/**
 * Pure, testable authentication session controller.
 *
 * Security invariants:
 * - JWT access tokens live strictly in memory (never written to localStorage/sessionStorage).
 * - Refresh tokens live solely in HttpOnly cookies set by the Spring Boot backend.
 * - CSRF token is fetched from the JSON body of GET /api/v1/auth/csrf and attached as
 *   X-XSRF-TOKEN on cookie-authenticated auth endpoints (/refresh, /logout).
 * - Single-flight refresh collapses concurrent 401s inside the same tab.
 * - Web Locks API (when available) serializes /auth/refresh across tabs to prevent
 *   triggering backend refresh-token reuse detection during rotation.
 * - BroadcastChannel synchronizes login, logout, and password-change transitions across tabs
 *   without ever transmitting tokens or secrets.
 */
export class AuthSessionManager {
  private readonly client: ApiClient;
  private accessToken: string | null = null;
  private accessTokenExpiresAt: string | null = null;
  private csrfState: CsrfHeaderValue | null = null;

  private status: AuthStatus = 'initializing';
  private user: CurrentUserResponse | null = null;
  private sessionMessage: string | null = null;
  private backendUnavailable = false;

  private refreshPromise: Promise<boolean> | null = null;
  private bootstrapPromise: Promise<void> | null = null;
  private lastRefreshFailedAt = 0;
  private listeners = new Set<(snapshot: AuthSessionSnapshot) => void>();
  private channel: BroadcastChannel | null = null;
  private readonly enableCrossTab: boolean;
  private readonly disableCrossTabLocks: boolean;

  constructor(
    client: ApiClient,
    options: { enableCrossTab?: boolean; disableCrossTabLocks?: boolean } = {}
  ) {
    this.client = client;
    this.enableCrossTab = options.enableCrossTab ?? true;
    this.disableCrossTabLocks = options.disableCrossTabLocks ?? false;

    this.client.configureAuth({
      getAccessToken: () => this.accessToken,
      getCsrfHeader: (forceRefresh) => this.ensureCsrfToken(forceRefresh),
      refreshAccessToken: () => this.refreshSession(),
      onUnauthorized: () => this.handleSessionExpired(),
    });

    this.initBroadcastChannel();
  }

  private initBroadcastChannel(): void {
    if (!this.enableCrossTab || typeof BroadcastChannel === 'undefined') return;
    try {
      this.channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
      this.channel.onmessage = (event: MessageEvent<AuthBroadcastMessage>) => {
        const payload = event.data;
        if (!payload || typeof payload !== 'object' || !('type' in payload)) return;

        if (payload.type === 'logout' || payload.type === 'password_changed' || payload.type === 'session_invalidated') {
          this.clearInMemorySession(
            payload.type === 'password_changed'
              ? 'Password was changed in another tab. Please sign in again.'
              : payload.type === 'session_invalidated'
                ? 'Your session expired. Please sign in again.'
                : null
          );
        } else if (payload.type === 'login' && this.status !== 'authenticated') {
          void this.refreshSession();
        }
      };
    } catch {
      this.channel = null;
    }
  }

  private broadcast(message: AuthBroadcastMessage): void {
    if (!this.channel) return;
    try {
      this.channel.postMessage(message);
    } catch {
      // Ignore closed channel errors
    }
  }

  destroy(): void {
    this.listeners.clear();
    if (this.channel) {
      try {
        this.channel.close();
      } catch {
        // Ignore
      }
      this.channel = null;
    }
  }

  getSnapshot(): AuthSessionSnapshot {
    return {
      status: this.status,
      user: this.user,
      accessTokenExpiresAt: this.accessTokenExpiresAt,
      sessionMessage: this.sessionMessage,
      backendUnavailable: this.backendUnavailable,
    };
  }

  subscribe(listener: (snapshot: AuthSessionSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((listener) => listener(snap));
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  clearSessionMessage(): void {
    if (this.sessionMessage !== null) {
      this.sessionMessage = null;
      this.emit();
    }
  }

  private applyAuthResponse(response: AuthTokenResponse): void {
    this.accessToken = response.accessToken;
    this.accessTokenExpiresAt = response.expiresAt;
    this.user = response.user;
    this.status = 'authenticated';
    this.sessionMessage = null;
    this.backendUnavailable = false;
    this.lastRefreshFailedAt = 0;
    this.emit();
  }

  private clearInMemorySession(message: string | null = null, backendUnavailable = false): void {
    this.accessToken = null;
    this.accessTokenExpiresAt = null;
    this.user = null;
    this.csrfState = null;
    this.status = 'unauthenticated';
    this.sessionMessage = message;
    this.backendUnavailable = backendUnavailable;
    this.emit();
  }

  private handleSessionExpired(): void {
    if (this.status === 'unauthenticated' && !this.accessToken) return;
    this.clearInMemorySession('Your session has expired. Please sign in again.');
    this.broadcast({ type: 'session_invalidated', timestamp: Date.now() });
  }

  async ensureCsrfToken(forceRefresh = false): Promise<CsrfHeaderValue> {
    if (!forceRefresh && this.csrfState?.token) {
      return this.csrfState;
    }
    const response = await this.client.get<CsrfTokenResponse>('/auth/csrf', {
      credentials: 'include',
      skipAuth: true,
      skipRefresh: true,
    });
    if (!response || !response.token) {
      throw new ApiError({
        message: 'Unable to obtain CSRF verification token from the server.',
        status: 0,
        code: 'CSRF_TOKEN_MISSING',
      });
    }
    const header: CsrfHeaderValue = {
      headerName: response.headerName || 'X-XSRF-TOKEN',
      token: response.token,
    };
    this.csrfState = header;
    return header;
  }

  /**
   * Restores the session on app mount via POST /auth/refresh (HttpOnly cookie).
   * Single-flight so React StrictMode double-effects never race refresh rotation.
   */
  async restoreSession(): Promise<void> {
    if (this.bootstrapPromise) {
      return this.bootstrapPromise;
    }
    this.bootstrapPromise = (async () => {
      try {
        await this.refreshSession({ isInitialRestore: true });
      } finally {
        if (this.status === 'initializing') {
          this.status = 'unauthenticated';
          this.emit();
        }
        this.bootstrapPromise = null;
      }
    })();
    return this.bootstrapPromise;
  }

  async refreshSession(options: { isInitialRestore?: boolean } = {}): Promise<boolean> {
    // Reuse existing in-flight refresh promise inside this tab (single-flight).
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    // Prevent rapid infinite refresh loops immediately after a definitive failure.
    if (!options.isInitialRestore && Date.now() - this.lastRefreshFailedAt < 1500) {
      return false;
    }

    const executeRefresh = async (): Promise<boolean> => {
      try {
        const csrf = await this.ensureCsrfToken(false);
        const tokenResponse = await this.client.post<AuthTokenResponse>(
          '/auth/refresh',
          undefined,
          {
            credentials: 'include',
            skipAuth: true,
            skipRefresh: true,
            headers: {
              [csrf.headerName]: csrf.token,
            },
          }
        );
        this.applyAuthResponse(tokenResponse);
        return true;
      } catch (err) {
        this.lastRefreshFailedAt = Date.now();
        const apiError = err instanceof ApiError ? err : null;

        // If CSRF rejected once (e.g. rotated/cleared cookie), retry exactly once with fresh CSRF token
        if (apiError && apiError.status === 403 && this.csrfState) {
          this.csrfState = null;
          try {
            const freshCsrf = await this.ensureCsrfToken(true);
            const retryResponse = await this.client.post<AuthTokenResponse>(
              '/auth/refresh',
              undefined,
              {
                credentials: 'include',
                skipAuth: true,
                skipRefresh: true,
                headers: {
                  [freshCsrf.headerName]: freshCsrf.token,
                },
              }
            );
            this.applyAuthResponse(retryResponse);
            return true;
          } catch (retryErr) {
            const isNetErr = retryErr instanceof ApiError && retryErr.isNetworkError;
            this.clearInMemorySession(
              options.isInitialRestore ? null : 'Your session has expired. Please sign in again.',
              isNetErr
            );
            return false;
          }
        }

        const isNetErr = Boolean(apiError?.isNetworkError);
        this.clearInMemorySession(
          options.isInitialRestore
            ? null
            : isNetErr
              ? 'Unable to reach the authentication server. Please try again.'
              : 'Your session has expired. Please sign in again.',
          isNetErr
        );
        return false;
      }
    };

    const runWithOptionalLock = async (): Promise<boolean> => {
      if (
        !this.disableCrossTabLocks &&
        typeof navigator !== 'undefined' &&
        navigator.locks &&
        typeof navigator.locks.request === 'function'
      ) {
        return navigator.locks.request(REFRESH_LOCK_NAME, async () => executeRefresh());
      }
      return executeRefresh();
    };

    this.refreshPromise = runWithOptionalLock().finally(() => {
      this.refreshPromise = null;
    });

    return this.refreshPromise;
  }

  async login(request: LoginRequest): Promise<CurrentUserResponse> {
    // Prime CSRF cookie before login so subsequent /refresh & /logout share it cleanly
    this.csrfState = null;
    try {
      const response = await this.client.post<AuthTokenResponse>(
        '/auth/login',
        {
          email: request.email.trim(),
          password: request.password,
        },
        {
          credentials: 'include',
          skipAuth: true,
          skipRefresh: true,
        }
      );
      this.applyAuthResponse(response);
      this.broadcast({ type: 'login', timestamp: Date.now() });
      return response.user;
    } catch (err) {
      if (this.status === 'initializing' || !this.accessToken) {
        const isNetErr = err instanceof ApiError && err.isNetworkError;
        this.clearInMemorySession(null, isNetErr);
      }
      throw err;
    }
  }

  async fetchCurrentUser(): Promise<CurrentUserResponse> {
    const me = await this.client.get<CurrentUserResponse>('/auth/me', {
      credentials: 'include',
    });
    this.user = me;
    this.status = 'authenticated';
    this.emit();
    return me;
  }

  async logout(): Promise<void> {
    try {
      const csrf = await this.ensureCsrfToken(false);
      await this.client.post<void>('/auth/logout', undefined, {
        credentials: 'include',
        skipAuth: true,
        skipRefresh: true,
        responseType: 'void',
        headers: {
          [csrf.headerName]: csrf.token,
        },
      });
    } catch {
      // Even if network/cookie logout fails, always clear local in-memory state.
    } finally {
      this.clearInMemorySession(null);
      this.broadcast({ type: 'logout', timestamp: Date.now() });
    }
  }

  async changePassword(request: ChangePasswordRequest): Promise<void> {
    await this.client.post<void>('/auth/change-password', request, {
      credentials: 'include',
      responseType: 'void',
    });
    // Backend increments token_version, revokes all refresh tokens, and clears cookie.
    this.clearInMemorySession(
      'Password changed successfully. Please sign in again with your new password.'
    );
    this.broadcast({ type: 'password_changed', timestamp: Date.now() });
  }
}
