import React, { useEffect, useMemo, useState } from 'react';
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
  KeyRound,
  LayoutDashboard,
  Loader2,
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
import { useAuth } from '@/contexts/AuthContext';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { AdminAccessDenied } from '@/components/admin/AdminAccessDenied';
import { ChangePasswordDialog } from '@/components/admin/ChangePasswordDialog';
import { usePageSeo } from '@/hooks/usePageSeo';
import { getRequiredPermissionsForRoute } from '@/utils/rbac';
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
  const {
    status,
    user,
    restoreSession,
    logout,
    canAccessRoute,
  } = useAuth();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickJump, setQuickJump] = useState('');
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const normalizedPath = location.pathname.replace(/\/+$/, '') || '/admin';
  const pageTitle = ROUTE_TITLES[normalizedPath] || 'Admin Console';

  usePageSeo({
    title: `${pageTitle} | ExamThala Admin Console`,
    description: 'Internal editorial and assessment governance console for ExamThala.',
    noIndex: true,
  });

  useEffect(() => {
    if (status === 'initializing') {
      void restoreSession();
    }
  }, [status, restoreSession]);

  const permittedNavGroups = useMemo(
    () =>
      ADMIN_NAV_GROUPS.map((grp) => ({
        ...grp,
        items: grp.items.filter((item) => canAccessRoute(item.to)),
      })).filter((grp) => grp.items.length > 0),
    [canAccessRoute]
  );

  if (status === 'initializing') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-surface-canvas px-4 text-center text-on-surface">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <div className="font-headline text-sm font-semibold">
          Verifying administrator session...
        </div>
        <p className="text-xs text-on-surface-variant">
          Restoring session securely from the ExamThala backend API.
        </p>
      </div>
    );
  }

  if (status !== 'authenticated' || !user) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  const routePermitted = canAccessRoute(normalizedPath);
  const requiredPermissions = getRequiredPermissionsForRoute(normalizedPath);

  const handleQuickJump = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickJump.trim().toLowerCase();
    if (!q) return;
    const match = permittedNavGroups
      .flatMap((g) => g.items)
      .find((item) => item.label.toLowerCase().includes(q));
    if (match) {
      navigate(match.to);
      setQuickJump('');
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/admin/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className="flex h-full flex-col border-r border-outline-variant bg-surface-container-lowest">
      <div className="flex h-16 items-center justify-between border-b border-outline-variant px-4">
        <Link to="/admin" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary font-headline font-bold text-on-primary">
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
            className="cursor-pointer rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden cursor-pointer rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container lg:inline-flex"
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
        {permittedNavGroups.map((grp) => (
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
            'flex items-center gap-2.5 rounded-xl bg-surface-container-low p-2.5',
            collapsed && !isMobile && 'justify-center'
          )}
        >
          <div
            title={user.displayName}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-on-primary"
          >
            {user.avatarInitial || user.displayName.charAt(0).toUpperCase()}
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-on-surface">
                {user.displayName}
              </div>
              <div className="truncate text-[11px] text-on-surface-variant">
                {user.roleName || user.roleCode || 'Staff'}
              </div>
            </div>
          )}
          {(!collapsed || isMobile) && (
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => setChangePasswordOpen(true)}
                title="Change password"
                aria-label="Change password"
                className="cursor-pointer rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container hover:text-primary"
              >
                <KeyRound className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={loggingOut}
                title="Sign out"
                aria-label="Sign out"
                className="cursor-pointer rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container hover:text-error disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-surface-canvas text-on-surface">
      <aside
        className={cn(
          'hidden transition-all duration-200 lg:block lg:shrink-0',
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
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-outline-variant bg-surface text-on-surface lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-on-surface-variant">
                  <Link to="/admin" className="hover:text-primary">
                    Admin Console
                  </Link>
                  {normalizedPath !== '/admin' && (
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
                to="/"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-outline-variant bg-surface px-2.5 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary-container/50"
              >
                <span className="hidden sm:inline">Public Site</span>
                <span className="sm:hidden">Site</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>

              <ThemeToggle compact />
            </div>
          </div>

          <div className="border-t border-outline-variant/60 bg-surface-container-low px-4 py-1.5 text-[11px] text-on-surface-variant sm:px-6">
            Authenticated backend session as <strong>{user.displayName}</strong> ({user.roleName || user.roleCode || 'Staff'}) — Phase 7D complete (all public and administrative modules connected to the Spring Boot API).
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {!routePermitted ? (
            <AdminAccessDenied
              title="Insufficient Permissions (403)"
              message="Your authenticated account does not hold the required backend permission to open this administrative module."
              requiredPermissions={requiredPermissions}
            />
          ) : (
            <Outlet />
          )}
        </main>
      </div>

      <ChangePasswordDialog
        open={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
        onSuccess={() => navigate('/admin/login', { replace: true })}
      />
    </div>
  );
}
