import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';

export default function SearchResultsPage() {
  usePageSeo({ pageId: 'search' });
  const [searchParams, setSearchParams] = useSearchParams();
  const { publicAdapter } = useExamThalaStore();

  const initialQuery = searchParams.get('q') || '';
  const [inputValue, setInputValue] = useState(initialQuery);
  const [activeGroup, setActiveGroup] = useState<string>('all');

  useEffect(() => {
    setInputValue(initialQuery);
    setActiveGroup('all');
  }, [initialQuery]);

  const results = useMemo(
    () => publicAdapter.searchAll(initialQuery),
    [publicAdapter, initialQuery]
  );

  const totalMatches =
    results.examinations.length +
    results.notifications.length +
    results.mockTests.length +
    results.studyResources.length +
    results.currentAffairs.length +
    results.syllabi.length;

  const activeGroupCount =
    activeGroup === 'all'
      ? totalMatches
      : activeGroup === 'exams'
        ? results.examinations.length
        : activeGroup === 'tests'
          ? results.mockTests.length
          : activeGroup === 'notifs'
            ? results.notifications.length
            : activeGroup === 'resources'
              ? results.studyResources.length
              : activeGroup === 'ca'
                ? results.currentAffairs.length
                : results.syllabi.length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchParams(inputValue.trim() ? { q: inputValue.trim() } : {});
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Search' }]} />
        <h1 className="font-headline text-3xl font-bold text-on-surface">
          Search ExamThala
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
          <Input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Search exams, notifications, mock tests, syllabus, current affairs..."
            className="h-11 pl-10"
          />
        </div>
        <Button type="submit" className="h-11 px-6">
          Search
        </Button>
      </form>

      {initialQuery && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-on-surface-variant">
            Found <strong className="tabular-nums text-on-surface">{totalMatches}</strong>{' '}
            published result(s) for <strong>"{initialQuery}"</strong>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: `All (${totalMatches})` },
              { id: 'exams', label: `Exams (${results.examinations.length})` },
              { id: 'tests', label: `Mock Tests (${results.mockTests.length})` },
              { id: 'notifs', label: `Notifications (${results.notifications.length})` },
              { id: 'resources', label: `Resources (${results.studyResources.length})` },
              { id: 'ca', label: `Current Affairs (${results.currentAffairs.length})` },
              { id: 'syllabi', label: `Syllabi (${results.syllabi.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveGroup(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  activeGroup === tab.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {!initialQuery ? (
        <EmptyState
          title="Enter a search term above"
          description="Try searching for TNPSC, UPSC, Polity, SSC CGL, or Thirukkural."
        />
      ) : totalMatches === 0 ? (
        <EmptyState
          title={`No published results found for "${initialQuery}"`}
          description="Try broader keywords or explore the Exam Directory and Mock Test catalog directly."
          action={
            <Link to="/exams">
              <Button>Browse Exam Directory</Button>
            </Link>
          }
        />
      ) : activeGroupCount === 0 ? (
        <EmptyState
          title="No matches in this category"
          description={`There are no published matches in the selected section for "${initialQuery}".`}
          action={
            <Button variant="outline" onClick={() => setActiveGroup('all')}>
              Show All Results ({totalMatches})
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {(activeGroup === 'all' || activeGroup === 'exams') &&
            results.examinations.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
                  Examinations
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {results.examinations.map((e) => (
                    <Link
                      key={e.id}
                      to={`/exams/${e.slug}`}
                      className="group block rounded-xl"
                    >
                      <Card interactive="public" className="h-full">
                        <CardContent className="flex items-start justify-between gap-3 p-4">
                          <div className="min-w-0">
                            <div className="font-semibold text-on-surface group-hover:text-primary transition-colors">
                              {e.title}
                            </div>
                            <p className="mt-1 text-xs text-on-surface-variant line-clamp-2">
                              {e.summary}
                            </p>
                          </div>
                          <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-primary et-arrow-shift" />
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </section>
            )}

          {(activeGroup === 'all' || activeGroup === 'tests') &&
            results.mockTests.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
                  Mock Tests
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {results.mockTests.map((m) => (
                    <Link
                      key={m.id}
                      to={`/mock-tests/${m.slug}`}
                      className="group block rounded-xl"
                    >
                      <Card interactive="public" className="h-full">
                        <CardContent className="flex items-start justify-between gap-3 p-4">
                          <div className="min-w-0">
                            <div className="font-semibold text-on-surface group-hover:text-primary transition-colors">
                              {m.title}
                            </div>
                            <p className="mt-1 text-xs text-on-surface-variant">
                              {m.subject} • {m.topic}
                            </p>
                          </div>
                          <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-primary et-arrow-shift" />
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </section>
            )}

          {(activeGroup === 'all' || activeGroup === 'notifs') &&
            results.notifications.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
                  Notifications
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {results.notifications.map((n) => (
                    <Link
                      key={n.id}
                      to={`/notifications/${n.slug}`}
                      className="group block rounded-xl"
                    >
                      <Card interactive="public" className="h-full">
                        <CardContent className="flex items-start justify-between gap-3 p-4">
                          <div className="min-w-0">
                            <div className="font-semibold text-on-surface group-hover:text-primary transition-colors">
                              {n.title}
                            </div>
                            <p className="mt-1 text-xs text-on-surface-variant line-clamp-2">
                              {n.summary}
                            </p>
                          </div>
                          <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-primary et-arrow-shift" />
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </section>
            )}

          {(activeGroup === 'all' || activeGroup === 'resources') &&
            results.studyResources.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
                  Study Resources
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {results.studyResources.map((r) => (
                    <Link
                      key={r.id}
                      to={`/study-resources/${r.slug}`}
                      className="group block rounded-xl"
                    >
                      <Card interactive="public" className="h-full">
                        <CardContent className="flex items-start justify-between gap-3 p-4">
                          <div className="min-w-0">
                            <div className="font-semibold text-on-surface group-hover:text-primary transition-colors">
                              {r.title}
                            </div>
                            <p className="mt-1 text-xs text-on-surface-variant">
                              {r.subject} • {r.language.toUpperCase()}
                            </p>
                          </div>
                          <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-primary et-arrow-shift" />
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </section>
            )}

          {(activeGroup === 'all' || activeGroup === 'ca') &&
            results.currentAffairs.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
                  Current Affairs
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {results.currentAffairs.map((a) => (
                    <Link
                      key={a.id}
                      to={`/current-affairs/${a.slug}`}
                      className="group block rounded-xl"
                    >
                      <Card interactive="public" className="h-full">
                        <CardContent className="flex items-start justify-between gap-3 p-4">
                          <div className="min-w-0">
                            <div className="font-semibold text-on-surface group-hover:text-primary transition-colors">
                              {a.title}
                            </div>
                            <p className="mt-1 text-xs text-on-surface-variant line-clamp-2">
                              {a.summary}
                            </p>
                          </div>
                          <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-primary et-arrow-shift" />
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </section>
            )}

          {(activeGroup === 'all' || activeGroup === 'syllabi') && results.syllabi.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
                Syllabi
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {results.syllabi.map((s) => (
                  <Link
                    key={s.id}
                    to="/syllabus"
                    className="group block rounded-xl"
                  >
                    <Card interactive="public" className="h-full">
                      <CardContent className="flex items-start justify-between gap-3 p-4">
                        <div className="min-w-0">
                          <div className="font-semibold text-on-surface group-hover:text-primary transition-colors">
                            {s.title}
                          </div>
                          <p className="mt-1 text-xs text-on-surface-variant line-clamp-2">
                            {s.overview}
                          </p>
                        </div>
                        <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-primary et-arrow-shift" />
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
