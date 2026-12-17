import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eraser,
  Grid,
  Languages,
  Send,
  WifiOff,
  X,
} from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Select } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDurationSeconds } from '@/utils/format';
import type {
  AttemptResponse,
  LanguageSupport,
  PublicQuestionPayload,
  QuestionVisitStatus,
} from '@/types/models';

const STATUS_STYLES: Record<
  QuestionVisitStatus,
  { label: string; badgeClass: string }
> = {
  not_visited: {
    label: 'Not Visited',
    badgeClass: 'border-outline-variant bg-surface text-on-surface-variant',
  },
  not_answered: {
    label: 'Not Answered',
    badgeClass: 'border-error/60 bg-error-container text-on-error-container',
  },
  answered: {
    label: 'Answered',
    badgeClass: 'border-success bg-success text-on-success',
  },
  marked_for_review: {
    label: 'Marked for Review',
    badgeClass: 'border-warning bg-warning-container text-on-warning-container',
  },
  answered_and_marked: {
    label: 'Answered & Marked',
    badgeClass: 'border-primary bg-primary text-on-primary ring-2 ring-warning',
  },
};

interface AttemptTimerProps {
  mode: 'timed' | 'untimed';
  startedAt: string;
  deadlineAt: string | null;
  submittedAt: string | null;
  onTimeout: () => void;
}

