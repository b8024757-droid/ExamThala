import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ApiClient, ApiError } from '../src/services/apiClient.ts';
import { ScopedContentCache } from '../src/services/contentCache.ts';
import { createPublicContentApi } from '../src/services/publicContentApi.ts';
import { createAdminContentApi } from '../src/services/adminContentApi.ts';
import {
  filterPublishedOnly,
  getAllowedEditorialTransitions,
  mapCutoff,
  mapExamination,
  mapNotification,
  mapPagedResponse,
  mapRoadmap,
  mapStudyResource,
  mapSyllabus,
} from '../src/services/contentMappers.ts';
import type { PagedResponse } from '../src/types/api.ts';
import type {
  CategoryResponse,
  CutoffRecordResponse,
  ExaminationResponse,
  NotificationResponse,
  StudyResourceResponse,
} from '../src/types/contentApi.ts';

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

function makeExamDto(overrides: Partial<ExaminationResponse> = {}): ExaminationResponse {
  return {
    id: 'exam-1',
    slug: 'tnpsc-group-2',
    title: 'TNPSC Group 2',
    tamilTitle: 'டிஎன்பிஎஸ்சி குரூப் 2',
    shortCode: 'TNPSC-G2',
    categoryId: 'cat-1',
    recruitingBodyId: 'rb-1',
    level: 'graduate',
    summary: 'Combined Civil Services Exam II',
    eligibilitySummary: 'Any degree',
    ageLimitSummary: '18-32 years',
    selectionStages: ['Prelims', 'Mains'],
    recruitmentStatus: 'open',
    editorialStatus: 'published',
    applicationDeadline: '2026-08-15',
    tentativeExamDate: '2026-10-10',
    officialWebsiteUrl: 'https://www.tnpsc.gov.in',
    featured: true,
    updatedAt: '2026-12-20T00:00:00Z',
    ...overrides,
  };
}

function makeCategoryDto(overrides: Partial<CategoryResponse> = {}): CategoryResponse {
  return {
    id: 'cat-1',
    slug: 'state-psc',
    name: 'State PSC',
    tamilName: 'மாநில பொதுப் பணியாளர் தேர்வாணையம்',
    description: 'State civil service exams',
    iconName: 'Landmark',
    displayOrder: 1,
    editorialStatus: 'published',
    updatedAt: '2026-12-20T00:00:00Z',
    ...overrides,
  };
}

function makePaged<T>(content: T[], page = 0, size = 20): PagedResponse<T> {
  return {
    content,
    page,
    size,
    totalElements: content.length,
    totalPages: content.length > 0 ? 1 : 0,
  };
}

