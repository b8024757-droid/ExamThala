import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ApiClient, ApiError } from '../src/services/apiClient.ts';
import { ScopedContentCache } from '../src/services/contentCache.ts';
import {
  ATTEMPT_TOKEN_HEADER,
  createAttemptCredentialStore,
  type StorageLike,
} from '../src/services/attemptCredentialStore.ts';
import { createPublicCbtApi } from '../src/services/publicCbtApi.ts';
import { createAdminCbtApi } from '../src/services/adminCbtApi.ts';
import {
  computeRemainingSecondsFromDeadline,
  deriveReviewOutcome,
  isPdfJobTerminal,
  mapDailyPracticeCheck,
  mapMockTestAnalytics,
  mapPublicMockTest,
  mapTestResult,
  orderQuestionOptions,
} from '../src/services/cbtMappers.ts';
import { createResponseSyncQueue } from '../src/services/responseSyncQueue.ts';
import type {
  MockTestAnalyticsResponse,
  PdfImportJobResponse,
  PublicMockTestResponse,
  TestResultResponse,
} from '../src/types/cbtApi.ts';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

function makePublicTestDto(overrides: Partial<PublicMockTestResponse> = {}): PublicMockTestResponse {
  return {
    id: 'mt-1',
    slug: 'tnpsc-polity-mock-1',
    title: 'TNPSC Polity Mock Test 1',
    tamilTitle: 'டிஎன்பிஎஸ்சி அரசியலமைப்பு மாதிரித் தேர்வு 1',
    description: 'Practice test on Indian Polity',
    examinationId: 'exam-1',
    subject: 'Indian Polity',
    topic: 'Constitution',
    difficulty: 'moderate',
    language: 'bilingual',
    testType: 'subject_wise',
    featured: true,
    publishedVersionId: 'ver-1',
    versionNumber: 'v1.0',
    questionCount: 2,
    durationMinutes: 15,
    timedModeSupported: true,
    untimedModeSupported: true,
    marksPerCorrect: '1.50',
    negativeMarkPerWrong: '0.50',
    totalMarks: '3.00',
    allowReattempt: true,
    allowAnswerReview: true,
    sections: [{ id: 'sec-1', title: 'Polity', subject: 'Indian Polity', questionCount: 2 }],
    ...overrides,
  };
}

function makeResultDto(overrides: Partial<TestResultResponse> = {}): TestResultResponse {
  return {
    id: 'res-1',
    attemptId: 'att-1',
    mockTestId: 'mt-1',
    testVersionId: 'ver-1',
    testTitle: 'TNPSC Polity Mock Test 1',
    mode: 'timed',
    submissionReason: 'user_submitted',
    totalQuestions: 3,
    attemptedCount: 2,
    correctCount: 1,
    wrongCount: 1,
    unattemptedCount: 1,
    negativeMarksDeducted: '0.50',
    marksEarned: '1.50',
    finalScore: '1.00',
    maxMarks: '4.50',
    accuracyPercent: '50.00',
    timeTakenSeconds: 185,
    sectionBreakdown: [
      {
        sectionId: 'sec-1',
        title: 'Polity',
        totalQuestions: 3,
        correctCount: 1,
        incorrectCount: 1,
        unattemptedCount: 1,
        score: '1.00',
        maxMarks: '4.50',
        accuracyPercent: '50.00',
      },
    ],
    subjectBreakdown: [
      {
        subject: 'Indian Polity',
        totalQuestions: 3,
        correctCount: 1,
        incorrectCount: 1,
        unattemptedCount: 1,
        accuracyPercent: '50.00',
      },
    ],
    weakSubjects: ['Indian Polity'],
    answerReviewAllowed: true,
    reviewedQuestions: [
      {
        questionId: 'q-1',
        orderIndex: 1,
        sectionId: 'sec-1',
        sectionTitle: 'Polity',
        subject: 'Indian Polity',
        topic: 'Articles',
        difficulty: 'easy',
        textEn: 'Which article guarantees equality before law?',
        textTa: 'சட்டத்தின் முன் சமத்துவம்?',
        selectedOptionId: 'opt-a',
        correctOptionId: 'opt-a',
        correct: true,
        attempted: true,
        marksAwarded: '1.50',
        explanationEn: 'Article 14.',
        explanationTa: 'பிரிவு 14.',
        options: [
          { id: 'opt-a', label: 'A', textEn: 'Article 14', textTa: null },
          { id: 'opt-b', label: 'B', textEn: 'Article 19', textTa: null },
        ],
        mediaAttachments: [],
      },
      {
        questionId: 'q-2',
        orderIndex: 2,
        sectionId: 'sec-1',
        sectionTitle: 'Polity',
        subject: 'Indian Polity',
        topic: 'Rights',
        difficulty: 'moderate',
        textEn: 'Right to Education article?',
        textTa: null,
        selectedOptionId: 'opt-b',
        correctOptionId: 'opt-a',
        correct: false,
        attempted: true,
        marksAwarded: '-0.50',
        explanationEn: 'Article 21A.',
        explanationTa: null,
        options: [],
        mediaAttachments: [],
      },
      {
        questionId: 'q-3',
        orderIndex: 3,
        sectionId: 'sec-1',
        sectionTitle: 'Polity',
        subject: 'Indian Polity',
        topic: 'DPSP',
        difficulty: 'hard',
        textEn: 'Uniform Civil Code article?',
        textTa: null,
        selectedOptionId: null,
        correctOptionId: 'opt-a',
        correct: false,
        attempted: false,
        marksAwarded: '0.00',
        explanationEn: 'Article 44.',
        explanationTa: null,
        options: [],
        mediaAttachments: [],
      },
    ],
    submittedAt: '2026-12-20T12:00:00Z',
    ...overrides,
  };
}

