import crypto from 'node:crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import {
  INITIAL_AD_PLACEMENTS,
  INITIAL_ADMIN_ROLES,
  INITIAL_ADMIN_USERS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CATEGORIES,
  INITIAL_CURRENT_AFFAIRS,
  INITIAL_CUTOFFS,
  INITIAL_EXAM_PATTERNS,
  INITIAL_EXAMINATIONS,
  INITIAL_ISSUE_REPORTS,
  INITIAL_MOCK_TESTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PDF_IMPORT_JOBS,
  INITIAL_QUESTIONS,
  INITIAL_RECRUITING_BODIES,
  INITIAL_ROADMAPS,
  INITIAL_SEO_METADATA,
  INITIAL_STRATEGIES,
  INITIAL_STUDY_RESOURCES,
  INITIAL_SYLLABI,
  INITIAL_WEBSITE_SETTINGS,
} from '../src/data/mockDatasets.ts';
import type {
  AdvertisementPlacement,
  AuditEntry,
  Category,
  CurrentAffairsArticle,
  CutoffRecord,
  EditorialStatus,
  Examination,
  ExamPattern,
  MockTest,
  Notification,
  PdfImportJob,
  PreparationRoadmap,
  PreparationStrategy,
  Question,
  QuestionIssueReport,
  RecruitingBody,
  StudyResource,
  Syllabus,
  TestVersion,
  WebsiteSettings,
} from '../src/types/models.ts';
import type {
  AdminRoleResponse,
  AdminUserResponse,
  CurrentUserResponse,
  PagedResponse,
  PermissionResponse,
  SeoMetadataResponse,
} from '../src/types/api.ts';
import type {
  AttemptResponseDto,
  PublicMockTestResponse,
  PublicQuestionPayloadResponse,
  ReviewedQuestionItemDto,
  SectionPerformanceDto,
  SubjectPerformanceDto,
  TestAttemptDto,
  TestResultResponse,
} from '../src/types/cbtApi.ts';
import type {
  ApprovalEntityType,
  ApprovalQueueItemResponse,
  EditorialReviewResponse,
} from '../src/types/contentApi.ts';
import type { ContactEnquiryResponse } from '../src/types/platformApi.ts';

// ---------------------------------------------------------------------------
// Utility Helpers
// ---------------------------------------------------------------------------

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function nowIso(): string {
  return new Date().toISOString();
}

function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function paginate<T>(items: T[], pageRaw: unknown, sizeRaw: unknown): PagedResponse<T> {
  const page = Math.max(0, Number.parseInt(String(pageRaw ?? '0'), 10) || 0);
  const size = Math.min(200, Math.max(1, Number.parseInt(String(sizeRaw ?? '20'), 10) || 20));
  const totalElements = items.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / size));
  const safePage = totalElements === 0 ? 0 : Math.min(page, totalPages - 1);
  const start = safePage * size;
  return {
    content: items.slice(start, start + size),
    page: safePage,
    size,
    totalElements,
    totalPages: totalElements === 0 ? 0 : totalPages,
  };
}

function matchesQuery(q: string | undefined, fields: Array<string | null | undefined>): boolean {
  if (!q || !q.trim()) return true;
  const needle = q.trim().toLowerCase();
  return fields.some((f) => typeof f === 'string' && f.toLowerCase().includes(needle));
}

function sortItems<T extends Record<string, unknown>>(
  items: T[],
  sortBy: unknown,
  sortDir: unknown,
  fallbackField = 'updatedAt'
): T[] {
  const field = typeof sortBy === 'string' && sortBy.trim() ? sortBy.trim() : fallbackField;
  const dir = String(sortDir ?? 'desc').toLowerCase() === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const av = a[field];
    const bv = b[field];
    if (av === bv) return 0;
    if (av === null || av === undefined) return 1;
    if (bv === null || bv === undefined) return -1;
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
    return String(av).localeCompare(String(bv)) * dir;
  });
}

function errorBody(
  status: number,
  code: string,
  message: string,
  req: Request,
  fieldErrors: Array<{ field: string; message: string }> | null = null
) {
  return {
    timestamp: nowIso(),
    status,
    error: code,
    code,
    message,
    path: req.originalUrl,
    correlationId: (req.headers['x-request-id'] as string) || newId('req'),
    fieldErrors,
  };
}

function sendError(
  res: Response,
  req: Request,
  status: number,
  code: string,
  message: string,
  fieldErrors: Array<{ field: string; message: string }> | null = null
) {
  res.status(status).json(errorBody(status, code, message, req, fieldErrors));
}

// ---------------------------------------------------------------------------
// RBAC Metadata & Password Hashing
// ---------------------------------------------------------------------------

const ALL_PERMISSIONS: PermissionResponse[] = [
  { id: 'perm-exams-write', code: 'exams:write', name: 'Write Examinations', module: 'Content', description: 'Create and edit exams, categories, and recruiting bodies.' },
  { id: 'perm-notif-draft', code: 'notifications:draft', name: 'Draft Notifications', module: 'Content', description: 'Author recruitment notifications and submit for review.' },
  { id: 'perm-notif-publish', code: 'notifications:publish', name: 'Publish Notifications', module: 'Content', description: 'Publish recruitment notifications live.' },
  { id: 'perm-study-write', code: 'study_resources:write', name: 'Write Study Resources', module: 'Content', description: 'Manage syllabi, patterns, study guides, roadmaps, strategies, and cutoffs.' },
  { id: 'perm-ca-write', code: 'current_affairs:write', name: 'Write Current Affairs', module: 'Content', description: 'Author and manage current affairs articles.' },
  { id: 'perm-qb-verify', code: 'question_bank:verify', name: 'Verify Question Bank', module: 'CBT', description: 'Create, verify, and import questions from PDFs.' },
  { id: 'perm-mt-review', code: 'mock_tests:review', name: 'Review Mock Tests', module: 'CBT', description: 'Manage mock tests, revisions, and analytics.' },
  { id: 'perm-mt-publish', code: 'mock_tests:publish', name: 'Publish Mock Tests', module: 'CBT', description: 'Publish validated mock test versions live.' },
  { id: 'perm-issue-resolve', code: 'issue_reports:resolve', name: 'Resolve Issue Reports', module: 'CBT', description: 'Review and resolve question issue reports.' },
  { id: 'perm-approvals-manage', code: 'approvals:manage', name: 'Manage Approvals', module: 'Governance', description: 'Approve, reject, or publish items in the editorial queue.' },
  { id: 'perm-seo-write', code: 'seo:write', name: 'Manage SEO', module: 'Governance', description: 'Edit route SEO metadata and indexing settings.' },
  { id: 'perm-ads-write', code: 'ads:write', name: 'Manage Ads', module: 'Governance', description: 'Configure advertisement placements.' },
  { id: 'perm-settings-write', code: 'settings:write', name: 'Manage Settings', module: 'Governance', description: 'Update website settings and enquiries.' },
  { id: 'perm-users-manage', code: 'users:manage', name: 'Manage Users & Roles', module: 'Governance', description: 'Invite staff and configure role permissions.' },
  { id: 'perm-audit-read', code: 'audit_logs:read', name: 'Read Audit Logs', module: 'Governance', description: 'View editorial and security audit trail.' },
];

const ROLE_CODE_BY_ID: Record<string, string> = {
  'role-super-admin': 'SUPER_ADMIN',
  'role-content-editor': 'CONTENT_EDITOR',
  'role-test-reviewer': 'MOCK_TEST_REVIEWER',
};

const REFRESH_COOKIE_NAME = 'examthala_refresh';
const CSRF_COOKIE_NAME = 'XSRF-TOKEN';
const CSRF_HEADER_NAME = 'X-XSRF-TOKEN';

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 32).toString('hex');
  return { salt: actualSalt, hash };
}

