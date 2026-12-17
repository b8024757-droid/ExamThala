import React, { useState } from 'react';
import { Edit, Plus } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import { slugify } from '@/utils/format';
import type { EditorialStatus, ExamPattern, Syllabus } from '@/types/models';

export default function SyllabusManagementPage() {
  const { state, adminAdapter } = useExamThalaStore();
  const [tab, setTab] = useState<'syllabi' | 'patterns'>('syllabi');

  // Syllabus editor modal
  const [sylOpen, setSylOpen] = useState(false);
  const [editingSyl, setEditingSyl] = useState<Syllabus | null>(null);
  const [sylTitle, setSylTitle] = useState('');
  const [sylExamId, setSylExamId] = useState('');
  const [sylOverview, setSylOverview] = useState('');
  const [sylUnitsText, setSylUnitsText] = useState('');
  const [sylStatus, setSylStatus] = useState<EditorialStatus>('published');

  // Pattern editor modal
  const [patOpen, setPatOpen] = useState(false);
  const [editingPat, setEditingPat] = useState<ExamPattern | null>(null);
  const [patTitle, setPatTitle] = useState('');
  const [patExamId, setPatExamId] = useState('');
  const [patNotes, setPatNotes] = useState('');
  const [patStatus, setPatStatus] = useState<EditorialStatus>('published');

  const openEditSyl = (s?: Syllabus) => {
    setEditingSyl(s || null);
    setSylTitle(s?.title || '');
    setSylExamId(s?.examinationId || state.examinations[0]?.id || '');
    setSylOverview(s?.overview || '');
    setSylUnitsText(
      s
        ? s.units
            .map((u) => `${u.unitNumber} | ${u.title} | ${u.topics.join(', ')}`)
            .join('\n')
        : 'Unit I | General Science | Physics, Chemistry, Biology'
    );
    setSylStatus(s?.editorialStatus || 'published');
    setSylOpen(true);
  };

  const handleSaveSyl = (e: React.FormEvent) => {
    e.preventDefault();
    const units = sylUnitsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const [unitNumber = `Unit ${idx + 1}`, title = 'Topic Unit', topicsRaw = ''] =
          line.split('|').map((s) => s.trim());
        return {
          id: `u-${idx + 1}`,
          unitNumber,
          title,
          tamilTitle: null,
          topics: topicsRaw
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          weightageHint: 'High Weightage',
        };
      });

    adminAdapter.upsertSyllabus({
      id: editingSyl?.id,
      slug: editingSyl?.slug || slugify(sylTitle),
      examinationId: sylExamId,
      title: sylTitle,
      stage: editingSyl?.stage || 'prelims',
      language: editingSyl?.language || 'bilingual',
      overview: sylOverview,
      units,
      editorialStatus: sylStatus,
    });
    setSylOpen(false);
  };

  const openEditPat = (p?: ExamPattern) => {
    setEditingPat(p || null);
    setPatTitle(p?.title || '');
    setPatExamId(p?.examinationId || state.examinations[0]?.id || '');
    setPatNotes(p?.qualifyingNotes || '');
    setPatStatus(p?.editorialStatus || 'published');
    setPatOpen(true);
  };

  const handleSavePat = (e: React.FormEvent) => {
    e.preventDefault();
    adminAdapter.upsertExamPattern({
      id: editingPat?.id,
      examinationId: patExamId,
      title: patTitle,
      stage: editingPat?.stage || 'Preliminary & Mains',
      papers: editingPat?.papers || [
        {
          paperName: 'Paper I — General Studies',
          subjects: 'General Studies & Aptitude',
          questionCount: 100,
          maxMarks: 200,
          durationMinutes: 120,
          negativeMarking: '0.33 marks per wrong answer',
        },
      ],
      qualifyingNotes: patNotes,
      editorialStatus: patStatus,
    });
    setPatOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          activeId={tab}
          onChange={(id) => setTab(id as 'syllabi' | 'patterns')}
          items={[
            { id: 'syllabi', label: 'Syllabi', count: state.syllabi.length },
            {
              id: 'patterns',
              label: 'Exam Patterns',
              count: state.examPatterns.length,
            },
          ]}
        />
        <Button
          onClick={() => (tab === 'syllabi' ? openEditSyl() : openEditPat())}
        >
          <Plus className="h-4 w-4" />
          {tab === 'syllabi' ? 'New Syllabus' : 'New Exam Pattern'}
        </Button>
      </div>

      {tab === 'syllabi' ? (
        <div className="grid gap-4 md:grid-cols-2">
          {state.syllabi.map((syl) => {
            const exam = state.examinations.find((e) => e.id === syl.examinationId);
            return (
              <Card key={syl.id} interactive="admin">
                <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-primary">
                      {exam?.shortCode} • {syl.units.length} Unit(s)
                    </div>
                    <CardTitle className="mt-1 text-base">{syl.title}</CardTitle>
                  </div>
                  <EditorialStatusBadge status={syl.editorialStatus} />
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-on-surface-variant">{syl.overview}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEditSyl(syl)}
                  >
                    <Edit className="h-3.5 w-3.5" />
                    Edit Units &amp; Metadata
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {state.examPatterns.map((pat) => {
            const exam = state.examinations.find((e) => e.id === pat.examinationId);
            return (
              <Card key={pat.id} interactive="admin">
                <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-primary">
                      {exam?.shortCode} • {pat.papers.length} Paper(s)
                    </div>
                    <CardTitle className="mt-1 text-base">{pat.title}</CardTitle>
                  </div>
                  <EditorialStatusBadge status={pat.editorialStatus} />
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-on-surface-variant">
                    {pat.qualifyingNotes}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEditPat(pat)}
                  >
                    <Edit className="h-3.5 w-3.5" />
                    Edit Pattern
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={sylOpen}
        onClose={() => setSylOpen(false)}
        title={editingSyl ? 'Edit Syllabus' : 'New Syllabus'}
      >
        <form onSubmit={handleSaveSyl} className="space-y-4">
          <div>
            <FieldLabel htmlFor="syl-title">Syllabus Title</FieldLabel>
            <Input
              id="syl-title"
              required
              value={sylTitle}
              onChange={(e) => setSylTitle(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="syl-exam">Examination</FieldLabel>
              <Select
                id="syl-exam"
                value={sylExamId}
                onChange={(e) => setSylExamId(e.target.value)}
              >
                {state.examinations.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.shortCode}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="syl-stat">Editorial Status</FieldLabel>
              <Select
                id="syl-stat"
                value={sylStatus}
                onChange={(e) => setSylStatus(e.target.value as EditorialStatus)}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="pending_review">Pending Review</option>
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="syl-over">Overview</FieldLabel>
            <Textarea
              id="syl-over"
              value={sylOverview}
              onChange={(e) => setSylOverview(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="syl-units">
              Units (One per line: Unit Number | Title | Topic 1, Topic 2)
            </FieldLabel>
            <Textarea
              id="syl-units"
              rows={5}
              value={sylUnitsText}
              onChange={(e) => setSylUnitsText(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSylOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Syllabus</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={patOpen}
        onClose={() => setPatOpen(false)}
        title={editingPat ? 'Edit Exam Pattern' : 'New Exam Pattern'}
      >
        <form onSubmit={handleSavePat} className="space-y-4">
          <div>
            <FieldLabel htmlFor="pat-title">Pattern Title</FieldLabel>
            <Input
              id="pat-title"
              required
              value={patTitle}
              onChange={(e) => setPatTitle(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="pat-exam">Examination</FieldLabel>
              <Select
                id="pat-exam"
                value={patExamId}
                onChange={(e) => setPatExamId(e.target.value)}
              >
                {state.examinations.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.shortCode}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="pat-stat">Editorial Status</FieldLabel>
              <Select
                id="pat-stat"
                value={patStatus}
                onChange={(e) => setPatStatus(e.target.value as EditorialStatus)}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="pat-notes">Qualifying Notes</FieldLabel>
            <Textarea
              id="pat-notes"
              value={patNotes}
              onChange={(e) => setPatNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPatOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Pattern</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
