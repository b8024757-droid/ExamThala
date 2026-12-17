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
import { CheckCircle2, Info } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Input';

export default function PreparationStrategiesPage() {
  usePageSeo({ pageId: 'preparation-strategies' });
  const { publicAdapter } = useExamThalaStore();

  const exams = publicAdapter.getPublishedExaminations();
  const strategies = publicAdapter.getPublishedStrategies();
  const cutoffs = publicAdapter.getPublishedCutoffs();

  const [examFilter, setExamFilter] = useState('all');

  const visibleStrategies = useMemo(
    () =>
      examFilter === 'all'
        ? strategies
        : strategies.filter((s) => s.examinationId === examFilter),
    [strategies, examFilter]
  );

  const visibleCutoffs = useMemo(
    () =>
      examFilter === 'all'
        ? cutoffs
        : cutoffs.filter((c) => c.examinationId === examFilter),
    [cutoffs, examFilter]
  );

  const chartData = useMemo(
    () =>
      visibleCutoffs.map((c) => {
        const exam = exams.find((e) => e.id === c.examinationId);
        return {
          name: `${exam?.shortCode || 'Exam'} (${c.categoryLabel})`,
          cutoff: c.cutoffMarks,
          maxMarks: c.maxMarks,
        };
      }),
    [visibleCutoffs, exams]
  );

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Breadcrumb
          items={[
            { label: 'Home', to: '/' },
            { label: 'Preparation Strategies & Cutoffs' },
          ]}
        />
        <h1 className="font-headline text-3xl font-bold text-on-surface">
          Preparation Strategies & Cutoff Reference
        </h1>
        <p className="max-w-2xl text-sm text-on-surface-variant">
          Practical section-wise preparation tactics paired with illustrative category cutoff benchmarks.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
        <span className="text-sm font-semibold text-on-surface">
          Filter by Examination
        </span>
        <div className="w-full sm:w-72">
          <Select
            aria-label="Filter strategies and cutoffs"
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
          >
            <option value="all">All Examinations</option>
            {exams.map((e) => (
              <option key={e.id} value={e.id}>
                {e.shortCode} — {e.title}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {visibleStrategies.length === 0 ? (
        <EmptyState
          title="No preparation strategy guides published for this examination yet"
          description="Select another examination or switch back to All Examinations to view available strategy guides."
          action={
            examFilter !== 'all' ? (
              <Button variant="outline" onClick={() => setExamFilter('all')}>
                View All Examinations
              </Button>
            ) : undefined
          }
        />
      ) : (
      <section className="grid gap-5 md:grid-cols-2">
        {visibleStrategies.map((strat) => {
          const exam = exams.find((e) => e.id === strat.examinationId);
          return (
            <Card key={strat.id}>
              <CardHeader>
                <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                  {exam?.shortCode || 'Strategy'} • {strat.focusArea}
                </div>
                <CardTitle>{strat.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-on-surface-variant">{strat.summary}</p>
                <ul className="space-y-2 pt-1">
                  {strat.tactics.map((tactic) => (
                    <li
                      key={tactic}
                      className="flex items-start gap-2 text-xs text-on-surface"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                      <span>{tactic}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          );
        })}
      </section>
      )}

      <section className="space-y-4">
        <div className="rounded-xl border border-warning/40 bg-warning-container/40 p-4 text-xs text-on-surface">
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <span>
              <strong>Illustrative Reference Only:</strong> Cutoff figures shown below are sample reference ranges for planning preparation targets and do not substitute official recruiting board cutoff PDFs.
            </span>
          </div>
        </div>

        {visibleCutoffs.length === 0 ? (
          <EmptyState
            title="No illustrative cutoff records for this examination yet"
            description="Cutoff benchmarks have not been added for the selected examination. Switch to All Examinations to compare available records."
          />
        ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="min-w-0 overflow-hidden lg:col-span-6">
            <CardHeader>
              <CardTitle className="text-base">
                Illustrative Cutoff Comparison (Marks)
              </CardTitle>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar
                    dataKey="cutoff"
                    name="Illustrative Cutoff"
                    fill="var(--et-chart-1)"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="min-w-0 overflow-hidden lg:col-span-6">
            <CardHeader>
              <CardTitle className="text-base">Cutoff Reference Table</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-outline-variant uppercase text-outline">
                    <th className="py-2 pr-3">Exam</th>
                    <th className="py-2 pr-3">Stage</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Cutoff / Max</th>
                    <th className="py-2">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60">
                  {visibleCutoffs.map((c) => {
                    const exam = exams.find((e) => e.id === c.examinationId);
                    return (
                      <tr key={c.id} className="et-table-row">
                        <td className="py-2.5 pr-3 font-semibold text-on-surface">
                          {exam?.shortCode} ({c.cycleYear})
                        </td>
                        <td className="py-2.5 pr-3">{c.stage}</td>
                        <td className="py-2.5 pr-3">{c.categoryLabel}</td>
                        <td className="py-2.5 pr-3 font-semibold tabular-nums text-primary">
                          {c.cutoffMarks} / {c.maxMarks}
                        </td>
                        <td className="py-2.5 text-on-surface-variant">{c.notes}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
        )}
      </section>
    </div>
  );
}
