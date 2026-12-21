import React, { useState } from 'react';
import { Archive, Edit, Plus, RefreshCw } from 'lucide-react';
import { adminContentApi } from '@/services/adminContentApi';
import { formatApiErrorMessage } from '@/services/apiClient';
import { useAuth } from '@/contexts/AuthContext';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { PERMISSIONS } from '@/utils/rbac';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import {
  EmptyState,
  ErrorState,
  FieldValidationBanner,
  LoadingState,
} from '@/components/shared/AsyncStateBanner';
import { PaginationBar } from '@/components/shared/PaginationBar';
import { EditorialTransitionControls } from '@/components/admin/EditorialTransitionControls';
import { formatExamDate, slugify } from '@/utils/format';
import type { CurrentAffairsArticle, EditorialStatus } from '@/types/models';
import type { CurrentAffairsTopic } from '@/types/contentApi';

const PAGE_SIZE = 20;

const TOPICS: CurrentAffairsTopic[] = [
  'Economy',
  'Polity',
  'State Policy',
  'Science & Tech',
  'Environment',
  'International',
];

export default function CurrentAffairsManagementPage() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission(PERMISSIONS.CURRENT_AFFAIRS_WRITE);
  const canApprove = hasPermission(PERMISSIONS.APPROVALS_MANAGE);

  const [query, setQuery] = useState('');
  const [topicFilter, setTopicFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<CurrentAffairsArticle | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<Error | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [title, setTitle] = useState('');
  const [tamilTitle, setTamilTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [topic, setTopic] = useState<CurrentAffairsTopic>('Polity');
  const [examRelevanceText, setExamRelevanceText] = useState('');
  const [publishedDate, setPublishedDate] = useState('');
  const [readTimeMinutes, setReadTimeMinutes] = useState(4);
  const [summary, setSummary] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [tamilSummary, setTamilSummary] = useState('');
  const [takeawaysText, setTakeawaysText] = useState('');

  const {
    data: articlesPage,
    isLoading,
    error,
    reload,
  } = useAsyncResource(
    (signal, bypassCache) =>
      adminContentApi.listCurrentAffairs(
        {
          q: query.trim() || undefined,
          topic: topicFilter || undefined,
          editorialStatus: statusFilter || undefined,
          page,
          size: PAGE_SIZE,
        },
        { signal, bypassCache }
      ),
    [query, topicFilter, statusFilter, page]
  );

  const articles = articlesPage?.content ?? [];

  const openCreate = () => {
    setFormError(null);
    setEditing(null);
    setTitle('');
    setTamilTitle('');
    setSlug('');
    setTopic('Polity');
    setExamRelevanceText('TNPSC Group 2, UPSC Prelims');
    setPublishedDate(new Date().toISOString().slice(0, 10));
    setReadTimeMinutes(4);
    setSummary('');
    setBodyText('');
    setTamilSummary('');
    setTakeawaysText('');
    setDrawerOpen(true);
  };

  const openEdit = (a: CurrentAffairsArticle) => {
    setFormError(null);
    setEditing(a);
    setTitle(a.title);
    setTamilTitle(a.tamilTitle || '');
    setSlug(a.slug);
    setTopic(a.topic);
    setExamRelevanceText(a.examRelevance.join(', '));
    setPublishedDate(a.publishedDate || new Date().toISOString().slice(0, 10));
    setReadTimeMinutes(a.readTimeMinutes || 4);
    setSummary(a.summary);
    setBodyText(a.bodyParagraphs.join('\n\n'));
    setTamilSummary(a.tamilSummary || '');
    setTakeawaysText(a.keyTakeaways.join('\n'));
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !canWrite) return;
    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      const payload = {
        slug: (slug.trim() || slugify(title)).toLowerCase(),
        title: title.trim(),
        tamilTitle: tamilTitle.trim() || null,
        topic,
        examRelevance: examRelevanceText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        publishedDate: publishedDate.trim() || new Date().toISOString().slice(0, 10),
        readTimeMinutes: Math.max(1, Number(readTimeMinutes) || 4),
        summary: summary.trim(),
        bodyParagraphs: bodyText
          .split('\n\n')
          .map((p) => p.trim())
          .filter(Boolean),
        tamilSummary: tamilSummary.trim() || null,
        keyTakeaways: takeawaysText
          .split('\n')
          .map((t) => t.trim())
          .filter(Boolean),
        editorialStatus: editing ? editing.editorialStatus : ('draft' as EditorialStatus),
      };

      if (editing) {
        await adminContentApi.updateCurrentAffairs(editing.id, payload);
        setFeedback({ kind: 'success', text: `Updated briefing "${payload.title}".` });
      } else {
        await adminContentApi.createCurrentAffairs(payload);
        setFeedback({ kind: 'success', text: `Created briefing "${payload.title}" as draft.` });
      }
      setDrawerOpen(false);
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err : new Error('Failed to save briefing.'));
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (a: CurrentAffairsArticle, nextStatus: EditorialStatus) => {
    if (actionBusyId) return;
    setActionBusyId(a.id);
    setFeedback(null);
    try {
      await adminContentApi.transitionCurrentAffairsStatus(a.id, { nextStatus });
      setFeedback({
        kind: 'success',
        text: `Moved "${a.title}" to ${nextStatus.replace('_', ' ')}.`,
      });
      reload();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Transition failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleArchive = async (a: CurrentAffairsArticle) => {
    if (actionBusyId) return;
    setActionBusyId(a.id);
    setFeedback(null);
    try {
      await adminContentApi.archiveCurrentAffairs(a.id);
      setFeedback({ kind: 'success', text: `Archived "${a.title}".` });
      reload();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Archive failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const columns: DataTableColumn<CurrentAffairsArticle>[] = [
    {
      accessorKey: 'title',
      header: 'Article Title',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-on-surface">{row.original.title}</div>
          <div className="text-xs text-primary">{row.original.topic}</div>
        </div>
      ),
    },
    {
      accessorKey: 'publishedDate',
      header: 'Date',
      cell: ({ row }) => (
        <span className="text-xs tabular-nums">
          {formatExamDate(row.original.publishedDate)}
        </span>
      ),
    },
    {
      accessorKey: 'editorialStatus',
      header: 'Status',
      cell: ({ row }) => <EditorialStatusBadge status={row.original.editorialStatus} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => {
        const article = row.original;
        const busy = actionBusyId === article.id;
        return (
          <div className="flex flex-col gap-1.5 py-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {canWrite && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => openEdit(article)}
                >
                  <Edit className="h-3.5 w-3.5" />
                  Edit
                </Button>
              )}
              {article.editorialStatus !== 'archived' &&
                (canApprove || (canWrite && article.editorialStatus !== 'published')) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => void handleArchive(article)}
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Archive
                  </Button>
                )}
            </div>
            <EditorialTransitionControls
              currentStatus={article.editorialStatus}
              canEdit={canWrite}
              canApproveOrPublish={canApprove}
              disabled={busy}
              onTransition={(next) => void handleTransition(article, next)}
            />
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Current Affairs Briefings ({articlesPage?.totalElements ?? 0})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Publish bilingual policy, economy, and science digests to the public briefings feed.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={reload}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {canWrite && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              New Briefing
            </Button>
          )}
        </div>
      </div>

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

      <SearchFilterBar
        searchQuery={query}
        onSearchChange={(v) => {
          setQuery(v);
          setPage(0);
        }}
        searchPlaceholder="Search current affairs title or summary..."
        onReset={() => {
          setQuery('');
          setTopicFilter('');
          setStatusFilter('');
          setPage(0);
        }}
        filters={[
          {
            id: 'topic',
            label: 'Topic',
            value: topicFilter,
            onChange: (v) => {
              setTopicFilter(v);
              setPage(0);
            },
            options: [
              { label: 'All Topics', value: '' },
              ...TOPICS.map((t) => ({ label: t, value: t })),
            ],
          },
          {
            id: 'editorial-status',
            label: 'Status',
            value: statusFilter,
            onChange: (v) => {
              setStatusFilter(v);
              setPage(0);
            },
            options: [
              { label: 'All Statuses', value: '' },
              { label: 'Draft', value: 'draft' },
              { label: 'Pending Review', value: 'pending_review' },
              { label: 'Changes Requested', value: 'changes_requested' },
              { label: 'Approved', value: 'approved' },
              { label: 'Published', value: 'published' },
              { label: 'Rejected', value: 'rejected' },
              { label: 'Archived', value: 'archived' },
            ],
          },
        ]}
      />

      {error && (
        <ErrorState error={error} title="Unable to load current affairs" onRetry={reload} />
      )}
      {isLoading ? (
        <LoadingState message="Loading current affairs briefings..." />
      ) : !error && articles.length === 0 ? (
        <EmptyState
          title="No current affairs briefings found"
          description="Adjust your filters or create a new bilingual briefing."
        />
      ) : (
        <DataTable data={articles} columns={columns} pageSize={PAGE_SIZE} />
      )}

      {articlesPage && (
        <PaginationBar
          page={articlesPage.page}
          size={articlesPage.size}
          totalElements={articlesPage.totalElements}
          totalPages={articlesPage.totalPages}
          onPageChange={setPage}
          disabled={isLoading}
        />
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => !saving && setDrawerOpen(false)}
        title={editing ? 'Edit Current Affairs Briefing' : 'Create Current Affairs Briefing'}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <FieldValidationBanner error={formError} />
          <div>
            <FieldLabel htmlFor="ca-title">Headline</FieldLabel>
            <Input
              id="ca-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => {
                if (!editing && !slug && title) setSlug(slugify(title));
              }}
            />
          </div>
          <div>
            <FieldLabel htmlFor="ca-ta">Tamil Headline (Optional)</FieldLabel>
            <Input
              id="ca-ta"
              className="font-tamil"
              value={tamilTitle}
              onChange={(e) => setTamilTitle(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="ca-slug">Slug</FieldLabel>
              <Input
                id="ca-slug"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="ca-topic">Topic</FieldLabel>
              <Select
                id="ca-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value as CurrentAffairsTopic)}
              >
                {TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="ca-date">Published Date</FieldLabel>
              <Input
                id="ca-date"
                type="date"
                required
                value={publishedDate}
                onChange={(e) => setPublishedDate(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="ca-read">Read Time (Minutes)</FieldLabel>
              <Input
                id="ca-read"
                type="number"
                min={1}
                required
                value={readTimeMinutes}
                onChange={(e) => setReadTimeMinutes(Number(e.target.value))}
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="ca-rel">Exam Relevance (Comma separated)</FieldLabel>
            <Input
              id="ca-rel"
              value={examRelevanceText}
              onChange={(e) => setExamRelevanceText(e.target.value)}
              placeholder="TNPSC Group 2, UPSC Prelims"
            />
          </div>
          <div>
            <FieldLabel htmlFor="ca-sum">Executive Summary</FieldLabel>
            <Textarea
              id="ca-sum"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="ca-body">Body Paragraphs (Separate with blank line)</FieldLabel>
            <Textarea
              id="ca-body"
              rows={5}
              required
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="ca-tasum">Tamil Summary (Optional)</FieldLabel>
            <Textarea
              id="ca-tasum"
              className="font-tamil"
              value={tamilSummary}
              onChange={(e) => setTamilSummary(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="ca-take">Key Takeaways (One per line)</FieldLabel>
            <Textarea
              id="ca-take"
              rows={3}
              value={takeawaysText}
              onChange={(e) => setTakeawaysText(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setDrawerOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Briefing'}
            </Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
