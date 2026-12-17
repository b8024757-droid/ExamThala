import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  FileCheck2,
  Languages,
  ShieldCheck,
} from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';
import { AdContainer } from '@/components/shared/AdContainer';
import type { LanguageSupport } from '@/types/models';

export default function MockTestInstructionsPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const { publicAdapter } = useExamThalaStore();

  const test = publicAdapter.getPublishedMockTestBySlug(slug);
  const exams = publicAdapter.getPublishedExaminations();

  usePageSeo({
    title: test ? `${test.title} — Instructions | ExamThala` : 'Mock Test Not Found',
    description: test?.description,
  });

  const version = test ? publicAdapter.getPublishedMockTestVersion(test) : undefined;

  const [mode, setMode] = useState<'timed' | 'untimed'>(
    version?.timedModeSupported ? 'timed' : 'untimed'
  );
  const [language, setLanguage] = useState<LanguageSupport>(
    test?.language || 'bilingual'
  );
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    setMode(version?.timedModeSupported ? 'timed' : 'untimed');
    setLanguage(test?.language || 'bilingual');
    setAcknowledged(false);
  }, [slug, version?.id, version?.timedModeSupported, test?.language]);

  if (!test || !version) {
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

  const existingResult = test
    ? publicAdapter.getLatestResultForTest(test.slug)
    : undefined;
  const reattemptBlocked = Boolean(
    version && !version.allowReattempt && existingResult
  );

  const totalQuestions = publicAdapter.getPublicQuestionCount(test);
  const totalMarks = Number((totalQuestions * version.marksPerCorrect).toFixed(2));
  const exam = exams.find((e) => e.id === test.examinationId);

  const handleStart = () => {
    if (!acknowledged || reattemptBlocked) return;
    const started = publicAdapter.startAttempt(test.slug, mode, language);
    if (!started) return;
    navigate(`/mock-tests/${test.slug}/attempt?attemptId=${started.attempt.id}`);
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
            {exam?.shortCode || 'Mock Test'} • Version {version.versionNumber}
          </div>
          <h1 className="mt-1 font-headline text-2xl font-bold text-on-surface sm:text-3xl">
            {test.title}
          </h1>
          {test.tamilTitle && (
            <p className="font-tamil mt-1 text-sm text-primary">{test.tamilTitle}</p>
          )}
          <p className="mt-2 text-sm text-on-surface-variant">{test.description}</p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <div className="rounded-xl bg-surface-container-low p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-outline uppercase">
              <FileCheck2 className="h-3.5 w-3.5 text-primary" />
              <span>Questions</span>
            </div>
            <div className="mt-1 text-xl font-bold text-on-surface tabular-nums">
              {totalQuestions}
            </div>
          </div>
          <div className="rounded-xl bg-surface-container-low p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-outline uppercase">
              <Clock className="h-3.5 w-3.5 text-primary" />
              <span>Duration</span>
            </div>
            <div className="mt-1 text-xl font-bold text-on-surface tabular-nums">
              {version.durationMinutes} mins
            </div>
          </div>
          <div className="rounded-xl bg-surface-container-low p-4">
            <div className="text-xs font-semibold text-outline uppercase">
              Total Marks
            </div>
            <div className="mt-1 text-xl font-bold text-on-surface tabular-nums">
              {totalMarks}
            </div>
          </div>
          <div className="rounded-xl bg-surface-container-low p-4">
            <div className="text-xs font-semibold text-outline uppercase">
              Marking Rule
            </div>
            <div className="mt-1 text-sm font-bold text-on-surface tabular-nums">
              +{version.marksPerCorrect} /{' '}
              {version.negativeMarkPerWrong > 0
                ? `-${version.negativeMarkPerWrong}`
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
              {version.sections.map((sec) => (
                <div
                  key={sec.id}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-on-surface">{sec.title}</span>
                    <span className="ml-2 text-on-surface-variant">({sec.subject})</span>
                  </div>
                  <span className="shrink-0 font-semibold text-primary tabular-nums">
                    {sec.questionIds.length} Qs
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
              In <strong>Timed Mode</strong>, the examination timer runs against a fixed deadline and submits automatically when time expires.
            </li>
            <li>
              Use <strong>Save &amp; Next</strong> to record your response and move ahead, or <strong>Mark for Review</strong> to revisit questions before submission.
            </li>
            <li>
              Question palette indicators use both color and text labels: Not Visited, Not Answered, Answered, Marked for Review, and Answered &amp; Marked.
            </li>
            <li>
              Client-side demonstration scoring runs immediately upon submission using this test's configured marking scheme.
            </li>
          </ul>
        </div>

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
              onChange={(e) => setMode(e.target.value as 'timed' | 'untimed')}
            >
              {version.timedModeSupported && (
                <option value="timed">
                  Timed Exam Mode ({version.durationMinutes} mins)
                </option>
              )}
              {version.untimedModeSupported && (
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
              onChange={(e) => setLanguage(e.target.value as LanguageSupport)}
            >
              <option value="bilingual">Bilingual (English + Tamil)</option>
              <option value="en">English Only</option>
              <option value="ta">Tamil Focus (with English Fallback)</option>
            </Select>
          </div>
        </div>

        {reattemptBlocked && existingResult ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning-container/40 p-4 text-xs text-on-surface">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              <div>
                <p className="font-semibold">Reattempt Disabled for This Version</p>
                <p className="mt-0.5 text-on-surface-variant">
                  This test version allows a single demonstration attempt. Review your submitted performance report instead.
                </p>
              </div>
            </div>
            <Link
              to={`/mock-tests/${test.slug}/results?attemptId=${existingResult.attemptId}`}
            >
              <Button size="sm" variant="outline">
                <span>View Your Results</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        ) : (
          <>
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
                I have read and understood the examination instructions, marking scheme (+{version.marksPerCorrect} / -{version.negativeMarkPerWrong}), and timed auto-submission behavior.
              </label>
            </div>

            {!acknowledged && (
              <p className="flex items-center gap-1.5 text-xs text-warning">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Please acknowledge the instructions checkbox to enable the Start Test button.</span>
              </p>
            )}
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <Link to="/mock-tests">
            <Button variant="outline">Back to Directory</Button>
          </Link>
          <Button
            size="lg"
            disabled={!acknowledged || reattemptBlocked}
            onClick={handleStart}
            className="px-8"
          >
            <span>Start Examination</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Separated safely below Start Test CTA */}
      <AdContainer placementId="mock-instructions-banner" />
    </div>
  );
}
