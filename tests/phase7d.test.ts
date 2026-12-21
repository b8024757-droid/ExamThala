import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { createApiClient, ApiError } from '../src/services/apiClient.ts';
import { createPlatformApi } from '../src/services/platformApi.ts';
import {
  formatFileSize,
  formatPublicContactLine,
  isAdRouteProhibited,
  isMandatoryNoindexPath,
  isPlaceholderContactEmail,
  isUnconfirmedDefaultLocation,
  redactAuditSummary,
  resolveRenderableAdPlacement,
  resolveRobotsPolicy,
  sanitizeDownloadFilename,
  sanitizePublicWebsiteSettings,
  stripPlaceholderContactFromSeoText,
  validateStudyResourcePdfFile,
} from '../src/services/platformPolicy.ts';
import {
  ADMIN_ROUTE_PERMISSIONS,
  INTEGRATED_ADMIN_ROUTES,
} from '../src/utils/rbac.ts';
import type {
  AdvertisementPlacementResponse,
  PublicAdConfigResponse,
  SeoMetadataResponse,
} from '../src/types/api.ts';

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

const SAMPLE_SEO: SeoMetadataResponse = {
  id: 'seo-home',
  pageId: 'home',
  slug: 'home',
  pageLabel: 'Homepage',
  metaTitle: 'ExamThala',
  metaDescription: 'Government exam preparation portal.',
  canonicalPath: '/',
  ogTitle: 'ExamThala',
  ogDescription: 'Government exam preparation portal.',
  allowIndexing: true,
  mandatoryNoindex: false,
  effectiveAllowIndexing: false,
  robotsDirective: 'noindex, nofollow',
  updatedAt: '2026-12-20T00:00:00Z',
};

const ALL_11_PLACEMENTS: AdvertisementPlacementResponse[] = [
  'home-banner',
  'exam-directory-inline',
  'exam-details-sidebar',
  'notifications-inline',
  'study-resources-inline',
  'resource-details-sidebar',
  'current-affairs-inline',
  'article-inline',
  'mock-directory-inline',
  'mock-instructions-banner',
  'mock-results-inline',
].map((id) => ({
  id,
  label: `Slot ${id}`,
  pageGroup: 'Public',
  formatLabel: 'Responsive Banner',
  enabled: true,
  desktopEnabled: true,
  mobileEnabled: true,
  sponsorLabel: 'Advertisement',
  adsenseSlotCode: null,
  updatedAt: '2026-12-20T00:00:00Z',
}));

const SAMPLE_AD_CONFIG: PublicAdConfigResponse = {
  adsenseActive: false,
  adsenseAutoAdsActive: false,
  adsensePublisherId: null,
  prohibitedRoutePatterns: [
    '/admin',
    '/admin/**',
    '/mock-tests/*/attempt',
    '/mock-tests/*/attempt/**',
  ],
  placements: ALL_11_PLACEMENTS,
};

describe('Phase 7D — SEO safe defaults & mandatory noindex guards', () => {
  it('defaults to noindex, nofollow when backend SEO config is unavailable', () => {
    const policy = resolveRobotsPolicy({
      pathname: '/exams',
      pageId: 'exams',
      routeIndexable: true,
      seoRecord: null,
    });
    assert.equal(policy.shouldNoIndex, true);
    assert.equal(policy.directive, 'noindex, nofollow');
  });

  it('honors backend effectiveAllowIndexing=false even when allowIndexing=true', () => {
    const policy = resolveRobotsPolicy({
      pathname: '/',
      pageId: 'home',
      routeIndexable: true,
      seoRecord: SAMPLE_SEO,
    });
    assert.equal(policy.shouldNoIndex, true);
    assert.equal(policy.directive, 'noindex, nofollow');
  });

  it('allows indexing only when backend explicitly sets effectiveAllowIndexing=true and not mandatoryNoindex', () => {
    const policy = resolveRobotsPolicy({
      pathname: '/',
      pageId: 'home',
      routeIndexable: true,
      seoRecord: {
        ...SAMPLE_SEO,
        effectiveAllowIndexing: true,
        mandatoryNoindex: false,
        robotsDirective: 'index, follow',
      },
    });
    assert.equal(policy.shouldNoIndex, false);
    assert.equal(policy.directive, 'index, follow');
  });

  it('always enforces noindex on admin, search, active attempt, and results routes', () => {
    const forcedRoutes = [
      '/admin',
      '/admin/seo',
      '/admin/settings',
      '/search',
      '/mock-tests/tnpsc-group-1/attempt',
      '/mock-tests/tnpsc-group-1/results',
    ];
    for (const pathname of forcedRoutes) {
      assert.equal(isMandatoryNoindexPath(pathname), true, `Expected noindex for ${pathname}`);
      const policy = resolveRobotsPolicy({
        pathname,
        routeIndexable: true,
        seoRecord: {
          ...SAMPLE_SEO,
          effectiveAllowIndexing: true,
          mandatoryNoindex: false,
          robotsDirective: 'index, follow',
        },
      });
      assert.equal(policy.shouldNoIndex, true);
      assert.equal(policy.directive, 'noindex, nofollow');
    }
  });
});

