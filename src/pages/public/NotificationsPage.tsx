import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Clock } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import { RecruitmentStatusBadge } from '@/components/shared/StatusBadge';
import { AdContainer } from '@/components/shared/AdContainer';
import { formatExamDate } from '@/utils/format';

const PAGE_SIZE = 6;

export default function NotificationsPage() {
  usePageSeo({ pageId: 'notifications' });
  const { publicAdapter } = useExamThalaStore();

  const notifications = publicAdapter.getPublishedNotifications();
  const categories = publicAdapter.getPublishedCategories();
  const bodies = publicAdapter.getPublishedRecruitingBodies();

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notifications.filter((n) => {
      if (categoryFilter !== 'all' && n.categoryId !== categoryFilter) return false;
      if (statusFilter === 'closing_soon' && !n.closingSoon) return false;
      if (
        statusFilter !== 'all' &&
        statusFilter !== 'closing_soon' &&
        n.recruitmentStatus !== statusFilter
      ) {
        return false;
      }
      if (q) {
        return (
          n.title.toLowerCase().includes(q) ||
          n.summary.toLowerCase().includes(q) ||
          n.cycleYear.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [notifications, query, categoryFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const reset = () => {
    setQuery('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setPage(1);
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
          setPage(1);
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
              setPage(1);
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
              setPage(1);
            },
            options: [
              { label: 'All Alerts', value: 'all' },
              { label: 'Applications Open', value: 'active' },
              { label: 'Closing Soon', value: 'closing_soon' },
              { label: 'Upcoming', value: 'upcoming' },
              { label: 'Closed', value: 'closed' },
            ],
          },
        ]}
      />

      <AdContainer placementId="notifications-inline" />

      {filtered.length === 0 ? (
        <EmptyState
          title="No notifications match your filters"
          description="Clear filters to browse all published recruitment alerts."
          action={<Button onClick={reset}>Show All Notifications</Button>}
        />
      ) : (
        <div className="space-y-4">
          {paged.map((n) => {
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

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <span className="text-xs font-medium text-on-surface-variant tabular-nums">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
