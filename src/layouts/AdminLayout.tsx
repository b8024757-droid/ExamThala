import React, { useMemo, useState } from 'react';
import {
  Link,
  NavLink,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CheckSquare,
  Compass,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderTree,
  Globe,
  History,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Megaphone,
  Menu,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { usePageSeo } from '@/hooks/usePageSeo';
import { cn } from '@/utils/cn';

interface AdminNavItem {
  label: string;
  to: string;
  end?: boolean;
  Icon: typeof LayoutDashboard;
}

const ADMIN_NAV_GROUPS: { group: string; items: AdminNavItem[] }[] = [
  {
    group: 'Overview',
    items: [
      { label: 'Dashboard', to: '/admin', end: true, Icon: LayoutDashboard },
      { label: 'Review & Approvals', to: '/admin/approvals', Icon: CheckSquare },
    ],
  },
  {
    group: 'Content Management',
    items: [
      { label: 'Examinations', to: '/admin/exams', Icon: BookOpen },
      { label: 'Notifications', to: '/admin/notifications', Icon: Bell },
      { label: 'Categories', to: '/admin/categories', Icon: FolderTree },
      { label: 'Recruiting Bodies', to: '/admin/recruiting-bodies', Icon: Building2 },
      { label: 'Syllabus & Patterns', to: '/admin/syllabus', Icon: FileText },
      { label: 'Study Resources', to: '/admin/study-resources', Icon: FileSpreadsheet },
      { label: 'Prep Roadmaps', to: '/admin/roadmaps', Icon: MapIcon },
      { label: 'Strategies & Cutoffs', to: '/admin/strategies', Icon: Compass },
      { label: 'Current Affairs', to: '/admin/current-affairs', Icon: Newspaper },
    ],
  },
  {
    group: 'Mock Tests & Bank',
    items: [
      { label: 'Mock Tests', to: '/admin/mock-tests', Icon: Shield },
      { label: 'Question Bank & PDF', to: '/admin/question-bank', Icon: FileSpreadsheet },
      { label: 'Test Analytics', to: '/admin/mock-test-analytics', Icon: BarChart3 },
    ],
  },
  {
    group: 'Governance & Config',
    items: [
      { label: 'Users & Roles', to: '/admin/users', Icon: Users },
      { label: 'Audit Logs', to: '/admin/audit-logs', Icon: History },
      { label: 'SEO Management', to: '/admin/seo', Icon: Globe },
      { label: 'Advertisements', to: '/admin/advertisements', Icon: Megaphone },
      { label: 'Website Settings', to: '/admin/settings', Icon: Settings },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/admin': 'Dashboard Overview',
  '/admin/approvals': 'Content Review & Approval',
  '/admin/exams': 'Examination Management',
  '/admin/notifications': 'Notification Management',
  '/admin/categories': 'Category Management',
  '/admin/recruiting-bodies': 'Recruiting Body Management',
  '/admin/syllabus': 'Syllabus & Exam Pattern Management',
  '/admin/study-resources': 'Study Resource Management',
  '/admin/roadmaps': 'Preparation Roadmap Management',
  '/admin/strategies': 'Strategy & Cutoff Management',
  '/admin/current-affairs': 'Current Affairs Management',
  '/admin/mock-tests': 'Mock Test Management',
  '/admin/question-bank': 'Question Bank & PDF Import',
  '/admin/mock-test-analytics': 'Mock Test Results & Analytics',
  '/admin/users': 'User & Role Management',
  '/admin/audit-logs': 'Audit Logs',
  '/admin/seo': 'SEO Management',
  '/admin/advertisements': 'Advertisement Management',
  '/admin/settings': 'Website Settings',
};

export function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { state, demoSession, logoutDemoAdmin, adminAdapter } = useExamThalaStore();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickJump, setQuickJump] = useState('');

  const pageTitle = ROUTE_TITLES[location.pathname] || 'Admin Console';

  usePageSeo({
    title: `${pageTitle} | ExamThala Admin Console`,
    description: 'Internal editorial and assessment governance console for ExamThala.',
    noIndex: true,
  });

  const openIssueCount = useMemo(
    () => state.issueReports.filter((r) => r.status === 'open').length,
    [state.issueReports]
  );

  const pendingApprovalsCount = useMemo(
    () =>
      adminAdapter
        .getApprovalQueue()
        .filter((i) => i.editorialStatus === 'pending_review').length,
    [adminAdapter]
  );

  if (!demoSession.isSignedIn) {
    return <Navigate to="/admin/login" replace />;
  }

  const handleQuickJump = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickJump.trim().toLowerCase();
    if (!q) return;
    const match = ADMIN_NAV_GROUPS.flatMap((g) => g.items).find((item) =>
      item.label.toLowerCase().includes(q)
    );
    if (match) {
      navigate(match.to);
      setQuickJump('');
    }
  };

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className="flex h-full flex-col bg-surface-container-lowest border-r border-outline-variant">
      <div className="flex h-16 items-center justify-between border-b border-outline-variant px-4">
        <Link to="/admin" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary font-headline font-bold">
            E
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="truncate font-headline text-sm font-bold text-on-surface">
                ExamThala
              </div>
              <div className="truncate text-[11px] font-medium text-on-surface-variant">
                Admin Console
              </div>
            </div>
          )}
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container lg:inline-flex cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      <nav
        aria-label="Admin sidebar navigation"
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {ADMIN_NAV_GROUPS.map((grp) => (
          <div key={grp.group}>
            {(!collapsed || isMobile) && (
              <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-outline">
                {grp.group}
              </div>
            )}
            <div className="space-y-0.5">
              {grp.items.map(({ label, to, end, Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => isMobile && setMobileOpen(false)}
                  title={collapsed && !isMobile ? label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-all duration-150',
                      collapsed && !isMobile && 'justify-center px-2',
                      isActive
                        ? 'bg-primary text-on-primary shadow-xs'
                        : 'text-on-surface-variant hover:bg-primary/8 hover:text-primary dark:hover:bg-sage-green/12 dark:hover:text-sage-green'
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {(!collapsed || isMobile) && (
                    <span className="truncate">{label}</span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-outline-variant p-3">
        <div
          className={cn(
            'flex items-center gap-3 rounded-xl bg-surface-container-low p-2.5',
            collapsed && !isMobile && 'justify-center'
          )}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-on-primary">
            {demoSession.user.avatarInitial}
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-on-surface">
                {demoSession.user.displayName}
              </div>
              <div className="truncate text-[11px] text-on-surface-variant">
                {(state.adminRoles.find((r) => r.id === demoSession.user.roleId)?.name ||
                  'Administrator')}{' '}
                (Preview)
              </div>
            </div>
          )}
          {(!collapsed || isMobile) && (
            <button
              type="button"
              onClick={() => {
                logoutDemoAdmin();
                navigate('/admin/login');
              }}
              title="Sign out of demo session"
              aria-label="Sign out of demo session"
              className="rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container hover:text-error cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-surface-canvas text-on-surface">
      <aside
        className={cn(
          'hidden lg:block lg:shrink-0 transition-all duration-200',
          collapsed ? 'lg:w-[72px]' : 'lg:w-64'
        )}
      >
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-midnight-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw]">
            <SidebarContent isMobile />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface-container-lowest/90 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-outline-variant bg-surface text-on-surface lg:hidden cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-on-surface-variant">
                  <Link to="/admin" className="hover:text-primary">
                    Admin Console
                  </Link>
                  {location.pathname !== '/admin' && (
                    <>
                      <span>/</span>
                      <span className="truncate font-medium text-on-surface">
                        {pageTitle}
                      </span>
                    </>
                  )}
                </div>
                <h1 className="truncate font-headline text-base font-bold text-on-surface sm:text-lg">
                  {pageTitle}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              <form onSubmit={handleQuickJump} className="relative hidden md:block md:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-outline" />
                <input
                  type="search"
                  value={quickJump}
                  onChange={(e) => setQuickJump(e.target.value)}
                  placeholder="Jump to module..."
                  aria-label="Jump to admin module"
                  className="h-9 w-full rounded-lg border border-outline-variant bg-surface pl-8 pr-3 text-xs text-on-surface placeholder:text-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </form>

              <Link
                to="/admin/approvals"
                title={`${pendingApprovalsCount} items pending review`}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface px-2.5 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container whitespace-nowrap"
              >
                <CheckSquare className="h-3.5 w-3.5 text-primary" />
                <span className="tabular-nums">{pendingApprovalsCount} Review</span>
              </Link>

              <Link
                to="/admin/question-bank"
                title={`${openIssueCount} open question reports`}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface px-2.5 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container whitespace-nowrap"
              >
                <Bell className="h-3.5 w-3.5 text-warning" />
                <span className="tabular-nums">{openIssueCount} Issues</span>
              </Link>

              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary-container/50 transition-colors whitespace-nowrap"
              >
                <span className="hidden sm:inline">Public Site</span>
                <span className="sm:hidden">Site</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>

              <ThemeToggle compact />
            </div>
          </div>

          <div className="border-t border-outline-variant/60 bg-surface-container-low px-4 py-1.5 text-[11px] text-on-surface-variant sm:px-6">
            Frontend demonstration session active as <strong>{demoSession.user.displayName}</strong> — changes immediately reflect on the Public Website within this session (no backend database connected).
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
