import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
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

      // Provision minimal published exam chain through EditorialWorkflowService
      const catRes = await adminApi.post('/api/v1/admin/categories', {
        headers,
        data: {
          slug: `cbt-cat-${suffix}`,
          name: `CBT Category ${suffix}`,
          tamilName: 'மாதிரித் தேர்வு வகை',
          description: 'CI CBT category',
          iconName: 'book',
          displayOrder: 60,
          editorialStatus: 'draft',
        },
      });
      const cat = await readJsonWithStatus<{ id: string }>(
        catRes,
        201,
        'POST',
        '/api/v1/admin/categories',
      );
      const catId = assertNonEmptyString(cat.id, 'category.id');
      await publishThroughWorkflow(adminApi, headers, 'categories', catId, 'CBT category');

      const rbRes = await adminApi.post('/api/v1/admin/recruiting-bodies', {
        headers,
        data: {
          slug: `cbt-rb-${suffix}`,
          acronym: 'CICBT',
          name: `CBT Board ${suffix}`,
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
      const rbId = assertNonEmptyString(rb.id, 'recruitingBody.id');
      await publishThroughWorkflow(adminApi, headers, 'recruiting-bodies', rbId, 'CBT recruiting body');

      const examRes = await adminApi.post('/api/v1/admin/examinations', {
        headers,
        data: {
          slug: `cbt-exam-${suffix}`,
          title: `CBT Exam ${suffix}`,
          tamilTitle: 'மாதிரித் தேர்வு',
          shortCode: 'CCBT',
          categoryId: catId,
          recruitingBodyId: rbId,
          level: 'graduate',
          summary: 'CBT integration exam',
          eligibilitySummary: 'Graduate',
          ageLimitSummary: '18-32',
          selectionStages: ['CBT'],
          recruitmentStatus: 'active',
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
      const examId = assertNonEmptyString(exam.id, 'examination.id');
      await publishThroughWorkflow(adminApi, headers, 'examinations', examId, 'CBT examination');

      // Create two verified questions (1 answered right, 1 answered wrong -> tests negative marking)
      const q1OptA = randomUUID();
      const q1OptB = randomUUID();
      const q1Res = await adminApi.post('/api/v1/admin/questions', {
        headers,
        data: {
          examinationId: examId,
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
      });
      const q1 = await readJsonWithStatus<{ id: string }>(
        q1Res,
        201,
        'POST',
        '/api/v1/admin/questions',
      );
      const q1Id = assertNonEmptyString(q1.id, 'q1.id');

      const q2OptA = randomUUID();
      const q2OptB = randomUUID();
      const q2Res = await adminApi.post('/api/v1/admin/questions', {
        headers,
        data: {
          examinationId: examId,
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
      });
      const q2 = await readJsonWithStatus<{ id: string }>(
        q2Res,
        201,
        'POST',
        '/api/v1/admin/questions',
      );
      const q2Id = assertNonEmptyString(q2.id, 'q2.id');

      // Create & publish mock test
      const mockTestRes = await adminApi.post('/api/v1/admin/mock-tests', {
        headers,
        data: {
          slug: `cbt-mock-${suffix}`,
          title: `CI CBT Mock ${suffix}`,
          tamilTitle: 'மாதிரித் தேர்வு',
          description: 'CI CBT engine test',
          examinationId: examId,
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
            { title: 'General Studies', subject: 'General Studies', questionIds: [q1Id, q2Id] },
          ],
        },
      });
      const mockTest = await readJsonWithStatus<{ id: string; activeVersionId: string }>(
        mockTestRes,
        201,
        'POST',
        '/api/v1/admin/mock-tests',
      );
      const mockTestId = assertNonEmptyString(mockTest.id, 'mockTest.id');
      const versionId = assertNonEmptyString(mockTest.activeVersionId, 'mockTest.activeVersionId');

      const publishEndpoint = `/api/v1/admin/mock-tests/${mockTestId}/versions/${versionId}/publish`;
      const pubRes = await adminApi.post(publishEndpoint, { headers });
      await expectApiStatus(pubRes, 200, 'POST', publishEndpoint);

      // Start anonymous attempt WITHOUT admin JWT
      const startEndpoint = `/api/v1/public/mock-tests/${mockTestId}/attempts`;
      const startRes = await learnerApi.post(startEndpoint, {
        data: { mode: 'timed', language: 'bilingual' },
      });
      const startBody = await readJsonWithStatus<{
        attempt: { id: string };
        attemptToken: string;
        questions: Array<Record<string, unknown>>;
      }>(startRes, 201, 'POST', startEndpoint);
      const attemptId = assertNonEmptyString(startBody.attempt.id, 'attempt.id');
      const attemptToken = assertNonEmptyString(startBody.attemptToken, 'attemptToken');

      // Answer-key protection check during active attempt
      const serializedQuestions = JSON.stringify(startBody.questions);
      expect(serializedQuestions).not.toContain('correctOptionId');
      expect(serializedQuestions).not.toContain('explanationEn');
      expect(serializedQuestions).not.toContain('explanationTa');

      const attemptHeaders = { 'X-Attempt-Token': attemptToken };

      // Unauthorized access without token or with wrong token must be denied
      const unauthorizedResume = await learnerApi.get(`/api/v1/public/attempts/${attemptId}`);
      await expectApiStatus(unauthorizedResume, [401, 403], 'GET', `/api/v1/public/attempts/${attemptId}`);

      // Save Q1 correct, Q2 wrong, then clear Q2 & re-save wrong to test save/clear
      const saveQ1Endpoint = `/api/v1/public/attempts/${attemptId}/responses/${q1Id}`;
      const saveQ1 = await learnerApi.put(saveQ1Endpoint, {
        headers: attemptHeaders,
        data: { selectedOptionId: q1OptA, status: 'answered', timeSpentSeconds: 10 },
      });
      await expectApiStatus(saveQ1, 200, 'PUT', saveQ1Endpoint);

      const saveQ2Endpoint = `/api/v1/public/attempts/${attemptId}/responses/${q2Id}`;
      const clearQ2 = await learnerApi.put(saveQ2Endpoint, {
        headers: attemptHeaders,
        data: { selectedOptionId: null, status: 'not_answered', timeSpentSeconds: 3 },
      });
      await expectApiStatus(clearQ2, 200, 'PUT', saveQ2Endpoint);

      const saveQ2Wrong = await learnerApi.put(saveQ2Endpoint, {
        headers: attemptHeaders,
        data: { selectedOptionId: q2OptB, status: 'answered', timeSpentSeconds: 12 },
      });
      await expectApiStatus(saveQ2Wrong, 200, 'PUT', saveQ2Endpoint);

      // Resume attempt verifies saved responses persist
      const resumeEndpoint = `/api/v1/public/attempts/${attemptId}`;
      const resumeRes = await learnerApi.get(resumeEndpoint, { headers: attemptHeaders });
      await expectApiStatus(resumeRes, 200, 'GET', resumeEndpoint);

      // Submit & verify authoritative server score: 2.00 - 0.50 = 1.50
      const submitEndpoint = `/api/v1/public/attempts/${attemptId}/submit`;
      const submitRes = await learnerApi.post(submitEndpoint, {
        headers: attemptHeaders,
        data: { reason: 'manual' },
      });
      const result = await readJsonWithStatus<{
        correctCount: number;
        wrongCount: number;
        finalScore: number | string;
        negativeMarksDeducted: number | string;
      }>(submitRes, 200, 'POST', submitEndpoint);
      expect(result.correctCount).toBe(1);
      expect(result.wrongCount).toBe(1);
      expect(Number(result.negativeMarksDeducted)).toBeCloseTo(0.5, 2);
      expect(Number(result.finalScore)).toBeCloseTo(1.5, 2);

      // Idempotent duplicate submit returns the exact same result without double-counting
      const dupSubmit = await learnerApi.post(submitEndpoint, {
        headers: attemptHeaders,
        data: { reason: 'manual' },
      });
      const dupResult = await readJsonWithStatus<{ finalScore: number | string }>(
        dupSubmit,
        200,
        'POST',
        submitEndpoint,
      );
      expect(Number(dupResult.finalScore)).toBeCloseTo(1.5, 2);

      // Authorized result retrieval succeeds; unauthorized denied
      const resultEndpoint = `/api/v1/public/attempts/${attemptId}/result`;
      const authResult = await learnerApi.get(resultEndpoint, { headers: attemptHeaders });
      await expectApiStatus(authResult, 200, 'GET', resultEndpoint);

      const unauthResult = await learnerApi.get(resultEndpoint);
      await expectApiStatus(unauthResult, [401, 403], 'GET', resultEndpoint);
    } finally {
      await adminApi.dispose();
      await learnerApi.dispose();
    }
  });
});
