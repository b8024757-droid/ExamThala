import { expect, test } from '@playwright/test';
import { authHeaders, getRequiredEnv, loginAdmin, uniqueSuffix } from './helpers';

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

      // 1. Category (create as draft, confirm hidden from public, then publish)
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
      expect(catRes.status()).toBe(201);
      const category = (await catRes.json()) as { id: string };

      const publicCatsDraft = await (await api.get('/api/v1/public/categories')).json();
      expect(publicCatsDraft.some((c: { slug: string }) => c.slug === catSlug)).toBe(false);

      const pubCat = await api.patch(`/api/v1/admin/categories/${category.id}/editorial-status`, {
        headers,
        data: { nextStatus: 'published', comment: 'CI approval' },
      });
      expect(pubCat.status()).toBe(200);

      // 2. Recruiting Body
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
          editorialStatus: 'published',
        },
      });
      expect(bodyRes.status()).toBe(201);
      const body = (await bodyRes.json()) as { id: string };

      // 3. Examination (graduate level — verifies Phase 8A VALID_EXAM_LEVELS fix end-to-end!)
      const examSlug = `ci-exam-${suffix}`;
      const examRes = await api.post('/api/v1/admin/examinations', {
        headers,
        data: {
          slug: examSlug,
          title: `CI Combined Exam ${suffix}`,
          tamilTitle: 'ஒருங்கிணைந்த தேர்வு',
          shortCode: 'CICE',
          categoryId: category.id,
          recruitingBodyId: body.id,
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
      expect(examRes.status()).toBe(201);
      const exam = (await examRes.json()) as { id: string };

      // Draft exam must return 404 publicly
      const hiddenExam = await api.get(`/api/v1/public/examinations/${examSlug}`);
      expect(hiddenExam.status()).toBe(404);

      const pubExam = await api.patch(`/api/v1/admin/examinations/${exam.id}/editorial-status`, {
        headers,
        data: { nextStatus: 'published', comment: 'CI approval' },
      });
      expect(pubExam.status()).toBe(200);

      // 4. Notification linked to published exam
      const notifSlug = `ci-notif-${suffix}`;
      const notifRes = await api.post('/api/v1/admin/notifications', {
        headers,
        data: {
          slug: notifSlug,
          examinationId: exam.id,
          categoryId: category.id,
          recruitingBodyId: body.id,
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
          editorialStatus: 'published',
          closingSoon: false,
        },
      });
      expect(notifRes.status()).toBe(201);

      // 5. Public browser display & persistence after reload
      await page.goto(`/exams/${examSlug}`);
      await expect(page.getByText(`CI Combined Exam ${suffix}`)).toBeVisible();
      await page.reload();
      await expect(page.getByText(`CI Combined Exam ${suffix}`)).toBeVisible();

      await page.goto(`/notifications/${notifSlug}`);
      await expect(page.getByText(`CI Recruitment Notice ${suffix}`)).toBeVisible();
    } finally {
      await api.dispose();
    }
  });
});
