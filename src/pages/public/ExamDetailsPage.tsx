import { Link, useParams } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Calendar,
  ExternalLink,
  FileText,
  Landmark,
} from 'lucide-react';
import { publicContentApi } from '@/services/publicContentApi';
import { ApiError } from '@/services/apiClient';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/AsyncStateBanner';
import { RecruitmentStatusBadge } from '@/components/shared/StatusBadge';
import { AdContainer } from '@/components/shared/AdContainer';
import { formatExamDate } from '@/utils/format';

export default function ExamDetailsPage() {
  const { slug = '' } = useParams();

  const { data: exam, isLoading, error, reload } = useAsyncResource(
    (signal, bypassCache) =>
      publicContentApi.getExaminationBySlug(slug, { signal, bypassCache }),
    [slug],
    { enabled: Boolean(slug) }
  );

  const { data: categories } = useAsyncResource(
    (signal) => publicContentApi.getCategories({ signal }),
    []
  );
  const { data: bodies } = useAsyncResource(
    (signal) => publicContentApi.getRecruitingBodies(undefined, { signal }),
    []
  );

  const examId = exam?.id;
  const { data: notificationsPage } = useAsyncResource(
    (signal) =>
      publicContentApi.getNotifications({ examinationId: examId, size: 10 }, { signal }),
    [examId],
    { enabled: Boolean(examId) }
  );
  const { data: syllabiPage } = useAsyncResource(
    (signal) => publicContentApi.getSyllabi({ examinationId: examId, size: 10 }, { signal }),
    [examId],
    { enabled: Boolean(examId) }
  );
  const { data: patterns } = useAsyncResource(
    (signal) => publicContentApi.getExamPatterns({ examinationId: examId }, { signal }),
    [examId],
    { enabled: Boolean(examId) }
  );
  const { data: resourcesPage } = useAsyncResource(
    (signal) =>
      publicContentApi.getStudyResources({ examinationId: examId, size: 10 }, { signal }),
    [examId],
    { enabled: Boolean(examId) }
  );

  usePageSeo({
    title: exam ? `${exam.title} | ExamThala` : 'Examination Details | ExamThala',
    description: exam?.summary,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16">
        <LoadingState message="Loading examination profile..." />
      </div>
    );
  }

  if (error) {
    if (error instanceof ApiError && error.isNotFound) {
      return (
        <div className="mx-auto max-w-4xl px-4 py-16">
          <EmptyState
            title="Examination not found"
            description="This examination may be unpublished, archived, or moved."
            action={
              <Link to="/exams">
                <Button>Back to Exam Directory</Button>
              </Link>
            }
          />
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <ErrorState error={error} title="Unable to load examination" onRetry={reload} />
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          title="Examination not found"
          description="This examination may be unpublished, archived, or moved."
          action={
            <Link to="/exams">
              <Button>Back to Exam Directory</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const category = (categories ?? []).find((c) => c.id === exam.categoryId);
  const body = (bodies ?? []).find((b) => b.id === exam.recruitingBodyId);
  const relatedNotifications = notificationsPage?.content ?? [];
  const relatedSyllabi = syllabiPage?.content ?? [];
  const relatedPatterns = patterns ?? [];
  const relatedResources = resourcesPage?.content ?? [];

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'Exams', to: '/exams' },
          { label: exam.shortCode },
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="min-w-0 space-y-8 lg:col-span-8">
          <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-3">
              <RecruitmentStatusBadge status={exam.recruitmentStatus} />
              {category && (
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                  {category.name}
                </span>
              )}
              {body && (
                <span className="text-xs text-on-surface-variant">• {body.name}</span>
              )}
            </div>

            <h1 className="mt-3 font-headline text-2xl font-bold text-on-surface sm:text-3xl">
              {exam.title}
            </h1>
            {exam.tamilTitle && (
              <p className="font-tamil mt-1 text-base font-medium text-primary">
                {exam.tamilTitle}
              </p>
            )}
            <p className="mt-4 text-sm leading-relaxed text-on-surface-variant">
              {exam.summary}
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-surface-container-low p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-outline">
                  Eligibility Summary
                </div>
                <div className="mt-1 text-sm font-medium text-on-surface">
                  {exam.eligibilitySummary}
                </div>
              </div>
              <div className="rounded-xl bg-surface-container-low p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-outline">
                  Age Criteria
                </div>
                <div className="mt-1 text-sm font-medium text-on-surface">
                  {exam.ageLimitSummary}
                </div>
              </div>
              <div className="rounded-xl bg-surface-container-low p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-outline">
                  Application Deadline
                </div>
                <div className="mt-1 text-sm font-medium text-on-surface tabular-nums">
                  {formatExamDate(exam.applicationDeadline)}
                </div>
              </div>
              <div className="rounded-xl bg-surface-container-low p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-outline">
                  Tentative Exam Date
                </div>
                <div className="mt-1 text-sm font-medium text-on-surface tabular-nums">
                  {formatExamDate(exam.tentativeExamDate)}
                </div>
              </div>
            </div>

            {exam.selectionStages.length > 0 && (
              <div className="mt-6">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-outline">
                  Selection Stages
                </h2>
                <ol className="mt-3 grid gap-2 sm:grid-cols-3">
                  {exam.selectionStages.map((stage, i) => (
                    <li
                      key={`${stage}-${i}`}
                      className="flex items-center gap-2.5 rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-xs font-medium text-on-surface"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-on-primary tabular-nums">
                        {i + 1}
                      </span>
                      <span>{stage}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>

          {relatedPatterns.map((pat) => (
            <Card key={pat.id} className="min-w-0 overflow-hidden">
              <CardHeader>
                <CardTitle>{pat.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-outline-variant text-outline uppercase">
                        <th className="py-2 pr-3">Paper</th>
                        <th className="py-2 pr-3">Subjects</th>
                        <th className="py-2 pr-3">Questions</th>
                        <th className="py-2 pr-3">Max Marks</th>
                        <th className="py-2 pr-3">Duration</th>
                        <th className="py-2">Negative</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/60">
                      {pat.papers.map((p) => (
                        <tr key={p.paperName}>
                          <td className="py-2.5 pr-3 font-semibold text-on-surface">
                            {p.paperName}
                          </td>
                          <td className="py-2.5 pr-3 text-on-surface-variant">
                            {p.subjects}
                          </td>
                          <td className="py-2.5 pr-3 tabular-nums">{p.questionCount}</td>
                          <td className="py-2.5 pr-3 tabular-nums">{p.maxMarks}</td>
                          <td className="py-2.5 pr-3 tabular-nums">
                            {p.durationMinutes} min
                          </td>
                          <td className="py-2.5">{p.negativeMarking}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-on-surface-variant">{pat.qualifyingNotes}</p>
              </CardContent>
            </Card>
          ))}

          {relatedSyllabi.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Syllabus Highlights</CardTitle>
                <Link
                  to="/syllabus"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Full Interactive Syllabus →
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {relatedSyllabi.map((syl) => (
                  <div key={syl.id} className="space-y-2">
                    <p className="text-xs text-on-surface-variant">{syl.overview}</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {syl.units.map((u) => (
                        <div
                          key={u.id}
                          className="rounded-lg border border-outline-variant/70 bg-surface-container-low p-3"
                        >
                          <div className="text-xs font-semibold text-primary">
                            {u.unitNumber}: {u.title}
                          </div>
                          <div className="mt-1 text-[11px] text-on-surface-variant">
                            {u.topics.slice(0, 3).join(' • ')}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        <aside className="min-w-0 space-y-6 lg:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Official Commission Portal</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-2.5 text-xs text-on-surface-variant">
                <Landmark className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                <span>{body?.name || 'Official Examination Commission'}</span>
              </div>
              {exam.officialWebsiteUrl && (
                <a
                  href={exam.officialWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-outline-variant bg-surface px-4 py-2.5 text-xs font-semibold text-on-surface hover:bg-surface-container"
                >
                  <span>Visit Official Website</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </CardContent>
          </Card>

          {relatedNotifications.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Bell className="h-4 w-4 text-primary" />
                  <span>Related Notifications</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {relatedNotifications.map((n) => (
                  <Link
                    key={n.id}
                    to={`/notifications/${n.slug}`}
                    className="et-card-interactive group block rounded-lg border border-outline-variant p-3 text-xs"
                  >
                    <div className="font-semibold text-on-surface">{n.title}</div>
                    <div className="mt-1 flex items-center gap-1 text-on-surface-variant tabular-nums">
                      <Calendar className="h-3 w-3" />
                      <span>Exam: {formatExamDate(n.examDate)}</span>
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}

          {relatedResources.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BookOpen className="h-4 w-4 text-primary" />
                  <span>Study Materials</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {relatedResources.map((r) => (
                  <Link
                    key={r.id}
                    to={`/study-resources/${r.slug}`}
                    className="flex items-center gap-2 text-xs font-medium text-primary hover:underline"
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    <span>{r.title}</span>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}

          <AdContainer placementId="exam-details-sidebar" />
        </aside>
      </div>
    </div>
  );
}