const AttemptTimer = React.memo(function AttemptTimer({
  mode,
  startedAt,
  deadlineAt,
  submittedAt,
  onTimeout,
}: AttemptTimerProps) {
  const [seconds, setSeconds] = useState(0);
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;
  const firedRef = useRef(false);

  useEffect(() => {
    if (submittedAt) return;

    const tick = () => {
      const now = Date.now();
      if (mode === 'timed' && deadlineAt) {
        const deadlineMs = new Date(deadlineAt).getTime();
        const remaining = Math.max(0, Math.floor((deadlineMs - now) / 1000));
        setSeconds(remaining);
        if (remaining <= 0 && !firedRef.current) {
          firedRef.current = true;
          onTimeoutRef.current();
        }
      } else {
        const startedMs = new Date(startedAt).getTime();
        setSeconds(Math.max(0, Math.floor((now - startedMs) / 1000)));
      }
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [mode, startedAt, deadlineAt, submittedAt]);

  return (
    <div
      aria-live="polite"
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-bold tabular-nums ${
        mode === 'timed' && seconds < 120
          ? 'border-error bg-error-container text-on-error-container'
          : 'border-outline-variant bg-surface-container-low text-on-surface'
      }`}
    >
      <Clock className="h-4 w-4 text-primary" />
      <span>
        {mode === 'timed' ? 'Remaining: ' : 'Elapsed: '}
        {formatDurationSeconds(seconds)}
      </span>
    </div>
  );
});

interface QuestionPalettePanelProps {
  questions: PublicQuestionPayload[];
  responses: Record<string, AttemptResponse>;
  currentIdx: number;
  counts: Record<QuestionVisitStatus, number>;
  onSelectQuestion: (idx: number) => void;
  onOpenSubmit: () => void;
}

const QuestionPalettePanel = React.memo(function QuestionPalettePanel({
  questions,
  responses,
  currentIdx,
  counts,
  onSelectQuestion,
  onOpenSubmit,
}: QuestionPalettePanelProps) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2 text-[11px]">
        {(Object.keys(STATUS_STYLES) as QuestionVisitStatus[]).map((statusKey) => (
          <div
            key={statusKey}
            className="flex items-center gap-2 rounded-lg bg-surface-container-low px-2.5 py-1.5"
          >
            <span
              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border text-[10px] font-bold tabular-nums ${STATUS_STYLES[statusKey].badgeClass}`}
            >
              {counts[statusKey] || 0}
            </span>
            <span className="text-on-surface-variant">
              {STATUS_STYLES[statusKey].label}
            </span>
          </div>
        ))}
      </div>

      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-outline">
          Question Palette ({questions.length})
        </div>
        <div className="grid grid-cols-5 gap-2">
          {questions.map((q, idx) => {
            const resp = responses[q.id];
            const st = resp?.status || 'not_visited';
            const isCurrent = idx === currentIdx;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => onSelectQuestion(idx)}
                aria-label={`Question ${idx + 1}: ${STATUS_STYLES[st].label}`}
                className={`h-9 rounded-lg border text-xs font-bold tabular-nums transition-colors duration-150 cursor-pointer ${
                  STATUS_STYLES[st].badgeClass
                } ${isCurrent ? 'ring-2 ring-primary ring-offset-2' : ''}`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      <Button className="w-full" onClick={onOpenSubmit}>
        <Send className="h-4 w-4" />
        <span>Submit Examination</span>
      </Button>
    </div>
  );
});

export default function MockTestAttemptPage() {
  const { slug = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { state, publicAdapter } = useExamThalaStore();

  const attemptId = searchParams.get('attemptId') || '';
  const attempt = attemptId ? state.attempts[attemptId] : undefined;
  const test = publicAdapter.getPublishedMockTestBySlug(slug);
  const version = test?.versions.find((v) => v.id === attempt?.testVersionId);

  usePageSeo({
    title: test ? `${test.title} — Live Attempt | ExamThala` : 'Attempt | ExamThala',
    noIndex: true,
  });

  const questions = useMemo(
    () => (attemptId ? publicAdapter.getAttemptPublicQuestions(attemptId) : []),
    [attemptId, publicAdapter]
  );

  const [currentIdx, setCurrentIdx] = useState(0);
  const [viewLang, setViewLang] = useState<LanguageSupport>(
    attempt?.language || 'bilingual'
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [networkInterrupted, setNetworkInterrupted] = useState(false);

  const submittedRef = useRef(false);

  const currentQuestion = questions[currentIdx];
  const currentResponse = currentQuestion
    ? attempt?.responses[currentQuestion.id]
    : undefined;

  useEffect(() => {
    if (attemptId && currentQuestion) {
      publicAdapter.markQuestionVisited(attemptId, currentQuestion.id);
    }
  }, [attemptId, currentQuestion, publicAdapter]);

  const handleFinalizeSubmission = useCallback(
    (reason: 'manual' | 'timeout') => {
      if (!attemptId || submittedRef.current) return;
      submittedRef.current = true;
      const result = publicAdapter.submitAttempt(attemptId, reason);
      if (result) {
        navigate(
          `/mock-tests/${slug}/results?attemptId=${encodeURIComponent(attemptId)}`,
          { replace: true }
        );
      }
    },
    [attemptId, navigate, publicAdapter, slug]
  );

  const handleTimeout = useCallback(() => {
    handleFinalizeSubmission('timeout');
  }, [handleFinalizeSubmission]);

  const counts = useMemo(() => {
    if (!attempt) return {} as Record<QuestionVisitStatus, number>;
    return Object.values(attempt.responses).reduce(
      (acc, r) => {
        acc[r.status] = (acc[r.status] || 0) + 1;
        return acc;
      },
      {} as Record<QuestionVisitStatus, number>
    );
  }, [attempt]);

  const handleSelectQuestion = useCallback((idx: number) => {
    setCurrentIdx(idx);
    setPaletteOpen(false);
  }, []);

  const handleOpenSubmitModal = useCallback(() => {
    setSubmitModalOpen(true);
  }, []);

  if (!attempt || !test || !version || questions.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <EmptyState
          title="No active mock test attempt found"
          description="Please start from the Mock Test Instructions page to initialize a fresh session."
          action={
            <Link to={`/mock-tests/${slug}`}>
              <Button>Go to Mock Test Instructions</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const selectOption = (optionId: string) => {
    if (!currentQuestion) return;
    const prevStatus = currentResponse?.status;
    const nextStatus: QuestionVisitStatus =
      prevStatus === 'marked_for_review' || prevStatus === 'answered_and_marked'
        ? 'answered_and_marked'
        : 'answered';
    publicAdapter.saveAttemptResponse(
      attempt.id,
      currentQuestion.id,
      optionId,
      nextStatus
    );
  };

  const handleClearResponse = () => {
    if (!currentQuestion) return;
    publicAdapter.saveAttemptResponse(
      attempt.id,
      currentQuestion.id,
      null,
      'not_answered'
    );
  };

  const handleMarkForReviewAndNext = () => {
    if (!currentQuestion) return;
    const hasAnswer = Boolean(currentResponse?.selectedOptionId);
    publicAdapter.saveAttemptResponse(
      attempt.id,
      currentQuestion.id,
      currentResponse?.selectedOptionId || null,
      hasAnswer ? 'answered_and_marked' : 'marked_for_review'
    );
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((i) => i + 1);
    }
  };

  const handleSaveAndNext = () => {
    if (!currentQuestion) return;
    const hasAnswer = Boolean(currentResponse?.selectedOptionId);
    if (!hasAnswer) {
      publicAdapter.saveAttemptResponse(
        attempt.id,
        currentQuestion.id,
        null,
        'not_answered'
      );
    }
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((i) => i + 1);
    }
  };

  const jumpToSection = (sectionId: string) => {
    const idx = questions.findIndex((q) => q.sectionId === sectionId);
    if (idx >= 0) setCurrentIdx(idx);
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface text-on-surface">
      {/* Distraction-free Examination Top Bar (NO site nav, NO ads) */}
      <header className="sticky top-0 z-40 border-b border-outline-variant bg-surface-container-lowest">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              ExamThala CBT Interface •{' '}
              {attempt.mode === 'timed' ? 'Timed Mode' : 'Untimed Mode'}
            </div>
            <h1 className="truncate font-headline text-base font-bold text-on-surface">
              {test.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <AttemptTimer
              mode={attempt.mode}
              startedAt={attempt.startedAt}
              deadlineAt={attempt.deadlineAt}
              submittedAt={attempt.submittedAt}
              onTimeout={handleTimeout}
            />

            <div className="flex items-center gap-1.5">
              <Languages className="h-4 w-4 text-outline hidden sm:block" />
              <Select
                aria-label="Question display language"
                value={viewLang}
                onChange={(e) => setViewLang(e.target.value as LanguageSupport)}
                className="h-9 w-32 sm:w-36 text-xs"
              >
                <option value="bilingual">EN + Tamil</option>
                <option value="en">English Only</option>
                <option value="ta">Tamil Focus</option>
              </Select>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setNetworkInterrupted((v) => !v)}
              title="Test connection recovery UI"
            >
              <WifiOff className="h-3.5 w-3.5" />
              <span className="hidden md:inline">
                {networkInterrupted ? 'Restore Connection' : 'Simulate Sync Issue'}
              </span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setPaletteOpen(true)}
            >
              <Grid className="h-4 w-4" />
              <span>Palette</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExitModalOpen(true)}
            >
              Exit
            </Button>

            <Button size="sm" onClick={() => setSubmitModalOpen(true)}>
              Submit
            </Button>
          </div>
        </div>

        {/* Section Jump Strip */}
        <div className="border-t border-outline-variant/60 bg-surface-container-low px-4 py-2">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-outline shrink-0">
              Sections:
            </span>
            {version.sections.map((sec) => {
              const active = currentQuestion?.sectionId === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => jumpToSection(sec.id)}
                  className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {sec.title} ({sec.questionIds.length})
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {networkInterrupted && (
        <div className="border-b border-warning/40 bg-warning-container px-4 py-2.5 text-center text-xs font-medium text-on-warning-container">
          Simulated connection interruption active: your responses remain safely buffered in memory. Click &quot;Restore Connection&quot; before final submission or retry now.
        </div>
      )}

      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-6 lg:grid-cols-12">
        {/* Question Area — strictly distraction-free with zero hover lift */}
        <div className="flex flex-col justify-between rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 sm:p-6 lg:col-span-8">
          {currentQuestion && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/70 pb-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-lg bg-primary px-3 py-1 text-xs font-bold text-on-primary tabular-nums">
                    Question {currentIdx + 1} of {questions.length}
                  </span>
                  <span className="text-xs font-medium text-on-surface-variant">
                    {currentQuestion.subject} • {currentQuestion.topic}
                  </span>
                </div>
                <span className="text-xs font-semibold text-primary tabular-nums">
                  +{version.marksPerCorrect} /{' '}
                  {version.negativeMarkPerWrong > 0
                    ? `-${version.negativeMarkPerWrong}`
                    : '0'}
                </span>
              </div>

              <div className="space-y-3">
                {(viewLang === 'en' ||
                  viewLang === 'bilingual' ||
                  !currentQuestion.textTa) && (
                  <p className="text-base font-medium leading-relaxed text-on-surface sm:text-lg">
                    {currentQuestion.textEn}
                  </p>
                )}
                {(viewLang === 'ta' || viewLang === 'bilingual') &&
                  currentQuestion.textTa && (
                    <p className="font-tamil rounded-xl bg-surface-container-low p-4 text-sm leading-relaxed text-on-surface">
                      {currentQuestion.textTa}
                    </p>
                  )}
              </div>

              {currentQuestion.media && (
                <div className="rounded-xl border border-outline-variant bg-surface-container-low p-4 text-xs">
                  <div className="font-semibold text-primary mb-2">
                    {currentQuestion.media.label}
                  </div>
                  {currentQuestion.media.type === 'table' &&
                  currentQuestion.media.tableHeaders &&
                  currentQuestion.media.tableRows ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-outline-variant">
                            {currentQuestion.media.tableHeaders.map((h) => (
                              <th key={h} className="py-1.5 pr-3 font-semibold whitespace-nowrap">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant/60">
                          {currentQuestion.media.tableRows.map((row, rIdx) => (
                            <tr key={rIdx}>
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="py-1.5 pr-3">
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-on-surface-variant">
                      {currentQuestion.media.content}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-3" role="radiogroup" aria-label="Answer options">
                {currentQuestion.options.map((opt) => {
                  const selected = currentResponse?.selectedOptionId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => selectOption(opt.id)}
                      className={`flex w-full items-start gap-3 rounded-xl border p-3.5 sm:p-4 text-left transition-colors duration-150 cursor-pointer ${
                        selected
                          ? 'border-primary bg-primary-container/60 text-on-surface'
                          : 'border-outline-variant bg-surface hover:bg-surface-container-low'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold ${
                          selected
                            ? 'border-primary bg-primary text-on-primary'
                            : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant'
                        }`}
                      >
                        {opt.label}
                      </span>
                      <div className="flex-1 space-y-1">
                        {(viewLang === 'en' ||
                          viewLang === 'bilingual' ||
                          !opt.textTa) && (
                          <div className="text-sm font-medium text-on-surface">
                            {opt.textEn}
                          </div>
                        )}
                        {(viewLang === 'ta' || viewLang === 'bilingual') &&
                          opt.textTa && (
                            <div className="font-tamil text-xs text-on-surface-variant">
                              {opt.textTa}
                            </div>
                          )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-5">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <Button variant="outline" size="sm" onClick={handleClearResponse}>
                <Eraser className="h-4 w-4" />
                Clear Response
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={handleMarkForReviewAndNext}>
                <Bookmark className="h-4 w-4" />
                Mark for Review &amp; Next
              </Button>
              <Button size="sm" onClick={handleSaveAndNext}>
                <span>
                  {currentIdx === questions.length - 1
                    ? 'Save Response'
                    : 'Save & Next'}
                </span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Desktop Sidebar Palette */}
        <aside className="hidden lg:block lg:col-span-4">
          <div className="sticky top-32 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5">
            <QuestionPalettePanel
              questions={questions}
              responses={attempt.responses}
              currentIdx={currentIdx}
              counts={counts}
              onSelectQuestion={handleSelectQuestion}
              onOpenSubmit={handleOpenSubmitModal}
            />
          </div>
        </aside>
      </div>

      {/* Mobile Palette Drawer */}
      {paletteOpen && (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden">
          <div
            className="fixed inset-0 bg-midnight-black/60"
            onClick={() => setPaletteOpen(false)}
          />
          <div className="relative z-10 h-full w-full max-w-xs overflow-y-auto bg-surface-container-lowest p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-headline text-base font-bold">Question Palette</h2>
              <button
                type="button"
                aria-label="Close palette"
                onClick={() => setPaletteOpen(false)}
                className="rounded-lg p-1 text-on-surface-variant cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <QuestionPalettePanel
              questions={questions}
              responses={attempt.responses}
              currentIdx={currentIdx}
              counts={counts}
              onSelectQuestion={handleSelectQuestion}
              onOpenSubmit={handleOpenSubmitModal}
            />
          </div>
        </div>
      )}

      {/* Submit Summary Modal (NO ads!) */}
      <Dialog
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        title="Confirm Final Submission"
        description="Review your attempt summary before grading."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-success-container p-3 text-on-success-container">
              <div className="font-bold text-lg tabular-nums">
                {(counts.answered || 0) + (counts.answered_and_marked || 0)}
              </div>
              <div>Answered Questions</div>
            </div>
            <div className="rounded-lg bg-warning-container p-3 text-on-warning-container">
              <div className="font-bold text-lg tabular-nums">
                {(counts.marked_for_review || 0) + (counts.answered_and_marked || 0)}
              </div>
              <div>Marked for Review</div>
            </div>
            <div className="rounded-lg bg-error-container p-3 text-on-error-container">
              <div className="font-bold text-lg tabular-nums">
                {counts.not_answered || 0}
              </div>
              <div>Visited &amp; Unanswered</div>
            </div>
            <div className="rounded-lg bg-surface-container p-3 text-on-surface-variant">
              <div className="font-bold text-lg tabular-nums">
                {counts.not_visited || 0}
              </div>
              <div>Not Visited</div>
            </div>
          </div>

          {networkInterrupted && (
            <div className="flex items-start gap-2 rounded-lg border border-warning bg-warning-container p-3 text-xs text-on-warning-container">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Simulated network sync warning is enabled — submission will still proceed locally using buffered responses.
              </span>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setSubmitModalOpen(false)}>
              Continue Test
            </Button>
            <Button onClick={() => handleFinalizeSubmission('manual')}>
              Submit &amp; View Results
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Exit Modal */}
      <Dialog
        open={exitModalOpen}
        onClose={() => setExitModalOpen(false)}
        title="Exit Examination?"
        maxWidthClass="max-w-md"
      >
        <p className="text-sm text-on-surface-variant">
          Returning to the instructions page will leave this unsubmitted attempt paused in this session. Would you like to exit or stay?
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="outline" onClick={() => setExitModalOpen(false)}>
            Stay in Test
          </Button>
          <Button
            variant="destructive"
            onClick={() => navigate(`/mock-tests/${slug}`)}
          >
            Leave Exam
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
