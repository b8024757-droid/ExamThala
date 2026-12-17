// ============================================================================
// ExamThala Unified Data Contracts
// Shared between Public Exam Prep Portal and Internal Admin Console
// NOTE: Frontend demo store is temporary and in-memory only; authoritative
// persistence, authentication, and scoring require a backend API.
// ============================================================================

export type EditorialStatus =
  | 'draft'
  | 'pending_review'
  | 'changes_requested'
  | 'approved'
  | 'published'
  | 'rejected'
  | 'archived';

export type RecruitmentStatus =
  | 'upcoming'
  | 'active'
  | 'closed'
  | 'completed'
  | 'cancelled';

export type LanguageSupport = 'en' | 'ta' | 'bilingual';
export type DifficultyLevel = 'easy' | 'moderate' | 'hard';
export type TestType =
  | 'full_length'
  | 'subject_wise'
  | 'topic_wise'
  | 'previous_year'
  | 'daily_practice'
  | 'current_affairs_quiz'
  | 'weekly_test';

export type QuestionSource = 'manual' | 'pdf_import' | 'question_bank';
export type QuestionVerificationStatus = 'verified' | 'missing_answer' | 'needs_review' | 'extraction_error';
export type ThemePreference = 'light' | 'dark' | 'system';

export interface Category {
  id: string;
  slug: string;
  name: string;
  tamilName: string | null;
  description: string;
  iconName: string;
  displayOrder: number;
  editorialStatus: EditorialStatus;
  updatedAt: string;
}

export interface RecruitingBody {
  id: string;
  slug: string;
  acronym: string;
  name: string;
  tamilName: string | null;
  jurisdiction: 'central' | 'state';
  stateName: string | null;
  officialPortalUrl: string;
  editorialStatus: EditorialStatus;
  updatedAt: string;
}

export interface Examination {
  id: string;
  slug: string;
  title: string;
  tamilTitle: string | null;
  shortCode: string;
  categoryId: string;
  recruitingBodyId: string;
  level: 'graduate' | 'higher_secondary' | 'diploma' | 'all_india';
  summary: string;
  eligibilitySummary: string;
  ageLimitSummary: string;
  selectionStages: string[];
  recruitmentStatus: RecruitmentStatus;
  editorialStatus: EditorialStatus;
  applicationDeadline: string | null;
  tentativeExamDate: string | null;
  officialWebsiteUrl: string;
  featured: boolean;
  updatedAt: string;
}

export interface Notification {
  id: string;
  slug: string;
  examinationId: string;
  categoryId: string;
  recruitingBodyId: string;
  title: string;
  tamilTitle: string | null;
  summary: string;
  cycleYear: string;
  publishedDate: string;
  applicationStartDate: string | null;
  applicationEndDate: string | null;
  examDate: string | null;
  vacancySummary: string;
  applicationFeeSummary: string;
  importantLinks: { label: string; url: string; note: string }[];
  recruitmentStatus: RecruitmentStatus;
  editorialStatus: EditorialStatus;
  closingSoon: boolean;
  updatedAt: string;
}

export interface SyllabusUnit {
  id: string;
  unitNumber: string;
  title: string;
  tamilTitle: string | null;
  topics: string[];
  weightageHint: string;
}

export interface Syllabus {
  id: string;
  slug: string;
  examinationId: string;
  title: string;
  stage: 'prelims' | 'mains' | 'tier_1' | 'tier_2' | 'single_stage';
  language: LanguageSupport;
  overview: string;
  units: SyllabusUnit[];
  editorialStatus: EditorialStatus;
  updatedAt: string;
}

export interface ExamPatternPaper {
  paperName: string;
  subjects: string;
  questionCount: number;
  maxMarks: number;
  durationMinutes: number;
  negativeMarking: string;
}

export interface ExamPattern {
  id: string;
  examinationId: string;
  title: string;
  stage: string;
  papers: ExamPatternPaper[];
  qualifyingNotes: string;
  editorialStatus: EditorialStatus;
  updatedAt: string;
}

export interface StudyResource {
  id: string;
  slug: string;
  examinationId: string;
  categoryId: string;
  title: string;
  tamilTitle: string | null;
  resourceType: 'syllabus_guide' | 'textbook_notes' | 'pyq_archive' | 'formula_sheet' | 'bilingual_glossary';
  subject: string;
  language: LanguageSupport;
  summary: string;
  highlights: string[];
  pageCount: number | null;
  publishedDate: string;
  editorialStatus: EditorialStatus;
  updatedAt: string;
}

