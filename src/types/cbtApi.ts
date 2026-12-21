// ============================================================================
// Phase 7C API DTO Types
// Strictly mirrors the authoritative Java Spring Boot DTOs under:
//   com.examthala.dto.cbt.*
//   com.examthala.dto.pdf.*
// Pure TypeScript module (Node 22 compatible).
// ============================================================================

export type BigDecimalValue = number | string;

export type AttemptMode = 'timed' | 'untimed';
export type QuestionLanguage = 'en' | 'ta' | 'bilingual';
export type QuestionDifficulty = 'easy' | 'moderate' | 'hard';
export type QuestionSource = 'manual' | 'pdf_import' | 'question_bank';
export type QuestionVerificationStatus =
  | 'verified'
  | 'missing_answer'
  | 'needs_review'
  | 'extraction_error';
export type QuestionNavStatus =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked_for_review'
  | 'answered_and_marked';
export type MockTestType =
  | 'full_length'
  | 'subject_wise'
  | 'topic_wise'
  | 'previous_year'
  | 'daily_practice'
  | 'current_affairs_quiz'
  | 'weekly_test';
export type IssueReportCategory =
  | 'Incorrect question'
  | 'Incorrect answer key'
  | 'Missing or incorrect options'
  | 'Translation error'
  | 'Missing image or diagram'
  | 'Other issue';
export type IssueReportStatus = 'open' | 'in_review' | 'resolved' | 'dismissed';
export type PdfImportStatus =
  | 'uploading'
  | 'extracting'
  | 'ready_for_verification'
  | 'failed'
  | 'cancelled'
  | 'completed';

export interface AnswerOptionDto {
  id: string;
  label: string;
  textEn: string;
  textTa?: string | null;
}

export interface QuestionMediaAttachmentDto {
  type: 'image' | 'diagram' | 'math' | 'table';
  label: string;
  content: string;
  tableHeaders?: string[] | null;
  tableRows?: string[][] | null;
}

// ----------------------------------------------------------------------------
// Public Mock Test & CBT Attempt DTOs
// ----------------------------------------------------------------------------

export interface PublicSectionSummaryDto {
  id: string;
  title: string;
  subject: string;
  questionCount: number;
}

export interface PublicMockTestResponse {
  id: string;
  slug: string;
  title: string;
  tamilTitle?: string | null;
  description?: string | null;
  examinationId?: string | null;
  subject?: string | null;
  topic?: string | null;
  difficulty: QuestionDifficulty;
  language: QuestionLanguage;
  testType: MockTestType;
  featured: boolean;
  publishedVersionId: string;
  versionNumber: string;
  questionCount: number;
  durationMinutes: number;
  timedModeSupported: boolean;
  untimedModeSupported: boolean;
  marksPerCorrect: BigDecimalValue;
  negativeMarkPerWrong: BigDecimalValue;
  totalMarks: BigDecimalValue;
  allowReattempt: boolean;
  allowAnswerReview: boolean;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  availabilityStart?: string | null;
  availabilityEnd?: string | null;
  sections: PublicSectionSummaryDto[];
  publishedAt?: string | null;
  updatedAt?: string | null;
}

export interface PublicQuestionPayloadResponse {
  id: string;
  sectionId?: string | null;
  subject: string;
  topic?: string | null;
  difficulty: QuestionDifficulty;
  language: QuestionLanguage;
  textEn: string;
  textTa?: string | null;
  options: AnswerOptionDto[];
  marks: BigDecimalValue;
  negativeMarks: BigDecimalValue;
  media?: QuestionMediaAttachmentDto | null;
}

export interface AttemptResponseDto {
  questionId: string;
  selectedOptionId?: string | null;
  status: QuestionNavStatus;
  timeSpentSeconds: number;
  optionOrder: string[];
  updatedAt?: string | null;
}

export interface TestAttemptDto {
  id: string;
  mockTestId: string;
  testVersionId: string;
  mode: AttemptMode;
  language: QuestionLanguage;
  startedAt: string;
  deadlineAt?: string | null;
  submittedAt?: string | null;
  submissionReason?: string | null;
  questionOrder: string[];
  responses: Record<string, AttemptResponseDto>;
}

export interface StartAttemptRequest {
  mode: AttemptMode;
  language: QuestionLanguage;
}

