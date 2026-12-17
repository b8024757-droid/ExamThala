import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  INITIAL_ADMIN_ROLES,
  INITIAL_ADMIN_USERS,
  INITIAL_AD_PLACEMENTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CATEGORIES,
  INITIAL_CURRENT_AFFAIRS,
  INITIAL_CUTOFFS,
  INITIAL_EXAMINATIONS,
  INITIAL_EXAM_PATTERNS,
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
} from '@/data/mockDatasets';
import type {
  AdPlacementId,
  AdminRole,
  AdminUser,
  AdvertisementPlacement,
  AttemptResponse,
  AuditEntry,
  Category,
  CurrentAffairsArticle,
  CutoffRecord,
  EditorialStatus,
  ExamPattern,
  Examination,
  LanguageSupport,
  MockTest,
  Notification,
  PdfImportExtractedQuestion,
  PdfImportJob,
  PreparationRoadmap,
  PreparationStrategy,
  PublicQuestionPayload,
  Question,
  QuestionIssueReport,
  QuestionVisitStatus,
  RecruitingBody,
  SeoMetadata,
  StudyResource,
  Syllabus,
  TestAttempt,
  TestResult,
  TestVersion,
  WebsiteSettings,
} from '@/types/models';
import { shuffleWithSeed, slugify } from '@/utils/format';
import {
  evaluateTestAttempt,
  stripAnswerKeysForPublicAttempt,
  validateMockTestForPublication,
} from '@/utils/mockTestEngine';

export interface ExamThalaState {
  categories: Category[];
  recruitingBodies: RecruitingBody[];
  examinations: Examination[];
  notifications: Notification[];
  syllabi: Syllabus[];
  examPatterns: ExamPattern[];
  studyResources: StudyResource[];
  roadmaps: PreparationRoadmap[];
  strategies: PreparationStrategy[];
  cutoffs: CutoffRecord[];
  currentAffairs: CurrentAffairsArticle[];
  questions: Question[];
  mockTests: MockTest[];
  pdfImportJobs: PdfImportJob[];
  issueReports: QuestionIssueReport[];
  seoMetadata: SeoMetadata[];
  adPlacements: AdvertisementPlacement[];
  websiteSettings: WebsiteSettings;
  adminRoles: AdminRole[];
  adminUsers: AdminUser[];
  auditLogs: AuditEntry[];
  attempts: Record<string, TestAttempt>;
  results: Record<string, TestResult>;
  latestAttemptByTestId: Record<string, string>;
}

export interface DemoSession {
  isSignedIn: boolean;
  user: AdminUser;
}

export interface PublicSearchResults {
  examinations: Examination[];
  notifications: Notification[];
  studyResources: StudyResource[];
  mockTests: MockTest[];
  currentAffairs: CurrentAffairsArticle[];
  syllabi: Syllabus[];
}

export interface ApprovalQueueItem {
  entityType:
    | 'examination'
    | 'notification'
    | 'study_resource'
    | 'current_affairs'
    | 'mock_test'
    | 'roadmap'
    | 'strategy';
  id: string;
  title: string;
  editorialStatus: EditorialStatus;
  updatedAt: string;
  contextLabel: string;
}

