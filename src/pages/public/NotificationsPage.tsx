import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Clock } from 'lucide-react';
import { publicContentApi } from '@/services/publicContentApi';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/AsyncStateBanner';
import { PaginationBar } from '@/components/shared/PaginationBar';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import { RecruitmentStatusBadge } from '@/components/shared/StatusBadge';
import { AdContainer } from '@/components/shared/AdContainer';
import { formatExamDate } from '@/utils/format';

const PAGE_SIZE = 6;

export default function NotificationsPage() {
  usePageSeo({ pageId: 'notifications' });

  const { data: categoriesData } = useAsyncResource(
    (signal) => publicContentApi.getCategories({ signal }),
    []
  );
  const { data: bodiesData } = useAsyncResource(
    (signal) => publicContentApi.getRecruitingBodies(undefined, { signal }),
    []
  );

  const categories = categoriesData ?? [];
  const bodies = bodiesData ?? [];

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(0);

  const { data: paged, isLoading, error, reload } = useAsyncResource(
    (signal, bypassCache) =>
      publicContentApi.getNotifications(
        {
          q: query.trim() || undefined,
          categoryId: categoryFilter === 'all' ? undefined : categoryFilter,
          recruitmentStatus: statusFilter === 'all' ? undefined : statusFilter,
          page,
          size: PAGE_SIZE,
        },
        { signal, bypassCache }
      ),
    [query, categoryFilter, statusFilter, page]
  );

  const notifications = paged?.content ?? [];

  const reset = () => {
    setQuery('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setPage(0);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Breadcrumb
          items={[{ label: 'Home', to: '/' }, { label: 'Latest Notifications' }]}
        />
        <h1 className="font-headline text-3xl font-bold text-on-surface">
          Latest Recruitment Notifications
        </h1>
        <p className="max-w-2xl text-sm text-on-surface-variant">
          Verified recruitment timelines, application deadlines, and links to official commission portals.
        </p>
      </div>

      <SearchFilterBar
        searchQuery={query}
        onSearchChange={(val) => {
          setQuery(val);
          setPage(0);
        }}
        searchPlaceholder="Search notifications by exam or cycle..."
        onReset={reset}
        filters={[
          {
            id: 'category',
            label: 'Category',
            value: categoryFilter,
            onChange: (val) => {
              setCategoryFilter(val);
              setPage(0);
            },
            options: [
              { label: 'All Categories', value: 'all' },
              ...categories.map((c) => ({ label: c.name, value: c.id })),
            ],
          },
          {
            id: 'status',
            label: 'Recruitment State',
            value: statusFilter,
            onChange: (val) => {
              setStatusFilter(val);
              setPage(0);
            },
            options: [
              { label: 'All Alerts', value: 'all' },
              { label: 'Applications Open', value: 'active' },
              { label: 'Upcoming', value: 'upcoming' },
              { label: 'Closed', value: 'closed' },
              { label: 'Completed', value: 'completed' },
              { label: 'Cancelled', value: 'cancelled' },
            ],
          },
        ]}
      />

      <AdContainer placementId="notifications-inline" />

      {error && (
        <ErrorState error={error} title="Unable to load notifications" onRetry={reload} />
      )}

      {isLoading ? (
        <LoadingState message="Loading published notifications..." />
      ) : !error && notifications.length === 0 ? (
        <EmptyState
          title="No notifications match your filters"
          description="Clear filters to browse all published recruitment alerts."
          action={<Button onClick={reset}>Show All Notifications</Button>}
        />
      ) : (
        <div className="space-y-4">
          {notifications.map((n) => {
            const body = bodies.find((b) => b.id === n.recruitingBodyId);
            return (
              <Card key={n.id} interactive="public" className="group">
                <CardContent className="flex flex-col gap-4 p-6 md:flex-row md:items-center md:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <RecruitmentStatusBadge status={n.recruitmentStatus} />
                      {n.closingSoon && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-warning">
                          <Clock className="h-3.5 w-3.5" />
                          Closing Soon
                        </span>
                      )}
                      <span className="text-xs font-medium text-outline">
                        {body?.acronym || 'Board'} • Cycle {n.cycleYear}
                      </span>
                    </div>
                    <h2 className="font-headline text-lg font-bold text-on-surface">
                      <Link to={`/notifications/${n.slug}`} className="hover:text-primary">
                        {n.title}
                      </Link>
                    </h2>
                    {n.tamilTitle && (
                      <p className="font-tamil text-xs text-primary">{n.tamilTitle}</p>
                    )}
                    <p className="text-sm text-on-surface-variant">{n.summary}</p>
                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-on-surface-variant tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-primary" />
                        Apply End: <strong>{formatExamDate(n.applicationEndDate)}</strong>
                      </span>
                      <span>
                        Exam Date: <strong>{formatExamDate(n.examDate)}</strong>
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0">
                    <Link to={`/notifications/${n.slug}`}>
                      <Button variant="outline">
                        <span>View Notice</span>
                        <ArrowRight className="h-4 w-4 et-arrow-shift" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {paged && (
        <PaginationBar
          page={paged.page}
          size={paged.size}
          totalElements={paged.totalElements}
          totalPages={paged.totalPages}
          onPageChange={setPage}
          disabled={isLoading}
        />
      )}
    </div>
  );
}