describe('Phase 7C: Anonymous CBT Attempt Credentials & Isolation', () => {
  it('stores minimum attempt session fields in sessionStorage and isolates from admin JWT', () => {
    const storage = makeMemoryStorage();
    const store = createAttemptCredentialStore(() => storage);
    store.saveAttemptSession({
      attemptId: 'att-100',
      mockTestId: 'mt-1',
      slug: 'tnpsc-polity-mock-1',
      attemptToken: 'secret-attempt-tok-1',
      mode: 'timed',
      deadlineAt: '2026-12-20T12:30:00Z',
    });

    const loaded = store.getAttemptSession('att-100');
    assert.ok(loaded);
    assert.equal(loaded.attemptToken, 'secret-attempt-tok-1');
    assert.equal(store.getLatestAttemptForSlug('tnpsc-polity-mock-1')?.attemptId, 'att-100');

    store.removeAttemptSession('att-100');
    assert.equal(store.getAttemptSession('att-100'), null);
  });

  it('sends X-Attempt-Token without admin Authorization header on public attempt endpoints', async () => {
    const seen: Array<{ url: string; auth: string | null; attemptToken: string | null }> = [];
    const client = new ApiClient({
      baseUrl: 'https://api.example.test/api/v1',
      getAccessToken: () => 'admin-jwt-should-not-leak',
      fetchImpl: async (input, init) => {
        const headers = new Headers(init?.headers);
        seen.push({
          url: String(input),
          auth: headers.get('Authorization'),
          attemptToken: headers.get(ATTEMPT_TOKEN_HEADER),
        });
        if (String(input).endsWith('/attempts/att-1/result')) {
          return jsonResponse(makeResultDto());
        }
        return jsonResponse({
          attempt: {
            id: 'att-1',
            mockTestId: 'mt-1',
            testVersionId: 'ver-1',
            mode: 'timed',
            language: 'bilingual',
            startedAt: '2026-12-20T11:45:00Z',
            deadlineAt: '2026-12-20T12:00:00Z',
            submittedAt: null,
            submissionReason: null,
            questionOrder: ['q-1'],
            responses: {},
          },
          test: makePublicTestDto(),
          questions: [],
        });
      },
    });

    const api = createPublicCbtApi(client, new ScopedContentCache(10_000));
    await api.resumeAttempt('att-1', 'tok-xyz');
    const result = await api.getResult('att-1', 'tok-xyz');

    assert.equal(seen.length, 2);
    for (const req of seen) {
      assert.equal(req.auth, null, 'admin JWT must never be attached to public CBT calls');
      assert.equal(req.attemptToken, 'tok-xyz');
      assert.equal(req.url.includes('tok-xyz'), false, 'attemptToken must never appear in URL');
    }
    assert.equal(result.incorrectCount, 1);
    assert.equal(result.completedAt, '2026-12-20T12:00:00Z');
  });
});

