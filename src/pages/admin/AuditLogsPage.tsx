import { useMemo, useState } from 'react';
import { History, Info } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import type { AuditEntry } from '@/types/models';

export default function AuditLogsPage() {
  const { state } = useExamThalaStore();
  const [query, setQuery] = useState('');
  const [entityFilter, setEntityFilter] = useState('all');

  const entityTypes = useMemo(
    () => Array.from(new Set(state.auditLogs.map((a) => a.entityType))),
    [state.auditLogs]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.auditLogs.filter((a) => {
      if (entityFilter !== 'all' && a.entityType !== entityFilter) return false;
      if (q) {
        return (
          a.action.toLowerCase().includes(q) ||
          a.entityTitle.toLowerCase().includes(q) ||
          a.summary.toLowerCase().includes(q) ||
          a.actorName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [state.auditLogs, query, entityFilter]);

  const columns: DataTableColumn<AuditEntry>[] = [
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
          {row.original.summary}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-info/40 bg-info-container/40 p-4 text-xs text-on-surface flex items-start gap-2.5">
        <Info className="h-4 w-4 shrink-0 text-info mt-0.5" />
        <span>
          <strong>Read-Only Session Audit Trail:</strong> Initial entries are illustrative examples; every editorial update, publication, and setting change you perform in this session is appended here automatically.
        </span>
      </div>

      <div className="flex items-center gap-2">
        <History className="h-5 w-5 text-primary" />
        <h2 className="font-headline text-xl font-bold text-on-surface">
          Audit Log Entries ({filtered.length})
        </h2>
      </div>

      <SearchFilterBar
        searchQuery={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search by actor, action, or entity..."
        onReset={() => {
          setQuery('');
          setEntityFilter('all');
        }}
        filters={[
          {
            id: 'entity',
            label: 'Entity Type',
            value: entityFilter,
            onChange: setEntityFilter,
            options: [
              { label: 'All Entity Types', value: 'all' },
              ...entityTypes.map((t) => ({ label: t, value: t })),
            ],
          },
        ]}
      />

      <DataTable data={filtered} columns={columns} pageSize={10} />
    </div>
  );
}
