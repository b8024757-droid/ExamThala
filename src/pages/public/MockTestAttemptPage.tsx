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
  Loader2,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import { publicCbtApi } from '@/services/publicCbtApi';
import { getAttemptSession, saveAttemptSession } from '@/services/attemptCredentialStore';
import {
  computeRemainingSecondsFromDeadline,
  formatDurationClock,
  orderQuestionOptions,
  type NormalizedPublicMockTest,
  type NormalizedPublicQuestion,
} from '@/services/cbtMappers';
import { createResponseSyncQueue } from '@/services/responseSyncQueue';
import { ApiError } from '@/services/apiClient';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Select } from '@/components/ui/Input';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/AsyncStateBanner';
import type {
  AttemptMode,
  AttemptResponseDto,
  QuestionLanguage,
  QuestionNavStatus,
  TestAttemptDto,
} from '@/types/cbtApi';

const STATUS_STYLES: Record<
  QuestionNavStatus,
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
  mode: AttemptMode;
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
        const remaining = computeRemainingSecondsFromDeadline(deadlineAt, now) ?? 0;
        setSeconds(remaining);
        if (remaining <= 0 && !firedRef.current) {
          firedRef.current = true;
          onTimeoutRef.current();
        }
      } else {
        const startedMs = Date.parse(startedAt);
        setSeconds(Number.isFinite(startedMs) ? Math.max(0, Math.floor((now - startedMs) / 1000)) : 0);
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
        {formatDurationClock(seconds)}
      </span>
    </div>
  );
});

interface QuestionPalettePanelProps {
  questions: NormalizedPublicQuestion[];
  responses: Record<string, AttemptResponseDto>;
  currentIdx: number;
  counts: Record<QuestionNavStatus, number>;
  onSelectQuestion: (idx: number) => void;
  onOpenSubmit: () => void;
  submitting: boolean;
}

