import React, { useMemo, useState } from 'react';
import { Edit, Plus } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import { slugify } from '@/utils/format';
import type { EditorialStatus, LanguageSupport, StudyResource } from '@/types/models';

export default function StudyResourceManagementPage() {
  const { state, adminAdapter } = useExamThalaStore();
  const [query, setQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<StudyResource | null>(null);

  const [title, setTitle] = useState('');
  const [tamilTitle, setTamilTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [examinationId, setExaminationId] = useState('');
  const [subject, setSubject] = useState('');
  const [resourceType, setResourceType] =
    useState<StudyResource['resourceType']>('textbook_notes');
  const [language, setLanguage] = useState<LanguageSupport>('bilingual');
  const [summary, setSummary] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [editorialStatus, setEditorialStatus] = useState<EditorialStatus>('draft');

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setTamilTitle('');
    setSlug('');
    setExaminationId(state.examinations[0]?.id || '');
    setSubject('General Studies');
    setResourceType('textbook_notes');
    setLanguage('bilingual');
    setSummary('');
    setHighlightsText('');
    setEditorialStatus('draft');
    setDrawerOpen(true);
  };

  const openEdit = (r: StudyResource) => {
    setEditing(r);
    setTitle(r.title);
    setTamilTitle(r.tamilTitle || '');
    setSlug(r.slug);
    setExaminationId(r.examinationId);
    setSubject(r.subject);
    setResourceType(r.resourceType);
    setLanguage(r.language);
    setSummary(r.summary);
    setHighlightsText(r.highlights.join('\n'));
    setEditorialStatus(r.editorialStatus);
    setDrawerOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const exam = state.examinations.find((ex) => ex.id === examinationId);
    adminAdapter.upsertStudyResource({
      id: editing?.id,
      slug: slug.trim() || slugify(title),
      examinationId,
      categoryId: exam?.categoryId || state.categories[0]?.id || '',
      title: title.trim(),
      tamilTitle: tamilTitle.trim() || null,
      resourceType,
      subject: subject.trim(),
      language,
      summary: summary.trim(),
      highlights: highlightsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      pageCount: editing?.pageCount ?? 32,
      publishedDate:
        editing?.publishedDate || new Date().toISOString().slice(0, 10),
      editorialStatus,
    });
    setDrawerOpen(false);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.studyResources.filter((r) =>
      q
        ? r.title.toLowerCase().includes(q) || r.subject.toLowerCase().includes(q)
        : true
    );
  }, [state.studyResources, query]);

  const columns: DataTableColumn<StudyResource>[] = [
    {
      accessorKey: 'title',
      header: 'Study Resource',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-on-surface">{row.original.title}</div>
          <div className="text-xs text-on-surface-variant">
            {row.original.subject} • {row.original.language.toUpperCase()}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'resourceType',
      header: 'Format',
      cell: ({ row }) => (
        <span className="text-xs capitalize">
          {row.original.resourceType.replace('_', ' ')}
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
            aria-label="Resource editorial status"
            value={row.original.editorialStatus}
            onChange={(e) =>
              adminAdapter.setStudyResourceEditorialStatus(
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
            Study Resources ({filtered.length})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Manage bilingual textbook digests, formula sheets, and PYQ study guides.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Study Resource
        </Button>
      </div>

      <SearchFilterBar
        searchQuery={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search resource title or subject..."
      />

      <DataTable data={filtered} columns={columns} pageSize={8} />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? 'Edit Study Resource' : 'Create Study Resource'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <FieldLabel htmlFor="sr-title">Title</FieldLabel>
            <Input
              id="sr-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="sr-ta">Tamil Title (Optional)</FieldLabel>
            <Input
              id="sr-ta"
              className="font-tamil"
              value={tamilTitle}
              onChange={(e) => setTamilTitle(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="sr-slug">Slug</FieldLabel>
              <Input
                id="sr-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="sr-sub">Subject</FieldLabel>
              <Input
                id="sr-sub"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <FieldLabel htmlFor="sr-ex">Exam</FieldLabel>
              <Select
                id="sr-ex"
                value={examinationId}
                onChange={(e) => setExaminationId(e.target.value)}
              >
                {state.examinations.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.shortCode}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="sr-type">Format</FieldLabel>
              <Select
                id="sr-type"
                value={resourceType}
                onChange={(e) =>
                  setResourceType(e.target.value as StudyResource['resourceType'])
                }
              >
                <option value="textbook_notes">Textbook Notes</option>
                <option value="syllabus_guide">Syllabus Guide</option>
                <option value="pyq_archive">PYQ Archive</option>
                <option value="formula_sheet">Formula Sheet</option>
                <option value="bilingual_glossary">Bilingual Glossary</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="sr-lang">Language</FieldLabel>
              <Select
                id="sr-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageSupport)}
              >
                <option value="bilingual">Bilingual</option>
                <option value="en">English</option>
                <option value="ta">Tamil</option>
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="sr-sum">Summary</FieldLabel>
            <Textarea
              id="sr-sum"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="sr-hl">Highlights (One bullet per line)</FieldLabel>
            <Textarea
              id="sr-hl"
              rows={4}
              value={highlightsText}
              onChange={(e) => setHighlightsText(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="sr-stat">Editorial Status</FieldLabel>
            <Select
              id="sr-stat"
              value={editorialStatus}
              onChange={(e) => setEditorialStatus(e.target.value as EditorialStatus)}
            >
              <option value="draft">Draft</option>
              <option value="pending_review">Pending Review</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </Select>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDrawerOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Resource</Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
