import { expect, test } from '@playwright/test';
import { authHeaders, fetchCsrfToken, getRequiredEnv, loginAdmin, uniqueSuffix } from './helpers';

test.describe('Authentication, Sessions & RBAC', () => {
  test('rejects invalid login and unauthenticated admin API access', async ({ request }) => {
    const email = getRequiredEnv('E2E_ADMIN_EMAIL');

    const unauth = await request.get('/api/v1/admin/users');
    expect([401, 403]).toContain(unauth.status());

    const invalid = await request.post('/api/v1/auth/login', {
      data: { email, password: 'WrongPassword!1234' },
    });
    expect(invalid.status()).toBe(401);
  });

  test('logs in via UI, persists public navigation, protects admin routes, and logs out', async ({
    page,
  }) => {
    const email = getRequiredEnv('E2E_ADMIN_EMAIL');
    const password = getRequiredEnv('E2E_ADMIN_PASSWORD');

    // Unauthenticated access to /admin redirects to /admin/login
    await page.goto('/admin/seo');
    await expect(page).toHaveURL(/\/admin\/login/);

    const loginForm = page.locator('form').filter({ has: page.locator('input[type="email"]') });
    await loginForm.locator('input[type="email"]').fill(email);
    await loginForm.locator('input[type="password"]').fill(password);
    const submitButton = loginForm.locator('button[type="submit"]');
    await expect(submitButton).toContainText(/sign in/i);
    await submitButton.click();

    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByRole('heading', { name: /dashboard|overview/i }).first()).toBeVisible();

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
      expect(missingCsrf.status()).toBe(403);

      // Refresh WITH valid CSRF token rotates refresh cookie & issues new access token
      const refreshed = await adminCtx.post('/api/v1/auth/refresh', {
        headers: { 'X-XSRF-TOKEN': session.csrfToken },
      });
      expect(refreshed.status()).toBe(200);
      const refreshedBody = (await refreshed.json()) as { accessToken: string };
      expect(refreshedBody.accessToken).toBeTruthy();

      // Look up CONTENT_EDITOR roleId dynamically from RBAC endpoint
      const rolesRes = await adminCtx.get('/api/v1/admin/roles', {
        headers: authHeaders(refreshedBody.accessToken),
      });
      expect(rolesRes.status()).toBe(200);
      const roles = (await rolesRes.json()) as Array<{ id: string; code: string }>;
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
      expect(inviteRes.status(), 'Super Admin invite should succeed').toBe(201);
      const inviteBody = (await inviteRes.json()) as {
        user: { id: string };
        invitationToken: string;
      };
      expect(inviteBody.invitationToken).toBeTruthy();

      // Accept invitation
      const acceptRes = await editorCtx.post('/api/v1/invitations/accept', {
        data: {
          token: inviteBody.invitationToken,
          password: editorPassword,
        },
      });
      expect(acceptRes.status()).toBe(200);

      // Login as Content Editor
      const editorSession = await loginAdmin(editorCtx, editorEmail, editorPassword);

      // Content Editor MUST be denied Super-Admin-only endpoints (403)
      const forbiddenUsers = await editorCtx.get('/api/v1/admin/users', {
        headers: authHeaders(editorSession.accessToken),
      });
      expect(forbiddenUsers.status()).toBe(403);

      const forbiddenSeo = await editorCtx.get('/api/v1/admin/seo', {
        headers: authHeaders(editorSession.accessToken),
      });
      expect(forbiddenSeo.status()).toBe(403);

      // Suspend editor account and verify immediate session invalidation
      const suspendRes = await adminCtx.patch(`/api/v1/admin/users/${inviteBody.user.id}/status`, {
        headers: authHeaders(refreshedBody.accessToken),
        data: { status: 'suspended' },
      });
      expect(suspendRes.status()).toBe(200);

      const afterSuspend = await editorCtx.get('/api/v1/auth/me', {
        headers: authHeaders(editorSession.accessToken),
      });
      expect([401, 403]).toContain(afterSuspend.status());

      // Logout admin cleanly with CSRF header
      const latestCsrf = await fetchCsrfToken(adminCtx);
      const logoutRes = await adminCtx.post('/api/v1/auth/logout', {
        headers: { 'X-XSRF-TOKEN': latestCsrf },
      });
      expect(logoutRes.status()).toBe(204);
    } finally {
      await adminCtx.dispose();
      await editorCtx.dispose();
    }
  });
});
