import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Eye,
  GitBranch,
  Loader2,
  Lock,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { adminCbtApi } from '@/services/adminCbtApi';
import { adminContentApi } from '@/services/adminContentApi';
import { publicContentApi } from '@/services/publicContentApi';
import type {
  NormalizedAdminMockTest,
  NormalizedAdminQuestion,
} from '@/services/cbtMappers';
import { ApiError } from '@/services/apiClient';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { PERMISSIONS, hasAnyPermission, hasPermission } from '@/utils/rbac';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import {
  EmptyState,
  ErrorState,
  FieldValidationBanner,
  LoadingState,
} from '@/components/shared/AsyncStateBanner';
import { ManualQuestionModal } from '@/components/admin/ManualQuestionModal';
import { PdfImportWorkflowPanel } from '@/components/admin/PdfImportWorkflowPanel';
import { slugify } from '@/utils/format';
import type {
  MockTestRequest,
  MockTestSectionDto,
  MockTestType,
  MockTestValidationReportResponse,
  QuestionDifficulty,
  QuestionLanguage,
} from '@/types/cbtApi';
import type { EditorialStatus } from '@/types/models';

interface ExamOption {
  id: string;
  label: string;
}

export default function MockTestManagementPage() {
  const { user } = useAuth();
  const canPublish = hasPermission(user, PERMISSIONS.MOCK_TESTS_PUBLISH);
  const canVerifyQuestions = hasPermission(user, PERMISSIONS.QUESTION_BANK_VERIFY);
  const canReadAdminExams = hasAnyPermission(user, [
    PERMISSIONS.EXAMS_WRITE,
    PERMISSIONS.APPROVALS_MANAGE,
  ]);

  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState('all');

  const {
    data: mockTestsPage,
    isLoading,
    error,
    reload,
  } = useAsyncResource(
    (signal, bypassCache) =>
      adminCbtApi.listMockTests(
        {
          editorialStatus: statusFilter !== 'all' ? statusFilter : undefined,
          page,
          size: 20,
        },
        { signal, bypassCache }
      ),
    [statusFilter, page]
  );

  const mockTests = mockTestsPage?.content ?? [];
  const totalPages = Math.max(1, mockTestsPage?.totalPages ?? 1);
  const totalElements = mockTestsPage?.totalElements ?? 0;

  // Load authorized examination lookup.
  const [examOptions, setExamOptions] = useState<ExamOption[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    const loadExams = async () => {
      try {
        const res = canReadAdminExams
          ? await adminContentApi.listExaminations({ size: 100 }, { signal: controller.signal })
          : await publicContentApi.getExaminations({ size: 100 }, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setExamOptions(
          res.content.map((e) => ({ id: e.id, label: `${e.shortCode} — ${e.title}` }))
        );
      } catch {
        // Fallback to manual UUID input.
      }
    };
    void loadExams();
    return () => controller.abort();
  }, [canReadAdminExams]);

  // Question bank lookup (only when user has question_bank:verify permission).
  const [bankQuestions, setBankQuestions] = useState<NormalizedAdminQuestion[]>([]);
  const [loadingBank, setLoadingBank] = useState(false);

  const loadQuestionBank = useCallback(async () => {
    if (!canVerifyQuestions) return;
    setLoadingBank(true);
    try {
      const res = await adminCbtApi.listQuestions({ archived: false, size: 100 });
      setBankQuestions(res.content);
    } catch {
      // Errors handled silently when not permitted; user sees empty/info banner.
    } finally {
      setLoadingBank(false);
    }
  }, [canVerifyQuestions]);

  // Per-card authoritative validation reports cached locally by versionId.
  const [validationByVersion, setValidationByVersion] = useState<
    Record<string, MockTestValidationReportResponse>
  >({});
  const [busyId, setBusyId] = useState<string | null>(null);

  // Wizard state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [editingTestId, setEditingTestId] = useState<string | undefined>(undefined);
  const [editingVersionId, setEditingVersionId] = useState<string | undefined>(undefined);
  const [wizardError, setWizardError] = useState<ApiError | Error | null>(null);
  const [wizardSaving, setSavingWizard] = useState(false);
  const [wizardValidation, setWizardValidation] =
    useState<MockTestValidationReportResponse | null>(null);
  const [validatingWizard, setValidatingWizard] = useState(false);

  // Step 1: Basic Info
  const [title, setTitle] = useState('');
  const [tamilTitle, setTamilTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [examinationId, setExaminationId] = useState('');
  const [subject, setSubject] = useState('General Studies');
  const [topic, setTopic] = useState('Mixed Revision');
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>('moderate');
  const [language, setLanguage] = useState<QuestionLanguage>('bilingual');
  const [testType, setTestType] = useState<MockTestType>('full_length');
  const [featured, setFeatured] = useState(false);

  // Step 2: Question Sources & Sections
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [sourceSubView, setSourceSubView] = useState<'bank' | 'pdf'>('bank');
  const [manualModalOpen, setManualModalOpen] = useState(false);

  // Step 3: Configuration
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [timedModeSupported, setTimedModeSupported] = useState(true);
  const [untimedModeSupported, setUntimedModeSupported] = useState(true);
  const [marksPerCorrect, setMarksPerCorrect] = useState(1.5);
  const [negativeMarkPerWrong, setNegativeMarkPerWrong] = useState(0);
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [allowReattempt, setAllowReattempt] = useState(true);
  const [allowAnswerReview, setAllowAnswerReview] = useState(true);

  const openWizardForNew = () => {
    setEditingTestId(undefined);
    setEditingVersionId(undefined);
    setWizardValidation(null);
    setWizardError(null);
    setStep(1);
    setTitle('');
    setTamilTitle('');
    setSlug('');
    setDescription('');
    setExaminationId(examOptions[0]?.id || '');
    setSubject('General Studies');
    setTopic('Mock Practice');
    setDifficulty('moderate');
    setLanguage('bilingual');
    setTestType('subject_wise');
    setFeatured(false);
    setSelectedQuestionIds([]);
    setDurationMinutes(30);
    setTimedModeSupported(true);
    setUntimedModeSupported(true);
    setMarksPerCorrect(1.5);
    setNegativeMarkPerWrong(0);
    setShuffleQuestions(true);
    setShuffleOptions(true);
    setAllowReattempt(true);
    setAllowAnswerReview(true);
    setWizardOpen(true);
    void loadQuestionBank();
  };

  const openWizardForTest = (mt: NormalizedAdminMockTest) => {
    const activeVer =
      mt.versions.find((v) => v.id === mt.activeVersionId) || mt.versions[0];
    if (activeVer?.isLockedByAttempts) {
      toast.info(
        `Version ${activeVer.versionNumber} is locked because learners have attempts. Create a new revision to edit safely.`
      );
      return;
    }
    setEditingTestId(mt.id);
    setEditingVersionId(activeVer?.id);
    setWizardValidation(activeVer ? validationByVersion[activeVer.id] ?? null : null);
    setWizardError(null);
    setStep(1);
    setTitle(mt.title);
    setTamilTitle(mt.tamilTitle || '');
    setSlug(mt.slug);
    setDescription(mt.description || '');
    setExaminationId(mt.examinationId || '');
    setSubject(mt.subject || 'General Studies');
    setTopic(mt.topic || 'Mixed Revision');
    setDifficulty(mt.difficulty);
    setLanguage(mt.language);
    setTestType(mt.testType);
    setFeatured(mt.featured);
    setSelectedQuestionIds(
      activeVer ? activeVer.sections.flatMap((s) => s.questionIds) : []
    );
    setDurationMinutes(activeVer?.durationMinutes ?? 30);
    setTimedModeSupported(activeVer?.timedModeSupported ?? true);
    setUntimedModeSupported(activeVer?.untimedModeSupported ?? true);
    setMarksPerCorrect(activeVer?.marksPerCorrect ?? 1.5);
    setNegativeMarkPerWrong(activeVer?.negativeMarkPerWrong ?? 0);
    setShuffleQuestions(activeVer?.shuffleQuestions ?? true);
    setShuffleOptions(activeVer?.shuffleOptions ?? true);
    setAllowReattempt(activeVer?.allowReattempt ?? true);
    setAllowAnswerReview(activeVer?.allowAnswerReview ?? true);
    setWizardOpen(true);
    void loadQuestionBank();
  };

  const handleRunCardValidation = async (mt: NormalizedAdminMockTest) => {
    const activeVer =
      mt.versions.find((v) => v.id === mt.activeVersionId) || mt.versions[0];
    if (!activeVer || busyId) return;
    setBusyId(mt.id);
    try {
      const report = await adminCbtApi.getValidationReport(mt.id, activeVer.id);
      setValidationByVersion((prev) => ({ ...prev, [activeVer.id]: report }));
      if (report.isValidToPublish) {
        toast.success(`Version ${activeVer.versionNumber} passed server validation.`);
      } else {
        toast.warning(
          `Validation found ${report.blockingReasons.length} blocking issue(s).`
        );
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Validation request failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateRevisionAndOpen = async (mt: NormalizedAdminMockTest) => {
    if (!canPublish || busyId) return;
    setBusyId(mt.id);
    try {
      const updated = await adminCbtApi.createRevision(mt.id, false);
      toast.success('New editable draft revision created.');
      reload();
      openWizardForTest(updated);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to create revision.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitForReview = async (mt: NormalizedAdminMockTest) => {
    if (busyId) return;
    setBusyId(mt.id);
    try {
      await adminCbtApi.submitForReview(mt.id);
      toast.success('Mock test submitted for editorial review.');
      reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Submit for review failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePublishVersion = async (mt: NormalizedAdminMockTest) => {
    const activeVer =
      mt.versions.find((v) => v.id === mt.activeVersionId) || mt.versions[0];
    if (!activeVer || !canPublish || busyId) return;
    setBusyId(mt.id);
    try {
      await adminCbtApi.publishVersion(mt.id, activeVer.id);
      toast.success(`Published ${mt.title} (${activeVer.versionNumber}).`);
      reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Publish blocked by server.');
    } finally {
      setBusyId(null);
    }
  };

  const handleArchiveMockTest = async (mt: NormalizedAdminMockTest) => {
    if (!canPublish || busyId) return;
    setBusyId(mt.id);
    try {
      await adminCbtApi.archiveMockTest(mt.id);
      toast.info(`Archived ${mt.title}.`);
      reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Archive failed.');
    } finally {
      setBusyId(null);
    }
  };

  const draftSections: MockTestSectionDto[] = useMemo(() => {
    const qById = new Map(bankQuestions.map((q) => [q.id, q]));
    const bySubject = new Map<string, string[]>();
    selectedQuestionIds.forEach((id) => {
      const subj = qById.get(id)?.subject || subject || 'General Studies';
      const list = bySubject.get(subj) || [];
      list.push(id);
      bySubject.set(subj, list);
    });
    if (bySubject.size === 0) {
      return [
        {
          title: subject || 'General Section',
          subject: subject || 'General Studies',
          questionIds: [],
        },
      ];
    }
    return Array.from(bySubject.entries()).map(([subj, qIds], idx) => ({
      title: `Section ${idx + 1} — ${subj}`,
      subject: subj,
      questionIds: qIds,
    }));
  }, [selectedQuestionIds, bankQuestions, subject]);

  const buildPayload = (): MockTestRequest => {
    const resolvedTitle = title.trim() || 'Untitled Mock Test';
    return {
      title: resolvedTitle,
      tamilTitle: tamilTitle.trim() || null,
      slug: slug.trim() || slugify(resolvedTitle),
      description:
        description.trim() || 'Structured CBT mock test managed via ExamThala.',
      examinationId: examinationId.trim() || null,
      subject: subject.trim() || null,
      topic: topic.trim() || null,
      difficulty,
      language,
      testType,
      featured,
      durationMinutes: Math.max(0, Number(durationMinutes) || 0),
      timedModeSupported,
      untimedModeSupported,
      marksPerCorrect: Math.max(0.01, Number(marksPerCorrect) || 1),
      negativeMarkPerWrong: Math.max(0, Number(negativeMarkPerWrong) || 0),
      shuffleQuestions,
      shuffleOptions,
      allowReattempt,
      allowAnswerReview,
      sections: draftSections,
    };
  };

  const saveDraftAndOptionallyValidate = async (
    shouldValidate: boolean
  ): Promise<NormalizedAdminMockTest | null> => {
    if (wizardSaving) return null;
    setWizardError(null);
    if (!title.trim()) {
      setWizardError(new Error('Mock test title is required before saving.'));
      return null;
    }

    setSavingWizard(true);
    try {
      const payload = buildPayload();
      const saved = editingTestId
        ? await adminCbtApi.updateMockTest(editingTestId, payload)
        : await adminCbtApi.createMockTest(payload);
      const activeVer =
        saved.versions.find((v) => v.id === saved.activeVersionId) || saved.versions[0];
      setEditingTestId(saved.id);
      setEditingVersionId(activeVer?.id);
      reload();

      if (shouldValidate && activeVer) {
        setValidatingWizard(true);
        try {
          const report = await adminCbtApi.getValidationReport(saved.id, activeVer.id);
          setWizardValidation(report);
          setValidationByVersion((prev) => ({ ...prev, [activeVer.id]: report }));
        } finally {
          setValidatingWizard(false);
        }
      }
      return saved;
    } catch (err) {
      setWizardError(err instanceof Error ? err : new Error('Failed to save mock test draft.'));
      return null;
    } finally {
      setSavingWizard(false);
    }
  };

  const handleWizardPublish = async () => {
    const saved = await saveDraftAndOptionallyValidate(true);
    if (!saved || !canPublish) return;
    const activeVer =
      saved.versions.find((v) => v.id === saved.activeVersionId) || saved.versions[0];
    if (!activeVer) return;
    setSavingWizard(true);
    setWizardError(null);
    try {
      await adminCbtApi.publishVersion(saved.id, activeVer.id);
      toast.success(`Published ${saved.title} (${activeVer.versionNumber}).`);
      setWizardOpen(false);
      reload();
    } catch (err) {
      setWizardError(err instanceof Error ? err : new Error('Publication failed.'));
    } finally {
      setSavingWizard(false);
    }
  };

  const handleWizardSubmitReview = async () => {
    const saved = await saveDraftAndOptionallyValidate(true);
    if (!saved) return;
    setSavingWizard(true);
    setWizardError(null);
    try {
      await adminCbtApi.submitForReview(saved.id);
      toast.success('Draft submitted for editorial review.');
      setWizardOpen(false);
      reload();
    } catch (err) {
      setWizardError(err instanceof Error ? err : new Error('Failed to submit for review.'));
    } finally {
      setSavingWizard(false);
    }
  };

  const toggleQuestion = (qId: string) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(qId) ? prev.filter((id) => id !== qId) : [...prev, qId]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Mock Test Catalog &amp; Publishing Guard ({totalElements})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Server-authoritative validation protects live examinations. Published versions with learner attempts are immutable; create a revision to edit.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter mock tests by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
            className="h-9 w-40 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="under_review">Under Review</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </Select>
          <Button onClick={openWizardForNew}>
            <Plus className="h-4 w-4" />
            Launch 5-Step Wizard
          </Button>
        </div>
      </div>

      {isLoading ? (
        <LoadingState message="Loading mock tests from backend..." />
      ) : error ? (
        <ErrorState error={error} title="Unable to load mock tests" onRetry={reload} />
      ) : mockTests.length === 0 ? (
        <EmptyState
          title="No mock tests found"
          description="Launch the 5-step creation wizard to author and validate a new mock test."
          action={<Button onClick={openWizardForNew}>Create Mock Test</Button>}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {mockTests.map((mt) => {
            const activeVer =
              mt.versions.find((v) => v.id === mt.activeVersionId) || mt.versions[0];
            const valReport = activeVer ? validationByVersion[activeVer.id] : undefined;
            const qCount = activeVer
              ? activeVer.sections.reduce((acc, s) => acc + s.questionIds.length, 0)
              : 0;
            const isBusy = busyId === mt.id;

            return (
              <Card key={mt.id} interactive="admin">
                <CardHeader className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <EditorialStatusBadge status={mt.editorialStatus as EditorialStatus} />
                    {activeVer && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-surface-container px-2.5 py-0.5 text-xs font-semibold text-on-surface">
                        {activeVer.isLockedByAttempts && (
                          <Lock className="h-3 w-3 text-warning" />
                        )}
                        {activeVer.versionNumber}
                        {activeVer.isLockedByAttempts
                          ? activeVer.attemptCount > 0
                            ? ` Protected (${activeVer.attemptCount} ${
                                activeVer.attemptCount === 1 ? 'attempt' : 'attempts'
                              })`
                            : ' Protected (locked)'
                          : activeVer.editorialStatus === 'draft' &&
                              mt.editorialStatus === 'published'
                            ? ' Draft revision'
                            : ' Editable'}
                      </span>
                    )}
                  </div>
                  <CardTitle className="text-base">{mt.title}</CardTitle>
                  <p className="text-xs text-on-surface-variant">
                    {mt.subject || 'General'} • {qCount} Question(s) •{' '}
                    {activeVer?.durationMinutes ?? 0} mins
                  </p>
                </CardHeader>

                <CardContent className="space-y-4">
                  {valReport && !valReport.isValidToPublish && (
                    <div className="rounded-xl border border-error/40 bg-error-container/50 p-3 text-xs text-on-error-container space-y-1">
                      <div className="flex items-center gap-1.5 font-bold">
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        <span>Server Validation: Publication Blocked</span>
                      </div>
                      <ul className="list-disc pl-5 space-y-0.5">
                        {valReport.blockingReasons.map((reason) => (
                          <li key={reason}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {valReport && valReport.isValidToPublish && (
                    <div className="rounded-xl border border-success/40 bg-success-container/35 p-3 text-xs text-on-surface flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-success shrink-0" />
                      <span>
                        Server validated: {valReport.verifiedQuestions}/{valReport.totalQuestions} verified questions ready to publish.
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {activeVer?.isLockedByAttempts ? (
                      canPublish && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleCreateRevisionAndOpen(mt)}
                        >
                          <GitBranch className="h-3.5 w-3.5" />
                          Create Revision
                        </Button>
                      )
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => openWizardForTest(mt)}
                      >
                        Open Wizard / Edit
                      </Button>
                    )}

                    {activeVer && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleRunCardValidation(mt)}
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ShieldCheck className="h-3.5 w-3.5" />
                        )}
                        Validate
                      </Button>
                    )}

                    {mt.editorialStatus === 'draft' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleSubmitForReview(mt)}
                      >
                        Submit Review
                      </Button>
                    )}

                    {canPublish &&
                      (mt.editorialStatus !== 'published' ||
                        (activeVer && activeVer.editorialStatus !== 'published')) && (
                        <Button
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handlePublishVersion(mt)}
                        >
                          <Send className="h-3.5 w-3.5" />
                          Publish
                        </Button>
                      )}

                    {canPublish && mt.editorialStatus !== 'archived' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleArchiveMockTest(mt)}
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Archive
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            Previous
          </Button>
          <span className="text-xs text-on-surface-variant tabular-nums">
            Page {page + 1} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}

      {/* 5-Step Mock Test Creation & Server Validation Wizard */}
      <Dialog
        open={wizardOpen}
        onClose={() => !wizardSaving && setWizardOpen(false)}
        title="Mock Test Creation & Server Validation Wizard"
        description="5-step builder persisted to Spring Boot with authoritative server-side publication validation."
        maxWidthClass="max-w-5xl"
      >
        <div className="space-y-6">
          <FieldValidationBanner error={wizardError} />

          <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
            {[
              { id: 1, label: '1. Basic Info' },
              { id: 2, label: '2. Questions' },
              { id: 3, label: '3. Test Config' },
              { id: 4, label: '4. Validation' },
              { id: 5, label: '5. Publish' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setStep(s.id as 1 | 2 | 3 | 4 | 5);
                  if (s.id === 4) {
                    void saveDraftAndOptionallyValidate(true);
                  }
                }}
                className={`rounded-lg border px-2 py-2 text-center font-semibold cursor-pointer ${
                  step === s.id
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-outline-variant bg-surface-container-low text-on-surface-variant'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="wz-title">Mock Test Title</FieldLabel>
                  <Input
                    id="wz-title"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (!editingTestId) setSlug(slugify(e.target.value));
                    }}
                    placeholder="e.g., TNPSC Group 2 Full Mock Test 05"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="wz-slug">URL Slug</FieldLabel>
                  <Input
                    id="wz-slug"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <FieldLabel htmlFor="wz-ta">Tamil Title (Optional)</FieldLabel>
                <Input
                  id="wz-ta"
                  className="font-tamil"
                  value={tamilTitle}
                  onChange={(e) => setTamilTitle(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="wz-desc">Description</FieldLabel>
                <Textarea
                  id="wz-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <FieldLabel htmlFor="wz-ex">Examination</FieldLabel>
                  {examOptions.length > 0 ? (
                    <Select
                      id="wz-ex"
                      value={examinationId}
                      onChange={(e) => setExaminationId(e.target.value)}
                    >
                      <option value="">General / Unlinked</option>
                      {examOptions.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.label}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Input
                      id="wz-ex"
                      value={examinationId}
                      onChange={(e) => setExaminationId(e.target.value)}
                      placeholder="Exam UUID (optional)"
                    />
                  )}
                </div>
                <div>
                  <FieldLabel htmlFor="wz-type">Test Format</FieldLabel>
                  <Select
                    id="wz-type"
                    value={testType}
                    onChange={(e) => setTestType(e.target.value as MockTestType)}
                  >
                    <option value="full_length">Full-Length Mock</option>
                    <option value="subject_wise">Subject-Wise</option>
                    <option value="topic_wise">Topic-Wise</option>
                    <option value="previous_year">Previous Year</option>
                    <option value="daily_practice">Daily Practice</option>
                    <option value="current_affairs_quiz">Current Affairs Quiz</option>
                    <option value="weekly_test">Weekly Test</option>
                  </Select>
                </div>
                <div>
                  <FieldLabel htmlFor="wz-diff">Difficulty</FieldLabel>
                  <Select
                    id="wz-diff"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty)}
                  >
                    <option value="easy">Easy</option>
                    <option value="moderate">Moderate</option>
                    <option value="hard">Hard</option>
                  </Select>
                </div>
                <div>
                  <FieldLabel htmlFor="wz-lang">Language</FieldLabel>
                  <Select
                    id="wz-lang"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as QuestionLanguage)}
                  >
                    <option value="bilingual">Bilingual</option>
                    <option value="en">English</option>
                    <option value="ta">Tamil</option>
                  </Select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <FieldLabel htmlFor="wz-sub">Primary Subject</FieldLabel>
                  <Input
                    id="wz-sub"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="wz-topic">Topic</FieldLabel>
                  <Input
                    id="wz-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                  />
                </div>
                <label className="mt-6 flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span>Feature on Homepage</span>
                </label>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              {!canVerifyQuestions ? (
                <div className="rounded-xl border border-warning/40 bg-warning-container/30 p-4 text-xs text-on-surface">
                  Your account does not hold the <code>question_bank:verify</code> permission. You can review currently attached question IDs ({selectedQuestionIds.length}), or request a Question Bank verifier to add/edit items.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-container-low p-3">
                    <div className="text-xs font-semibold text-on-surface tabular-nums">
                      Selected Questions: {selectedQuestionIds.length} (Grouped into{' '}
                      {draftSections.length} section(s))
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant={sourceSubView === 'bank' ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => setSourceSubView('bank')}
                      >
                        Pick from Question Bank
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setManualModalOpen(true)}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Manual Question Entry
                      </Button>
                      <Button
                        variant={sourceSubView === 'pdf' ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => setSourceSubView('pdf')}
                      >
                        Import from PDF
                      </Button>
                    </div>
                  </div>

                  {sourceSubView === 'bank' ? (
                    loadingBank ? (
                      <LoadingState message="Loading question bank..." />
                    ) : bankQuestions.length === 0 ? (
                      <EmptyState
                        title="No questions in Question Bank yet"
                        description="Use Manual Question Entry or Import from PDF to add verified questions."
                      />
                    ) : (
                      <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                        {bankQuestions.map((q) => {
                          const checked = selectedQuestionIds.includes(q.id);
                          return (
                            <label
                              key={q.id}
                              className={`flex items-start gap-3 rounded-xl border p-3 text-xs cursor-pointer ${
                                checked
                                  ? 'border-primary bg-primary-container/35'
                                  : 'border-outline-variant bg-surface'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleQuestion(q.id)}
                                className="mt-0.5 h-4 w-4 accent-primary"
                              />
                              <div className="flex-1 space-y-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-primary">
                                    {q.subject}
                                    {q.topic ? ` • ${q.topic}` : ''}
                                  </span>
                                  <span className="text-[11px] font-semibold uppercase">
                                    {q.verificationStatus.replace(/_/g, ' ')}
                                  </span>
                                </div>
                                <div className="text-on-surface">{q.textEn}</div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )
                  ) : (
                    <PdfImportWorkflowPanel
                      onImportedToTest={(ids) => {
                        setSelectedQuestionIds((prev) =>
                          Array.from(new Set([...prev, ...ids]))
                        );
                        void loadQuestionBank();
                        setSourceSubView('bank');
                      }}
                    />
                  )}
                </>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <FieldLabel htmlFor="wz-dur">Duration (Minutes)</FieldLabel>
                  <Input
                    id="wz-dur"
                    type="number"
                    min="0"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="wz-pos">Marks per Correct</FieldLabel>
                  <Input
                    id="wz-pos"
                    type="number"
                    step="0.25"
                    min="0.01"
                    value={marksPerCorrect}
                    onChange={(e) => setMarksPerCorrect(Number(e.target.value))}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="wz-neg">Negative Mark per Wrong</FieldLabel>
                  <Input
                    id="wz-neg"
                    type="number"
                    step="0.25"
                    min="0"
                    value={negativeMarkPerWrong}
                    onChange={(e) => setNegativeMarkPerWrong(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                {[
                  {
                    label: 'Enable Timed Mode (Auto-submits at server deadline)',
                    val: timedModeSupported,
                    set: setTimedModeSupported,
                  },
                  {
                    label: 'Enable Untimed Practice Mode',
                    val: untimedModeSupported,
                    set: setUntimedModeSupported,
                  },
                  {
                    label: 'Shuffle Question Order per Attempt',
                    val: shuffleQuestions,
                    set: setShuffleQuestions,
                  },
                  {
                    label: 'Shuffle Answer Options per Question',
                    val: shuffleOptions,
                    set: setShuffleOptions,
                  },
                  {
                    label: 'Allow Learner Reattempts',
                    val: allowReattempt,
                    set: setAllowReattempt,
                  },
                  {
                    label: 'Allow Detailed Answer Review After Submission',
                    val: allowAnswerReview,
                    set: setAllowAnswerReview,
                  },
                ].map((opt) => (
                  <label
                    key={opt.label}
                    className="flex items-center gap-2.5 rounded-xl border border-outline-variant p-3 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={opt.val}
                      onChange={(e) => opt.set(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-on-surface-variant">
                  Authoritative validation is executed by the Spring Boot backend against the saved draft version.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={wizardSaving || validatingWizard}
                  onClick={() => void saveDraftAndOptionallyValidate(true)}
                >
                  {(wizardSaving || validatingWizard) && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Save &amp; Run Server Validation</span>
                </Button>
              </div>

              {wizardValidation && (
                <div
                  className={`rounded-xl border p-4 text-xs ${
                    wizardValidation.isValidToPublish
                      ? 'border-success bg-success-container text-on-success-container'
                      : 'border-error bg-error-container text-on-error-container'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm">
                    {wizardValidation.isValidToPublish ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Server Validation Passed — Ready to Publish</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-4 w-4" />
                        <span>Publication Blocked by Server — Resolve Issues Below</span>
                      </>
                    )}
                  </div>
                  <div className="mt-2 tabular-nums">
                    Verified Questions: {wizardValidation.verifiedQuestions} /{' '}
                    {wizardValidation.totalQuestions} • Missing Answer Keys:{' '}
                    {wizardValidation.missingAnswersCount} • Extraction Errors:{' '}
                    {wizardValidation.extractionErrorsCount} • Duplicate Warnings:{' '}
                    {wizardValidation.duplicateWarningsCount}
                  </div>
                  {wizardValidation.blockingReasons.length > 0 && (
                    <ul className="mt-2 list-disc pl-5 space-y-1">
                      {wizardValidation.blockingReasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  )}
                  {wizardValidation.warnings.length > 0 && (
                    <ul className="mt-2 list-disc pl-5 space-y-1 opacity-90">
                      {wizardValidation.warnings.map((w) => (
                        <li key={w}>Warning: {w}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div className="rounded-xl border border-outline-variant bg-surface-container-low p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                  <Eye className="h-4 w-4" />
                  <span>Learner Instruction Preview</span>
                </div>
                <div className="text-sm font-bold text-on-surface">
                  {title || 'Untitled Mock Test'}
                </div>
                <div className="text-xs text-on-surface-variant tabular-nums">
                  {selectedQuestionIds.length} Questions • {durationMinutes} mins • +
                  {marksPerCorrect} / -{negativeMarkPerWrong}
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <p className="text-sm text-on-surface-variant">
                Save this test as a Draft, submit it for editorial review, or publish it live if your account holds <code>mock_tests:publish</code> and server validation passes.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  disabled={wizardSaving}
                  onClick={async () => {
                    const saved = await saveDraftAndOptionallyValidate(false);
                    if (saved) {
                      toast.success('Mock test draft saved.');
                      setWizardOpen(false);
                    }
                  }}
                >
                  Save as Draft
                </Button>
                <Button
                  variant="secondary"
                  disabled={wizardSaving}
                  onClick={() => void handleWizardSubmitReview()}
                >
                  Submit for Review
                </Button>
                {canPublish && (
                  <Button
                    disabled={wizardSaving || (wizardValidation !== null && !wizardValidation.isValidToPublish)}
                    onClick={() => void handleWizardPublish()}
                  >
                    {wizardSaving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span>Publish Mock Test Live</span>
                  </Button>
                )}
              </div>
              {editingVersionId && wizardValidation && !wizardValidation.isValidToPublish && (
                <p className="text-xs text-error">
                  Publish button is disabled because server validation reported blocking errors.
                </p>
              )}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-outline-variant pt-4">
            <Button
              variant="outline"
              disabled={step === 1 || wizardSaving}
              onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4 | 5)}
            >
              Previous Step
            </Button>
            {step < 5 && (
              <Button
                disabled={wizardSaving}
                onClick={() => {
                  const next = Math.min(5, step + 1) as 1 | 2 | 3 | 4 | 5;
                  setStep(next);
                  if (next === 4) {
                    void saveDraftAndOptionallyValidate(true);
                  }
                }}
              >
                Continue →
              </Button>
            )}
          </div>
        </div>
      </Dialog>

      <ManualQuestionModal
        open={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        defaultExaminationId={examinationId}
        onSaved={(q) => {
          setBankQuestions((prev) => [q, ...prev.filter((x) => x.id !== q.id)]);
          setSelectedQuestionIds((prev) => (prev.includes(q.id) ? prev : [...prev, q.id]));
        }}
      />
    </div>
  );
}
