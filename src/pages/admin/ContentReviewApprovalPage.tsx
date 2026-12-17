import { useMemo, useState } from 'react';
import { CheckCircle2, Globe, RotateCcw, XCircle } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import { formatExamDate } from '@/utils/format';

export default function ContentReviewApprovalPage() {
  const { adminAdapter } = useExamThalaStore();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const queue = adminAdapter.getApprovalQueue();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return queue.filter((item) => {
      if (statusFilter !== 'all' && item.editorialStatus !== statusFilter)
        return false;
      if (q) {
        return (
          item.title.toLowerCase().includes(q) ||
          item.entityType.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [queue, query, statusFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-headline text-xl font-bold text-on-surface">
          Unified Content Review &amp; Approval Queue ({filtered.length})
        </h2>
        <p className="text-xs text-on-surface-variant">
          Approve, request revisions, reject, or publish pending examinations, alerts, study resources, current affairs, and mock tests.
        </p>
      </div>

      <SearchFilterBar
        searchQuery={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search pending items..."
        onReset={() => {
          setQuery('');
          setStatusFilter('all');
        }}
        filters={[
          {
            id: 'status',
            label: 'Editorial Stage',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { label: 'All Review Stages', value: 'all' },
              { label: 'Pending Review', value: 'pending_review' },
              { label: 'Changes Requested', value: 'changes_requested' },
              { label: 'Approved', value: 'approved' },
              { label: 'Draft', value: 'draft' },
            ],
          },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Approval queue is clear"
          description="All matching records have already been published or archived."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <Card key={`${item.entityType}-${item.id}`} interactive="admin">
              <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold uppercase tracking-wider text-primary">
                      {item.entityType.replace('_', ' ')}
                    </span>
                    <span className="text-outline">• {item.contextLabel}</span>
                    <EditorialStatusBadge status={item.editorialStatus} />
                  </div>
                  <div className="text-base font-semibold text-on-surface">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-outline tabular-nums">
                    Last updated {formatExamDate(item.updatedAt)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      adminAdapter.transitionApprovalItem(
                        item.entityType,
                        item.id,
                        'approved'
                      )
                    }
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-info" />
                    Approve
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      adminAdapter.transitionApprovalItem(
                        item.entityType,
                        item.id,
                        'changes_requested'
                      )
                    }
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-warning" />
                    Request Changes
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      adminAdapter.transitionApprovalItem(
                        item.entityType,
                        item.id,
                        'rejected'
                      )
                    }
                  >
                    <XCircle className="h-3.5 w-3.5 text-error" />
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    onClick={() =>
                      adminAdapter.transitionApprovalItem(
                        item.entityType,
                        item.id,
                        'published'
                      )
                    }
                  >
                    <Globe className="h-3.5 w-3.5" />
                    Publish Live
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