export interface RoadmapPhase {
  id: string;
  phaseNumber: number;
  title: string;
  durationLabel: string;
  objectives: string[];
  recommendedResources: string[];
}

export interface PreparationRoadmap {
  id: string;
  slug: string;
  examinationId: string;
  title: string;
  totalDurationWeeks: number;
  targetAudience: string;
  summary: string;
  phases: RoadmapPhase[];
  editorialStatus: EditorialStatus;
  updatedAt: string;
}

export interface PreparationStrategy {
  id: string;
  slug: string;
  examinationId: string;
  title: string;
  focusArea: string;
  summary: string;
  tactics: string[];
  editorialStatus: EditorialStatus;
  updatedAt: string;
}

export interface CutoffRecord {
  id: string;
  examinationId: string;
  cycleYear: string;
  stage: string;
  categoryLabel: string;
  cutoffMarks: number;
  maxMarks: number;
  isIllustrative: boolean;
  notes: string;
  editorialStatus: EditorialStatus;
  updatedAt: string;
}

export interface CurrentAffairsArticle {
  id: string;
  slug: string;
  title: string;
  tamilTitle: string | null;
  topic: 'Economy' | 'Polity' | 'State Policy' | 'Science & Tech' | 'Environment' | 'International';
  examRelevance: string[];
  publishedDate: string;
  readTimeMinutes: number;
  summary: string;
  bodyParagraphs: string[];
  tamilSummary: string | null;
  keyTakeaways: string[];
  editorialStatus: EditorialStatus;
  updatedAt: string;
}

export interface AnswerOption {
  id: string;
  label: string; // e.g., 'A', 'B', 'C', 'D'
  textEn: string;
  textTa: string | null;
}

export interface QuestionMediaAttachment {
  type: 'image' | 'diagram' | 'math' | 'table';
  label: string;
  content: string;
  tableHeaders?: string[];
  tableRows?: string[][];
}

export interface Question {
  id: string;
  examinationId: string;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  language: LanguageSupport;
  source: QuestionSource;
  pdfImportJobId: string | null;
  sourcePageNumber: number | null;
  textEn: string;
  textTa: string | null;
  options: AnswerOption[];
  /** Mandatory manual selection; null until explicitly verified by an administrator */
  correctOptionId: string | null;
  explanationEn: string | null;
  explanationTa: string | null;
  marks: number;
  negativeMarks: number;
  media: QuestionMediaAttachment | null;
  verificationStatus: QuestionVerificationStatus;
  duplicateSimilarityPercent: number | null;
  extractionWarning: string | null;
  isArchived: boolean;
  updatedAt: string;
}

/** Public-safe question payload sent during an active attempt (strips correctOptionId and explanation) */
export interface PublicQuestionPayload {
  id: string;
  sectionId: string;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  language: LanguageSupport;
  textEn: string;
  textTa: string | null;
  options: AnswerOption[];
  marks: number;
  negativeMarks: number;
  media: QuestionMediaAttachment | null;
}

export interface MockTestSection {
  id: string;
  title: string;
  subject: string;
  questionIds: string[];
}

export interface TestVersion {
  id: string;
  mockTestId: string;
  versionNumber: string; // e.g., 'v1.0', 'v2.1'
  editorialStatus: EditorialStatus;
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
  sections: MockTestSection[];
  createdAt: string;
  publishedAt: string | null;
}

export interface MockTest {
  id: string;
  slug: string;
  title: string;
  tamilTitle: string | null;
  description: string;
  examinationId: string;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  language: LanguageSupport;
  testType: TestType;
  activeVersionId: string;
  versions: TestVersion[];
  editorialStatus: EditorialStatus;
  featured: boolean;
  updatedAt: string;
}

export type QuestionVisitStatus =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked_for_review'
  | 'answered_and_marked';

export interface AttemptResponse {
  questionId: string;
  selectedOptionId: string | null;
  status: QuestionVisitStatus;
  timeSpentSeconds: number;
  optionOrder: string[];
}

export interface TestAttempt {
  id: string;
  mockTestId: string;
  testVersionId: string;
  mode: 'timed' | 'untimed';
  language: LanguageSupport;
  startedAt: string;
  deadlineAt: string | null;
  submittedAt: string | null;
  submissionReason: 'manual' | 'timeout' | null;
  questionOrder: string[];
  responses: Record<string, AttemptResponse>;
}

