import { useState } from 'react';
import { History, MessageSquare, RefreshCw } from 'lucide-react';
import { adminContentApi } from '@/services/adminContentApi';
import { formatApiErrorMessage } from '@/services/apiClient';
import { getAllowedEditorialTransitions } from '@/services/contentMappers';
import { useAuth } from '@/contexts/AuthContext';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { PERMISSIONS } from '@/utils/rbac';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Textarea } from '@/components/ui/Input';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import {
  EmptyState,
  ErrorState,
  FieldValidationBanner,
  LoadingState,
} from '@/components/shared/AsyncStateBanner';
import { PaginationBar } from '@/components/shared/PaginationBar';
import { formatExamDate } from '@/utils/format';
import type { EditorialStatus } from '@/types/models';
import type {
  ApprovalEntityType,
  ApprovalQueueItemResponse,
  EditorialReviewResponse,
} from '@/types/contentApi';

const PAGE_SIZE = 20;

const ENTITY_TYPE_OPTIONS: Array<{ label: string; value: '' | ApprovalEntityType }> = [
  { label: 'All Content (excl. Taxonomy)', value: '' },
  { label: 'Category', value: 'category' },
  { label: 'Recruiting Body', value: 'recruiting_body' },
  { label: 'Examination', value: 'examination' },
  { label: 'Notification', value: 'notification' },
  { label: 'Syllabus', value: 'syllabus' },
  { label: 'Exam Pattern', value: 'exam_pattern' },
  { label: 'Study Resource', value: 'study_resource' },
  { label: 'Roadmap', value: 'roadmap' },
  { label: 'Strategy', value: 'strategy' },
  { label: 'Cutoff', value: 'cutoff' },
  { label: 'Current Affairs', value: 'current_affairs' },
];

const ACTION_LABELS: Partial<Record<EditorialStatus, string>> = {
  approved: 'Approve',
  changes_requested: 'Request Changes',
  rejected: 'Reject',
  published: 'Publish Live',
  archived: 'Archive',
  draft: 'Return to Draft',
  pending_review: 'Submit Review',
};

