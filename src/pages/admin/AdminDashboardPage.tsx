import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckSquare,
  FileSpreadsheet,
  Lock,
  Plus,
  RefreshCw,
  Shield,
} from 'lucide-react';
import { adminContentApi } from '@/services/adminContentApi';
import { useAuth } from '@/contexts/AuthContext';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { PERMISSIONS } from '@/utils/rbac';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import { ErrorState, LoadingState } from '@/components/shared/AsyncStateBanner';
import { formatExamDate } from '@/utils/format';

export default function AdminDashboardPage() {
  const { user, hasPermission, hasAnyPermission } = useAuth();
  const canViewApprovals = hasPermission(PERMISSIONS.APPROVALS_MANAGE);
  const canViewAudit = hasPermission(PERMISSIONS.AUDIT_LOGS_READ);
  const canViewSettings = hasPermission(PERMISSIONS.SETTINGS_WRITE);

  const {
    data: summary,
    isLoading,
    error,
    reload,
  } = useAsyncResource(
    (signal, bypassCache) => adminContentApi.getDashboardSummary({ signal, bypassCache }),
    []
  );

  const inventoryChartData = summary?.moduleInventory ?? [];
  const upcomingNotifications = summary?.upcomingNotifications ?? [];
  const approvalHighlights = summary?.approvalHighlights ?? [];
  const recentActivities = summary?.recentActivities ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-2xl font-bold text-on-surface">
            Welcome back, {user?.displayName || 'Staff'}
          </h2>
          <p className="text-sm text-on-surface-variant">
            Live editorial inventory, approval queue, and platform readiness overview.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={reload}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {hasPermission(PERMISSIONS.EXAMS_WRITE) && (
            <Link to="/admin/exams">
              <Button variant="outline" size="sm">
                <Plus className="h-4 w-4" />
                New Examination
              </Button>
            </Link>
          )}
          {hasAnyPermission([PERMISSIONS.MOCK_TESTS_REVIEW, PERMISSIONS.MOCK_TESTS_PUBLISH]) && (
            <Link to="/admin/mock-tests">
              <Button size="sm">
                <Plus className="h-4 w-4" />
                Mock Tests
              </Button>
            </Link>
          )}
        </div>
      </div>

      {error && (
        <ErrorState error={error} title="Unable to load dashboard summary" onRetry={reload} />
      )}

      {isLoading ? (
        <LoadingState message="Loading live dashboard metrics..." />
      ) : summary ? (
        <>
          {/* KPI Row */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card interactive="admin">
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-outline">
                  <span>Published Exams</span>
                  <BookOpen className="h-4 w-4 text-primary" />
                </div>
                <div className="mt-2 text-3xl font-bold text-on-surface tabular-nums">
                  {summary.publishedExaminations}
                </div>
                <div className="mt-1 text-xs text-on-surface-variant tabular-nums">
                  of {summary.totalExaminations} total profiles
                </div>
              </CardContent>
            </Card>

            <Card interactive="admin">
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-outline">
                  <span>Pending Review</span>
                  <CheckSquare className="h-4 w-4 text-warning" />
                </div>
                <div className="mt-2 text-3xl font-bold text-on-surface tabular-nums">
                  {summary.pendingReviews}
                </div>
                {canViewApprovals ? (
                  <Link
                    to="/admin/approvals"
                    className="mt-1 inline-block text-xs font-semibold text-primary hover:underline"
                  >
                    Open Approval Queue →
                  </Link>
                ) : (
                  <div className="mt-1 text-xs text-on-surface-variant tabular-nums">
                    {summary.changesRequestedCount} changes requested • {summary.draftCount} draft
                  </div>
                )}
              </CardContent>
            </Card>

            <Card interactive="admin">
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-outline">
                  <span>Published Mock Tests</span>
                  <Shield className="h-4 w-4 text-primary" />
                </div>
                <div className="mt-2 text-3xl font-bold text-on-surface tabular-nums">
                  {summary.publishedMockTests}
                </div>
                <div className="mt-1 text-xs text-on-surface-variant tabular-nums">
                  of {summary.totalMockTests} total tests
                </div>
              </CardContent>
            </Card>

            <Card interactive="admin">
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-outline">
                  <span>Verified Questions</span>
                  <FileSpreadsheet className="h-4 w-4 text-success" />
                </div>
                <div className="mt-2 text-3xl font-bold text-on-surface tabular-nums">
                  {summary.verifiedQuestions}
                </div>
                <div className="mt-1 text-xs text-on-surface-variant tabular-nums">
                  of {summary.totalQuestions} total • {summary.openIssueReports} open report(s)
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Secondary Backend Summary Strip */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4 text-xs">
                <div className="font-semibold uppercase tracking-wider text-outline">
                  Notifications
                </div>
                <div className="mt-1 text-xl font-bold text-on-surface tabular-nums">
                  {summary.publishedNotifications}{' '}
                  <span className="text-xs font-normal text-on-surface-variant">
                    / {summary.totalNotifications}
                  </span>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-xs">
                <div className="font-semibold uppercase tracking-wider text-outline">
                  Study Resources
                </div>
                <div className="mt-1 text-xl font-bold text-on-surface tabular-nums">
                  {summary.publishedStudyResources}{' '}
                  <span className="text-xs font-normal text-on-surface-variant">
                    / {summary.totalStudyResources}
                  </span>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-xs">
                <div className="font-semibold uppercase tracking-wider text-outline">
                  PDF Import Jobs
                </div>
                <div className="mt-1 text-xl font-bold text-on-surface tabular-nums">
                  {summary.totalPdfImportJobs}{' '}
                  <span className="text-xs font-normal text-on-surface-variant">
                    ({summary.readyForVerificationPdfJobs} ready)
                  </span>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-xs">
                <div className="font-semibold uppercase tracking-wider text-outline">
                  New Enquiries
                </div>
                {canViewSettings ? (
                  <div className="mt-1 text-xl font-bold text-on-surface tabular-nums">
                    {summary.newContactEnquiries}
                  </div>
                ) : (
                  <div className="mt-1.5 inline-flex items-center gap-1 text-outline">
                    <Lock className="h-3.5 w-3.5" />
                    Restricted
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="min-w-0 overflow-hidden lg:col-span-6">
              <CardHeader>
                <CardTitle className="text-base">Catalog Inventory by Module</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                {inventoryChartData.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-outline">
                    No inventory metrics returned.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={inventoryChartData}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                      <XAxis dataKey="module" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar
                        dataKey="total"
                        name="Total Records"
                        fill="var(--et-chart-1)"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card className="min-w-0 overflow-hidden lg:col-span-6">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Approval Queue Highlights</CardTitle>
                {canViewApprovals && (
                  <Link
                    to="/admin/approvals"
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Manage Queue →
                  </Link>
                )}
              </CardHeader>
              <CardContent className="divide-y divide-outline-variant/60">
                {!canViewApprovals ? (
                  <div className="flex items-center gap-2 py-6 text-xs text-on-surface-variant">
                    <Lock className="h-4 w-4 text-outline shrink-0" />
                    Approval queue details require the <code>approvals:manage</code> permission.
                  </div>
                ) : approvalHighlights.length === 0 ? (
                  <div className="py-6 text-xs text-on-surface-variant">
                    No items waiting for editorial review.
                  </div>
                ) : (
                  approvalHighlights.slice(0, 5).map((item) => (
                    <div
                      key={`${item.entityType}-${item.id}`}
                      className="flex items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-on-surface">
                          {item.title}
                        </div>
                        <div className="text-on-surface-variant capitalize">
                          {item.entityType.replace(/_/g, ' ')} • {item.contextLabel}
                        </div>
                      </div>
                      <EditorialStatusBadge status={item.editorialStatus} />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="min-w-0 overflow-hidden lg:col-span-7">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Upcoming Notification Deadlines</CardTitle>
                <Link
                  to="/admin/notifications"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  All Alerts →
                </Link>
              </CardHeader>
              <CardContent className="divide-y divide-outline-variant/60 text-xs">
                {upcomingNotifications.length === 0 ? (
                  <div className="py-6 text-on-surface-variant">
                    No upcoming notification deadlines found.
                  </div>
                ) : (
                  upcomingNotifications.slice(0, 5).map((n) => (
                    <div
                      key={n.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-on-surface">
                          {n.title}
                        </div>
                        <div className="text-on-surface-variant tabular-nums">
                          Close: {formatExamDate(n.applicationEndDate)} • Exam:{' '}
                          {formatExamDate(n.examDate)}
                        </div>
                      </div>
                      <EditorialStatusBadge status={n.editorialStatus} />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="min-w-0 overflow-hidden lg:col-span-5">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Recent Audit Trail</CardTitle>
                {canViewAudit && (
                  <Link
                    to="/admin/audit-logs"
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    View All →
                  </Link>
                )}
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {!canViewAudit ? (
                  <div className="flex items-center gap-2 py-4 text-on-surface-variant">
                    <Lock className="h-4 w-4 text-outline shrink-0" />
                    Recent activity logs require the <code>audit_logs:read</code> permission.
                  </div>
                ) : recentActivities.length === 0 ? (
                  <div className="py-4 text-on-surface-variant">No recent activity logged.</div>
                ) : (
                  recentActivities.slice(0, 5).map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-lg border border-outline-variant/70 bg-surface-container-low p-3"
                    >
                      <div className="flex items-center justify-between font-semibold text-on-surface">
                        <span>{entry.action}</span>
                        <span className="text-[11px] text-primary">{entry.actorName}</span>
                      </div>
                      <p className="mt-0.5 text-on-surface-variant">{entry.summary}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {summary.openIssueReports > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning-container/40 p-4 text-xs text-on-surface">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-warning shrink-0" />
                <span>
                  <strong>
                    {summary.openIssueReports} open student question issue report(s)
                  </strong>{' '}
                  require editorial review.
                </span>
              </div>
              <Link to="/admin/question-bank" className="group">
                <Button variant="outline" size="sm">
                  <span>Inspect Issue Reports</span>
                  <ArrowRight className="h-3.5 w-3.5 et-arrow-shift" />
                </Button>
              </Link>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
