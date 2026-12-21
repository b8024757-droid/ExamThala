import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Flag,
  Loader2,
  MinusCircle,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { publicCbtApi } from '@/services/publicCbtApi';
import { getAttemptSession, getLatestAttemptForSlug } from '@/services/attemptCredentialStore';
import type { NormalizedReviewedQuestion } from '@/services/cbtMappers';
import { ApiError } from '@/services/apiClient';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Tabs } from '@/components/ui/Tabs';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Select, Textarea } from '@/components/ui/Input';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/AsyncStateBanner';
import { AdContainer } from '@/components/shared/AdContainer';
import { formatDurationSeconds } from '@/utils/format';
import type { IssueReportCategory } from '@/types/cbtApi';

export default function MockTestResultsPage() {
  const { slug = '' } = useParams();
  const [searchParams] = useSearchParams();

  const queryAttemptId = searchParams.get('attemptId');
  const resolvedSession = useMemo(() => {
    if (queryAttemptId) {
      return getAttemptSession(queryAttemptId);
    }
    return getLatestAttemptForSlug(slug);
  }, [queryAttemptId, slug]);

  const attemptId = queryAttemptId || resolvedSession?.attemptId || '';
  const attemptToken = resolvedSession?.attemptToken || '';

  const {
    data: result,
    isLoading: resultLoading,
    error: resultError,
    reload: reloadResult,
  } = useAsyncResource(
    (signal) => publicCbtApi.getResult(attemptId, attemptToken, signal),
    [attemptId, attemptToken],
    { enabled: Boolean(attemptId && attemptToken) }
  );

  const { data: test } = useAsyncResource(
    (signal, bypassCache) => publicCbtApi.getMockTestBySlug(slug, { signal, bypassCache }),
    [slug],
    { enabled: Boolean(slug) }
  );

  usePageSeo({
    title: result ? `${result.testTitle} — Results & Review | ExamThala` : 'Results | ExamThala',
    noIndex: true,
  });

  const [activeTab, setActiveTab] = useState<'overview' | 'review'>('overview');
  const [reviewFilter, setReviewFilter] = useState<
    'all' | 'correct' | 'incorrect' | 'unattempted'
  >('all');

  const [reportingQuestion, setReportingQuestion] =
    useState<NormalizedReviewedQuestion | null>(null);
  const [issueCategory, setIssueCategory] =
    useState<IssueReportCategory>('Incorrect answer key');
  const [issueDescription, setIssueDescription] = useState('');
  const [submittingIssue, setSubmittingIssue] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);

  const filteredQuestions = useMemo(() => {
    if (!result) return [];
    if (reviewFilter === 'all') return result.reviewedQuestions;
    return result.reviewedQuestions.filter((q) => q.outcome === reviewFilter);
  }, [result, reviewFilter]);

  if (!attemptId || !attemptToken) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          title="No completed attempt result found in this tab"
          description="Anonymous attempt results require the active session credential stored in this browser tab. Start and submit the mock test to inspect your authoritative server-graded report."
          action={
            <Link to={`/mock-tests/${slug}`}>
              <Button>Go to Mock Test Instructions</Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (resultLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <LoadingState message="Loading authoritative server-graded results..." />
      </div>
    );
  }

  if (resultError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 space-y-4">
        <ErrorState
          error={resultError}
          title="Unable to load attempt results"
          onRetry={reloadResult}
        />
        <div className="text-center">
          <Link to={`/mock-tests/${slug}`}>
            <Button variant="outline">Go to Mock Test Instructions</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          title="Result unavailable"
          description="Start and submit the mock test to view your score and analysis."
          action={
            <Link to={`/mock-tests/${slug}`}>
              <Button>Go to Mock Test Instructions</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const allowAnswerReview = result.answerReviewAllowed;
  const allowReattempt = test?.allowReattempt ?? true;
  const title = test?.title || result.testTitle;

  const chartData = [
    { label: 'Correct', count: result.correctCount },
    { label: 'Incorrect', count: result.incorrectCount },
    { label: 'Unattempted', count: result.unattemptedCount },
  ];

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingQuestion || submittingIssue) return;
    const description = issueDescription.trim();
    if (!description) {
      setIssueError('Please describe the issue before submitting.');
      return;
    }
    setSubmittingIssue(true);
    setIssueError(null);
    try {
      await publicCbtApi.submitAttemptIssueReport(result.attemptId, attemptToken, {
        questionId: reportingQuestion.questionId,
        mockTestId: result.mockTestId,
        attemptId: result.attemptId,
        issueCategory,
        description,
      });
      toast.success('Issue report submitted to the Editorial Review Queue.');
      setReportingQuestion(null);
      setIssueDescription('');
    } catch (err) {
      setIssueError(
        err instanceof ApiError
          ? `${err.message}${err.correlationId ? ` (Ref: ${err.correlationId})` : ''}`
          : 'Unable to submit issue report right now.'
      );
    } finally {
      setSubmittingIssue(false);
    }
  };

  const resolvedTab = allowAnswerReview ? activeTab : 'overview';

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Breadcrumb
            items={[
              { label: 'Home', to: '/' },
              { label: 'Mock Tests', to: '/mock-tests' },
              { label: title, to: `/mock-tests/${slug}` },
              { label: 'Results & Review' },
            ]}
          />
          <h1 className="font-headline text-2xl font-bold text-on-surface sm:text-3xl">
            {title} — Performance Summary
          </h1>
        </div>
        {allowReattempt ? (
          <Link to={`/mock-tests/${slug}`}>
            <Button variant="outline">
              <RotateCcw className="h-4 w-4" />
              <span>Reattempt Test</span>
            </Button>
          </Link>
        ) : (
          <Link to="/mock-tests">
            <Button variant="outline">Browse Mock Tests</Button>
          </Link>
        )}
      </div>

      <div className="rounded-xl border border-primary/30 bg-primary-container/20 p-4 text-xs text-on-surface">
        <div className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>
            <strong>Server-Verified Result:</strong> Scores, negative deductions, accuracy, and breakdowns were evaluated authoritatively on the server from the frozen test version snapshot.
            {result.completedAt ? ` Submitted: ${new Date(result.completedAt).toLocaleString()}.` : ''}
          </span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-outline">
              Final Score
            </div>
            <div className="mt-1 text-3xl font-bold text-primary tabular-nums">
              {result.finalScore}{' '}
              <span className="text-base font-medium text-on-surface-variant">
                / {result.maxMarks}
              </span>
            </div>
            <div className="mt-1 text-xs text-on-surface-variant tabular-nums">
              Negative deducted: -{result.negativeMarksDeducted}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-outline">
              Accuracy
            </div>
            <div className="mt-1 text-3xl font-bold text-on-surface tabular-nums">
              {result.accuracyPercent}%
            </div>
            <div className="mt-1 text-xs text-on-surface-variant tabular-nums">
              {result.correctCount} correct of {result.attemptedCount} attempted
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-outline">
              Time Taken
            </div>
            <div className="mt-1 text-3xl font-bold text-on-surface tabular-nums">
              {formatDurationSeconds(result.timeTakenSeconds)}
            </div>
            <div className="mt-1 text-xs text-on-surface-variant capitalize">
              {result.mode} mode
              {result.submissionReason === 'timeout' ? ' • auto-submitted' : ''}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-outline">
              Question Tally
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold tabular-nums">
              <span className="text-success">✓ {result.correctCount}</span>
              <span className="text-error">✕ {result.incorrectCount}</span>
              <span className="text-outline">• {result.unattemptedCount} skipped</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs
        activeId={resolvedTab}
        onChange={(id) => setActiveTab(id as 'overview' | 'review')}
        items={
          allowAnswerReview
            ? [
                { id: 'overview', label: 'Performance Overview' },
                {
                  id: 'review',
                  label: 'Detailed Answer Review',
                  count: result.reviewedQuestions.length,
                },
              ]
            : [{ id: 'overview', label: 'Performance Overview' }]
        }
      />

      {!allowAnswerReview && (
        <div className="rounded-xl border border-warning/40 bg-warning-container/40 p-4 text-xs text-on-warning-container">
          Detailed answer review and answer keys are disabled by the test administrator for this published test version.
        </div>
      )}

      {resolvedTab === 'overview' ? (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="min-w-0 overflow-hidden lg:col-span-5">
              <CardHeader>
                <CardTitle className="text-base">Response Distribution</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Questions"
                      fill="var(--et-chart-1)"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="min-w-0 overflow-hidden lg:col-span-7">
              <CardHeader>
                <CardTitle className="text-base">Section-Wise Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-outline-variant text-xs uppercase text-outline">
                      <th className="py-2 pr-3">Section</th>
                      <th className="py-2 pr-3">Correct</th>
                      <th className="py-2 pr-3">Incorrect</th>
                      <th className="py-2 pr-3">Accuracy</th>
                      <th className="py-2">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/60">
                    {result.sectionBreakdown.map((sec) => (
                      <tr key={sec.sectionId} className="et-table-row">
                        <td className="py-3 pr-3 font-semibold text-on-surface">
                          {sec.title}
                        </td>
                        <td className="py-3 pr-3 text-success tabular-nums">
                          {sec.correctCount}
                        </td>
                        <td className="py-3 pr-3 text-error tabular-nums">
                          {sec.incorrectCount}
                        </td>
                        <td className="py-3 pr-3 tabular-nums">
                          {sec.accuracyPercent}%
                        </td>
                        <td className="py-3 font-semibold tabular-nums">
                          {sec.score} / {sec.maxMarks}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>

          {result.subjectBreakdown.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Subject-Wise Accuracy</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-outline-variant text-xs uppercase text-outline">
                      <th className="py-2 pr-3">Subject</th>
                      <th className="py-2 pr-3">Questions</th>
                      <th className="py-2 pr-3">Correct</th>
                      <th className="py-2 pr-3">Incorrect</th>
                      <th className="py-2 pr-3">Skipped</th>
                      <th className="py-2">Accuracy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/60">
                    {result.subjectBreakdown.map((sub) => (
                      <tr key={sub.subject} className="et-table-row">
                        <td className="py-3 pr-3 font-semibold text-on-surface">
                          {sub.subject}
                        </td>
                        <td className="py-3 pr-3 tabular-nums">{sub.totalQuestions}</td>
                        <td className="py-3 pr-3 text-success tabular-nums">{sub.correctCount}</td>
                        <td className="py-3 pr-3 text-error tabular-nums">{sub.incorrectCount}</td>
                        <td className="py-3 pr-3 text-outline tabular-nums">{sub.unattemptedCount}</td>
                        <td className="py-3 font-semibold tabular-nums">{sub.accuracyPercent}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          {result.weakSubjects.length > 0 && (
            <Card className="border-warning/40 bg-warning-container/25">
              <CardHeader>
                <CardTitle className="text-base">
                  Recommended Focus Areas (Below 70% Accuracy)
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 text-sm">
                <p className="text-on-surface-variant">
                  Strengthen concepts in:{' '}
                  <strong className="text-on-surface">
                    {result.weakSubjects.join(', ')}
                  </strong>
                </p>
                <div className="flex gap-3">
                  <Link to="/study-resources">
                    <Button variant="outline" size="sm">
                      Study Resources
                    </Button>
                  </Link>
                  <Link to="/syllabus">
                    <Button variant="outline" size="sm">
                      Check Syllabus
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}

          <AdContainer placementId="mock-results-inline" />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: `All (${result.reviewedQuestions.length})` },
                { id: 'correct', label: `Correct (${result.correctCount})` },
                { id: 'incorrect', label: `Incorrect (${result.incorrectCount})` },
                {
                  id: 'unattempted',
                  label: `Unattempted (${result.unattemptedCount})`,
                },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setReviewFilter(f.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  reviewFilter === f.id
                    ? 'bg-primary text-on-primary'
                    : 'border border-outline-variant bg-surface-container-lowest text-on-surface-variant'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {filteredQuestions.map((item) => (
              <Card key={item.questionId}>
                <CardContent className="p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold">
                      <span className="rounded bg-surface-container px-2.5 py-1 tabular-nums">
                        Q{item.questionNumber}
                      </span>
                      <span className="text-primary">
                        {item.subject}
                        {item.topic ? ` • ${item.topic}` : ''}
                      </span>
                      {item.outcome === 'correct' ? (
                        <span className="inline-flex items-center gap-1 text-success">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Correct (+{item.marksEarned})
                        </span>
                      ) : item.outcome === 'incorrect' ? (
                        <span className="inline-flex items-center gap-1 text-error">
                          <XCircle className="h-3.5 w-3.5" />
                          Incorrect ({item.marksEarned})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-outline">
                          <MinusCircle className="h-3.5 w-3.5" />
                          Unattempted (0)
                        </span>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setIssueError(null);
                        setIssueDescription('');
                        setReportingQuestion(item);
                      }}
                    >
                      <Flag className="h-3.5 w-3.5 text-warning" />
                      <span>Report Issue</span>
                    </Button>
                  </div>

                  <p className="text-sm font-semibold text-on-surface">
                    {item.textEn}
                  </p>
                  {item.textTa && (
                    <p className="font-tamil text-xs text-on-surface-variant">
                      {item.textTa}
                    </p>
                  )}

                  <div className="grid gap-2 sm:grid-cols-2">
                    {item.options.map((opt) => {
                      const isCorrect = opt.id === item.correctOptionId;
                      const isPicked = opt.id === item.selectedOptionId;
                      return (
                        <div
                          key={opt.id}
                          className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                            isCorrect
                              ? 'border-success bg-success-container text-on-success-container font-semibold'
                              : isPicked && !isCorrect
                                ? 'border-error bg-error-container text-on-error-container font-semibold'
                                : 'border-outline-variant bg-surface-container-low text-on-surface'
                          }`}
                        >
                          <span className="font-bold mr-1.5">{opt.label}.</span>
                          <span>{opt.textEn}</span>
                          {opt.textTa && (
                            <span className="font-tamil block mt-0.5 opacity-90">
                              {opt.textTa}
                            </span>
                          )}
                          {isCorrect && (
                            <span className="ml-2 text-[11px] underline">
                              Correct Answer
                            </span>
                          )}
                          {isPicked && !isCorrect && (
                            <span className="ml-2 text-[11px] underline">
                              Your Choice
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {(item.explanationEn || item.explanationTa) && (
                    <div className="space-y-1 rounded-lg bg-surface-container-low p-3.5 text-xs leading-relaxed text-on-surface-variant">
                      {item.explanationEn && (
                        <div>
                          <strong className="text-on-surface">Explanation: </strong>
                          {item.explanationEn}
                        </div>
                      )}
                      {item.explanationTa && (
                        <div className="font-tamil">{item.explanationTa}</div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Report Question Issue Modal */}
      <Dialog
        open={Boolean(reportingQuestion)}
        onClose={() => !submittingIssue && setReportingQuestion(null)}
        title="Report Question Issue"
        description="Submit a correction request directly to the ExamThala editorial team."
      >
        <form onSubmit={handleSubmitReport} className="space-y-4">
          <div>
            <FieldLabel htmlFor="issue-cat">Issue Category</FieldLabel>
            <Select
              id="issue-cat"
              value={issueCategory}
              onChange={(e) => setIssueCategory(e.target.value as IssueReportCategory)}
            >
              <option value="Incorrect answer key">Incorrect answer key</option>
              <option value="Incorrect question">Incorrect question</option>
              <option value="Missing or incorrect options">
                Missing or incorrect options
              </option>
              <option value="Translation error">Translation error</option>
              <option value="Missing image or diagram">
                Missing image or diagram
              </option>
              <option value="Other issue">Other issue</option>
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="issue-details">Issue Description</FieldLabel>
            <Textarea
              id="issue-details"
              required
              maxLength={2000}
              value={issueDescription}
              onChange={(e) => setIssueDescription(e.target.value)}
              placeholder="Explain what needs correction (e.g., official answer key reference or Tamil typo)..."
            />
          </div>
          {issueError && (
            <div role="alert" className="rounded-lg border border-error/40 bg-error-container/60 p-2.5 text-xs text-on-error-container">
              {issueError}
            </div>
          )}
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReportingQuestion(null)}
              disabled={submittingIssue}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submittingIssue}>
              {submittingIssue && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Submit Issue Report</span>
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