function verifyPasswordHash(password: string, salt: string, expectedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// ---------------------------------------------------------------------------
// In-Memory State Store
// ---------------------------------------------------------------------------

interface StoredAttempt {
  attempt: TestAttemptDto;
  tokenHash: string;
  result: TestResultResponse | null;
}

interface StoredUser extends AdminUserResponse {
  passwordHash: string | null;
  passwordSalt: string | null;
}

interface StoredInvitation {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  used: boolean;
}

interface StoredSession {
  userId: string;
  accessToken: string;
  refreshTokenHash: string;
  expiresAt: string;
}

function createStore() {
  const categories: Category[] = clone(INITIAL_CATEGORIES);
  const recruitingBodies: RecruitingBody[] = clone(INITIAL_RECRUITING_BODIES);
  const examinations: Examination[] = clone(INITIAL_EXAMINATIONS);
  const notifications: Notification[] = clone(INITIAL_NOTIFICATIONS);
  const syllabi: Syllabus[] = clone(INITIAL_SYLLABI);
  const examPatterns: ExamPattern[] = clone(INITIAL_EXAM_PATTERNS);
  const studyResources: StudyResource[] = clone(INITIAL_STUDY_RESOURCES);
  const roadmaps: PreparationRoadmap[] = clone(INITIAL_ROADMAPS);
  const strategies: PreparationStrategy[] = clone(INITIAL_STRATEGIES);
  const cutoffs: CutoffRecord[] = clone(INITIAL_CUTOFFS);
  const currentAffairs: CurrentAffairsArticle[] = clone(INITIAL_CURRENT_AFFAIRS);
  const questions: Question[] = clone(INITIAL_QUESTIONS);
  const mockTests: MockTest[] = clone(INITIAL_MOCK_TESTS);
  const pdfJobs: PdfImportJob[] = clone(INITIAL_PDF_IMPORT_JOBS);
  const issueReports: QuestionIssueReport[] = clone(INITIAL_ISSUE_REPORTS);
  const adPlacements: AdvertisementPlacement[] = clone(INITIAL_AD_PLACEMENTS);
  const websiteSettings: WebsiteSettings = clone(INITIAL_WEBSITE_SETTINGS);
  const auditLogs: AuditEntry[] = clone(INITIAL_AUDIT_LOGS);
  const editorialReviews: EditorialReviewResponse[] = [];
  const contactEnquiries: ContactEnquiryResponse[] = [];
  const studyResourceFiles = new Map<string, { id: string; studyResourceId: string; fileName: string; contentType: string; fileSizeBytes: number; sha256Checksum: string; pageCount: number | null; uploadedAt: string; buffer: Buffer }>();

  const mandatoryNoindexIds = new Set(['search', 'mock-test-attempt', 'mock-test-results', 'admin']);
  const seoMetadata: SeoMetadataResponse[] = INITIAL_SEO_METADATA.map((item) => {
    const mandatoryNoindex = mandatoryNoindexIds.has(item.pageId);
    const effectiveAllowIndexing = mandatoryNoindex ? false : Boolean(item.allowIndexing);
    return {
      ...clone(item),
      mandatoryNoindex,
      effectiveAllowIndexing,
      robotsDirective: effectiveAllowIndexing ? 'index, follow' : 'noindex, nofollow',
    };
  });

  const roles: AdminRoleResponse[] = INITIAL_ADMIN_ROLES.map((r) => ({
    id: r.id,
    code: ROLE_CODE_BY_ID[r.id] ?? r.name.toUpperCase().replace(/\s+/g, '_'),
    name: r.name,
    description: r.description,
    isSystem: true,
    permissions:
      r.id === 'role-super-admin'
        ? ALL_PERMISSIONS.map((p) => p.code)
        : [...r.permissions],
  }));

  const users: StoredUser[] = INITIAL_ADMIN_USERS.map((u) => {
    const role = roles.find((r) => r.id === u.roleId);
    return {
      id: u.id,
      displayName: u.displayName,
      avatarInitial: u.avatarInitial,
      email: u.email,
      roleId: u.roleId,
      roleCode: role?.code ?? null,
      roleName: role?.name ?? null,
      roles: role ? [role.code] : [],
      status: u.status,
      lastActiveAt: u.lastActiveAt,
      createdAt: '2026-12-01T09:00:00Z',
      updatedAt: u.lastActiveAt,
      hasPendingInvitation: false,
      passwordHash: null,
      passwordSalt: null,
    };
  });

  const invitations = new Map<string, StoredInvitation>();
  const sessionsByAccess = new Map<string, StoredSession>();
  const sessionsByRefreshHash = new Map<string, StoredSession>();
  const csrfTokens = new Set<string>();
  const attempts = new Map<string, StoredAttempt>();

  const toPublicUser = (u: StoredUser): AdminUserResponse => {
    const role = roles.find((r) => r.id === u.roleId);
    return {
      id: u.id,
      displayName: u.displayName,
      avatarInitial: u.avatarInitial,
      email: u.email,
      roleId: u.roleId,
      roleCode: role?.code ?? u.roleCode,
      roleName: role?.name ?? u.roleName,
      roles: role ? [role.code] : u.roles,
      status: u.status,
      lastActiveAt: u.lastActiveAt,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
      hasPendingInvitation: Array.from(invitations.values()).some(
        (inv) => inv.userId === u.id && !inv.used
      ),
    };
  };

  const toCurrentUser = (u: StoredUser): CurrentUserResponse => {
    const role = roles.find((r) => r.id === u.roleId);
    return {
      id: u.id,
      displayName: u.displayName,
      avatarInitial: u.avatarInitial,
      email: u.email,
      status: u.status,
      roleId: u.roleId,
      roleCode: role?.code ?? null,
      roleName: role?.name ?? null,
      roles: role ? [role.code] : [],
      permissions: role ? [...role.permissions] : [],
      lastActiveAt: u.lastActiveAt,
    };
  };

  const logAudit = (
    user: CurrentUserResponse | null,
    action: string,
    entityType: string,
    entityTitle: string,
    summary: string
  ) => {
    auditLogs.unshift({
      id: newId('aud'),
      actorName: user?.displayName ?? 'System',
      actorRole: user?.roleName ?? 'System',
      action,
      entityType,
      entityTitle,
      summary,
      timestamp: nowIso(),
    });
  };

  const getPublicAdConfig = () => ({
    adsenseActive: false,
    adsenseAutoAdsActive: false,
    adsensePublisherId: null,
    prohibitedRoutePatterns: ['/admin', '/admin/**', '/mock-tests/*/attempt', '/mock-tests/*/results'],
    placements: adPlacements.map((p) => ({
      ...p,
      adsenseSlotCode: null,
    })),
  });

  const findPublishedVersion = (mt: MockTest): TestVersion | null => {
    if (mt.activeVersionId) {
      const found = mt.versions.find((v) => v.id === mt.activeVersionId && v.editorialStatus === 'published');
      if (found) return found;
    }
    return mt.versions.find((v) => v.editorialStatus === 'published') ?? null;
  };

  const toPublicMockTest = (mt: MockTest): PublicMockTestResponse | null => {
    const ver = findPublishedVersion(mt);
    if (!ver || mt.editorialStatus !== 'published') return null;
    const questionCount = ver.sections.reduce((acc, s) => acc + s.questionIds.length, 0);
    return {
      id: mt.id,
      slug: mt.slug,
      title: mt.title,
      tamilTitle: mt.tamilTitle,
      description: mt.description,
      examinationId: mt.examinationId,
      subject: mt.subject,
      topic: mt.topic,
      difficulty: mt.difficulty,
      language: mt.language,
      testType: mt.testType,
      featured: mt.featured,
      publishedVersionId: ver.id,
      versionNumber: ver.versionNumber,
      questionCount,
      durationMinutes: ver.durationMinutes,
      timedModeSupported: ver.timedModeSupported,
      untimedModeSupported: ver.untimedModeSupported,
      marksPerCorrect: ver.marksPerCorrect,
      negativeMarkPerWrong: ver.negativeMarkPerWrong,
      totalMarks: Number((questionCount * ver.marksPerCorrect).toFixed(2)),
      allowReattempt: ver.allowReattempt,
      allowAnswerReview: ver.allowAnswerReview,
      shuffleQuestions: ver.shuffleQuestions,
      shuffleOptions: ver.shuffleOptions,
      availabilityStart: ver.availabilityStart,
      availabilityEnd: ver.availabilityEnd,
      sections: ver.sections.map((s) => ({
        id: s.id,
        title: s.title,
        subject: s.subject,
        questionCount: s.questionIds.length,
      })),
      publishedAt: ver.scheduledPublishAt ?? mt.updatedAt,
      updatedAt: mt.updatedAt,
    };
  };

  const toPublicQuestion = (q: Question, sectionId?: string | null): PublicQuestionPayloadResponse => ({
    id: q.id,
    sectionId: sectionId ?? null,
    subject: q.subject,
    topic: q.topic,
    difficulty: q.difficulty,
    language: q.language,
    textEn: q.textEn,
    textTa: q.textTa,
    options: q.options.map((o) => ({
      id: o.id,
      label: o.label,
      textEn: o.textEn,
      textTa: o.textTa,
    })),
    marks: q.marks,
    negativeMarks: q.negativeMarks,
    media: q.media
      ? {
          type: q.media.type,
          label: q.media.label,
          content: q.media.content,
          tableHeaders: q.media.tableHeaders ?? null,
          tableRows: q.media.tableRows ?? null,
        }
      : null,
  });

  const toAdminMockTestResponse = (mt: MockTest) => {
    const pub = findPublishedVersion(mt);
    return {
      ...mt,
      publishedVersionId: pub?.id ?? null,
    };
  };

  const toIssueReportResponse = (r: QuestionIssueReport) => ({
    id: r.id,
    questionId: r.questionId,
    mockTestId: r.mockTestId,
    testVersionId: null,
    attemptId: null,
    issueCategory: r.issueCategory,
    details: r.details,
    status: r.status,
    resolutionNote: null,
    resolvedByUserId: null,
    reportedAt: r.reportedAt,
    updatedAt: r.reportedAt,
  });

  const toPdfJobResponse = (j: PdfImportJob) => ({
    id: j.id,
    fileName: j.fileName,
    fileSizeMb: j.fileSizeMb,
    fileSizeBytes: Math.round(j.fileSizeMb * 1024 * 1024),
    sha256Checksum: null,
    totalPages: j.totalPages,
    processedPages: j.processedPages,
    ocrPages: j.ocrPages,
    ocrPageDetails: j.ocrPages.map((p) => ({
      pageNumber: p,
      usedOcr: true,
      extractedChars: 640,
      status: 'completed',
      message: null,
    })),
    ocrAttempted: j.ocrPages.length > 0,
    ocrAvailable: false,
    examinationId: j.examinationId,
    subject: j.subject,
    language: j.language,
    copyrightAcknowledged: j.copyrightAcknowledged,
    status: j.status,
    errorMessage: j.errorMessage,
    retryCount: 0,
    fileAvailable: false,
    extractedQuestions: j.extractedQuestions.map((eq, idx) => ({
      id: eq.id,
      jobId: eq.jobId,
      sourcePageNumber: eq.sourcePageNumber,
      questionNumberInPaper: idx + 1,
      textEn: eq.textEn,
      textTa: eq.textTa,
      options: eq.options.map((o) => ({ id: o.id, label: o.label, textEn: o.textEn, textTa: o.textTa })),
      correctOptionId: eq.correctOptionId,
      subject: eq.subject,
      topic: eq.topic,
      difficulty: eq.difficulty,
      explanationEn: eq.explanationEn,
      explanationTa: eq.explanationTa,
      verificationStatus: eq.verificationStatus,
      duplicateSimilarityPercent: eq.duplicateSimilarityPercent,
      duplicateMatchedQuestionId: null,
      extractionWarning: eq.extractionWarning,
      promotedQuestionId: null,
      updatedAt: j.createdAt,
    })),
    createdAt: j.createdAt,
    updatedAt: j.createdAt,
    completedAt: j.status === 'completed' ? j.createdAt : null,
  });

  const validateVersion = (ver: TestVersion) => {
    const allIds = ver.sections.flatMap((s) => s.questionIds);
    const totalQuestions = allIds.length;
    let verifiedQuestions = 0;
    let missingAnswersCount = 0;
    let incompleteQuestionsCount = 0;
    let extractionErrorsCount = 0;
    let duplicateWarningsCount = 0;
    const blockingReasons: string[] = [];
    const warnings: string[] = [];

    if (totalQuestions === 0) {
      blockingReasons.push('Add at least one question before publishing this mock test.');
    }

    for (const id of allIds) {
      const q = questions.find((item) => item.id === id);
      if (!q) {
        incompleteQuestionsCount += 1;
        blockingReasons.push(`Question ${id} could not be found in the question bank.`);
        continue;
      }
      if (!q.correctOptionId) missingAnswersCount += 1;
      if (q.options.length < 2) incompleteQuestionsCount += 1;
      if (q.verificationStatus === 'extraction_error') extractionErrorsCount += 1;
      if (q.verificationStatus === 'verified' && q.correctOptionId) verifiedQuestions += 1;
      if ((q.duplicateSimilarityPercent ?? 0) >= 80) duplicateWarningsCount += 1;
    }

    if (missingAnswersCount > 0) {
      blockingReasons.push(`${missingAnswersCount} question(s) are missing a verified answer key.`);
    }
    if (extractionErrorsCount > 0) {
      blockingReasons.push(`${extractionErrorsCount} question(s) have unresolved extraction errors.`);
    }
    if (duplicateWarningsCount > 0) {
      warnings.push(`${duplicateWarningsCount} question(s) show high similarity to existing bank items.`);
    }

    return {
      isValidToPublish: blockingReasons.length === 0,
      totalQuestions,
      verifiedQuestions,
      missingAnswersCount,
      incompleteQuestionsCount,
      extractionErrorsCount,
      duplicateWarningsCount,
      blockingReasons,
      warnings,
    };
  };

  return {
    categories,
    recruitingBodies,
    examinations,
    notifications,
    syllabi,
    examPatterns,
    studyResources,
    roadmaps,
    strategies,
    cutoffs,
    currentAffairs,
    questions,
    mockTests,
    pdfJobs,
    issueReports,
    seoMetadata,
    adPlacements,
    websiteSettings,
    auditLogs,
    editorialReviews,
    contactEnquiries,
    studyResourceFiles,
    roles,
    users,
    invitations,
    sessionsByAccess,
    sessionsByRefreshHash,
    csrfTokens,
    attempts,
    toPublicUser,
    toCurrentUser,
    logAudit,
    getPublicAdConfig,
    findPublishedVersion,
    toPublicMockTest,
    toPublicQuestion,
    toAdminMockTestResponse,
    toIssueReportResponse,
    toPdfJobResponse,
    validateVersion,
  };
}

// ---------------------------------------------------------------------------
// Express Router Factory
// ---------------------------------------------------------------------------

export function createMockApiRouter(): express.Router {
  const router = express.Router();
  const store = createStore();

  router.use(express.json({ limit: '5mb' }));

  const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

  const getAuthedUser = (req: Request): CurrentUserResponse | null => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice('Bearer '.length).trim();
    const session = store.sessionsByAccess.get(token);
    if (!session) return null;
    const user = store.users.find((u) => u.id === session.userId && u.status === 'active');
    if (!user) return null;
    return store.toCurrentUser(user);
  };

  const requireAuth = (req: Request, res: Response, permissions: string[] = []): CurrentUserResponse | null => {
    const user = getAuthedUser(req);
    if (!user) {
      sendError(res, req, 401, 'UNAUTHORIZED', 'Authentication required. Please sign in.');
      return null;
    }
    if (permissions.length > 0 && !permissions.some((p) => user.permissions.includes(p))) {
      sendError(res, req, 403, 'FORBIDDEN', 'You do not have permission to perform this action.');
      return null;
    }
    return user;
  };

  const issueSessionCookies = (res: Response, user: StoredUser) => {
    const accessToken = crypto.randomBytes(24).toString('base64url');
    const refreshToken = crypto.randomBytes(32).toString('base64url');
    const refreshHash = sha256(refreshToken);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    const session: StoredSession = {
      userId: user.id,
      accessToken,
      refreshTokenHash: refreshHash,
      expiresAt,
    };
    store.sessionsByAccess.set(accessToken, session);
    store.sessionsByRefreshHash.set(refreshHash, session);

    user.lastActiveAt = nowIso();
    user.updatedAt = nowIso();

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresInSeconds: 3600,
      expiresAt,
      user: store.toCurrentUser(user),
    };
  };

  const verifyCsrf = (req: Request, res: Response): boolean => {
    const headerToken = String(req.headers[CSRF_HEADER_NAME.toLowerCase()] ?? '').trim();
    if (!headerToken || !store.csrfTokens.has(headerToken)) {
      sendError(res, req, 403, 'CSRF_INVALID', 'Invalid or missing CSRF verification token.');
      return false;
    }
    return true;
  };

  const findAttempt = (req: Request, res: Response): StoredAttempt | null => {
    const attemptId = String(req.params.attemptId);
    const stored = store.attempts.get(attemptId);
    if (!stored) {
      sendError(res, req, 404, 'ATTEMPT_NOT_FOUND', 'Test attempt not found.');
      return null;
    }
    const token = String(req.headers['x-attempt-token'] ?? '').trim();
    if (!token || sha256(token) !== stored.tokenHash) {
      sendError(res, req, 403, 'ATTEMPT_TOKEN_INVALID', 'Invalid attempt verification token.');
      return null;
    }
    return stored;
  };

  // Health check
  router.get('/health', (_req, res) => {
    res.json({ status: 'UP', mode: 'in-memory-preview', timestamp: nowIso() });
  });

  // -------------------------------------------------------------------------
  // Auth & Invitations
  // -------------------------------------------------------------------------

  router.get('/auth/csrf', (_req, res) => {
    const token = crypto.randomBytes(24).toString('base64url');
    store.csrfTokens.add(token);
    res.cookie(CSRF_COOKIE_NAME, token, {
      httpOnly: false,
      sameSite: 'lax',
      path: '/',
    });
    res.json({
      token,
      headerName: CSRF_HEADER_NAME,
      cookieName: CSRF_COOKIE_NAME,
    });
  });

  router.post('/auth/login', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!email || !password) {
      return sendError(res, req, 400, 'BAD_REQUEST', 'Email and password are required.');
    }

    const user = store.users.find((u) => u.email.toLowerCase() === email);
    if (!user || user.status !== 'active') {
      return sendError(res, req, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    if (user.passwordHash && user.passwordSalt) {
      if (!verifyPasswordHash(password, user.passwordSalt, user.passwordHash)) {
        return sendError(res, req, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
      }
    } else if (process.env.DEMO_ADMIN_PASSWORD) {
      const a = Buffer.from(password);
      const b = Buffer.from(process.env.DEMO_ADMIN_PASSWORD);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return sendError(res, req, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
      }
    }

    const authResponse = issueSessionCookies(res, user);
    store.logAudit(authResponse.user, 'Signed In', 'Auth', user.email, 'Authenticated session started.');
    return res.json(authResponse);
  });

  router.post('/auth/refresh', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const cookies = parseCookies(req.headers.cookie);
    const refreshToken = cookies[REFRESH_COOKIE_NAME];
    if (!refreshToken) {
      return sendError(res, req, 401, 'NO_SESSION', 'No active session cookie found.');
    }
    const hash = sha256(refreshToken);
    const existing = store.sessionsByRefreshHash.get(hash);
    if (!existing) {
      return sendError(res, req, 401, 'SESSION_EXPIRED', 'Session expired or revoked.');
    }
    store.sessionsByRefreshHash.delete(hash);
    store.sessionsByAccess.delete(existing.accessToken);
    const user = store.users.find((u) => u.id === existing.userId && u.status === 'active');
    if (!user) {
      return sendError(res, req, 401, 'SESSION_EXPIRED', 'User account is no longer active.');
    }
    return res.json(issueSessionCookies(res, user));
  });

  router.get('/auth/me', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    res.json(user);
  });

  router.post('/auth/logout', (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const refreshToken = cookies[REFRESH_COOKIE_NAME];
    if (refreshToken) {
      const hash = sha256(refreshToken);
      const existing = store.sessionsByRefreshHash.get(hash);
      if (existing) {
        store.sessionsByRefreshHash.delete(hash);
        store.sessionsByAccess.delete(existing.accessToken);
      }
    }
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
    res.status(204).end();
  });

  router.post('/auth/change-password', (req, res) => {
    const authed = requireAuth(req, res);
    if (!authed) return;
    const user = store.users.find((u) => u.id === authed.id);
    if (!user) return sendError(res, req, 404, 'NOT_FOUND', 'User not found.');
    const newPassword = String(req.body?.newPassword ?? '');
    if (newPassword.length < 12) {
      return sendError(res, req, 400, 'VALIDATION_ERROR', 'New password must be at least 12 characters.');
    }
    const { salt, hash } = hashPassword(newPassword);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    user.updatedAt = nowIso();

    for (const [acc, s] of store.sessionsByAccess.entries()) {
      if (s.userId === user.id) {
        store.sessionsByAccess.delete(acc);
        store.sessionsByRefreshHash.delete(s.refreshTokenHash);
      }
    }
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
    store.logAudit(authed, 'Changed Password', 'Auth', user.email, 'Password updated and sessions revoked.');
    res.status(204).end();
  });

  router.post('/invitations/accept', (req, res) => {
    const token = String(req.body?.token ?? '').trim();
    const password = String(req.body?.password ?? '');
    if (!token || password.length < 12) {
      return sendError(res, req, 400, 'BAD_REQUEST', 'Valid token and strong password are required.');
    }
    const tokenHash = sha256(token);
    const inv = Array.from(store.invitations.values()).find(
      (i) => i.tokenHash === tokenHash && !i.used
    );
    if (!inv) {
      return sendError(res, req, 404, 'INVITATION_INVALID', 'Invitation token is invalid or already used.');
    }
    const user = store.users.find((u) => u.id === inv.userId);
    if (!user) return sendError(res, req, 404, 'NOT_FOUND', 'Invited user not found.');
    const { salt, hash } = hashPassword(password);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    user.status = 'active';
    user.updatedAt = nowIso();
    inv.used = true;
    res.json(store.toPublicUser(user));
  });

  // -------------------------------------------------------------------------
  // Public Platform Config & Bootstrap
  // -------------------------------------------------------------------------

  router.get('/public/bootstrap', (_req, res) => {
    res.json({
      settings: store.websiteSettings,
      adConfig: store.getPublicAdConfig(),
      seoMetadata: store.seoMetadata,
    });
  });

  router.get('/public/seo', (_req, res) => res.json(store.seoMetadata));
  router.get('/public/seo/:pageId', (req, res) => {
    const found = store.seoMetadata.find((s) => s.pageId === req.params.pageId);
    if (!found) return sendError(res, req, 404, 'NOT_FOUND', 'SEO record not found.');
    res.json(found);
  });

  router.get('/public/ad-placements', (_req, res) => res.json(store.getPublicAdConfig()));
  router.get('/public/ad-placements/:id', (req, res) => {
    const found = store.adPlacements.find((p) => p.id === req.params.id);
    if (!found) return sendError(res, req, 404, 'NOT_FOUND', 'Ad placement not found.');
    res.json(found);
  });

  router.get('/public/settings', (_req, res) => res.json(store.websiteSettings));

  router.post('/public/contact-enquiries', (req, res) => {
    const { fullName, email, topic, message, website } = req.body ?? {};
    if (website) {
      return res.status(201).json({
        id: newId('enq'),
        topic: String(topic ?? 'General Enquiry'),
        status: 'new',
        emailDeliveryStatus: 'not_configured',
        message: 'Thank you for contacting ExamThala.',
        createdAt: nowIso(),
      });
    }
    const createdAt = nowIso();
    const record: ContactEnquiryResponse = {
      id: newId('enq'),
      fullName: String(fullName ?? '').trim(),
      email: String(email ?? '').trim(),
      topic: String(topic ?? 'General Enquiry'),
      message: String(message ?? '').trim(),
      status: 'new',
      emailDeliveryStatus: 'not_configured',
      adminNote: null,
      handledByUserId: null,
      handledAt: null,
      createdAt,
      updatedAt: createdAt,
    };
    store.contactEnquiries.unshift(record);
    res.status(201).json({
      id: record.id,
      topic: record.topic,
      status: record.status,
      emailDeliveryStatus: record.emailDeliveryStatus,
      message: 'Your enquiry has been recorded by the ExamThala editorial desk.',
      createdAt,
    });
  });

  router.get('/public/study-resources/:slug/file/metadata', (req, res) => {
    const sr = store.studyResources.find(
      (r) => r.slug === req.params.slug && r.editorialStatus === 'published'
    );
    if (!sr) return sendError(res, req, 404, 'NOT_FOUND', 'Study resource file not found.');
    const file = store.studyResourceFiles.get(sr.id);
    if (!file) return sendError(res, req, 404, 'NOT_FOUND', 'No PDF attached to this resource.');
    const { buffer: _buf, ...meta } = file;
    res.json(meta);
  });

  router.get('/public/study-resources/:slug/file', (req, res) => {
    const sr = store.studyResources.find(
      (r) => r.slug === req.params.slug && r.editorialStatus === 'published'
    );
    const file = sr ? store.studyResourceFiles.get(sr.id) : null;
    if (!file) return sendError(res, req, 404, 'NOT_FOUND', 'No PDF attached to this resource.');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
    res.send(file.buffer);
  });

  // -------------------------------------------------------------------------
  // Public Content Catalog (Published Only)
  // -------------------------------------------------------------------------

  router.get('/public/homepage', (_req, res) => {
    res.json({
      categories: store.categories.filter((c) => c.editorialStatus === 'published'),
      featuredExaminations: store.examinations.filter(
        (e) => e.editorialStatus === 'published' && e.featured
      ),
      latestNotifications: store.notifications
        .filter((n) => n.editorialStatus === 'published')
        .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate))
        .slice(0, 6),
      studyResources: store.studyResources
        .filter((s) => s.editorialStatus === 'published')
        .slice(0, 6),
      roadmaps: store.roadmaps.filter((r) => r.editorialStatus === 'published').slice(0, 4),
      currentAffairs: store.currentAffairs
        .filter((a) => a.editorialStatus === 'published')
        .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate))
        .slice(0, 6),
    });
  });

  router.get('/public/categories', (_req, res) => {
    res.json(
      store.categories
        .filter((c) => c.editorialStatus === 'published')
        .sort((a, b) => a.displayOrder - b.displayOrder)
    );
  });

  router.get('/public/recruiting-bodies', (req, res) => {
    const jurisdiction = req.query.jurisdiction ? String(req.query.jurisdiction) : '';
    const items = store.recruitingBodies.filter(
      (r) => r.editorialStatus === 'published' && (!jurisdiction || r.jurisdiction === jurisdiction)
    );
    res.json(items);
  });

  router.get('/public/examinations', (req, res) => {
    const { q, categoryId, level, recruitmentStatus, featured, page, size, sortBy, sortDir } = req.query;
    const filtered = store.examinations.filter((e) => {
      if (e.editorialStatus !== 'published') return false;
      if (categoryId && e.categoryId !== String(categoryId)) return false;
      if (level && e.level !== String(level)) return false;
      if (recruitmentStatus && e.recruitmentStatus !== String(recruitmentStatus)) return false;
      if (featured !== undefined && String(e.featured) !== String(featured)) return false;
      return matchesQuery(q ? String(q) : undefined, [e.title, e.tamilTitle, e.shortCode, e.summary]);
    });
    res.json(paginate(sortItems(filtered as unknown as Record<string, unknown>[], sortBy, sortDir, 'title'), page, size));
  });

  router.get('/public/examinations/:slug', (req, res) => {
    const found = store.examinations.find(
      (e) => e.slug === req.params.slug && e.editorialStatus === 'published'
    );
    if (!found) return sendError(res, req, 404, 'NOT_FOUND', 'Examination not found.');
    res.json(found);
  });

  router.get('/public/notifications', (req, res) => {
    const { q, examinationId, categoryId, recruitmentStatus, page, size, sortBy, sortDir } = req.query;
    const filtered = store.notifications.filter((n) => {
      if (n.editorialStatus !== 'published') return false;
      if (examinationId && n.examinationId !== String(examinationId)) return false;
      if (categoryId && n.categoryId !== String(categoryId)) return false;
      if (recruitmentStatus && n.recruitmentStatus !== String(recruitmentStatus)) return false;
      return matchesQuery(q ? String(q) : undefined, [n.title, n.tamilTitle, n.summary, n.cycleYear]);
    });
    res.json(
      paginate(
        sortItems(filtered as unknown as Record<string, unknown>[], sortBy, sortDir, 'publishedDate'),
        page,
        size
      )
    );
  });

  router.get('/public/notifications/:slug', (req, res) => {
    const found = store.notifications.find(
      (n) => n.slug === req.params.slug && n.editorialStatus === 'published'
    );
    if (!found) return sendError(res, req, 404, 'NOT_FOUND', 'Notification not found.');
    res.json(found);
  });

  router.get('/public/exam-calendar', (_req, res) => {
    const items = store.notifications
      .filter((n) => n.editorialStatus === 'published')
      .sort((a, b) => String(a.examDate ?? a.applicationEndDate ?? '9999').localeCompare(String(b.examDate ?? b.applicationEndDate ?? '9999')));
    res.json(items);
  });

  router.get('/public/syllabi', (req, res) => {
    const { q, examinationId, page, size } = req.query;
    const filtered = store.syllabi.filter((s) => {
      if (s.editorialStatus !== 'published') return false;
      if (examinationId && s.examinationId !== String(examinationId)) return false;
      return matchesQuery(q ? String(q) : undefined, [s.title, s.overview, s.stage]);
    });
    res.json(paginate(filtered, page, size));
  });

  router.get('/public/syllabi/:slug', (req, res) => {
    const found = store.syllabi.find(
      (s) => s.slug === req.params.slug && s.editorialStatus === 'published'
    );
    if (!found) return sendError(res, req, 404, 'NOT_FOUND', 'Syllabus not found.');
    res.json(found);
  });

  router.get('/public/exam-patterns', (req, res) => {
    const examinationId = req.query.examinationId ? String(req.query.examinationId) : '';
    res.json(
      store.examPatterns.filter(
        (p) => p.editorialStatus === 'published' && (!examinationId || p.examinationId === examinationId)
      )
    );
  });

  router.get('/public/study-resources', (req, res) => {
    const { q, examinationId, categoryId, resourceType, page, size, sortBy, sortDir } = req.query;
    const filtered = store.studyResources.filter((r) => {
      if (r.editorialStatus !== 'published') return false;
      if (examinationId && r.examinationId !== String(examinationId)) return false;
      if (categoryId && r.categoryId !== String(categoryId)) return false;
      if (resourceType && r.resourceType !== String(resourceType)) return false;
      return matchesQuery(q ? String(q) : undefined, [r.title, r.tamilTitle, r.subject, r.summary]);
    });
    res.json(
      paginate(
        sortItems(filtered as unknown as Record<string, unknown>[], sortBy, sortDir, 'publishedDate'),
        page,
        size
      )
    );
  });

  router.get('/public/study-resources/:slug', (req, res) => {
    const found = store.studyResources.find(
      (r) => r.slug === req.params.slug && r.editorialStatus === 'published'
    );
    if (!found) return sendError(res, req, 404, 'NOT_FOUND', 'Study resource not found.');
    res.json(found);
  });

  router.get('/public/roadmaps', (req, res) => {
    const { examinationId, page, size } = req.query;
    const filtered = store.roadmaps.filter((r) => {
      if (r.editorialStatus !== 'published') return false;
      if (examinationId && r.examinationId !== String(examinationId)) return false;
      return true;
    });
    res.json(paginate(filtered, page, size));
  });

  router.get('/public/roadmaps/:slug', (req, res) => {
    const found = store.roadmaps.find(
      (r) => r.slug === req.params.slug && r.editorialStatus === 'published'
    );
    if (!found) return sendError(res, req, 404, 'NOT_FOUND', 'Roadmap not found.');
    res.json(found);
  });

  router.get('/public/strategies', (req, res) => {
    const { examinationId, page, size } = req.query;
    const filtered = store.strategies.filter((s) => {
      if (s.editorialStatus !== 'published') return false;
      if (examinationId && s.examinationId !== String(examinationId)) return false;
      return true;
    });
    res.json(paginate(filtered, page, size));
  });

  router.get('/public/strategies/:slug', (req, res) => {
    const found = store.strategies.find(
      (s) => s.slug === req.params.slug && s.editorialStatus === 'published'
    );
    if (!found) return sendError(res, req, 404, 'NOT_FOUND', 'Strategy not found.');
    res.json(found);
  });

  router.get('/public/cutoffs', (req, res) => {
    const { examinationId, cycleYear } = req.query;
    res.json(
      store.cutoffs.filter((c) => {
        if (c.editorialStatus !== 'published') return false;
        if (examinationId && c.examinationId !== String(examinationId)) return false;
        if (cycleYear && c.cycleYear !== String(cycleYear)) return false;
        return true;
      })
    );
  });

  router.get('/public/current-affairs', (req, res) => {
    const { topic, q, page, size } = req.query;
    const filtered = store.currentAffairs
      .filter((a) => {
        if (a.editorialStatus !== 'published') return false;
        if (topic && a.topic !== String(topic)) return false;
        return matchesQuery(q ? String(q) : undefined, [a.title, a.tamilTitle, a.summary, a.topic]);
      })
      .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));
    res.json(paginate(filtered, page, size));
  });

  router.get('/public/current-affairs/:slug', (req, res) => {
    const found = store.currentAffairs.find(
      (a) => a.slug === req.params.slug && a.editorialStatus === 'published'
    );
    if (!found) return sendError(res, req, 404, 'NOT_FOUND', 'Current affairs article not found.');
    res.json(found);
  });

  router.get('/public/search', (req, res) => {
    const q = String(req.query.q ?? '').trim();
    const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? '12'), 10) || 12));
    res.json({
      query: q,
      examinations: store.examinations
        .filter((e) => e.editorialStatus === 'published' && matchesQuery(q, [e.title, e.tamilTitle, e.shortCode, e.summary]))
        .slice(0, limit),
      notifications: store.notifications
        .filter((n) => n.editorialStatus === 'published' && matchesQuery(q, [n.title, n.tamilTitle, n.summary]))
        .slice(0, limit),
      studyResources: store.studyResources
        .filter((r) => r.editorialStatus === 'published' && matchesQuery(q, [r.title, r.tamilTitle, r.subject, r.summary]))
        .slice(0, limit),
      currentAffairs: store.currentAffairs
        .filter((a) => a.editorialStatus === 'published' && matchesQuery(q, [a.title, a.tamilTitle, a.summary, a.topic]))
        .slice(0, limit),
      syllabi: store.syllabi
        .filter((s) => s.editorialStatus === 'published' && matchesQuery(q, [s.title, s.overview]))
        .slice(0, limit),
    });
  });

  // -------------------------------------------------------------------------
  // Public CBT & Anonymous Attempts
  // -------------------------------------------------------------------------

  router.get('/public/mock-tests', (req, res) => {
    const { examinationId, testType, difficulty, language, featured, q, page, size } = req.query;
    const allPublic = store.mockTests
      .map((mt) => store.toPublicMockTest(mt))
      .filter((mt): mt is PublicMockTestResponse => mt !== null)
      .filter((mt) => {
        if (examinationId && mt.examinationId !== String(examinationId)) return false;
        if (testType && mt.testType !== String(testType)) return false;
        if (difficulty && mt.difficulty !== String(difficulty)) return false;
        if (language && mt.language !== String(language)) return false;
        if (featured !== undefined && String(mt.featured) !== String(featured)) return false;
        return matchesQuery(q ? String(q) : undefined, [mt.title, mt.tamilTitle, mt.description, mt.subject]);
      });
    res.json(paginate(allPublic, page, size));
  });

  router.get('/public/mock-tests/:slug', (req, res) => {
    const mt = store.mockTests.find((m) => m.slug === req.params.slug || m.id === req.params.slug);
    const pub = mt ? store.toPublicMockTest(mt) : null;
    if (!pub) return sendError(res, req, 404, 'NOT_FOUND', 'Mock test not found.');
    res.json(pub);
  });

  router.post('/public/mock-tests/:mockTestId/attempts', (req, res) => {
    const mt = store.mockTests.find(
      (m) => m.id === req.params.mockTestId || m.slug === req.params.mockTestId
    );
    const ver = mt ? store.findPublishedVersion(mt) : null;
    const pub = mt ? store.toPublicMockTest(mt) : null;
    if (!mt || !ver || !pub) {
      return sendError(res, req, 404, 'NOT_FOUND', 'Published mock test not found.');
    }

    const mode = req.body?.mode === 'untimed' ? 'untimed' : 'timed';
    const language = (req.body?.language as 'en' | 'ta' | 'bilingual') || mt.language;

    const publicQuestions: PublicQuestionPayloadResponse[] = [];
    const responses: Record<string, AttemptResponseDto> = {};
    const questionOrder: string[] = [];

    for (const sec of ver.sections) {
      for (const qId of sec.questionIds) {
        const q = store.questions.find((item) => item.id === qId);
        if (!q) continue;
        questionOrder.push(q.id);
        publicQuestions.push(store.toPublicQuestion(q, sec.id));
        responses[q.id] = {
          questionId: q.id,
          selectedOptionId: null,
          status: 'not_visited',
          timeSpentSeconds: 0,
          optionOrder: q.options.map((o) => o.id),
          updatedAt: nowIso(),
        };
      }
    }

    const startedAt = nowIso();
    const deadlineAt =
      mode === 'timed'
        ? new Date(Date.now() + ver.durationMinutes * 60 * 1000).toISOString()
        : null;

    const attempt: TestAttemptDto = {
      id: newId('att'),
      mockTestId: mt.id,
      testVersionId: ver.id,
      mode,
      language,
      startedAt,
      deadlineAt,
      submittedAt: null,
      submissionReason: null,
      questionOrder,
      responses,
    };

    const attemptToken = crypto.randomBytes(24).toString('base64url');
    store.attempts.set(attempt.id, {
      attempt,
      tokenHash: sha256(attemptToken),
      result: null,
    });
    ver.attemptCount += 1;

    res.status(201).json({
      attemptToken,
      attempt,
      test: pub,
      questions: publicQuestions,
    });
  });

  const buildAttemptPayload = (stored: StoredAttempt) => {
    const mt = store.mockTests.find((m) => m.id === stored.attempt.mockTestId)!;
    const ver = mt.versions.find((v) => v.id === stored.attempt.testVersionId) ?? store.findPublishedVersion(mt)!;
    const pub = store.toPublicMockTest(mt)!;
    const questionsPayload: PublicQuestionPayloadResponse[] = [];
    for (const qId of stored.attempt.questionOrder) {
      const q = store.questions.find((item) => item.id === qId);
      if (!q) continue;
      const sec = ver.sections.find((s) => s.questionIds.includes(qId));
      questionsPayload.push(store.toPublicQuestion(q, sec?.id ?? null));
    }
    return { attempt: stored.attempt, test: pub, questions: questionsPayload };
  };

  router.get('/public/attempts/:attemptId', (req, res) => {
    const stored = findAttempt(req, res);
    if (!stored) return;
    res.json(buildAttemptPayload(stored));
  });

  router.get('/public/attempts/:attemptId/questions', (req, res) => {
    const stored = findAttempt(req, res);
    if (!stored) return;
    res.json(buildAttemptPayload(stored).questions);
  });

  router.put('/public/attempts/:attemptId/responses/:questionId', (req, res) => {
    const stored = findAttempt(req, res);
    if (!stored) return;
    const qId = String(req.params.questionId);
    const existing = stored.attempt.responses[qId] ?? {
      questionId: qId,
      selectedOptionId: null,
      status: 'not_visited',
      timeSpentSeconds: 0,
      optionOrder: [],
      updatedAt: nowIso(),
    };
    const updated: AttemptResponseDto = {
      ...existing,
      selectedOptionId: req.body?.selectedOptionId ?? null,
      status: req.body?.status ?? existing.status,
      timeSpentSeconds: Number(req.body?.timeSpentSeconds ?? existing.timeSpentSeconds) || 0,
      updatedAt: nowIso(),
    };
    stored.attempt.responses[qId] = updated;
    res.json(updated);
  });

  router.post('/public/attempts/:attemptId/questions/:questionId/visit', (req, res) => {
    const stored = findAttempt(req, res);
    if (!stored) return;
    const qId = String(req.params.questionId);
    const existing = stored.attempt.responses[qId];
    if (existing && existing.status === 'not_visited') {
      existing.status = 'not_answered';
      existing.updatedAt = nowIso();
    }
    res.json(existing ?? { questionId: qId, status: 'not_answered' });
  });

  router.post('/public/attempts/:attemptId/submit', (req, res) => {
    const stored = findAttempt(req, res);
    if (!stored) return;
    if (stored.result) return res.json(stored.result);

    const mt = store.mockTests.find((m) => m.id === stored.attempt.mockTestId)!;
    const ver = mt.versions.find((v) => v.id === stored.attempt.testVersionId)!;
    const submittedAt = nowIso();
    stored.attempt.submittedAt = submittedAt;
    stored.attempt.submissionReason = String(req.body?.reason ?? 'user_submitted');

    let attemptedCount = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let marksEarned = 0;
    let negativeMarksDeducted = 0;
    const maxMarks = Number((stored.attempt.questionOrder.length * ver.marksPerCorrect).toFixed(2));

    const reviewedQuestions: ReviewedQuestionItemDto[] = [];
    const sectionMap = new Map<string, SectionPerformanceDto>();
    const subjectMap = new Map<string, SubjectPerformanceDto>();

    stored.attempt.questionOrder.forEach((qId, index) => {
      const q = store.questions.find((item) => item.id === qId);
      if (!q) return;
      const sec = ver.sections.find((s) => s.questionIds.includes(qId));
      const sectionId = sec?.id ?? 'sec-default';
      const sectionTitle = sec?.title ?? 'General';
      const resp = stored.attempt.responses[qId];
      const selectedOptionId = resp?.selectedOptionId ?? null;
      const attempted = Boolean(selectedOptionId);
      const correct = attempted && selectedOptionId === q.correctOptionId;
      let marksAwarded = 0;

      if (attempted) {
        attemptedCount += 1;
        if (correct) {
          correctCount += 1;
          marksAwarded = ver.marksPerCorrect;
          marksEarned += marksAwarded;
        } else {
          wrongCount += 1;
          marksAwarded = -ver.negativeMarkPerWrong;
          negativeMarksDeducted += ver.negativeMarkPerWrong;
        }
      }

      if (!sectionMap.has(sectionId)) {
        sectionMap.set(sectionId, {
          sectionId,
          title: sectionTitle,
          totalQuestions: 0,
          correctCount: 0,
          incorrectCount: 0,
          unattemptedCount: 0,
          score: 0,
          maxMarks: 0,
          accuracyPercent: 0,
        });
      }
      const sp = sectionMap.get(sectionId)!;
      sp.totalQuestions += 1;
      sp.maxMarks = Number(sp.maxMarks) + ver.marksPerCorrect;
      sp.score = Number(sp.score) + marksAwarded;
      if (!attempted) sp.unattemptedCount += 1;
      else if (correct) sp.correctCount += 1;
      else sp.incorrectCount += 1;

      if (!subjectMap.has(q.subject)) {
        subjectMap.set(q.subject, {
          subject: q.subject,
          totalQuestions: 0,
          correctCount: 0,
          incorrectCount: 0,
          unattemptedCount: 0,
          accuracyPercent: 0,
        });
      }
      const sub = subjectMap.get(q.subject)!;
      sub.totalQuestions += 1;
      if (!attempted) sub.unattemptedCount += 1;
      else if (correct) sub.correctCount += 1;
      else sub.incorrectCount += 1;

      reviewedQuestions.push({
        questionId: q.id,
        orderIndex: index + 1,
        sectionId,
        sectionTitle,
        subject: q.subject,
        topic: q.topic,
        difficulty: q.difficulty,
        textEn: q.textEn,
        textTa: q.textTa,
        selectedOptionId,
        correctOptionId: ver.allowAnswerReview ? q.correctOptionId : null,
        correct,
        attempted,
        marksAwarded: Number(marksAwarded.toFixed(2)),
        explanationEn: ver.allowAnswerReview ? q.explanationEn : null,
        explanationTa: ver.allowAnswerReview ? q.explanationTa : null,
        options: q.options.map((o) => ({ id: o.id, label: o.label, textEn: o.textEn, textTa: o.textTa })),
        mediaAttachments: q.media ? [q.media] : null,
      });
    });

    const sectionBreakdown = Array.from(sectionMap.values()).map((s) => ({
      ...s,
      score: Number(Number(s.score).toFixed(2)),
      maxMarks: Number(Number(s.maxMarks).toFixed(2)),
      accuracyPercent:
        s.correctCount + s.incorrectCount > 0
          ? Number(((s.correctCount / (s.correctCount + s.incorrectCount)) * 100).toFixed(1))
          : 0,
    }));

    const subjectBreakdown = Array.from(subjectMap.values()).map((s) => ({
      ...s,
      accuracyPercent:
        s.correctCount + s.incorrectCount > 0
          ? Number(((s.correctCount / (s.correctCount + s.incorrectCount)) * 100).toFixed(1))
          : 0,
    }));

    const weakSubjects = subjectBreakdown
      .filter((s) => Number(s.accuracyPercent) < 60 && s.correctCount + s.incorrectCount > 0)
      .map((s) => s.subject);

    const totalQuestions = stored.attempt.questionOrder.length;
    const unattemptedCount = totalQuestions - attemptedCount;
    const finalScore = Number((marksEarned - negativeMarksDeducted).toFixed(2));
    const accuracyPercent =
      attemptedCount > 0 ? Number(((correctCount / attemptedCount) * 100).toFixed(1)) : 0;
    const timeTakenSeconds = Math.max(
      1,
      Math.round((Date.parse(submittedAt) - Date.parse(stored.attempt.startedAt)) / 1000)
    );

    const result: TestResultResponse = {
      id: newId('res'),
      attemptId: stored.attempt.id,
      mockTestId: mt.id,
      testVersionId: ver.id,
      testTitle: mt.title,
      mode: stored.attempt.mode,
      submissionReason: stored.attempt.submissionReason,
      totalQuestions,
      attemptedCount,
      correctCount,
      wrongCount,
      unattemptedCount,
      negativeMarksDeducted: Number(negativeMarksDeducted.toFixed(2)),
      marksEarned: Number(marksEarned.toFixed(2)),
      finalScore,
      maxMarks,
      accuracyPercent,
      timeTakenSeconds,
      sectionBreakdown,
      subjectBreakdown,
      weakSubjects,
      answerReviewAllowed: ver.allowAnswerReview,
      reviewedQuestions: ver.allowAnswerReview ? reviewedQuestions : [],
      submittedAt,
    };

    stored.result = result;
    res.json(result);
  });

  router.get('/public/attempts/:attemptId/result', (req, res) => {
    const stored = findAttempt(req, res);
    if (!stored) return;
    if (!stored.result) return sendError(res, req, 409, 'NOT_SUBMITTED', 'Attempt has not been submitted yet.');
    res.json(stored.result);
  });

  router.get('/public/daily-practice', (req, res) => {
    const limit = Math.min(10, Math.max(1, Number.parseInt(String(req.query.limit ?? '3'), 10) || 3));
    const eligible = store.questions.filter(
      (q) => !q.archived && q.verificationStatus === 'verified' && q.correctOptionId
    );
    res.json(eligible.slice(0, limit).map((q) => store.toPublicQuestion(q, null)));
  });

  router.post('/public/daily-practice/:questionId/check', (req, res) => {
    const q = store.questions.find((item) => item.id === req.params.questionId);
    if (!q || !q.correctOptionId) {
      return sendError(res, req, 404, 'NOT_FOUND', 'Practice question not found.');
    }
    const selectedOptionId = String(req.body?.selectedOptionId ?? '');
    res.json({
      questionId: q.id,
      selectedOptionId,
      correctOptionId: q.correctOptionId,
      correct: selectedOptionId === q.correctOptionId,
      explanationEn: q.explanationEn,
      explanationTa: q.explanationTa,
    });
  });

  const handleIssueReportCreate = (req: Request, res: Response) => {
    const report: QuestionIssueReport = {
      id: newId('iss'),
      questionId: String(req.body?.questionId ?? ''),
      mockTestId: req.body?.mockTestId ? String(req.body.mockTestId) : null,
      issueCategory: req.body?.issueCategory ?? 'Other issue',
      details: String(req.body?.description ?? req.body?.details ?? '').trim(),
      status: 'open',
      reportedAt: nowIso(),
    };
    store.issueReports.unshift(report);
    res.status(201).json(store.toIssueReportResponse(report));
  };

  router.post('/public/issue-reports', handleIssueReportCreate);
  router.post('/public/attempts/:attemptId/issue-reports', handleIssueReportCreate);

  // -------------------------------------------------------------------------
  // Admin Dashboard & Approvals
  // -------------------------------------------------------------------------

  router.get('/admin/dashboard/summary', (req, res) => {
    if (!requireAuth(req, res)) return;
    const allContentGroups: Array<[string, Array<{ id: string; editorialStatus: EditorialStatus; updatedAt: string }>]> = [
      ['Examinations', store.examinations],
      ['Notifications', store.notifications],
      ['Syllabi', store.syllabi],
      ['Study Resources', store.studyResources],
      ['Roadmaps', store.roadmaps],
      ['Current Affairs', store.currentAffairs],
      ['Mock Tests', store.mockTests],
    ];

    const pendingItems: ApprovalQueueItemResponse[] = [];
    const registerPending = (
      entityType: ApprovalEntityType,
      items: Array<{ id: string; editorialStatus: EditorialStatus; updatedAt: string }>,
      titleFn: (x: never) => string,
      ctx: string
    ) => {
      for (const item of items) {
        if (item.editorialStatus === 'pending_review' || item.editorialStatus === 'changes_requested') {
          pendingItems.push({
            entityType,
            id: item.id,
            title: titleFn(item as never),
            editorialStatus: item.editorialStatus,
            updatedAt: item.updatedAt,
            contextLabel: ctx,
          });
        }
      }
    };
    registerPending('examination', store.examinations, (e: Examination) => e.title, 'Examination');
    registerPending('notification', store.notifications, (n: Notification) => n.title, 'Notification');
    registerPending('study_resource', store.studyResources, (s: StudyResource) => s.title, 'Study Resource');
    registerPending('current_affairs', store.currentAffairs, (c: CurrentAffairsArticle) => c.title, 'Current Affairs');

    const totalAttempts = store.attempts.size;
    const submittedAttempts = Array.from(store.attempts.values()).filter((a) => a.result !== null).length;

    res.json({
      totalExaminations: store.examinations.length,
      publishedExaminations: store.examinations.filter((e) => e.editorialStatus === 'published').length,
      totalNotifications: store.notifications.length,
      publishedNotifications: store.notifications.filter((n) => n.editorialStatus === 'published').length,
      totalStudyResources: store.studyResources.length,
      publishedStudyResources: store.studyResources.filter((r) => r.editorialStatus === 'published').length,
      totalPublishedContent: allContentGroups.reduce(
        (acc, [, list]) => acc + list.filter((i) => i.editorialStatus === 'published').length,
        0
      ),
      pendingReviews: pendingItems.filter((i) => i.editorialStatus === 'pending_review').length,
      changesRequestedCount: pendingItems.filter((i) => i.editorialStatus === 'changes_requested').length,
      draftCount: allContentGroups.reduce(
        (acc, [, list]) => acc + list.filter((i) => i.editorialStatus === 'draft').length,
        0
      ),
      totalMockTests: store.mockTests.length,
      publishedMockTests: store.mockTests.filter((m) => m.editorialStatus === 'published').length,
      totalQuestions: store.questions.length,
      verifiedQuestions: store.questions.filter((q) => q.verificationStatus === 'verified').length,
      openIssueReports: store.issueReports.filter((r) => r.status === 'open').length,
      totalTestAttempts: totalAttempts,
      submittedTestAttempts: submittedAttempts,
      inProgressTestAttempts: totalAttempts - submittedAttempts,
      totalPdfImportJobs: store.pdfJobs.length,
      activePdfImportJobs: store.pdfJobs.filter((j) => j.status === 'uploading' || j.status === 'extracting').length,
      readyForVerificationPdfJobs: store.pdfJobs.filter((j) => j.status === 'ready_for_verification').length,
      failedPdfImportJobs: store.pdfJobs.filter((j) => j.status === 'failed').length,
      completedPdfImportJobs: store.pdfJobs.filter((j) => j.status === 'completed').length,
      newContactEnquiries: store.contactEnquiries.filter((e) => e.status === 'new').length,
      moduleInventory: allContentGroups.map(([module, list]) => ({
        module,
        total: list.length,
        published: list.filter((i) => i.editorialStatus === 'published').length,
      })),
      upcomingNotifications: store.notifications
        .filter((n) => n.recruitmentStatus === 'active' || n.recruitmentStatus === 'upcoming')
        .slice(0, 5),
      approvalHighlights: pendingItems.slice(0, 6),
      recentActivities: store.auditLogs.slice(0, 8),
    });
  });

  // Generic CRUD helper for content collections
  function registerContentCrud<T extends { id: string; editorialStatus: EditorialStatus; updatedAt: string }>(
    path: string,
    collection: T[],
    entityLabel: string,
    permissions: string[],
    searchFields: (item: T) => Array<string | null | undefined>,
    extraFilter?: (item: T, query: Request['query']) => boolean,
    softArchive = true
  ) {
    router.get(`/admin/${path}`, (req, res) => {
      if (!requireAuth(req, res, permissions)) return;
      const { q, editorialStatus, page, size, sortBy, sortDir } = req.query;
      const filtered = collection.filter((item) => {
        if (editorialStatus && item.editorialStatus !== String(editorialStatus)) return false;
        if (extraFilter && !extraFilter(item, req.query)) return false;
        return matchesQuery(q ? String(q) : undefined, searchFields(item));
      });
      res.json(
        paginate(
          sortItems(filtered as unknown as Record<string, unknown>[], sortBy, sortDir, 'updatedAt'),
          page,
          size
        )
      );
    });

    router.get(`/admin/${path}/:id`, (req, res) => {
      if (!requireAuth(req, res, permissions)) return;
      const found = collection.find((i) => i.id === req.params.id);
      if (!found) return sendError(res, req, 404, 'NOT_FOUND', `${entityLabel} not found.`);
      res.json(found);
    });

    router.post(`/admin/${path}`, (req, res) => {
      const user = requireAuth(req, res, permissions);
      if (!user) return;
      const created = {
        ...clone(req.body),
        id: newId(path.slice(0, 3)),
        editorialStatus: (req.body?.editorialStatus as EditorialStatus) || 'draft',
        updatedAt: nowIso(),
      } as T;
      collection.unshift(created);
      const title = String((created as Record<string, unknown>).title ?? (created as Record<string, unknown>).name ?? created.id);
      store.logAudit(user, `Created ${entityLabel}`, entityLabel, title, `Created with status ${created.editorialStatus}.`);
      res.status(201).json(created);
    });

    router.put(`/admin/${path}/:id`, (req, res) => {
      const user = requireAuth(req, res, permissions);
      if (!user) return;
      const idx = collection.findIndex((i) => i.id === req.params.id);
      if (idx === -1) return sendError(res, req, 404, 'NOT_FOUND', `${entityLabel} not found.`);
      const updated = {
        ...collection[idx],
        ...clone(req.body),
        id: collection[idx].id,
        updatedAt: nowIso(),
      } as T;
      collection[idx] = updated;
      const title = String((updated as Record<string, unknown>).title ?? (updated as Record<string, unknown>).name ?? updated.id);
      store.logAudit(user, `Updated ${entityLabel}`, entityLabel, title, 'Updated record details.');
      res.json(updated);
    });

    router.patch(`/admin/${path}/:id/editorial-status`, (req, res) => {
      const user = requireAuth(req, res, permissions);
      if (!user) return;
      const item = collection.find((i) => i.id === req.params.id);
      if (!item) return sendError(res, req, 404, 'NOT_FOUND', `${entityLabel} not found.`);
      const prev = item.editorialStatus;
      const next = (req.body?.nextStatus as EditorialStatus) || prev;
      item.editorialStatus = next;
      item.updatedAt = nowIso();
      const title = String((item as Record<string, unknown>).title ?? (item as Record<string, unknown>).name ?? item.id);
      store.editorialReviews.unshift({
        id: newId('rev'),
        entityType: path.replace(/-/g, '_'),
        entityId: item.id,
        entityTitle: title,
        fromStatus: prev,
        toStatus: next,
        reviewComment: req.body?.comment ?? null,
        reviewerUserId: user.id,
        reviewerName: user.displayName,
        reviewerRole: user.roleName ?? 'Staff',
        createdAt: nowIso(),
      });
      store.logAudit(user, `Status: ${next}`, entityLabel, title, `Moved from ${prev} to ${next}.`);
      res.json(item);
    });

    router.post(`/admin/${path}/:id/duplicate`, (req, res) => {
      const user = requireAuth(req, res, permissions);
      if (!user) return;
      const orig = collection.find((i) => i.id === req.params.id);
      if (!orig) return sendError(res, req, 404, 'NOT_FOUND', `${entityLabel} not found.`);
      const copy = clone(orig) as Record<string, unknown>;
      copy.id = newId(path.slice(0, 3));
      copy.editorialStatus = 'draft';
      copy.updatedAt = nowIso();
      if (typeof copy.slug === 'string') copy.slug = `${copy.slug}-copy-${Date.now().toString(36).slice(-4)}`;
      if (typeof copy.title === 'string') copy.title = `${copy.title} (Copy)`;
      collection.unshift(copy as T);
      res.status(201).json(copy);
    });

    router.delete(`/admin/${path}/:id`, (req, res) => {
      const user = requireAuth(req, res, permissions);
      if (!user) return;
      const idx = collection.findIndex((i) => i.id === req.params.id);
      if (idx === -1) return sendError(res, req, 404, 'NOT_FOUND', `${entityLabel} not found.`);
      if (softArchive) {
        collection[idx].editorialStatus = 'archived';
        collection[idx].updatedAt = nowIso();
        res.json(collection[idx]);
      } else {
        collection.splice(idx, 1);
        res.status(204).end();
      }
      store.logAudit(user, softArchive ? `Archived ${entityLabel}` : `Deleted ${entityLabel}`, entityLabel, req.params.id, 'Removed from active catalog.');
    });
  }

  registerContentCrud('categories', store.categories, 'Category', ['exams:write', 'approvals:manage'], (c) => [c.name, c.tamilName, c.slug, c.description], undefined, false);
  registerContentCrud('recruiting-bodies', store.recruitingBodies, 'RecruitingBody', ['exams:write', 'approvals:manage'], (r) => [r.name, r.acronym, r.slug], (r, q) => !q.jurisdiction || r.jurisdiction === String(q.jurisdiction), false);
  registerContentCrud('examinations', store.examinations, 'Examination', ['exams:write', 'approvals:manage'], (e) => [e.title, e.tamilTitle, e.shortCode, e.slug], (e, q) => (!q.categoryId || e.categoryId === String(q.categoryId)) && (!q.level || e.level === String(q.level)) && (!q.recruitmentStatus || e.recruitmentStatus === String(q.recruitmentStatus)));
  registerContentCrud('notifications', store.notifications, 'Notification', ['notifications:draft', 'notifications:publish', 'approvals:manage'], (n) => [n.title, n.tamilTitle, n.summary, n.slug], (n, q) => (!q.examinationId || n.examinationId === String(q.examinationId)) && (!q.categoryId || n.categoryId === String(q.categoryId)) && (!q.recruitmentStatus || n.recruitmentStatus === String(q.recruitmentStatus)));
  registerContentCrud('syllabi', store.syllabi, 'Syllabus', ['study_resources:write', 'approvals:manage'], (s) => [s.title, s.overview, s.slug], (s, q) => !q.examinationId || s.examinationId === String(q.examinationId));
  registerContentCrud('exam-patterns', store.examPatterns, 'ExamPattern', ['study_resources:write', 'approvals:manage'], (p) => [p.title, p.stage], (p, q) => !q.examinationId || p.examinationId === String(q.examinationId));
  registerContentCrud('study-resources', store.studyResources, 'StudyResource', ['study_resources:write', 'approvals:manage'], (r) => [r.title, r.tamilTitle, r.subject, r.summary], (r, q) => (!q.examinationId || r.examinationId === String(q.examinationId)) && (!q.resourceType || r.resourceType === String(q.resourceType)));
  registerContentCrud('roadmaps', store.roadmaps, 'PreparationRoadmap', ['study_resources:write', 'approvals:manage'], (r) => [r.title, r.summary, r.targetAudience], (r, q) => !q.examinationId || r.examinationId === String(q.examinationId));
  registerContentCrud('strategies', store.strategies, 'PreparationStrategy', ['study_resources:write', 'approvals:manage'], (s) => [s.title, s.focusArea, s.summary], (s, q) => !q.examinationId || s.examinationId === String(q.examinationId));
  registerContentCrud('cutoffs', store.cutoffs, 'CutoffRecord', ['study_resources:write', 'approvals:manage'], (c) => [c.cycleYear, c.stage, c.categoryLabel, c.notes], (c, q) => (!q.examinationId || c.examinationId === String(q.examinationId)) && (!q.cycleYear || c.cycleYear === String(q.cycleYear)), false);
  registerContentCrud('current-affairs', store.currentAffairs, 'CurrentAffairsArticle', ['current_affairs:write', 'approvals:manage'], (a) => [a.title, a.tamilTitle, a.summary, a.topic], (a, q) => !q.topic || a.topic === String(q.topic));

  // Approvals Queue
  const approvalSources = (): Array<{ entityType: ApprovalEntityType; list: Array<{ id: string; editorialStatus: EditorialStatus; updatedAt: string }>; titleOf: (i: Record<string, unknown>) => string; label: string }> => [
    { entityType: 'category', list: store.categories, titleOf: (i) => String(i.name ?? i.id), label: 'Category' },
    { entityType: 'recruiting_body', list: store.recruitingBodies, titleOf: (i) => String(i.name ?? i.id), label: 'Recruiting Body' },
    { entityType: 'examination', list: store.examinations, titleOf: (i) => String(i.title ?? i.id), label: 'Examination' },
    { entityType: 'notification', list: store.notifications, titleOf: (i) => String(i.title ?? i.id), label: 'Notification' },
    { entityType: 'syllabus', list: store.syllabi, titleOf: (i) => String(i.title ?? i.id), label: 'Syllabus' },
    { entityType: 'exam_pattern', list: store.examPatterns, titleOf: (i) => String(i.title ?? i.id), label: 'Exam Pattern' },
    { entityType: 'study_resource', list: store.studyResources, titleOf: (i) => String(i.title ?? i.id), label: 'Study Resource' },
    { entityType: 'roadmap', list: store.roadmaps, titleOf: (i) => String(i.title ?? i.id), label: 'Roadmap' },
    { entityType: 'strategy', list: store.strategies, titleOf: (i) => String(i.title ?? i.id), label: 'Strategy' },
    { entityType: 'cutoff', list: store.cutoffs, titleOf: (i) => `${String(i.cycleYear)} ${String(i.stage)} ${String(i.categoryLabel)}`, label: 'Cutoff' },
    { entityType: 'current_affairs', list: store.currentAffairs, titleOf: (i) => String(i.title ?? i.id), label: 'Current Affairs' },
  ];

  router.get('/admin/approvals/queue', (req, res) => {
    if (!requireAuth(req, res, ['approvals:manage'])) return;
    const { status, entityType, q, page, size } = req.query;
    const items: ApprovalQueueItemResponse[] = [];
    for (const src of approvalSources()) {
      if (entityType && src.entityType !== String(entityType)) continue;
      for (const item of src.list) {
        if (status && item.editorialStatus !== String(status)) continue;
        const title = src.titleOf(item as unknown as Record<string, unknown>);
        if (!matchesQuery(q ? String(q) : undefined, [title, src.label])) continue;
        items.push({
          entityType: src.entityType,
          id: item.id,
          title,
          editorialStatus: item.editorialStatus,
          updatedAt: item.updatedAt,
          contextLabel: src.label,
        });
      }
    }
    res.json(paginate(sortItems(items as unknown as Record<string, unknown>[], 'updatedAt', 'desc'), page, size));
  });

  router.get('/admin/approvals/history', (req, res) => {
    if (!requireAuth(req, res, ['approvals:manage'])) return;
    res.json(paginate(store.editorialReviews, req.query.page, req.query.size));
  });

  router.get('/admin/approvals/:entityType/:id/reviews', (req, res) => {
    if (!requireAuth(req, res, ['approvals:manage'])) return;
    res.json(
      store.editorialReviews.filter(
        (r) => r.entityType === req.params.entityType && r.entityId === req.params.id
      )
    );
  });

  router.patch('/admin/approvals/:entityType/:id', (req, res) => {
    const user = requireAuth(req, res, ['approvals:manage']);
    if (!user) return;
    const src = approvalSources().find((s) => s.entityType === req.params.entityType);
    const item = src?.list.find((i) => i.id === req.params.id);
    if (!src || !item) return sendError(res, req, 404, 'NOT_FOUND', 'Approval item not found.');
    const prev = item.editorialStatus;
    const next = (req.body?.nextStatus as EditorialStatus) || prev;
    item.editorialStatus = next;
    item.updatedAt = nowIso();
    const title = src.titleOf(item as unknown as Record<string, unknown>);
    store.editorialReviews.unshift({
      id: newId('rev'),
      entityType: src.entityType,
      entityId: item.id,
      entityTitle: title,
      fromStatus: prev,
      toStatus: next,
      reviewComment: req.body?.comment ?? null,
      reviewerUserId: user.id,
      reviewerName: user.displayName,
      reviewerRole: user.roleName ?? 'Staff',
      createdAt: nowIso(),
    });
    store.logAudit(user, `Approval: ${next}`, src.label, title, `Moved from ${prev} to ${next}.`);
    res.json({
      entityType: src.entityType,
      id: item.id,
      title,
      editorialStatus: item.editorialStatus,
      updatedAt: item.updatedAt,
      contextLabel: src.label,
    });
  });

  // -------------------------------------------------------------------------
  // Admin Question Bank, Issue Reports, Mock Tests & PDF Imports
  // -------------------------------------------------------------------------

  router.get('/admin/questions', (req, res) => {
    if (!requireAuth(req, res, ['question_bank:verify', 'mock_tests:review'])) return;
    const { examinationId, subject, topic, difficulty, language, source, verificationStatus, archived, q, page, size } = req.query;
    const filtered = store.questions.filter((item) => {
      if (examinationId && item.examinationId !== String(examinationId)) return false;
      if (subject && item.subject !== String(subject)) return false;
      if (topic && item.topic !== String(topic)) return false;
      if (difficulty && item.difficulty !== String(difficulty)) return false;
      if (language && item.language !== String(language)) return false;
      if (source && item.source !== String(source)) return false;
      if (verificationStatus && item.verificationStatus !== String(verificationStatus)) return false;
      if (archived !== undefined && String(item.archived) !== String(archived)) return false;
      return matchesQuery(q ? String(q) : undefined, [item.textEn, item.textTa, item.subject, item.topic]);
    });
    res.json(paginate(filtered, page, size));
  });

  router.get('/admin/questions/:id', (req, res) => {
    if (!requireAuth(req, res, ['question_bank:verify', 'mock_tests:review'])) return;
    const q = store.questions.find((i) => i.id === req.params.id);
    if (!q) return sendError(res, req, 404, 'NOT_FOUND', 'Question not found.');
    res.json(q);
  });

  router.post('/admin/questions', (req, res) => {
    const user = requireAuth(req, res, ['question_bank:verify']);
    if (!user) return;
    const body = req.body ?? {};
    const created: Question = {
      id: newId('q'),
      examinationId: body.examinationId ?? null,
      subject: String(body.subject ?? 'General Studies'),
      topic: body.topic ?? null,
      difficulty: body.difficulty ?? 'moderate',
      language: body.language ?? 'en',
      textEn: String(body.textEn ?? ''),
      textTa: body.textTa ?? null,
      options: Array.isArray(body.options) ? body.options : [],
      correctOptionId: body.correctOptionId ?? null,
      explanationEn: body.explanationEn ?? null,
      explanationTa: body.explanationTa ?? null,
      marks: Number(body.marks ?? 1),
      negativeMarks: Number(body.negativeMarks ?? 0),
      source: body.source ?? 'manual',
      verificationStatus: body.correctOptionId ? body.verificationStatus ?? 'verified' : 'missing_answer',
      sourcePdfJobId: null,
      sourcePageNumber: null,
      extractionWarning: null,
      duplicateSimilarityPercent: null,
      archived: false,
      media: body.media ?? null,
      updatedAt: nowIso(),
    };
    store.questions.unshift(created);
    store.logAudit(user, 'Created Question', 'Question', created.subject, created.textEn.slice(0, 80));
    res.status(201).json(created);
  });

  router.put('/admin/questions/:id', (req, res) => {
    const user = requireAuth(req, res, ['question_bank:verify']);
    if (!user) return;
    const idx = store.questions.findIndex((i) => i.id === req.params.id);
    if (idx === -1) return sendError(res, req, 404, 'NOT_FOUND', 'Question not found.');
    store.questions[idx] = { ...store.questions[idx], ...clone(req.body), id: store.questions[idx].id, updatedAt: nowIso() };
    res.json(store.questions[idx]);
  });

  router.post('/admin/questions/:id/duplicate', (req, res) => {
    if (!requireAuth(req, res, ['question_bank:verify'])) return;
    const orig = store.questions.find((i) => i.id === req.params.id);
    if (!orig) return sendError(res, req, 404, 'NOT_FOUND', 'Question not found.');
    const copy: Question = { ...clone(orig), id: newId('q'), updatedAt: nowIso() };
    store.questions.unshift(copy);
    res.status(201).json(copy);
  });

  router.patch('/admin/questions/:id/archive', (req, res) => {
    if (!requireAuth(req, res, ['question_bank:verify'])) return;
    const q = store.questions.find((i) => i.id === req.params.id);
    if (!q) return sendError(res, req, 404, 'NOT_FOUND', 'Question not found.');
    q.archived = String(req.query.archived) === 'true';
    q.updatedAt = nowIso();
    res.json(q);
  });

  router.patch('/admin/questions/:id/verification', (req, res) => {
    if (!requireAuth(req, res, ['question_bank:verify'])) return;
    const q = store.questions.find((i) => i.id === req.params.id);
    if (!q) return sendError(res, req, 404, 'NOT_FOUND', 'Question not found.');
    q.verificationStatus = String(req.query.status ?? q.verificationStatus) as Question['verificationStatus'];
    if (req.query.extractionWarning !== undefined) {
      q.extractionWarning = String(req.query.extractionWarning) || null;
    }
    q.updatedAt = nowIso();
    res.json(q);
  });

  router.post('/admin/questions/bulk-categorize', (req, res) => {
    if (!requireAuth(req, res, ['question_bank:verify'])) return;
    const ids: string[] = Array.isArray(req.body?.questionIds) ? req.body.questionIds : [];
    let updatedCount = 0;
    for (const id of ids) {
      const q = store.questions.find((i) => i.id === id);
      if (!q) continue;
      if (req.body.examinationId) q.examinationId = req.body.examinationId;
      if (req.body.subject) q.subject = req.body.subject;
      if (req.body.topic) q.topic = req.body.topic;
      if (req.body.difficulty) q.difficulty = req.body.difficulty;
      q.updatedAt = nowIso();
      updatedCount += 1;
    }
    res.json({ updatedCount });
  });

  router.get('/admin/issue-reports', (req, res) => {
    if (!requireAuth(req, res, ['issue_reports:resolve', 'question_bank:verify'])) return;
    const { status, mockTestId, questionId, page, size } = req.query;
    const filtered = store.issueReports
      .filter((r) => (!status || r.status === String(status)) && (!mockTestId || r.mockTestId === String(mockTestId)) && (!questionId || r.questionId === String(questionId)))
      .map(store.toIssueReportResponse);
    res.json(paginate(filtered, page, size));
  });

  router.patch('/admin/issue-reports/:id', (req, res) => {
    if (!requireAuth(req, res, ['issue_reports:resolve'])) return;
    const r = store.issueReports.find((i) => i.id === req.params.id);
    if (!r) return sendError(res, req, 404, 'NOT_FOUND', 'Issue report not found.');
    if (req.body?.status) r.status = req.body.status;
    res.json(store.toIssueReportResponse(r));
  });

  router.get('/admin/mock-tests/analytics', (req, res) => {
    if (!requireAuth(req, res, ['mock_tests:review'])) return;
    const submittedResults = Array.from(store.attempts.values())
      .map((a) => a.result)
      .filter((r): r is TestResultResponse => r !== null);
    const totalAttempts = store.attempts.size;
    const completedAttempts = submittedResults.length;
    const avg = (arr: number[]) => (arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : 0);

    res.json({
      totalAttempts,
      completedAttempts,
      incompleteAttempts: totalAttempts - completedAttempts,
      averageScore: avg(submittedResults.map((r) => Number(r.finalScore))),
      averageAccuracyPercent: avg(submittedResults.map((r) => Number(r.accuracyPercent))),
      averageTimeTakenSeconds: Math.round(avg(submittedResults.map((r) => r.timeTakenSeconds))),
      openIssueReports: store.issueReports.filter((r) => r.status === 'open').length,
      testBreakdown: store.mockTests.map((mt) => {
        const rows = submittedResults.filter((r) => r.mockTestId === mt.id);
        const pub = store.findPublishedVersion(mt);
        const qCount = pub ? pub.sections.reduce((acc, s) => acc + s.questionIds.length, 0) : 0;
        return {
          mockTestId: mt.id,
          title: mt.title,
          testType: mt.testType,
          totalAttempts: rows.length,
          completedAttempts: rows.length,
          incompleteAttempts: 0,
          averageScore: avg(rows.map((r) => Number(r.finalScore))),
          averageAccuracyPercent: avg(rows.map((r) => Number(r.accuracyPercent))),
          maxMarks: pub ? Number((qCount * pub.marksPerCorrect).toFixed(2)) : 0,
        };
      }),
      versionBreakdown: [],
      sectionBreakdown: [],
      subjectBreakdown: [],
      questionBreakdown: [],
    });
  });

  router.get('/admin/mock-tests', (req, res) => {
    if (!requireAuth(req, res, ['mock_tests:review'])) return;
    const { q, examinationId, testType, difficulty, editorialStatus, page, size } = req.query;
    const filtered = store.mockTests
      .filter((m) => {
        if (examinationId && m.examinationId !== String(examinationId)) return false;
        if (testType && m.testType !== String(testType)) return false;
        if (difficulty && m.difficulty !== String(difficulty)) return false;
        if (editorialStatus && m.editorialStatus !== String(editorialStatus)) return false;
        return matchesQuery(q ? String(q) : undefined, [m.title, m.tamilTitle, m.slug]);
      })
      .map(store.toAdminMockTestResponse);
    res.json(paginate(filtered, page, size));
  });

  router.get('/admin/mock-tests/:id', (req, res) => {
    if (!requireAuth(req, res, ['mock_tests:review'])) return;
    const mt = store.mockTests.find((m) => m.id === req.params.id);
    if (!mt) return sendError(res, req, 404, 'NOT_FOUND', 'Mock test not found.');
    res.json(store.toAdminMockTestResponse(mt));
  });

  router.post('/admin/mock-tests', (req, res) => {
    const user = requireAuth(req, res, ['mock_tests:review']);
    if (!user) return;
    const body = req.body ?? {};
    const mtId = newId('mt');
    const verId = newId('ver');
    const version: TestVersion = {
      id: verId,
      mockTestId: mtId,
      versionNumber: 'v1.0',
      editorialStatus: 'draft',
      isLockedByAttempts: false,
      attemptCount: 0,
      durationMinutes: Number(body.durationMinutes ?? 30),
      timedModeSupported: Boolean(body.timedModeSupported ?? true),
      untimedModeSupported: Boolean(body.untimedModeSupported ?? true),
      marksPerCorrect: Number(body.marksPerCorrect ?? 1),
      negativeMarkPerWrong: Number(body.negativeMarkPerWrong ?? 0),
      shuffleQuestions: Boolean(body.shuffleQuestions ?? false),
      shuffleOptions: Boolean(body.shuffleOptions ?? false),
      allowReattempt: Boolean(body.allowReattempt ?? true),
      allowAnswerReview: Boolean(body.allowAnswerReview ?? true),
      scheduledPublishAt: body.scheduledPublishAt ?? null,
      availabilityStart: body.availabilityStart ?? null,
      availabilityEnd: body.availabilityEnd ?? null,
      sections: Array.isArray(body.sections)
        ? body.sections.map((s: { id?: string; title: string; subject: string; questionIds?: string[] }) => ({
            id: s.id || newId('sec'),
            title: s.title,
            subject: s.subject,
            questionIds: Array.isArray(s.questionIds) ? s.questionIds : [],
          }))
        : [],
    };
    const mt: MockTest = {
      id: mtId,
      slug: String(body.slug || body.title || mtId).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      title: String(body.title ?? 'Untitled Mock Test'),
      tamilTitle: body.tamilTitle ?? null,
      description: body.description ?? '',
      examinationId: body.examinationId ?? '',
      subject: body.subject ?? '',
      topic: body.topic ?? '',
      difficulty: body.difficulty ?? 'moderate',
      language: body.language ?? 'en',
      testType: body.testType ?? 'full_length',
      activeVersionId: verId,
      versions: [version],
      editorialStatus: 'draft',
      featured: Boolean(body.featured),
      updatedAt: nowIso(),
    };
    store.mockTests.unshift(mt);
    store.logAudit(user, 'Created Mock Test', 'MockTest', mt.title, 'Draft version v1.0 created.');
    res.status(201).json(store.toAdminMockTestResponse(mt));
  });

  router.put('/admin/mock-tests/:id', (req, res) => {
    const user = requireAuth(req, res, ['mock_tests:review']);
    if (!user) return;
    const mt = store.mockTests.find((m) => m.id === req.params.id);
    if (!mt) return sendError(res, req, 404, 'NOT_FOUND', 'Mock test not found.');
    const body = req.body ?? {};
    mt.title = body.title ?? mt.title;
    mt.tamilTitle = body.tamilTitle !== undefined ? body.tamilTitle : mt.tamilTitle;
    mt.description = body.description ?? mt.description;
    mt.difficulty = body.difficulty ?? mt.difficulty;
    mt.language = body.language ?? mt.language;
    mt.testType = body.testType ?? mt.testType;
    mt.featured = body.featured ?? mt.featured;
    mt.updatedAt = nowIso();
    const ver = mt.versions.find((v) => v.id === mt.activeVersionId) ?? mt.versions[0];
    if (ver && !ver.isLockedByAttempts) {
      ver.durationMinutes = Number(body.durationMinutes ?? ver.durationMinutes);
      ver.marksPerCorrect = Number(body.marksPerCorrect ?? ver.marksPerCorrect);
      ver.negativeMarkPerWrong = Number(body.negativeMarkPerWrong ?? ver.negativeMarkPerWrong);
      if (Array.isArray(body.sections)) {
        ver.sections = body.sections.map((s: { id?: string; title: string; subject: string; questionIds?: string[] }) => ({
          id: s.id || newId('sec'),
          title: s.title,
          subject: s.subject,
          questionIds: Array.isArray(s.questionIds) ? s.questionIds : [],
        }));
      }
    }
    store.logAudit(user, 'Updated Mock Test', 'MockTest', mt.title, 'Updated mock test configuration.');
    res.json(store.toAdminMockTestResponse(mt));
  });

  router.get('/admin/mock-tests/:id/versions/:versionId/validation', (req, res) => {
    if (!requireAuth(req, res, ['mock_tests:review'])) return;
    const mt = store.mockTests.find((m) => m.id === req.params.id);
    const ver = mt?.versions.find((v) => v.id === req.params.versionId);
    if (!mt || !ver) return sendError(res, req, 404, 'NOT_FOUND', 'Mock test version not found.');
    res.json(store.validateVersion(ver));
  });

  router.post('/admin/mock-tests/:id/submit-review', (req, res) => {
    if (!requireAuth(req, res, ['mock_tests:review'])) return;
    const mt = store.mockTests.find((m) => m.id === req.params.id);
    if (!mt) return sendError(res, req, 404, 'NOT_FOUND', 'Mock test not found.');
    mt.editorialStatus = 'pending_review';
    mt.updatedAt = nowIso();
    res.json(store.toAdminMockTestResponse(mt));
  });

  router.post('/admin/mock-tests/:id/revisions', (req, res) => {
    if (!requireAuth(req, res, ['mock_tests:review'])) return;
    const mt = store.mockTests.find((m) => m.id === req.params.id);
    if (!mt) return sendError(res, req, 404, 'NOT_FOUND', 'Mock test not found.');
    const base = mt.versions[mt.versions.length - 1];
    const nextVer: TestVersion = {
      ...clone(base),
      id: newId('ver'),
      versionNumber: `v${mt.versions.length + 1}.0`,
      editorialStatus: 'draft',
      isLockedByAttempts: false,
      attemptCount: 0,
    };
    mt.versions.push(nextVer);
    mt.activeVersionId = nextVer.id;
    mt.updatedAt = nowIso();
    res.status(201).json(store.toAdminMockTestResponse(mt));
  });

  router.post('/admin/mock-tests/:id/versions/:versionId/publish', (req, res) => {
    const user = requireAuth(req, res, ['mock_tests:publish', 'mock_tests:review']);
    if (!user) return;
    const mt = store.mockTests.find((m) => m.id === req.params.id);
    const ver = mt?.versions.find((v) => v.id === req.params.versionId);
    if (!mt || !ver) return sendError(res, req, 404, 'NOT_FOUND', 'Mock test version not found.');
    const report = store.validateVersion(ver);
    if (!report.isValidToPublish) {
      return sendError(res, req, 400, 'VALIDATION_FAILED', report.blockingReasons[0] || 'Mock test validation failed.');
    }
    ver.editorialStatus = 'published';
    mt.activeVersionId = ver.id;
    mt.editorialStatus = 'published';
    mt.updatedAt = nowIso();
    store.logAudit(user, 'Published Mock Test', 'MockTest', `${mt.title} (${ver.versionNumber})`, 'Published live.');
    res.json(store.toAdminMockTestResponse(mt));
  });

  router.post('/admin/mock-tests/:id/archive', (req, res) => {
    if (!requireAuth(req, res, ['mock_tests:review'])) return;
    const mt = store.mockTests.find((m) => m.id === req.params.id);
    if (!mt) return sendError(res, req, 404, 'NOT_FOUND', 'Mock test not found.');
    mt.editorialStatus = 'archived';
    mt.updatedAt = nowIso();
    res.json(store.toAdminMockTestResponse(mt));
  });

  // PDF Imports
  router.get('/admin/pdf-imports/ocr-status', (_req, res) => {
    res.json({
      available: false,
      message: 'Tesseract OCR is unavailable in the Node.js preview runtime. Digital PDF review and manual entry are supported.',
    });
  });

  router.get('/admin/pdf-imports', (req, res) => {
    if (!requireAuth(req, res, ['question_bank:verify'])) return;
    res.json(paginate(store.pdfJobs.map(store.toPdfJobResponse), req.query.page, req.query.size));
  });

  router.get('/admin/pdf-imports/:jobId', (req, res) => {
    if (!requireAuth(req, res, ['question_bank:verify'])) return;
    const job = store.pdfJobs.find((j) => j.id === req.params.jobId);
    if (!job) return sendError(res, req, 404, 'NOT_FOUND', 'PDF import job not found.');
    res.json(store.toPdfJobResponse(job));
  });

  router.get('/admin/pdf-imports/:jobId/progress', (req, res) => {
    if (!requireAuth(req, res, ['question_bank:verify'])) return;
    const job = store.pdfJobs.find((j) => j.id === req.params.jobId);
    if (!job) return sendError(res, req, 404, 'NOT_FOUND', 'PDF import job not found.');
    res.json({
      id: job.id,
      status: job.status,
      totalPages: job.totalPages,
      processedPages: job.processedPages,
      progressPercent: job.totalPages > 0 ? Math.round((job.processedPages / job.totalPages) * 100) : 100,
      extractedQuestionCount: job.extractedQuestions.length,
      verifiedQuestionCount: job.extractedQuestions.filter((q) => q.verificationStatus === 'verified').length,
      promotedQuestionCount: 0,
      ocrAttempted: job.ocrPages.length > 0,
      ocrAvailable: false,
      ocrPageDetails: [],
      errorMessage: job.errorMessage,
      lastHeartbeatAt: nowIso(),
      updatedAt: job.createdAt,
    });
  });

  router.get('/admin/pdf-imports/:jobId/extracted', (req, res) => {
    if (!requireAuth(req, res, ['question_bank:verify'])) return;
    const job = store.pdfJobs.find((j) => j.id === req.params.jobId);
    if (!job) return sendError(res, req, 404, 'NOT_FOUND', 'PDF import job not found.');
    res.json(store.toPdfJobResponse(job).extractedQuestions);
  });

  router.patch('/admin/pdf-imports/:jobId/extracted/:extractedId', (req, res) => {
    if (!requireAuth(req, res, ['question_bank:verify'])) return;
    const job = store.pdfJobs.find((j) => j.id === req.params.jobId);
    const eq = job?.extractedQuestions.find((q) => q.id === req.params.extractedId);
    if (!job || !eq) return sendError(res, req, 404, 'NOT_FOUND', 'Extracted question not found.');
    Object.assign(eq, req.body);
    if (req.body?.clearCorrectOption) eq.correctOptionId = null;
    if (req.body?.clearWarning) eq.extractionWarning = null;
    eq.verificationStatus = eq.correctOptionId ? 'verified' : 'missing_answer';
    res.json(store.toPdfJobResponse(job).extractedQuestions.find((q) => q.id === eq.id));
  });

  router.post('/admin/pdf-imports/:jobId/finalize', (req, res) => {
    if (!requireAuth(req, res, ['question_bank:verify'])) return;
    const job = store.pdfJobs.find((j) => j.id === req.params.jobId);
    if (!job) return sendError(res, req, 404, 'NOT_FOUND', 'PDF import job not found.');
    const importedIds: string[] = [];
    for (const eq of job.extractedQuestions) {
      if (!eq.correctOptionId) continue;
      const newQ: Question = {
        id: newId('q'),
        examinationId: job.examinationId,
        subject: eq.subject,
        topic: eq.topic,
        difficulty: eq.difficulty,
        language: job.language,
        textEn: eq.textEn,
        textTa: eq.textTa,
        options: eq.options,
        correctOptionId: eq.correctOptionId,
        explanationEn: eq.explanationEn,
        explanationTa: eq.explanationTa,
        marks: Number(req.body?.defaultMarks ?? 1),
        negativeMarks: Number(req.body?.defaultNegativeMarks ?? 0),
        source: 'pdf_import',
        verificationStatus: 'verified',
        sourcePdfJobId: job.id,
        sourcePageNumber: eq.sourcePageNumber,
        extractionWarning: null,
        duplicateSimilarityPercent: eq.duplicateSimilarityPercent,
        archived: false,
        media: null,
        updatedAt: nowIso(),
      };
      store.questions.unshift(newQ);
      importedIds.push(newQ.id);
    }
    job.status = 'completed';
    res.json({
      jobId: job.id,
      jobStatus: job.status,
      importedCount: importedIds.length,
      skippedCount: job.extractedQuestions.length - importedIds.length,
      importedQuestionIds: importedIds,
      skippedItems: [],
    });
  });

  router.post('/admin/pdf-imports/:jobId/cancel', (req, res) => {
    if (!requireAuth(req, res, ['question_bank:verify'])) return;
    const job = store.pdfJobs.find((j) => j.id === req.params.jobId);
    if (!job) return sendError(res, req, 404, 'NOT_FOUND', 'PDF import job not found.');
    job.status = 'cancelled';
    res.json(store.toPdfJobResponse(job));
  });

  router.post('/admin/pdf-imports/:jobId/retry', (req, res) => {
    if (!requireAuth(req, res, ['question_bank:verify'])) return;
    const job = store.pdfJobs.find((j) => j.id === req.params.jobId);
    if (!job) return sendError(res, req, 404, 'NOT_FOUND', 'PDF import job not found.');
    job.status = 'ready_for_verification';
    res.json(store.toPdfJobResponse(job));
  });

  // -------------------------------------------------------------------------
  // Admin Users, Roles, Permissions
  // -------------------------------------------------------------------------

  router.get('/admin/users', (req, res) => {
    if (!requireAuth(req, res, ['users:manage'])) return;
    res.json(store.users.map(store.toPublicUser));
  });

  router.get('/admin/users/:id', (req, res) => {
    if (!requireAuth(req, res, ['users:manage'])) return;
    const u = store.users.find((i) => i.id === req.params.id);
    if (!u) return sendError(res, req, 404, 'NOT_FOUND', 'User not found.');
    res.json(store.toPublicUser(u));
  });

  router.post('/admin/users/invite', (req, res) => {
    const actor = requireAuth(req, res, ['users:manage']);
    if (!actor) return;
    const { displayName, email, roleId } = req.body ?? {};
    const role = store.roles.find((r) => r.id === roleId);
    if (!displayName || !email || !role) {
      return sendError(res, req, 400, 'BAD_REQUEST', 'displayName, email, and valid roleId are required.');
    }
    const token = crypto.randomBytes(24).toString('base64url');
    const user: StoredUser = {
      id: newId('usr'),
      displayName: String(displayName).trim(),
      avatarInitial: String(displayName).trim().charAt(0).toUpperCase() || 'U',
      email: String(email).trim().toLowerCase(),
      roleId: role.id,
      roleCode: role.code,
      roleName: role.name,
      roles: [role.code],
      status: 'invited',
      lastActiveAt: nowIso(),
      createdAt: nowIso(),
      updatedAt: nowIso(),
      hasPendingInvitation: true,
      passwordHash: null,
      passwordSalt: null,
    };
    store.users.push(user);
    const inv: StoredInvitation = {
      id: newId('inv'),
      userId: user.id,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
      used: false,
    };
    store.invitations.set(inv.id, inv);
    store.logAudit(actor, 'Invited Staff', 'User', user.email, `Assigned role ${role.name}.`);
    res.status(201).json({
      user: store.toPublicUser(user),
      invitationId: inv.id,
      invitationToken: token,
      expiresAt: inv.expiresAt,
      deliveryMode: 'manual',
      notice: 'Share this single-use invitation token securely with the staff member.',
    });
  });

  router.post('/admin/users/:userId/invitations/revoke', (req, res) => {
    if (!requireAuth(req, res, ['users:manage'])) return;
    for (const inv of store.invitations.values()) {
      if (inv.userId === req.params.userId) inv.used = true;
    }
    res.status(204).end();
  });

  router.patch('/admin/users/:userId/role', (req, res) => {
    if (!requireAuth(req, res, ['users:manage'])) return;
    const u = store.users.find((i) => i.id === req.params.userId);
    const role = store.roles.find((r) => r.id === req.body?.roleId);
    if (!u || !role) return sendError(res, req, 404, 'NOT_FOUND', 'User or role not found.');
    u.roleId = role.id;
    u.roleCode = role.code;
    u.roleName = role.name;
    u.roles = [role.code];
    u.updatedAt = nowIso();
    res.json(store.toPublicUser(u));
  });

  router.patch('/admin/users/:userId/status', (req, res) => {
    if (!requireAuth(req, res, ['users:manage'])) return;
    const u = store.users.find((i) => i.id === req.params.userId);
    if (!u) return sendError(res, req, 404, 'NOT_FOUND', 'User not found.');
    u.status = req.body?.status === 'suspended' ? 'suspended' : 'active';
    u.updatedAt = nowIso();
    res.json(store.toPublicUser(u));
  });

  router.get('/admin/roles', (req, res) => {
    if (!requireAuth(req, res, ['users:manage'])) return;
    res.json(store.roles);
  });

  router.get('/admin/permissions', (req, res) => {
    if (!requireAuth(req, res, ['users:manage'])) return;
    res.json(ALL_PERMISSIONS);
  });

  router.put('/admin/roles/:roleId/permissions', (req, res) => {
    if (!requireAuth(req, res, ['users:manage'])) return;
    const role = store.roles.find((r) => r.id === req.params.roleId);
    if (!role) return sendError(res, req, 404, 'NOT_FOUND', 'Role not found.');
    role.permissions = Array.isArray(req.body?.permissionCodes) ? req.body.permissionCodes : role.permissions;
    res.json(role);
  });

  // -------------------------------------------------------------------------
  // Admin Platform Config (SEO, Ads, Settings, Enquiries, Audit Logs)
  // -------------------------------------------------------------------------

  router.get('/admin/seo', (req, res) => {
    if (!requireAuth(req, res, ['seo:write'])) return;
    res.json(store.seoMetadata);
  });

  router.get('/admin/seo/:pageId', (req, res) => {
    if (!requireAuth(req, res, ['seo:write'])) return;
    const found = store.seoMetadata.find((s) => s.pageId === req.params.pageId || s.id === req.params.pageId);
    if (!found) return sendError(res, req, 404, 'NOT_FOUND', 'SEO record not found.');
    res.json(found);
  });

  router.put('/admin/seo/:id', (req, res) => {
    const user = requireAuth(req, res, ['seo:write']);
    if (!user) return;
    const record = store.seoMetadata.find((s) => s.id === req.params.id || s.pageId === req.params.id);
    if (!record) return sendError(res, req, 404, 'NOT_FOUND', 'SEO record not found.');
    Object.assign(record, {
      metaTitle: req.body?.metaTitle ?? record.metaTitle,
      metaDescription: req.body?.metaDescription ?? record.metaDescription,
      canonicalPath: req.body?.canonicalPath ?? record.canonicalPath,
      ogTitle: req.body?.ogTitle ?? record.ogTitle,
      ogDescription: req.body?.ogDescription ?? record.ogDescription,
      allowIndexing: req.body?.allowIndexing ?? record.allowIndexing,
      updatedAt: nowIso(),
    });
    record.effectiveAllowIndexing = record.mandatoryNoindex ? false : Boolean(record.allowIndexing);
    record.robotsDirective = record.effectiveAllowIndexing ? 'index, follow' : 'noindex, nofollow';
    store.logAudit(user, 'Updated SEO Metadata', 'SEO', record.pageLabel, `Robots: ${record.robotsDirective}`);
    res.json(record);
  });

  router.get('/admin/ad-placements', (req, res) => {
    if (!requireAuth(req, res, ['ads:write'])) return;
    res.json(store.adPlacements);
  });

  router.put('/admin/ad-placements/:id', (req, res) => {
    const user = requireAuth(req, res, ['ads:write']);
    if (!user) return;
    const slot = store.adPlacements.find((p) => p.id === req.params.id);
    if (!slot) return sendError(res, req, 404, 'NOT_FOUND', 'Ad placement not found.');
    Object.assign(slot, {
      enabled: req.body?.enabled ?? slot.enabled,
      desktopEnabled: req.body?.desktopEnabled ?? slot.desktopEnabled,
      mobileEnabled: req.body?.mobileEnabled ?? slot.mobileEnabled,
      sponsorLabel: req.body?.sponsorLabel ?? slot.sponsorLabel,
      updatedAt: nowIso(),
    });
    store.logAudit(user, 'Updated Ad Placement', 'Advertisement', slot.label, `Enabled: ${slot.enabled}`);
    res.json(slot);
  });

  router.get('/admin/settings', (req, res) => {
    if (!requireAuth(req, res, ['settings:write'])) return;
    res.json(store.websiteSettings);
  });

  router.put('/admin/settings', (req, res) => {
    const user = requireAuth(req, res, ['settings:write']);
    if (!user) return;
    Object.assign(store.websiteSettings, req.body, { updatedAt: nowIso() });
    store.logAudit(user, 'Updated Settings', 'WebsiteSettings', store.websiteSettings.siteName, 'Updated global settings.');
    res.json(store.websiteSettings);
  });

  router.get('/admin/contact-enquiries', (req, res) => {
    if (!requireAuth(req, res, ['settings:write'])) return;
    const { status, topic, q, page, size } = req.query;
    const filtered = store.contactEnquiries.filter(
      (e) =>
        (!status || e.status === String(status)) &&
        (!topic || e.topic === String(topic)) &&
        matchesQuery(q ? String(q) : undefined, [e.fullName, e.email, e.message, e.topic])
    );
    res.json(paginate(filtered, page, size));
  });

  router.get('/admin/contact-enquiries/:id', (req, res) => {
    if (!requireAuth(req, res, ['settings:write'])) return;
    const found = store.contactEnquiries.find((e) => e.id === req.params.id);
    if (!found) return sendError(res, req, 404, 'NOT_FOUND', 'Enquiry not found.');
    res.json(found);
  });

  router.patch('/admin/contact-enquiries/:id/status', (req, res) => {
    const user = requireAuth(req, res, ['settings:write']);
    if (!user) return;
    const found = store.contactEnquiries.find((e) => e.id === req.params.id);
    if (!found) return sendError(res, req, 404, 'NOT_FOUND', 'Enquiry not found.');
    found.status = req.body?.status ?? found.status;
    found.adminNote = req.body?.adminNote ?? found.adminNote;
    found.handledByUserId = user.id;
    found.handledAt = nowIso();
    found.updatedAt = nowIso();
    res.json(found);
  });

  router.get('/admin/audit-logs', (req, res) => {
    if (!requireAuth(req, res, ['audit_logs:read'])) return;
    const { entityType, action, actorRole, q, page, size } = req.query;
    const filtered = store.auditLogs.filter(
      (a) =>
        (!entityType || a.entityType === String(entityType)) &&
        (!action || a.action.toLowerCase().includes(String(action).toLowerCase())) &&
        (!actorRole || a.actorRole === String(actorRole)) &&
        matchesQuery(q ? String(q) : undefined, [a.actorName, a.entityTitle, a.summary, a.action])
    );
    res.json(paginate(filtered, page, size));
  });

  // 404 handler for unmatched API routes
  router.use((req: Request, res: Response, _next: NextFunction) => {
    sendError(res, req, 404, 'ENDPOINT_NOT_FOUND', `API route ${req.method} ${req.originalUrl} is not available in preview mock mode.`);
  });

  return router;
}