describe('Content DTO mappers & editorial transitions', () => {
  it('normalizes BigDecimal cutoff marks from both numeric and string values', () => {
    const asString: CutoffRecordResponse = {
      id: 'cut-1',
      examinationId: 'exam-1',
      cycleYear: '2025',
      stage: 'Prelims',
      categoryLabel: 'General / UR',
      cutoffMarks: '142.75',
      maxMarks: '200.00',
      isIllustrative: true,
      notes: 'Illustrative benchmark',
      editorialStatus: 'published',
      updatedAt: '2026-12-20T00:00:00Z',
    };
    const mappedStr = mapCutoff(asString);
    assert.equal(mappedStr.cutoffMarks, 142.75);
    assert.equal(mappedStr.maxMarks, 200);
    assert.equal(mappedStr.isIllustrative, true);

    const mappedNum = mapCutoff({ ...asString, cutoffMarks: 138.5, maxMarks: 200 });
    assert.equal(mappedNum.cutoffMarks, 138.5);
  });

  it('guards omitted/null arrays and preserves Tamil bilingual strings', () => {
    const exam = mapExamination(
      makeExamDto({
        selectionStages: null as unknown as string[],
        tamilTitle: '  ',
      })
    );
    assert.deepEqual(exam.selectionStages, []);
    assert.equal(exam.tamilTitle, null);

    const notif = mapNotification({
      id: 'n-1',
      slug: 'notif-1',
      examinationId: 'exam-1',
      categoryId: 'cat-1',
      recruitingBodyId: 'rb-1',
      title: 'Notification 2026',
      tamilTitle: 'அறிவிப்பு 2026',
      summary: 'Summary',
      cycleYear: '2026',
      publishedDate: '2026-06-01',
      applicationStartDate: null,
      applicationEndDate: null,
      examDate: null,
      vacancySummary: '500 posts',
      applicationFeeSummary: 'Rs. 100',
      importantLinks: null as unknown as NotificationResponse['importantLinks'],
      recruitmentStatus: 'open',
      editorialStatus: 'published',
      closingSoon: true,
      updatedAt: '2026-12-20T00:00:00Z',
    });
    assert.deepEqual(notif.importantLinks, []);
    assert.equal(notif.tamilTitle, 'அறிவிப்பு 2026');
    assert.equal(notif.closingSoon, true);

    const syl = mapSyllabus({
      id: 's-1',
      slug: 'syl-1',
      examinationId: 'exam-1',
      title: 'Prelims Syllabus',
      stage: 'prelims',
      language: 'bilingual',
      overview: 'Overview',
      units: [{ unitNumber: 'Unit I', title: 'Polity', topics: ['Constitution'], weightageHint: 'High' }],
      editorialStatus: 'published',
      updatedAt: '2026-12-20T00:00:00Z',
    });
    assert.equal(syl.units[0].id, 's-1-unit-1');

    const rm = mapRoadmap({
      id: 'rm-1',
      slug: 'rm-1',
      examinationId: 'exam-1',
      title: '24-Week Plan',
      totalDurationWeeks: 24,
      targetAudience: 'Working Aspirants',
      summary: 'Plan',
      phases: [{ phaseNumber: 1, title: 'Foundation', durationLabel: '8 Weeks', objectives: ['Read NCERT'], recommendedResources: ['Notes'] }],
      editorialStatus: 'published',
      updatedAt: '2026-12-20T00:00:00Z',
    });
    assert.equal(rm.phases[0].id, 'rm-1-phase-1');

    const sr = mapStudyResource({
      id: 'sr-1',
      slug: 'sr-1',
      examinationId: 'exam-1',
      categoryId: 'cat-1',
      title: 'Polity Notes',
      tamilTitle: null,
      resourceType: 'textbook_notes',
      subject: 'Polity',
      language: 'bilingual',
      summary: 'Digest',
      highlights: undefined as unknown as string[],
      pageCount: null,
      publishedDate: '2026-06-01',
      editorialStatus: 'published',
      updatedAt: '2026-12-20T00:00:00Z',
    } as StudyResourceResponse);
    assert.deepEqual(sr.highlights, []);
    assert.equal(sr.pageCount, null);
  });

  it('enforces editor vs approver transition rules matching EditorialWorkflowService', () => {
    assert.deepEqual(
      getAllowedEditorialTransitions('draft', { canEdit: true, canApproveOrPublish: false }),
      ['pending_review', 'archived']
    );
    assert.deepEqual(
      getAllowedEditorialTransitions('pending_review', { canEdit: true, canApproveOrPublish: false }),
      ['archived']
    );
    assert.deepEqual(
      getAllowedEditorialTransitions('pending_review', { canEdit: false, canApproveOrPublish: true }),
      ['approved', 'changes_requested', 'rejected', 'archived']
    );
    assert.deepEqual(
      getAllowedEditorialTransitions('approved', { canEdit: true, canApproveOrPublish: false }),
      ['archived']
    );
    assert.deepEqual(
      getAllowedEditorialTransitions('approved', { canEdit: false, canApproveOrPublish: true }),
      ['published', 'changes_requested', 'archived']
    );
    assert.deepEqual(
      getAllowedEditorialTransitions('published', { canEdit: true, canApproveOrPublish: false }),
      []
    );
    assert.deepEqual(
      getAllowedEditorialTransitions('published', { canEdit: false, canApproveOrPublish: true }),
      ['archived', 'draft']
    );
  });

  it('maps paged responses safely when backend returns empty/null content', () => {
    const mapped = mapPagedResponse(
      { content: null as unknown as ExaminationResponse[], page: 0, size: 20, totalElements: 0, totalPages: 0 },
      mapExamination
    );
    assert.deepEqual(mapped.content, []);
    assert.equal(mapped.totalElements, 0);
  });
});

