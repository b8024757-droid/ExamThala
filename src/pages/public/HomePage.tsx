import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FileText,
  GraduationCap,
  Landmark,
  Map as MapIcon,
  Newspaper,
  Scale,
  Search,
  Shield,
  Train,
  Building2,
  XCircle,
} from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { RecruitmentStatusBadge } from '@/components/shared/StatusBadge';
import { AdContainer } from '@/components/shared/AdContainer';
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

export default function HomePage() {
  usePageSeo({ pageId: 'home' });
  const navigate = useNavigate();
  const { state, publicAdapter } = useExamThalaStore();
  const [heroQuery, setHeroQuery] = useState('');

  // Interactive Daily Practice Challenge state
  const dailyQuestions = useMemo(
    () => publicAdapter.getDailyPracticeQuestions(),
    [publicAdapter]
  );
  const [dailyIdx, setDailyIdx] = useState(0);
  const [dailySelected, setDailySelected] = useState<string | null>(null);
  const [dailyResult, setDailyResult] = useState<{
    isCorrect: boolean;
    correctOptionId: string;
    explanationEn: string | null;
  } | null>(null);

  const settings = state.websiteSettings;
  const categories = publicAdapter.getPublishedCategories();
  const exams = publicAdapter.getPublishedExaminations();
  const notifications = publicAdapter.getPublishedNotifications();
  const mockTests = publicAdapter.getPublishedMockTests();
  const resources = publicAdapter.getPublishedStudyResources();
  const roadmaps = publicAdapter.getPublishedRoadmaps();
  const currentAffairs = publicAdapter.getPublishedCurrentAffairs();

  const featuredExams = exams.filter((e) => e.featured).slice(0, 4);
  const activeNotifications = notifications.slice(0, 4);
  const featuredTests = mockTests.slice(0, 3);
  const primaryRoadmap = roadmaps[0];
  const currentDailyQ = dailyQuestions[dailyIdx];

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroQuery.trim();
    if (!q) {
      navigate('/exams');
      return;
    }
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  const handleCheckDaily = (optionId: string) => {
    if (!currentDailyQ) return;
    setDailySelected(optionId);
    const res = publicAdapter.checkDailyPracticeAnswer(currentDailyQ.id, optionId);
    setDailyResult(res);
  };

  const handleNextDaily = () => {
    if (dailyQuestions.length === 0) return;
    setDailyIdx((i) => (i + 1) % dailyQuestions.length);
    setDailySelected(null);
    setDailyResult(null);
  };

  return (
    <div className="space-y-16 pb-16">
      {/* Editorial Hero */}
      <section className="border-b border-outline-variant bg-surface-container-low/70 py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                Bilingual Exam Intelligence & Practice
              </p>
              <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface sm:text-5xl sm:leading-[1.12]">
                Structured clarity for every government examination cycle.
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-on-surface-variant sm:text-lg">
                {settings.tagline} Explore verified syllabi, official recruitment alerts, bilingual Tamil-English notes, and distraction-free CBT mock tests.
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
                    aria-label="Search examinations, syllabus, and mock tests"
                    className="h-12 w-full rounded-xl border border-outline-variant bg-surface-container-lowest pl-10 pr-4 text-sm text-on-surface placeholder:text-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </div>
                <Button type="submit" size="lg" className="h-12 px-6">
                  Search Portal
                </Button>
              </form>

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
                  {activeNotifications.slice(0, 3).map((notif) => (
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
                  ))}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-soft-mint/20 pt-4">
                  <Link
                    to="/mock-tests"
                    className="rounded-xl bg-soft-ivory px-4 py-2.5 text-center text-xs font-semibold text-deep-forest hover:bg-soft-mint transition-colors"
                  >
                    Start Mock Test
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

      {/* 8 Examination Categories */}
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
      </section>

      {/* Policy-compliant Home Banner Ad */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <AdContainer placementId="home-banner" />
      </div>

      {/* Latest Notifications & Interactive Daily Practice Widget */}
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
          </div>

          {settings.showDailyPracticeWidget && currentDailyQ && (
            <div className="lg:col-span-5">
              <Card className="h-full border-primary/25 bg-surface-container-low/60">
                <CardHeader className="border-b border-outline-variant/70">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                      Daily Practice Challenge
                    </span>
                    <span className="text-xs text-on-surface-variant tabular-nums">
                      Q{dailyIdx + 1} / {dailyQuestions.length}
                    </span>
                  </div>
                  <CardTitle className="mt-1 text-base">
                    {currentDailyQ.subject} — {currentDailyQ.topic}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pt-4">
                  <p className="text-sm font-medium leading-relaxed text-on-surface">
                    {currentDailyQ.textEn}
                  </p>
                  {currentDailyQ.textTa && (
                    <p className="font-tamil text-xs leading-relaxed text-on-surface-variant">
                      {currentDailyQ.textTa}
                    </p>
                  )}

                  <div className="space-y-2">
                    {currentDailyQ.options.map((opt) => {
                      const isPicked = dailySelected === opt.id;
                      const isCorrect =
                        dailyResult && dailyResult.correctOptionId === opt.id;
                      const isWrong =
                        dailyResult && isPicked && !dailyResult.isCorrect;

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleCheckDaily(opt.id)}
                          className={`flex w-full items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                            isCorrect
                              ? 'border-success bg-success-container text-on-success-container font-semibold'
                              : isWrong
                                ? 'border-error bg-error-container text-on-error-container font-semibold'
                                : isPicked
                                  ? 'border-primary bg-primary-container/50 text-on-surface'
                                  : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container'
                          }`}
                        >
                          <span className="font-bold">{opt.label}.</span>
                          <span className="flex-1">{opt.textEn}</span>
                          {isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                          {isWrong && <XCircle className="h-4 w-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {dailyResult && (
                    <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-3 text-xs text-on-surface-variant">
                      <p className="font-semibold text-on-surface">
                        {dailyResult.isCorrect
                          ? 'Correct answer!'
                          : 'Review explanation:'}
                      </p>
                      {dailyResult.explanationEn && (
                        <p className="mt-1 leading-relaxed">
                          {dailyResult.explanationEn}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2">
                    <Link
                      to="/mock-tests"
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      Open Full CBT Mock Tests →
                    </Link>
                    <Button variant="outline" size="sm" onClick={handleNextDaily}>
                      Next Question
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </section>

      {/* Featured Mock Tests */}
      <section className="border-y border-outline-variant bg-surface-container-low/55 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-headline text-2xl font-bold text-on-surface">
                Featured CBT Mock Tests
              </h2>
              <p className="mt-1 text-sm text-on-surface-variant">
                Realistic timed examination interface with bilingual English & Tamil support.
              </p>
            </div>
            <Link
              to="/mock-tests"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              <span>All Mock Tests</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {featuredTests.map((test) => {
              const ver =
                test.versions.find((v) => v.id === test.activeVersionId) ||
                test.versions[0];
              const qCount = publicAdapter.getPublicQuestionCount(test);
              return (
                <Card
                  key={test.id}
                  interactive="public"
                  className="group flex flex-col justify-between"
                >
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2 text-xs font-medium text-primary">
                      <span>{test.subject}</span>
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
                    <div className="grid grid-cols-3 gap-2 rounded-lg bg-surface-container p-2.5 text-center text-xs">
                      <div>
                        <div className="font-bold text-on-surface tabular-nums">
                          {qCount}
                        </div>
                        <div className="text-[11px] text-outline">Questions</div>
                      </div>
                      <div>
                        <div className="font-bold text-on-surface tabular-nums">
                          {ver?.durationMinutes || 0}m
                        </div>
                        <div className="text-[11px] text-outline">Duration</div>
                      </div>
                      <div>
                        <div className="font-bold text-on-surface">
                          {test.language === 'bilingual' ? 'EN / TA' : test.language.toUpperCase()}
                        </div>
                        <div className="text-[11px] text-outline">Language</div>
                      </div>
                    </div>
                    <Link to={`/mock-tests/${test.slug}`} className="block">
                      <Button className="w-full justify-between">
                        <span>View Instructions & Start</span>
                        <ArrowRight className="h-4 w-4 et-arrow-shift" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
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
                    {phase.objectives[0]}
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
                  Chronological deadlines & exam dates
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
                <div className="text-sm font-semibold text-on-surface">Syllabus & Patterns</div>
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
                <div className="text-sm font-semibold text-on-surface">Strategies & Cutoffs</div>
                <div className="text-xs text-on-surface-variant">
                  Section tactics & illustrative cutoffs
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
