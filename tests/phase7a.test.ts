import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ApiClient, ApiError } from '../src/services/apiClient.ts';
import { AuthSessionManager } from '../src/services/authSession.ts';
import {
  PERMISSIONS,
  ROLE_CODES,
  canAccessAdminRoute,
  canManageRolePermissions,
  getFirstAccessibleAdminRoute,
  hasPermission,
  hasRole,
  validateStrongPassword,
} from '../src/utils/rbac.ts';
import type {
  AuthTokenResponse,
  CurrentUserResponse,
  PagedResponse,
} from '../src/types/api.ts';

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  });
}

function emptyResponse(status = 204, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

function makeUser(overrides: Partial<CurrentUserResponse> = {}): CurrentUserResponse {
  return {
    id: 'usr-1',
    displayName: 'Test Staff',
    avatarInitial: 'T',
    email: 'staff@examthala.test',
    status: 'active',
    roleId: 'role-1',
    roleCode: ROLE_CODES.CONTENT_EDITOR,
    roleName: 'Content Editor',
    roles: [ROLE_CODES.CONTENT_EDITOR],
    permissions: [
      PERMISSIONS.EXAMS_WRITE,
      PERMISSIONS.NOTIFICATIONS_DRAFT,
      PERMISSIONS.STUDY_RESOURCES_WRITE,
      PERMISSIONS.CURRENT_AFFAIRS_WRITE,
    ],
    lastActiveAt: '2026-12-20T00:00:00Z',
    ...overrides,
  };
}

describe('ApiClient — response & error handling', () => {
  it('parses JSON PagedResponse and sends X-Request-Id correlation header', async () => {
    let capturedUrl = '';
    let capturedRequestId: string | null = null;
    const payload: PagedResponse<{ id: string }> = {
      content: [{ id: 'a' }, { id: 'b' }],
      page: 0,
      size: 20,
      totalElements: 2,
      totalPages: 1,
    };

    const client = new ApiClient({
      baseUrl: '/api/v1/',
      fetchImpl: async (input, init) => {
        capturedUrl = String(input);
        capturedRequestId = new Headers(init?.headers).get('X-Request-Id');
        return jsonResponse(payload, 200);
      },
    });

    const result = await client.get<PagedResponse<{ id: string }>>('/public/examinations', {
      query: { page: 0, size: 20, empty: '' },
    });

    assert.equal(capturedUrl, '/api/v1/public/examinations?page=0&size=20');
    assert.ok(capturedRequestId && capturedRequestId.length > 0);
    assert.equal(result.content.length, 2);
    assert.equal(result.totalElements, 2);
    assert.equal(result.totalPages, 1);
  });

  it('handles empty HTTP 204 responses safely without JSON parse error', async () => {
    const client = new ApiClient({
      baseUrl: '/api/v1',
      fetchImpl: async () => emptyResponse(204),
    });
    const res = await client.delete<void>('/admin/categories/123');
    assert.equal(res, undefined);
  });

  it('does not set Content-Type manually for multipart FormData requests', async () => {
    let contentType: string | null = 'should-be-cleared';
    const client = new ApiClient({
      baseUrl: '/api/v1',
      fetchImpl: async (_input, init) => {
        contentType = new Headers(init?.headers).get('Content-Type');
        return jsonResponse({ ok: true }, 201);
      },
    });
    const formData = new FormData();
    formData.append('file', new Blob(['pdf-bytes'], { type: 'application/pdf' }), 'sample.pdf');
    await client.post('/admin/pdf-imports', formData);
    assert.equal(contentType, null);
  });

  it('surfaces validation fieldErrors and correlationId from ApiErrorResponse', async () => {
    const client = new ApiClient({
      baseUrl: '/api/v1',
      fetchImpl: async () =>
        jsonResponse(
          {
            timestamp: '2026-12-20T00:00:00Z',
            status: 400,
            error: 'Bad Request',
            code: 'VALIDATION_FAILED',
            message: 'One or more fields failed validation.',
            path: '/api/v1/auth/login',
            correlationId: 'corr-abc-123',
            fieldErrors: [{ field: 'email', message: 'Enter a valid email address.' }],
          },
          400,
          { 'X-Request-Id': 'corr-abc-123' }
        ),
    });

    await assert.rejects(
      () => client.post('/auth/login', { email: 'bad', password: 'x' }, { skipAuth: true }),
      (err: unknown) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 400);
        assert.equal(err.isValidationError, true);
        assert.equal(err.correlationId, 'corr-abc-123');
        assert.equal(err.fieldErrors.length, 1);
        assert.equal(err.fieldErrors[0].field, 'email');
        return true;
      }
    );
  });

  it('maps 401, 403, 404, 409, and 429 status helpers accurately', async () => {
    const cases = [
      { status: 401, check: (e: ApiError) => e.isUnauthorized },
      { status: 403, check: (e: ApiError) => e.isForbidden },
      { status: 404, check: (e: ApiError) => e.isNotFound },
      { status: 409, check: (e: ApiError) => e.isConflict },
      { status: 429, check: (e: ApiError) => e.isRateLimited },
    ];

    for (const tc of cases) {
      const client = new ApiClient({
        baseUrl: '/api/v1',
        fetchImpl: async () =>
          jsonResponse({ status: tc.status, message: `HTTP ${tc.status}` }, tc.status),
      });

      await assert.rejects(
        () => client.get('/test', { skipAuth: true, skipRefresh: true }),
        (err: unknown) => {
          assert.ok(err instanceof ApiError);
          assert.equal(err.status, tc.status);
          assert.equal(tc.check(err), true);
          return true;
        }
      );
    }
  });

  it('supports request cancellation via AbortSignal and marks network errors honestly', async () => {
    const controller = new AbortController();
    controller.abort();

    const abortClient = new ApiClient({
      baseUrl: '/api/v1',
      fetchImpl: async () => jsonResponse({ ok: true }),
    });

    await assert.rejects(
      () => abortClient.get('/public/bootstrap', { signal: controller.signal }),
      (err: unknown) => err instanceof ApiError && err.isAborted
    );

    const offlineClient = new ApiClient({
      baseUrl: '/api/v1',
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch');
      },
    });

    await assert.rejects(
      () => offlineClient.get('/public/bootstrap'),
      (err: unknown) => err instanceof ApiError && err.isNetworkError && err.status === 0
    );
  });
});

