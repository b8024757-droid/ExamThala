import { expect, test } from '@playwright/test';
import {
  assertNonEmptyString,
  authHeaders,
  expectApiStatus,
  getRequiredEnv,
  loginAdmin,
  publishThroughWorkflow,
  readJsonWithStatus,
  uniqueSuffix,
} from './helpers';

test.describe('Content CMS & Public Portal Persistence', () => {
  test('creates, approves, publishes bilingual content and verifies draft isolation + reload persistence', async ({
    playwright,
    page,
  }) => {
    const email = getRequiredEnv('E2E_ADMIN_EMAIL');
    const password = getRequiredEnv('E2E_ADMIN_PASSWORD');
    const baseURL = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
    const suffix = uniqueSuffix();

    const api = await playwright.request.newContext({ baseURL });
    try {
      const session = await loginAdmin(api, email, password);
      const headers = authHeaders(session.accessToken);

      // 1. Category (create as draft, confirm hidden publicly, verify invalid transition rejected, then publish via workflow)
      const catSlug = `ci-cat-${suffix}`;
      const catRes = await api.post('/api/v1/admin/categories', {
        headers,
        data: {
          slug: catSlug,
          name: `CI Civil Services ${suffix}`,
          tamilName: 'குடிமைப் பணிகள்',
          description: 'Automated CI verification category.',
          iconName: 'landmark',
          displayOrder: 50,
          editorialStatus: 'draft',
        },
      });
      const category = await readJsonWithStatus<{ id: string }>(
        catRes,
        201,
        'POST',
        '/api/v1/admin/categories',
      );
      const categoryId = assertNonEmptyString(category.id, 'category.id');

      const publicCatsRes = await api.get('/api/v1/public/categories');
      const publicCatsDraft = await readJsonWithStatus<Array<{ slug: string }>>(
        publicCatsRes,
        200,
        'GET',
        '/api/v1/public/categories',
      );
      expect(publicCatsDraft.some((c) => c.slug === catSlug)).toBe(false);

      // Verify EditorialWorkflowService still blocks direct draft -> published jump
      const directPubEndpoint = `/api/v1/admin/categories/${categoryId}/editorial-status`;
      const directPubRes = await api.patch(directPubEndpoint, {
        headers,
        data: { nextStatus: 'published', comment: 'Should be rejected' },
      });
      await expectApiStatus(directPubRes, 409, 'PATCH', `${directPubEndpoint} (invalid jump)`);

      await publishThroughWorkflow(api, headers, 'categories', categoryId, 'CI category');

      // 2. Recruiting Body (draft -> pending_review -> approved -> published)
      const bodySlug = `ci-body-${suffix}`;
      const bodyRes = await api.post('/api/v1/admin/recruiting-bodies', {
        headers,
        data: {
          slug: bodySlug,
          acronym: 'CITN',
          name: `CI Service Commission ${suffix}`,
          tamilName: 'தேர்வாணையம்',
          jurisdiction: 'state',
          stateName: 'Tamil Nadu',
          officialPortalUrl: 'https://www.tnpsc.gov.in',
          editorialStatus: 'draft',
        },
      });
      const body = await readJsonWithStatus<{ id: string }>(
        bodyRes,
        201,
        'POST',
        '/api/v1/admin/recruiting-bodies',
      );
      const bodyId = assertNonEmptyString(body.id, 'recruitingBody.id');
      await publishThroughWorkflow(api, headers, 'recruiting-bodies', bodyId, 'CI recruiting body');

      // 3. Examination (graduate level — draft isolated publicly until workflow publication)
      const examSlug = `ci-exam-${suffix}`;
      const examRes = await api.post('/api/v1/admin/examinations', {
        headers,
        data: {
          slug: examSlug,
          title: `CI Combined Exam ${suffix}`,
          tamilTitle: 'ஒருங்கிணைந்த தேர்வு',
          shortCode: 'CICE',
          categoryId,
          recruitingBodyId: bodyId,
          level: 'graduate',
          summary: 'Automated verification exam record.',
          eligibilitySummary: 'Any recognized graduate degree.',
          ageLimitSummary: '21-32 years',
          selectionStages: ['Prelims', 'Mains'],
          recruitmentStatus: 'upcoming',
          editorialStatus: 'draft',
          officialWebsiteUrl: 'https://www.tnpsc.gov.in',
          featured: true,
        },
      });
      const exam = await readJsonWithStatus<{ id: string }>(
        examRes,
        201,
        'POST',
        '/api/v1/admin/examinations',
      );
      const examId = assertNonEmptyString(exam.id, 'examination.id');

      // Draft exam must return 404 publicly
      const hiddenExamEndpoint = `/api/v1/public/examinations/${examSlug}`;
      const hiddenExam = await api.get(hiddenExamEndpoint);
      await expectApiStatus(hiddenExam, 404, 'GET', hiddenExamEndpoint);

      await publishThroughWorkflow(api, headers, 'examinations', examId, 'CI examination');

      // 4. Notification linked to published exam (draft -> workflow -> published)
      const notifSlug = `ci-notif-${suffix}`;
      const notifRes = await api.post('/api/v1/admin/notifications', {
        headers,
        data: {
          slug: notifSlug,
          examinationId: examId,
          categoryId,
          recruitingBodyId: bodyId,
          title: `CI Recruitment Notice ${suffix}`,
          tamilTitle: 'ஆட்சேர்ப்பு அறிவிப்பு',
          summary: 'Automated verification notification.',
          cycleYear: '2026',
          publishedDate: '2026-06-01',
          applicationStartDate: '2026-06-01',
          applicationEndDate: '2026-06-30',
          examDate: '2026-09-15',
          vacancySummary: '100 vacancies',
          applicationFeeSummary: 'Rs. 100',
          importantLinks: [],
          recruitmentStatus: 'active',
          editorialStatus: 'draft',
          closingSoon: false,
        },
      });
      const notification = await readJsonWithStatus<{ id: string }>(
        notifRes,
        201,
        'POST',
        '/api/v1/admin/notifications',
      );
      const notifId = assertNonEmptyString(notification.id, 'notification.id');
      await publishThroughWorkflow(api, headers, 'notifications', notifId, 'CI notification');

      // 5. Public browser display & persistence after reload
      await page.goto(`/exams/${examSlug}`);
      await expect(page.getByText(`CI Combined Exam ${suffix}`)).toBeVisible();
      await page.reload();
      await expect(page.getByText(`CI Combined Exam ${suffix}`)).toBeVisible();

      await page.goto(`/notifications/${notifSlug}`);
      await expect(
        page.getByRole('heading', {
          name: `CI Recruitment Notice ${suffix}`,
          level: 1,
          exact: true,
        })
      ).toBeVisible();
    } finally {
      await api.dispose();
    }
  });
});
