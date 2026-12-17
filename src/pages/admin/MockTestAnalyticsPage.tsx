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

export default function MockTestAnalyticsPage() {
  const { state } = useExamThalaStore();

  const sessionResults = useMemo(
    () => Object.values(state.results),
    [state.results]
  );

  const testSummaryData = useMemo(
    () =>
      state.mockTests.map((mt) => {
        const activeVer =
          mt.versions.find((v) => v.id === mt.activeVersionId) || mt.versions[0];
        const liveAttempts = sessionResults.filter((r) => r.mockTestId === mt.id);
        return {
          name: mt.title.slice(0, 22),
          baselineAttempts: activeVer?.attemptCount || 0,
          liveSessionAttempts: liveAttempts.length,
        };
      }),
    [state.mockTests, sessionResults]
  );

  const avgSessionAccuracy =
    sessionResults.length > 0
      ? (
          sessionResults.reduce((acc, r) => acc + r.accuracyPercent, 0) /
          sessionResults.length
        ).toFixed(1)
      : '—';

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-info/40 bg-info-container/40 p-4 text-xs text-on-surface flex items-start gap-2.5">
        <Info className="h-4 w-4 shrink-0 text-info mt-0.5" />
        <span>
          <strong>Illustrative &amp; Session Analytics:</strong> Baseline version attempt counts come from sample dataset counters; live attempts submitted in this session appear dynamically below.
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-semibold uppercase text-outline">
              Live Session Attempts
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
              {avgSessionAccuracy}%
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-semibold uppercase text-outline">
              Active Issue Reports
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
            Mock Test Attempt Distribution (Baseline vs Live Session)
          </CardTitle>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={testSummaryData}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar
                dataKey="baselineAttempts"
                name="Sample Baseline Attempts"
                fill="var(--et-chart-1)"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="liveSessionAttempts"
                name="Live Session Attempts"
                fill="var(--et-chart-3)"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
