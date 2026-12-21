// ============================================================================
// Phase 7C Explicit DTO Mappers & Normalization Helpers
// - Normalizes BigDecimal values serialized as either JSON number or string.
// - Explicitly maps backend DTO field names that differ from UI terminology:
//     TestResultResponse.wrongCount      -> incorrectCount
//     TestResultResponse.submittedAt     -> completedAt
//     ReviewedQuestionItemDto.marksAwarded -> marksEarned
//     ReviewedQuestionItemDto (attempted + correct) -> outcome
//     ReviewedQuestionItemDto.orderIndex -> questionNumber (backend sends 1-based)
//     DailyPracticeCheckResponse.correct -> isCorrect
//     QuestionIssueReportResponse.details -> details
// - Pure TypeScript module (Node 22 compatible for unit testing).
// ============================================================================

import type {
  AnswerOptionDto,
  AttemptMode,
  BigDecimalValue,
  DailyPracticeCheckResponse,
  MockTestAnalyticsResponse,
  MockTestResponse,
  PdfImportJobProgressResponse,
  PdfImportJobResponse,
  PdfImportStatus,
  PublicMockTestResponse,
  PublicQuestionPayloadResponse,
  QuestionIssueReportResponse,
  QuestionMediaAttachmentDto,
  QuestionResponse,
  ReviewedQuestionItemDto,
  SectionPerformanceDto,
  SubjectPerformanceDto,
  TestAttemptDto,
  TestResultResponse,
} from '../types/cbtApi.ts';

