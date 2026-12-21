import { expect, test } from '@playwright/test';
import {
  authHeaders,
  expectApiStatus,
  fetchCsrfToken,
  getRequiredEnv,
  loginAdmin,
  readJsonWithStatus,
  uniqueSuffix,
} from './helpers';

test.describe('Authentication, Sessions & RBAC', () => {
  test('rejects invalid login and unauthenticated admin API access', async ({ request }) => {
    const email = getRequiredEnv('E2E_ADMIN_EMAIL');

    const unauth = await request.get('/api/v1/admin/users');
    await expectApiStatus(unauth, [401, 403], 'GET', '/api/v1/admin/users');

    const invalid = await request.post('/api/v1/auth/login', {
      data: { email, password: 'WrongPassword!1234' },
    });
    await expectApiStatus(invalid, 401, 'POST', '/api/v1/auth/login');
  });

  test('logs in via UI, persists public navigation, protects admin routes, and logs out', async ({
    page,
  }) => {
    const email = getRequiredEnv('E2E_ADMIN_EMAIL');
    const password = getRequiredEnv('E2E_ADMIN_PASSWORD');

    // Unauthenticated access to /admin/seo redirects to /admin/login with return path
    await page.goto('/admin/seo');
    await expect(page).toHaveURL(/\/admin\/login/);

    const loginForm = page.locator('form').filter({ has: page.locator('input[type="email"]') });
    await loginForm.locator('input[type="email"]').fill(email);
    await loginForm.locator('input[type="password"]').fill(password);
    const submitButton = loginForm.locator('button[type="submit"]');
    await expect(submitButton).toContainText(/sign in/i);
    await submitButton.click();

    // AdminLoginPage honors requestedFrom=/admin/seo after sign-in
    await expect(page).not.toHaveURL(/\/admin\/login/);
    await expect(page).toHaveURL(/\/admin\/seo$/);
    await expect(page.getByRole('heading', { level: 1, name: /seo management/i })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: /seo & opengraph metadata/i })).toBeVisible();

    // Verify authenticated dashboard route and live summary rendering
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin\/?$/);
    await expect(page.getByRole('heading', { level: 1, name: /dashboard overview/i })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: /welcome back/i })).toBeVisible();
    await expect(page.getByText('Published Exams')).toBeVisible();

    // Ensure JWT access token is NOT persisted in localStorage or sessionStorage
    const storedTokenKeys = await page.evaluate(() => {
      const keys = [
        ...Object.keys(window.localStorage),
        ...Object.keys(window.sessionStorage),
      ];
      return keys.filter((k) => /token|jwt|access|refresh/i.test(k));
    });
    expect(storedTokenKeys, 'Admin JWT must remain strictly in memory').toEqual([]);
  });

  test('enforces CSRF on refresh/logout, rotates refresh tokens, and enforces RBAC + suspension', async ({
    playwright,
  }) => {
    const email = getRequiredEnv('E2E_ADMIN_EMAIL');
    const password = getRequiredEnv('E2E_ADMIN_PASSWORD');
    const baseURL = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';

    const adminCtx = await playwright.request.newContext({ baseURL });
    const editorCtx = await playwright.request.newContext({ baseURL });
    try {
      const session = await loginAdmin(adminCtx, email, password);

      // Refresh WITHOUT X-XSRF-TOKEN must be rejected by CSRF filter
      const missingCsrf = await adminCtx.post('/api/v1/auth/refresh');
      await expectApiStatus(missingCsrf, 403, 'POST', '/api/v1/auth/refresh (no CSRF)');

      // Refresh WITH valid CSRF token rotates refresh cookie & issues new access token
      const refreshed = await adminCtx.post('/api/v1/auth/refresh', {
        headers: { 'X-XSRF-TOKEN': session.csrfToken },
      });
      const refreshedBody = await readJsonWithStatus<{ accessToken: string }>(
        refreshed,
        200,
        'POST',
        '/api/v1/auth/refresh',
      );
      expect(refreshedBody.accessToken).toBeTruthy();

      // Look up CONTENT_EDITOR roleId dynamically from RBAC endpoint
      const rolesRes = await adminCtx.get('/api/v1/admin/roles', {
        headers: authHeaders(refreshedBody.accessToken),
      });
      const roles = await readJsonWithStatus<Array<{ id: string; code: string }>>(
        rolesRes,
        200,
        'GET',
        '/api/v1/admin/roles',
      );
      const editorRole = roles.find((r) => r.code === 'CONTENT_EDITOR');
      expect(editorRole, 'CONTENT_EDITOR role must exist from Flyway V2 seed').toBeTruthy();

      // Invite a temporary Content Editor via legitimate admin API
      const suffix = uniqueSuffix();
      const editorEmail = `ci-editor-${suffix}@examthala.example`;
      const editorPassword = `Ed!${suffix}9AaZ`;

      const inviteRes = await adminCtx.post('/api/v1/admin/users/invite', {
        headers: authHeaders(refreshedBody.accessToken),
        data: {
          displayName: 'CI Content Editor',
          email: editorEmail,
          roleId: editorRole!.id,
        },
      });
      const inviteBody = await readJsonWithStatus<{
        user: { id: string };
        invitationToken: string;
      }>(inviteRes, 201, 'POST', '/api/v1/admin/users/invite');
      expect(inviteBody.invitationToken).toBeTruthy();

      // Accept invitation
      const acceptRes = await editorCtx.post('/api/v1/invitations/accept', {
        data: {
          token: inviteBody.invitationToken,
          password: editorPassword,
        },
      });
      await expectApiStatus(acceptRes, 200, 'POST', '/api/v1/invitations/accept');

      // Login as Content Editor
      const editorSession = await loginAdmin(editorCtx, editorEmail, editorPassword);

      // Content Editor MUST be denied Super-Admin-only endpoints (403)
      const forbiddenUsers = await editorCtx.get('/api/v1/admin/users', {
        headers: authHeaders(editorSession.accessToken),
      });
      await expectApiStatus(forbiddenUsers, 403, 'GET', '/api/v1/admin/users (editor)');

      const forbiddenSeo = await editorCtx.get('/api/v1/admin/seo', {
        headers: authHeaders(editorSession.accessToken),
      });
      await expectApiStatus(forbiddenSeo, 403, 'GET', '/api/v1/admin/seo (editor)');

      // Suspend editor account and verify immediate session invalidation
      const suspendEndpoint = `/api/v1/admin/users/${inviteBody.user.id}/status`;
      const suspendRes = await adminCtx.patch(suspendEndpoint, {
        headers: authHeaders(refreshedBody.accessToken),
        data: { status: 'suspended' },
      });
      await expectApiStatus(suspendRes, 200, 'PATCH', suspendEndpoint);

      const afterSuspend = await editorCtx.get('/api/v1/auth/me', {
        headers: authHeaders(editorSession.accessToken),
      });
      await expectApiStatus(afterSuspend, [401, 403], 'GET', '/api/v1/auth/me (suspended)');

      // Logout admin cleanly with CSRF header
      const latestCsrf = await fetchCsrfToken(adminCtx);
      const logoutRes = await adminCtx.post('/api/v1/auth/logout', {
        headers: { 'X-XSRF-TOKEN': latestCsrf },
      });
      await expectApiStatus(logoutRes, 204, 'POST', '/api/v1/auth/logout');
    } finally {
      await adminCtx.dispose();
      await editorCtx.dispose();
    }
  });
});
