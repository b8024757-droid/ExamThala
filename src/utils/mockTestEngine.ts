import type {
  AttemptResponse,
  MockTest,
  PdfImportJob,
  PublicQuestionPayload,
  Question,
  ReviewedQuestionItem,
  SectionPerformance,
  SubjectPerformance,
  TestAttempt,
  TestResult,
  TestVersion,
} from '@/types/models';

export interface MockTestValidationReport {
  isValidToPublish: boolean;
  totalQuestions: number;
  verifiedQuestions: number;
  missingAnswersCount: number;
  incompleteQuestionsCount: number;
  extractionErrorsCount: number;
  duplicateWarningsCount: number;
  blockingReasons: string[];
  warnings: string[];
}

export function getVersionQuestionIds(version: TestVersion): string[] {
  return version.sections.flatMap((sec) => sec.questionIds);
}

export function validateMockTestForPublication(
  mockTest: MockTest,
  version: TestVersion,
  allQuestions: Question[],
  pdfJobs: PdfImportJob[]
): MockTestValidationReport {
  const qIds = getVersionQuestionIds(version);
  const questionMap = new Map(allQuestions.map((q) => [q.id, q]));

  let verifiedQuestions = 0;
  let missingAnswersCount = 0;
  let incompleteQuestionsCount = 0;
  let extractionErrorsCount = 0;
  let duplicateWarningsCount = 0;

  const blockingReasons: string[] = [];
  const warnings: string[] = [];

  if (!mockTest.title.trim() || !mockTest.slug.trim()) {
    blockingReasons.push('Mock test title and URL slug are required.');
  }

  if (qIds.length === 0) {
    blockingReasons.push('At least one question must be added to a section before publication.');
  }

  if (version.timedModeSupported && (!version.durationMinutes || version.durationMinutes <= 0)) {
    blockingReasons.push('Duration must be greater than 0 minutes when timed mode is enabled.');
  }

  if (!version.timedModeSupported && !version.untimedModeSupported) {
    blockingReasons.push('At least one attempt mode (Timed or Untimed) must be enabled.');
  }

  if (!version.marksPerCorrect || version.marksPerCorrect <= 0) {
    blockingReasons.push('Marks per correct answer must be greater than 0.');
  }

  if (version.negativeMarkPerWrong < 0) {
    blockingReasons.push('Negative marks cannot be negative.');
  }

  for (const qId of qIds) {
    const q = questionMap.get(qId);
    if (!q) {
      incompleteQuestionsCount++;
      continue;
    }

    const validOptions = q.options.filter((opt) => opt.textEn.trim().length > 0);
    const hasValidOptionId =
      q.correctOptionId !== null && q.options.some((opt) => opt.id === q.correctOptionId);

    if (!q.textEn.trim() || validOptions.length < 2) {
      incompleteQuestionsCount++;
    }

    if (!q.correctOptionId || !hasValidOptionId) {
      missingAnswersCount++;
    }

    if (q.verificationStatus === 'extraction_error' || q.extractionWarning) {
      extractionErrorsCount++;
    }

    if (q.duplicateSimilarityPercent && q.duplicateSimilarityPercent >= 75) {
      duplicateWarningsCount++;
    }

    if (
      q.verificationStatus === 'verified' &&
      hasValidOptionId &&
      q.textEn.trim().length > 0 &&
      validOptions.length >= 2 &&
      !q.extractionWarning
    ) {
      verifiedQuestions++;
    }
  }

  const unresolvedPdfJobs = pdfJobs.filter(
    (job) =>
      job.examinationId === mockTest.examinationId &&
      job.status === 'failed'
  );
  if (unresolvedPdfJobs.length > 0) {
    warnings.push(`${unresolvedPdfJobs.length} failed PDF import job(s) exist for this examination.`);
  }

  if (missingAnswersCount > 0) {
    blockingReasons.push(
      `${missingAnswersCount} question(s) are missing a manually assigned correct answer.`
    );
  }

  if (incompleteQuestionsCount > 0) {
    blockingReasons.push(
      `${incompleteQuestionsCount} question(s) have incomplete text or fewer than 2 valid options.`
    );
  }

  if (extractionErrorsCount > 0) {
    blockingReasons.push(
      `${extractionErrorsCount} PDF extraction warning(s)/error(s) must be verified and cleared.`
    );
  }

  if (verifiedQuestions < qIds.length && qIds.length > 0) {
    blockingReasons.push(
      `Only ${verifiedQuestions} of ${qIds.length} questions are marked as verified.`
    );
  }

  if (duplicateWarningsCount > 0) {
    blockingReasons.push(
      `${duplicateWarningsCount} potential duplicate question warning(s) require editorial review or dismissal.`
    );
  }

  return {
    isValidToPublish: blockingReasons.length === 0,
    totalQuestions: qIds.length,
    verifiedQuestions,
    missingAnswersCount,
    incompleteQuestionsCount,
    extractionErrorsCount,
    duplicateWarningsCount,
    blockingReasons,
    warnings,
  };
}

