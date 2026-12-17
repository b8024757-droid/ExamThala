import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Map as MapIcon } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Select } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';

export default function PreparationRoadmapsPage() {
  usePageSeo({ pageId: 'preparation-roadmaps' });
  const { publicAdapter } = useExamThalaStore();

  const roadmaps = publicAdapter.getPublishedRoadmaps();
  const exams = publicAdapter.getPublishedExaminations();
  const [selectedExamId, setSelectedExamId] = useState<string>('all');

  const visibleRoadmaps =
    selectedExamId === 'all'
      ? roadmaps
      : roadmaps.filter((r) => r.examinationId === selectedExamId);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Breadcrumb
          items={[{ label: 'Home', to: '/' }, { label: 'Preparation Roadmaps' }]}
        />
        <h1 className="font-headline text-3xl font-bold text-on-surface">
          Stage-by-Stage Preparation Roadmaps
        </h1>
        <p className="max-w-2xl text-sm text-on-surface-variant">
          Structured weekly timelines taking aspirants from foundation concepts to full-length CBT mock mastery.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-on-surface">
          <MapIcon className="h-4 w-4 text-primary" />
          <span>Filter Roadmap by Examination</span>
        </div>
        <div className="w-full sm:w-72">
          <Select
            aria-label="Filter roadmap by exam"
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
          >
            <option value="all">All Published Roadmaps</option>
            {exams.map((e) => (
              <option key={e.id} value={e.id}>
                {e.shortCode} — {e.title}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {visibleRoadmaps.length === 0 ? (
        <EmptyState
          title="No roadmaps found for this exam"
          description="Select All Published Roadmaps to inspect available preparation schedules."
        />
      ) : (
        <div className="space-y-8">
          {visibleRoadmaps.map((rm) => {
            const exam = exams.find((e) => e.id === rm.examinationId);
            return (
              <Card key={rm.id}>
                <CardHeader className="border-b border-outline-variant/70">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-primary font-semibold">
                    <span>{exam?.shortCode || 'Study Plan'}</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-3.5 w-3.5" />
                      {rm.totalDurationWeeks} Weeks • {rm.targetAudience}
                    </span>
                  </div>
                  <CardTitle className="text-xl">{rm.title}</CardTitle>
                  <p className="text-sm text-on-surface-variant">{rm.summary}</p>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="grid gap-4 md:grid-cols-2">
                    {rm.phases.map((phase) => (
                      <div
                        key={phase.id}
                        className="rounded-xl border border-outline-variant bg-surface-container-low/60 p-5 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="rounded-md bg-primary px-2.5 py-0.5 text-xs font-bold text-on-primary tabular-nums">
                            Phase {phase.phaseNumber}
                          </span>
                          <span className="text-xs font-semibold text-on-surface-variant">
                            {phase.durationLabel}
                          </span>
                        </div>
                        <h3 className="font-headline text-base font-bold text-on-surface">
                          {phase.title}
                        </h3>
                        <ul className="space-y-1.5 text-xs text-on-surface-variant">
                          {phase.objectives.map((obj) => (
                            <li key={obj} className="flex items-start gap-2">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                              <span>{obj}</span>
                            </li>
                          ))}
                        </ul>
                        {phase.recommendedResources.length > 0 && (
                          <div className="border-t border-outline-variant/60 pt-2.5 text-[11px] text-outline">
                            <strong>Resources:</strong>{' '}
                            {phase.recommendedResources.join(', ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link
                      to="/study-resources"
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      Browse Study Resources →
                    </Link>
                    <Link
                      to="/mock-tests"
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      Open Practice Mock Tests →
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