export interface SectionPerformance {
  sectionId: string;
  sectionTitle: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  accuracyPercent: number;
  score: number;
  maxMarks: number;
}

export interface SubjectPerformance {
  subject: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  accuracyPercent: number;
}

export interface ReviewedQuestionItem {
  questionId: string;
  questionNumber: number;
  sectionId: string;
  subject: string;
  topic: string;
  textEn: string;
  textTa: string | null;
  options: AnswerOption[];
  selectedOptionId: string | null;
  correctOptionId: string;
  explanationEn: string | null;
  marksEarned: number;
  outcome: 'correct' | 'incorrect' | 'unattempted';
}

export interface TestResult {
  attemptId: string;
  mockTestId: string;
  testVersionId: string;
  mode: 'timed' | 'untimed';
  completedAt: string;
  timeTakenSeconds: number;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  negativeMarksDeducted: number;
  finalScore: number;
  maxMarks: number;
  accuracyPercent: number;
  sectionBreakdown: SectionPerformance[];
  subjectBreakdown: SubjectPerformance[];
  weakSubjects: string[];
  reviewedQuestions: ReviewedQuestionItem[];
}

export interface QuestionIssueReport {
  id: string;
  questionId: string;
  mockTestId: string;
  testVersionId: string;
  issueCategory:
    | 'Incorrect question'
    | 'Incorrect answer key'
    | 'Missing or incorrect options'
    | 'Translation error'
    | 'Missing image or diagram'
    | 'Other issue';
  details: string;
  reportedAt: string;
  status: 'open' | 'in_review' | 'resolved' | 'dismissed';
  resolutionNote: string | null;
}

export interface PdfImportExtractedQuestion {
  id: string;
  sourcePageNumber: number;
  questionNumberInPaper: number;
  textEn: string;
  textTa: string | null;
  options: AnswerOption[];
  /** Always null initially on extraction — administrator must assign manually */
  correctOptionId: string | null;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  explanationEn: string | null;
  verificationStatus: QuestionVerificationStatus;
  duplicateSimilarityPercent: number | null;
  extractionWarning: string | null;
}

export interface PdfImportJob {
  id: string;
  fileName: string;
  fileSizeMb: number;
  totalPages: number;
  processedPages: number;
  ocrPages: number[];
  examinationId: string;
  subject: string;
  language: LanguageSupport;
  copyrightAcknowledged: boolean;
  status: 'uploading' | 'extracting' | 'ready_for_verification' | 'failed' | 'cancelled' | 'completed';
  errorMessage: string | null;
  extractedQuestions: PdfImportExtractedQuestion[];
  createdAt: string;
}

export interface SeoMetadata {
  id: string;
  pageId: string;
  slug: string;
  pageLabel: string;
  metaTitle: string;
  metaDescription: string;
  canonicalPath: string;
  ogTitle: string;
  ogDescription: string;
  allowIndexing: boolean;
  updatedAt: string;
}

export type AdPlacementId =
  | 'home-banner'
  | 'exam-directory-inline'
  | 'exam-details-sidebar'
  | 'notifications-inline'
  | 'study-resources-inline'
  | 'resource-details-sidebar'
  | 'current-affairs-inline'
  | 'article-inline'
  | 'mock-directory-inline'
  | 'mock-instructions-banner'
  | 'mock-results-inline';

export interface AdvertisementPlacement {
  id: AdPlacementId;
  label: string;
  pageGroup: string;
  formatLabel: string;
  enabled: boolean;
  desktopEnabled: boolean;
  mobileEnabled: boolean;
  sponsorLabel: string;
  updatedAt: string;
}

export interface WebsiteSettings {
  siteName: string;
  tagline: string;
  tamilTagline: string;
  supportEmail: string;
  editorialDeskEmail: string;
  cityLocation: string;
  defaultTheme: ThemePreference;
  showLatestNotificationStrip: boolean;
  showDailyPracticeWidget: boolean;
  showRoadmapSection: boolean;
  maintenanceNoticeEnabled: boolean;
  maintenanceNoticeText: string;
  updatedAt: string;
}

export interface AdminRole {
  id: string;
  name: string;
  description: string;
  permissions: string[];
}

export interface AdminUser {
  id: string;
  displayName: string;
  avatarInitial: string;
  email: string;
  roleId: string;
  status: 'active' | 'invited' | 'suspended';
  lastActiveAt: string;
}

export interface AuditEntry {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityTitle: string;
  summary: string;
  timestamp: string;
}