describe('PublicContentApi — unauthenticated published-only contract', () => {
  it('omits Authorization header and filters non-published records as defense-in-depth', async () => {
    let seenAuth: string | null = 'unexpected';
    const client = new ApiClient({
      baseUrl: '/api/v1',
      getAccessToken: () => 'secret-admin-jwt',
      fetchImpl: async (_input, init) => {
        seenAuth = new Headers(init?.headers).get('Authorization');
        return jsonResponse([
          makeCategoryDto({ id: 'cat-pub', editorialStatus: 'published' }),
          makeCategoryDto({ id: 'cat-draft', editorialStatus: 'draft' }),
          makeCategoryDto({ id: 'cat-rej', editorialStatus: 'rejected' }),
        ]);
      },
    });
    const publicApi = createPublicContentApi(client, new ScopedContentCache(60_000));
    const categories = await publicApi.getCategories();

    assert.equal(seenAuth, null);
    assert.equal(categories.length, 1);
    assert.equal(categories[0].id, 'cat-pub');
  });

  it('surfaces HTTP 404 ApiError with correlationId on missing slug', async () => {
    const client = new ApiClient({
      baseUrl: '/api/v1',
      fetchImpl: async () =>
        jsonResponse(
          {
            timestamp: '2026-12-20T00:00:00Z',
            status: 404,
            error: 'Not Found',
            message: 'Examination not found',
            path: '/api/v1/public/examinations/missing-exam',
            correlationId: 'corr-404-xyz',
            fieldErrors: [],
          },
          404
        ),
    });
    const publicApi = createPublicContentApi(client, new ScopedContentCache(60_000));

    await assert.rejects(
      () => publicApi.getExaminationBySlug('missing-exam'),
      (err: unknown) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 404);
        assert.equal(err.correlationId, 'corr-404-xyz');
        return true;
      }
    );
  });

  it('handles PagedResponse filters and empty search results', async () => {
    const calls: string[] = [];
    const client = new ApiClient({
      baseUrl: '/api/v1',
      fetchImpl: async (input) => {
        const url = String(input);
        calls.push(url);
        if (url.includes('/public/examinations')) {
          return jsonResponse(makePaged([makeExamDto({ editorialStatus: 'published' })]));
        }
        return jsonResponse({
          query: 'zzzz',
          examinations: [],
          notifications: [],
          studyResources: [],
          currentAffairs: [],
          syllabi: [],
        });
      },
    });
    const publicApi = createPublicContentApi(client, new ScopedContentCache(60_000));

    const exams = await publicApi.getExaminations({ q: 'tnpsc', featured: true, page: 0, size: 12 });
    assert.equal(exams.content.length, 1);
    assert.ok(calls[0].includes('q=tnpsc'));
    assert.ok(calls[0].includes('featured=true'));

    const emptySearch = await publicApi.search({ q: 'zzzz' });
    assert.deepEqual(emptySearch.examinations, []);
    assert.deepEqual(emptySearch.syllabi, []);
  });

  it('filterPublishedOnly excludes drafts, approved, changes_requested, rejected, and archived', () => {
    const list = filterPublishedOnly([
      { id: '1', editorialStatus: 'draft' },
      { id: '2', editorialStatus: 'pending_review' },
      { id: '3', editorialStatus: 'changes_requested' },
      { id: '4', editorialStatus: 'approved' },
      { id: '5', editorialStatus: 'rejected' },
      { id: '6', editorialStatus: 'archived' },
      { id: '7', editorialStatus: 'published' },
    ]);
    assert.deepEqual(
      list.map((item) => item.id),
      ['7']
    );
  });
});