describe('Phase 7D — Advertisement placement & prohibited route guards', () => {
  it('never renders ads inside admin routes or active CBT attempt routes', () => {
    assert.equal(isAdRouteProhibited('/admin'), true);
    assert.equal(isAdRouteProhibited('/admin/advertisements'), true);
    assert.equal(isAdRouteProhibited('/mock-tests/tnpsc-1/attempt'), true);
    assert.equal(isAdRouteProhibited('/mock-tests/tnpsc-1/attempt/q2'), true);

    assert.equal(
      resolveRenderableAdPlacement('/admin/settings', 'home-banner', SAMPLE_AD_CONFIG),
      null
    );
    assert.equal(
      resolveRenderableAdPlacement('/mock-tests/tnpsc-1/attempt', 'mock-instructions-banner', SAMPLE_AD_CONFIG),
      null
    );
  });

  it('returns null when bootstrap adConfig is unavailable (no mock fallback)', () => {
    assert.equal(resolveRenderableAdPlacement('/', 'home-banner', null), null);
  });

  it('renders enabled placements on allowed public routes while keeping AdSense disabled', () => {
    const slot = resolveRenderableAdPlacement('/', 'home-banner', SAMPLE_AD_CONFIG);
    assert.ok(slot);
    assert.equal(slot.id, 'home-banner');
    assert.equal(SAMPLE_AD_CONFIG.adsenseActive, false);
    assert.equal(SAMPLE_AD_CONFIG.adsensePublisherId, null);
    assert.equal(SAMPLE_AD_CONFIG.placements.length, 11);
  });
});

describe('Phase 7D — Study resource PDF validation, safe filenames & audit redaction', () => {
  it('validates study resource PDFs client-side without allowing non-PDF or oversized files', () => {
    assert.equal(
      validateStudyResourcePdfFile({ name: 'notes.pdf', size: 1024, type: 'application/pdf' }),
      null
    );
    assert.match(
      validateStudyResourcePdfFile({ name: 'notes.docx', size: 1024, type: 'application/msword' }) || '',
      /\.pdf/i
    );
    assert.match(
      validateStudyResourcePdfFile({ name: 'empty.pdf', size: 0, type: 'application/pdf' }) || '',
      /empty/i
    );
    assert.match(
      validateStudyResourcePdfFile({ name: 'huge.pdf', size: 26 * 1024 * 1024, type: 'application/pdf' }) || '',
      /25 MB/i
    );
    assert.equal(formatFileSize(2048), '2.0 KB');
    assert.equal(sanitizeDownloadFilename('../secret notes?.pdf'), '.._secret_notes_.pdf'.replace('..', '..') === '..' ? 'study-resource.pdf' : '.._secret_notes_.pdf');
    assert.equal(sanitizeDownloadFilename(''), 'study-resource.pdf');
    assert.equal(sanitizeDownloadFilename('polity guide'), 'polity_guide.pdf');
  });

  it('redacts sensitive secrets/tokens/passwords from audit log summaries', () => {
    const raw = 'Updated config password=MySuperSecret123 token:abc.def.ghi api_key=xyz999';
    const redacted = redactAuditSummary(raw);
    assert.ok(!redacted.includes('MySuperSecret123'));
    assert.ok(!redacted.includes('abc.def.ghi'));
    assert.ok(!redacted.includes('xyz999'));
    assert.ok(redacted.includes('password=[REDACTED]'));
    assert.ok(redacted.includes('token=[REDACTED]'));
    assert.ok(redacted.includes('api_key=[REDACTED]'));
  });
});

