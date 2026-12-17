import React, { useState } from 'react';
import { Edit, Plus } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import { slugify } from '@/utils/format';
import type { EditorialStatus, PreparationRoadmap } from '@/types/models';

export default function RoadmapManagementPage() {
  const { state, adminAdapter } = useExamThalaStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PreparationRoadmap | null>(null);

  const [title, setTitle] = useState('');
  const [examinationId, setExaminationId] = useState('');
  const [totalDurationWeeks, setTotalDurationWeeks] = useState(24);
  const [targetAudience, setTargetAudience] = useState('');
  const [summary, setSummary] = useState('');
  const [phasesText, setPhasesText] = useState('');
  const [editorialStatus, setEditorialStatus] = useState<EditorialStatus>('published');

  const openModal = (rm?: PreparationRoadmap) => {
    setEditing(rm || null);
    setTitle(rm?.title || '');
    setExaminationId(rm?.examinationId || state.examinations[0]?.id || '');
    setTotalDurationWeeks(rm?.totalDurationWeeks || 24);
    setTargetAudience(rm?.targetAudience || 'First-Time & Working Aspirants');
    setSummary(rm?.summary || '');
    setPhasesText(
      rm
        ? rm.phases
            .map((p) => `${p.title} | ${p.durationLabel} | ${p.objectives.join('; ')}`)
            .join('\n')
        : 'Foundation Phase | Weeks 1–8 | Complete core NCERT & Samacheer readings'
    );
    setEditorialStatus(rm?.editorialStatus || 'published');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const phases = phasesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const [pTitle = `Phase ${idx + 1}`, durationLabel = '4 Weeks', objRaw = ''] =
          line.split('|').map((v) => v.trim());
        return {
          id: `ph-${idx + 1}`,
          phaseNumber: idx + 1,
          title: pTitle,
          durationLabel,
          objectives: objRaw
            .split(';')
            .map((o) => o.trim())
            .filter(Boolean),
          recommendedResources: ['ExamThala Syllabus & Mock Tests'],
        };
      });

    adminAdapter.upsertRoadmap({
      id: editing?.id,
      slug: editing?.slug || slugify(title),
      examinationId,
      title: title.trim(),
      totalDurationWeeks: Number(totalDurationWeeks) || 12,
      targetAudience: targetAudience.trim(),
      summary: summary.trim(),
      phases,
      editorialStatus,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Preparation Roadmaps ({state.roadmaps.length})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Structure multi-phase study timelines published on the public Roadmap Explorer.
          </p>
        </div>
        <Button onClick={() => openModal()}>
          <Plus className="h-4 w-4" />
          New Roadmap
        </Button>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {state.roadmaps.map((rm) => {
          const exam = state.examinations.find((e) => e.id === rm.examinationId);
          return (
            <Card key={rm.id} interactive="admin">
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-primary">
                    {exam?.shortCode} • {rm.totalDurationWeeks} Weeks
                  </div>
                  <CardTitle className="mt-1 text-base">{rm.title}</CardTitle>
                </div>
                <EditorialStatusBadge status={rm.editorialStatus} />
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-on-surface-variant">{rm.summary}</p>
                <div className="text-xs font-medium text-on-surface">
                  {rm.phases.length} Phase(s) configured
                </div>
                <Button variant="outline" size="sm" onClick={() => openModal(rm)}>
                  <Edit className="h-3.5 w-3.5" />
                  Edit Roadmap
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Preparation Roadmap' : 'Create Preparation Roadmap'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <FieldLabel htmlFor="rm-title">Roadmap Title</FieldLabel>
            <Input
              id="rm-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <FieldLabel htmlFor="rm-exam">Examination</FieldLabel>
              <Select
                id="rm-exam"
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
              <FieldLabel htmlFor="rm-weeks">Duration (Weeks)</FieldLabel>
              <Input
                id="rm-weeks"
                type="number"
                value={totalDurationWeeks}
                onChange={(e) => setTotalDurationWeeks(Number(e.target.value))}
              />
            </div>
            <div>
              <FieldLabel htmlFor="rm-stat">Status</FieldLabel>
              <Select
                id="rm-stat"
                value={editorialStatus}
                onChange={(e) =>
                  setEditorialStatus(e.target.value as EditorialStatus)
                }
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="pending_review">Pending Review</option>
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="rm-aud">Target Audience</FieldLabel>
            <Input
              id="rm-aud"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="rm-sum">Summary</FieldLabel>
            <Textarea
              id="rm-sum"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="rm-ph">
              Phases (One per line: Title | Duration | Objective 1; Objective 2)
            </FieldLabel>
            <Textarea
              id="rm-ph"
              rows={4}
              value={phasesText}
              onChange={(e) => setPhasesText(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Roadmap</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