export interface StartAttemptResponse {
  attemptToken: string;
  attempt: TestAttemptDto;
  test: PublicMockTestResponse;
  questions: PublicQuestionPayloadResponse[];
}

export interface ResumeAttemptResponse {
  attempt: TestAttemptDto;
  test: PublicMockTestResponse;
  questions: PublicQuestionPayloadResponse[];
}

export interface SaveAttemptResponseRequest {
  selectedOptionId?: string | null;
  status: QuestionNavStatus;
  timeSpentSeconds?: number;
}

export interface SubmitAttemptRequest {
  reason?: string;
}

export interface SectionPerformanceDto {
  sectionId: string;
  title: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  score: BigDecimalValue;
  maxMarks: BigDecimalValue;
  accuracyPercent: BigDecimalValue;
}

export interface SubjectPerformanceDto {
  subject: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  accuracyPercent: BigDecimalValue;
}

export interface ReviewedQuestionItemDto {
  questionId: string;
  orderIndex: number; // Backend sends 1-based questionNumber
  sectionId?: string | null;
  sectionTitle?: string | null;
  subject: string;
  topic?: string | null;
  difficulty?: string | null;
  textEn: string;
  textTa?: string | null;
  selectedOptionId?: string | null;
  correctOptionId?: string | null;
  correct: boolean;
  attempted: boolean;
  marksAwarded: BigDecimalValue;
  explanationEn?: string | null;
  explanationTa?: string | null;
  options: AnswerOptionDto[];
  mediaAttachments?: QuestionMediaAttachmentDto[] | null;
}

export interface TestResultResponse {
  id: string;
  attemptId: string;
  mockTestId: string;
  testVersionId: string;
  testTitle: string;
  mode: AttemptMode;
  submissionReason?: string | null;
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  wrongCount: number;
  unattemptedCount: number;
  negativeMarksDeducted: BigDecimalValue;
  marksEarned: BigDecimalValue;
  finalScore: BigDecimalValue;
  maxMarks: BigDecimalValue;
  accuracyPercent: BigDecimalValue;
  timeTakenSeconds: number;
  sectionBreakdown: SectionPerformanceDto[];
  subjectBreakdown: SubjectPerformanceDto[];
  weakSubjects: string[];
  answerReviewAllowed: boolean;
  reviewedQuestions: ReviewedQuestionItemDto[];
  submittedAt: string;
}

export interface DailyPracticeCheckRequest {
  selectedOptionId: string;
}

export interface DailyPracticeCheckResponse {
  questionId: string;
  selectedOptionId: string;
  correctOptionId: string;
  correct: boolean;
  explanationEn?: string | null;
  explanationTa?: string | null;
}

export interface QuestionIssueReportRequest {
  questionId: string;
  mockTestId?: string | null;
  attemptId?: string | null;
  issueCategory: IssueReportCategory;
  description: string;
}

export interface QuestionIssueReportResponse {
  id: string;
  questionId: string;
  mockTestId?: string | null;
  testVersionId?: string | null;
  attemptId?: string | null;
  issueCategory: IssueReportCategory;
  details: string;
  status: IssueReportStatus;
  resolutionNote?: string | null;
  resolvedByUserId?: string | null;
  reportedAt: string;
  updatedAt?: string | null;
}

export interface UpdateIssueReportRequest {
  status: IssueReportStatus;
  resolutionNote?: string | null;
}

// ----------------------------------------------------------------------------
// Admin Question Bank & Mock Test Management DTOs
// ----------------------------------------------------------------------------

export interface QuestionRequest {
  examinationId?: string | null;
  subject: string;
  topic?: string | null;
  difficulty: QuestionDifficulty;
  language: QuestionLanguage;
  textEn: string;
  textTa?: string | null;
  options: AnswerOptionDto[];
  correctOptionId?: string | null;
  explanationEn?: string | null;
  explanationTa?: string | null;
  marks: number;
  negativeMarks: number;
  source?: QuestionSource;
  verificationStatus?: QuestionVerificationStatus;
  media?: QuestionMediaAttachmentDto | null;
}