export default function ContentReviewApprovalPage() {
  const { hasPermission } = useAuth();
  const canApprove = hasPermission(PERMISSIONS.APPROVALS_MANAGE);

  const [tab, setTab] = useState<'queue' | 'history'>('queue');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [entityTypeFilter, setEntityTypeFilter] = useState<'' | ApprovalEntityType>('');
  const [queuePage, setQueuePage] = useState(0);
  const [historyPage, setHistoryPage] = useState(0);

  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [transitionTarget, setTransitionTarget] = useState<{
    item: ApprovalQueueItemResponse;
    nextStatus: EditorialStatus;
  } | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<Error | null>(null);

  const [reviewsTarget, setReviewsTarget] = useState<ApprovalQueueItemResponse | null>(null);
  const [entityReviews, setEntityReviews] = useState<EditorialReviewResponse[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState<Error | null>(null);

  const {
    data: queueData,
    isLoading: queueLoading,
    error: queueError,
    reload: reloadQueue,
  } = useAsyncResource(
    (signal, bypassCache) =>
      adminContentApi.listApprovalQueue(
        {
          q: query.trim() || undefined,
          status: statusFilter || undefined,
          entityType: entityTypeFilter || undefined,
          page: queuePage,
          size: PAGE_SIZE,
        },
        { signal, bypassCache }
      ),
    [query, statusFilter, entityTypeFilter, queuePage],
    { enabled: canApprove }
  );

  const {
    data: historyData,
    isLoading: historyLoading,
    error: historyError,
    reload: reloadHistory,
  } = useAsyncResource(
    (signal, bypassCache) =>
      adminContentApi.listApprovalHistory(
        { page: historyPage, size: PAGE_SIZE },
        { signal, bypassCache }
      ),
    [historyPage],
    { enabled: canApprove && tab === 'history' }
  );

  const queueItems = queueData?.content ?? [];
  const historyItems = historyData?.content ?? [];

  const openTransition = (item: ApprovalQueueItemResponse, nextStatus: EditorialStatus) => {
    setModalError(null);
    setComment('');
    setTransitionTarget({ item, nextStatus });
  };

  const handleConfirmTransition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transitionTarget || submitting || !canApprove) return;
    setSubmitting(true);
    setModalError(null);
    setFeedback(null);
    try {
      const { item, nextStatus } = transitionTarget;
      await adminContentApi.transitionApprovalStatus(item.entityType, item.id, {
        nextStatus,
        comment: comment.trim() || null,
      });
      setTransitionTarget(null);
      setFeedback({
        kind: 'success',
        text: `Moved "${item.title}" to ${nextStatus.replace(/_/g, ' ')}.`,
      });
      reloadQueue();
      if (tab === 'history') reloadHistory();
    } catch (err) {
      setModalError(err instanceof Error ? err : new Error('Status transition failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const openEntityReviews = async (item: ApprovalQueueItemResponse) => {
    setReviewsTarget(item);
    setEntityReviews([]);
    setReviewsError(null);
    setReviewsLoading(true);
    try {
      const list = await adminContentApi.listEntityReviews(item.entityType, item.id);
      setEntityReviews(Array.isArray(list) ? list : []);
    } catch (err) {
      setReviewsError(
        err instanceof Error ? err : new Error(formatApiErrorMessage(err, 'Failed to load reviews.'))
      );
    } finally {
      setReviewsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Unified Content Review &amp; Approval Queue ({queueData?.totalElements ?? 0})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Review, approve, request revisions, reject, or publish content items. Filter explicitly
            by Category or Recruiting Body to review taxonomy records.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => (tab === 'queue' ? reloadQueue() : reloadHistory())}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      <Tabs
        activeId={tab}
        onChange={(id) => setTab(id as 'queue' | 'history')}
        items={[
          { id: 'queue', label: 'Approval Queue', count: queueData?.totalElements ?? 0 },
          { id: 'history', label: 'Review History', count: historyData?.totalElements },
        ]}
      />

      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-xs ${
            feedback.kind === 'success'
              ? 'border-success/40 bg-success-container/30 text-on-surface'
              : 'border-error/40 bg-error-container/30 text-error'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {tab === 'queue' ? (
        <div className="space-y-4">
          <SearchFilterBar
            searchQuery={query}
            onSearchChange={(v) => {
              setQuery(v);
              setQueuePage(0);
            }}
            searchPlaceholder="Search pending items..."
            onReset={() => {
              setQuery('');
              setStatusFilter('');
              setEntityTypeFilter('');
              setQueuePage(0);
            }}
            filters={[
              {
                id: 'entity-type',
                label: 'Content Type',
                value: entityTypeFilter,
                onChange: (v) => {
                  setEntityTypeFilter(v as '' | ApprovalEntityType);
                  setQueuePage(0);
                },
                options: ENTITY_TYPE_OPTIONS,
              },
              {
                id: 'status',
                label: 'Editorial Stage',
                value: statusFilter,
                onChange: (v) => {
                  setStatusFilter(v);
                  setQueuePage(0);
                },
                options: [
                  { label: 'All Review Stages', value: '' },
                  { label: 'Pending Review', value: 'pending_review' },
                  { label: 'Changes Requested', value: 'changes_requested' },
                  { label: 'Approved', value: 'approved' },
                  { label: 'Draft', value: 'draft' },
                  { label: 'Rejected', value: 'rejected' },
                  { label: 'Published', value: 'published' },
                  { label: 'Archived', value: 'archived' },
                ],
              },
            ]}
          />

          {queueError && (
            <ErrorState
              error={queueError}
              title="Unable to load approval queue"
              onRetry={reloadQueue}
            />
          )}

          {queueLoading ? (
            <LoadingState message="Loading approval queue..." />
          ) : !queueError && queueItems.length === 0 ? (
            <EmptyState
              title="Approval queue is clear"
              description="All matching records have already been reviewed or filtered out."
            />
          ) : (
            <div className="space-y-3">
              {queueItems.map((item) => {
                const allowed = getAllowedEditorialTransitions(item.editorialStatus, {
                  canEdit: true,
                  canApproveOrPublish: canApprove,
                });
                return (
                  <Card key={`${item.entityType}-${item.id}`} interactive="admin">
                    <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold uppercase tracking-wider text-primary">
                            {item.entityType.replace(/_/g, ' ')}
                          </span>
                          <span className="text-outline">• {item.contextLabel}</span>
                          <EditorialStatusBadge status={item.editorialStatus} />
                        </div>
                        <div className="text-base font-semibold text-on-surface">{item.title}</div>
                        <div className="text-[11px] text-outline tabular-nums">
                          Last updated {formatExamDate(item.updatedAt)}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void openEntityReviews(item)}
                        >
                          <History className="h-3.5 w-3.5" />
                          Reviews
                        </Button>
                        {allowed.map((nextStatus) => (
                          <Button
                            key={nextStatus}
                            variant={nextStatus === 'published' ? 'primary' : 'outline'}
                            size="sm"
                            onClick={() => openTransition(item, nextStatus)}
                          >
                            {ACTION_LABELS[nextStatus] || nextStatus.replace(/_/g, ' ')}
                          </Button>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {queueData && (
            <PaginationBar
              page={queueData.page}
              size={queueData.size}
              totalElements={queueData.totalElements}
              totalPages={queueData.totalPages}
              onPageChange={setQueuePage}
              disabled={queueLoading}
            />
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {historyError && (
            <ErrorState
              error={historyError}
              title="Unable to load review history"
              onRetry={reloadHistory}
            />
          )}
          {historyLoading ? (
            <LoadingState message="Loading review history..." />
          ) : !historyError && historyItems.length === 0 ? (
            <EmptyState
              title="No review history recorded yet"
              description="Editorial transitions with reviewer decisions will appear here."
            />
          ) : (
            <div className="space-y-3">
              {historyItems.map((rev) => (
                <Card key={rev.id}>
                  <CardContent className="space-y-2 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold uppercase tracking-wider text-primary">
                          {rev.entityType.replace(/_/g, ' ')}
                        </span>
                        <span className="font-semibold text-on-surface">{rev.entityTitle}</span>
                      </div>
                      <span className="text-outline tabular-nums">
                        {formatExamDate(rev.createdAt)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <EditorialStatusBadge status={rev.fromStatus} />
                      <span className="text-outline">→</span>
                      <EditorialStatusBadge status={rev.toStatus} />
                      <span className="text-on-surface-variant">
                        by <strong>{rev.reviewerName}</strong> ({rev.reviewerRole})
                      </span>
                    </div>
                    {rev.reviewComment && (
                      <div className="flex items-start gap-2 rounded-lg bg-surface-container-low p-2.5 text-on-surface-variant">
                        <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <span>{rev.reviewComment}</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          {historyData && (
            <PaginationBar
              page={historyData.page}
              size={historyData.size}
              totalElements={historyData.totalElements}
              totalPages={historyData.totalPages}
              onPageChange={setHistoryPage}
              disabled={historyLoading}
            />
          )}
        </div>
      )}

      {/* Transition Confirmation Dialog with optional review comment */}
      <Dialog
        open={Boolean(transitionTarget)}
        onClose={() => !submitting && setTransitionTarget(null)}
        title={
          transitionTarget
            ? `${ACTION_LABELS[transitionTarget.nextStatus] || 'Transition'} Content`
            : 'Transition Content'
        }
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleConfirmTransition(e)} className="space-y-4">
          <FieldValidationBanner error={modalError} />
          {transitionTarget && (
            <div className="rounded-lg border border-outline-variant/60 bg-surface-container-low p-3 text-xs">
              <div className="font-semibold text-on-surface">{transitionTarget.item.title}</div>
              <div className="mt-1 flex items-center gap-2 text-on-surface-variant">
                <span className="capitalize">
                  {transitionTarget.item.entityType.replace(/_/g, ' ')}
                </span>
                <span>•</span>
                <span>
                  {transitionTarget.item.editorialStatus.replace(/_/g, ' ')} →{' '}
                  <strong>{transitionTarget.nextStatus.replace(/_/g, ' ')}</strong>
                </span>
              </div>
            </div>
          )}
          <div>
            <FieldLabel htmlFor="rev-comment">Review Comment (Optional)</FieldLabel>
            <Textarea
              id="rev-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Add verification notes or requested edits..."
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => setTransitionTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Confirm Transition'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Per-Entity Reviews Dialog */}
      <Dialog
        open={Boolean(reviewsTarget)}
        onClose={() => setReviewsTarget(null)}
        title={reviewsTarget ? `Review Log: ${reviewsTarget.title}` : 'Review Log'}
      >
        {reviewsLoading ? (
          <LoadingState message="Loading review entries..." />
        ) : reviewsError ? (
          <ErrorState error={reviewsError} title="Unable to load review log" />
        ) : entityReviews.length === 0 ? (
          <EmptyState
            title="No review events yet"
            description="This item has not undergone any logged workflow transitions yet."
          />
        ) : (
          <div className="space-y-3">
            {entityReviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-xl border border-outline-variant/60 bg-surface-container-low p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <EditorialStatusBadge status={rev.fromStatus} />
                    <span>→</span>
                    <EditorialStatusBadge status={rev.toStatus} />
                  </div>
                  <span className="text-outline tabular-nums">
                    {formatExamDate(rev.createdAt)}
                  </span>
                </div>
                <div className="mt-1.5 text-on-surface-variant">
                  Reviewer: <strong className="text-on-surface">{rev.reviewerName}</strong> (
                  {rev.reviewerRole})
                </div>
                {rev.reviewComment && (
                  <p className="mt-1 text-on-surface">{rev.reviewComment}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </Dialog>
    </div>
  );
}