describe('AuthSessionManager — login, session restore, single-flight refresh & logout', () => {
  it('does not authenticate on failed login (401)', async () => {
    const client = new ApiClient({
      baseUrl: '/api/v1',
      fetchImpl: async (input) => {
        if (String(input).endsWith('/auth/login')) {
          return jsonResponse(
            {
              status: 401,
              code: 'INVALID_CREDENTIALS',
              message: 'Invalid email or password.',
              correlationId: 'login-err-1',
            },
            401
          );
        }
        return emptyResponse(404);
      },
    });

    const auth = new AuthSessionManager(client, {
      enableCrossTab: false,
      disableCrossTabLocks: true,
    });

    await assert.rejects(
      () => auth.login({ email: 'user@example.com', password: 'wrong' }),
      (err: unknown) =>
        err instanceof ApiError && err.isUnauthorized && err.correlationId === 'login-err-1'
    );
    assert.equal(auth.getSnapshot().status, 'unauthenticated');
    assert.equal(auth.getAccessToken(), null);
    auth.destroy();
  });

  it('restores session via GET /auth/csrf JSON token and POST /auth/refresh with credentials include', async () => {
    const calls: Array<{ url: string; method: string; credentials?: RequestCredentials; csrf?: string | null }> = [];
    const user = makeUser({ roleCode: ROLE_CODES.SUPER_ADMIN, roles: [ROLE_CODES.SUPER_ADMIN] });

    const client = new ApiClient({
      baseUrl: '/api/v1',
      fetchImpl: async (input, init) => {
        const url = String(input);
        const headers = new Headers(init?.headers);
        calls.push({
          url,
          method: init?.method || 'GET',
          credentials: init?.credentials,
          csrf: headers.get('X-XSRF-TOKEN'),
        });

        if (url.endsWith('/auth/csrf')) {
          return jsonResponse({
            token: 'csrf-token-xyz',
            headerName: 'X-XSRF-TOKEN',
            cookieName: 'XSRF-TOKEN',
          });
        }
        if (url.endsWith('/auth/refresh')) {
          assert.equal(headers.get('X-XSRF-TOKEN'), 'csrf-token-xyz');
          const tokenResp: AuthTokenResponse = {
            accessToken: 'jwt-restored-1',
            tokenType: 'Bearer',
            expiresInSeconds: 900,
            expiresAt: '2026-12-20T01:00:00Z',
            user,
          };
          return jsonResponse(tokenResp);
        }
        return emptyResponse(404);
      },
    });

    const auth = new AuthSessionManager(client, {
      enableCrossTab: false,
      disableCrossTabLocks: true,
    });

    await auth.restoreSession();

    assert.equal(auth.getSnapshot().status, 'authenticated');
    assert.equal(auth.getAccessToken(), 'jwt-restored-1');
    assert.equal(auth.getSnapshot().user?.id, user.id);
    assert.equal(calls[0].url, '/api/v1/auth/csrf');
    assert.equal(calls[0].credentials, 'include');
    assert.equal(calls[1].url, '/api/v1/auth/refresh');
    assert.equal(calls[1].credentials, 'include');
    assert.equal(calls[1].csrf, 'csrf-token-xyz');
    auth.destroy();
  });

  it('collapses concurrent 401 responses into a single-flight refresh and retries once', async () => {
    let refreshCount = 0;
    let protectedAttemptCount = 0;
    const user = makeUser();

    const client = new ApiClient({
      baseUrl: '/api/v1',
      fetchImpl: async (input, init) => {
        const url = String(input);
        const headers = new Headers(init?.headers);

        if (url.endsWith('/auth/csrf')) {
          return jsonResponse({
            token: 'csrf-1',
            headerName: 'X-XSRF-TOKEN',
            cookieName: 'XSRF-TOKEN',
          });
        }
        if (url.endsWith('/auth/refresh')) {
          refreshCount += 1;
          await new Promise((r) => setTimeout(r, 20));
          return jsonResponse({
            accessToken: 'jwt-rotated-2',
            tokenType: 'Bearer',
            expiresInSeconds: 900,
            expiresAt: '2026-12-20T02:00:00Z',
            user,
          });
        }
        if (url.includes('/admin/data')) {
          protectedAttemptCount += 1;
          if (headers.get('Authorization') === 'Bearer jwt-rotated-2') {
            return jsonResponse({ ok: true, url });
          }
          return jsonResponse({ status: 401, message: 'Expired token' }, 401);
        }
        return emptyResponse(404);
      },
    });

    const auth = new AuthSessionManager(client, {
      enableCrossTab: false,
      disableCrossTabLocks: true,
    });

    const [a, b, c] = await Promise.all([
      client.get<{ ok: boolean }>('/admin/data/1'),
      client.get<{ ok: boolean }>('/admin/data/2'),
      client.get<{ ok: boolean }>('/admin/data/3'),
    ]);

    assert.equal(a.ok, true);
    assert.equal(b.ok, true);
    assert.equal(c.ok, true);
    assert.equal(refreshCount, 1, 'Expected exactly one single-flight refresh call');
    assert.equal(protectedAttemptCount, 6, 'Expected 3 initial 401s + 3 retried requests');
    auth.destroy();
  });

  it('prevents infinite refresh loops when /auth/refresh fails with 401', async () => {
    let refreshCount = 0;

    const client = new ApiClient({
      baseUrl: '/api/v1',
      fetchImpl: async (input) => {
        const url = String(input);
        if (url.endsWith('/auth/csrf')) {
          return jsonResponse({
            token: 'csrf-1',
            headerName: 'X-XSRF-TOKEN',
            cookieName: 'XSRF-TOKEN',
          });
        }
        if (url.endsWith('/auth/refresh')) {
          refreshCount += 1;
          return jsonResponse({ status: 401, message: 'Refresh cookie revoked' }, 401);
        }
        return jsonResponse({ status: 401, message: 'Unauthorized' }, 401);
      },
    });

    const auth = new AuthSessionManager(client, {
      enableCrossTab: false,
      disableCrossTabLocks: true,
    });

    await assert.rejects(
      () => client.get('/admin/users'),
      (err: unknown) => err instanceof ApiError && err.status === 401
    );
    assert.equal(refreshCount, 1);
    assert.equal(auth.getSnapshot().status, 'unauthenticated');
    auth.destroy();
  });

  it('sends CSRF token on logout and clears in-memory session', async () => {
    let logoutCsrf: string | null = null;
    const user = makeUser();

    const client = new ApiClient({
      baseUrl: '/api/v1',
      fetchImpl: async (input, init) => {
        const url = String(input);
        const headers = new Headers(init?.headers);
        if (url.endsWith('/auth/csrf')) {
          return jsonResponse({
            token: 'csrf-logout-token',
            headerName: 'X-XSRF-TOKEN',
            cookieName: 'XSRF-TOKEN',
          });
        }
        if (url.endsWith('/auth/login')) {
          return jsonResponse({
            accessToken: 'jwt-active',
            tokenType: 'Bearer',
            expiresInSeconds: 900,
            expiresAt: '2026-12-20T02:00:00Z',
            user,
          });
        }
        if (url.endsWith('/auth/logout')) {
          logoutCsrf = headers.get('X-XSRF-TOKEN');
          return emptyResponse(204);
        }
        return emptyResponse(404);
      },
    });

    const auth = new AuthSessionManager(client, {
      enableCrossTab: false,
      disableCrossTabLocks: true,
    });

    await auth.login({ email: user.email, password: 'ValidPassword!1' });
    assert.equal(auth.getAccessToken(), 'jwt-active');

    await auth.logout();
    assert.equal(logoutCsrf, 'csrf-logout-token');
    assert.equal(auth.getAccessToken(), null);
    assert.equal(auth.getSnapshot().status, 'unauthenticated');
    auth.destroy();
  });
});

