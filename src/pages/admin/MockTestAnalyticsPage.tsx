import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminCbtApi } from '@/services/adminCbtApi';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Select } from '@/components/ui/Input';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/AsyncStateBanner';
import { formatDurationSeconds } from '@/utils/format';

export default function MockTestAnalyticsPage() {
  const [selectedTestId, setSelectedTestId] = useState('');
  const [selectedVersionId, setSelectedVersionId] = useState('');

  const { data: testsPage } = useAsyncResource(
    (signal, bypassCache) =>
      adminCbtApi.listMockTests({ size: 100 }, { signal, bypassCache }),
    []
  );
  const mockTests = testsPage?.content ?? [];
  const selectedTest = mockTests.find((t) => t.id === selectedTestId);
  const versionOptions = selectedTest?.versions ?? [];

  const {
    data: analytics,
    isLoading,
    error,
    reload,
  } = useAsyncResource(
    (signal, bypassCache) =>
      adminCbtApi.getAnalytics(
        {
          mockTestId: selectedTestId || undefined,
          versionId: selectedVersionId || undefined,
        },
        { signal, bypassCache }
      ),
    [selectedTestId, selectedVersionId]
  );

  const testChartData = useMemo(
    () =>
      (analytics?.testBreakdown ?? []).map((row) => ({
        name: row.title.length > 22 ? `${row.title.slice(0, 20)}…` : row.title,
        completed: row.completedAttempts,
        incomplete: row.incompleteAttempts,
      })),
    [analytics?.testBreakdown]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Mock Test Results &amp; Analytics
          </h2>
          <p className="text-xs text-on-surface-variant">
            Real database-backed aggregates from finalized and in-progress learner attempts.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Select
            aria-label="Filter analytics by mock test"
            value={selectedTestId}
            onChange={(e) => {
              setSelectedTestId(e.target.value);
              setSelectedVersionId('');
            }}
            className="h-9 w-56 text-xs"
          >
            <option value="">All Mock Tests</option>
            {mockTests.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </Select>
          {selectedTestId && versionOptions.length > 0 && (
            <Select
              aria-label="Filter analytics by version"
              value={selectedVersionId}
              onChange={(e) => setSelectedVersionId(e.target.value)}
              className="h-9 w-40 text-xs"
            >
              <option value="">All Versions</option>
              {versionOptions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.versionNumber} ({v.editorialStatus})
                </option>
              ))}
            </Select>
          )}
        </div>
      </div>

      {isLoading ? (
        <LoadingState message="Loading mock test analytics from backend..." />
      ) : error ? (
        <ErrorState error={error} title="Unable to load analytics" onRetry={reload} />
      ) : !analytics ? (
        <EmptyState
          title="No analytics available"
          description="Submit learner attempts against published mock tests to populate metrics."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-5">
                <div className="text-xs font-semibold uppercase text-outline">
                  Total Attempts
                </div>
                <div className="mt-1 text-3xl font-bold text-primary tabular-nums">
                  {analytics.totalAttempts}
                </div>
                <div className="mt-1 text-xs text-on-surface-variant tabular-nums">
                  {analytics.completedAttempts} completed • {analytics.incompleteAttempts}{' '}
                  incomplete
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="text-xs font-semibold uppercase text-outline">
                  Average Score
                </div>
                <div className="mt-1 text-3xl font-bold text-on-surface tabular-nums">
                  {analytics.completedAttempts > 0 ? analytics.averageScore : '—'}
                </div>
                <div className="mt-1 text-xs text-on-surface-variant">
                  Across completed attempts
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="text-xs font-semibold uppercase text-outline">
                  Average Accuracy
                </div>
                <div className="mt-1 text-3xl font-bold text-on-surface tabular-nums">
                  {analytics.completedAttempts > 0
                    ? `${analytics.averageAccuracyPercent}%`
                    : '—'}
                </div>
                <div className="mt-1 text-xs text-on-surface-variant tabular-nums">
                  Avg time:{' '}
                  {analytics.completedAttempts > 0
                    ? formatDurationSeconds(Math.round(analytics.averageTimeTakenSeconds))
                    : '—'}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="text-xs font-semibold uppercase text-outline">
                  Open Issue Reports
                </div>
                <div className="mt-1 text-3xl font-bold text-on-surface tabular-nums">
                  {analytics.openIssueReports}
                </div>
                <div className="mt-1 text-xs text-on-surface-variant">
                  Pending editorial review
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Mock Test Attempt Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              {testChartData.length === 0 ? (
                <EmptyState
                  title="No mock test attempts recorded yet"
                  description="Once learners start and submit published mock tests, attempt counts and accuracy breakdowns will appear here."
                />
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={testChartData}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar
                        dataKey="completed"
                        name="Completed"
                        fill="var(--et-chart-1)"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="incomplete"
                        name="Incomplete"
                        fill="var(--et-chart-2)"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {analytics.versionBreakdown.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Version Performance Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-outline-variant text-xs uppercase text-outline">
                      <th className="py-2 pr-3">Version</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Total</th>
                      <th className="py-2 pr-3">Completed</th>
                      <th className="py-2 pr-3">Avg Score</th>
                      <th className="py-2">Avg Accuracy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/60">
                    {analytics.versionBreakdown.map((v) => (
                      <tr key={v.testVersionId} className="et-table-row">
                        <td className="py-2.5 pr-3 font-semibold">{v.versionLabel}</td>
                        <td className="py-2.5 pr-3 capitalize">{v.status}</td>
                        <td className="py-2.5 pr-3 tabular-nums">{v.totalAttempts}</td>
                        <td className="py-2.5 pr-3 tabular-nums">{v.completedAttempts}</td>
                        <td className="py-2.5 pr-3 tabular-nums">{v.averageScore}</td>
                        <td className="py-2.5 tabular-nums">{v.averageAccuracyPercent}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Section Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                {analytics.sectionBreakdown.length === 0 ? (
                  <p className="text-xs text-on-surface-variant py-4">
                    No section analytics yet.
                  </p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-outline-variant uppercase text-outline">
                        <th className="py-2 pr-3">Section</th>
                        <th className="py-2 pr-3">Attempts</th>
                        <th className="py-2 pr-3">Avg Score</th>
                        <th className="py-2">Accuracy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/60">
                      {analytics.sectionBreakdown.map((s) => (
                        <tr key={s.sectionId}>
                          <td className="py-2 pr-3 font-semibold">{s.title}</td>
                          <td className="py-2 pr-3 tabular-nums">{s.attemptsEvaluated}</td>
                          <td className="py-2 pr-3 tabular-nums">
                            {s.averageScore} / {s.maxMarks}
                          </td>
                          <td className="py-2 tabular-nums">{s.averageAccuracyPercent}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Subject Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                {analytics.subjectBreakdown.length === 0 ? (
                  <p className="text-xs text-on-surface-variant py-4">
                    No subject analytics yet.
                  </p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-outline-variant uppercase text-outline">
                        <th className="py-2 pr-3">Subject</th>
                        <th className="py-2 pr-3">Correct</th>
                        <th className="py-2 pr-3">Wrong</th>
                        <th className="py-2">Accuracy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/60">
                      {analytics.subjectBreakdown.map((sub) => (
                        <tr key={sub.subject}>
                          <td className="py-2 pr-3 font-semibold">{sub.subject}</td>
                          <td className="py-2 pr-3 text-success tabular-nums">
                            {sub.correctCount}
                          </td>
                          <td className="py-2 pr-3 text-error tabular-nums">
                            {sub.wrongCount}
                          </td>
                          <td className="py-2 tabular-nums">{sub.accuracyPercent}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </div>

          {analytics.questionBreakdown.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Question-Level Difficulty &amp; Accuracy</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-outline-variant uppercase text-outline">
                      <th className="py-2 pr-3">Subject / Topic</th>
                      <th className="py-2 pr-3">Difficulty</th>
                      <th className="py-2 pr-3">Attempted</th>
                      <th className="py-2 pr-3">Correct</th>
                      <th className="py-2 pr-3">Wrong</th>
                      <th className="py-2">Accuracy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/60">
                    {analytics.questionBreakdown.slice(0, 30).map((q) => (
                      <tr key={q.questionId}>
                        <td className="py-2 pr-3">
                          <span className="font-semibold">{q.subject}</span>
                          {q.topic ? ` • ${q.topic}` : ''}
                        </td>
                        <td className="py-2 pr-3 capitalize">{q.difficulty}</td>
                        <td className="py-2 pr-3 tabular-nums">{q.attemptedCount}</td>
                        <td className="py-2 pr-3 text-success tabular-nums">{q.correctCount}</td>
                        <td className="py-2 pr-3 text-error tabular-nums">{q.wrongCount}</td>
                        <td className="py-2 tabular-nums">{q.accuracyPercent}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
