import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Info } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';

export default function MockTestAnalyticsPage() {
  const { state } = useExamThalaStore();

  const sessionResults = useMemo(
    () => Object.values(state.results),
    [state.results]
  );

  const testSummaryData = useMemo(
    () =>
      state.mockTests
        .map((mt) => {
          const liveAttempts = sessionResults.filter((r) => r.mockTestId === mt.id);
          return {
            name: mt.title.length > 24 ? `${mt.title.slice(0, 22)}…` : mt.title,
            sessionAttempts: liveAttempts.length,
          };
        })
        .filter((row) => row.sessionAttempts > 0),
    [state.mockTests, sessionResults]
  );

  const avgSessionAccuracy =
    sessionResults.length > 0
      ? `${(
          sessionResults.reduce((acc, r) => acc + r.accuracyPercent, 0) /
          sessionResults.length
        ).toFixed(1)}%`
      : '—';

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-info/40 bg-info-container/40 p-4 text-xs text-on-surface flex items-start gap-2.5">
        <Info className="h-4 w-4 shrink-0 text-info mt-0.5" />
        <span>
          <strong>Session Analytics:</strong> Metrics below are calculated strictly from mock test attempts submitted during this browser session. Historical analytics require a backend database.
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-semibold uppercase text-outline">
              Session Attempts
            </div>
            <div className="mt-1 text-3xl font-bold text-primary tabular-nums">
              {sessionResults.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-semibold uppercase text-outline">
              Avg Session Accuracy
            </div>
            <div className="mt-1 text-3xl font-bold text-on-surface tabular-nums">
              {avgSessionAccuracy}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-semibold uppercase text-outline">
              Open Issue Reports
            </div>
            <div className="mt-1 text-3xl font-bold text-on-surface tabular-nums">
              {state.issueReports.filter((r) => r.status === 'open').length}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Mock Test Attempt Distribution (Current Session)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {testSummaryData.length === 0 ? (
            <EmptyState
              title="No mock test attempts recorded yet"
              description="Complete and submit a published mock test to view attempt counts and accuracy metrics calculated from real session results."
            />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={testSummaryData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar
                    dataKey="sessionAttempts"
                    name="Session Attempts"
                    fill="var(--et-chart-1)"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