describe('Phase 7C: DTO Mapping, Option Ordering, Timer & Review Restrictions', () => {
  it('maps TestResultResponse BigDecimal strings, wrongCount, submittedAt, marksAwarded, and derived outcome', () => {
    const mapped = mapTestResult(makeResultDto());
    assert.equal(mapped.incorrectCount, 1);
    assert.equal(mapped.completedAt, '2026-12-20T12:00:00Z');
    assert.equal(mapped.finalScore, 1);
    assert.equal(mapped.maxMarks, 4.5);
    assert.equal(mapped.negativeMarksDeducted, 0.5);
    assert.equal(mapped.accuracyPercent, 50);

    assert.equal(mapped.reviewedQuestions[0].questionNumber, 1);
    assert.equal(mapped.reviewedQuestions[0].outcome, 'correct');
    assert.equal(mapped.reviewedQuestions[0].marksEarned, 1.5);

    assert.equal(mapped.reviewedQuestions[1].outcome, 'incorrect');
    assert.equal(mapped.reviewedQuestions[1].marksEarned, -0.5);

    assert.equal(mapped.reviewedQuestions[2].outcome, 'unattempted');
    assert.equal(mapped.reviewedQuestions[2].marksEarned, 0);
    assert.equal(deriveReviewOutcome({ attempted: false, correct: true }), 'unattempted');
  });

  it('hides reviewedQuestions when answerReviewAllowed is false', () => {
    const mapped = mapTestResult(makeResultDto({ answerReviewAllowed: false }));
    assert.equal(mapped.answerReviewAllowed, false);
    assert.deepEqual(mapped.reviewedQuestions, []);
  });

  it('maps DailyPracticeCheckResponse.correct to isCorrect and normalizes PublicMockTest decimals', () => {
    const checked = mapDailyPracticeCheck({
      questionId: 'q-9',
      selectedOptionId: 'opt-a',
      correctOptionId: 'opt-a',
      correct: true,
      explanationEn: 'Right!',
      explanationTa: null,
    });
    assert.equal(checked.isCorrect, true);

    const test = mapPublicMockTest(makePublicTestDto());
    assert.equal(test.marksPerCorrect, 1.5);
    assert.equal(test.negativeMarkPerWrong, 0.5);
    assert.equal(test.totalMarks, 3);
  });

  it('orders options strictly by server-provided optionOrder and computes remaining time from deadlineAt', () => {
    const ordered = orderQuestionOptions(
      {
        options: [
          { id: 'opt-a', label: 'A', textEn: 'Alpha' },
          { id: 'opt-b', label: 'B', textEn: 'Beta' },
          { id: 'opt-c', label: 'C', textEn: 'Gamma' },
        ],
      },
      {
        responses: {
          'q-1': {
            questionId: 'q-1',
            selectedOptionId: null,
            status: 'not_answered',
            timeSpentSeconds: 0,
            optionOrder: ['opt-c', 'opt-a', 'opt-b'],
          },
        },
      },
      'q-1'
    );
    assert.deepEqual(
      ordered.map((o) => o.id),
      ['opt-c', 'opt-a', 'opt-b']
    );

    const now = Date.parse('2026-12-20T12:00:00Z');
    assert.equal(computeRemainingSecondsFromDeadline('2026-12-20T12:02:30Z', now), 150);
    assert.equal(computeRemainingSecondsFromDeadline('2026-12-20T11:59:00Z', now), 0);
    assert.equal(computeRemainingSecondsFromDeadline(null, now), null);
  });
});

describe('Phase 7C: Sequenced Response Sync Queue & Conflict Handling', () => {
  it('coalesces rapid updates so latest selection wins and stale errors never overwrite newer saves', async () => {
    const sent: Array<string | null | undefined> = [];
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const queue = createResponseSyncQueue(async (_qId, payload) => {
      sent.push(payload.selectedOptionId);
      if (sent.length === 1) {
        await firstGate;
        throw new Error('Transient error on stale request');
      }
    });

    const seq1 = queue.enqueue('q-1', { selectedOptionId: 'opt-a', status: 'answered', timeSpentSeconds: 1 });
    const seq2 = queue.enqueue('q-1', { selectedOptionId: 'opt-b', status: 'answered', timeSpentSeconds: 2 });
    const seq3 = queue.enqueue('q-1', { selectedOptionId: 'opt-c', status: 'answered', timeSpentSeconds: 3 });

    assert.equal(queue.isLatestSeq('q-1', seq1), false);
    assert.equal(queue.isLatestSeq('q-1', seq2), false);
    assert.equal(queue.isLatestSeq('q-1', seq3), true);

    releaseFirst();
    await queue.flushAll();

    // First sent opt-a; queued updates coalesced straight to latest opt-c.
    assert.deepEqual(sent, ['opt-a', 'opt-c']);
    assert.deepEqual(queue.getSnapshot().failedQuestionIds, []);
  });

  it('triggers onAttemptLocked when backend returns HTTP 409', async () => {
    let lockedCount = 0;
    const queue = createResponseSyncQueue(
      async () => {
        throw new ApiError({
          status: 409,
          code: 'CONFLICT',
          message: 'Attempt already submitted',
        });
      },
      (err) => err instanceof ApiError && err.status === 409,
      { onAttemptLocked: () => { lockedCount += 1; } }
    );

    queue.enqueue('q-1', { selectedOptionId: 'opt-a', status: 'answered', timeSpentSeconds: 5 });
    await queue.flushAll();
    assert.equal(lockedCount, 1);
  });
});

