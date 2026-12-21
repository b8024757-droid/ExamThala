import type { ApiErrorResponse, FieldValidationError } from '../types/api.ts';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RetryOptions {
  /** Number of additional retry attempts after the initial request (default: 0). */
  retries?: number;
  /** Base exponential backoff delay in milliseconds (default: 250). */
  baseDelayMs?: number;
  /** Custom predicate to decide whether to retry a failed request. */
  shouldRetry?: (error: ApiError, attempt: number) => boolean;
}

export interface ApiRequestOptions {
  method?: HttpMethod;
  query?: Record<string, string | number | boolean | null | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** Request timeout in milliseconds; cancelled via AbortController. */
  timeoutMs?: number;
  /** Include cookies on the request (e.g. HttpOnly refresh / XSRF cookies). */
  credentials?: RequestCredentials;
  /** Skip attaching Authorization: Bearer header. */
  skipAuth?: boolean;
  /** Skip automatic single-flight 401 refresh and retry. */
  skipRefresh?: boolean;
  /** Attach X-XSRF-TOKEN header fetched via csrfTokenProvider. */
  includeCsrf?: boolean;
  /** Override response parsing mode (default: auto json / 204 empty). */
  responseType?: 'json' | 'text' | 'blob' | 'void';
  /** Retry configuration for safe/idempotent requests. */
  retry?: RetryOptions;
  /** Client-supplied correlation ID (defaults to generated UUID). */
  requestId?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly correlationId: string | null;
  readonly fieldErrors: FieldValidationError[];
  readonly path: string | null;
  readonly isNetworkError: boolean;
  readonly isAborted: boolean;
  readonly isTimeout: boolean;

  constructor(params: {
    message: string;
    status: number;
    code?: string;
    correlationId?: string | null;
    fieldErrors?: FieldValidationError[];
    path?: string | null;
    isNetworkError?: boolean;
    isAborted?: boolean;
    isTimeout?: boolean;
    cause?: unknown;
  }) {
    super(params.message, params.cause !== undefined ? { cause: params.cause } : undefined);
    this.name = 'ApiError';
    this.status = params.status;
    this.code = params.code ?? defaultCodeForStatus(params.status, params);
    this.correlationId = params.correlationId ?? null;
    this.fieldErrors = params.fieldErrors ?? [];
    this.path = params.path ?? null;
    this.isNetworkError = Boolean(params.isNetworkError);
    this.isAborted = Boolean(params.isAborted);
    this.isTimeout = Boolean(params.isTimeout);
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isConflict(): boolean {
    return this.status === 409;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }

  get isValidationError(): boolean {
    return this.status === 400 && this.fieldErrors.length > 0;
  }

  get isServerError(): boolean {
    return this.status >= 500 && this.status < 600;
  }
}

function defaultCodeForStatus(
  status: number,
  flags: { isNetworkError?: boolean; isAborted?: boolean; isTimeout?: boolean }
): string {
  if (flags.isTimeout) return 'REQUEST_TIMEOUT';
  if (flags.isAborted) return 'REQUEST_ABORTED';
  if (flags.isNetworkError) return 'NETWORK_ERROR';
  switch (status) {
    case 400:
      return 'BAD_REQUEST';
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    case 429:
      return 'TOO_MANY_REQUESTS';
    default:
      return status >= 500 ? 'INTERNAL_SERVER_ERROR' : 'API_ERROR';
  }
}

function defaultMessageForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'The request could not be processed. Please review your input.';
    case 401:
      return 'Your session is missing or expired. Please sign in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested resource was not found.';
    case 409:
      return 'This action conflicts with an existing record or current state.';
    case 429:
      return 'Too many requests. Please wait briefly before trying again.';
    default:
      return status >= 500
        ? 'The server encountered an unexpected error. Please reference the correlation ID if contacting support.'
        : `Request failed with HTTP ${status}.`;
  }
}

export function normalizeBaseUrl(rawBaseUrl?: string | null): string {
  const trimmed = (rawBaseUrl ?? '').trim();
  if (!trimmed) {
    // Same-origin default works with Vite dev proxy (/api -> backend)
    // and same-origin production reverse proxies without hardcoding a domain.
    return '/api/v1';
  }
  return trimmed.replace(/\/+$/, '');
}

function generateRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isFormDataBody(body: unknown): body is FormData {
  return typeof FormData !== 'undefined' && body instanceof FormData;
}

function isApiErrorResponse(value: unknown): value is Partial<ApiErrorResponse> {
  return (
    typeof value === 'object' &&
    value !== null &&
    ('message' in value || 'code' in value || 'correlationId' in value || 'fieldErrors' in value)
  );
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(
        new ApiError({
          message: 'Request was cancelled.',
          status: 0,
          isAborted: true,
        })
      );
    };
    if (signal) {
      if (signal.aborted) {
        onAbort();
      } else {
        signal.addEventListener('abort', onAbort, { once: true });
      }
    }
  });
}

