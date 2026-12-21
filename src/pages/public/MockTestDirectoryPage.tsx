import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, FileCheck2, Languages } from 'lucide-react';
import { publicCbtApi } from '@/services/publicCbtApi';
import { publicContentApi } from '@/services/publicContentApi';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/AsyncStateBanner';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import { AdContainer } from '@/components/shared/AdContainer';

const TEST_TYPE_LABELS: Record<string, string> = {
  full_length: 'Full-Length Mock',
  subject_wise: 'Subject-Wise',
  topic_wise: 'Topic-Wise',
  previous_year: 'Previous Year Paper',
  daily_practice: 'Daily Practice',
  current_affairs_quiz: 'Current Affairs Quiz',
  weekly_test: 'Weekly Test',
};

const PAGE_SIZE = 6;

export default function MockTestDirectoryPage() {
  usePageSeo({ pageId: 'mock-tests' });

  const [query, setQuery] = useState('');
  const [examFilter, setExamFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [langFilter, setLangFilter] = useState('all');
  const [page, setPage] = useState(0); // 0-indexed backend pagination

  const { data: examsPage } = useAsyncResource(
    (signal, bypassCache) =>
      publicContentApi.getExaminations({ size: 100 }, { signal, bypassCache }),
    []
  );
  const exams = examsPage?.content ?? [];

  const {
    data: mockTestsPage,
    isLoading,
    error,
    reload,
  } = useAsyncResource(
    (signal, bypassCache) =>
      publicCbtApi.listMockTests(
        {
          q: query.trim() || undefined,
          examinationId: examFilter !== 'all' ? examFilter : undefined,
          testType: typeFilter !== 'all' ? typeFilter : undefined,
          difficulty: difficultyFilter !== 'all' ? difficultyFilter : undefined,
          language: langFilter !== 'all' ? langFilter : undefined,
          page,
          size: PAGE_SIZE,
        },
        { signal, bypassCache }
      ),
    [query, examFilter, typeFilter, difficultyFilter, langFilter, page]
  );

  const paged = mockTestsPage?.content ?? [];
  const totalPages = Math.max(1, mockTestsPage?.totalPages ?? 1);
  const totalElements = mockTestsPage?.totalElements ?? 0;

  const reset = () => {
    setQuery('');
    setExamFilter('all');
    setTypeFilter('all');
    setDifficultyFilter('all');
    setLangFilter('all');
    setPage(0);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Breadcrumb
          items={[{ label: 'Home', to: '/' }, { label: 'Mock Test Directory' }]}
        />
        <h1 className="font-headline text-3xl font-bold text-on-surface">
          CBT Mock Test Directory
        </h1>
        <p className="max-w-2xl text-sm text-on-surface-variant">
          Verified timed and untimed examination simulations with negative marking rules, bilingual question views, and server-evaluated section analytics.
        </p>
      </div>

      <SearchFilterBar
        searchQuery={query}
        onSearchChange={(val) => {
          setQuery(val);
          setPage(0);
        }}
        searchPlaceholder="Search mock tests by exam, subject, or topic..."
        onReset={reset}
        filters={[
          {
            id: 'exam',
            label: 'Exam',
            value: examFilter,
            onChange: (v) => {
              setExamFilter(v);
              setPage(0);
            },
            options: [
              { label: 'All Exams', value: 'all' },
              ...exams.map((e) => ({ label: e.shortCode, value: e.id })),
            ],
          },
          {
            id: 'type',
            label: 'Format',
            value: typeFilter,
            onChange: (v) => {
              setTypeFilter(v);
              setPage(0);
            },
            options: [
              { label: 'All Formats', value: 'all' },
              ...Object.entries(TEST_TYPE_LABELS).map(([k, v]) => ({
                label: v,
                value: k,
              })),
            ],
          },
          {
            id: 'difficulty',
            label: 'Difficulty',
            value: difficultyFilter,
            onChange: (v) => {
              setDifficultyFilter(v);
              setPage(0);
            },
            options: [
              { label: 'All Difficulties', value: 'all' },
              { label: 'Easy', value: 'easy' },
              { label: 'Moderate', value: 'moderate' },
              { label: 'Hard', value: 'hard' },
            ],
          },
          {
            id: 'lang',
            label: 'Language',
            value: langFilter,
            onChange: (v) => {
              setLangFilter(v);
              setPage(0);
            },
            options: [
              { label: 'All Languages', value: 'all' },
              { label: 'Bilingual (EN + TA)', value: 'bilingual' },
              { label: 'English Only', value: 'en' },
              { label: 'Tamil Only', value: 'ta' },
            ],
          },
        ]}
      />

      <AdContainer placementId="mock-directory-inline" />

      {error ? (
        <ErrorState
          error={error}
          title="Unable to load published mock tests"
          onRetry={reload}
        />
      ) : isLoading ? (
        <LoadingState message="Loading published mock tests..." />
      ) : paged.length === 0 ? (
        <EmptyState
          title="No published mock tests match your filters"
          description="Only verified and published mock tests appear in the public directory."
          action={<Button onClick={reset}>Reset Filters</Button>}
        />
      ) : (
        <>
          <div className="text-xs text-on-surface-variant tabular-nums">
            Showing {paged.length} of {totalElements} published mock test(s)
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {paged.map((test) => {
              const exam = exams.find((e) => e.id === test.examinationId);

              return (
                <Card
                  key={test.id}
                  interactive="public"
                  className="group flex flex-col justify-between"
                >
                  <CardHeader>
                    <div className="flex items-center justify-between text-xs font-semibold text-primary">
                      <span>{TEST_TYPE_LABELS[test.testType] || test.testType}</span>
                      <span className="uppercase">{test.difficulty}</span>
                    </div>
                    <CardTitle className="mt-1">{test.title}</CardTitle>
                    {test.tamilTitle && (
                      <p className="font-tamil text-xs text-on-surface-variant">
                        {test.tamilTitle}
                      </p>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-xs leading-relaxed text-on-surface-variant line-clamp-2">
                      {test.description || 'Structured CBT mock test ready for timed or untimed practice.'}
                    </p>
                    <div className="grid grid-cols-3 gap-2 rounded-lg bg-surface-container-low p-3 text-xs">
                      <div>
                        <div className="flex items-center gap-1 font-bold text-on-surface tabular-nums">
                          <FileCheck2 className="h-3.5 w-3.5 text-primary" />
                          {test.questionCount}
                        </div>
                        <div className="text-[11px] text-outline">Questions</div>
                      </div>
                      <div>
                        <div className="flex items-center gap-1 font-bold text-on-surface tabular-nums">
                          <Clock className="h-3.5 w-3.5 text-primary" />
                          {test.durationMinutes}m
                        </div>
                        <div className="text-[11px] text-outline">Duration</div>
                      </div>
                      <div>
                        <div className="flex items-center gap-1 font-bold text-on-surface">
                          <Languages className="h-3.5 w-3.5 text-primary" />
                          {test.language === 'bilingual'
                            ? 'EN/TA'
                            : test.language.toUpperCase()}
                        </div>
                        <div className="text-[11px] text-outline">
                          {exam?.shortCode || `v${test.versionNumber}`}
                        </div>
                      </div>
                    </div>
                    <Link to={`/mock-tests/${test.slug}`} className="block">
                      <Button className="w-full justify-between">
                        <span>Instructions &amp; Launch</span>
                        <ArrowRight className="h-4 w-4 et-arrow-shift" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {!error && totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 0 || isLoading}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            Previous
          </Button>
          <span className="text-xs font-medium text-on-surface-variant tabular-nums">
            Page {page + 1} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page + 1 >= totalPages || isLoading}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