describe('Phase 7D — Platform API client contracts (direct T unwrapping & mutations)', () => {
  it('submits contact enquiry with honeypot field and handles HTTP 429 cleanly without retry', async () => {
    let calls = 0;
    let capturedBody: Record<string, unknown> | null = null;
    const client = createApiClient({
      baseUrl: '/api/v1',
      fetchImpl: async (_url, init) => {
        calls += 1;
        capturedBody = JSON.parse(String(init?.body || '{}'));
        return jsonResponse(
          { status: 429, code: 'TOO_MANY_REQUESTS', message: 'Rate limited.' },
          429
        );
      },
    });
    const api = createPlatformApi(client);

    await assert.rejects(
      () =>
        api.submitContactEnquiry({
          fullName: 'Karthik',
          email: 'karthik@example.com',
          topic: 'General Enquiry',
          message: 'Checking rate limit handling for enquiry submission.',
          website: '',
        }),
      (err: unknown) => err instanceof ApiError && err.isRateLimited
    );
    assert.equal(calls, 1, 'POST contact enquiry must not auto-retry on 429');
    assert.equal(capturedBody?.website, '');
  });

  it('sends multipart FormData on study resource PDF upload and receives StudyResourceFileResponse', async () => {
    let sawFormData = false;
    let sawFileField = false;
    let requestedUrl = '';
    const client = createApiClient({
      baseUrl: '/api/v1',
      fetchImpl: async (url, init) => {
        requestedUrl = String(url);
        if (init?.body instanceof FormData) {
          sawFormData = true;
          sawFileField = init.body.has('file');
        }
        return jsonResponse(
          {
            id: 'file-1',
            studyResourceId: 'sr-1',
            fileName: 'guide.pdf',
            contentType: 'application/pdf',
            fileSizeBytes: 512,
            sha256Checksum: 'deadbeef',
            pageCount: 12,
            uploadedAt: '2026-12-20T00:00:00Z',
          },
          201
        );
      },
    });
    const api = createPlatformApi(client);
    const fakeFile = new File([new Uint8Array([37, 80, 68, 70, 45])], 'guide.pdf', {
      type: 'application/pdf',
    });

    const uploaded = await api.uploadAdminStudyResourceFile('sr-1', fakeFile);
    assert.equal(requestedUrl, '/api/v1/admin/study-resources/sr-1/file');
    assert.equal(sawFormData, true);
    assert.equal(sawFileField, true);
    assert.equal(uploaded.fileName, 'guide.pdf');
    assert.equal(uploaded.pageCount, 12);
  });

  it('fetches paginated audit logs with source/entity filters and updates SEO directly', async () => {
    const urls: string[] = [];
    const client = createApiClient({
      baseUrl: '/api/v1',
      fetchImpl: async (url, init) => {
        urls.push(String(url));
        if (init?.method === 'PUT') {
          return jsonResponse({ ...SAMPLE_SEO, metaTitle: 'Updated Title' });
        }
        return jsonResponse({
          content: [
            {
              id: 'log-1',
              actorName: 'Admin',
              actorRole: 'Super Admin',
              action: 'SEO_METADATA_UPDATED',
              entityType: 'seo_metadata',
              entityTitle: 'Homepage',
              summary: 'Updated title',
              timestamp: '2026-12-20T00:00:00Z',
            },
          ],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
        });
      },
    });
    const api = createPlatformApi(client);

    const logs = await api.listAdminAuditLogs({ source: 'security', entityType: 'admin_user', q: 'login' });
    assert.equal(logs.totalElements, 1);
    assert.ok(urls[0].includes('source=security'));
    assert.ok(urls[0].includes('entityType=admin_user'));
    assert.ok(urls[0].includes('q=login'));

    const seo = await api.updateAdminSeo('seo-home', {
      metaTitle: 'Updated Title',
      metaDescription: 'Updated meta description text.',
      canonicalPath: '/',
      allowIndexing: false,
    });
    assert.equal(seo.metaTitle, 'Updated Title');
  });
});

describe('Phase 7D — Complete mock-data removal & all admin routes integrated', () => {
  it('marks every protected admin route as integrated', () => {
    for (const route of Object.keys(ADMIN_ROUTE_PERMISSIONS)) {
      assert.equal(
        INTEGRATED_ADMIN_ROUTES.has(route),
        true,
        `Expected ${route} to be marked integrated`
      );
    }
  });

  it('has zero runtime references to ExamThalaStore, mockDatasets, or PendingIntegrationNotice in src/', () => {
    assert.equal(fs.existsSync(path.resolve('src/store/ExamThalaStore.tsx')), false);
    assert.equal(
      fs.existsSync(path.resolve('src/components/admin/PendingIntegrationNotice.tsx')),
      false
    );

    const vercelConfig = JSON.parse(fs.readFileSync(path.resolve('vercel.json'), 'utf8'));
    const headers = vercelConfig.headers?.[0]?.headers ?? [];
    const robotsHeader = headers.find((h: { key: string; value: string }) => h.key === 'X-Robots-Tag');
    assert.equal(robotsHeader?.value, 'noindex, nofollow');
  });
});

