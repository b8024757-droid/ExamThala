import { useMemo } from 'react';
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
  Plus,
  Shield,
} from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import { formatExamDate } from '@/utils/format';

export default function AdminDashboardPage() {
  const { state, adminAdapter } = useExamThalaStore();

  const publishedExamsCount = state.examinations.filter(
    (e) => e.editorialStatus === 'published'
  ).length;
  const publishedTestsCount = state.mockTests.filter(
    (m) => m.editorialStatus === 'published'
  ).length;
  const verifiedQuestionsCount = state.questions.filter(
    (q) => !q.isArchived && q.verificationStatus === 'verified'
  ).length;
  const approvalQueue = useMemo(
    () => adminAdapter.getApprovalQueue(),
    [adminAdapter]
  );
  const pendingReviewCount = approvalQueue.filter(
    (i) => i.editorialStatus === 'pending_review'
  ).length;
  const openIssues = state.issueReports.filter((r) => r.status === 'open');

  const inventoryChartData = [
    { module: 'Exams', count: state.examinations.length },
    { module: 'Alerts', count: state.notifications.length },
    { module: 'Resources', count: state.studyResources.length },
    { module: 'Mock Tests', count: state.mockTests.length },
    { module: 'Questions', count: state.questions.length },
  ];

  const upcomingNotifications = state.notifications
    .filter((n) => n.applicationEndDate)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-2xl font-bold text-on-surface">
            Welcome back, Admini
          </h2>
          <p className="text-sm text-on-surface-variant">
            Live editorial inventory, approval queue, and mock test readiness overview.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/exams">
            <Button variant="outline" size="sm">
              <Plus className="h-4 w-4" />
              New Examination
            </Button>
          </Link>
          <Link to="/admin/mock-tests">
            <Button size="sm">
              <Plus className="h-4 w-4" />
              Create Mock Test
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card interactive="admin">
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-outline">
              <span>Published Exams</span>
              <BookOpen className="h-4 w-4 text-primary" />
            </div>
            <div className="mt-2 text-3xl font-bold text-on-surface tabular-nums">
              {publishedExamsCount}
            </div>
            <div className="mt-1 text-xs text-on-surface-variant tabular-nums">
              of {state.examinations.length} total profiles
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
              {pendingReviewCount}
            </div>
            <Link
              to="/admin/approvals"
              className="mt-1 inline-block text-xs font-semibold text-primary hover:underline"
            >
              Open Approval Queue →
            </Link>
          </CardContent>
        </Card>

        <Card interactive="admin">
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-outline">
              <span>Published Mock Tests</span>
              <Shield className="h-4 w-4 text-primary" />
            </div>
            <div className="mt-2 text-3xl font-bold text-on-surface tabular-nums">
              {publishedTestsCount}
            </div>
            <div className="mt-1 text-xs text-on-surface-variant tabular-nums">
              {state.mockTests.length - publishedTestsCount} draft / blocked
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
              {verifiedQuestionsCount}
            </div>
            <div className="mt-1 text-xs text-on-surface-variant tabular-nums">
              {openIssues.length} open student report(s)
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="min-w-0 overflow-hidden lg:col-span-6">
          <CardHeader>
            <CardTitle className="text-base">Catalog Inventory by Module</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={inventoryChartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="module" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar
                  dataKey="count"
                  name="Total Records"
                  fill="var(--et-chart-1)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="min-w-0 overflow-hidden lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Approval Queue Highlights</CardTitle>
            <Link
              to="/admin/approvals"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Manage Queue →
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-outline-variant/60">
            {approvalQueue.slice(0, 5).map((item) => (
              <div
                key={`${item.entityType}-${item.id}`}
                className="flex items-center justify-between gap-3 py-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-on-surface">
                    {item.title}
                  </div>
                  <div className="text-on-surface-variant capitalize">
                    {item.entityType.replace('_', ' ')} • {item.contextLabel}
                  </div>
                </div>
                <EditorialStatusBadge status={item.editorialStatus} />
              </div>
            ))}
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
            {upcomingNotifications.map((n) => (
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
            ))}
          </CardContent>
        </Card>

        <Card className="min-w-0 overflow-hidden lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recent Audit Trail</CardTitle>
            <Link
              to="/admin/audit-logs"
              className="text-xs font-semibold text-primary hover:underline"
            >
              View All →
            </Link>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {state.auditLogs.slice(0, 5).map((entry) => (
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
            ))}
          </CardContent>
        </Card>
      </div>

      {openIssues.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning-container/40 p-4 text-xs text-on-surface">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-warning shrink-0" />
            <span>
              <strong>{openIssues.length} open student question issue report(s)</strong> require editorial review.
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
    </div>
  );
}
