import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  FileCheck2,
  Info,
  Languages,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { publicCbtApi } from '@/services/publicCbtApi';
import { publicContentApi } from '@/services/publicContentApi';
import {
  getLatestAttemptForSlug,
  saveAttemptSession,
} from '@/services/attemptCredentialStore';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { usePageSeo } from '@/hooks/usePageSeo';
import { ApiError } from '@/services/apiClient';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Input';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/AsyncStateBanner';
import { AdContainer } from '@/components/shared/AdContainer';
import type { AttemptMode, QuestionLanguage } from '@/types/cbtApi';

export default function MockTestInstructionsPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();

  const {
    data: test,
    isLoading,
    error,
    reload,
  } = useAsyncResource(
    (signal, bypassCache) =>
      publicCbtApi.getMockTestBySlug(slug, { signal, bypassCache }),
    [slug],
    { enabled: Boolean(slug) }
  );

  const { data: examsPage } = useAsyncResource(
    (signal, bypassCache) =>
      publicContentApi.getExaminations({ size: 100 }, { signal, bypassCache }),
    []
  );
  const exams = examsPage?.content ?? [];

  usePageSeo({
    title: test ? `${test.title} — Instructions | ExamThala` : 'Mock Test Instructions | ExamThala',
    description: test?.description ?? undefined,
  });

  const [mode, setMode] = useState<AttemptMode>('timed');
  const [language, setLanguage] = useState<QuestionLanguage>('bilingual');
  const [acknowledged, setAcknowledged] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  useEffect(() => {
    if (!test) return;
    setMode(test.timedModeSupported ? 'timed' : 'untimed');
    setLanguage(test.language || 'bilingual');
    setAcknowledged(false);
    setStartError(null);
  }, [test?.id, test?.timedModeSupported, test?.language]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <LoadingState message="Loading mock test instructions..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 space-y-4">
        <ErrorState
          error={error}
          title={
            error instanceof ApiError && error.status === 404
              ? 'Mock test not found or unpublished'
              : 'Unable to load mock test instructions'
          }
          onRetry={reload}
        />
        <div className="text-center">
          <Link to="/mock-tests">
            <Button variant="outline">Back to Mock Tests</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!test) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          title="Mock test unavailable"
          description="This mock test is either unpublished or undergoing validation checks."
          action={
            <Link to="/mock-tests">
              <Button>Browse Mock Tests</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const latestSession = getLatestAttemptForSlug(test.slug);
  const exam = exams.find((e) => e.id === test.examinationId);

  const handleStart = async () => {
    if (!acknowledged || starting) return;
    setStarting(true);
    setStartError(null);
    try {
      const started = await publicCbtApi.startAttempt(test.id, { mode, language });
      saveAttemptSession({
        attemptId: started.attempt.id,
        mockTestId: started.attempt.mockTestId,
        slug: test.slug,
        attemptToken: started.attemptToken,
        mode: started.attempt.mode,
        deadlineAt: started.attempt.deadlineAt ?? null,
      });
      // Navigate strictly with attemptId — NEVER place attemptToken in the URL.
      navigate(`/mock-tests/${test.slug}/attempt?attemptId=${encodeURIComponent(started.attempt.id)}`);
    } catch (err) {
      if (err instanceof ApiError) {
        const cid = err.correlationId ? ` (Ref: ${err.correlationId})` : '';
        setStartError(`${err.message}${cid}`);
      } else {
        setStartError('Unable to start the examination attempt. Please try again.');
      }
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'Mock Tests', to: '/mock-tests' },
          { label: test.title },
        ]}
      />

      <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 sm:p-8 space-y-6">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-primary">
            {exam?.shortCode || 'Mock Test'} • Version {test.versionNumber}
          </div>
          <h1 className="mt-1 font-headline text-2xl font-bold text-on-surface sm:text-3xl">
            {test.title}
          </h1>
          {test.tamilTitle && (
            <p className="font-tamil mt-1 text-sm text-primary">{test.tamilTitle}</p>
          )}
          {test.description && (
            <p className="mt-2 text-sm text-on-surface-variant">{test.description}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <div className="rounded-xl bg-surface-container-low p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-outline uppercase">
              <FileCheck2 className="h-3.5 w-3.5 text-primary" />
              <span>Questions</span>
            </div>
            <div className="mt-1 text-xl font-bold text-on-surface tabular-nums">
              {test.questionCount}
            </div>
          </div>
          <div className="rounded-xl bg-surface-container-low p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-outline uppercase">
              <Clock className="h-3.5 w-3.5 text-primary" />
              <span>Duration</span>
            </div>
            <div className="mt-1 text-xl font-bold text-on-surface tabular-nums">
              {test.durationMinutes} mins
            </div>
          </div>
          <div className="rounded-xl bg-surface-container-low p-4">
            <div className="text-xs font-semibold text-outline uppercase">
              Total Marks
            </div>
            <div className="mt-1 text-xl font-bold text-on-surface tabular-nums">
              {test.totalMarks}
            </div>
          </div>
          <div className="rounded-xl bg-surface-container-low p-4">
            <div className="text-xs font-semibold text-outline uppercase">
              Marking Rule
            </div>
            <div className="mt-1 text-sm font-bold text-on-surface tabular-nums">
              +{test.marksPerCorrect} /{' '}
              {test.negativeMarkPerWrong > 0
                ? `-${test.negativeMarkPerWrong}`
                : 'No Negative'}
            </div>
          </div>
        </div>

        <Card className="bg-surface-container-low/50">
          <CardHeader>
            <CardTitle className="text-base">Section Structure</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-outline-variant/60 text-xs sm:text-sm">
              {test.sections.map((sec) => (
                <div
                  key={sec.id}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-on-surface">{sec.title}</span>
                    <span className="ml-2 text-on-surface-variant">({sec.subject})</span>
                  </div>
                  <span className="shrink-0 font-semibold text-primary tabular-nums">
                    {sec.questionCount} Qs
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-2 rounded-xl border border-outline-variant p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-on-surface">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span>Examination Instructions</span>
          </h2>
          <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-on-surface-variant">
            <li>
              In <strong>Timed Mode</strong>, the countdown timer follows the authoritative server deadline and submits automatically when time expires.
            </li>
            <li>
              Use <strong>Save &amp; Next</strong> to persist your answer to the server and advance, or <strong>Mark for Review</strong> to revisit questions before submission.
            </li>
            <li>
              Question palette indicators use both color and text labels: Not Visited, Not Answered, Answered, Marked for Review, and Answered &amp; Marked.
            </li>
            <li>
              Final scoring and answer review (when permitted by this test version) are computed strictly on the server after submission.
            </li>
          </ul>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-outline-variant bg-surface-container-low px-4 py-3 text-xs text-on-surface-variant">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>
            No student account is required. Your anonymous attempt credential is stored only in this browser tab&apos;s session storage so you can refresh and resume safely. Reattempt limits cannot be enforced across different browsers or devices without learner accounts.
          </span>
        </div>

        {latestSession && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary-container/20 p-4 text-xs text-on-surface">
            <div>
              <p className="font-semibold">Previous Session Found in This Tab</p>
              <p className="mt-0.5 text-on-surface-variant">
                You have an existing {latestSession.mode} attempt saved in this browser tab. You can resume it or view its result if already submitted.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to={`/mock-tests/${test.slug}/attempt?attemptId=${encodeURIComponent(latestSession.attemptId)}`}
              >
                <Button size="sm" variant="outline">
                  Resume Attempt
                </Button>
              </Link>
              <Link
                to={`/mock-tests/${test.slug}/results?attemptId=${encodeURIComponent(latestSession.attemptId)}`}
              >
                <Button size="sm" variant="ghost">
                  View Result
                </Button>
              </Link>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="attempt-mode"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-on-surface-variant"
            >
              Attempt Mode
            </label>
            <Select
              id="attempt-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as AttemptMode)}
            >
              {test.timedModeSupported && (
                <option value="timed">
                  Timed Exam Mode ({test.durationMinutes} mins)
                </option>
              )}
              {test.untimedModeSupported && (
                <option value="untimed">Untimed Practice Mode (Elapsed Timer)</option>
              )}
            </Select>
          </div>
          <div>
            <label
              htmlFor="attempt-language"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-variant"
            >
              <Languages className="h-3.5 w-3.5" />
              <span>Question Language</span>
            </label>
            <Select
              id="attempt-language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as QuestionLanguage)}
            >
              <option value="bilingual">Bilingual (English + Tamil)</option>
              <option value="en">English Only</option>
              <option value="ta">Tamil Focus (with English Fallback)</option>
            </Select>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-4">
          <input
            id="ack-instructions"
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => setAcknowledged(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-outline accent-primary cursor-pointer"
          />
          <label
            htmlFor="ack-instructions"
            className="text-xs leading-relaxed text-on-surface cursor-pointer"
          >
            I have read and understood the examination instructions, marking scheme (+{test.marksPerCorrect} / -{test.negativeMarkPerWrong}), and timed server-authoritative auto-submission behavior.
          </label>
        </div>

        {!acknowledged && (
          <p className="flex items-center gap-1.5 text-xs text-warning">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Please acknowledge the instructions checkbox to enable the Start Examination button.</span>
          </p>
        )}

        {startError && (
          <div
            role="alert"
            className="rounded-xl border border-error/40 bg-error-container/40 px-4 py-3 text-xs text-on-surface"
          >
            {startError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <Link to="/mock-tests">
            <Button variant="outline">Back to Directory</Button>
          </Link>
          <Button
            size="lg"
            disabled={!acknowledged || starting}
            onClick={handleStart}
            className="px-8"
          >
            {starting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{starting ? 'Starting Attempt...' : 'Start Examination'}</span>
            {!starting && <ArrowRight className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Separated safely below Start Test CTA */}
      <AdContainer placementId="mock-instructions-banner" />
    </div>
  );
}
