import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BellRing,
  BookOpenCheck,
  ChevronRight,
  Menu,
  Search,
  X,
} from 'lucide-react';
import { usePublicBootstrap } from '@/contexts/PublicBootstrapContext';
import { publicContentApi } from '@/services/publicContentApi';
import { formatPublicContactLine } from '@/services/platformPolicy';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { cn } from '@/utils/cn';

const PRIMARY_NAV = [
  { label: 'Exams', to: '/exams' },
  { label: 'Notifications', to: '/notifications' },
  { label: 'Syllabus', to: '/syllabus' },
  { label: 'Mock Tests', to: '/mock-tests' },
  { label: 'Resources', to: '/study-resources' },
  { label: 'Current Affairs', to: '/current-affairs' },
];

const FALLBACK_SHELL_SETTINGS = {
  siteName: 'ExamThala',
  tagline: 'Independent Indian government examination preparation portal.',
  tamilTagline: 'தமிழ்நாடு மற்றும் மத்திய அரசுப் போட்டித் தேர்வுகளுக்கான தளம்',
  supportEmail: '',
  editorialDeskEmail: '',
  cityLocation: '',
  showLatestNotificationStrip: true,
  maintenanceNoticeEnabled: false,
  maintenanceNoticeText: null as string | null,
};

