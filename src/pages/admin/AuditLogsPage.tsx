import { useState } from 'react';
import { History, Info, RefreshCw } from 'lucide-react';
import { platformApi } from '@/services/platformApi';
import { redactAuditSummary } from '@/services/platformPolicy';
import { useAuth } from '@/contexts/AuthContext';
import { PERMISSIONS } from '@/utils/rbac';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import { PaginationBar } from '@/components/shared/PaginationBar';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/shared/AsyncStateBanner';
import { AdminAccessDenied } from '@/components/admin/AdminAccessDenied';
import type { AuditEntryResponse, AuditLogSource } from '@/types/platformApi';

const PAGE_SIZE = 20;

const ENTITY_TYPE_OPTIONS = [
  { label: 'All Entity Types', value: '' },
  { label: 'Examination', value: 'examination' },
  { label: 'Notification', value: 'notification' },
  { label: 'Category', value: 'category' },
  { label: 'Recruiting Body', value: 'recruiting_body' },
  { label: 'Syllabus', value: 'syllabus' },
  { label: 'Study Resource', value: 'study_resource' },
  { label: 'Roadmap', value: 'preparation_roadmap' },
  { label: 'Strategy', value: 'preparation_strategy' },
  { label: 'Current Affairs', value: 'current_affairs' },
  { label: 'Mock Test', value: 'mock_test' },
  { label: 'Question Bank', value: 'question' },
  { label: 'PDF Import', value: 'pdf_import_job' },
  { label: 'SEO Metadata', value: 'seo_metadata' },
  { label: 'Ad Placement', value: 'advertisement_placement' },
  { label: 'Website Settings', value: 'website_settings' },
  { label: 'Contact Enquiry', value: 'contact_enquiry' },
  { label: 'Admin User', value: 'admin_user' },
];

export default function AuditLogsPage() {
  const { hasPermission } = useAuth();
  const canReadLogs = hasPermission(PERMISSIONS.AUDIT_LOGS_READ);

  const [source, setSource] = useState<AuditLogSource>('all');
  const [entityType, setEntityType] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);

  const {
    data: auditPage,
    isLoading,
    error,
    reload,
  } = useAsyncResource(
    (signal) =>
      platformApi.listAdminAuditLogs(
        {
          source,
          entityType: entityType || undefined,
          q: query.trim() || undefined,
          page,
          size: PAGE_SIZE,
        },
        { signal }
      ),
    [source, entityType, query, page],
    { enabled: canReadLogs }
  );

  if (!canReadLogs) {
    return (
      <AdminAccessDenied
        title="Audit Log Access Restricted (403)"
        message="Reading append-only editorial and security audit logs requires the audit_logs:read permission."
        requiredPermissions={[PERMISSIONS.AUDIT_LOGS_READ]}
      />
    );
  }

  const entries = auditPage?.content ?? [];

  const columns: DataTableColumn<AuditEntryResponse>[] = [
    {
      accessorKey: 'timestamp',
      header: 'Timestamp',
      cell: ({ row }) => (
        <span className="text-xs tabular-nums text-on-surface-variant whitespace-nowrap">
          {new Date(row.original.timestamp).toLocaleString('en-GB')}
        </span>
      ),
    },
    {
      accessorKey: 'actorName',
      header: 'Actor',
      cell: ({ row }) => (
        <div>
          <div className="text-xs font-semibold text-on-surface">
            {row.original.actorName}
          </div>
          <div className="text-[11px] text-outline">{row.original.actorRole}</div>
        </div>
      ),
    },
    {
      accessorKey: 'action',
      header: 'Action & Entity',
      cell: ({ row }) => (
        <div>
          <div className="text-xs font-semibold text-primary">
            {row.original.action} ({row.original.entityType})
          </div>
          <div className="text-xs font-medium text-on-surface">
            {row.original.entityTitle}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'summary',
      header: 'Summary',
      cell: ({ row }) => (
        <span className="text-xs text-on-surface-variant">
          {redactAuditSummary(row.original.summary)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-info/40 bg-info-container/40 p-4 text-xs text-on-surface flex items-start gap-2.5">
        <Info className="h-4 w-4 shrink-0 text-info mt-0.5" />
        <span>
          <strong>Read-Only Append-Only Audit Trail:</strong> Unified editorial and security events streamed directly from the backend. Sensitive passwords, tokens, invitation credentials, and secrets are automatically redacted.
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-primary" />
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Audit Log Entries ({auditPage?.totalElements ?? 0})
          </h2>
        </div>
        <Button variant="outline" size="sm" onClick={reload} disabled={isLoading}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      <SearchFilterBar
        searchQuery={query}
        onSearchChange={(v) => {
          setQuery(v);
          setPage(0);
        }}
        searchPlaceholder="Search by actor, action, entity, or summary..."
        onReset={() => {
          setQuery('');
          setSource('all');
          setEntityType('');
          setPage(0);
        }}
        filters={[
          {
            id: 'audit-source',
            label: 'Log Source',
            value: source,
            onChange: (v) => {
              setSource((v as AuditLogSource) || 'all');
              setPage(0);
            },
            options: [
              { label: 'All Events', value: 'all' },
              { label: 'Editorial Events', value: 'editorial' },
              { label: 'Security Events', value: 'security' },
            ],
          },
          {
            id: 'audit-entity',
            label: 'Entity Type',
            value: entityType,
            onChange: (v) => {
              setEntityType(v);
              setPage(0);
            },
            options: ENTITY_TYPE_OPTIONS,
          },
        ]}
      />

      {error && (
        <ErrorState error={error} title="Unable to load audit logs" onRetry={reload} />
      )}

      {isLoading ? (
        <LoadingState message="Loading audit log entries..." />
      ) : !error && entries.length === 0 ? (
        <EmptyState
          title="No audit log entries match your filters"
          description="Try broadening your search query, log source, or entity type."
        />
      ) : (
        <DataTable data={entries} columns={columns} pageSize={PAGE_SIZE} />
      )}

      {auditPage && (
        <PaginationBar
          page={auditPage.page}
          size={auditPage.size}
          totalElements={auditPage.totalElements}
          totalPages={auditPage.totalPages}
          onPageChange={setPage}
          disabled={isLoading}
        />
      )}
    </div>
  );
}
