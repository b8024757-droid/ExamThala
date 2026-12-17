import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Calendar, Landmark } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import { RecruitmentStatusBadge } from '@/components/shared/StatusBadge';
import { AdContainer } from '@/components/shared/AdContainer';
import { formatExamDate } from '@/utils/format';

const PAGE_SIZE = 6;

export default function ExamDirectoryPage() {
  usePageSeo({ pageId: 'exams' });
  const [searchParams, setSearchParams] = useSearchParams();
  const { publicAdapter } = useExamThalaStore();

  const categories = publicAdapter.getPublishedCategories();
  const bodies = publicAdapter.getPublishedRecruitingBodies();
  const exams = publicAdapter.getPublishedExaminations();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [categoryFilter, setCategoryFilter] = useState(
    searchParams.get('category') || 'all'
  );
  const [statusFilter, setStatusFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'featured' | 'title' | 'deadline'>('featured');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const paramCat = searchParams.get('category');
    setCategoryFilter(paramCat || 'all');
    setPage(1);
  }, [searchParams]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = exams.filter((exam) => {
      if (categoryFilter !== 'all') {
        const cat = categories.find(
          (c) => c.slug === categoryFilter || c.id === categoryFilter
        );
        if (!cat || exam.categoryId !== cat.id) return false;
      }
      if (statusFilter !== 'all' && exam.recruitmentStatus !== statusFilter) {
        return false;
      }
      if (levelFilter !== 'all' && exam.level !== levelFilter) {
        return false;
      }
      if (q) {
        const body = bodies.find((b) => b.id === exam.recruitingBodyId);
        const matches =
          exam.title.toLowerCase().includes(q) ||
          exam.shortCode.toLowerCase().includes(q) ||
          exam.summary.toLowerCase().includes(q) ||
          (body && body.acronym.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'deadline') {
        return (a.applicationDeadline || '9999').localeCompare(
          b.applicationDeadline || '9999'
        );
      }
      return Number(b.featured) - Number(a.featured);
    });
  }, [exams, categories, bodies, categoryFilter, statusFilter, levelFilter, query, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const resetFilters = () => {
    setQuery('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setLevelFilter('all');
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Exam Directory' }]} />
        <h1 className="font-headline text-3xl font-bold text-on-surface">
          Government Examination Directory
        </h1>
        <p className="max-w-2xl text-sm text-on-surface-variant">
          Verified examination profiles across TNPSC, UPSC, SSC, Banking, Railways, Defence, and Teaching commissions.
        </p>
      </div>

      <SearchFilterBar
        searchQuery={query}
        onSearchChange={(val) => {
          setQuery(val);
          setPage(1);
        }}
        searchPlaceholder="Search by exam name, code (TNPSC, CGL, CSE)..."
        onReset={resetFilters}
        filters={[
          {
            id: 'category',
            label: 'Category',
            value: categoryFilter,
            onChange: (v) => {
              setCategoryFilter(v);
              setPage(1);
            },
            options: [
              { label: 'All Categories', value: 'all' },
              ...categories.map((c) => ({ label: c.name, value: c.slug })),
            ],
          },
          {
            id: 'status',
            label: 'Recruitment Status',
            value: statusFilter,
            onChange: (v) => {
              setStatusFilter(v);
              setPage(1);
            },
            options: [
              { label: 'All Statuses', value: 'all' },
              { label: 'Applications Open', value: 'active' },
              { label: 'Upcoming', value: 'upcoming' },
              { label: 'Closed', value: 'closed' },
            ],
          },
          {
            id: 'level',
            label: 'Qualification Level',
            value: levelFilter,
            onChange: (v) => {
              setLevelFilter(v);
              setPage(1);
            },
            options: [
              { label: 'All Levels', value: 'all' },
              { label: 'Graduate', value: 'graduate' },
              { label: '10th / +2 Level', value: 'higher_secondary' },
              { label: 'All India / Diploma', value: 'all_india' },
            ],
          },
          {
            id: 'sort',
            label: 'Sort By',
            value: sortBy,
            onChange: (v) => setSortBy(v as 'featured' | 'title' | 'deadline'),
            options: [
              { label: 'Sort: Featured', value: 'featured' },
              { label: 'Sort: Title (A–Z)', value: 'title' },
              { label: 'Sort: Deadline', value: 'deadline' },
            ],
          },
        ]}
      />

      <AdContainer placementId="exam-directory-inline" />

      {paged.length === 0 ? (
        <EmptyState
          title="No examinations match your filters"
          description="Try clearing a filter or searching by commission acronym such as TNPSC, UPSC, or SSC."
          action={<Button onClick={resetFilters}>Reset All Filters</Button>}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {paged.map((exam) => {
            const body = bodies.find((b) => b.id === exam.recruitingBodyId);
            return (
              <Card
                key={exam.id}
                interactive="public"
                className="group flex flex-col justify-between"
              >
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <RecruitmentStatusBadge status={exam.recruitmentStatus} />
                    <span className="text-xs font-semibold text-outline">
                      {body?.acronym || 'Board'}
                    </span>
                  </div>
                  <CardTitle className="mt-2">{exam.title}</CardTitle>
                  {exam.tamilTitle && (
                    <p className="font-tamil text-xs text-primary">{exam.tamilTitle}</p>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs leading-relaxed text-on-surface-variant line-clamp-3">
                    {exam.summary}
                  </p>
                  <div className="space-y-1.5 rounded-lg bg-surface-container-low p-3 text-xs text-on-surface-variant">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5">
                        <Landmark className="h-3.5 w-3.5 text-primary" />
                        Eligibility
                      </span>
                      <span className="font-medium text-on-surface truncate max-w-[160px]">
                        {exam.eligibilitySummary}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-primary" />
                        Tentative Exam
                      </span>
                      <span className="font-medium text-on-surface tabular-nums">
                        {formatExamDate(exam.tentativeExamDate)}
                      </span>
                    </div>
                  </div>
                  <Link to={`/exams/${exam.slug}`} className="block">
                    <Button variant="outline" className="w-full justify-between">
                      <span>View Examination Details</span>
                      <ArrowRight className="h-4 w-4 et-arrow-shift" />
                    </Button>
                  </Link>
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