export function PublicLayout() {
  const navigate = useNavigate();
  const { settings: serverSettings } = usePublicBootstrap();
  const [searchInput, setSearchInput] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const settings = serverSettings ?? FALLBACK_SHELL_SETTINGS;
  const footerContactLine = formatPublicContactLine(
    settings.cityLocation,
    settings.supportEmail
  );
  const { data: latestNotifPage } = useAsyncResource(
    (signal) => publicContentApi.getNotifications({ size: 1 }, { signal }),
    [],
    { enabled: settings.showLatestNotificationStrip }
  );
  const topNotification = latestNotifPage?.content?.[0] ?? null;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (!trimmed) return;
    setMobileMenuOpen(false);
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface text-on-surface">
      {settings.maintenanceNoticeEnabled && settings.maintenanceNoticeText && (
        <div className="border-b border-warning/30 bg-warning-container px-4 py-2 text-center text-xs font-medium text-on-warning-container">
          {settings.maintenanceNoticeText}
        </div>
      )}

      {settings.showLatestNotificationStrip && topNotification && (
        <div className="border-b border-outline-variant bg-deep-forest px-4 py-2 text-soft-ivory dark:bg-midnight-green">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <BellRing className="h-3.5 w-3.5 shrink-0 text-sage-green" />
              <span className="font-semibold uppercase tracking-wider text-sage-green shrink-0">
                Latest Alert
              </span>
              <Link
                to={`/notifications/${topNotification.slug}`}
                className="truncate font-medium text-soft-ivory hover:underline"
              >
                {topNotification.title}
              </Link>
            </div>
            <Link
              to="/notifications"
              className="hidden shrink-0 items-center gap-1 font-semibold text-soft-mint hover:underline sm:inline-flex"
            >
              <span>All Notifications</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-outline-variant/80 bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-4 lg:gap-6">
            <Link
              to="/"
              className="flex min-w-0 items-center gap-2 sm:gap-2.5"
              aria-label={`${settings.siteName} home`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary shadow-xs">
                <BookOpenCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0 leading-tight">
                <span className="block truncate font-headline text-base font-bold tracking-tight text-on-surface sm:text-lg">
                  {settings.siteName}
                </span>
                <span className="hidden text-[11px] font-medium text-on-surface-variant sm:block">
                  Exam Prep Portal
                </span>
              </div>
            </Link>

            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex lg:items-center lg:gap-1"
            >
              {PRIMARY_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors',
                      isActive
                        ? 'bg-primary-container text-on-primary-container font-semibold'
                        : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <form
              onSubmit={handleSearchSubmit}
              className="relative hidden md:block md:w-56 lg:w-64"
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search exams, tests..."
                aria-label="Search ExamThala"
                className="h-9 w-full rounded-lg border border-outline-variant bg-surface-container-lowest pl-9 pr-3 text-sm text-on-surface placeholder:text-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </form>

            <ThemeToggle compact />

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface lg:hidden cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-outline-variant bg-surface-container-lowest px-4 py-4 lg:hidden">
            <form onSubmit={handleSearchSubmit} className="relative mb-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search exams, syllabus, mock tests..."
                aria-label="Mobile search"
                className="h-10 w-full rounded-lg border border-outline-variant bg-surface pl-9 pr-3 text-sm text-on-surface"
              />
            </form>
            <div className="grid grid-cols-2 gap-2">
              {[
                ...PRIMARY_NAV,
                { label: 'Exam Calendar', to: '/exam-calendar' },
                { label: 'Roadmaps', to: '/preparation-roadmaps' },
                { label: 'Strategies & Cutoffs', to: '/preparation-strategies' },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg border border-outline-variant/60 bg-surface-container-low px-3 py-2 text-sm font-medium text-on-surface hover:bg-surface-container"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-outline-variant bg-surface-container-low text-on-surface">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-on-primary">
                  <BookOpenCheck className="h-4 w-4" />
                </div>
                <span className="font-headline text-lg font-bold text-on-surface">
                  {settings.siteName}
                </span>
              </div>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                {settings.tagline}
              </p>
              <p className="font-tamil text-xs text-primary font-medium">
                {settings.tamilTagline}
              </p>
              {footerContactLine && (
                <p className="text-xs text-outline break-words">
                  {footerContactLine}
                </p>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface">
                Examinations & Calendar
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-on-surface-variant">
                <li>
                  <Link to="/exams" className="hover:text-primary transition-colors">
                    Exam Directory
                  </Link>
                </li>
                <li>
                  <Link to="/notifications" className="hover:text-primary transition-colors">
                    Latest Notifications
                  </Link>
                </li>
                <li>
                  <Link to="/exam-calendar" className="hover:text-primary transition-colors">
                    Examination Calendar
                  </Link>
                </li>
                <li>
                  <Link to="/syllabus" className="hover:text-primary transition-colors">
                    Syllabus & Exam Pattern
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface">
                Practice & Preparation
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-on-surface-variant">
                <li>
                  <Link to="/mock-tests" className="hover:text-primary transition-colors">
                    Mock Test Directory
                  </Link>
                </li>
                <li>
                  <Link to="/study-resources" className="hover:text-primary transition-colors">
                    Study Resource Library
                  </Link>
                </li>
                <li>
                  <Link to="/preparation-roadmaps" className="hover:text-primary transition-colors">
                    Preparation Roadmaps
                  </Link>
                </li>
                <li>
                  <Link to="/preparation-strategies" className="hover:text-primary transition-colors">
                    Strategies & Cutoffs
                  </Link>
                </li>
                <li>
                  <Link to="/current-affairs" className="hover:text-primary transition-colors">
                    Current Affairs
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface">
                Platform & Governance
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-on-surface-variant">
                <li>
                  <Link to="/about" className="hover:text-primary transition-colors">
                    About ExamThala
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-primary transition-colors">
                    Contact Us
                  </Link>
                </li>
                <li>
                  <Link to="/faq" className="hover:text-primary transition-colors">
                    Frequently Asked Questions
                  </Link>
                </li>
                <li>
                  <Link to="/privacy-policy" className="hover:text-primary transition-colors">
                    Privacy Policy (Draft)
                  </Link>
                </li>
                <li>
                  <Link to="/terms-and-disclaimer" className="hover:text-primary transition-colors">
                    Terms & Disclaimer (Draft)
                  </Link>
                </li>
                <li>
                  <Link to="/admin/login" className="font-medium text-primary hover:underline">
                    Editorial Admin Console
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-outline-variant pt-6 text-xs text-outline sm:flex-row sm:items-center">
            <p>
              © {new Date().getFullYear()} {settings.siteName}. Independent exam preparation platform — always verify schedules and eligibility with official recruiting boards.
            </p>
            <div className="flex items-center gap-3">
              <span>Theme:</span>
              <ThemeToggle />
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
