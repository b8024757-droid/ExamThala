import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Eye,
  GitBranch,
  Lock,
  Plus,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import { ManualQuestionModal } from '@/components/admin/ManualQuestionModal';
import { PdfImportWorkflowPanel } from '@/components/admin/PdfImportWorkflowPanel';
import { validateMockTestForPublication } from '@/utils/mockTestEngine';
import { slugify } from '@/utils/format';
import type {
  DifficultyLevel,
  LanguageSupport,
  MockTest,
  MockTestSection,
  Question,
  TestType,
} from '@/types/models';

export default function MockTestManagementPage() {
  const { state, adminAdapter } = useExamThalaStore();

  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [editingTestId, setEditingTestId] = useState<string | undefined>(
    undefined
  );

  // Step 1: Basic Info
  const [title, setTitle] = useState('');
  const [tamilTitle, setTamilTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [examinationId, setExaminationId] = useState(
    state.examinations[0]?.id || ''
  );
  const [subject, setSubject] = useState('General Studies');
  const [topic, setTopic] = useState('Mixed Revision');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('moderate');
  const [language, setLanguage] = useState<LanguageSupport>('bilingual');
  const [testType, setTestType] = useState<TestType>('full_length');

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
    setStep(1);
    setTitle('');
    setTamilTitle('');
    setSlug('');
    setDescription('');
    setExaminationId(state.examinations[0]?.id || '');
    setSubject('General Studies');
    setTopic('Mock Practice');
    setDifficulty('moderate');
    setLanguage('bilingual');
    setTestType('subject_wise');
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
  };

  const openWizardForTest = (mt: MockTest) => {
    const activeVer =
      mt.versions.find((v) => v.id === mt.activeVersionId) || mt.versions[0];
    if (activeVer?.isLockedByAttempts) {
      toast.info(
        `Version ${activeVer.versionNumber} is locked because learners have attempts. Click "Create Revision" first.`
      );
      return;
    }
    setEditingTestId(mt.id);
    setStep(1);
    setTitle(mt.title);
    setTamilTitle(mt.tamilTitle || '');
    setSlug(mt.slug);
    setDescription(mt.description);
    setExaminationId(mt.examinationId);
    setSubject(mt.subject);
    setTopic(mt.topic);
    setDifficulty(mt.difficulty);
    setLanguage(mt.language);
    setTestType(mt.testType);
    setSelectedQuestionIds(
      activeVer ? activeVer.sections.flatMap((s) => s.questionIds) : []
    );
    setDurationMinutes(activeVer?.durationMinutes || 30);
    setTimedModeSupported(activeVer?.timedModeSupported ?? true);
    setUntimedModeSupported(activeVer?.untimedModeSupported ?? true);
    setMarksPerCorrect(activeVer?.marksPerCorrect || 1.5);
    setNegativeMarkPerWrong(activeVer?.negativeMarkPerWrong || 0);
    setShuffleQuestions(activeVer?.shuffleQuestions ?? true);
    setShuffleOptions(activeVer?.shuffleOptions ?? true);
    setAllowReattempt(activeVer?.allowReattempt ?? true);
    setAllowAnswerReview(activeVer?.allowAnswerReview ?? true);
    setWizardOpen(true);
  };

  const handleCreateRevisionAndOpen = (mt: MockTest) => {
    const updated = adminAdapter.createMockTestRevision(mt.id);
    if (updated) {
      openWizardForTest(updated);
    }
  };

  const draftSections: MockTestSection[] = useMemo(() => {
    const pickedQuestions = state.questions.filter((q) =>
      selectedQuestionIds.includes(q.id)
    );
    const bySubject = new Map<string, string[]>();
    pickedQuestions.forEach((q) => {
      const list = bySubject.get(q.subject) || [];
      list.push(q.id);
      bySubject.set(q.subject, list);
    });
    if (bySubject.size === 0) {
      return [
        {
          id: 'sec-main',
          title: subject || 'General Section',
          subject: subject || 'General',
          questionIds: [],
        },
      ];
    }
    return Array.from(bySubject.entries()).map(([subj, qIds], idx) => ({
      id: `sec-${idx + 1}`,
      title: `Section ${idx + 1} — ${subj}`,
      subject: subj,
      questionIds: qIds,
    }));
  }, [selectedQuestionIds, state.questions, subject]);

  const draftValidation = useMemo(() => {
    const mockObj: MockTest = {
      id: editingTestId || 'draft-preview',
      slug: slug || slugify(title),
      title: title || '',
      tamilTitle: tamilTitle || null,
      description,
      examinationId,
      subject,
      topic,
      difficulty,
      language,
      testType,
      activeVersionId: 'ver-preview',
      versions: [],
      editorialStatus: 'draft',
      featured: false,
      updatedAt: new Date().toISOString(),
    };
    return validateMockTestForPublication(
      mockObj,
      {
        id: 'ver-preview',
        mockTestId: mockObj.id,
        versionNumber: 'v1.0',
        editorialStatus: 'draft',
        isLockedByAttempts: false,
        attemptCount: 0,
        durationMinutes,
        timedModeSupported,
        untimedModeSupported,
        marksPerCorrect,
        negativeMarkPerWrong,
        shuffleQuestions,
        shuffleOptions,
        allowReattempt,
        allowAnswerReview,
        scheduledPublishAt: null,
        availabilityStart: null,
        availabilityEnd: null,
        sections: draftSections,
        createdAt: new Date().toISOString(),
        publishedAt: null,
      },
      state.questions,
      state.pdfImportJobs
    );
  }, [
    editingTestId,
    slug,
    title,
    tamilTitle,
    description,
    examinationId,
    subject,
    topic,
    difficulty,
    language,
    testType,
    durationMinutes,
    timedModeSupported,
    untimedModeSupported,
    marksPerCorrect,
    negativeMarkPerWrong,
    shuffleQuestions,
    shuffleOptions,
    allowReattempt,
    allowAnswerReview,
    draftSections,
    state.questions,
    state.pdfImportJobs,
  ]);

  const saveWizardDraft = (andPublish: boolean) => {
    const resolvedTitle = title.trim() || 'Untitled Mock Test';
    const resolvedSlug = slug.trim() || slugify(resolvedTitle);
    const res = adminAdapter.saveMockTest({
      id: editingTestId,
      title: resolvedTitle,
      tamilTitle: tamilTitle.trim() || null,
      slug: resolvedSlug,
      description:
        description.trim() || 'Structured practice test managed via ExamThala.',
      examinationId,
      subject,
      topic,
      difficulty,
      language,
      testType,
      featured: false,
      publishImmediately: andPublish,
      versionConfig: {
        editorialStatus: 'draft',
        durationMinutes: Number(durationMinutes) || 30,
        timedModeSupported,
        untimedModeSupported,
        marksPerCorrect: Number(marksPerCorrect) || 1,
        negativeMarkPerWrong: Number(negativeMarkPerWrong) || 0,
        shuffleQuestions,
        shuffleOptions,
        allowReattempt,
        allowAnswerReview,
        scheduledPublishAt: null,
        availabilityStart: null,
        availabilityEnd: null,
        sections: draftSections,
      },
    });

    if (!res.ok) {
      if (!res.mockTest && res.error) {
        toast.error(res.error);
      }
      return;
    }

    setWizardOpen(false);
  };

  const toggleQuestion = (qId: string) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(qId) ? prev.filter((id) => id !== qId) : [...prev, qId]
    );
  };

  const activeQuestions = state.questions.filter((q) => !q.isArchived);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Mock Test Catalog &amp; Publishing Guard ({state.mockTests.length})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Published versions with learner attempts are locked automatically; create a new revision to edit safely.
          </p>
        </div>
        <Button onClick={openWizardForNew}>
          <Plus className="h-4 w-4" />
          Launch 5-Step Creation Wizard
        </Button>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {state.mockTests.map((mt) => {
          const activeVer =
            mt.versions.find((v) => v.id === mt.activeVersionId) ||
            mt.versions[0];
          const valReport = activeVer
            ? validateMockTestForPublication(
                mt,
                activeVer,
                state.questions,
                state.pdfImportJobs
              )
            : null;
          const qCount = activeVer
            ? activeVer.sections.reduce((acc, s) => acc + s.questionIds.length, 0)
            : 0;

          return (
            <Card key={mt.id} interactive="admin">
              <CardHeader className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <EditorialStatusBadge status={mt.editorialStatus} />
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
                  {mt.subject} • {qCount} Question(s) •{' '}
                  {activeVer?.durationMinutes || 0} mins
                </p>
              </CardHeader>

              <CardContent className="space-y-4">
                {valReport && !valReport.isValidToPublish && (
                  <div className="rounded-xl border border-error/40 bg-error-container/50 p-3 text-xs text-on-error-container space-y-1">
                    <div className="flex items-center gap-1.5 font-bold">
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                      <span>Publication Blocked</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5">
                      {valReport.blockingReasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {activeVer?.isLockedByAttempts ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleCreateRevisionAndOpen(mt)}
                    >
                      <GitBranch className="h-3.5 w-3.5" />
                      Create Revision
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openWizardForTest(mt)}
                    >
                      Open Wizard / Edit
                    </Button>
                  )}

                  {(mt.editorialStatus !== 'published' ||
                    (activeVer && activeVer.editorialStatus !== 'published')) && (
                    <Button
                      size="sm"
                      onClick={() => adminAdapter.publishMockTestVersion(mt.id)}
                    >
                      <Send className="h-3.5 w-3.5" />
                      Validate &amp; Publish
                    </Button>
                  )}

                  {mt.editorialStatus !== 'archived' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => adminAdapter.archiveMockTest(mt.id)}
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

      {/* 5-Step Mock Test Creation & Validation Wizard */}
      <Dialog
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title="Mock Test Creation & Publication Wizard"
        description="5-step builder integrating Manual Entry, PDF Extraction, Question Bank picking, CBT Configuration, and Strict Publication Validation."
        maxWidthClass="max-w-5xl"
      >
        <div className="space-y-6">
          {/* Stepper Indicator */}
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
                onClick={() => setStep(s.id as 1 | 2 | 3 | 4 | 5)}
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
                  <Select
                    id="wz-ex"
                    value={examinationId}
                    onChange={(e) => setExaminationId(e.target.value)}
                  >
                    {state.examinations.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.shortCode}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <FieldLabel htmlFor="wz-type">Test Format</FieldLabel>
                  <Select
                    id="wz-type"
                    value={testType}
                    onChange={(e) => setTestType(e.target.value as TestType)}
                  >
                    <option value="full_length">Full-Length Mock</option>
                    <option value="subject_wise">Subject-Wise</option>
                    <option value="topic_wise">Topic-Wise</option>
                    <option value="daily_practice">Daily Practice</option>
                    <option value="weekly_test">Weekly Test</option>
                  </Select>
                </div>
                <div>
                  <FieldLabel htmlFor="wz-diff">Difficulty</FieldLabel>
                  <Select
                    id="wz-diff"
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(e.target.value as DifficultyLevel)
                    }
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
                    onChange={(e) =>
                      setLanguage(e.target.value as LanguageSupport)
                    }
                  >
                    <option value="bilingual">Bilingual</option>
                    <option value="en">English</option>
                    <option value="ta">Tamil</option>
                  </Select>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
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
                <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                  {activeQuestions.map((q) => {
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
                              {q.subject} • {q.topic}
                            </span>
                            <span className="text-[11px] font-semibold uppercase">
                              {q.verificationStatus.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="text-on-surface">{q.textEn}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <PdfImportWorkflowPanel
                  onImportedToTest={(ids) => {
                    setSelectedQuestionIds((prev) =>
                      Array.from(new Set([...prev, ...ids]))
                    );
                    setSourceSubView('bank');
                  }}
                />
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
                    min="1"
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
                    onChange={(e) =>
                      setNegativeMarkPerWrong(Number(e.target.value))
                    }
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                {[
                  {
                    label: 'Enable Timed Mode (Auto-submits at 00:00:00)',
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
              <div
                className={`rounded-xl border p-4 text-xs ${
                  draftValidation.isValidToPublish
                    ? 'border-success bg-success-container text-on-success-container'
                    : 'border-error bg-error-container text-on-error-container'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm">
                  {draftValidation.isValidToPublish ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>All Publication Validation Checks Passed</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-4 w-4" />
                      <span>Publication Blocked — Resolve Issues Below</span>
                    </>
                  )}
                </div>
                <div className="mt-2 tabular-nums">
                  Verified Questions: {draftValidation.verifiedQuestions} /{' '}
                  {draftValidation.totalQuestions} • Missing Answer Keys:{' '}
                  {draftValidation.missingAnswersCount} • Warnings:{' '}
                  {draftValidation.extractionErrorsCount}
                </div>
                {draftValidation.blockingReasons.length > 0 && (
                  <ul className="mt-2 list-disc pl-5 space-y-1">
                    {draftValidation.blockingReasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-outline-variant bg-surface-container-low p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                  <Eye className="h-4 w-4" />
                  <span>Student Instruction Preview</span>
                </div>
                <div className="text-sm font-bold text-on-surface">
                  {title || 'Untitled Mock Test'}
                </div>
                <div className="text-xs text-on-surface-variant tabular-nums">
                  {draftValidation.totalQuestions} Questions • {durationMinutes} mins • +
                  {marksPerCorrect} / -{negativeMarkPerWrong}
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <p className="text-sm text-on-surface-variant">
                Save this test as a Draft for further review, or Validate &amp; Publish immediately to make it live on the public Mock Test Directory.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button variant="outline" onClick={() => saveWizardDraft(false)}>
                  Save as Draft
                </Button>
                <Button
                  disabled={!draftValidation.isValidToPublish}
                  onClick={() => saveWizardDraft(true)}
                >
                  <Send className="h-4 w-4" />
                  Publish Mock Test Live
                </Button>
              </div>
              {!draftValidation.isValidToPublish && (
                <p className="text-xs text-error">
                  Publish button is disabled because Step 4 validation detected blocking errors.
                </p>
              )}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-outline-variant pt-4">
            <Button
              variant="outline"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4 | 5)}
            >
              Previous Step
            </Button>
            {step < 5 && (
              <Button
                onClick={() =>
                  setStep((s) => Math.min(5, s + 1) as 1 | 2 | 3 | 4 | 5)
                }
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
        onSaved={(q: Question) =>
          setSelectedQuestionIds((prev) =>
            prev.includes(q.id) ? prev : [...prev, q.id]
          )
        }
      />
    </div>
  );
}
