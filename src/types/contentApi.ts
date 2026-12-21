// ============================================================================
// ExamThala Phase 7B Backend Content API DTO Contracts
// Verified directly against backend/src/main/java/com/examthala/dto/content/*.java
// and PublicContentController / Admin*Controller.
// ============================================================================

import type { EditorialStatus, LanguageSupport, RecruitmentStatus } from './models.ts';

export type ApprovalEntityType =
  | 'category'
  | 'recruiting_body'
  | 'examination'
  | 'notification'
  | 'syllabus'
  | 'exam_pattern'
  | 'study_resource'
  | 'roadmap'
  | 'strategy'
  | 'cutoff'
  | 'current_affairs';

export type CurrentAffairsTopic =
  | 'Economy'
  | 'Polity'
  | 'State Policy'
  | 'Science & Tech'
  | 'Environment'
  | 'International';

export interface ImportantLinkDto {
  label: string;
  url: string;
  note: string;
}

export interface CategoryRequest {
  slug: string;
  name: string;
  tamilName?: string | null;
  description: string;
  iconName: string;
  displayOrder: number;
  editorialStatus?: EditorialStatus;
}

export interface CategoryResponse {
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

export interface RecruitingBodyRequest {
  slug: string;
  acronym: string;
  name: string;
  tamilName?: string | null;
  jurisdiction: 'central' | 'state';
  stateName?: string | null;
  officialPortalUrl: string;
  editorialStatus?: EditorialStatus;
}

export interface RecruitingBodyResponse {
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

export interface ExaminationRequest {
  slug: string;
  title: string;
  tamilTitle?: string | null;
  shortCode: string;
  categoryId: string;
  recruitingBodyId: string;
  level: 'graduate' | 'higher_secondary' | 'diploma' | 'all_india';
  summary: string;
  eligibilitySummary: string;
  ageLimitSummary: string;
  selectionStages: string[];
  recruitmentStatus: RecruitmentStatus;
  editorialStatus?: EditorialStatus;
  applicationDeadline?: string | null;
  tentativeExamDate?: string | null;
  officialWebsiteUrl: string;
  featured: boolean;
}

export interface ExaminationResponse {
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

export interface NotificationRequest {
  slug: string;
  examinationId: string;
  categoryId: string;
  recruitingBodyId: string;
  title: string;
  tamilTitle?: string | null;
  summary: string;
  cycleYear: string;
  publishedDate: string;
  applicationStartDate?: string | null;
  applicationEndDate?: string | null;
  examDate?: string | null;
  vacancySummary: string;
  applicationFeeSummary: string;
  importantLinks: ImportantLinkDto[];
  recruitmentStatus: RecruitmentStatus;
  editorialStatus?: EditorialStatus;
  closingSoon: boolean;
}

export interface NotificationResponse {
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
  importantLinks: ImportantLinkDto[];
  recruitmentStatus: RecruitmentStatus;
  editorialStatus: EditorialStatus;
  closingSoon: boolean;
  updatedAt: string;
}

export interface SyllabusUnitDto {
  id?: string | null;
  unitNumber: string;
  title: string;
  tamilTitle?: string | null;
  topics: string[];
  weightageHint: string;
}

export interface SyllabusRequest {
  slug: string;
  examinationId: string;
  title: string;
  stage: 'prelims' | 'mains' | 'tier_1' | 'tier_2' | 'single_stage';
  language: LanguageSupport;
  overview: string;
  units: SyllabusUnitDto[];
  editorialStatus?: EditorialStatus;
}

export interface SyllabusResponse {
  id: string;
  slug: string;
  examinationId: string;
  title: string;
  stage: 'prelims' | 'mains' | 'tier_1' | 'tier_2' | 'single_stage';
  language: LanguageSupport;
  overview: string;
  units: SyllabusUnitDto[];
  editorialStatus: EditorialStatus;
  updatedAt: string;
}

export interface ExamPatternPaperDto {
  paperName: string;
  subjects: string;
  questionCount: number;
  maxMarks: number;
  durationMinutes: number;
  negativeMarking: string;
}

export interface ExamPatternRequest {
  examinationId: string;
  title: string;
  stage: string;
  papers: ExamPatternPaperDto[];
  qualifyingNotes: string;
  editorialStatus?: EditorialStatus;
}

export interface ExamPatternResponse {
  id: string;
  examinationId: string;
  title: string;
  stage: string;
  papers: ExamPatternPaperDto[];
  qualifyingNotes: string;
  editorialStatus: EditorialStatus;
  updatedAt: string;
}

export interface StudyResourceRequest {
  slug: string;
  examinationId: string;
  categoryId: string;
  title: string;
  tamilTitle?: string | null;
  resourceType: 'syllabus_guide' | 'textbook_notes' | 'pyq_archive' | 'formula_sheet' | 'bilingual_glossary';
  subject: string;
  language: LanguageSupport;
  summary: string;
  highlights: string[];
  pageCount?: number | null;
  publishedDate: string;
  editorialStatus?: EditorialStatus;
}

export interface StudyResourceResponse {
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

export interface RoadmapPhaseDto {
  id?: string | null;
  phaseNumber: number;
  title: string;
  durationLabel: string;
  objectives: string[];
  recommendedResources: string[];
}

export interface PreparationRoadmapRequest {
  slug: string;
  examinationId: string;
  title: string;
  totalDurationWeeks: number;
  targetAudience: string;
  summary: string;
  phases: RoadmapPhaseDto[];
  editorialStatus?: EditorialStatus;
}

export interface PreparationRoadmapResponse {
  id: string;
  slug: string;
  examinationId: string;
  title: string;
  totalDurationWeeks: number;
  targetAudience: string;
  summary: string;
  phases: RoadmapPhaseDto[];
  editorialStatus: EditorialStatus;
  updatedAt: string;
}

export interface PreparationStrategyRequest {
  slug: string;
  examinationId: string;
  title: string;
  focusArea: string;
  summary: string;
  tactics: string[];
  editorialStatus?: EditorialStatus;
}

export interface PreparationStrategyResponse {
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

export interface CutoffRecordRequest {
  examinationId: string;
  cycleYear: string;
  stage: string;
  categoryLabel: string;
  cutoffMarks: number;
  maxMarks: number;
  isIllustrative: boolean;
  notes: string;
  editorialStatus?: EditorialStatus;
}

export interface CutoffRecordResponse {
  id: string;
  examinationId: string;
  cycleYear: string;
  stage: string;
  categoryLabel: string;
  cutoffMarks: number | string;
  maxMarks: number | string;
  isIllustrative: boolean;
  notes: string;
  editorialStatus: EditorialStatus;
  updatedAt: string;
}

export interface CurrentAffairsArticleRequest {
  slug: string;
  title: string;
  tamilTitle?: string | null;
  topic: CurrentAffairsTopic;
  examRelevance: string[];
  publishedDate: string;
  readTimeMinutes: number;
  summary: string;
  bodyParagraphs: string[];
  tamilSummary?: string | null;
  keyTakeaways: string[];
  editorialStatus?: EditorialStatus;
}

export interface CurrentAffairsArticleResponse {
  id: string;
  slug: string;
  title: string;
  tamilTitle: string | null;
  topic: CurrentAffairsTopic;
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

export interface EditorialStatusTransitionRequest {
  nextStatus: EditorialStatus;
  comment?: string | null;
}

export interface ApprovalQueueItemResponse {
  entityType: ApprovalEntityType;
  id: string;
  title: string;
  editorialStatus: EditorialStatus;
  updatedAt: string;
  contextLabel: string;
}

export interface EditorialReviewResponse {
  id: string;
  entityType: ApprovalEntityType | string;
  entityId: string;
  entityTitle: string;
  fromStatus: EditorialStatus;
  toStatus: EditorialStatus;
  reviewComment: string | null;
  reviewerUserId: string | null;
  reviewerName: string;
  reviewerRole: string;
  createdAt: string;
}

export interface AuditEntryResponse {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityTitle: string;
  summary: string;
  timestamp: string;
}

export interface DashboardModuleCountDto {
  module: string;
  total: number;
  published: number;
}

export interface DashboardSummaryResponse {
  totalExaminations: number;
  publishedExaminations: number;
  totalNotifications: number;
  publishedNotifications: number;
  totalStudyResources: number;
  publishedStudyResources: number;
  totalPublishedContent: number;
  pendingReviews: number;
  changesRequestedCount: number;
  draftCount: number;
  totalMockTests: number;
  publishedMockTests: number;
  totalQuestions: number;
  verifiedQuestions: number;
  openIssueReports: number;
  totalTestAttempts: number;
  submittedTestAttempts: number;
  inProgressTestAttempts: number;
  totalPdfImportJobs: number;
  activePdfImportJobs: number;
  readyForVerificationPdfJobs: number;
  failedPdfImportJobs: number;
  completedPdfImportJobs: number;
  newContactEnquiries: number;
  moduleInventory: DashboardModuleCountDto[];
  upcomingNotifications: NotificationResponse[];
  approvalHighlights: ApprovalQueueItemResponse[];
  recentActivities: AuditEntryResponse[];
}

export interface PublicHomepageResponse {
  categories: CategoryResponse[];
  featuredExaminations: ExaminationResponse[];
  latestNotifications: NotificationResponse[];
  studyResources: StudyResourceResponse[];
  roadmaps: PreparationRoadmapResponse[];
  currentAffairs: CurrentAffairsArticleResponse[];
}

export interface PublicSearchResponse {
  query: string;
  examinations: ExaminationResponse[];
  notifications: NotificationResponse[];
  studyResources: StudyResourceResponse[];
  currentAffairs: CurrentAffairsArticleResponse[];
  syllabi: SyllabusResponse[];
}