/**
 * Produces a public-safe question payload for active attempts.
 * Strips correctOptionId and answer explanations so active exam UI never holds answer keys.
 */
export function stripAnswerKeysForPublicAttempt(
  question: Question,
  sectionId: string
): PublicQuestionPayload {
  return {
    id: question.id,
    sectionId,
    subject: question.subject,
    topic: question.topic,
    difficulty: question.difficulty,
    language: question.language,
    textEn: question.textEn,
    textTa: question.textTa,
    options: question.options.map((opt) => ({
      id: opt.id,
      label: opt.label,
      textEn: opt.textEn,
      textTa: opt.textTa,
    })),
    marks: question.marks,
    negativeMarks: question.negativeMarks,
    media: question.media,
  };
}

/**
 * Evaluates a submitted TestAttempt using stable question IDs and option IDs,
 * independent of question or option shuffling.
 * NOTE: In production, authoritative scoring & answer key storage MUST run server-side.
 */
export function evaluateTestAttempt(
  mockTest: MockTest,
  version: TestVersion,
  attempt: TestAttempt,
  allQuestions: Question[]
): TestResult {
  const questionMap = new Map(allQuestions.map((q) => [q.id, q]));

  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;
  let negativeMarksDeducted = 0;
  let finalScore = 0;
  let maxMarks = 0;

  const sectionStats = new Map<
    string,
    {
      sectionTitle: string;
      total: number;
      correct: number;
      incorrect: number;
      unattempted: number;
      score: number;
      maxMarks: number;
    }
  >();

  const subjectStats = new Map<
    string,
    { total: number; correct: number; incorrect: number; unattempted: number }
  >();

  for (const sec of version.sections) {
    sectionStats.set(sec.id, {
      sectionTitle: sec.title,
      total: 0,
      correct: 0,
      incorrect: 0,
      unattempted: 0,
      score: 0,
      maxMarks: 0,
    });
  }

  const reviewedQuestions: ReviewedQuestionItem[] = [];

  attempt.questionOrder.forEach((qId, idx) => {
    const q = questionMap.get(qId);
    if (!q || !q.correctOptionId) return;

    const section =
      version.sections.find((s) => s.questionIds.includes(qId)) || version.sections[0];
    const secEntry = section ? sectionStats.get(section.id) : undefined;
    const subEntry = subjectStats.get(q.subject) || {
      total: 0,
      correct: 0,
      incorrect: 0,
      unattempted: 0,
    };

    const qMarks = version.marksPerCorrect || q.marks;
    const qNeg = version.negativeMarkPerWrong;
    maxMarks += qMarks;

    const resp: AttemptResponse | undefined = attempt.responses[qId];
    const selectedId = resp?.selectedOptionId ?? null;

    let outcome: 'correct' | 'incorrect' | 'unattempted' = 'unattempted';
    let marksEarned = 0;

    if (!selectedId) {
      unattemptedCount++;
      outcome = 'unattempted';
      if (secEntry) secEntry.unattempted++;
      subEntry.unattempted++;
    } else if (selectedId === q.correctOptionId) {
      correctCount++;
      marksEarned = qMarks;
      finalScore += qMarks;
      outcome = 'correct';
      if (secEntry) {
        secEntry.correct++;
        secEntry.score += qMarks;
      }
      subEntry.correct++;
    } else {
      incorrectCount++;
      marksEarned = -qNeg;
      negativeMarksDeducted += qNeg;
      finalScore -= qNeg;
      outcome = 'incorrect';
      if (secEntry) {
        secEntry.incorrect++;
        secEntry.score -= qNeg;
      }
      subEntry.incorrect++;
    }

    if (secEntry) {
      secEntry.total++;
      secEntry.maxMarks += qMarks;
    }
    subEntry.total++;
    subjectStats.set(q.subject, subEntry);

    // Order options according to what student saw if shuffled, and relabel A-E to match attempt view
    const optionLabels = ['A', 'B', 'C', 'D', 'E'];
    const orderedOptions =
      resp?.optionOrder && resp.optionOrder.length === q.options.length
        ? resp.optionOrder
            .map((optId) => q.options.find((o) => o.id === optId))
            .filter((o): o is NonNullable<typeof o> => Boolean(o))
            .map((opt, optIdx) => ({
              ...opt,
              label: optionLabels[optIdx] || opt.label,
            }))
        : q.options;

    reviewedQuestions.push({
      questionId: q.id,
      questionNumber: idx + 1,
      sectionId: section?.id || 'default',
      subject: q.subject,
      topic: q.topic,
      textEn: q.textEn,
      textTa: q.textTa,
      options: orderedOptions,
      selectedOptionId: selectedId,
      correctOptionId: q.correctOptionId,
      explanationEn: q.explanationEn,
      marksEarned: Number(marksEarned.toFixed(2)),
      outcome,
    });
  });

  const attemptedTotal = correctCount + incorrectCount;
  const accuracyPercent =
    attemptedTotal > 0 ? Number(((correctCount / attemptedTotal) * 100).toFixed(1)) : 0;

  const sectionBreakdown: SectionPerformance[] = Array.from(sectionStats.entries()).map(
    ([sectionId, s]) => {
      const att = s.correct + s.incorrect;
      return {
        sectionId,
        sectionTitle: s.sectionTitle,
        totalQuestions: s.total,
        correctCount: s.correct,
        incorrectCount: s.incorrect,
        unattemptedCount: s.unattempted,
        accuracyPercent: att > 0 ? Number(((s.correct / att) * 100).toFixed(1)) : 0,
        score: Number(s.score.toFixed(2)),
        maxMarks: Number(s.maxMarks.toFixed(2)),
      };
    }
  );

  const subjectBreakdown: SubjectPerformance[] = Array.from(subjectStats.entries()).map(
    ([subject, s]) => {
      const att = s.correct + s.incorrect;
      return {
        subject,
        totalQuestions: s.total,
        correctCount: s.correct,
        incorrectCount: s.incorrect,
        unattemptedCount: s.unattempted,
        accuracyPercent: att > 0 ? Number(((s.correct / att) * 100).toFixed(1)) : 0,
      };
    }
  );

  const weakSubjects = subjectBreakdown
    .filter((s) => s.accuracyPercent < 70 || s.unattemptedCount === s.totalQuestions)
    .map((s) => s.subject);

  const startedMs = new Date(attempt.startedAt).getTime();
  const submittedMs = attempt.submittedAt ? new Date(attempt.submittedAt).getTime() : Date.now();
  const timeTakenSeconds = Math.max(1, Math.round((submittedMs - startedMs) / 1000));

  return {
    attemptId: attempt.id,
    mockTestId: mockTest.id,
    testVersionId: version.id,
    mode: attempt.mode,
    completedAt: attempt.submittedAt || new Date().toISOString(),
    timeTakenSeconds,
    totalQuestions: attempt.questionOrder.length,
    correctCount,
    incorrectCount,
    unattemptedCount,
    negativeMarksDeducted: Number(negativeMarksDeducted.toFixed(2)),
    finalScore: Number(finalScore.toFixed(2)),
    maxMarks: Number(maxMarks.toFixed(2)),
    accuracyPercent,
    sectionBreakdown,
    subjectBreakdown,
    weakSubjects,
    reviewedQuestions,
  };
}