export interface QuestionResponse {
  id: string;
  examinationId?: string | null;
  subject: string;
  topic?: string | null;
  difficulty: QuestionDifficulty;
  language: QuestionLanguage;
  textEn: string;
  textTa?: string | null;
  options: AnswerOptionDto[];
  correctOptionId?: string | null;
  explanationEn?: string | null;
  explanationTa?: string | null;
  marks: BigDecimalValue;
  negativeMarks: BigDecimalValue;
  source: QuestionSource;
  verificationStatus: QuestionVerificationStatus;
  sourcePdfJobId?: string | null;
  sourcePageNumber?: number | null;
  extractionWarning?: string | null;
  duplicateSimilarityPercent?: BigDecimalValue | null;
  archived: boolean;
  media?: QuestionMediaAttachmentDto | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface BulkCategorizeQuestionsRequest {
  questionIds: string[];
  examinationId?: string | null;
  subject?: string | null;
  topic?: string | null;
  difficulty?: QuestionDifficulty | null;
}

export interface BulkCategorizeResponse {
  updatedCount: number;
}

export interface MockTestSectionDto {
  id?: string | null;
  title: string;
  subject: string;
  questionIds: string[];
}

export interface TestVersionResponse {
  id: string;
  mockTestId: string;
  versionNumber: string;
  editorialStatus: string;
  isLockedByAttempts: boolean;
  attemptCount: number;
  durationMinutes: number;
  timedModeSupported: boolean;
  untimedModeSupported: boolean;
  marksPerCorrect: BigDecimalValue;
  negativeMarkPerWrong: BigDecimalValue;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  allowReattempt: boolean;
  allowAnswerReview: boolean;
  scheduledPublishAt?: string | null;
  availabilityStart?: string | null;
  availabilityEnd?: string | null;
  sections: MockTestSectionDto[];
  createdAt?: string | null;
  publishedAt?: string | null;
}

export interface MockTestRequest {
  slug?: string | null;
  title: string;
  tamilTitle?: string | null;
  description?: string | null;
  examinationId?: string | null;
  subject?: string | null;
  topic?: string | null;
  difficulty: QuestionDifficulty;
  language: QuestionLanguage;
  testType: MockTestType;
  featured: boolean;
  durationMinutes: number;
  timedModeSupported: boolean;
  untimedModeSupported: boolean;
  marksPerCorrect: number;
  negativeMarkPerWrong: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  allowReattempt: boolean;
  allowAnswerReview: boolean;
  scheduledPublishAt?: string | null;
  availabilityStart?: string | null;
  availabilityEnd?: string | null;
  sections: MockTestSectionDto[];
}

export interface MockTestResponse {
  id: string;
  slug: string;
  title: string;
  tamilTitle?: string | null;
  description?: string | null;
  examinationId?: string | null;
  subject?: string | null;
  topic?: string | null;
  difficulty: QuestionDifficulty;
  language: QuestionLanguage;
  testType: MockTestType;
  activeVersionId?: string | null;
  publishedVersionId?: string | null;
  versions: TestVersionResponse[];
  editorialStatus: string;
  featured: boolean;
  updatedAt?: string | null;
}

export interface MockTestValidationReportResponse {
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

export interface TestAnalyticsRow {
  mockTestId: string;
  title: string;
  testType: string;
  totalAttempts: number;
  completedAttempts: number;
  incompleteAttempts: number;
  averageScore: BigDecimalValue;
  averageAccuracyPercent: BigDecimalValue;
  maxMarks: BigDecimalValue;
}

export interface VersionAnalyticsRow {
  mockTestId: string;
  testVersionId: string;
  versionLabel: string;
  status: string;
  totalAttempts: number;
  completedAttempts: number;
  incompleteAttempts: number;
  averageScore: BigDecimalValue;
  averageAccuracyPercent: BigDecimalValue;
}

export interface SectionAnalyticsRow {
  mockTestId: string;
  sectionId: string;
  title: string;
  attemptsEvaluated: number;
  averageScore: BigDecimalValue;
  maxMarks: BigDecimalValue;
  averageAccuracyPercent: BigDecimalValue;
}

export interface SubjectAnalyticsRow {
  subject: string;
  attemptsEvaluated: number;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  unattemptedCount: number;
  accuracyPercent: BigDecimalValue;
}

export interface QuestionAnalyticsRow {
  questionId: string;
  subject: string;
  topic?: string | null;
  difficulty: string;
  attemptsEvaluated: number;
  attemptedCount: number;
  correctCount: number;
  wrongCount: number;
  unattemptedCount: number;
  accuracyPercent: BigDecimalValue;
}

export interface MockTestAnalyticsResponse {
  totalAttempts: number;
  completedAttempts: number;
  incompleteAttempts: number;
  averageScore: BigDecimalValue;
  averageAccuracyPercent: BigDecimalValue;
  averageTimeTakenSeconds: number;
  openIssueReports: number;
  testBreakdown: TestAnalyticsRow[];
  versionBreakdown: VersionAnalyticsRow[];
  sectionBreakdown: SectionAnalyticsRow[];
  subjectBreakdown: SubjectAnalyticsRow[];
  questionBreakdown: QuestionAnalyticsRow[];
}

// ----------------------------------------------------------------------------
// Admin PDF Import & OCR DTOs
// ----------------------------------------------------------------------------

export interface OcrStatusResponse {
  available: boolean;
  message: string;
}

export interface PdfOcrPageDto {
  pageNumber: number;
  usedOcr?: boolean;
  extractedChars?: number;
  status?: string;
  message?: string | null;
}

export interface PdfExtractedQuestionResponse {
  id: string;
  jobId: string;
  sourcePageNumber: number;
  questionNumberInPaper: number;
  textEn: string;
  textTa?: string | null;
  options: AnswerOptionDto[];
  correctOptionId?: string | null;
  subject?: string | null;
  topic?: string | null;
  difficulty?: QuestionDifficulty | null;
  explanationEn?: string | null;
  explanationTa?: string | null;
  verificationStatus: QuestionVerificationStatus;
  duplicateSimilarityPercent?: BigDecimalValue | null;
  duplicateMatchedQuestionId?: string | null;
  extractionWarning?: string | null;
  promotedQuestionId?: string | null;
  updatedAt?: string | null;
}

export interface PdfImportJobResponse {
  id: string;
  fileName: string;
  fileSizeMb: BigDecimalValue;
  fileSizeBytes: number;
  sha256Checksum?: string | null;
  totalPages: number;
  processedPages: number;
  ocrPages: number[];
  ocrPageDetails: PdfOcrPageDto[];
  ocrAttempted: boolean;
  ocrAvailable: boolean;
  examinationId: string;
  subject: string;
  language: QuestionLanguage;
  copyrightAcknowledged: boolean;
  status: PdfImportStatus;
  errorMessage?: string | null;
  retryCount: number;
  fileAvailable: boolean;
  extractedQuestions: PdfExtractedQuestionResponse[];
  createdAt: string;
  updatedAt?: string | null;
  completedAt?: string | null;
}

export interface PdfImportJobProgressResponse {
  id: string;
  status: PdfImportStatus;
  totalPages: number;
  processedPages: number;
  progressPercent: number;
  extractedQuestionCount: number;
  verifiedQuestionCount: number;
  promotedQuestionCount: number;
  ocrAttempted: boolean;
  ocrAvailable: boolean;
  ocrPageDetails: PdfOcrPageDto[];
  errorMessage?: string | null;
  lastHeartbeatAt?: string | null;
  updatedAt?: string | null;
}

export interface UpdateExtractedQuestionRequest {
  textEn?: string;
  textTa?: string;
  options?: AnswerOptionDto[];
  correctOptionId?: string | null;
  clearCorrectOption?: boolean;
  subject?: string;
  topic?: string;
  difficulty?: QuestionDifficulty;
  explanationEn?: string;
  explanationTa?: string;
  extractionWarning?: string;
  clearWarning?: boolean;
}

export interface FinalizePdfImportRequest {
  extractedQuestionIds?: string[];
  defaultMarks?: number;
  defaultNegativeMarks?: number;
}

export interface PdfFinalizeSkippedItemDto {
  extractedQuestionId: string;
  questionNumberInPaper: number;
  reason: string;
}

export interface PdfFinalizeResultResponse {
  jobId: string;
  jobStatus: PdfImportStatus;
  importedCount: number;
  skippedCount: number;
  importedQuestionIds: string[];
  skippedItems: PdfFinalizeSkippedItemDto[];
}