describe('AdminContentApi — CRUD, no-retry mutations, and isolated cache invalidation', () => {
  it('supports create, update, duplicate, archive (DTO response), and permanent delete (204)', async () => {
    const methods: string[] = [];
    const client = new ApiClient({
      baseUrl: '/api/v1',
      getAccessToken: () => 'admin-jwt',
      fetchImpl: async (input, init) => {
        const method = init?.method ?? 'GET';
        const url = String(input);
        methods.push(`${method} ${url}`);
        if (method === 'POST' && url.endsWith('/admin/examinations')) {
          return jsonResponse(makeExamDto({ id: 'exam-new', editorialStatus: 'draft' }), 201);
        }
        if (method === 'PUT' && url.endsWith('/admin/examinations/exam-new')) {
          return jsonResponse(makeExamDto({ id: 'exam-new', title: 'Updated Exam', editorialStatus: 'draft' }));
        }
        if (method === 'POST' && url.endsWith('/admin/examinations/exam-new/duplicate')) {
          return jsonResponse(makeExamDto({ id: 'exam-copy', slug: 'tnpsc-group-2-copy', editorialStatus: 'draft' }), 201);
        }
        if (method === 'DELETE' && url.endsWith('/admin/examinations/exam-new')) {
          return jsonResponse(makeExamDto({ id: 'exam-new', editorialStatus: 'archived' }));
        }
        if (method === 'DELETE' && url.endsWith('/admin/categories/cat-1')) {
          return emptyResponse(204);
        }
        return jsonResponse({});
      },
    });
    const adminApi = createAdminContentApi(
      client,
      new ScopedContentCache(30_000),
      new ScopedContentCache(60_000)
    );

    const payload = {
      slug: 'tnpsc-group-2',
      title: 'TNPSC Group 2',
      shortCode: 'TNPSC-G2',
      categoryId: 'cat-1',
      recruitingBodyId: 'rb-1',
      level: 'graduate' as const,
      summary: 'Summary',
      eligibilitySummary: 'Degree',
      ageLimitSummary: '18-32',
      selectionStages: ['Prelims'],
      recruitmentStatus: 'open' as const,
      officialWebsiteUrl: 'https://www.tnpsc.gov.in',
      featured: false,
      editorialStatus: 'draft' as const,
    };

    const created = await adminApi.createExamination(payload);
    assert.equal(created.editorialStatus, 'draft');
    const updated = await adminApi.updateExamination('exam-new', { ...payload, title: 'Updated Exam' });
    assert.equal(updated.title, 'Updated Exam');
    const copy = await adminApi.duplicateExamination('exam-new');
    assert.equal(copy.id, 'exam-copy');
    const archived = await adminApi.archiveExamination('exam-new');
    assert.equal(archived.editorialStatus, 'archived');
    await adminApi.deleteCategory('cat-1');

    assert.equal(methods.length, 5);
  });

  it('never retries non-idempotent POST/DELETE mutations and preserves 400/409 errors', async () => {
    let attempts = 0;
    const client = new ApiClient({
      baseUrl: '/api/v1',
      getAccessToken: () => 'admin-jwt',
      fetchImpl: async () => {
        attempts += 1;
        return jsonResponse(
          {
            timestamp: '2026-12-20T00:00:00Z',
            status: 409,
            error: 'Conflict',
            message: 'Parent examination must be published first',
            path: '/api/v1/admin/notifications/n-1/editorial-status',
            correlationId: 'corr-409',
            fieldErrors: [{ field: 'nextStatus', message: 'Requires published parent examination' }],
          },
          409
        );
      },
    });
    const adminApi = createAdminContentApi(
      client,
      new ScopedContentCache(30_000),
      new ScopedContentCache(60_000)
    );

    await assert.rejects(
      () => adminApi.transitionNotificationStatus('n-1', { nextStatus: 'published' }),
      (err: unknown) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 409);
        assert.equal(err.correlationId, 'corr-409');
        assert.deepEqual(err.fieldErrors, [
          { field: 'nextStatus', message: 'Requires published parent examination' },
        ]);
        return true;
      }
    );
    assert.equal(attempts, 1);
  });

  it('keeps public and admin caches isolated, invalidates both on mutation, and clears only admin on logout', async () => {
    let adminFetchCount = 0;
    let publicFetchCount = 0;
    const publicCache = new ScopedContentCache(60_000);
    const adminCache = new ScopedContentCache(30_000);

    const client = new ApiClient({
      baseUrl: '/api/v1',
      getAccessToken: () => 'admin-jwt',
      fetchImpl: async (input, init) => {
        const url = String(input);
        const method = init?.method ?? 'GET';
        if (method === 'PATCH' && url.includes('/admin/categories/cat-1/editorial-status')) {
          return jsonResponse(makeCategoryDto({ editorialStatus: 'published' }));
        }
        if (url.includes('/public/categories')) {
          publicFetchCount += 1;
          return jsonResponse([makeCategoryDto({ editorialStatus: 'published' })]);
        }
        if (url.includes('/public/homepage')) {
          publicFetchCount += 1;
          return jsonResponse({
            categories: [makeCategoryDto()],
            featuredExaminations: [],
            latestNotifications: [],
            studyResources: [],
            roadmaps: [],
            currentAffairs: [],
          });
        }
        if (url.includes('/admin/categories')) {
          adminFetchCount += 1;
          return jsonResponse(makePaged([makeCategoryDto({ editorialStatus: 'draft' })]));
        }
        if (url.includes('/admin/dashboard/summary')) {
          adminFetchCount += 1;
          return jsonResponse({ pendingReviews: 1, moduleInventory: [] });
        }
        return jsonResponse({});
      },
    });

    const publicApi = createPublicContentApi(client, publicCache);
    const adminApi = createAdminContentApi(client, adminCache, publicCache);

    // Populate both caches independently
    await publicApi.getCategories();
    await publicApi.getHomepage();
    await adminApi.listCategories();
    await adminApi.getDashboardSummary();
    assert.equal(publicFetchCount, 2);
    assert.equal(adminFetchCount, 2);

    // Second reads hit caches
    await publicApi.getCategories();
    await adminApi.listCategories();
    assert.equal(publicFetchCount, 2);
    assert.equal(adminFetchCount, 2);

    // Admin mutation invalidates both caches (categories + homepage + dashboard)
    await adminApi.transitionCategoryStatus('cat-1', { nextStatus: 'published' });
    await publicApi.getCategories();
    await publicApi.getHomepage();
    await adminApi.listCategories();
    await adminApi.getDashboardSummary();
    assert.equal(publicFetchCount, 4);
    assert.equal(adminFetchCount, 4);

    // Clearing privileged admin cache wipes admin entries without touching public cache
    adminCache.clear();
    assert.equal(adminCache.size(), 0);
    assert.ok(publicCache.size() > 0);
    await publicApi.getCategories();
    await adminApi.listCategories();
    assert.equal(publicFetchCount, 4);
    assert.equal(adminFetchCount, 5);
  });
});
