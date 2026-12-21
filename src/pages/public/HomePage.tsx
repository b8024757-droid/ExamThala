import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  FileCheck2,
  FileText,
  GraduationCap,
  Landmark,
  Languages,
  Loader2,
  Map as MapIcon,
  Newspaper,
  Scale,
  Search,
  Shield,
  Train,
  XCircle,
} from 'lucide-react';
import { usePublicBootstrap } from '@/contexts/PublicBootstrapContext';
import { publicContentApi } from '@/services/publicContentApi';
import { publicCbtApi } from '@/services/publicCbtApi';
import type { NormalizedDailyPracticeCheck } from '@/services/cbtMappers';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { RecruitmentStatusBadge } from '@/components/shared/StatusBadge';
import { AdContainer } from '@/components/shared/AdContainer';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/AsyncStateBanner';
import { formatExamDate } from '@/utils/format';

const ICON_MAP: Record<string, typeof Landmark> = {
  Landmark,
  Scale,
  ClipboardCheck,
  Building2,
  Train,
  Shield,
  GraduationCap,
  Award,
};

const TEST_TYPE_LABELS: Record<string, string> = {
  full_length: 'Full-Length',
  subject_wise: 'Subject-Wise',
  topic_wise: 'Topic-Wise',
  previous_year: 'Previous Year',
  daily_practice: 'Daily Practice',
  current_affairs_quiz: 'CA Quiz',
  weekly_test: 'Weekly Test',
};

const DEFAULT_HOME_SETTINGS = {
  tagline: 'Independent Indian government examination preparation portal.',
  tamilTagline: 'தமிழ்நாடு மற்றும் மத்திய அரசுப் போட்டித் தேர்வுகளுக்கான தளம்',
  showDailyPracticeWidget: true,
  showRoadmapSection: true,
};