describe('RBAC — permission-based navigation & password rules', () => {
  it('enforces exact role permissions for SUPER_ADMIN, CONTENT_EDITOR, and MOCK_TEST_REVIEWER', () => {
    const superAdmin = makeUser({
      roleCode: ROLE_CODES.SUPER_ADMIN,
      roles: [ROLE_CODES.SUPER_ADMIN],
      permissions: Object.values(PERMISSIONS),
    });

    const contentEditor = makeUser({
      roleCode: ROLE_CODES.CONTENT_EDITOR,
      roles: [ROLE_CODES.CONTENT_EDITOR],
      permissions: [
        PERMISSIONS.EXAMS_WRITE,
        PERMISSIONS.NOTIFICATIONS_DRAFT,
        PERMISSIONS.STUDY_RESOURCES_WRITE,
        PERMISSIONS.CURRENT_AFFAIRS_WRITE,
      ],
    });

    const reviewer = makeUser({
      roleCode: ROLE_CODES.MOCK_TEST_REVIEWER,
      roles: [ROLE_CODES.MOCK_TEST_REVIEWER],
      permissions: [
        PERMISSIONS.QUESTION_BANK_VERIFY,
        PERMISSIONS.MOCK_TESTS_REVIEW,
        PERMISSIONS.ISSUE_REPORTS_RESOLVE,
      ],
    });

    // Super Admin
    assert.equal(hasRole(superAdmin, ROLE_CODES.SUPER_ADMIN), true);
    assert.equal(canManageRolePermissions(superAdmin), true);
    assert.equal(canAccessAdminRoute(superAdmin, '/admin/users'), true);
    assert.equal(canAccessAdminRoute(superAdmin, '/admin/audit-logs'), true);

    // Content Editor
    assert.equal(hasPermission(contentEditor, PERMISSIONS.EXAMS_WRITE), true);
    assert.equal(canAccessAdminRoute(contentEditor, '/admin/exams'), true);
    assert.equal(canAccessAdminRoute(contentEditor, '/admin/users'), false);
    assert.equal(canAccessAdminRoute(contentEditor, '/admin/mock-tests'), false);
    assert.equal(canAccessAdminRoute(contentEditor, '/admin/seo'), false);
    assert.equal(canManageRolePermissions(contentEditor), false);

    // Mock Test Reviewer
    assert.equal(canAccessAdminRoute(reviewer, '/admin/mock-tests'), true);
    assert.equal(canAccessAdminRoute(reviewer, '/admin/question-bank'), true);
    assert.equal(canAccessAdminRoute(reviewer, '/admin/exams'), false);
    assert.equal(canAccessAdminRoute(reviewer, '/admin/users'), false);
    assert.equal(canManageRolePermissions(reviewer), false);
    assert.equal(getFirstAccessibleAdminRoute(reviewer), '/admin');
  });

  it('validates backend StrongPassword rules accurately', () => {
    assert.ok(validateStrongPassword('short'));
    assert.ok(validateStrongPassword('alllowercase123!'));
    assert.ok(validateStrongPassword('ALLUPPERCASE123!'));
    assert.ok(validateStrongPassword('NoNumbersHere!!'));
    assert.ok(validateStrongPassword('NoSpecialChars123'));
    assert.equal(validateStrongPassword('ExamThala#2026!'), null);
  });
});
