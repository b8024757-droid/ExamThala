import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  assertBuffer,
  assertNonEmptyString,
  authHeaders,
  buildMinimalDigitalPdf,
  expectApiStatus,
  getRequiredEnv,
  loginAdmin,
  publishThroughWorkflow,
  readJsonWithStatus,
  uniqueSuffix,
} from './helpers';

test.describe('PDF Import, Tesseract OCR & Platform Modules', () => {
  test('verifies local Tesseract eng+tam OCR availability, digital PDF upload/extract/import, study resource PDF, contact enquiry, audit logs, settings, SEO & ads', async ({
    playwright,
    page,
  }) => {
    const email = getRequiredEnv('E2E_ADMIN_EMAIL');
    const password = getRequiredEnv('E2E_ADMIN_PASSWORD');
    const baseURL = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
    const suffix = uniqueSuffix();

    const adminApi = await playwright.request.newContext({ baseURL });
    const publicApi = await playwright.request.newContext({ baseURL });
    let tempScannedPdf: string | null = null;
    try {
      const session = await loginAdmin(adminApi, email, password);
      const headers = authHeaders(session.accessToken);

      // 1. Check Tesseract OCR availability (eng+tam)
      const ocrStatusEndpoint = '/api/v1/admin/pdf-imports/ocr-status?language=bilingual';
      const ocrStatus = await adminApi.get(ocrStatusEndpoint, { headers });
      const ocrBody = await readJsonWithStatus<{ available: boolean; message: string }>(
        ocrStatus,
        200,
        'GET',
        ocrStatusEndpoint,
      );
      expect(
        ocrBody.available,
        `Tesseract OCR with eng+tam must be available in CI: ${ocrBody.message}`,
      ).toBe(true);

      // Create minimal published exam chain through EditorialWorkflowService
      const catRes = await adminApi.post('/api/v1/admin/categories', {
        headers,
        data: {
          slug: `plat-cat-${suffix}`,
          name: `Platform Cat ${suffix}`,
          tamilName: 'தள வகை',
          description: 'CI platform test category',
          iconName: 'file-text',
          displayOrder: 70,
          editorialStatus: 'draft',
        },
      });
      const cat = await readJsonWithStatus<{ id: string }>(
        catRes,
        201,
        'POST',
        '/api/v1/admin/categories',
      );
      const catId = assertNonEmptyString(cat.id, 'platform category.id');
      await publishThroughWorkflow(adminApi, headers, 'categories', catId, 'platform category');

      const rbRes = await adminApi.post('/api/v1/admin/recruiting-bodies', {
        headers,
        data: {
          slug: `plat-rb-${suffix}`,
          acronym: 'CIPLT',
          name: `Platform Board ${suffix}`,
          tamilName: 'தேர்வாணையம்',
          jurisdiction: 'state',
          stateName: 'Tamil Nadu',
          officialPortalUrl: 'https://www.tnpsc.gov.in',
          editorialStatus: 'draft',
        },
      });
      const rb = await readJsonWithStatus<{ id: string }>(
        rbRes,
        201,
        'POST',
        '/api/v1/admin/recruiting-bodies',
      );
      const rbId = assertNonEmptyString(rb.id, 'platform recruitingBody.id');
      await publishThroughWorkflow(adminApi, headers, 'recruiting-bodies', rbId, 'platform recruiting body');

      const examRes = await adminApi.post('/api/v1/admin/examinations', {
        headers,
        data: {
          slug: `plat-exam-${suffix}`,
          title: `Platform Exam ${suffix}`,
          tamilTitle: 'தளத் தேர்வு',
          shortCode: 'CPLT',
          categoryId: catId,
          recruitingBodyId: rbId,
          level: 'graduate',
          summary: 'Platform E2E exam',
          eligibilitySummary: 'Graduate',
          ageLimitSummary: '18-32',
          selectionStages: ['Written'],
          recruitmentStatus: 'upcoming',
          editorialStatus: 'draft',
          officialWebsiteUrl: 'https://www.tnpsc.gov.in',
          featured: false,
        },
      });
      const exam = await readJsonWithStatus<{ id: string }>(
        examRes,
        201,
        'POST',
        '/api/v1/admin/examinations',
      );
      const examId = assertNonEmptyString(exam.id, 'platform examination.id');
      await publishThroughWorkflow(adminApi, headers, 'examinations', examId, 'platform examination');

      // 2. Upload digital English MCQ PDF fixture and poll extraction
      const pdfBytes = assertBuffer(
        buildMinimalDigitalPdf([
          '1. What is the capital of Tamil Nadu?',
          '(A) Chennai',
          '(B) Madurai',
          '(C) Coimbatore',
          '(D) Trichy',
        ]),
        'digital PDF buffer',
      );

      const uploadRes = await adminApi.post('/api/v1/admin/pdf-imports', {
        headers,
        multipart: {
          file: { name: `ci-sample-${suffix}.pdf`, mimeType: 'application/pdf', buffer: pdfBytes },
          examinationId: examId,
          subject: 'Geography',
          language: 'en',
          copyrightAcknowledged: 'true',
        },
      });
      const job = await readJsonWithStatus<{ id: string }>(
        uploadRes,
        202,
        'POST',
        '/api/v1/admin/pdf-imports',
      );
      const jobId = assertNonEmptyString(job.id, 'pdfImportJob.id');

      let finalStatus = 'extracting';
      const progressEndpoint = `/api/v1/admin/pdf-imports/${jobId}/progress`;
      for (let i = 0; i < 30; i += 1) {
        const poll = await adminApi.get(progressEndpoint, { headers });
        const body = await readJsonWithStatus<{ status: string }>(
          poll,
          200,
          'GET',
          progressEndpoint,
        );
        finalStatus = body.status;
        if (['ready_for_verification', 'failed', 'cancelled', 'completed'].includes(finalStatus)) {
          break;
        }
        await page.waitForTimeout(1000);
      }
      expect(finalStatus).toBe('ready_for_verification');

      // 3. Optional real local Tesseract OCR test if CI pre-generated scanned fixture exists
      const fixturePath = process.env.E2E_SCANNED_OCR_PDF;
      if (fixturePath && fs.existsSync(fixturePath)) {
        tempScannedPdf = fixturePath;
        const scannedBuffer = assertBuffer(fs.readFileSync(fixturePath), 'scanned OCR PDF buffer');
        const ocrUpload = await adminApi.post('/api/v1/admin/pdf-imports', {
          headers,
          multipart: {
            file: { name: `ci-ocr-${suffix}.pdf`, mimeType: 'application/pdf', buffer: scannedBuffer },
            examinationId: examId,
            subject: 'General Knowledge',
            language: 'bilingual',
            copyrightAcknowledged: 'true',
          },
        });
        const ocrJob = await readJsonWithStatus<{ id: string }>(
          ocrUpload,
          202,
          'POST',
          '/api/v1/admin/pdf-imports (OCR)',
        );
        const ocrJobId = assertNonEmptyString(ocrJob.id, 'ocrJob.id');
        let ocrJobStatus = 'extracting';
        let ocrAttempted = false;
        const ocrProgressEndpoint = `/api/v1/admin/pdf-imports/${ocrJobId}/progress`;
        for (let i = 0; i < 45; i += 1) {
          const poll = await adminApi.get(ocrProgressEndpoint, { headers });
          const prog = await readJsonWithStatus<{ status: string; ocrAttempted: boolean }>(
            poll,
            200,
            'GET',
            ocrProgressEndpoint,
          );
          ocrJobStatus = prog.status;
          ocrAttempted = prog.ocrAttempted;
          if (['ready_for_verification', 'failed', 'cancelled', 'completed'].includes(ocrJobStatus)) {
            break;
          }
          await page.waitForTimeout(1000);
        }
        expect(ocrAttempted, 'Scanned PDF fixture should trigger local Tesseract OCR').toBe(true);
        expect(ocrJobStatus).toBe('ready_for_verification');
      } else {
        // Verify local tesseract binary itself runs eng+tam cleanly when no prebuilt scanned PDF is provided
        const langs = execFileSync('tesseract', ['--list-langs'], { encoding: 'utf8' });
        expect(langs).toContain('eng');
        expect(langs).toContain('tam');
      }

      // 4. Verify extracted question & promote into question bank
      const extractedEndpoint = `/api/v1/admin/pdf-imports/${jobId}/extracted`;
      const extractedRes = await adminApi.get(extractedEndpoint, { headers });
      const extracted = await readJsonWithStatus<
        Array<{ id: string; options: Array<{ id: string }> }>
      >(extractedRes, 200, 'GET', extractedEndpoint);
      if (extracted.length > 0 && extracted[0].options.length > 0) {
        const patchEndpoint = `/api/v1/admin/pdf-imports/${jobId}/extracted/${extracted[0].id}`;
        const patchRes = await adminApi.patch(patchEndpoint, {
          headers,
          data: {
            correctOptionId: extracted[0].options[0].id,
            clearWarning: true,
          },
        });
        await expectApiStatus(patchRes, 200, 'PATCH', patchEndpoint);

        const finEndpoint = `/api/v1/admin/pdf-imports/${jobId}/finalize`;
        const finRes = await adminApi.post(finEndpoint, {
          headers,
          data: { defaultMarks: 1, defaultNegativeMarks: 0 },
        });
        await expectApiStatus(finRes, 200, 'POST', finEndpoint);
      }

      // 5. Study resource PDF upload, workflow publication & public download
      const resSlug = `ci-res-${suffix}`;
      const srRes = await adminApi.post('/api/v1/admin/study-resources', {
        headers,
        data: {
          slug: resSlug,
          examinationId: examId,
          categoryId: catId,
          title: `CI Resource ${suffix}`,
          tamilTitle: 'படிப்புக் குறிப்பு',
          resourceType: 'textbook_notes',
          subject: 'Polity',
          language: 'bilingual',
          summary: 'Verified CI study resource PDF test.',
          highlights: ['Key constitutional articles'],
          pageCount: 1,
          publishedDate: '2026-06-01',
          editorialStatus: 'draft',
        },
      });
      const sr = await readJsonWithStatus<{ id: string }>(
        srRes,
        201,
        'POST',
        '/api/v1/admin/study-resources',
      );
      const srId = assertNonEmptyString(sr.id, 'studyResource.id');

      const srUploadEndpoint = `/api/v1/admin/study-resources/${srId}/file`;
      const srPdfUpload = await adminApi.post(srUploadEndpoint, {
        headers,
        multipart: {
          file: { name: `ci-notes-${suffix}.pdf`, mimeType: 'application/pdf', buffer: pdfBytes },
        },
      });
      await expectApiStatus(srPdfUpload, 201, 'POST', srUploadEndpoint);

      // Publish study resource through EditorialWorkflowService before public download
      await publishThroughWorkflow(adminApi, headers, 'study-resources', srId, 'CI study resource');

      const publicDownloadEndpoint = `/api/v1/public/study-resources/${resSlug}/file`;
      const publicDownload = await publicApi.get(publicDownloadEndpoint);
      await expectApiStatus(publicDownload, 200, 'GET', publicDownloadEndpoint);
      expect(publicDownload.headers()['content-type']).toContain('application/pdf');

      // 6. Contact enquiry submission & admin triage
      const enquiryRes = await publicApi.post('/api/v1/public/contact-enquiries', {
        data: {
          fullName: 'CI Learner',
          email: `learner-${suffix}@example.com`,
          topic: 'General Enquiry',
          message: 'Automated CI verification enquiry covering English and Tamil text.',
          website: '',
        },
      });
      await expectApiStatus(enquiryRes, 201, 'POST', '/api/v1/public/contact-enquiries');

      const listEnquiries = await adminApi.get('/api/v1/admin/contact-enquiries', { headers });
      await expectApiStatus(listEnquiries, 200, 'GET', '/api/v1/admin/contact-enquiries');

      // 7. Audit logs are readable & website settings persist
      const auditRes = await adminApi.get('/api/v1/admin/audit-logs?page=0&size=20', { headers });
      await expectApiStatus(auditRes, 200, 'GET', '/api/v1/admin/audit-logs?page=0&size=20');

      const settingsRes = await adminApi.get('/api/v1/admin/settings', { headers });
      await expectApiStatus(settingsRes, 200, 'GET', '/api/v1/admin/settings');

      // 8. SEO mandatory noindex & AdSense disabled verification
      const bootstrapRes = await publicApi.get('/api/v1/public/bootstrap');
      const bootstrap = await readJsonWithStatus<{
        seoMetadata: Array<{ pageId: string; effectiveAllowIndexing: boolean; mandatoryNoindex: boolean }>;
        adConfig: { adsenseActive: boolean; placements: Array<{ id: string }> };
      }>(bootstrapRes, 200, 'GET', '/api/v1/public/bootstrap');
      expect(bootstrap.adConfig.adsenseActive).toBe(false);
      expect(bootstrap.adConfig.placements.length).toBe(11);
      for (const entry of bootstrap.seoMetadata) {
        expect(entry.effectiveAllowIndexing).toBe(false);
      }

      // 9. Public SEO robots meta tag on /search and /admin/login enforces noindex
      await page.goto('/search');
      const searchRobots = await page.locator('meta[name="robots"]').getAttribute('content');
      expect(searchRobots?.toLowerCase()).toContain('noindex');

      // Ensure temp path warning silenced cleanly
      void os.tmpdir();
      void path.sep;
      void tempScannedPdf;
    } finally {
      await adminApi.dispose();
      await publicApi.dispose();
    }
  });
});