function nowIso(): string {
  return new Date().toISOString();
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function getActiveVersion(test: MockTest): TestVersion | undefined {
  return (
    test.versions.find((v) => v.id === test.activeVersionId) || test.versions[0]
  );
}

function getPublishedVersion(test: MockTest): TestVersion | undefined {
  return (
    test.versions.find(
      (v) => v.id === test.activeVersionId && v.editorialStatus === 'published'
    ) || test.versions.find((v) => v.editorialStatus === 'published')
  );
}

function ensureUniqueSlug(
  candidate: string,
  items: Array<{ id: string; slug: string }>,
  excludeId?: string
): string {
  const base = slugify(candidate) || `item-${Date.now().toString(36)}`;
  const used = new Set(
    items.filter((item) => item.id !== excludeId).map((item) => item.slug.toLowerCase())
  );
  if (!used.has(base.toLowerCase())) return base;
  let counter = 2;
  while (used.has(`${base}-${counter}`.toLowerCase())) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

const INITIAL_STATE: ExamThalaState = {
  categories: INITIAL_CATEGORIES,
  recruitingBodies: INITIAL_RECRUITING_BODIES,
  examinations: INITIAL_EXAMINATIONS,
  notifications: INITIAL_NOTIFICATIONS,
  syllabi: INITIAL_SYLLABI,
  examPatterns: INITIAL_EXAM_PATTERNS,
  studyResources: INITIAL_STUDY_RESOURCES,
  roadmaps: INITIAL_ROADMAPS,
  strategies: INITIAL_STRATEGIES,
  cutoffs: INITIAL_CUTOFFS,
  currentAffairs: INITIAL_CURRENT_AFFAIRS,
  questions: INITIAL_QUESTIONS,
  mockTests: INITIAL_MOCK_TESTS,
  pdfImportJobs: INITIAL_PDF_IMPORT_JOBS,
  issueReports: INITIAL_ISSUE_REPORTS,
  seoMetadata: INITIAL_SEO_METADATA,
  adPlacements: INITIAL_AD_PLACEMENTS,
  websiteSettings: INITIAL_WEBSITE_SETTINGS,
  adminRoles: INITIAL_ADMIN_ROLES,
  adminUsers: INITIAL_ADMIN_USERS,
  auditLogs: INITIAL_AUDIT_LOGS,
  attempts: {},
  results: {},
  latestAttemptByTestId: {},
};

interface ExamThalaStoreValue {
  state: ExamThalaState;
  demoSession: DemoSession;
  loginDemoAdmin: (email: string) => void;
  logoutDemoAdmin: () => void;
  publicAdapter: {
    getPublishedCategories: () => Category[];
    getPublishedRecruitingBodies: () => RecruitingBody[];
    getPublishedExaminations: () => Examination[];
    getPublishedExaminationBySlug: (slug: string) => Examination | undefined;
    getPublishedNotifications: () => Notification[];
    getPublishedNotificationBySlug: (slug: string) => Notification | undefined;
    getPublishedSyllabi: () => Syllabus[];
    getPublishedExamPatterns: () => ExamPattern[];
    getPublishedStudyResources: () => StudyResource[];
    getPublishedStudyResourceBySlug: (slug: string) => StudyResource | undefined;
    getPublishedRoadmaps: () => PreparationRoadmap[];
    getPublishedStrategies: () => PreparationStrategy[];
    getPublishedCutoffs: () => CutoffRecord[];
    getPublishedCurrentAffairs: () => CurrentAffairsArticle[];
    getPublishedCurrentAffairsBySlug: (slug: string) => CurrentAffairsArticle | undefined;
    getPublishedMockTests: () => MockTest[];
    getPublishedMockTestBySlug: (slug: string) => MockTest | undefined;
    getPublishedMockTestVersion: (test: MockTest) => TestVersion | undefined;
    getPublicQuestionCount: (test: MockTest) => number;
    getAdPlacement: (id: AdPlacementId) => AdvertisementPlacement | undefined;
    searchAll: (query: string) => PublicSearchResults;
    startAttempt: (
      mockTestSlug: string,
      mode: 'timed' | 'untimed',
      language: LanguageSupport
    ) => { attempt: TestAttempt; test: MockTest; version: TestVersion } | null;
    getAttemptPublicQuestions: (attemptId: string) => PublicQuestionPayload[];
    saveAttemptResponse: (
      attemptId: string,
      questionId: string,
      selectedOptionId: string | null,
      status: QuestionVisitStatus
    ) => void;
    markQuestionVisited: (attemptId: string, questionId: string) => void;
    submitAttempt: (
      attemptId: string,
      reason: 'manual' | 'timeout'
    ) => TestResult | null;
    getResultForAttempt: (attemptId: string) => TestResult | undefined;
    getLatestResultForTest: (mockTestSlug: string) => TestResult | undefined;
    submitQuestionIssueReport: (input: {
      questionId: string;
      mockTestId: string;
      testVersionId: string;
      issueCategory: QuestionIssueReport['issueCategory'];
      details: string;
    }) => QuestionIssueReport;
    getDailyPracticeQuestions: () => PublicQuestionPayload[];
    checkDailyPracticeAnswer: (questionId: string, selectedOptionId: string) => {
      isCorrect: boolean;
      correctOptionId: string;
      explanationEn: string | null;
    } | null;
  };
  adminAdapter: {
    // Categories & Recruiting Bodies
    upsertCategory: (input: Omit<Category, 'id' | 'updatedAt'> & { id?: string }) => void;
    deleteCategory: (id: string) => void;
    upsertRecruitingBody: (
      input: Omit<RecruitingBody, 'id' | 'updatedAt'> & { id?: string }
    ) => void;
    deleteRecruitingBody: (id: string) => void;
    // Examinations
    upsertExamination: (
      input: Omit<Examination, 'id' | 'updatedAt'> & { id?: string }
    ) => void;
    duplicateExamination: (id: string) => void;
    setExaminationEditorialStatus: (id: string, status: EditorialStatus) => void;
    // Notifications
    upsertNotification: (
      input: Omit<Notification, 'id' | 'updatedAt'> & { id?: string }
    ) => void;
    setNotificationEditorialStatus: (id: string, status: EditorialStatus) => void;
    // Syllabus & Patterns
    upsertSyllabus: (input: Omit<Syllabus, 'id' | 'updatedAt'> & { id?: string }) => void;
    upsertExamPattern: (input: Omit<ExamPattern, 'id' | 'updatedAt'> & { id?: string }) => void;
    // Study Resources
    upsertStudyResource: (
      input: Omit<StudyResource, 'id' | 'updatedAt'> & { id?: string }
    ) => void;
    setStudyResourceEditorialStatus: (id: string, status: EditorialStatus) => void;
    // Roadmaps & Strategies & Cutoffs
    upsertRoadmap: (
      input: Omit<PreparationRoadmap, 'id' | 'updatedAt'> & { id?: string }
    ) => void;
    upsertStrategy: (
      input: Omit<PreparationStrategy, 'id' | 'updatedAt'> & { id?: string }
    ) => void;
    upsertCutoff: (input: Omit<CutoffRecord, 'id' | 'updatedAt'> & { id?: string }) => void;
    deleteCutoff: (id: string) => void;
    // Current Affairs
    upsertCurrentAffairs: (
      input: Omit<CurrentAffairsArticle, 'id' | 'updatedAt'> & { id?: string }
    ) => void;
    setCurrentAffairsStatus: (id: string, status: EditorialStatus) => void;
    // Question Bank & PDF Import
    upsertQuestion: (
      input: Omit<Question, 'id' | 'updatedAt'> & { id?: string }
    ) => { ok: boolean; error?: string; question?: Question };
    duplicateQuestion: (id: string) => void;
    toggleArchiveQuestion: (id: string) => void;
    bulkCategorizeQuestions: (questionIds: string[], subject: string, topic: string) => void;
    createSimulatedPdfJob: (input: {
      fileName: string;
      fileSizeMb: number;
      examinationId: string;
      subject: string;
      language: LanguageSupport;
      copyrightAcknowledged: boolean;
      simulateFailure?: boolean;
    }) => PdfImportJob;
    advancePdfJobProgress: (jobId: string) => void;
    retryPdfJob: (jobId: string) => void;
    cancelPdfJob: (jobId: string) => void;
    updateExtractedQuestion: (
      jobId: string,
      extractedId: string,
      updates: Partial<PdfImportExtractedQuestion>
    ) => void;
    finalizePdfJobToBank: (jobId: string) => {
      importedCount: number;
      skippedCount: number;
      importedIds: string[];
    };
    // Mock Tests & Versioning
    saveMockTest: (input: {
      id?: string;
      title: string;
      tamilTitle?: string | null;
      slug: string;
      description: string;
      examinationId: string;
      subject: string;
      topic: string;
      difficulty: MockTest['difficulty'];
      language: LanguageSupport;
      testType: MockTest['testType'];
      featured?: boolean;
      publishImmediately?: boolean;
      versionConfig: Omit<
        TestVersion,
        'id' | 'mockTestId' | 'versionNumber' | 'createdAt' | 'publishedAt' | 'isLockedByAttempts' | 'attemptCount'
      >;
    }) => {
      ok: boolean;
      error?: string;
      blockingReasons?: string[];
      mockTest?: MockTest;
    };
    createMockTestRevision: (mockTestId: string) => MockTest | null;
    publishMockTestVersion: (mockTestId: string, versionId?: string) => {
      ok: boolean;
      blockingReasons: string[];
    };
    archiveMockTest: (mockTestId: string) => void;
    // Issue Reports
    updateIssueReportStatus: (
      id: string,
      status: QuestionIssueReport['status'],
      resolutionNote?: string
    ) => void;
    // Approvals Queue
    getApprovalQueue: () => ApprovalQueueItem[];
    transitionApprovalItem: (
      entityType: ApprovalQueueItem['entityType'],
      id: string,
      nextStatus: EditorialStatus
    ) => void;
    // Users, SEO, Ads, Settings
    inviteAdminUser: (input: { displayName: string; email: string; roleId: string }) => void;
    updateAdminUserRole: (userId: string, roleId: string) => void;
    toggleAdminUserStatus: (userId: string) => void;
    updateSeoMetadata: (id: string, updates: Partial<SeoMetadata>) => void;
    updateAdPlacement: (id: AdPlacementId, updates: Partial<AdvertisementPlacement>) => void;
    updateWebsiteSettings: (updates: Partial<WebsiteSettings>) => void;
  };
}

const ExamThalaStoreContext = createContext<ExamThalaStoreValue | null>(null);

export function ExamThalaStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ExamThalaState>(INITIAL_STATE);
  const [demoSession, setDemoSession] = useState<DemoSession>({
    isSignedIn: true,
    user: INITIAL_ADMIN_USERS[0],
  });

  const appendAudit = useCallback(
    (
      prev: ExamThalaState,
      action: string,
      entityType: string,
      entityTitle: string,
      summary: string
    ): AuditEntry[] => {
      const resolvedRole =
        prev.adminRoles.find((r) => r.id === demoSession.user.roleId)?.name ||
        'Administrator';
      const entry: AuditEntry = {
        id: createId('aud'),
        actorName: demoSession.user.displayName,
        actorRole: resolvedRole,
        action,
        entityType,
        entityTitle,
        summary,
        timestamp: nowIso(),
      };
      return [entry, ...prev.auditLogs].slice(0, 120);
    },
    [demoSession.user.displayName, demoSession.user.roleId]
  );

  const loginDemoAdmin = useCallback((email: string) => {
    const matched =
      INITIAL_ADMIN_USERS.find((u) => u.email.toLowerCase() === email.toLowerCase()) ||
      INITIAL_ADMIN_USERS[0];
    setDemoSession({
      isSignedIn: true,
      user: matched,
    });
    toast.success(`Signed in to demonstration console as ${matched.displayName}`);
  }, []);

  const logoutDemoAdmin = useCallback(() => {
    setDemoSession((prev) => ({
      ...prev,
      isSignedIn: false,
    }));
    toast.info('Exited demonstration admin session');
  }, []);

  const publicAdapter = useMemo(() => {
    const getPublishedCategories = () =>
      state.categories
        .filter((c) => c.editorialStatus === 'published')
        .sort((a, b) => a.displayOrder - b.displayOrder);

    const getPublishedRecruitingBodies = () =>
      state.recruitingBodies.filter((r) => r.editorialStatus === 'published');

    const getPublishedExaminations = () =>
      state.examinations.filter((e) => e.editorialStatus === 'published');

    const getPublishedExaminationBySlug = (slug: string) =>
      state.examinations.find(
        (e) => e.slug === slug && e.editorialStatus === 'published'
      );

    const getPublishedNotifications = () =>
      state.notifications
        .filter((n) => n.editorialStatus === 'published')
        .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));

    const getPublishedNotificationBySlug = (slug: string) =>
      state.notifications.find(
        (n) => n.slug === slug && n.editorialStatus === 'published'
      );

    const getPublishedSyllabi = () =>
      state.syllabi.filter((s) => s.editorialStatus === 'published');

    const getPublishedExamPatterns = () =>
      state.examPatterns.filter((p) => p.editorialStatus === 'published');

    const getPublishedStudyResources = () =>
      state.studyResources.filter((r) => r.editorialStatus === 'published');

    const getPublishedStudyResourceBySlug = (slug: string) =>
      state.studyResources.find(
        (r) => r.slug === slug && r.editorialStatus === 'published'
      );

    const getPublishedRoadmaps = () =>
      state.roadmaps.filter((r) => r.editorialStatus === 'published');

    const getPublishedStrategies = () =>
      state.strategies.filter((s) => s.editorialStatus === 'published');

    const getPublishedCutoffs = () =>
      state.cutoffs.filter((c) => c.editorialStatus === 'published');

    const getPublishedCurrentAffairs = () =>
      state.currentAffairs
        .filter((a) => a.editorialStatus === 'published')
        .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));

    const getPublishedCurrentAffairsBySlug = (slug: string) =>
      state.currentAffairs.find(
        (a) => a.slug === slug && a.editorialStatus === 'published'
      );

    const getPublishedMockTests = () =>
      state.mockTests.filter((m) => {
        if (m.editorialStatus !== 'published') return false;
        const ver = getPublishedVersion(m);
        if (!ver) return false;
        const validation = validateMockTestForPublication(
          m,
          ver,
          state.questions,
          state.pdfImportJobs
        );
        return validation.isValidToPublish;
      });

    const getPublishedMockTestBySlug = (slug: string) =>
      getPublishedMockTests().find((m) => m.slug === slug);

    const getPublishedMockTestVersion = (test: MockTest) =>
      getPublishedVersion(test);

    const getPublicQuestionCount = (test: MockTest) => {
      const ver = getPublishedVersion(test) || getActiveVersion(test);
      if (!ver) return 0;
      return ver.sections.reduce((acc, s) => acc + s.questionIds.length, 0);
    };

    const getAdPlacement = (id: AdPlacementId) =>
      state.adPlacements.find((p) => p.id === id);

    const searchAll = (query: string): PublicSearchResults => {
      const q = query.trim().toLowerCase();
      if (!q) {
        return {
          examinations: [],
          notifications: [],
          studyResources: [],
          mockTests: [],
          currentAffairs: [],
          syllabi: [],
        };
      }
      return {
        examinations: getPublishedExaminations().filter(
          (e) =>
            e.title.toLowerCase().includes(q) ||
            e.shortCode.toLowerCase().includes(q) ||
            e.summary.toLowerCase().includes(q)
        ),
        notifications: getPublishedNotifications().filter(
          (n) =>
            n.title.toLowerCase().includes(q) ||
            n.summary.toLowerCase().includes(q)
        ),
        studyResources: getPublishedStudyResources().filter(
          (r) =>
            r.title.toLowerCase().includes(q) ||
            r.subject.toLowerCase().includes(q) ||
            r.summary.toLowerCase().includes(q)
        ),
        mockTests: getPublishedMockTests().filter(
          (m) =>
            m.title.toLowerCase().includes(q) ||
            m.subject.toLowerCase().includes(q) ||
            m.topic.toLowerCase().includes(q)
        ),
        currentAffairs: getPublishedCurrentAffairs().filter(
          (a) =>
            a.title.toLowerCase().includes(q) ||
            a.topic.toLowerCase().includes(q) ||
            a.summary.toLowerCase().includes(q)
        ),
        syllabi: getPublishedSyllabi().filter(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.overview.toLowerCase().includes(q) ||
            s.units.some((u) => u.title.toLowerCase().includes(q))
        ),
      };
    };

    const startAttempt = (
      mockTestSlug: string,
      mode: 'timed' | 'untimed',
      language: LanguageSupport
    ) => {
      const test = getPublishedMockTestBySlug(mockTestSlug);
      if (!test) return null;
      const version = getPublishedVersion(test);
      if (!version) return null;

      const resolvedMode: 'timed' | 'untimed' =
        mode === 'timed' && version.timedModeSupported
          ? 'timed'
          : version.untimedModeSupported
            ? 'untimed'
            : 'timed';

      const allOrderedIds: string[] = [];
      for (const sec of version.sections) {
        const ids = version.shuffleQuestions
          ? shuffleWithSeed(sec.questionIds, Date.now() + sec.id.length)
          : [...sec.questionIds];
        allOrderedIds.push(...ids);
      }

      const questionMap = new Map(state.questions.map((q) => [q.id, q]));
      const responses: Record<string, AttemptResponse> = {};

      allOrderedIds.forEach((qId, idx) => {
        const q = questionMap.get(qId);
        const rawOptIds = q ? q.options.map((o) => o.id) : [];
        const optOrder =
          version.shuffleOptions && rawOptIds.length > 1
            ? shuffleWithSeed(rawOptIds, Date.now() + idx * 17)
            : rawOptIds;

        responses[qId] = {
          questionId: qId,
          selectedOptionId: null,
          status: idx === 0 ? 'not_answered' : 'not_visited',
          timeSpentSeconds: 0,
          optionOrder: optOrder,
        };
      });

      const startedMs = Date.now();
      const deadlineAt =
        resolvedMode === 'timed'
          ? new Date(startedMs + version.durationMinutes * 60 * 1000).toISOString()
          : null;

      const attempt: TestAttempt = {
        id: createId('att'),
        mockTestId: test.id,
        testVersionId: version.id,
        mode: resolvedMode,
        language,
        startedAt: new Date(startedMs).toISOString(),
        deadlineAt,
        submittedAt: null,
        submissionReason: null,
        questionOrder: allOrderedIds,
        responses,
      };

      setState((prev) => ({
        ...prev,
        attempts: { ...prev.attempts, [attempt.id]: attempt },
        latestAttemptByTestId: {
          ...prev.latestAttemptByTestId,
          [test.id]: attempt.id,
        },
      }));

      return { attempt, test, version };
    };

    const getAttemptPublicQuestions = (attemptId: string): PublicQuestionPayload[] => {
      const attempt = state.attempts[attemptId];
      if (!attempt) return [];
      const test = state.mockTests.find((m) => m.id === attempt.mockTestId);
      const version = test?.versions.find((v) => v.id === attempt.testVersionId);
      if (!test || !version) return [];

      const qMap = new Map(state.questions.map((q) => [q.id, q]));

      return attempt.questionOrder
        .map((qId) => {
          const q = qMap.get(qId);
          if (!q) return null;
          const sec =
            version.sections.find((s) => s.questionIds.includes(qId)) ||
            version.sections[0];
          const payload = stripAnswerKeysForPublicAttempt(q, sec?.id || 'default');
          const optOrder = attempt.responses[qId]?.optionOrder;
          if (optOrder && optOrder.length === payload.options.length) {
            const orderedOpts = optOrder
              .map((oid) => payload.options.find((o) => o.id === oid))
              .filter((o): o is NonNullable<typeof o> => Boolean(o));
            const labels = ['A', 'B', 'C', 'D', 'E'];
            payload.options = orderedOpts.map((opt, idx) => ({
              ...opt,
              label: labels[idx] || opt.label,
            }));
          }
          return payload;
        })
        .filter((item): item is PublicQuestionPayload => Boolean(item));
    };

    const saveAttemptResponse = (
      attemptId: string,
      questionId: string,
      selectedOptionId: string | null,
      status: QuestionVisitStatus
    ) => {
      setState((prev) => {
        const existing = prev.attempts[attemptId];
        if (!existing || existing.submittedAt) return prev;
        const currResp = existing.responses[questionId];
        if (!currResp) return prev;
        return {
          ...prev,
          attempts: {
            ...prev.attempts,
            [attemptId]: {
              ...existing,
              responses: {
                ...existing.responses,
                [questionId]: {
                  ...currResp,
                  selectedOptionId,
                  status,
                },
              },
            },
          },
        };
      });
    };

    const markQuestionVisited = (attemptId: string, questionId: string) => {
      setState((prev) => {
        const existing = prev.attempts[attemptId];
        if (!existing || existing.submittedAt) return prev;
        const currResp = existing.responses[questionId];
        if (!currResp || currResp.status !== 'not_visited') return prev;
        return {
          ...prev,
          attempts: {
            ...prev.attempts,
            [attemptId]: {
              ...existing,
              responses: {
                ...existing.responses,
                [questionId]: {
                  ...currResp,
                  status: 'not_answered',
                },
              },
            },
          },
        };
      });
    };

    const submitAttempt = (
      attemptId: string,
      reason: 'manual' | 'timeout'
    ): TestResult | null => {
      const existingResult = state.results[attemptId];
      if (existingResult) return existingResult;

      const attempt = state.attempts[attemptId];
      if (!attempt) return null;

      const test = state.mockTests.find((m) => m.id === attempt.mockTestId);
      const version = test?.versions.find((v) => v.id === attempt.testVersionId);
      if (!test || !version) return null;

      const completedAttempt: TestAttempt = {
        ...attempt,
        submittedAt: attempt.submittedAt || nowIso(),
        submissionReason: attempt.submissionReason || reason,
      };

      const computed = evaluateTestAttempt(
        test,
        version,
        completedAttempt,
        state.questions
      );

      setState((prev) => {
        if (prev.results[attemptId]) return prev;
        return {
          ...prev,
          mockTests: prev.mockTests.map((m) => {
            if (m.id !== test.id) return m;
            return {
              ...m,
              versions: m.versions.map((v) =>
                v.id === version.id
                  ? {
                      ...v,
                      attemptCount: v.attemptCount + 1,
                      isLockedByAttempts: true,
                    }
                  : v
              ),
            };
          }),
          attempts: {
            ...prev.attempts,
            [attemptId]: completedAttempt,
          },
          results: {
            ...prev.results,
            [attemptId]: computed,
          },
          latestAttemptByTestId: {
            ...prev.latestAttemptByTestId,
            [test.id]: attemptId,
          },
        };
      });

      return computed;
    };

    const getResultForAttempt = (attemptId: string) => state.results[attemptId];

    const getLatestResultForTest = (mockTestSlug: string) => {
      const test = state.mockTests.find((m) => m.slug === mockTestSlug);
      if (!test) return undefined;
      const latestId = state.latestAttemptByTestId[test.id];
      return latestId ? state.results[latestId] : undefined;
    };

    const submitQuestionIssueReport = (input: {
      questionId: string;
      mockTestId: string;
      testVersionId: string;
      issueCategory: QuestionIssueReport['issueCategory'];
      details: string;
    }) => {
      const report: QuestionIssueReport = {
        id: createId('rep'),
        questionId: input.questionId,
        mockTestId: input.mockTestId,
        testVersionId: input.testVersionId,
        issueCategory: input.issueCategory,
        details: input.details,
        reportedAt: nowIso(),
        status: 'open',
        resolutionNote: null,
      };
      setState((prev) => ({
        ...prev,
        issueReports: [report, ...prev.issueReports],
      }));
      return report;
    };

    const getDailyPracticeQuestions = (): PublicQuestionPayload[] => {
      const verified = state.questions.filter(
        (q) => !q.isArchived && q.verificationStatus === 'verified' && q.correctOptionId
      );
      return verified
        .slice(0, 3)
        .map((q) => stripAnswerKeysForPublicAttempt(q, 'daily-practice'));
    };

    const checkDailyPracticeAnswer = (
      questionId: string,
      selectedOptionId: string
    ) => {
      const q = state.questions.find((item) => item.id === questionId);
      if (!q || !q.correctOptionId) return null;
      return {
        isCorrect: selectedOptionId === q.correctOptionId,
        correctOptionId: q.correctOptionId,
        explanationEn: q.explanationEn,
      };
    };

    return {
      getPublishedCategories,
      getPublishedRecruitingBodies,
      getPublishedExaminations,
      getPublishedExaminationBySlug,
      getPublishedNotifications,
      getPublishedNotificationBySlug,
      getPublishedSyllabi,
      getPublishedExamPatterns,
      getPublishedStudyResources,
      getPublishedStudyResourceBySlug,
      getPublishedRoadmaps,
      getPublishedStrategies,
      getPublishedCutoffs,
      getPublishedCurrentAffairs,
      getPublishedCurrentAffairsBySlug,
      getPublishedMockTests,
      getPublishedMockTestBySlug,
      getPublishedMockTestVersion,
      getPublicQuestionCount,
      getAdPlacement,
      searchAll,
      startAttempt,
      getAttemptPublicQuestions,
      saveAttemptResponse,
      markQuestionVisited,
      submitAttempt,
      getResultForAttempt,
      getLatestResultForTest,
      submitQuestionIssueReport,
      getDailyPracticeQuestions,
      checkDailyPracticeAnswer,
    };
  }, [state]);

  const adminAdapter = useMemo(() => {
    const upsertCategory = (
      input: Omit<Category, 'id' | 'updatedAt'> & { id?: string }
    ) => {
      setState((prev) => {
        const isEdit = Boolean(input.id);
        const record: Category = {
          ...input,
          id: input.id || createId('cat'),
          slug: ensureUniqueSlug(input.slug || input.name, prev.categories, input.id),
          updatedAt: nowIso(),
        };
        const categories = isEdit
          ? prev.categories.map((c) => (c.id === record.id ? record : c))
          : [record, ...prev.categories];
        return {
          ...prev,
          categories,
          auditLogs: appendAudit(
            prev,
            isEdit ? 'Updated Category' : 'Created Category',
            'Category',
            record.name,
            `${isEdit ? 'Updated' : 'Created'} category "${record.name}" (${record.editorialStatus}).`
          ),
        };
      });
      toast.success('Category saved.');
    };

    const deleteCategory = (id: string) => {
      setState((prev) => {
        const target = prev.categories.find((c) => c.id === id);
        return {
          ...prev,
          categories: prev.categories.filter((c) => c.id !== id),
          auditLogs: target
            ? appendAudit(
                prev,
                'Removed Category',
                'Category',
                target.name,
                `Removed category "${target.name}".`
              )
            : prev.auditLogs,
        };
      });
      toast.success('Category removed.');
    };

    const upsertRecruitingBody = (
      input: Omit<RecruitingBody, 'id' | 'updatedAt'> & { id?: string }
    ) => {
      setState((prev) => {
        const isEdit = Boolean(input.id);
        const record: RecruitingBody = {
          ...input,
          id: input.id || createId('rb'),
          slug: ensureUniqueSlug(input.slug || input.acronym, prev.recruitingBodies, input.id),
          updatedAt: nowIso(),
        };
        const recruitingBodies = isEdit
          ? prev.recruitingBodies.map((r) => (r.id === record.id ? record : r))
          : [record, ...prev.recruitingBodies];
        return {
          ...prev,
          recruitingBodies,
          auditLogs: appendAudit(
            prev,
            isEdit ? 'Updated Recruiting Body' : 'Created Recruiting Body',
            'RecruitingBody',
            record.acronym,
            `${isEdit ? 'Updated' : 'Added'} recruiting body "${record.name}".`
          ),
        };
      });
      toast.success('Recruiting body saved.');
    };

    const deleteRecruitingBody = (id: string) => {
      setState((prev) => {
        const target = prev.recruitingBodies.find((r) => r.id === id);
        return {
          ...prev,
          recruitingBodies: prev.recruitingBodies.filter((r) => r.id !== id),
          auditLogs: target
            ? appendAudit(
                prev,
                'Deleted Recruiting Body',
                'RecruitingBody',
                target.acronym,
                `Removed recruiting body "${target.name}".`
              )
            : prev.auditLogs,
        };
      });
      toast.success('Recruiting body removed.');
    };

    const upsertExamination = (
      input: Omit<Examination, 'id' | 'updatedAt'> & { id?: string }
    ) => {
      setState((prev) => {
        const isEdit = Boolean(input.id);
        const record: Examination = {
          ...input,
          id: input.id || createId('exam'),
          slug: ensureUniqueSlug(input.slug || input.title, prev.examinations, input.id),
          updatedAt: nowIso(),
        };
        const examinations = isEdit
          ? prev.examinations.map((e) => (e.id === record.id ? record : e))
          : [record, ...prev.examinations];
        return {
          ...prev,
          examinations,
          auditLogs: appendAudit(
            prev,
            isEdit ? 'Updated Examination' : 'Created Examination',
            'Examination',
            record.title,
            `${isEdit ? 'Updated' : 'Created'} examination "${record.title}" (${record.editorialStatus}).`
          ),
        };
      });
      toast.success('Examination saved.');
    };

    const duplicateExamination = (id: string) => {
      setState((prev) => {
        const src = prev.examinations.find((e) => e.id === id);
        if (!src) return prev;
        const copy: Examination = {
          ...src,
          id: createId('exam'),
          slug: `${src.slug}-copy-${Date.now().toString(36).slice(-3)}`,
          title: `${src.title} (Copy)`,
          editorialStatus: 'draft',
          featured: false,
          updatedAt: nowIso(),
        };
        return {
          ...prev,
          examinations: [copy, ...prev.examinations],
          auditLogs: appendAudit(
            prev,
            'Duplicated Examination',
            'Examination',
            copy.title,
            `Created draft duplicate from "${src.title}".`
          ),
        };
      });
      toast.success('Examination duplicated as draft.');
    };

    const setExaminationEditorialStatus = (id: string, status: EditorialStatus) => {
      setState((prev) => {
        const target = prev.examinations.find((e) => e.id === id);
        return {
          ...prev,
          examinations: prev.examinations.map((e) =>
            e.id === id ? { ...e, editorialStatus: status, updatedAt: nowIso() } : e
          ),
          auditLogs: target
            ? appendAudit(
                prev,
                'Changed Editorial Status',
                'Examination',
                target.title,
                `Set editorial status to "${status}".`
              )
            : prev.auditLogs,
        };
      });
      toast.success(`Examination status updated to ${status.replace('_', ' ')}.`);
    };

    const upsertNotification = (
      input: Omit<Notification, 'id' | 'updatedAt'> & { id?: string }
    ) => {
      setState((prev) => {
        const isEdit = Boolean(input.id);
        const record: Notification = {
          ...input,
          id: input.id || createId('notif'),
          slug: ensureUniqueSlug(input.slug || input.title, prev.notifications, input.id),
          updatedAt: nowIso(),
        };
        const notifications = isEdit
          ? prev.notifications.map((n) => (n.id === record.id ? record : n))
          : [record, ...prev.notifications];
        return {
          ...prev,
          notifications,
          auditLogs: appendAudit(
            prev,
            isEdit ? 'Updated Notification' : 'Created Notification',
            'Notification',
            record.title,
            `${isEdit ? 'Updated' : 'Published/saved'} notification (${record.editorialStatus}).`
          ),
        };
      });
      toast.success('Notification saved.');
    };

    const setNotificationEditorialStatus = (id: string, status: EditorialStatus) => {
      setState((prev) => {
        const target = prev.notifications.find((n) => n.id === id);
        return {
          ...prev,
          notifications: prev.notifications.map((n) =>
            n.id === id ? { ...n, editorialStatus: status, updatedAt: nowIso() } : n
          ),
          auditLogs: target
            ? appendAudit(
                prev,
                'Updated Notification Status',
                'Notification',
                target.title,
                `Notification moved to "${status}".`
              )
            : prev.auditLogs,
        };
      });
      toast.success(`Notification marked ${status.replace('_', ' ')}.`);
    };

    const upsertSyllabus = (
      input: Omit<Syllabus, 'id' | 'updatedAt'> & { id?: string }
    ) => {
      setState((prev) => {
        const isEdit = Boolean(input.id);
        const record: Syllabus = {
          ...input,
          id: input.id || createId('syl'),
          slug: ensureUniqueSlug(input.slug || input.title, prev.syllabi, input.id),
          updatedAt: nowIso(),
        };
        const syllabi = isEdit
          ? prev.syllabi.map((s) => (s.id === record.id ? record : s))
          : [record, ...prev.syllabi];
        return {
          ...prev,
          syllabi,
          auditLogs: appendAudit(
            prev,
            isEdit ? 'Updated Syllabus' : 'Created Syllabus',
            'Syllabus',
            record.title,
            `Saved syllabus (${record.units.length} units).`
          ),
        };
      });
      toast.success('Syllabus saved.');
    };

    const upsertExamPattern = (
      input: Omit<ExamPattern, 'id' | 'updatedAt'> & { id?: string }
    ) => {
      setState((prev) => {
        const isEdit = Boolean(input.id);
        const record: ExamPattern = {
          ...input,
          id: input.id || createId('pat'),
          updatedAt: nowIso(),
        };
        const examPatterns = isEdit
          ? prev.examPatterns.map((p) => (p.id === record.id ? record : p))
          : [record, ...prev.examPatterns];
        return {
          ...prev,
          examPatterns,
          auditLogs: appendAudit(
            prev,
            isEdit ? 'Updated Exam Pattern' : 'Created Exam Pattern',
            'ExamPattern',
            record.title,
            `Saved exam pattern with ${record.papers.length} paper(s).`
          ),
        };
      });
      toast.success('Exam pattern saved.');
    };

    const upsertStudyResource = (
      input: Omit<StudyResource, 'id' | 'updatedAt'> & { id?: string }
    ) => {
      setState((prev) => {
        const isEdit = Boolean(input.id);
        const record: StudyResource = {
          ...input,
          id: input.id || createId('res'),
          slug: ensureUniqueSlug(input.slug || input.title, prev.studyResources, input.id),
          updatedAt: nowIso(),
        };
        const studyResources = isEdit
          ? prev.studyResources.map((r) => (r.id === record.id ? record : r))
          : [record, ...prev.studyResources];
        return {
          ...prev,
          studyResources,
          auditLogs: appendAudit(
            prev,
            isEdit ? 'Updated Study Resource' : 'Created Study Resource',
            'StudyResource',
            record.title,
            `Saved study resource (${record.editorialStatus}).`
          ),
        };
      });
      toast.success('Study resource saved.');
    };

    const setStudyResourceEditorialStatus = (id: string, status: EditorialStatus) => {
      setState((prev) => {
        const target = prev.studyResources.find((r) => r.id === id);
        return {
          ...prev,
          studyResources: prev.studyResources.map((r) =>
            r.id === id ? { ...r, editorialStatus: status, updatedAt: nowIso() } : r
          ),
          auditLogs: target
            ? appendAudit(
                prev,
                'Updated Study Resource Status',
                'StudyResource',
                target.title,
                `Set status to "${status}".`
              )
            : prev.auditLogs,
        };
      });
      toast.success(`Study resource updated to ${status.replace('_', ' ')}.`);
    };

    const upsertRoadmap = (
      input: Omit<PreparationRoadmap, 'id' | 'updatedAt'> & { id?: string }
    ) => {
      setState((prev) => {
        const isEdit = Boolean(input.id);
        const record: PreparationRoadmap = {
          ...input,
          id: input.id || createId('rm'),
          slug: ensureUniqueSlug(input.slug || input.title, prev.roadmaps, input.id),
          updatedAt: nowIso(),
        };
        const roadmaps = isEdit
          ? prev.roadmaps.map((r) => (r.id === record.id ? record : r))
          : [record, ...prev.roadmaps];
        return {
          ...prev,
          roadmaps,
          auditLogs: appendAudit(
            prev,
            isEdit ? 'Updated Roadmap' : 'Created Roadmap',
            'PreparationRoadmap',
            record.title,
            `Saved ${record.totalDurationWeeks}-week roadmap.`
          ),
        };
      });
      toast.success('Preparation roadmap saved.');
    };

    const upsertStrategy = (
      input: Omit<PreparationStrategy, 'id' | 'updatedAt'> & { id?: string }
    ) => {
      setState((prev) => {
        const isEdit = Boolean(input.id);
        const record: PreparationStrategy = {
          ...input,
          id: input.id || createId('strat'),
          slug: ensureUniqueSlug(input.slug || input.title, prev.strategies, input.id),
          updatedAt: nowIso(),
        };
        const strategies = isEdit
          ? prev.strategies.map((s) => (s.id === record.id ? record : s))
          : [record, ...prev.strategies];
        return {
          ...prev,
          strategies,
          auditLogs: appendAudit(
            prev,
            isEdit ? 'Updated Strategy' : 'Created Strategy',
            'PreparationStrategy',
            record.title,
            `Saved preparation strategy (${record.editorialStatus}).`
          ),
        };
      });
      toast.success('Preparation strategy saved.');
    };

    const upsertCutoff = (
      input: Omit<CutoffRecord, 'id' | 'updatedAt'> & { id?: string }
    ) => {
      setState((prev) => {
        const isEdit = Boolean(input.id);
        const record: CutoffRecord = {
          ...input,
          id: input.id || createId('cut'),
          updatedAt: nowIso(),
        };
        const cutoffs = isEdit
          ? prev.cutoffs.map((c) => (c.id === record.id ? record : c))
          : [record, ...prev.cutoffs];
        return {
          ...prev,
          cutoffs,
          auditLogs: appendAudit(
            prev,
            isEdit ? 'Updated Cutoff Record' : 'Added Cutoff Record',
            'CutoffRecord',
            `${record.cycleYear} ${record.categoryLabel}`,
            `Saved cutoff ${record.cutoffMarks}/${record.maxMarks}.`
          ),
        };
      });
      toast.success('Cutoff record saved.');
    };

    const deleteCutoff = (id: string) => {
      setState((prev) => ({
        ...prev,
        cutoffs: prev.cutoffs.filter((c) => c.id !== id),
      }));
      toast.success('Cutoff record removed.');
    };

    const upsertCurrentAffairs = (
      input: Omit<CurrentAffairsArticle, 'id' | 'updatedAt'> & { id?: string }
    ) => {
      setState((prev) => {
        const isEdit = Boolean(input.id);
        const record: CurrentAffairsArticle = {
          ...input,
          id: input.id || createId('ca'),
          slug: ensureUniqueSlug(input.slug || input.title, prev.currentAffairs, input.id),
          updatedAt: nowIso(),
        };
        const currentAffairs = isEdit
          ? prev.currentAffairs.map((a) => (a.id === record.id ? record : a))
          : [record, ...prev.currentAffairs];
        return {
          ...prev,
          currentAffairs,
          auditLogs: appendAudit(
            prev,
            isEdit ? 'Updated Current Affairs' : 'Created Current Affairs',
            'CurrentAffairsArticle',
            record.title,
            `Saved briefing (${record.editorialStatus}).`
          ),
        };
      });
      toast.success('Current affairs article saved.');
    };

    const setCurrentAffairsStatus = (id: string, status: EditorialStatus) => {
      setState((prev) => {
        const target = prev.currentAffairs.find((a) => a.id === id);
        return {
          ...prev,
          currentAffairs: prev.currentAffairs.map((a) =>
            a.id === id ? { ...a, editorialStatus: status, updatedAt: nowIso() } : a
          ),
          auditLogs: target
            ? appendAudit(
                prev,
                'Updated Current Affairs Status',
                'CurrentAffairsArticle',
                target.title,
                `Transitioned to "${status}".`
              )
            : prev.auditLogs,
        };
      });
      toast.success(`Current affairs status updated to ${status.replace('_', ' ')}.`);
    };

    const upsertQuestion = (
      input: Omit<Question, 'id' | 'updatedAt'> & { id?: string }
    ): { ok: boolean; error?: string; question?: Question } => {
      const validOpts = input.options.filter((o) => o.textEn.trim().length > 0);
      if (validOpts.length < 2) {
        return { ok: false, error: 'At least 2 non-empty answer options are required.' };
      }
      if (input.verificationStatus === 'verified' && !input.correctOptionId) {
        return {
          ok: false,
          error: 'A question cannot be marked as verified without a manually selected correct answer.',
        };
      }
      const isEdit = Boolean(input.id);
      const record: Question = {
        ...input,
        id: input.id || createId('q'),
        verificationStatus: input.correctOptionId
          ? input.verificationStatus
          : 'missing_answer',
        updatedAt: nowIso(),
      };
      setState((prev) => {
        const questions = isEdit
          ? prev.questions.map((q) => (q.id === record.id ? record : q))
          : [record, ...prev.questions];
        return {
          ...prev,
          questions,
          auditLogs: appendAudit(
            prev,
            isEdit ? 'Updated Question' : 'Added Question',
            'Question',
            record.textEn.slice(0, 56),
            `Saved ${record.source} question (${record.verificationStatus}).`
          ),
        };
      });
      toast.success(isEdit ? 'Question updated.' : 'Question saved to bank.');
      return { ok: true, question: record };
    };

    const duplicateQuestion = (id: string) => {
      setState((prev) => {
        const src = prev.questions.find((q) => q.id === id);
        if (!src) return prev;
        const copy: Question = {
          ...src,
          id: createId('q'),
          textEn: `${src.textEn} (Copy)`,
          updatedAt: nowIso(),
        };
        return {
          ...prev,
          questions: [copy, ...prev.questions],
          auditLogs: appendAudit(
            prev,
            'Duplicated Question',
            'Question',
            src.id,
            `Duplicated question ${src.id} as ${copy.id}.`
          ),
        };
      });
      toast.success('Question duplicated.');
    };

    const toggleArchiveQuestion = (id: string) => {
      setState((prev) => ({
        ...prev,
        questions: prev.questions.map((q) =>
          q.id === id ? { ...q, isArchived: !q.isArchived, updatedAt: nowIso() } : q
        ),
      }));
      toast.success('Question archive status updated.');
    };

    const bulkCategorizeQuestions = (
      questionIds: string[],
      subject: string,
      topic: string
    ) => {
      if (questionIds.length === 0) return;
      const idSet = new Set(questionIds);
      setState((prev) => ({
        ...prev,
        questions: prev.questions.map((q) =>
          idSet.has(q.id) ? { ...q, subject, topic, updatedAt: nowIso() } : q
        ),
        auditLogs: appendAudit(
          prev,
          'Bulk Categorized Questions',
          'QuestionBank',
          `${questionIds.length} questions`,
          `Updated subject to "${subject}" / topic "${topic}".`
        ),
      }));
      toast.success(`Updated ${questionIds.length} question(s).`);
    };

    const createSimulatedPdfJob = (input: {
      fileName: string;
      fileSizeMb: number;
      examinationId: string;
      subject: string;
      language: LanguageSupport;
      copyrightAcknowledged: boolean;
      simulateFailure?: boolean;
    }): PdfImportJob => {
      const jobId = createId('pdf');
      const extractedQuestions: PdfImportExtractedQuestion[] = input.simulateFailure
        ? []
        : [
            {
              id: createId('ext'),
              sourcePageNumber: 1,
              questionNumberInPaper: 1,
              textEn: `Simulated extraction from ${input.fileName}: Which Constitutional Amendment Act granted constitutional status to Panchayati Raj institutions in India?`,
              textTa:
                'இந்தியாவில் பஞ்சாயத்து ராஜ் அமைப்புகளுக்கு அரசியலமைப்பு அங்கீகாரம் வழங்கிய திருத்தச் சட்டம் எது?',
              options: [
                { id: createId('opt'), label: 'A', textEn: '42nd Amendment Act', textTa: '42வது திருத்தச் சட்டம்' },
                { id: createId('opt'), label: 'B', textEn: '61st Amendment Act', textTa: '61வது திருத்தச் சட்டம்' },
                { id: createId('opt'), label: 'C', textEn: '73rd Amendment Act', textTa: '73வது திருத்தச் சட்டம்' },
                { id: createId('opt'), label: 'D', textEn: '86th Amendment Act', textTa: '86வது திருத்தச் சட்டம்' },
              ],
              correctOptionId: null, // Mandatory manual selection — never auto-assigned
              subject: input.subject || 'Indian Polity',
              topic: 'Constitutional Amendments',
              difficulty: 'easy',
              explanationEn: 'Verify answer key against official paper before finalizing.',
              verificationStatus: 'missing_answer',
              duplicateSimilarityPercent: null,
              extractionWarning: null,
            },
            {
              id: createId('ext'),
              sourcePageNumber: 2,
              questionNumberInPaper: 2,
              textEn: `Simulated OCR page 2 (${input.fileName}): Which Tamil literary work is known as "Ulaga Podhumarai" (Universal Scripture)?`,
              textTa: 'உலகப் பொதுமறை எனப் போற்றப்படும் தமிழ் இலக்கிய நூல் எது?',
              options: [
                { id: createId('opt'), label: 'A', textEn: 'Silappathikaram', textTa: 'சிலப்பதிகாரம்' },
                { id: createId('opt'), label: 'B', textEn: 'Thirukkural', textTa: 'திருக்குறள்' },
                { id: createId('opt'), label: 'C', textEn: 'Manimekalai', textTa: 'மணிமேகலை' },
                { id: createId('opt'), label: 'D', textEn: 'Purananuru', textTa: 'புறநானூறு' },
              ],
              correctOptionId: null, // Mandatory manual selection — never auto-assigned
              subject: input.subject || 'Unit VIII: Heritage of Tamil',
              topic: 'Classical Literature',
              difficulty: 'easy',
              explanationEn: null,
              verificationStatus: 'missing_answer',
              duplicateSimilarityPercent: null,
              extractionWarning: 'Page 2 processed via simulated OCR — verify Tamil glyph accuracy.',
            },
          ];

      const job: PdfImportJob = {
        id: jobId,
        fileName: input.fileName,
        fileSizeMb: input.fileSizeMb,
        totalPages: 4,
        processedPages: input.simulateFailure ? 1 : 2,
        ocrPages: [2, 3],
        examinationId: input.examinationId,
        subject: input.subject,
        language: input.language,
        copyrightAcknowledged: input.copyrightAcknowledged,
        status: input.simulateFailure ? 'failed' : 'extracting',
        errorMessage: input.simulateFailure
          ? 'Simulated OCR failure on page 2: unreadable scan resolution. Retry extraction or upload a clearer PDF.'
          : null,
        extractedQuestions,
        createdAt: nowIso(),
      };

      setState((prev) => ({
        ...prev,
        pdfImportJobs: [job, ...prev.pdfImportJobs],
        auditLogs: appendAudit(
          prev,
          'Started PDF Import Job',
          'PdfImportJob',
          job.fileName,
          `Created simulated extraction job (${job.fileSizeMb.toFixed(1)} MB).`
        ),
      }));
      return job;
    };

    const advancePdfJobProgress = (jobId: string) => {
      setState((prev) => ({
        ...prev,
        pdfImportJobs: prev.pdfImportJobs.map((job) => {
          if (job.id !== jobId) return job;
          if (job.status === 'failed' || job.status === 'cancelled' || job.status === 'completed') {
            return job;
          }
          const nextPages = Math.min(job.totalPages, job.processedPages + 2);
          const ready = nextPages >= job.totalPages;
          return {
            ...job,
            processedPages: nextPages,
            status: ready ? 'ready_for_verification' : 'extracting',
          };
        }),
      }));
    };

    const retryPdfJob = (jobId: string) => {
      setState((prev) => {
        const target = prev.pdfImportJobs.find((j) => j.id === jobId);
        if (!target) return prev;
        const recoveredQuestions: PdfImportExtractedQuestion[] =
          target.extractedQuestions.length > 0
            ? target.extractedQuestions
            : [
                {
                  id: createId('ext'),
                  sourcePageNumber: 1,
                  questionNumberInPaper: 1,
                  textEn: `Recovered question from ${target.fileName}: Which Finance Commission recommended 41% devolution of central taxes to states?`,
                  textTa: null,
                  options: [
                    { id: createId('opt'), label: 'A', textEn: '13th Finance Commission', textTa: null },
                    { id: createId('opt'), label: 'B', textEn: '14th Finance Commission', textTa: null },
                    { id: createId('opt'), label: 'C', textEn: '15th Finance Commission', textTa: null },
                    { id: createId('opt'), label: 'D', textEn: '16th Finance Commission', textTa: null },
                  ],
                  correctOptionId: null,
                  subject: target.subject || 'Indian Economy',
                  topic: 'Fiscal Federalism',
                  difficulty: 'moderate',
                  explanationEn: null,
                  verificationStatus: 'missing_answer',
                  duplicateSimilarityPercent: null,
                  extractionWarning: null,
                },
              ];

        return {
          ...prev,
          pdfImportJobs: prev.pdfImportJobs.map((j) =>
            j.id === jobId
              ? {
                  ...j,
                  status: 'ready_for_verification',
                  processedPages: j.totalPages,
                  errorMessage: null,
                  extractedQuestions: recoveredQuestions,
                }
              : j
          ),
          auditLogs: appendAudit(
            prev,
            'Retried PDF Import',
            'PdfImportJob',
            target.fileName,
            'Simulated retry completed; awaiting manual answer verification.'
          ),
        };
      });
      toast.success('Simulated PDF extraction recovered and ready for verification.');
    };

    const cancelPdfJob = (jobId: string) => {
      setState((prev) => ({
        ...prev,
        pdfImportJobs: prev.pdfImportJobs.map((j) =>
          j.id === jobId ? { ...j, status: 'cancelled' } : j
        ),
      }));
      toast.info('PDF import job cancelled.');
    };

    const updateExtractedQuestion = (
      jobId: string,
      extractedId: string,
      updates: Partial<PdfImportExtractedQuestion>
    ) => {
      setState((prev) => ({
        ...prev,
        pdfImportJobs: prev.pdfImportJobs.map((job) => {
          if (job.id !== jobId) return job;
          return {
            ...job,
            extractedQuestions: job.extractedQuestions.map((eq) => {
              if (eq.id !== extractedId) return eq;
              const merged = { ...eq, ...updates };
              if (merged.correctOptionId && !merged.extractionWarning) {
                merged.verificationStatus = 'verified';
              } else if (!merged.correctOptionId) {
                merged.verificationStatus = 'missing_answer';
              }
              return merged;
            }),
          };
        }),
      }));
    };

    const finalizePdfJobToBank = (jobId: string) => {
      const job = state.pdfImportJobs.find((j) => j.id === jobId);
      if (!job) return { importedCount: 0, skippedCount: 0, importedIds: [] as string[] };

      if (job.status === 'completed') {
        toast.info('All verified questions from this PDF job are already in the Question Bank.');
        return { importedCount: 0, skippedCount: 0, importedIds: [] as string[] };
      }

      const verifiedItems = job.extractedQuestions.filter(
        (eq) => eq.correctOptionId !== null && eq.verificationStatus === 'verified'
      );
      const skippedCount = job.extractedQuestions.length - verifiedItems.length;

      const existingKeys = new Set(
        state.questions
          .filter((q) => q.pdfImportJobId === job.id)
          .map((q) => q.textEn.trim().toLowerCase())
      );

      const freshVerifiedItems = verifiedItems.filter(
        (eq) => !existingKeys.has(eq.textEn.trim().toLowerCase())
      );

      const newQuestions: Question[] = freshVerifiedItems.map((eq) => ({
        id: createId('q'),
        examinationId: job.examinationId,
        subject: eq.subject,
        topic: eq.topic,
        difficulty: eq.difficulty,
        language: job.language,
        source: 'pdf_import',
        pdfImportJobId: job.id,
        sourcePageNumber: eq.sourcePageNumber,
        textEn: eq.textEn,
        textTa: eq.textTa,
        options: eq.options,
        correctOptionId: eq.correctOptionId,
        explanationEn: eq.explanationEn,
        explanationTa: null,
        marks: 1.5,
        negativeMarks: 0,
        media: null,
        verificationStatus: 'verified',
        duplicateSimilarityPercent: eq.duplicateSimilarityPercent,
        extractionWarning: null,
        isArchived: false,
        updatedAt: nowIso(),
      }));

      setState((prev) => ({
        ...prev,
        questions: newQuestions.length > 0 ? [...newQuestions, ...prev.questions] : prev.questions,
        pdfImportJobs: prev.pdfImportJobs.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: skippedCount === 0 ? 'completed' : 'ready_for_verification',
              }
            : j
        ),
        auditLogs:
          newQuestions.length > 0
            ? appendAudit(
                prev,
                'Imported Verified PDF Questions',
                'PdfImportJob',
                job.fileName,
                `Added ${newQuestions.length} manually verified question(s) to Question Bank; ${skippedCount} pending verification.`
              )
            : prev.auditLogs,
      }));

      if (newQuestions.length > 0) {
        toast.success(`Added ${newQuestions.length} verified question(s) to Question Bank.`);
      } else if (verifiedItems.length > 0) {
        toast.info('Verified questions from this job were already imported.');
      } else {
        toast.warning('Assign a correct answer and clear warnings before importing.');
      }

      return {
        importedCount: newQuestions.length,
        skippedCount,
        importedIds: newQuestions.map((q) => q.id),
      };
    };

    const saveMockTest = (input: {
      id?: string;
      title: string;
      tamilTitle?: string | null;
      slug: string;
      description: string;
      examinationId: string;
      subject: string;
      topic: string;
      difficulty: MockTest['difficulty'];
      language: LanguageSupport;
      testType: MockTest['testType'];
      featured?: boolean;
      publishImmediately?: boolean;
      versionConfig: Omit<
        TestVersion,
        | 'id'
        | 'mockTestId'
        | 'versionNumber'
        | 'createdAt'
        | 'publishedAt'
        | 'isLockedByAttempts'
        | 'attemptCount'
      >;
    }): {
      ok: boolean;
      error?: string;
      blockingReasons?: string[];
      mockTest?: MockTest;
    } => {
      if (input.id) {
        const existing = state.mockTests.find((m) => m.id === input.id);
        if (!existing) return { ok: false, error: 'Mock test not found.' };
        const activeVer = getActiveVersion(existing);
        if (activeVer?.isLockedByAttempts) {
          return {
            ok: false,
            error:
              activeVer.attemptCount > 0
                ? `Version ${activeVer.versionNumber} has ${activeVer.attemptCount} recorded attempt(s) and is locked. Create a new revision instead.`
                : `Version ${activeVer.versionNumber} is locked to preserve published revision integrity. Create a new revision instead.`,
          };
        }

        let updatedVersion: TestVersion = {
          ...(activeVer || {
            id: createId('ver'),
            mockTestId: existing.id,
            versionNumber: 'v1.0',
            createdAt: nowIso(),
            publishedAt: null,
            isLockedByAttempts: false,
            attemptCount: 0,
          }),
          ...input.versionConfig,
        };

        let updatedTest: MockTest = {
          ...existing,
          title: input.title,
          tamilTitle: input.tamilTitle ?? existing.tamilTitle,
          slug: ensureUniqueSlug(input.slug || input.title, state.mockTests, existing.id),
          description: input.description,
          examinationId: input.examinationId,
          subject: input.subject,
          topic: input.topic,
          difficulty: input.difficulty,
          language: input.language,
          testType: input.testType,
          featured: input.featured ?? existing.featured,
          versions: existing.versions.map((v) =>
            v.id === updatedVersion.id ? updatedVersion : v
          ),
          updatedAt: nowIso(),
        };

        let publishBlockedReasons: string[] | undefined;
        if (input.publishImmediately) {
          const report = validateMockTestForPublication(
            updatedTest,
            updatedVersion,
            state.questions,
            state.pdfImportJobs
          );
          if (!report.isValidToPublish) {
            publishBlockedReasons = report.blockingReasons;
          } else {
            updatedVersion = {
              ...updatedVersion,
              editorialStatus: 'published',
              publishedAt: updatedVersion.publishedAt || nowIso(),
            };
            updatedTest = {
              ...updatedTest,
              editorialStatus: 'published',
              versions: updatedTest.versions.map((v) =>
                v.id === updatedVersion.id ? updatedVersion : v
              ),
            };
          }
        }

        setState((prev) => ({
          ...prev,
          mockTests: prev.mockTests.map((m) =>
            m.id === updatedTest.id ? updatedTest : m
          ),
          auditLogs: appendAudit(
            prev,
            updatedTest.editorialStatus === 'published' && input.publishImmediately
              ? 'Published Mock Test'
              : 'Updated Mock Test Draft',
            'MockTest',
            updatedTest.title,
            updatedTest.editorialStatus === 'published' && input.publishImmediately
              ? `Saved and published ${updatedVersion.versionNumber}.`
              : `Updated ${updatedVersion.versionNumber} configuration and sections.`
          ),
        }));

        if (publishBlockedReasons) {
          toast.error('Draft saved, but publication is blocked until validation issues are resolved.');
          return {
            ok: false,
            error: publishBlockedReasons[0] || 'Validation failed.',
            blockingReasons: publishBlockedReasons,
            mockTest: updatedTest,
          };
        }

        toast.success(
          input.publishImmediately
            ? `Published ${updatedTest.title} (${updatedVersion.versionNumber}).`
            : 'Mock test draft saved.'
        );
        return { ok: true, mockTest: updatedTest };
      }

      const testId = createId('mt');
      const verId = createId('ver');
      let newVersion: TestVersion = {
        id: verId,
        mockTestId: testId,
        versionNumber: 'v1.0',
        isLockedByAttempts: false,
        attemptCount: 0,
        createdAt: nowIso(),
        publishedAt: null,
        ...input.versionConfig,
      };
      let createdTest: MockTest = {
        id: testId,
        slug: ensureUniqueSlug(input.slug || input.title, state.mockTests),
        title: input.title,
        tamilTitle: input.tamilTitle ?? null,
        description: input.description,
        examinationId: input.examinationId,
        subject: input.subject,
        topic: input.topic,
        difficulty: input.difficulty,
        language: input.language,
        testType: input.testType,
        activeVersionId: verId,
        versions: [newVersion],
        editorialStatus: 'draft',
        featured: Boolean(input.featured),
        updatedAt: nowIso(),
      };

      let publishBlockedReasons: string[] | undefined;
      if (input.publishImmediately) {
        const report = validateMockTestForPublication(
          createdTest,
          newVersion,
          state.questions,
          state.pdfImportJobs
        );
        if (!report.isValidToPublish) {
          publishBlockedReasons = report.blockingReasons;
        } else {
          newVersion = {
            ...newVersion,
            editorialStatus: 'published',
            publishedAt: nowIso(),
          };
          createdTest = {
            ...createdTest,
            editorialStatus: 'published',
            versions: [newVersion],
          };
        }
      }

      setState((prev) => ({
        ...prev,
        mockTests: [createdTest, ...prev.mockTests],
        auditLogs: appendAudit(
          prev,
          createdTest.editorialStatus === 'published'
            ? 'Published Mock Test'
            : 'Created Mock Test',
          'MockTest',
          createdTest.title,
          `Created mock test ${newVersion.versionNumber} (${createdTest.editorialStatus}).`
        ),
      }));

      if (publishBlockedReasons) {
        toast.error('Draft saved, but publication is blocked until validation issues are resolved.');
        return {
          ok: false,
          error: publishBlockedReasons[0] || 'Validation failed.',
          blockingReasons: publishBlockedReasons,
          mockTest: createdTest,
        };
      }

      toast.success(
        input.publishImmediately
          ? `Published ${createdTest.title} (${newVersion.versionNumber}).`
          : 'Mock test created.'
      );
      return { ok: true, mockTest: createdTest };
    };

    const createMockTestRevision = (mockTestId: string): MockTest | null => {
      const target = state.mockTests.find((m) => m.id === mockTestId);
      if (!target) return null;
      const active = getActiveVersion(target);
      if (!active) return null;

      const majorMatch = active.versionNumber.match(/v(\d+)\.(\d+)/);
      const nextVerNum = majorMatch
        ? `v${majorMatch[1]}.${Number(majorMatch[2]) + 1}`
        : `v${target.versions.length + 1}.0`;

      const newVersion: TestVersion = {
        ...active,
        id: createId('ver'),
        versionNumber: nextVerNum,
        editorialStatus: 'draft',
        isLockedByAttempts: false,
        attemptCount: 0,
        createdAt: nowIso(),
        publishedAt: null,
        sections: active.sections.map((s) => ({
          ...s,
          questionIds: [...s.questionIds],
        })),
      };

      const updatedTest: MockTest = {
        ...target,
        activeVersionId: newVersion.id,
        versions: [newVersion, ...target.versions],
        updatedAt: nowIso(),
      };

      setState((prev) => ({
        ...prev,
        mockTests: prev.mockTests.map((m) => (m.id === mockTestId ? updatedTest : m)),
        auditLogs: appendAudit(
          prev,
          'Created Mock Test Revision',
          'MockTest',
          target.title,
          `Created editable revision ${nextVerNum} while preserving locked ${active.versionNumber}.`
        ),
      }));
      toast.success(`Created editable revision ${nextVerNum}.`);
      return updatedTest;
    };

    const publishMockTestVersion = (mockTestId: string, versionId?: string) => {
      const test = state.mockTests.find((m) => m.id === mockTestId);
      if (!test) return { ok: false, blockingReasons: ['Mock test not found.'] };
      const ver = versionId
        ? test.versions.find((v) => v.id === versionId)
        : getActiveVersion(test);
      if (!ver) return { ok: false, blockingReasons: ['Test version not found.'] };

      const report = validateMockTestForPublication(
        test,
        ver,
        state.questions,
        state.pdfImportJobs
      );

      if (!report.isValidToPublish) {
        toast.error('Publication blocked until validation issues are resolved.');
        return { ok: false, blockingReasons: report.blockingReasons };
      }

      setState((prev) => ({
        ...prev,
        mockTests: prev.mockTests.map((m) => {
          if (m.id !== mockTestId) return m;
          return {
            ...m,
            activeVersionId: ver.id,
            editorialStatus: 'published',
            updatedAt: nowIso(),
            versions: m.versions.map((v) =>
              v.id === ver.id
                ? {
                    ...v,
                    editorialStatus: 'published',
                    publishedAt: v.publishedAt || nowIso(),
                  }
                : v
            ),
          };
        }),
        auditLogs: appendAudit(
          prev,
          'Published Mock Test',
          'MockTest',
          test.title,
          `Published ${ver.versionNumber} with ${report.totalQuestions} verified questions.`
        ),
      }));
      toast.success(`Published ${test.title} (${ver.versionNumber}).`);
      return { ok: true, blockingReasons: [] };
    };

    const archiveMockTest = (mockTestId: string) => {
      setState((prev) => {
        const target = prev.mockTests.find((m) => m.id === mockTestId);
        return {
          ...prev,
          mockTests: prev.mockTests.map((m) =>
            m.id === mockTestId
              ? { ...m, editorialStatus: 'archived', updatedAt: nowIso() }
              : m
          ),
          auditLogs: target
            ? appendAudit(
                prev,
                'Archived Mock Test',
                'MockTest',
                target.title,
                'Archived mock test from public catalog.'
              )
            : prev.auditLogs,
        };
      });
      toast.success('Mock test archived.');
    };

    const updateIssueReportStatus = (
      id: string,
      status: QuestionIssueReport['status'],
      resolutionNote?: string
    ) => {
      setState((prev) => ({
        ...prev,
        issueReports: prev.issueReports.map((r) =>
          r.id === id
            ? {
                ...r,
                status,
                resolutionNote: resolutionNote ?? r.resolutionNote,
              }
            : r
        ),
        auditLogs: appendAudit(
          prev,
          'Updated Issue Report',
          'QuestionIssueReport',
          id,
          `Marked report as "${status}".`
        ),
      }));
      toast.success(`Issue report marked ${status.replace('_', ' ')}.`);
    };

    const getApprovalQueue = (): ApprovalQueueItem[] => {
      const items: ApprovalQueueItem[] = [];
      const queueStatuses = new Set<EditorialStatus>([
        'pending_review',
        'changes_requested',
        'draft',
        'approved',
      ]);

      state.examinations.forEach((e) => {
        if (queueStatuses.has(e.editorialStatus)) {
          items.push({
            entityType: 'examination',
            id: e.id,
            title: e.title,
            editorialStatus: e.editorialStatus,
            updatedAt: e.updatedAt,
            contextLabel: e.shortCode,
          });
        }
      });
      state.notifications.forEach((n) => {
        if (queueStatuses.has(n.editorialStatus)) {
          items.push({
            entityType: 'notification',
            id: n.id,
            title: n.title,
            editorialStatus: n.editorialStatus,
            updatedAt: n.updatedAt,
            contextLabel: n.cycleYear,
          });
        }
      });
      state.studyResources.forEach((r) => {
        if (queueStatuses.has(r.editorialStatus)) {
          items.push({
            entityType: 'study_resource',
            id: r.id,
            title: r.title,
            editorialStatus: r.editorialStatus,
            updatedAt: r.updatedAt,
            contextLabel: r.subject,
          });
        }
      });
      state.currentAffairs.forEach((a) => {
        if (queueStatuses.has(a.editorialStatus)) {
          items.push({
            entityType: 'current_affairs',
            id: a.id,
            title: a.title,
            editorialStatus: a.editorialStatus,
            updatedAt: a.updatedAt,
            contextLabel: a.topic,
          });
        }
      });
      state.mockTests.forEach((m) => {
        if (queueStatuses.has(m.editorialStatus)) {
          items.push({
            entityType: 'mock_test',
            id: m.id,
            title: m.title,
            editorialStatus: m.editorialStatus,
            updatedAt: m.updatedAt,
            contextLabel: m.subject,
          });
        }
      });
      state.roadmaps.forEach((rm) => {
        if (queueStatuses.has(rm.editorialStatus)) {
          items.push({
            entityType: 'roadmap',
            id: rm.id,
            title: rm.title,
            editorialStatus: rm.editorialStatus,
            updatedAt: rm.updatedAt,
            contextLabel: `${rm.totalDurationWeeks} Weeks`,
          });
        }
      });
      state.strategies.forEach((s) => {
        if (queueStatuses.has(s.editorialStatus)) {
          items.push({
            entityType: 'strategy',
            id: s.id,
            title: s.title,
            editorialStatus: s.editorialStatus,
            updatedAt: s.updatedAt,
            contextLabel: s.focusArea,
          });
        }
      });

      return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    };

    const transitionApprovalItem = (
      entityType: ApprovalQueueItem['entityType'],
      id: string,
      nextStatus: EditorialStatus
    ) => {
      if (entityType === 'mock_test' && nextStatus === 'published') {
        const res = publishMockTestVersion(id);
        if (!res.ok) return;
        return;
      }

      setState((prev) => {
        const updateList = <T extends { id: string; editorialStatus: EditorialStatus; updatedAt: string; title?: string }>(
          list: T[]
        ): { list: T[]; title: string } => {
          let matchedTitle = id;
          const next = list.map((item) => {
            if (item.id === id) {
              matchedTitle = item.title || id;
              return { ...item, editorialStatus: nextStatus, updatedAt: nowIso() };
            }
            return item;
          });
          return { list: next, title: matchedTitle };
        };

        let title = id;
        const nextState = { ...prev };

        if (entityType === 'examination') {
          const r = updateList(prev.examinations);
          nextState.examinations = r.list;
          title = r.title;
        } else if (entityType === 'notification') {
          const r = updateList(prev.notifications);
          nextState.notifications = r.list;
          title = r.title;
        } else if (entityType === 'study_resource') {
          const r = updateList(prev.studyResources);
          nextState.studyResources = r.list;
          title = r.title;
        } else if (entityType === 'current_affairs') {
          const r = updateList(prev.currentAffairs);
          nextState.currentAffairs = r.list;
          title = r.title;
        } else if (entityType === 'mock_test') {
          const r = updateList(prev.mockTests);
          nextState.mockTests = r.list;
          title = r.title;
        } else if (entityType === 'roadmap') {
          const r = updateList(prev.roadmaps);
          nextState.roadmaps = r.list;
          title = r.title;
        } else if (entityType === 'strategy') {
          const r = updateList(prev.strategies);
          nextState.strategies = r.list;
          title = r.title;
        }

        nextState.auditLogs = appendAudit(
          prev,
          `Workflow: ${nextStatus}`,
          entityType,
          title,
          `Transitioned "${title}" to "${nextStatus}".`
        );
        return nextState;
      });
      toast.success(`Item moved to ${nextStatus.replace('_', ' ')}.`);
    };

    const inviteAdminUser = (input: {
      displayName: string;
      email: string;
      roleId: string;
    }) => {
      const user: AdminUser = {
        id: createId('usr'),
        displayName: input.displayName.trim(),
        avatarInitial: input.displayName.trim().charAt(0).toUpperCase() || 'U',
        email: input.email.trim(),
        roleId: input.roleId,
        status: 'invited',
        lastActiveAt: nowIso(),
      };
      setState((prev) => ({
        ...prev,
        adminUsers: [...prev.adminUsers, user],
        auditLogs: appendAudit(
          prev,
          'Invited Staff Member',
          'AdminUser',
          user.displayName,
          `Added demonstration staff profile (${user.email}).`
        ),
      }));
      toast.success(`Added ${user.displayName} (demonstration profile).`);
    };

    const updateAdminUserRole = (userId: string, roleId: string) => {
      setState((prev) => ({
        ...prev,
        adminUsers: prev.adminUsers.map((u) =>
          u.id === userId ? { ...u, roleId } : u
        ),
      }));
      toast.success('Updated role assignment.');
    };

    const toggleAdminUserStatus = (userId: string) => {
      setState((prev) => ({
        ...prev,
        adminUsers: prev.adminUsers.map((u) =>
          u.id === userId
            ? {
                ...u,
                status: u.status === 'suspended' ? 'active' : 'suspended',
              }
            : u
        ),
      }));
      toast.success('Staff profile status updated.');
    };

    const updateSeoMetadata = (id: string, updates: Partial<SeoMetadata>) => {
      setState((prev) => {
        const target = prev.seoMetadata.find((s) => s.id === id);
        return {
          ...prev,
          seoMetadata: prev.seoMetadata.map((s) =>
            s.id === id ? { ...s, ...updates, updatedAt: nowIso() } : s
          ),
          auditLogs: target
            ? appendAudit(
                prev,
                'Updated SEO Metadata',
                'SeoMetadata',
                target.pageLabel,
                `Updated meta tags for ${target.canonicalPath}.`
              )
            : prev.auditLogs,
        };
      });
      toast.success('SEO metadata saved and applied.');
    };

    const updateAdPlacement = (
      id: AdPlacementId,
      updates: Partial<AdvertisementPlacement>
    ) => {
      setState((prev) => {
        const target = prev.adPlacements.find((a) => a.id === id);
        return {
          ...prev,
          adPlacements: prev.adPlacements.map((a) =>
            a.id === id ? { ...a, ...updates, updatedAt: nowIso() } : a
          ),
          auditLogs: target
            ? appendAudit(
                prev,
                'Updated Ad Placement',
                'AdvertisementPlacement',
                target.label,
                `Updated slot "${id}" configuration.`
              )
            : prev.auditLogs,
        };
      });
      toast.success('Advertisement slot updated.');
    };

    const updateWebsiteSettings = (updates: Partial<WebsiteSettings>) => {
      setState((prev) => ({
        ...prev,
        websiteSettings: {
          ...prev.websiteSettings,
          ...updates,
          updatedAt: nowIso(),
        },
        auditLogs: appendAudit(
          prev,
          'Updated Website Settings',
          'WebsiteSettings',
          prev.websiteSettings.siteName,
          'Updated global portal visibility & configuration settings.'
        ),
      }));
      toast.success('Website settings saved.');
    };

    return {
      upsertCategory,
      deleteCategory,
      upsertRecruitingBody,
      deleteRecruitingBody,
      upsertExamination,
      duplicateExamination,
      setExaminationEditorialStatus,
      upsertNotification,
      setNotificationEditorialStatus,
      upsertSyllabus,
      upsertExamPattern,
      upsertStudyResource,
      setStudyResourceEditorialStatus,
      upsertRoadmap,
      upsertStrategy,
      upsertCutoff,
      deleteCutoff,
      upsertCurrentAffairs,
      setCurrentAffairsStatus,
      upsertQuestion,
      duplicateQuestion,
      toggleArchiveQuestion,
      bulkCategorizeQuestions,
      createSimulatedPdfJob,
      advancePdfJobProgress,
      retryPdfJob,
      cancelPdfJob,
      updateExtractedQuestion,
      finalizePdfJobToBank,
      saveMockTest,
      createMockTestRevision,
      publishMockTestVersion,
      archiveMockTest,
      updateIssueReportStatus,
      getApprovalQueue,
      transitionApprovalItem,
      inviteAdminUser,
      updateAdminUserRole,
      toggleAdminUserStatus,
      updateSeoMetadata,
      updateAdPlacement,
      updateWebsiteSettings,
    };
  }, [appendAudit, state]);

  const value = useMemo<ExamThalaStoreValue>(
    () => ({
      state,
      demoSession,
      loginDemoAdmin,
      logoutDemoAdmin,
      publicAdapter,
      adminAdapter,
    }),
    [state, demoSession, loginDemoAdmin, logoutDemoAdmin, publicAdapter, adminAdapter]
  );

  return (
    <ExamThalaStoreContext.Provider value={value}>
      {children}
    </ExamThalaStoreContext.Provider>
  );
}

export function useExamThalaStore(): ExamThalaStoreValue {
  const ctx = useContext(ExamThalaStoreContext);
  if (!ctx) {
    throw new Error('useExamThalaStore must be used within ExamThalaStoreProvider');
  }
  return ctx;
}