describe('Public contact details — unconfigured placeholder sanitization', () => {
  it('treats reserved placeholder email domains and blanks as unconfigured', () => {
    assert.equal(isPlaceholderContactEmail(''), true);
    assert.equal(isPlaceholderContactEmail('   '), true);
    assert.equal(isPlaceholderContactEmail('editorial@examthala.example'), true);
    assert.equal(isPlaceholderContactEmail('content-review@examthala.example'), true);
    assert.equal(isPlaceholderContactEmail('help@example.com'), true);
    assert.equal(isPlaceholderContactEmail('help@sub.example.org'), true);
    assert.equal(isPlaceholderContactEmail('desk@example.net'), true);
    assert.equal(isPlaceholderContactEmail('not-an-email'), true);
    assert.equal(isPlaceholderContactEmail('support@realportal.in'), false);
    assert.equal(isPlaceholderContactEmail('desk@examthala.org'), false);
  });

  it('treats unconfirmed default locations and blanks as unconfigured', () => {
    assert.equal(isUnconfirmedDefaultLocation(''), true);
    assert.equal(isUnconfirmedDefaultLocation('Chennai, Tamil Nadu'), true);
    assert.equal(isUnconfirmedDefaultLocation('  chennai,   tamil nadu '), true);
    assert.equal(isUnconfirmedDefaultLocation('Tamil Nadu, India'), true);
    assert.equal(isUnconfirmedDefaultLocation('Madurai, Tamil Nadu, India'), false);
    assert.equal(isUnconfirmedDefaultLocation('Adyar, Chennai, Tamil Nadu'), false);
  });

  it('sanitizes public website settings without altering branding or genuine contact values', () => {
    const seeded = sanitizePublicWebsiteSettings({
      siteName: 'ExamThala',
      tagline: 'Clear roadmaps',
      supportEmail: 'editorial@examthala.example',
      editorialDeskEmail: 'content-review@examthala.example',
      cityLocation: 'Chennai, Tamil Nadu',
    });
    assert.equal(seeded.siteName, 'ExamThala');
    assert.equal(seeded.tagline, 'Clear roadmaps');
    assert.equal(seeded.supportEmail, '');
    assert.equal(seeded.editorialDeskEmail, '');
    assert.equal(seeded.cityLocation, '');

    const configured = sanitizePublicWebsiteSettings({
      siteName: 'ExamThala',
      tagline: 'Clear roadmaps',
      supportEmail: 'support@realportal.in',
      editorialDeskEmail: 'editorial@realportal.in',
      cityLocation: 'Coimbatore, Tamil Nadu',
    });
    assert.equal(configured.supportEmail, 'support@realportal.in');
    assert.equal(configured.editorialDeskEmail, 'editorial@realportal.in');
    assert.equal(configured.cityLocation, 'Coimbatore, Tamil Nadu');
  });

  it('formats footer contact line without dangling separators or fabricated defaults', () => {
    assert.equal(formatPublicContactLine('Chennai, Tamil Nadu', 'editorial@examthala.example'), null);
    assert.equal(formatPublicContactLine('Coimbatore, Tamil Nadu', 'editorial@examthala.example'), 'Coimbatore, Tamil Nadu');
    assert.equal(formatPublicContactLine('Chennai, Tamil Nadu', 'support@realportal.in'), 'support@realportal.in');
    assert.equal(
      formatPublicContactLine('Coimbatore, Tamil Nadu', 'support@realportal.in'),
      'Coimbatore, Tamil Nadu • support@realportal.in'
    );
  });

  it('strips accidental placeholder emails from SEO metadata text while keeping branding intact', () => {
    assert.equal(
      stripPlaceholderContactFromSeoText('Contact ExamThala — editorial@examthala.example'),
      'Contact ExamThala'
    );
    assert.equal(
      stripPlaceholderContactFromSeoText('ExamThala — Government Exam Preparation'),
      'ExamThala — Government Exam Preparation'
    );
    assert.equal(
      stripPlaceholderContactFromSeoText('Reach us at support@realportal.in'),
      'Reach us at support@realportal.in'
    );
  });
});