export default function HomePage() {
  usePageSeo({ pageId: 'home' });
  const navigate = useNavigate();
  const { settings: serverSettings } = usePublicBootstrap();
  const [heroQuery, setHeroQuery] = useState('');

  const { data: homepage, isLoading, error, reload } = useAsyncResource(
    (signal, bypassCache) => publicContentApi.getHomepage({ signal, bypassCache }),
    []
  );

  const {
    data: featuredMockTestsPage,
    isLoading: mockTestsLoading,
    error: mockTestsError,
    reload: reloadMockTests,
  } = useAsyncResource(
    (signal, bypassCache) =>
      publicCbtApi.listMockTests({ featured: true, size: 4 }, { signal, bypassCache }),
    []
  );

  const {
    data: dailyQuestions,
    isLoading: dailyLoading,
    error: dailyError,
    reload: reloadDaily,
  } = useAsyncResource(
    (signal, bypassCache) => publicCbtApi.getDailyPractice(3, { signal, bypassCache }),
    []
  );

  const [dailyIndex, setDailyIndex] = useState(0);
  const [selectedDailyOpt, setSelectedDailyOpt] = useState<string>('');
  const [dailyCheckByQ, setDailyCheckByQ] = useState<Record<string, NormalizedDailyPracticeCheck>>(
    {}
  );
  const [dailyChecking, setDailyChecking] = useState(false);
  const [dailyCheckError, setDailyCheckError] = useState<string | null>(null);

  const settings = serverSettings ?? DEFAULT_HOME_SETTINGS;
  const categories = homepage?.categories ?? [];
  const featuredExams = (homepage?.featuredExaminations ?? []).slice(0, 4);
  const activeNotifications = (homepage?.latestNotifications ?? []).slice(0, 4);
  const resources = homepage?.studyResources ?? [];
  const roadmaps = homepage?.roadmaps ?? [];
  const currentAffairs = homepage?.currentAffairs ?? [];
  const primaryRoadmap = roadmaps[0];
  const featuredMockTests = featuredMockTestsPage?.content ?? [];

  const activeDailyQuestions = dailyQuestions ?? [];
  const currentDaily =
    activeDailyQuestions.length > 0
      ? activeDailyQuestions[dailyIndex % activeDailyQuestions.length]
      : undefined;
  const currentDailyCheck = currentDaily ? dailyCheckByQ[currentDaily.id] : undefined;

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroQuery.trim();
    if (!q) {
      navigate('/exams');
      return;
    }
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  const handleCheckDailyAnswer = async () => {
    if (!currentDaily || !selectedDailyOpt || dailyChecking) return;
    setDailyChecking(true);
    setDailyCheckError(null);
    try {
      const checked = await publicCbtApi.checkDailyPracticeAnswer(
        currentDaily.id,
        selectedDailyOpt
      );
      setDailyCheckByQ((prev) => ({ ...prev, [currentDaily.id]: checked }));
    } catch (err) {
      setDailyCheckError(
        err instanceof Error ? err.message : 'Unable to check your answer right now.'
      );
    } finally {
      setDailyChecking(false);
    }
  };

  const handleNextDaily = () => {
    setDailyCheckError(null);
    setSelectedDailyOpt('');
    if (activeDailyQuestions.length > 0) {
      setDailyIndex((idx) => (idx + 1) % activeDailyQuestions.length);
    }
  };

  return (
    <div className="space-y-16 pb-16">
      {/* Editorial Hero */}
      <section className="border-b border-outline-variant bg-surface-container-low/70 py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                Bilingual Exam Intelligence &amp; Practice
              </p>
              <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface sm:text-5xl sm:leading-[1.12]">
                Structured clarity for every government examination cycle.
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-on-surface-variant sm:text-lg">
                {settings.tagline} Explore verified syllabi, official recruitment alerts, bilingual Tamil-English notes, and CBT mock tests.
              </p>
              <p className="font-tamil text-sm font-medium text-primary">
                {settings.tamilTagline}
              </p>

              <form
                onSubmit={handleHeroSearch}
                className="flex flex-col gap-3 sm:flex-row sm:items-center"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
                  <input
                    type="search"
                    value={heroQuery}
                    onChange={(e) => setHeroQuery(e.target.value)}
                    placeholder="Search TNPSC Group 2, UPSC Prelims, SSC CGL, Polity..."
                    aria-label="Search examinations, syllabus, mock tests, and study resources"
                    className="h-12 w-full rounded-xl border border-outline-variant bg-surface-container-lowest pl-10 pr-4 text-sm text-on-surface placeholder:text-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </div>
                <Button type="submit" size="lg" className="h-12 px-6">
                  Search Portal
                </Button>
              </form>

              {featuredExams.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-on-surface-variant">
                  <span className="text-outline">Popular tracks:</span>
                  {featuredExams.map((exam) => (
                    <Link
                      key={exam.id}
                      to={`/exams/${exam.slug}`}
                      className="text-primary hover:underline"
                    >
                      {exam.shortCode}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-outline-variant bg-deep-forest p-6 text-soft-ivory shadow-lg dark:bg-midnight-green">
                <div className="flex items-center justify-between border-b border-soft-mint/20 pb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-sage-green">
                    Upcoming Schedule Snapshot
                  </span>
                  <Link
                    to="/exam-calendar"
                    className="text-xs font-semibold text-soft-mint hover:underline"
                  >
                    Full Calendar →
                  </Link>
                </div>
                <div className="mt-4 divide-y divide-soft-mint/15">
                  {activeNotifications.length === 0 ? (
                    <p className="py-6 text-center text-xs text-sage-green">
                      {isLoading
                        ? 'Loading upcoming schedules...'
                        : 'Published recruitment schedules will appear here.'}
                    </p>
                  ) : (
                    activeNotifications.slice(0, 3).map((notif) => (
                      <Link
                        key={notif.id}
                        to={`/notifications/${notif.slug}`}
                        className="block py-3 transition-opacity hover:opacity-85"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs text-sage-green">
                          <span className="tabular-nums">
                            {formatExamDate(notif.examDate)}
                          </span>
                          <span className="uppercase tracking-wide">
                            {notif.closingSoon ? 'Closing Soon' : notif.cycleYear}
                          </span>
                        </div>
                        <div className="mt-1 text-sm font-semibold text-soft-ivory line-clamp-1">
                          {notif.title}
                        </div>
                      </Link>
                    ))
                  )}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-soft-mint/20 pt-4">
                  <Link
                    to="/mock-tests"
                    className="rounded-xl bg-soft-ivory px-4 py-2.5 text-center text-xs font-semibold text-deep-forest hover:bg-soft-mint transition-colors"
                  >
                    Browse Mock Tests
                  </Link>
                  <Link
                    to="/syllabus"
                    className="rounded-xl border border-soft-mint/35 px-4 py-2.5 text-center text-xs font-semibold text-soft-ivory hover:bg-forest-green transition-colors"
                  >
                    Browse Syllabus
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ErrorState
            error={error}
            title="Unable to load homepage content from server"
            onRetry={reload}
          />
        </div>
      )}

      {isLoading && !homepage && (
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <LoadingState message="Loading published examinations, alerts, and study guides..." />
        </div>
      )}

      {/* Examination Categories */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-headline text-2xl font-bold text-on-surface sm:text-3xl">
              Examination Categories
            </h2>
            <p className="mt-1 text-sm text-on-surface-variant">
              Browse state and central recruitment pathways organized by commission.
            </p>
          </div>
          <Link
            to="/exams"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <span>Explore Exam Directory</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {!isLoading && !error && categories.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="No published categories yet"
              description="Categories published in the editorial console will appear here automatically."
            />
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.slice(0, 8).map((cat) => {
              const Icon = ICON_MAP[cat.iconName] || BookOpen;
              return (
                <Link
                  key={cat.id}
                  to={`/exams?category=${cat.slug}`}
                  className="et-card-interactive group block rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-container text-on-primary-container">
                      <Icon className="h-5 w-5" />
                    </div>
                    <ArrowRight className="et-arrow-shift h-4 w-4 text-outline group-hover:text-primary" />
                  </div>
                  <h3 className="mt-4 font-headline text-base font-semibold text-on-surface">
                    {cat.name}
                  </h3>
                  {cat.tamilName && (
                    <p className="font-tamil mt-0.5 text-xs text-primary line-clamp-1">
                      {cat.tamilName}
                    </p>
                  )}
                  <p className="mt-2 text-xs leading-relaxed text-on-surface-variant line-clamp-2">
                    {cat.description}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Policy-compliant Home Banner Ad */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <AdContainer placementId="home-banner" />
      </div>

      {/* Latest Notifications & Live Daily Practice Widget */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-primary" />
                <h2 className="font-headline text-2xl font-bold text-on-surface">
                  Latest Recruitment Alerts
                </h2>
              </div>
              <Link
                to="/notifications"
                className="text-sm font-semibold text-primary hover:underline"
              >
                View All →
              </Link>
            </div>

            {!isLoading && !error && activeNotifications.length === 0 ? (
              <EmptyState
                title="No published notifications"
                description="Official recruitment alerts will appear once reviewed and published."
              />
            ) : (
              <div className="space-y-3">
                {activeNotifications.map((notif) => (
                  <Link
                    key={notif.id}
                    to={`/notifications/${notif.slug}`}
                    className="et-card-interactive group block rounded-xl border border-outline-variant/80 bg-surface-container-lowest p-5 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <RecruitmentStatusBadge status={notif.recruitmentStatus} />
                      <span className="text-xs font-medium text-on-surface-variant tabular-nums">
                        Apply by: {formatExamDate(notif.applicationEndDate)}
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-start justify-between gap-3">
                      <span className="font-headline text-base font-semibold text-on-surface group-hover:text-primary transition-colors">
                        {notif.title}
                      </span>
                      <ArrowRight className="et-arrow-shift mt-1 h-4 w-4 shrink-0 text-outline group-hover:text-primary" />
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-on-surface-variant line-clamp-2">
                      {notif.summary}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {settings.showDailyPracticeWidget && (
            <div className="lg:col-span-5">
              <Card className="h-full border-primary/25 bg-surface-container-low/60">
                <CardHeader className="border-b border-outline-variant/70">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                      Daily Practice Challenge
                    </span>
                    {activeDailyQuestions.length > 0 && (
                      <span className="text-xs font-medium text-on-surface-variant tabular-nums">
                        Q{(dailyIndex % activeDailyQuestions.length) + 1} /{' '}
                        {activeDailyQuestions.length}
                      </span>
                    )}
                  </div>
                  <CardTitle className="mt-1 text-base">
                    {currentDaily ? currentDaily.subject : 'Verified Question Bank Practice'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pt-4">
                  {dailyLoading ? (
                    <LoadingState message="Loading daily practice questions..." />
                  ) : dailyError ? (
                    <ErrorState
                      error={dailyError}
                      title="Unable to load daily practice"
                      onRetry={reloadDaily}
                    />
                  ) : !currentDaily ? (
                    <div className="space-y-3 text-xs text-on-surface-variant">
                      <p>
                        No standalone verified daily practice questions are published yet. You can still attempt full published mock tests below.
                      </p>
                      <Link to="/mock-tests">
                        <Button variant="outline" size="sm">
                          Open Mock Tests Directory
                        </Button>
                      </Link>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-1">
                        <p className="text-sm font-medium leading-relaxed text-on-surface">
                          {currentDaily.textEn}
                        </p>
                        {currentDaily.textTa && (
                          <p className="font-tamil text-xs leading-relaxed text-primary">
                            {currentDaily.textTa}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        {currentDaily.options.map((opt) => {
                          const isSelected = currentDailyCheck
                            ? currentDailyCheck.selectedOptionId === opt.id
                            : selectedDailyOpt === opt.id;
                          const isRight = currentDailyCheck?.correctOptionId === opt.id;
                          const isWrongSelected =
                            currentDailyCheck && isSelected && !currentDailyCheck.isCorrect;

                          let styleClass =
                            'border-outline-variant bg-surface-container-lowest hover:border-primary/60';
                          if (currentDailyCheck) {
                            if (isRight) {
                              styleClass = 'border-success bg-success-container/40 text-on-surface';
                            } else if (isWrongSelected) {
                              styleClass = 'border-error bg-error-container/40 text-on-surface';
                            }
                          } else if (isSelected) {
                            styleClass = 'border-primary bg-primary-container/35 text-on-surface';
                          }

                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={Boolean(currentDailyCheck) || dailyChecking}
                              onClick={() => setSelectedDailyOpt(opt.id)}
                              className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left text-xs transition-colors cursor-pointer disabled:cursor-default ${styleClass}`}
                            >
                              <span className="font-bold text-primary shrink-0">{opt.label}.</span>
                              <span className="min-w-0 flex-1 space-y-0.5">
                                <span className="block text-on-surface">{opt.textEn}</span>
                                {opt.textTa && (
                                  <span className="font-tamil block text-[11px] text-on-surface-variant">
                                    {opt.textTa}
                                  </span>
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {dailyCheckError && (
                        <p className="text-xs text-error">{dailyCheckError}</p>
                      )}

                      {currentDailyCheck && (
                        <div
                          className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                            currentDailyCheck.isCorrect
                              ? 'border-success/40 bg-success-container/35'
                              : 'border-error/40 bg-error-container/35'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 font-semibold text-on-surface">
                            {currentDailyCheck.isCorrect ? (
                              <>
                                <CheckCircle2 className="h-4 w-4 text-success" />
                                <span>Correct Answer!</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="h-4 w-4 text-error" />
                                <span>Incorrect — Review the explanation</span>
                              </>
                            )}
                          </div>
                          {currentDailyCheck.explanationEn && (
                            <p className="text-on-surface-variant leading-relaxed">
                              {currentDailyCheck.explanationEn}
                            </p>
                          )}
                          {currentDailyCheck.explanationTa && (
                            <p className="font-tamil text-on-surface-variant leading-relaxed">
                              {currentDailyCheck.explanationTa}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {!currentDailyCheck ? (
                          <Button
                            size="sm"
                            disabled={!selectedDailyOpt || dailyChecking}
                            onClick={handleCheckDailyAnswer}
                          >
                            {dailyChecking && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            <span>Check Answer</span>
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={handleNextDaily}
                            disabled={activeDailyQuestions.length <= 1}
                          >
                            Next Question →
                          </Button>
                        )}
                        <Link
                          to="/mock-tests"
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          All Mock Tests →
                        </Link>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </section>

      {/* Featured CBT Mock Tests — Live Backend Data */}
      <section className="border-y border-outline-variant bg-surface-container-low/55 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-headline text-2xl font-bold text-on-surface">
                Featured CBT Mock Tests
              </h2>
              <p className="mt-1 text-sm text-on-surface-variant">
                Realistic timed and untimed examination simulations with bilingual English &amp; Tamil support.
              </p>
            </div>
            <Link
              to="/mock-tests"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              <span>Open Mock Test Directory</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {mockTestsLoading ? (
            <div className="mt-6">
              <LoadingState message="Loading featured published mock tests..." />
            </div>
          ) : mockTestsError ? (
            <div className="mt-6">
              <ErrorState
                error={mockTestsError}
                title="Unable to load featured mock tests"
                onRetry={reloadMockTests}
              />
            </div>
          ) : featuredMockTests.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                title="No featured mock tests published yet"
                description="Published mock tests marked as featured will appear here automatically."
                action={
                  <Link to="/mock-tests">
                    <Button variant="outline">Browse All Mock Tests</Button>
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {featuredMockTests.map((test) => (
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
                    <CardTitle className="mt-1 text-base line-clamp-2">{test.title}</CardTitle>
                    {test.tamilTitle && (
                      <p className="font-tamil text-xs text-on-surface-variant line-clamp-1">
                        {test.tamilTitle}
                      </p>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-on-surface-variant tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <FileCheck2 className="h-3.5 w-3.5 text-primary" />
                        {test.questionCount} Qs
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                        {test.durationMinutes}m
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Languages className="h-3.5 w-3.5 text-primary" />
                        {test.language === 'bilingual'
                          ? 'EN/TA'
                          : test.language.toUpperCase()}
                      </span>
                    </div>
                    <Link to={`/mock-tests/${test.slug}`} className="block">
                      <Button variant="outline" size="sm" className="w-full justify-between">
                        <span>Start Practice</span>
                        <ArrowRight className="h-3.5 w-3.5 et-arrow-shift" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Roadmaps, Study Resources & Current Affairs */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
        {settings.showRoadmapSection && primaryRoadmap && (
          <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
                  <MapIcon className="h-4 w-4" />
                  <span>Structured Study Plan</span>
                </div>
                <h2 className="mt-1 font-headline text-2xl font-bold text-on-surface">
                  {primaryRoadmap.title}
                </h2>
              </div>
              <Link to="/preparation-roadmaps">
                <Button variant="outline">Explore All Roadmaps</Button>
              </Link>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {primaryRoadmap.phases.slice(0, 4).map((phase) => (
                <Link
                  key={phase.id}
                  to="/preparation-roadmaps"
                  className="et-card-interactive group block rounded-xl border border-outline-variant/80 bg-surface-container-low/60 p-4"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-primary tabular-nums">
                    <span>
                      Stage {phase.phaseNumber} • {phase.durationLabel}
                    </span>
                    <ArrowRight className="et-arrow-shift h-3.5 w-3.5 text-outline group-hover:text-primary" />
                  </div>
                  <h3 className="mt-1 text-sm font-bold text-on-surface">
                    {phase.title}
                  </h3>
                  <p className="mt-2 text-xs text-on-surface-variant line-clamp-2">
                    {phase.objectives[0] || ''}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                <h2 className="font-headline text-xl font-bold text-on-surface">
                  Study Resource Library
                </h2>
              </div>
              <Link
                to="/study-resources"
                className="text-sm font-semibold text-primary hover:underline"
              >
                All Resources →
              </Link>
            </div>
            {!isLoading && !error && resources.length === 0 ? (
              <EmptyState
                title="No published study resources"
                description="Published guides and formula sheets will appear here."
              />
            ) : (
              <div className="space-y-3">
                {resources.slice(0, 3).map((res) => (
                  <Link
                    key={res.id}
                    to={`/study-resources/${res.slug}`}
                    className="et-card-interactive group block rounded-xl border border-outline-variant bg-surface-container-lowest p-4"
                  >
                    <div className="flex items-center justify-between text-xs text-primary font-medium">
                      <span>{res.subject}</span>
                      <span className="uppercase">{res.language}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-on-surface group-hover:text-primary transition-colors">
                        {res.title}
                      </h3>
                      <ArrowRight className="et-arrow-shift h-4 w-4 shrink-0 text-outline group-hover:text-primary" />
                    </div>
                    <p className="mt-1 text-xs text-on-surface-variant line-clamp-1">
                      {res.summary}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Newspaper className="h-5 w-5 text-primary" />
                <h2 className="font-headline text-xl font-bold text-on-surface">
                  Current Affairs Briefings
                </h2>
              </div>
              <Link
                to="/current-affairs"
                className="text-sm font-semibold text-primary hover:underline"
              >
                All Briefings →
              </Link>
            </div>
            {!isLoading && !error && currentAffairs.length === 0 ? (
              <EmptyState
                title="No published briefings"
                description="Current affairs articles will appear here after publication."
              />
            ) : (
              <div className="space-y-3">
                {currentAffairs.slice(0, 3).map((article) => (
                  <Link
                    key={article.id}
                    to={`/current-affairs/${article.slug}`}
                    className="et-card-interactive group block rounded-xl border border-outline-variant bg-surface-container-lowest p-4"
                  >
                    <div className="flex items-center justify-between text-xs text-on-surface-variant">
                      <span className="font-semibold text-primary">{article.topic}</span>
                      <span className="tabular-nums">
                        {formatExamDate(article.publishedDate)} • {article.readTimeMinutes} min read
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-on-surface group-hover:text-primary transition-colors">
                        {article.title}
                      </h3>
                      <ArrowRight className="et-arrow-shift h-4 w-4 shrink-0 text-outline group-hover:text-primary" />
                    </div>
                    <p className="mt-1 text-xs text-on-surface-variant line-clamp-1">
                      {article.summary}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Link
            to="/exam-calendar"
            className="et-card-interactive group flex items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Calendar className="h-6 w-6 text-primary shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-on-surface">Exam Calendar</div>
                <div className="text-xs text-on-surface-variant">
                  Chronological deadlines &amp; exam dates
                </div>
              </div>
            </div>
            <ArrowRight className="et-arrow-shift h-4 w-4 shrink-0 text-outline group-hover:text-primary" />
          </Link>
          <Link
            to="/syllabus"
            className="et-card-interactive group flex items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
          >
            <div className="flex items-center gap-3 min-w-0">
              <BookOpen className="h-6 w-6 text-primary shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-on-surface">Syllabus &amp; Patterns</div>
                <div className="text-xs text-on-surface-variant">
                  Unit-by-unit bilingual topic guides
                </div>
              </div>
            </div>
            <ArrowRight className="et-arrow-shift h-4 w-4 shrink-0 text-outline group-hover:text-primary" />
          </Link>
          <Link
            to="/preparation-strategies"
            className="et-card-interactive group flex items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Compass className="h-6 w-6 text-primary shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-on-surface">Strategies &amp; Cutoffs</div>
                <div className="text-xs text-on-surface-variant">
                  Section tactics &amp; illustrative cutoffs
                </div>
              </div>
            </div>
            <ArrowRight className="et-arrow-shift h-4 w-4 shrink-0 text-outline group-hover:text-primary" />
          </Link>
        </div>
      </section>
    </div>
  );
}