describe('Phase 7C: Admin Question Bank, Mock Tests, PDF Import & Analytics', () => {
  it('never retries failing non-idempotent admin mutations and sends real FormData on PDF upload', async () => {
    let postCalls = 0;
    let capturedBody: BodyInit | null | undefined = null;

    const client = new ApiClient({
      baseUrl: 'https://api.example.test/api/v1',
      getAccessToken: () => 'admin-jwt',
      getCsrfToken: () => 'csrf-tok',
      fetchImpl: async (input, init) => {
        const url = String(input);
        if (init?.method === 'POST' && url.endsWith('/admin/questions')) {
          postCalls += 1;
          return jsonResponse({ error: 'Server error' }, 500);
        }
        if (init?.method === 'POST' && url.endsWith('/admin/pdf-imports')) {
          capturedBody = init.body;
          const job: PdfImportJobResponse = {
            id: 'job-1',
            fileName: 'paper.pdf',
            fileSizeMb: '1.25',
            fileSizeBytes: 1310720,
            totalPages: 4,
            processedPages: 0,
            ocrPages: [],
            ocrPageDetails: [],
            ocrAttempted: false,
            ocrAvailable: true,
            examinationId: 'exam-1',
            subject: 'Polity',
            language: 'bilingual',
            copyrightAcknowledged: true,
            status: 'uploading',
            retryCount: 0,
            fileAvailable: true,
            extractedQuestions: [],
            createdAt: '2026-12-20T12:00:00Z',
          };
          return jsonResponse(job, 202);
        }
        if (url.includes('/admin/mock-tests/analytics')) {
          const analytics: MockTestAnalyticsResponse = {
            totalAttempts: 10,
            completedAttempts: 8,
            incompleteAttempts: 2,
            averageScore: '12.50',
            averageAccuracyPercent: '62.50',
            averageTimeTakenSeconds: 420.5,
            openIssueReports: 1,
            testBreakdown: [],
            versionBreakdown: [],
            sectionBreakdown: [],
            subjectBreakdown: [],
            questionBreakdown: [],
          };
          return jsonResponse(analytics);
        }
        return jsonResponse({});
      },
    });

    const admin = createAdminCbtApi(
      client,
      new ScopedContentCache(10_000),
      new ScopedContentCache(10_000)
    );

    await assert.rejects(() =>
      admin.createQuestion({
        subject: 'Polity',
        difficulty: 'easy',
        language: 'en',
        textEn: 'Sample question stem for retry test',
        options: [
          { id: 'a', label: 'A', textEn: 'One' },
          { id: 'b', label: 'B', textEn: 'Two' },
        ],
        correctOptionId: 'a',
        marks: 1,
        negativeMarks: 0,
      })
    );
    assert.equal(postCalls, 1, 'POST mutations must never auto-retry');

    const pdfFile = new File(['%PDF-1.4'], 'paper.pdf', { type: 'application/pdf' });
    const uploaded = await admin.uploadPdf({
      file: pdfFile,
      examinationId: 'exam-1',
      subject: 'Polity',
      language: 'bilingual',
      copyrightAcknowledged: true,
    });
    assert.equal(uploaded.fileSizeMb, 1.25);
    assert.ok(capturedBody instanceof FormData);
    assert.equal((capturedBody as FormData).get('examinationId'), 'exam-1');
    assert.equal((capturedBody as FormData).get('copyrightAcknowledged'), 'true');

    const analytics = await admin.getAnalytics();
    assert.equal(analytics.averageScore, 12.5);
    assert.equal(analytics.averageAccuracyPercent, 62.5);
    assert.equal(analytics.openIssueReports, 1);

    assert.equal(isPdfJobTerminal('uploading'), false);
    assert.equal(isPdfJobTerminal('extracting'), false);
    assert.equal(isPdfJobTerminal('ready_for_verification'), true);
    assert.equal(isPdfJobTerminal('completed'), true);
    assert.equal(isPdfJobTerminal('failed'), true);
    assert.equal(isPdfJobTerminal('cancelled'), true);
  });
});