export function toDecimal(value: BigDecimalValue | null | undefined, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return fallback;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function isPdfJobTerminal(status: PdfImportStatus | string | null | undefined): boolean {
  return (
    status === 'ready_for_verification' ||
    status === 'completed' ||
    status === 'failed' ||
    status === 'cancelled'
  );
}

export interface NormalizedPublicMockTest
  extends Omit<PublicMockTestResponse, 'marksPerCorrect' | 'negativeMarkPerWrong' | 'totalMarks'> {
  marksPerCorrect: number;
  negativeMarkPerWrong: number;
  totalMarks: number;
}

export function mapPublicMockTest(dto: PublicMockTestResponse): NormalizedPublicMockTest {
  return {
    ...dto,
    marksPerCorrect: toDecimal(dto.marksPerCorrect, 1),
    negativeMarkPerWrong: toDecimal(dto.negativeMarkPerWrong, 0),
    totalMarks: toDecimal(dto.totalMarks, dto.questionCount),
    sections: Array.isArray(dto.sections) ? dto.sections : [],
  };
}

export interface NormalizedPublicQuestion
  extends Omit<PublicQuestionPayloadResponse, 'marks' | 'negativeMarks'> {
  marks: number;
  negativeMarks: number;
  options: AnswerOptionDto[];
}

export function mapPublicQuestion(dto: PublicQuestionPayloadResponse): NormalizedPublicQuestion {
  return {
    ...dto,
    marks: toDecimal(dto.marks, 1),
    negativeMarks: toDecimal(dto.negativeMarks, 0),
    options: Array.isArray(dto.options) ? dto.options : [],
  };
}

/**
 * Orders a question's options strictly using the server-provided optionOrder
 * when available, falling back to the server-returned options array order.
 * Never invents client-side shuffling.
 */
export function orderQuestionOptions(
  question: Pick<PublicQuestionPayloadResponse, 'options'>,
  attempt?: Pick<TestAttemptDto, 'responses'> | null,
  questionId?: string
): AnswerOptionDto[] {
  const options = Array.isArray(question.options) ? question.options : [];
  const qId = questionId;
  const optionOrder = qId ? attempt?.responses?.[qId]?.optionOrder : undefined;
  if (!optionOrder || optionOrder.length === 0) {
    return options;
  }
  const byId = new Map<string, AnswerOptionDto>();
  for (const opt of options) {
    byId.set(opt.id, opt);
  }
  const ordered: AnswerOptionDto[] = [];
  for (const id of optionOrder) {
    const match = byId.get(id);
    if (match) {
      ordered.push(match);
      byId.delete(id);
    }
  }
  for (const remaining of byId.values()) {
    ordered.push(remaining);
  }
  const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
  return ordered.map((opt, idx) => ({
    ...opt,
    label: opt.label || labels[idx] || String(idx + 1),
  }));
}

export interface NormalizedSectionPerformance {
  sectionId: string;
  title: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  score: number;
  maxMarks: number;
  accuracyPercent: number;
}

export interface NormalizedSubjectPerformance {
  subject: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  accuracyPercent: number;
}

export type ReviewOutcome = 'correct' | 'incorrect' | 'unattempted';

export interface NormalizedReviewedQuestion {
  questionId: string;
  questionNumber: number;
  sectionId: string | null;
  sectionTitle: string;
  subject: string;
  topic: string;
  difficulty: string;
  textEn: string;
  textTa: string;
  selectedOptionId: string | null;
  correctOptionId: string | null;
  correct: boolean;
  attempted: boolean;
  outcome: ReviewOutcome;
  marksEarned: number;
  explanationEn: string;
  explanationTa: string;
  options: AnswerOptionDto[];
  mediaAttachments: QuestionMediaAttachmentDto[];
}

export interface NormalizedTestResult {
  id: string;
  attemptId: string;
  mockTestId: string;
  testVersionId: string;
  testTitle: string;
  mode: AttemptMode;
  submissionReason: string | null;
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  incorrectCount: number; // Mapped from backend wrongCount
  unattemptedCount: number;
  negativeMarksDeducted: number;
  marksEarned: number;
  finalScore: number;
  maxMarks: number;
  accuracyPercent: number;
  timeTakenSeconds: number;
  sectionBreakdown: NormalizedSectionPerformance[];
  subjectBreakdown: NormalizedSubjectPerformance[];
  weakSubjects: string[];
  answerReviewAllowed: boolean;
  reviewedQuestions: NormalizedReviewedQuestion[];
  completedAt: string; // Mapped from backend submittedAt
}

export function deriveReviewOutcome(item: Pick<ReviewedQuestionItemDto, 'attempted' | 'correct'>): ReviewOutcome {
  if (!item.attempted) return 'unattempted';
  return item.correct ? 'correct' : 'incorrect';
}

export function mapSectionPerformance(dto: SectionPerformanceDto): NormalizedSectionPerformance {
  return {
    sectionId: dto.sectionId,
    title: dto.title,
    totalQuestions: dto.totalQuestions,
    correctCount: dto.correctCount,
    incorrectCount: dto.incorrectCount,
    unattemptedCount: dto.unattemptedCount,
    score: toDecimal(dto.score, 0),
    maxMarks: toDecimal(dto.maxMarks, 0),
    accuracyPercent: toDecimal(dto.accuracyPercent, 0),
  };
}

export function mapSubjectPerformance(dto: SubjectPerformanceDto): NormalizedSubjectPerformance {
  return {
    subject: dto.subject,
    totalQuestions: dto.totalQuestions,
    correctCount: dto.correctCount,
    incorrectCount: dto.incorrectCount,
    unattemptedCount: dto.unattemptedCount,
    accuracyPercent: toDecimal(dto.accuracyPercent, 0),
  };
}

export function mapReviewedQuestion(dto: ReviewedQuestionItemDto, fallbackIndex: number): NormalizedReviewedQuestion {
  const questionNumber =
    typeof dto.orderIndex === 'number' && dto.orderIndex > 0 ? dto.orderIndex : fallbackIndex + 1;
  return {
    questionId: dto.questionId,
    questionNumber,
    sectionId: dto.sectionId ?? null,
    sectionTitle: dto.sectionTitle ?? '',
    subject: dto.subject,
    topic: dto.topic ?? '',
    difficulty: dto.difficulty ?? '',
    textEn: dto.textEn,
    textTa: dto.textTa ?? '',
    selectedOptionId: dto.selectedOptionId ?? null,
    correctOptionId: dto.correctOptionId ?? null,
    correct: Boolean(dto.correct),
    attempted: Boolean(dto.attempted),
    outcome: deriveReviewOutcome(dto),
    marksEarned: toDecimal(dto.marksAwarded, 0),
    explanationEn: dto.explanationEn ?? '',
    explanationTa: dto.explanationTa ?? '',
    options: Array.isArray(dto.options) ? dto.options : [],
    mediaAttachments: Array.isArray(dto.mediaAttachments) ? dto.mediaAttachments : [],
  };
}

export function mapTestResult(dto: TestResultResponse): NormalizedTestResult {
  const answerReviewAllowed = Boolean(dto.answerReviewAllowed);
  const rawReviewed = Array.isArray(dto.reviewedQuestions) ? dto.reviewedQuestions : [];
  return {
    id: dto.id,
    attemptId: dto.attemptId,
    mockTestId: dto.mockTestId,
    testVersionId: dto.testVersionId,
    testTitle: dto.testTitle,
    mode: dto.mode,
    submissionReason: dto.submissionReason ?? null,
    totalQuestions: dto.totalQuestions,
    attemptedCount: dto.attemptedCount,
    correctCount: dto.correctCount,
    incorrectCount: dto.wrongCount,
    unattemptedCount: dto.unattemptedCount,
    negativeMarksDeducted: toDecimal(dto.negativeMarksDeducted, 0),
    marksEarned: toDecimal(dto.marksEarned, 0),
    finalScore: toDecimal(dto.finalScore, 0),
    maxMarks: toDecimal(dto.maxMarks, 0),
    accuracyPercent: toDecimal(dto.accuracyPercent, 0),
    timeTakenSeconds: dto.timeTakenSeconds,
    sectionBreakdown: (dto.sectionBreakdown ?? []).map(mapSectionPerformance),
    subjectBreakdown: (dto.subjectBreakdown ?? []).map(mapSubjectPerformance),
    weakSubjects: Array.isArray(dto.weakSubjects) ? dto.weakSubjects : [],
    answerReviewAllowed,
    reviewedQuestions: answerReviewAllowed
      ? rawReviewed.map((item, idx) => mapReviewedQuestion(item, idx))
      : [],
    completedAt: dto.submittedAt,
  };
}

export interface NormalizedDailyPracticeCheck {
  questionId: string;
  selectedOptionId: string;
  correctOptionId: string;
  isCorrect: boolean; // Mapped from backend correct
  explanationEn: string;
  explanationTa: string;
}

export function mapDailyPracticeCheck(
  dto: DailyPracticeCheckResponse
): NormalizedDailyPracticeCheck {
  return {
    questionId: dto.questionId,
    selectedOptionId: dto.selectedOptionId,
    correctOptionId: dto.correctOptionId,
    isCorrect: Boolean(dto.correct),
    explanationEn: dto.explanationEn ?? '',
    explanationTa: dto.explanationTa ?? '',
  };
}

export interface NormalizedAdminQuestion
  extends Omit<QuestionResponse, 'marks' | 'negativeMarks' | 'duplicateSimilarityPercent'> {
  marks: number;
  negativeMarks: number;
  duplicateSimilarityPercent: number | null;
}

export function mapAdminQuestion(dto: QuestionResponse): NormalizedAdminQuestion {
  return {
    ...dto,
    marks: toDecimal(dto.marks, 1),
    negativeMarks: toDecimal(dto.negativeMarks, 0),
    duplicateSimilarityPercent:
      dto.duplicateSimilarityPercent !== null && dto.duplicateSimilarityPercent !== undefined
        ? toDecimal(dto.duplicateSimilarityPercent, 0)
        : null,
    options: Array.isArray(dto.options) ? dto.options : [],
  };
}

export function mapIssueReport(dto: QuestionIssueReportResponse): QuestionIssueReportResponse {
  return {
    ...dto,
    details: dto.details ?? '',
    resolutionNote: dto.resolutionNote ?? null,
  };
}

export interface NormalizedMockTestVersion {
  id: string;
  mockTestId: string;
  versionNumber: string;
  editorialStatus: string;
  isLockedByAttempts: boolean;
  attemptCount: number;
  durationMinutes: number;
  timedModeSupported: boolean;
  untimedModeSupported: boolean;
  marksPerCorrect: number;
  negativeMarkPerWrong: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  allowReattempt: boolean;
  allowAnswerReview: boolean;
  scheduledPublishAt: string | null;
  availabilityStart: string | null;
  availabilityEnd: string | null;
  sections: MockTestResponse['versions'][number]['sections'];
  createdAt: string | null;
  publishedAt: string | null;
}

export interface NormalizedAdminMockTest extends Omit<MockTestResponse, 'versions'> {
  versions: NormalizedMockTestVersion[];
}

export function mapAdminMockTest(dto: MockTestResponse): NormalizedAdminMockTest {
  return {
    ...dto,
    versions: (dto.versions ?? []).map((v) => ({
      ...v,
      marksPerCorrect: toDecimal(v.marksPerCorrect, 1),
      negativeMarkPerWrong: toDecimal(v.negativeMarkPerWrong, 0),
      scheduledPublishAt: v.scheduledPublishAt ?? null,
      availabilityStart: v.availabilityStart ?? null,
      availabilityEnd: v.availabilityEnd ?? null,
      sections: Array.isArray(v.sections) ? v.sections : [],
      createdAt: v.createdAt ?? null,
      publishedAt: v.publishedAt ?? null,
    })),
  };
}

export interface NormalizedPdfImportJob extends Omit<PdfImportJobResponse, 'fileSizeMb'> {
  fileSizeMb: number;
}

export function mapPdfImportJob(dto: PdfImportJobResponse): NormalizedPdfImportJob {
  return {
    ...dto,
    fileSizeMb: toDecimal(dto.fileSizeMb, 0),
    ocrPages: Array.isArray(dto.ocrPages) ? dto.ocrPages : [],
    ocrPageDetails: Array.isArray(dto.ocrPageDetails) ? dto.ocrPageDetails : [],
    extractedQuestions: Array.isArray(dto.extractedQuestions) ? dto.extractedQuestions : [],
  };
}

export function mapPdfProgress(dto: PdfImportJobProgressResponse): PdfImportJobProgressResponse {
  return {
    ...dto,
    progressPercent: Math.max(0, Math.min(100, dto.progressPercent ?? 0)),
    ocrPageDetails: Array.isArray(dto.ocrPageDetails) ? dto.ocrPageDetails : [],
  };
}

export interface NormalizedMockTestAnalytics {
  totalAttempts: number;
  completedAttempts: number;
  incompleteAttempts: number;
  averageScore: number;
  averageAccuracyPercent: number;
  averageTimeTakenSeconds: number;
  openIssueReports: number;
  testBreakdown: Array<{
    mockTestId: string;
    title: string;
    testType: string;
    totalAttempts: number;
    completedAttempts: number;
    incompleteAttempts: number;
    averageScore: number;
    averageAccuracyPercent: number;
    maxMarks: number;
  }>;
  versionBreakdown: Array<{
    mockTestId: string;
    testVersionId: string;
    versionLabel: string;
    status: string;
    totalAttempts: number;
    completedAttempts: number;
    incompleteAttempts: number;
    averageScore: number;
    averageAccuracyPercent: number;
  }>;
  sectionBreakdown: Array<{
    mockTestId: string;
    sectionId: string;
    title: string;
    attemptsEvaluated: number;
    averageScore: number;
    maxMarks: number;
    averageAccuracyPercent: number;
  }>;
  subjectBreakdown: Array<{
    subject: string;
    attemptsEvaluated: number;
    totalQuestions: number;
    correctCount: number;
    wrongCount: number;
    unattemptedCount: number;
    accuracyPercent: number;
  }>;
  questionBreakdown: Array<{
    questionId: string;
    subject: string;
    topic: string;
    difficulty: string;
    attemptsEvaluated: number;
    attemptedCount: number;
    correctCount: number;
    wrongCount: number;
    unattemptedCount: number;
    accuracyPercent: number;
  }>;
}

export function mapMockTestAnalytics(dto: MockTestAnalyticsResponse): NormalizedMockTestAnalytics {
  return {
    totalAttempts: dto.totalAttempts ?? 0,
    completedAttempts: dto.completedAttempts ?? 0,
    incompleteAttempts: dto.incompleteAttempts ?? 0,
    averageScore: toDecimal(dto.averageScore, 0),
    averageAccuracyPercent: toDecimal(dto.averageAccuracyPercent, 0),
    averageTimeTakenSeconds: Number.isFinite(dto.averageTimeTakenSeconds)
      ? dto.averageTimeTakenSeconds
      : 0,
    openIssueReports: dto.openIssueReports ?? 0,
    testBreakdown: (dto.testBreakdown ?? []).map((row) => ({
      ...row,
      averageScore: toDecimal(row.averageScore, 0),
      averageAccuracyPercent: toDecimal(row.averageAccuracyPercent, 0),
      maxMarks: toDecimal(row.maxMarks, 0),
    })),
    versionBreakdown: (dto.versionBreakdown ?? []).map((row) => ({
      ...row,
      averageScore: toDecimal(row.averageScore, 0),
      averageAccuracyPercent: toDecimal(row.averageAccuracyPercent, 0),
    })),
    sectionBreakdown: (dto.sectionBreakdown ?? []).map((row) => ({
      ...row,
      averageScore: toDecimal(row.averageScore, 0),
      maxMarks: toDecimal(row.maxMarks, 0),
      averageAccuracyPercent: toDecimal(row.averageAccuracyPercent, 0),
    })),
    subjectBreakdown: (dto.subjectBreakdown ?? []).map((row) => ({
      ...row,
      accuracyPercent: toDecimal(row.accuracyPercent, 0),
    })),
    questionBreakdown: (dto.questionBreakdown ?? []).map((row) => ({
      ...row,
      topic: row.topic ?? '',
      accuracyPercent: toDecimal(row.accuracyPercent, 0),
    })),
  };
}

/**
 * Computes remaining seconds strictly from the server-provided deadlineAt ISO string.
 * Returns null for untimed attempts (no deadline).
 */
export function computeRemainingSecondsFromDeadline(
  deadlineAt: string | null | undefined,
  nowMs: number = Date.now()
): number | null {
  if (!deadlineAt) return null;
  const targetMs = Date.parse(deadlineAt);
  if (!Number.isFinite(targetMs)) return null;
  return Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}
