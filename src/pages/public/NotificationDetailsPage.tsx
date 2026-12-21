import { Link, useParams } from 'react-router-dom';
import { Calendar, ExternalLink, Info } from 'lucide-react';
import { publicContentApi } from '@/services/publicContentApi';
import { ApiError } from '@/services/apiClient';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/AsyncStateBanner';
import { RecruitmentStatusBadge } from '@/components/shared/StatusBadge';
import { formatExamDate } from '@/utils/format';

export default function NotificationDetailsPage() {
  const { slug = '' } = useParams();

  const { data: notification, isLoading, error, reload } = useAsyncResource(
    (signal, bypassCache) =>
      publicContentApi.getNotificationBySlug(slug, { signal, bypassCache }),
    [slug],
    { enabled: Boolean(slug) }
  );

  const { data: bodies } = useAsyncResource(
    (signal) => publicContentApi.getRecruitingBodies(undefined, { signal }),
    []
  );
  const { data: examsPage } = useAsyncResource(
    (signal) => publicContentApi.getExaminations({ size: 50 }, { signal }),
    []
  );

  usePageSeo({
    title: notification
      ? `${notification.title} | ExamThala`
      : 'Notification Details | ExamThala',
    description: notification?.summary,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <LoadingState message="Loading notification details..." />
      </div>
    );
  }

  if (error) {
    if (error instanceof ApiError && error.isNotFound) {
      return (
        <div className="mx-auto max-w-4xl px-4 py-16">
          <EmptyState
            title="Notification not found"
            description="This recruitment notification is unavailable or not yet published."
            action={
              <Link to="/notifications">
                <Button>All Notifications</Button>
              </Link>
            }
          />
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <ErrorState error={error} title="Unable to load notification" onRetry={reload} />
      </div>
    );
  }

  if (!notification) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          title="Notification not found"
          description="This recruitment notification is unavailable or not yet published."
          action={
            <Link to="/notifications">
              <Button>All Notifications</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const exam = (examsPage?.content ?? []).find((e) => e.id === notification.examinationId);
  const body = (bodies ?? []).find((b) => b.id === notification.recruitingBodyId);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'Notifications', to: '/notifications' },
          { label: notification.cycleYear },
        ]}
      />

      <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <RecruitmentStatusBadge status={notification.recruitmentStatus} />
          <span className="text-xs font-medium text-on-surface-variant tabular-nums">
            Published {formatExamDate(notification.publishedDate)} • {body?.acronym || 'Board'}
          </span>
        </div>

        <h1 className="font-headline text-2xl font-bold text-on-surface sm:text-3xl">
          {notification.title}
        </h1>
        {notification.tamilTitle && (
          <p className="font-tamil text-sm font-medium text-primary">
            {notification.tamilTitle}
          </p>
        )}
        <p className="text-sm leading-relaxed text-on-surface-variant">
          {notification.summary}
        </p>

        <div className="grid gap-4 sm:grid-cols-3 pt-2">
          <div className="rounded-xl bg-surface-container-low p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-outline uppercase">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              <span>Application Opens</span>
            </div>
            <div className="mt-1 text-sm font-semibold text-on-surface tabular-nums">
              {formatExamDate(notification.applicationStartDate)}
            </div>
          </div>
          <div className="rounded-xl bg-surface-container-low p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-outline uppercase">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              <span>Application Closes</span>
            </div>
            <div className="mt-1 text-sm font-semibold text-on-surface tabular-nums">
              {formatExamDate(notification.applicationEndDate)}
            </div>
          </div>
          <div className="rounded-xl bg-surface-container-low p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-outline uppercase">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              <span>Examination Date</span>
            </div>
            <div className="mt-1 text-sm font-semibold text-on-surface tabular-nums">
              {formatExamDate(notification.examDate)}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Vacancy &amp; Post Summary</CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-on-surface-variant">
              {notification.vacancySummary}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Application Fee Summary</CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-on-surface-variant">
              {notification.applicationFeeSummary}
            </CardContent>
          </Card>
        </div>

        <div className="rounded-xl border border-outline-variant bg-surface-container-low p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-outline">
            Official Commission Links
          </h2>
          {notification.importantLinks.length === 0 ? (
            <p className="mt-2 text-xs text-on-surface-variant">
              No external links attached to this notice yet.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {notification.importantLinks.map((lnk, idx) => (
                <a
                  key={`${lnk.label}-${idx}`}
                  href={lnk.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="et-card-interactive group flex items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-on-surface">{lnk.label}</span>
                    {lnk.note && (
                      <span className="ml-2 text-on-surface-variant">— {lnk.note}</span>
                    )}
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 text-primary shrink-0 et-arrow-shift" />
                </a>
              ))}
            </div>
          )}
          <p className="mt-3 flex items-start gap-2 text-[11px] text-outline">
            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>
              Always cross-check exact vacancy distribution and fee exemptions in the official recruiting commission PDF before applying.
            </span>
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-outline-variant bg-surface-container-low p-5">
        <div>
          <h2 className="text-base font-bold text-on-surface">
            Continue Preparing for {exam?.shortCode || 'this Exam'}
          </h2>
          <p className="text-xs text-on-surface-variant">
            Review the complete examination overview and published syllabus.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {exam && (
            <Link to={`/exams/${exam.slug}`}>
              <Button variant="outline">Exam Overview</Button>
            </Link>
          )}
          <Link to="/syllabus">
            <Button variant="outline">Browse Syllabus</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
