import React, { useMemo, useState } from 'react';
import { Edit, Plus } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import { formatExamDate, slugify } from '@/utils/format';
import type { CurrentAffairsArticle, EditorialStatus } from '@/types/models';

export default function CurrentAffairsManagementPage() {
  const { state, adminAdapter } = useExamThalaStore();
  const [query, setQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<CurrentAffairsArticle | null>(null);

  const [title, setTitle] = useState('');
  const [tamilTitle, setTamilTitle] = useState('');
  const [topic, setTopic] = useState<CurrentAffairsArticle['topic']>('Polity');
  const [summary, setSummary] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [tamilSummary, setTamilSummary] = useState('');
  const [takeawaysText, setTakeawaysText] = useState('');
  const [editorialStatus, setEditorialStatus] = useState<EditorialStatus>('draft');

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setTamilTitle('');
    setTopic('Polity');
    setSummary('');
    setBodyText('');
    setTamilSummary('');
    setTakeawaysText('');
    setEditorialStatus('draft');
    setDrawerOpen(true);
  };

  const openEdit = (a: CurrentAffairsArticle) => {
    setEditing(a);
    setTitle(a.title);
    setTamilTitle(a.tamilTitle || '');
    setTopic(a.topic);
    setSummary(a.summary);
    setBodyText(a.bodyParagraphs.join('\n\n'));
    setTamilSummary(a.tamilSummary || '');
    setTakeawaysText(a.keyTakeaways.join('\n'));
    setEditorialStatus(a.editorialStatus);
    setDrawerOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    adminAdapter.upsertCurrentAffairs({
      id: editing?.id,
      slug: editing?.slug || slugify(title),
      title: title.trim(),
      tamilTitle: tamilTitle.trim() || null,
      topic,
      examRelevance: editing?.examRelevance || ['TNPSC Group 2', 'UPSC Prelims'],
      publishedDate:
        editing?.publishedDate || new Date().toISOString().slice(0, 10),
      readTimeMinutes: editing?.readTimeMinutes || 4,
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
      editorialStatus,
    });
    setDrawerOpen(false);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.currentAffairs.filter((a) =>
      q ? a.title.toLowerCase().includes(q) || a.topic.toLowerCase().includes(q) : true
    );
  }, [state.currentAffairs, query]);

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
      cell: ({ row }) => (
        <EditorialStatusBadge status={row.original.editorialStatus} />
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => openEdit(row.original)}>
            <Edit className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Select
            aria-label="Article status"
            value={row.original.editorialStatus}
            onChange={(e) =>
              adminAdapter.setCurrentAffairsStatus(
                row.original.id,
                e.target.value as EditorialStatus
              )
            }
            className="h-8 w-32 text-xs"
          >
            <option value="draft">Draft</option>
            <option value="pending_review">Pending Review</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </Select>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Current Affairs Briefings ({filtered.length})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Publish bilingual policy, economy, and science digests to the public briefings feed.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Briefing
        </Button>
      </div>

      <SearchFilterBar
        searchQuery={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search current affairs title or topic..."
      />

      <DataTable data={filtered} columns={columns} pageSize={8} />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? 'Edit Current Affairs Briefing' : 'Create Current Affairs Briefing'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <FieldLabel htmlFor="ca-title">Headline</FieldLabel>
            <Input
              id="ca-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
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
              <FieldLabel htmlFor="ca-topic">Topic</FieldLabel>
              <Select
                id="ca-topic"
                value={topic}
                onChange={(e) =>
                  setTopic(e.target.value as CurrentAffairsArticle['topic'])
                }
              >
                <option value="Economy">Economy</option>
                <option value="Polity">Polity</option>
                <option value="State Policy">State Policy</option>
                <option value="Science & Tech">Science &amp; Tech</option>
                <option value="Environment">Environment</option>
                <option value="International">International</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="ca-stat">Editorial Status</FieldLabel>
              <Select
                id="ca-stat"
                value={editorialStatus}
                onChange={(e) =>
                  setEditorialStatus(e.target.value as EditorialStatus)
                }
              >
                <option value="draft">Draft</option>
                <option value="pending_review">Pending Review</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </Select>
            </div>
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
            <FieldLabel htmlFor="ca-body">Body Paragraphs</FieldLabel>
            <Textarea
              id="ca-body"
              rows={5}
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
              onClick={() => setDrawerOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Briefing</Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
