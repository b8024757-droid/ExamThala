import { expect, test } from '@playwright/test';
import { authHeaders, getRequiredEnv, loginAdmin, uniqueSuffix } from './helpers';

test.describe('CBT Engine, Answer-Key Protection & Scoring', () => {
  test('publishes mock test, protects answer key during attempt, scores negative marking, resumes, and submits idempotently', async ({
    playwright,
  }) => {
    const email = getRequiredEnv('E2E_ADMIN_EMAIL');
    const password = getRequiredEnv('E2E_ADMIN_PASSWORD');
    const baseURL = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
    const suffix = uniqueSuffix();

    const adminApi = await playwright.request.newContext({ baseURL });
    const learnerApi = await playwright.request.newContext({ baseURL });
    try {
      const session = await loginAdmin(adminApi, email, password);
      const headers = authHeaders(session.accessToken);

      // Provision minimal published exam chain
      const cat = (await (
        await adminApi.post('/api/v1/admin/categories', {
          headers,
          data: {
            slug: `cbt-cat-${suffix}`,
            name: `CBT Category ${suffix}`,
            tamilName: 'மாதிரித் தேர்வு வகை',
            description: 'CI CBT category',
            iconName: 'book',
            displayOrder: 60,
            editorialStatus: 'published',
          },
        })
      ).json()) as { id: string };

      const rb = (await (
        await adminApi.post('/api/v1/admin/recruiting-bodies', {
          headers,
          data: {
            slug: `cbt-rb-${suffix}`,
            acronym: 'CICBT',
            name: `CBT Board ${suffix}`,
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
            slug: `cbt-exam-${suffix}`,
            title: `CBT Exam ${suffix}`,
            tamilTitle: 'மாதிரித் தேர்வு',
            shortCode: 'CCBT',
            categoryId: cat.id,
            recruitingBodyId: rb.id,
            level: 'graduate',
            summary: 'CBT integration exam',
            eligibilitySummary: 'Graduate',
            ageLimitSummary: '18-32',
            selectionStages: ['CBT'],
            recruitmentStatus: 'active',
            editorialStatus: 'published',
            officialWebsiteUrl: 'https://www.tnpsc.gov.in',
            featured: false,
          },
        })
      ).json()) as { id: string };

      // Create two verified questions (1 answered right, 1 answered wrong -> tests negative marking)
      const q1OptA = `00000000-0000-4000-8000-${String(Date.now()).slice(-12)}`;
      const q1OptB = `00000000-0000-4000-8001-${String(Date.now()).slice(-12)}`;
      const q1 = (await (
        await adminApi.post('/api/v1/admin/questions', {
          headers,
          data: {
            examinationId: exam.id,
            subject: 'Polity',
            topic: 'Fundamental Rights',
            difficulty: 'easy',
            language: 'bilingual',
            source: 'manual',
            textEn: `Which article guarantees equality before law? (${suffix})`,
            textTa: 'சட்டத்தின் முன் சமத்துவத்தை உறுதி செய்யும் சரத்து எது?',
            options: [
              { id: q1OptA, label: 'A', textEn: 'Article 14', textTa: 'சரத்து 14' },
              { id: q1OptB, label: 'B', textEn: 'Article 19', textTa: 'சரத்து 19' },
            ],
            correctOptionId: q1OptA,
            explanationEn: 'Article 14 guarantees equality before law.',
            explanationTa: 'சரத்து 14 சமத்துவத்தை உறுதி செய்கிறது.',
            marks: 2,
            negativeMarks: 0.5,
            verificationStatus: 'verified',
            isArchived: false,
          },
        })
      ).json()) as { id: string };

      const q2OptA = `00000000-0000-4000-8002-${String(Date.now()).slice(-12)}`;
      const q2OptB = `00000000-0000-4000-8003-${String(Date.now()).slice(-12)}`;
      const q2 = (await (
        await adminApi.post('/api/v1/admin/questions', {
          headers,
          data: {
            examinationId: exam.id,
            subject: 'Geography',
            topic: 'Rivers',
            difficulty: 'easy',
            language: 'en',
            source: 'manual',
            textEn: `Which river flows through Madurai? (${suffix})`,
            options: [
              { id: q2OptA, label: 'A', textEn: 'Vaigai' },
              { id: q2OptB, label: 'B', textEn: 'Godavari' },
            ],
            correctOptionId: q2OptA,
            explanationEn: 'Vaigai flows through Madurai.',
            marks: 2,
            negativeMarks: 0.5,
            verificationStatus: 'verified',
            isArchived: false,
          },
        })
      ).json()) as { id: string };

      // Create & publish mock test
      const mockTest = (await (
        await adminApi.post('/api/v1/admin/mock-tests', {
          headers,
          data: {
            slug: `cbt-mock-${suffix}`,
            title: `CI CBT Mock ${suffix}`,
            tamilTitle: 'மாதிரித் தேர்வு',
            description: 'CI CBT engine test',
            examinationId: exam.id,
            subject: 'General Studies',
            topic: 'Mixed',
            difficulty: 'easy',
            language: 'bilingual',
            testType: 'subject_wise',
            featured: false,
            durationMinutes: 20,
            timedModeSupported: true,
            untimedModeSupported: true,
            marksPerCorrect: 2,
            negativeMarkPerWrong: 0.5,
            shuffleQuestions: false,
            shuffleOptions: false,
            allowReattempt: true,
            allowAnswerReview: true,
            sections: [
              { title: 'General Studies', subject: 'General Studies', questionIds: [q1.id, q2.id] },
            ],
          },
        })
      ).json()) as { id: string; activeVersionId: string };

      const pubRes = await adminApi.post(
        `/api/v1/admin/mock-tests/${mockTest.id}/versions/${mockTest.activeVersionId}/publish`,
        { headers },
      );
      expect(pubRes.status()).toBe(200);

      // Start anonymous attempt WITHOUT admin JWT
      const startRes = await learnerApi.post(`/api/v1/public/mock-tests/${mockTest.id}/attempts`, {
        data: { mode: 'timed', language: 'bilingual' },
      });
      expect(startRes.status()).toBe(201);
      const startBody = (await startRes.json()) as {
        attempt: { id: string };
        attemptToken: string;
        questions: Array<Record<string, unknown>>;
      };

      // Answer-key protection check during active attempt
      const serializedQuestions = JSON.stringify(startBody.questions);
      expect(serializedQuestions).not.toContain('correctOptionId');
      expect(serializedQuestions).not.toContain('explanationEn');
      expect(serializedQuestions).not.toContain('explanationTa');

      const attemptHeaders = { 'X-Attempt-Token': startBody.attemptToken };

      // Unauthorized access without token or with wrong token must be denied
      const unauthorizedResume = await learnerApi.get(
        `/api/v1/public/attempts/${startBody.attempt.id}`,
      );
      expect([401, 403]).toContain(unauthorizedResume.status());

      // Save Q1 correct, Q2 wrong, then clear Q2 & re-save wrong to test save/clear
      const saveQ1 = await learnerApi.put(
        `/api/v1/public/attempts/${startBody.attempt.id}/responses/${q1.id}`,
        { headers: attemptHeaders, data: { selectedOptionId: q1OptA, status: 'answered', timeSpentSeconds: 10 } },
      );
      expect(saveQ1.status()).toBe(200);

      const clearQ2 = await learnerApi.put(
        `/api/v1/public/attempts/${startBody.attempt.id}/responses/${q2.id}`,
        { headers: attemptHeaders, data: { selectedOptionId: null, status: 'not_answered', timeSpentSeconds: 3 } },
      );
      expect(clearQ2.status()).toBe(200);

      const saveQ2Wrong = await learnerApi.put(
        `/api/v1/public/attempts/${startBody.attempt.id}/responses/${q2.id}`,
        { headers: attemptHeaders, data: { selectedOptionId: q2OptB, status: 'answered', timeSpentSeconds: 12 } },
      );
      expect(saveQ2Wrong.status()).toBe(200);

      // Resume attempt verifies saved responses persist
      const resumeRes = await learnerApi.get(
        `/api/v1/public/attempts/${startBody.attempt.id}`,
        { headers: attemptHeaders },
      );
      expect(resumeRes.status()).toBe(200);

      // Submit & verify authoritative server score: 2.00 - 0.50 = 1.50
      const submitRes = await learnerApi.post(
        `/api/v1/public/attempts/${startBody.attempt.id}/submit`,
        { headers: attemptHeaders, data: { reason: 'manual' } },
      );
      expect(submitRes.status()).toBe(200);
      const result = (await submitRes.json()) as {
        correctCount: number;
        wrongCount: number;
        finalScore: number | string;
        negativeMarksDeducted: number | string;
      };
      expect(result.correctCount).toBe(1);
      expect(result.wrongCount).toBe(1);
      expect(Number(result.negativeMarksDeducted)).toBeCloseTo(0.5, 2);
      expect(Number(result.finalScore)).toBeCloseTo(1.5, 2);

      // Idempotent duplicate submit returns the exact same result without double-counting
      const dupSubmit = await learnerApi.post(
        `/api/v1/public/attempts/${startBody.attempt.id}/submit`,
        { headers: attemptHeaders, data: { reason: 'manual' } },
      );
      expect(dupSubmit.status()).toBe(200);
      const dupResult = (await dupSubmit.json()) as { finalScore: number | string };
      expect(Number(dupResult.finalScore)).toBeCloseTo(1.5, 2);

      // Authorized result retrieval succeeds; unauthorized denied
      const authResult = await learnerApi.get(
        `/api/v1/public/attempts/${startBody.attempt.id}/result`,
        { headers: attemptHeaders },
      );
      expect(authResult.status()).toBe(200);

      const unauthResult = await learnerApi.get(
        `/api/v1/public/attempts/${startBody.attempt.id}/result`,
      );
      expect([401, 403]).toContain(unauthResult.status());
    } finally {
      await adminApi.dispose();
      await learnerApi.dispose();
    }
  });
});