function defaultShouldRetry(error: ApiError, method: HttpMethod): boolean {
  if (error.isAborted || error.isTimeout) return false;
  // Never retry non-idempotent mutations blindly
  if (method !== 'GET') return false;
  if (error.isNetworkError) return true;
  return error.status === 502 || error.status === 503 || error.status === 504;
}

export interface CsrfHeaderValue {
  headerName: string;
  token: string;
}

export interface ApiClientConfig {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  getAccessToken?: () => string | null;
  getCsrfHeader?: (forceRefresh?: boolean) => Promise<CsrfHeaderValue | null>;
  refreshAccessToken?: () => Promise<boolean>;
  onUnauthorized?: () => void;
}

export class ApiClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private getAccessToken: () => string | null;
  private getCsrfHeader: (forceRefresh?: boolean) => Promise<CsrfHeaderValue | null>;
  private refreshAccessToken: () => Promise<boolean>;
  private onUnauthorized: () => void;

  constructor(config: ApiClientConfig = {}) {
    this.baseUrl = normalizeBaseUrl(config.baseUrl);
    this.fetchImpl = config.fetchImpl ?? ((input, init) => fetch(input, init));
    this.getAccessToken = config.getAccessToken ?? (() => null);
    this.getCsrfHeader = config.getCsrfHeader ?? (async () => null);
    this.refreshAccessToken = config.refreshAccessToken ?? (async () => false);
    this.onUnauthorized = config.onUnauthorized ?? (() => undefined);
  }

  configureAuth(handlers: {
    getAccessToken?: () => string | null;
    getCsrfHeader?: (forceRefresh?: boolean) => Promise<CsrfHeaderValue | null>;
    refreshAccessToken?: () => Promise<boolean>;
    onUnauthorized?: () => void;
  }): void {
    if (handlers.getAccessToken) this.getAccessToken = handlers.getAccessToken;
    if (handlers.getCsrfHeader) this.getCsrfHeader = handlers.getCsrfHeader;
    if (handlers.refreshAccessToken) this.refreshAccessToken = handlers.refreshAccessToken;
    if (handlers.onUnauthorized) this.onUnauthorized = handlers.onUnauthorized;
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  buildUrl(
    path: string,
    query?: Record<string, string | number | boolean | null | undefined>
  ): string {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const full = `${this.baseUrl}${cleanPath}`;
    if (!query) return full;
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return;
      params.set(key, String(value));
    });
    const qs = params.toString();
    return qs ? `${full}?${qs}` : full;
  }

  async request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    const method: HttpMethod = options.method ?? 'GET';
    const maxRetries = Math.max(0, options.retry?.retries ?? 0);
    const baseDelayMs = options.retry?.baseDelayMs ?? 250;

    let attempt = 0;
    while (true) {
      try {
        return await this.executeOnce<T>(path, options, false);
      } catch (err) {
        const apiError =
          err instanceof ApiError
            ? err
            : new ApiError({
                message: err instanceof Error ? err.message : 'Network error occurred.',
                status: 0,
                isNetworkError: true,
                cause: err,
              });

        const shouldRetry =
          attempt < maxRetries &&
          (options.retry?.shouldRetry
            ? options.retry.shouldRetry(apiError, attempt)
            : defaultShouldRetry(apiError, method));

        if (!shouldRetry) {
          throw apiError;
        }
        attempt += 1;
        await sleep(baseDelayMs * Math.pow(2, attempt - 1), options.signal);
      }
    }
  }

  private async executeOnce<T>(
    path: string,
    options: ApiRequestOptions,
    isRetryAfterRefresh: boolean
  ): Promise<T> {
    const method: HttpMethod = options.method ?? 'GET';
    const url = this.buildUrl(path, options.query);
    const requestId = options.requestId ?? generateRequestId();
    const headers = new Headers(options.headers);

    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }
    if (!headers.has('X-Request-Id')) {
      headers.set('X-Request-Id', requestId);
    }

    if (!options.skipAuth) {
      const token = this.getAccessToken();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }

    if (options.includeCsrf) {
      const csrf = await this.getCsrfHeader(false);
      if (csrf && csrf.token) {
        headers.set(csrf.headerName || 'X-XSRF-TOKEN', csrf.token);
      }
    }

    let serializedBody: BodyInit | undefined;
    if (options.body !== undefined) {
      if (isFormDataBody(options.body)) {
        // Let the browser set multipart/form-data with boundary automatically.
        headers.delete('Content-Type');
        serializedBody = options.body;
      } else if (
        typeof options.body === 'string' ||
        options.body instanceof Blob ||
        options.body instanceof ArrayBuffer ||
        options.body instanceof URLSearchParams
      ) {
        serializedBody = options.body as BodyInit;
      } else {
        if (!headers.has('Content-Type')) {
          headers.set('Content-Type', 'application/json');
        }
        serializedBody = JSON.stringify(options.body);
      }
    }

    // Wire external AbortSignal + optional timeout into a single AbortController
    const controller = new AbortController();
    let timedOut = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const onExternalAbort = () => controller.abort();
    if (options.signal) {
      if (options.signal.aborted) {
        throw new ApiError({
          message: 'Request was cancelled.',
          status: 0,
          isAborted: true,
          correlationId: requestId,
        });
      }
      options.signal.addEventListener('abort', onExternalAbort, { once: true });
    }
    if (options.timeoutMs && options.timeoutMs > 0) {
      timeoutId = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, options.timeoutMs);
    }

    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method,
        headers,
        body: serializedBody,
        credentials: options.credentials ?? 'same-origin',
        signal: controller.signal,
      });
    } catch (err) {
      if (timedOut) {
        throw new ApiError({
          message: 'The request timed out. Please try again.',
          status: 0,
          isTimeout: true,
          isNetworkError: true,
          correlationId: requestId,
          cause: err,
        });
      }
      if (
        options.signal?.aborted ||
        (err instanceof DOMException && err.name === 'AbortError') ||
        (err instanceof Error && err.name === 'AbortError')
      ) {
        throw new ApiError({
          message: 'Request was cancelled.',
          status: 0,
          isAborted: true,
          correlationId: requestId,
          cause: err,
        });
      }
      throw new ApiError({
        message: 'Unable to reach the ExamThala server. Verify your connection and backend URL.',
        status: 0,
        isNetworkError: true,
        correlationId: requestId,
        cause: err,
      });
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      if (options.signal) options.signal.removeEventListener('abort', onExternalAbort);
    }

    const responseCorrelationId = response.headers.get('X-Request-Id') || requestId;

    // Single-flight 401 refresh with strict single-retry protection
    if (
      response.status === 401 &&
      !options.skipRefresh &&
      !options.skipAuth &&
      !isRetryAfterRefresh
    ) {
      const refreshed = await this.refreshAccessToken();
      if (refreshed) {
        return this.executeOnce<T>(path, options, true);
      }
      this.onUnauthorized();
    }

    if (!response.ok) {
      throw await this.parseErrorResponse(response, responseCorrelationId);
    }

    // Safely handle 204 No Content / 205 Reset Content / empty body responses
    if (
      response.status === 204 ||
      response.status === 205 ||
      options.responseType === 'void'
    ) {
      return undefined as T;
    }

    if (options.responseType === 'blob') {
      return (await response.blob()) as T;
    }

    if (options.responseType === 'text') {
      return (await response.text()) as T;
    }

    const contentLength = response.headers.get('content-length');
    if (contentLength === '0') {
      return undefined as T;
    }

    const rawText = await response.text();
    if (!rawText || !rawText.trim()) {
      return undefined as T;
    }

    try {
      return JSON.parse(rawText) as T;
    } catch (err) {
      throw new ApiError({
        message: 'Received an unexpected non-JSON response from the server.',
        status: response.status,
        code: 'INVALID_JSON_RESPONSE',
        correlationId: responseCorrelationId,
        cause: err,
      });
    }
  }

  private async parseErrorResponse(
    response: Response,
    fallbackCorrelationId: string | null
  ): Promise<ApiError> {
    let rawText = '';
    try {
      rawText = await response.text();
    } catch {
      rawText = '';
    }

    let parsed: unknown = null;
    if (rawText.trim()) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }

    if (isApiErrorResponse(parsed)) {
      const fieldErrors: FieldValidationError[] = Array.isArray(parsed.fieldErrors)
        ? parsed.fieldErrors.filter(
            (fe): fe is FieldValidationError =>
              typeof fe === 'object' &&
              fe !== null &&
              typeof fe.field === 'string' &&
              typeof fe.message === 'string'
          )
        : [];

      return new ApiError({
        message:
          typeof parsed.message === 'string' && parsed.message.trim()
            ? parsed.message
            : defaultMessageForStatus(response.status),
        status: response.status,
        code: typeof parsed.code === 'string' ? parsed.code : undefined,
        correlationId:
          typeof parsed.correlationId === 'string' && parsed.correlationId.trim()
            ? parsed.correlationId
            : fallbackCorrelationId,
        fieldErrors,
        path: typeof parsed.path === 'string' ? parsed.path : null,
      });
    }

    return new ApiError({
      message: defaultMessageForStatus(response.status),
      status: response.status,
      correlationId: fallbackCorrelationId,
    });
  }

  get<T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>): Promise<T> {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  post<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: 'POST', body });
  }

  put<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: 'PUT', body });
  }

  patch<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: 'PATCH', body });
  }

  delete<T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>): Promise<T> {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }
}

export function createApiClient(config?: ApiClientConfig): ApiClient {
  return new ApiClient(config);
}

function readViteApiBaseUrl(): string | undefined {
  try {
    // Guarded for Node.js unit-test execution where import.meta.env is undefined.
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    return meta.env?.VITE_API_BASE_URL;
  } catch {
    return undefined;
  }
}

export const apiClient = createApiClient({
  baseUrl: readViteApiBaseUrl(),
});

export function formatApiErrorMessage(error: unknown, fallback = 'Operation failed.'): string {
  if (error instanceof ApiError) {
    if (error.correlationId) {
      return `${error.message} (Ref: ${error.correlationId})`;
    }
    return error.message;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}
