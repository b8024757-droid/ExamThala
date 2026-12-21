import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar } from 'lucide-react';
import { publicContentApi } from '@/services/publicContentApi';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent } from '@/components/ui/Card';
import { Select } from '@/components/ui/Input';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/AsyncStateBanner';
import { RecruitmentStatusBadge } from '@/components/shared/StatusBadge';
import { formatExamDate } from '@/utils/format';

export default function ExamCalendarPage() {
  usePageSeo({ pageId: 'exam-calendar' });

  const { data: calendarItems, isLoading, error, reload } = useAsyncResource(
    (signal, bypassCache) => publicContentApi.getExamCalendar({ signal, bypassCache }),
    []
  );
  const { data: categoriesData } = useAsyncResource(
    (signal) => publicContentApi.getCategories({ signal }),
    []
  );
  const { data: examsPage } = useAsyncResource(
    (signal) => publicContentApi.getExaminations({ size: 100 }, { signal }),
    []
  );

  const categories = categoriesData ?? [];
  const exams = examsPage?.content ?? [];
  const notifications = calendarItems ?? [];

  const [categoryId, setCategoryId] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const scheduleRows = useMemo(() => {
    const combined = notifications.map((n) => {
      const exam = exams.find((e) => e.id === n.examinationId);
      const cat = categories.find((c) => c.id === n.categoryId);
      return {
        id: n.id,
        title: n.title,
        slug: n.slug,
        categoryId: n.categoryId,
        categoryName: cat?.name || 'Exam',
        examCode: exam?.shortCode || '',
        applicationEndDate: n.applicationEndDate,
        examDate: n.examDate,
        recruitmentStatus: n.recruitmentStatus,
      };
    });

    return combined
      .filter((row) => {
        if (categoryId !== 'all' && row.categoryId !== categoryId) return false;
        if (statusFilter !== 'all' && row.recruitmentStatus !== statusFilter)
          return false;
        return true;
      })
      .sort((a, b) =>
        (a.examDate || '9999-12-31').localeCompare(b.examDate || '9999-12-31')
      );
  }, [notifications, exams, categories, categoryId, statusFilter]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Breadcrumb
          items={[{ label: 'Home', to: '/' }, { label: 'Exam Calendar' }]}
        />
        <h1 className="font-headline text-3xl font-bold text-on-surface">
          Annual Examination Calendar
        </h1>
        <p className="max-w-2xl text-sm text-on-surface-variant">
          Chronological tracker of application deadlines and scheduled examination dates across published commissions.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
        <div className="w-full sm:w-52">
          <Select
            aria-label="Filter by category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-full sm:w-52">
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Recruitment Statuses</option>
            <option value="active">Applications Open</option>
            <option value="upcoming">Upcoming</option>
            <option value="closed">Closed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </Select>
        </div>
      </div>

      {error && (
        <ErrorState error={error} title="Unable to load exam calendar" onRetry={reload} />
      )}

      {isLoading ? (
        <LoadingState message="Loading examination schedule..." />
      ) : !error && scheduleRows.length === 0 ? (
        <EmptyState
          title="No scheduled examinations match your filters"
          description="Select All Categories or All Statuses to view upcoming exam cycles."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-outline-variant bg-surface-container-low text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                    <th className="px-5 py-3.5">Exam Date</th>
                    <th className="px-5 py-3.5">Examination / Notification</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Apply Deadline</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60">
                  {scheduleRows.map((row) => (
                    <tr key={row.id} className="et-table-row">
                      <td className="px-5 py-4 font-semibold text-primary tabular-nums whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-4 w-4" />
                          {formatExamDate(row.examDate)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <Link
                          to={`/notifications/${row.slug}`}
                          className="font-semibold text-on-surface hover:text-primary"
                        >
                          {row.title}
                        </Link>
                        {row.examCode && (
                          <div className="text-xs text-on-surface-variant">
                            {row.examCode}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-4 text-xs font-medium text-on-surface-variant">
                        {row.categoryName}
                      </td>
                      <td className="px-5 py-4 text-xs tabular-nums text-on-surface-variant whitespace-nowrap">
                        {formatExamDate(row.applicationEndDate)}
                      </td>
                      <td className="px-5 py-4">
                        <RecruitmentStatusBadge status={row.recruitmentStatus} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          to={`/notifications/${row.slug}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          <span>Notice</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
