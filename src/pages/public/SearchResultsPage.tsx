import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Clock, FileCheck2, Search } from 'lucide-react';
import { publicContentApi } from '@/services/publicContentApi';
import { publicCbtApi } from '@/services/publicCbtApi';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/AsyncStateBanner';

export default function SearchResultsPage() {
  usePageSeo({ pageId: 'search' });
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQuery = (searchParams.get('q') || '').trim();
  const [inputValue, setInputValue] = useState(initialQuery);
  const [activeGroup, setActiveGroup] = useState<string>('all');

  useEffect(() => {
    setInputValue(initialQuery);
    setActiveGroup('all');
  }, [initialQuery]);

  const { data: results, isLoading: contentLoading, error: contentError, reload: reloadContent } =
    useAsyncResource(
      (signal, bypassCache) =>
        publicContentApi.search({ q: initialQuery, type: 'all', limit: 20 }, { signal, bypassCache }),
      [initialQuery],
      { enabled: Boolean(initialQuery) }
    );

  const { data: mockTestsPage, isLoading: testsLoading, error: testsError, reload: reloadTests } =
    useAsyncResource(
      (signal, bypassCache) =>
        publicCbtApi.listMockTests({ q: initialQuery, size: 12 }, { signal, bypassCache }),
      [initialQuery],
      { enabled: Boolean(initialQuery) }
    );

  const isLoading = contentLoading || testsLoading;
  const error = contentError && testsError ? contentError : null;

  const examinations = results?.examinations ?? [];
  const notifications = results?.notifications ?? [];
  const mockTests = mockTestsPage?.content ?? [];
  const studyResources = results?.studyResources ?? [];
  const currentAffairs = results?.currentAffairs ?? [];
  const syllabi = results?.syllabi ?? [];

  const totalMatches =
    examinations.length +
    notifications.length +
    mockTests.length +
    studyResources.length +
    currentAffairs.length +
    syllabi.length;

  const activeGroupCount =
    activeGroup === 'all'
      ? totalMatches
      : activeGroup === 'exams'
        ? examinations.length
        : activeGroup === 'notifs'
          ? notifications.length
          : activeGroup === 'tests'
            ? mockTests.length
            : activeGroup === 'resources'
              ? studyResources.length
              : activeGroup === 'ca'
                ? currentAffairs.length
                : syllabi.length;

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
            placeholder="Search exams, notifications, mock tests, syllabus, study resources, current affairs..."
            className="h-11 pl-10"
          />
        </div>
        <Button type="submit" className="h-11 px-6">
          Search
        </Button>
      </form>

      {error && (
        <ErrorState
          error={error}
          title="Search request failed"
          onRetry={() => {
            reloadContent();
            reloadTests();
          }}
        />
      )}

      {!error && (contentError || testsError) && (
        <ErrorState
          error={(contentError || testsError)!}
          title={
            testsError
              ? 'Mock test search is temporarily unavailable'
              : 'Content search is temporarily unavailable'
          }
          onRetry={testsError ? reloadTests : reloadContent}
        />
      )}

      {initialQuery && !isLoading && !error && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-on-surface-variant">
            Found <strong className="tabular-nums text-on-surface">{totalMatches}</strong>{' '}
            published result(s) for <strong>&ldquo;{initialQuery}&rdquo;</strong>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: `All (${totalMatches})` },
              { id: 'exams', label: `Exams (${examinations.length})` },
              { id: 'notifs', label: `Notifications (${notifications.length})` },
              { id: 'tests', label: `Mock Tests (${mockTests.length})` },
              { id: 'resources', label: `Resources (${studyResources.length})` },
              { id: 'ca', label: `Current Affairs (${currentAffairs.length})` },
              { id: 'syllabi', label: `Syllabi (${syllabi.length})` },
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
          description="Try searching for TNPSC, UPSC, Polity, SSC CGL, mock test, or Thirukkural."
        />
      ) : isLoading ? (
        <LoadingState message={`Searching published content and mock tests for "${initialQuery}"...`} />
      ) : error ? null : totalMatches === 0 ? (
        <EmptyState
          title={`No published results found for "${initialQuery}"`}
          description="Try broader keywords or explore the Exam Directory or Mock Tests directly."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/exams">
                <Button>Browse Exam Directory</Button>
              </Link>
              <Link to="/mock-tests">
                <Button variant="outline">Browse Mock Tests</Button>
              </Link>
            </div>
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
            examinations.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
                  Examinations
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {examinations.map((e) => (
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

          {(activeGroup === 'all' || activeGroup === 'notifs') &&
            notifications.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
                  Notifications
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {notifications.map((n) => (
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

          {(activeGroup === 'all' || activeGroup === 'tests') && mockTests.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
                Mock Tests
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {mockTests.map((t) => (
                  <Link
                    key={t.id}
                    to={`/mock-tests/${t.slug}`}
                    className="group block rounded-xl"
                  >
                    <Card interactive="public" className="h-full">
                      <CardContent className="flex items-start justify-between gap-3 p-4">
                        <div className="min-w-0 space-y-1">
                          <div className="font-semibold text-on-surface group-hover:text-primary transition-colors">
                            {t.title}
                          </div>
                          {t.description && (
                            <p className="text-xs text-on-surface-variant line-clamp-1">
                              {t.description}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-on-surface-variant tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <FileCheck2 className="h-3 w-3 text-primary" />
                              {t.questionCount} Qs
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3 text-primary" />
                              {t.durationMinutes}m
                            </span>
                            <span className="uppercase">{t.difficulty}</span>
                          </div>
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
            studyResources.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
                  Study Resources
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {studyResources.map((r) => (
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
            currentAffairs.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
                  Current Affairs
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {currentAffairs.map((a) => (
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

          {(activeGroup === 'all' || activeGroup === 'syllabi') && syllabi.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
                Syllabi
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {syllabi.map((s) => (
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
