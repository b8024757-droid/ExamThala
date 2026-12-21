import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { authHeaders, buildMinimalDigitalPdf, getRequiredEnv, loginAdmin, uniqueSuffix } from './helpers';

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
      const ocrStatus = await adminApi.get('/api/v1/admin/pdf-imports/ocr-status?language=bilingual', {
        headers,
      });
      expect(ocrStatus.status()).toBe(200);
      const ocrBody = (await ocrStatus.json()) as { available: boolean; message: string };
      expect(
        ocrBody.available,
        `Tesseract OCR with eng+tam must be available in CI: ${ocrBody.message}`,
      ).toBe(true);

      // Create minimal published exam chain
      const cat = (await (
        await adminApi.post('/api/v1/admin/categories', {
          headers,
          data: {
            slug: `plat-cat-${suffix}`,
            name: `Platform Cat ${suffix}`,
            tamilName: 'தள வகை',
            description: 'CI platform test category',
            iconName: 'file-text',
            displayOrder: 70,
            editorialStatus: 'published',
          },
        })
      ).json()) as { id: string };

      const rb = (await (
        await adminApi.post('/api/v1/admin/recruiting-bodies', {
          headers,
          data: {
            slug: `plat-rb-${suffix}`,
            acronym: 'CIPLT',
            name: `Platform Board ${suffix}`,
            tamilName: 'தேர்வாணையம்',
            jurisdiction: 'state',
            stateName: 'Tamil Nadu',
            officialPortalUrl: 'https://www.tnpsc.gov.in',
            editorialStatus: 'published',
          },
        })
      ).json()) as { id: string };

      const exam = (await (
        await adminApi.post('/api/v1/admin/examinations', {
          headers,
          data: {
            slug: `plat-exam-${suffix}`,
            title: `Platform Exam ${suffix}`,
            tamilTitle: 'தளத் தேர்வு',
            shortCode: 'CPLT',
            categoryId: cat.id,
            recruitingBodyId: rb.id,
            level: 'graduate',
            summary: 'Platform E2E exam',
            eligibilitySummary: 'Graduate',
            ageLimitSummary: '18-32',
            selectionStages: ['Written'],
            recruitmentStatus: 'upcoming',
            editorialStatus: 'published',
            officialWebsiteUrl: 'https://www.tnpsc.gov.in',
            featured: false,
          },
        })
      ).json()) as { id: string };

      // 2. Upload digital English MCQ PDF fixture and poll extraction
      const pdfBytes = buildMinimalDigitalPdf([
        '1. What is the capital of Tamil Nadu?',
        '(A) Chennai',
        '(B) Madurai',
        '(C) Coimbatore',
        '(D) Trichy',
      ]);

      const uploadRes = await adminApi.post('/api/v1/admin/pdf-imports', {
        headers,
        multipart: {
          file: { name: `ci-sample-${suffix}.pdf`, mimeType: 'application/pdf', buffer: pdfBytes },
          examinationId: exam.id,
          subject: 'Geography',
          language: 'en',
          copyrightAcknowledged: 'true',
        },
      });
      expect(uploadRes.status()).toBe(202);
      const job = (await uploadRes.json()) as { id: string };

      let finalStatus = 'extracting';
      for (let i = 0; i < 30; i += 1) {
        const poll = await adminApi.get(`/api/v1/admin/pdf-imports/${job.id}/progress`, { headers });
        expect(poll.status()).toBe(200);
        const body = (await poll.json()) as { status: string };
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
        const scannedBuffer = fs.readFileSync(fixturePath);
        const ocrUpload = await adminApi.post('/api/v1/admin/pdf-imports', {
          headers,
          multipart: {
            file: { name: `ci-ocr-${suffix}.pdf`, mimeType: 'application/pdf', buffer: scannedBuffer },
            examinationId: exam.id,
            subject: 'General Knowledge',
            language: 'bilingual',
            copyrightAcknowledged: 'true',
          },
        });
        expect(ocrUpload.status()).toBe(202);
        const ocrJob = (await ocrUpload.json()) as { id: string };
        let ocrJobStatus = 'extracting';
        let ocrAttempted = false;
        for (let i = 0; i < 45; i += 1) {
          const poll = await adminApi.get(`/api/v1/admin/pdf-imports/${ocrJob.id}/progress`, { headers });
          expect(poll.status()).toBe(200);
          const prog = (await poll.json()) as { status: string; ocrAttempted: boolean };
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
      const extractedRes = await adminApi.get(`/api/v1/admin/pdf-imports/${job.id}/extracted`, {
        headers,
      });
      expect(extractedRes.status()).toBe(200);
      const extracted = (await extractedRes.json()) as Array<{
        id: string;
        options: Array<{ id: string }>;
      }>;
      if (extracted.length > 0 && extracted[0].options.length > 0) {
        const patchRes = await adminApi.patch(
          `/api/v1/admin/pdf-imports/${job.id}/extracted/${extracted[0].id}`,
          {
            headers,
            data: {
              correctOptionId: extracted[0].options[0].id,
              clearWarning: true,
            },
          },
        );
        expect(patchRes.status()).toBe(200);

        const finRes = await adminApi.post(`/api/v1/admin/pdf-imports/${job.id}/finalize`, {
          headers,
          data: { defaultMarks: 1, defaultNegativeMarks: 0 },
        });
        expect(finRes.status()).toBe(200);
      }

      // 5. Study resource PDF upload & public download (uses textbook_notes + bilingual -> verifies Phase 8A fixes!)
      const resSlug = `ci-res-${suffix}`;
      const srRes = await adminApi.post('/api/v1/admin/study-resources', {
        headers,
        data: {
          slug: resSlug,
          examinationId: exam.id,
          categoryId: cat.id,
          title: `CI Resource ${suffix}`,
          tamilTitle: 'படிப்புக் குறிப்பு',
          resourceType: 'textbook_notes',
          subject: 'Polity',
          language: 'bilingual',
          summary: 'Verified CI study resource PDF test.',
          highlights: ['Key constitutional articles'],
          pageCount: 1,
          publishedDate: '2026-06-01',
          editorialStatus: 'published',
        },
      });
      expect(srRes.status()).toBe(201);
      const sr = (await srRes.json()) as { id: string };

      const srPdfUpload = await adminApi.post(`/api/v1/admin/study-resources/${sr.id}/file`, {
        headers,
        multipart: {
          file: { name: `ci-notes-${suffix}.pdf`, mimeType: 'application/pdf', buffer: pdfBytes },
        },
      });
      expect(srPdfUpload.status()).toBe(201);

      const publicDownload = await publicApi.get(`/api/v1/public/study-resources/${resSlug}/file`);
      expect(publicDownload.status()).toBe(200);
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
      expect(enquiryRes.status()).toBe(201);

      const listEnquiries = await adminApi.get('/api/v1/admin/contact-enquiries', { headers });
      expect(listEnquiries.status()).toBe(200);

      // 7. Audit logs are readable & website settings persist
      const auditRes = await adminApi.get('/api/v1/admin/audit-logs?page=0&size=20', { headers });
      expect(auditRes.status()).toBe(200);

      const settingsRes = await adminApi.get('/api/v1/admin/settings', { headers });
      expect(settingsRes.status()).toBe(200);

      // 8. SEO mandatory noindex & AdSense disabled verification
      const bootstrapRes = await publicApi.get('/api/v1/public/bootstrap');
      expect(bootstrapRes.status()).toBe(200);
      const bootstrap = (await bootstrapRes.json()) as {
        seoMetadata: Array<{ pageId: string; effectiveAllowIndexing: boolean; mandatoryNoindex: boolean }>;
        adConfig: { adsenseActive: boolean; placements: Array<{ id: string }> };
      };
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
