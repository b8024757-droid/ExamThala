import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, FileCheck2, Languages } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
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
  const { publicAdapter } = useExamThalaStore();

  const mockTests = publicAdapter.getPublishedMockTests();
  const exams = publicAdapter.getPublishedExaminations();

  const [query, setQuery] = useState('');
  const [examFilter, setExamFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [langFilter, setLangFilter] = useState('all');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mockTests.filter((m) => {
      if (examFilter !== 'all' && m.examinationId !== examFilter) return false;
      if (typeFilter !== 'all' && m.testType !== typeFilter) return false;
      if (difficultyFilter !== 'all' && m.difficulty !== difficultyFilter)
        return false;
      if (langFilter !== 'all' && m.language !== langFilter) return false;
      if (q) {
        return (
          m.title.toLowerCase().includes(q) ||
          m.subject.toLowerCase().includes(q) ||
          m.topic.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [mockTests, query, examFilter, typeFilter, difficultyFilter, langFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const reset = () => {
    setQuery('');
    setExamFilter('all');
    setTypeFilter('all');
    setDifficultyFilter('all');
    setLangFilter('all');
    setPage(1);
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
          Verified timed and untimed examination simulations with negative marking rules, bilingual question views, and section-wise analytics.
        </p>
      </div>

      <SearchFilterBar
        searchQuery={query}
        onSearchChange={(val) => {
          setQuery(val);
          setPage(1);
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
              setPage(1);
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
              setPage(1);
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
              setPage(1);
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
              setPage(1);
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

      {filtered.length === 0 ? (
        <EmptyState
          title="No published mock tests match your filters"
          description="Only verified and published mock tests appear in the public directory."
          action={<Button onClick={reset}>Reset Filters</Button>}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {paged.map((test) => {
            const ver =
              test.versions.find((v) => v.id === test.activeVersionId) ||
              test.versions[0];
            const qCount = publicAdapter.getPublicQuestionCount(test);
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
                    {test.description}
                  </p>
                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-surface-container-low p-3 text-xs">
                    <div>
                      <div className="flex items-center gap-1 font-bold text-on-surface tabular-nums">
                        <FileCheck2 className="h-3.5 w-3.5 text-primary" />
                        {qCount}
                      </div>
                      <div className="text-[11px] text-outline">Questions</div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1 font-bold text-on-surface tabular-nums">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                        {ver?.durationMinutes || 0}m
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
                        {exam?.shortCode || 'Exam'}
                      </div>
                    </div>
                  </div>
                  <Link to={`/mock-tests/${test.slug}`} className="block">
                    <Button className="w-full justify-between">
                      <span>Instructions & Launch</span>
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