const QuestionPalettePanel = React.memo(function QuestionPalettePanel({
  questions,
  responses,
  currentIdx,
  counts,
  onSelectQuestion,
  onOpenSubmit,
  submitting,
}: QuestionPalettePanelProps) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2 text-[11px]">
        {(Object.keys(STATUS_STYLES) as QuestionNavStatus[]).map((statusKey) => (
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
            const st: QuestionNavStatus = resp?.status || 'not_visited';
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

      <Button className="w-full" onClick={onOpenSubmit} disabled={submitting}>
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        <span>{submitting ? 'Submitting...' : 'Submit Examination'}</span>
      </Button>
    </div>
  );
});

export default function MockTestAttemptPage() {
  const { slug = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const attemptId = searchParams.get('attemptId') || '';
  const session = useMemo(() => getAttemptSession(attemptId), [attemptId]);
  const attemptToken = session?.attemptToken ?? '';

  const [loading, setLoading] = useState(Boolean(attemptId && attemptToken));
  const [loadError, setLoadError] = useState<ApiError | Error | null>(null);
  const [attempt, setAttempt] = useState<TestAttemptDto | null>(null);
  const [test, setTest] = useState<NormalizedPublicMockTest | null>(null);
  const [questions, setQuestions] = useState<NormalizedPublicQuestion[]>([]);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [viewLang, setViewLang] = useState<QuestionLanguage>('bilingual');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [syncState, setSyncState] = useState<{
    pendingCount: number;
    failedQuestionIds: string[];
    lastError: string | null;
  }>({ pendingCount: 0, failedQuestionIds: [], lastError: null });

  const submittedRef = useRef(false);
  const visitedSetRef = useRef<Set<string>>(new Set());
  const responsesRef = useRef<Record<string, AttemptResponseDto>>({});
  const questionEnteredAtRef = useRef<number>(Date.now());

  usePageSeo({
    title: test ? `${test.title} — Live Attempt | ExamThala` : 'Attempt | ExamThala',
    noIndex: true,
  });

  const navigateToResult = useCallback(() => {
    navigate(
      `/mock-tests/${slug}/results?attemptId=${encodeURIComponent(attemptId)}`,
      { replace: true }
    );
  }, [navigate, slug, attemptId]);

  const recoverAlreadySubmittedResult = useCallback(async () => {
    if (!attemptId || !attemptToken) return;
    try {
      await publicCbtApi.getResult(attemptId, attemptToken);
      navigateToResult();
    } catch (err) {
      setSubmitError(
        err instanceof ApiError
          ? `${err.message}${err.correlationId ? ` (Ref: ${err.correlationId})` : ''}`
          : 'This attempt appears finalized, but results could not be retrieved right now.'
      );
      submittedRef.current = false;
      setSubmitting(false);
    }
  }, [attemptId, attemptToken, navigateToResult]);

  // Load or resume attempt strictly from server using X-Attempt-Token.
  const loadAttempt = useCallback(async (signal?: AbortSignal) => {
    if (!attemptId || !attemptToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const resumed = await publicCbtApi.resumeAttempt(attemptId, attemptToken, signal);
      if (signal?.aborted) return;

      if (resumed.attempt.submittedAt) {
        navigateToResult();
        return;
      }

      saveAttemptSession({
        attemptId: resumed.attempt.id,
        mockTestId: resumed.attempt.mockTestId,
        slug: resumed.test.slug || slug,
        attemptToken,
        mode: resumed.attempt.mode,
        deadlineAt: resumed.attempt.deadlineAt ?? null,
      });

      setAttempt(resumed.attempt);
      setTest(resumed.test);
      setQuestions(resumed.questions);
      setViewLang(resumed.attempt.language || 'bilingual');
      responsesRef.current = resumed.attempt.responses ?? {};

      // Mark any already-visited questions so we don't spam POST /visit.
      visitedSetRef.current = new Set(
        Object.entries(resumed.attempt.responses ?? {})
          .filter(([, r]) => r.status !== 'not_visited')
          .map(([qId]) => qId)
      );
      questionEnteredAtRef.current = Date.now();
    } catch (err) {
      if (signal?.aborted) return;
      setLoadError(
        err instanceof Error ? err : new Error('Unable to load CBT attempt.')
      );
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [attemptId, attemptToken, navigateToResult, slug]);

  useEffect(() => {
    const controller = new AbortController();
    void loadAttempt(controller.signal);
    return () => controller.abort();
  }, [loadAttempt]);

  // Per-question sequenced response sync queue (stale-response safe).
  const syncQueue = useMemo(() => {
    if (!attemptId || !attemptToken) return null;
    return createResponseSyncQueue(
      (qId, payload) => publicCbtApi.saveResponse(attemptId, qId, attemptToken, payload),
      (err) => err instanceof ApiError && err.status === 409,
      {
        onStatusChange: (next) => setSyncState(next),
        onAttemptLocked: () => {
          if (!submittedRef.current) {
            submittedRef.current = true;
            void recoverAlreadySubmittedResult();
          }
        },
      }
    );
  }, [attemptId, attemptToken, recoverAlreadySubmittedResult]);

  useEffect(() => {
    return () => {
      syncQueue?.dispose();
    };
  }, [syncQueue]);

  const currentQuestion = questions[currentIdx];
  const currentResponse = currentQuestion ? attempt?.responses[currentQuestion.id] : undefined;

  // Ordered options strictly following server-provided optionOrder.
  const orderedOptions = useMemo(() => {
    if (!currentQuestion) return [];
    return orderQuestionOptions(currentQuestion, attempt, currentQuestion.id);
  }, [currentQuestion, attempt]);

  // Track question visits on the server when moving to an unvisited question.
  useEffect(() => {
    if (!attempt || !currentQuestion || !attemptToken) return;
    questionEnteredAtRef.current = Date.now();
    if (visitedSetRef.current.has(currentQuestion.id)) return;
    visitedSetRef.current.add(currentQuestion.id);

    setAttempt((prev) => {
      if (!prev) return prev;
      const existing = prev.responses[currentQuestion.id];
      if (existing && existing.status !== 'not_visited') return prev;
      const updated: AttemptResponseDto = {
        questionId: currentQuestion.id,
        selectedOptionId: existing?.selectedOptionId ?? null,
        status: 'not_answered',
        timeSpentSeconds: existing?.timeSpentSeconds ?? 0,
        optionOrder: existing?.optionOrder ?? currentQuestion.options.map((o) => o.id),
        updatedAt: new Date().toISOString(),
      };
      const nextResponses = { ...prev.responses, [currentQuestion.id]: updated };
      responsesRef.current = nextResponses;
      return { ...prev, responses: nextResponses };
    });

    void publicCbtApi
      .markQuestionVisited(attempt.id, currentQuestion.id, attemptToken)
      .catch(() => {
        // Non-blocking visit ping; retry not forced unless learner saves a response.
        visitedSetRef.current.delete(currentQuestion.id);
      });
  }, [attempt?.id, currentQuestion?.id, attemptToken]);

  const computeTimeSpentSeconds = useCallback(
    (qId: string): number => {
      const existing = responsesRef.current[qId]?.timeSpentSeconds ?? 0;
      const delta = Math.max(0, Math.floor((Date.now() - questionEnteredAtRef.current) / 1000));
      questionEnteredAtRef.current = Date.now();
      return existing + delta;
    },
    []
  );

  const persistResponse = useCallback(
    (questionId: string, selectedOptionId: string | null, status: QuestionNavStatus) => {
      if (!syncQueue || !attempt) return;
      const timeSpentSeconds = computeTimeSpentSeconds(questionId);
      const existing = responsesRef.current[questionId];
      const updated: AttemptResponseDto = {
        questionId,
        selectedOptionId,
        status,
        timeSpentSeconds,
        optionOrder: existing?.optionOrder ?? [],
        updatedAt: new Date().toISOString(),
      };
      responsesRef.current = { ...responsesRef.current, [questionId]: updated };
      setAttempt((prev) =>
        prev ? { ...prev, responses: { ...prev.responses, [questionId]: updated } } : prev
      );
      syncQueue.enqueue(questionId, { selectedOptionId, status, timeSpentSeconds });
    },
    [attempt, computeTimeSpentSeconds, syncQueue]
  );

  const handleRetryFailedSaves = useCallback(() => {
    if (!syncQueue || syncState.failedQuestionIds.length === 0) return;
    for (const qId of syncState.failedQuestionIds) {
      const r = responsesRef.current[qId];
      if (!r) continue;
      syncQueue.enqueue(qId, {
        selectedOptionId: r.selectedOptionId ?? null,
        status: r.status,
        timeSpentSeconds: r.timeSpentSeconds,
      });
    }
  }, [syncQueue, syncState.failedQuestionIds]);

  const handleFinalizeSubmission = useCallback(
    async (reason: 'user_submitted' | 'timeout') => {
      if (!attemptId || !attemptToken || submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      setSubmitError(null);

      try {
        if (syncQueue) {
          await syncQueue.flushAll();
        }
        await publicCbtApi.submitAttempt(attemptId, attemptToken, { reason });
        navigateToResult();
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          // Server already finalized this attempt (e.g., timeout or double click in another tab).
          await recoverAlreadySubmittedResult();
          return;
        }
        submittedRef.current = false;
        setSubmitting(false);
        setSubmitError(
          err instanceof ApiError
            ? `${err.message}${err.correlationId ? ` (Ref: ${err.correlationId})` : ''}`
            : 'Unable to submit your attempt. Your responses remain in this tab — please try again.'
        );
      }
    },
    [attemptId, attemptToken, navigateToResult, recoverAlreadySubmittedResult, syncQueue]
  );

  const handleTimeout = useCallback(() => {
    void handleFinalizeSubmission('timeout');
  }, [handleFinalizeSubmission]);

  const counts = useMemo(() => {
    const acc: Record<QuestionNavStatus, number> = {
      not_visited: 0,
      not_answered: 0,
      answered: 0,
      marked_for_review: 0,
      answered_and_marked: 0,
    };
    if (!attempt) return acc;
    for (const q of questions) {
      const st = attempt.responses[q.id]?.status || 'not_visited';
      acc[st] = (acc[st] || 0) + 1;
    }
    return acc;
  }, [attempt, questions]);

  const handleSelectQuestion = useCallback((idx: number) => {
    setCurrentIdx(idx);
    setPaletteOpen(false);
  }, []);

  const handleOpenSubmitModal = useCallback(() => {
    setSubmitError(null);
    setSubmitModalOpen(true);
  }, []);

  if (!attemptId || !attemptToken) {
    return (
      <div className="et-public-theme min-h-screen bg-surface text-on-surface">
        <div className="mx-auto max-w-2xl px-4 py-16">
          <EmptyState
            title="Attempt session credential not found"
            description="Anonymous CBT attempts are scoped to this browser tab's session storage. Please start a fresh attempt from the Mock Test Instructions page."
            action={
              <Link to={`/mock-tests/${slug}`}>
                <Button>Go to Mock Test Instructions</Button>
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="et-public-theme min-h-screen bg-surface text-on-surface">
        <div className="mx-auto max-w-2xl px-4 py-16">
          <LoadingState message="Resuming your CBT attempt from server..." />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="et-public-theme min-h-screen bg-surface text-on-surface">
        <div className="mx-auto max-w-2xl px-4 py-16 space-y-4">
          <ErrorState
            error={loadError}
            title="Unable to load CBT attempt"
            onRetry={() => void loadAttempt()}
          />
          <div className="text-center">
            <Link to={`/mock-tests/${slug}`}>
              <Button variant="outline">Back to Instructions</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!attempt || !test || questions.length === 0) {
    return (
      <div className="et-public-theme min-h-screen bg-surface text-on-surface">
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
      </div>
    );
  }

  const selectOption = (optionId: string) => {
    if (!currentQuestion) return;
    const prevStatus = currentResponse?.status;
    const nextStatus: QuestionNavStatus =
      prevStatus === 'marked_for_review' || prevStatus === 'answered_and_marked'
        ? 'answered_and_marked'
        : 'answered';
    persistResponse(currentQuestion.id, optionId, nextStatus);
  };

  const handleClearResponse = () => {
    if (!currentQuestion) return;
    persistResponse(currentQuestion.id, null, 'not_answered');
  };

  const handleMarkForReviewAndNext = () => {
    if (!currentQuestion) return;
    const hasAnswer = Boolean(currentResponse?.selectedOptionId);
    persistResponse(
      currentQuestion.id,
      currentResponse?.selectedOptionId ?? null,
      hasAnswer ? 'answered_and_marked' : 'marked_for_review'
    );
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((i) => i + 1);
    }
  };

  const handleSaveAndNext = () => {
    if (!currentQuestion) return;
    const hasAnswer = Boolean(currentResponse?.selectedOptionId);
    const prevStatus = currentResponse?.status;
    const nextStatus: QuestionNavStatus = hasAnswer
      ? prevStatus === 'answered_and_marked'
        ? 'answered_and_marked'
        : 'answered'
      : 'not_answered';
    persistResponse(currentQuestion.id, currentResponse?.selectedOptionId ?? null, nextStatus);
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((i) => i + 1);
    }
  };

  const jumpToSection = (sectionId: string) => {
    const idx = questions.findIndex((q) => q.sectionId === sectionId);
    if (idx >= 0) setCurrentIdx(idx);
  };

  const hasSyncErrors = syncState.failedQuestionIds.length > 0;

  return (
    <div className="et-public-theme flex min-h-screen flex-col bg-surface text-on-surface">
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
              deadlineAt={attempt.deadlineAt ?? null}
              submittedAt={attempt.submittedAt ?? null}
              onTimeout={handleTimeout}
            />

            <div className="flex items-center gap-1.5">
              <Languages className="h-4 w-4 text-outline hidden sm:block" />
              <Select
                aria-label="Question display language"
                value={viewLang}
                onChange={(e) => setViewLang(e.target.value as QuestionLanguage)}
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

            <Button size="sm" onClick={handleOpenSubmitModal} disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit'}
            </Button>
          </div>
        </div>

        {/* Section Jump Strip */}
        <div className="border-t border-outline-variant/60 bg-surface-container-low px-4 py-2">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-outline shrink-0">
              Sections:
            </span>
            {test.sections.map((sec) => {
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
                  {sec.title} ({sec.questionCount})
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {hasSyncErrors && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-center gap-3 border-b border-error/40 bg-error-container/80 px-4 py-2.5 text-center text-xs font-medium text-on-error-container"
        >
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Could not sync {syncState.failedQuestionIds.length} response(s) to the server:{' '}
              {syncState.lastError || 'Network error'}. Your selections remain visible here until retried.
            </span>
          </span>
          <Button size="sm" variant="outline" onClick={handleRetryFailedSaves}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry Sync</span>
          </Button>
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
                    {currentQuestion.subject}
                    {currentQuestion.topic ? ` • ${currentQuestion.topic}` : ''}
                  </span>
                </div>
                <span className="text-xs font-semibold text-primary tabular-nums">
                  +{currentQuestion.marks} /{' '}
                  {currentQuestion.negativeMarks > 0
                    ? `-${currentQuestion.negativeMarks}`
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
                    <p className="text-on-surface-variant whitespace-pre-wrap">
                      {currentQuestion.media.content}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-3" role="radiogroup" aria-label="Answer options">
                {orderedOptions.map((opt) => {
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
              submitting={submitting}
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
              submitting={submitting}
            />
          </div>
        </div>
      )}

      {/* Submit Summary Modal (NO ads!) */}
      <Dialog
        open={submitModalOpen}
        onClose={() => !submitting && setSubmitModalOpen(false)}
        title="Confirm Final Submission"
        description="Review your attempt summary before authoritative server grading."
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

          {hasSyncErrors && (
            <div className="flex items-start gap-2 rounded-lg border border-error/50 bg-error-container/70 p-3 text-xs text-on-error-container">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                {syncState.failedQuestionIds.length} response(s) failed to sync. Click &quot;Retry Sync&quot; before submitting to ensure your latest choices are saved on the server.
              </span>
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="rounded-lg border border-error/50 bg-error-container/70 p-3 text-xs text-on-error-container"
            >
              {submitError}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            {hasSyncErrors && (
              <Button variant="outline" onClick={handleRetryFailedSaves} disabled={submitting}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry Sync</span>
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => setSubmitModalOpen(false)}
              disabled={submitting}
            >
              Continue Test
            </Button>
            <Button
              onClick={() => void handleFinalizeSubmission('user_submitted')}
              disabled={submitting}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{submitting ? 'Submitting...' : 'Submit & View Results'}</span>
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
          Returning to the instructions page leaves this attempt saved on the server in this browser tab&apos;s session. In timed mode, the server deadline keeps running.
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
