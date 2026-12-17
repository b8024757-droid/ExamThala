import React, { useState } from 'react';
import { Edit, Plus, Trash2 } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import { slugify } from '@/utils/format';
import type {
  CutoffRecord,
  EditorialStatus,
  PreparationStrategy,
} from '@/types/models';

export default function StrategyCutoffManagementPage() {
  const { state, adminAdapter } = useExamThalaStore();
  const [tab, setTab] = useState<'strategies' | 'cutoffs'>('strategies');

  const [stratModal, setStratModal] = useState(false);
  const [editingStrat, setEditingStrat] = useState<PreparationStrategy | null>(null);
  const [sTitle, setSTitle] = useState('');
  const [sExamId, setSExamId] = useState('');
  const [sFocus, setSFocus] = useState('');
  const [sSummary, setSSummary] = useState('');
  const [sTactics, setSTactics] = useState('');
  const [sStatus, setSStatus] = useState<EditorialStatus>('published');

  const [cutModal, setCutModal] = useState(false);
  const [editingCut, setEditingCut] = useState<CutoffRecord | null>(null);
  const [cExamId, setCExamId] = useState('');
  const [cYear, setCYear] = useState('2025');
  const [cStage, setCStage] = useState('Prelims');
  const [cCat, setCCat] = useState('General');
  const [cMarks, setCMarks] = useState(140);
  const [cMax, setCMax] = useState(200);
  const [cNotes, setCNotes] = useState('');
  const [cStatus, setCStatus] = useState<EditorialStatus>('published');

  const openStratModal = (s?: PreparationStrategy) => {
    setEditingStrat(s || null);
    setSTitle(s?.title || '');
    setSExamId(s?.examinationId || state.examinations[0]?.id || '');
    setSFocus(s?.focusArea || 'Accuracy & Negative Marking Control');
    setSSummary(s?.summary || '');
    setSTactics(s ? s.tactics.join('\n') : '');
    setSStatus(s?.editorialStatus || 'published');
    setStratModal(true);
  };

  const handleSaveStrat = (e: React.FormEvent) => {
    e.preventDefault();
    adminAdapter.upsertStrategy({
      id: editingStrat?.id,
      slug: editingStrat?.slug || slugify(sTitle),
      examinationId: sExamId,
      title: sTitle.trim(),
      focusArea: sFocus.trim(),
      summary: sSummary.trim(),
      tactics: sTactics
        .split('\n')
        .map((t) => t.trim())
        .filter(Boolean),
      editorialStatus: sStatus,
    });
    setStratModal(false);
  };

  const openCutModal = (c?: CutoffRecord) => {
    setEditingCut(c || null);
    setCExamId(c?.examinationId || state.examinations[0]?.id || '');
    setCYear(c?.cycleYear || '2025');
    setCStage(c?.stage || 'Prelims');
    setCCat(c?.categoryLabel || 'General / UR');
    setCMarks(c?.cutoffMarks || 135);
    setCMax(c?.maxMarks || 200);
    setCNotes(c?.notes || 'Illustrative benchmark for practice planning.');
    setCStatus(c?.editorialStatus || 'published');
    setCutModal(true);
  };

  const handleSaveCut = (e: React.FormEvent) => {
    e.preventDefault();
    adminAdapter.upsertCutoff({
      id: editingCut?.id,
      examinationId: cExamId,
      cycleYear: cYear.trim(),
      stage: cStage.trim(),
      categoryLabel: cCat.trim(),
      cutoffMarks: Number(cMarks) || 0,
      maxMarks: Number(cMax) || 200,
      isIllustrative: true,
      notes: cNotes.trim(),
      editorialStatus: cStatus,
    });
    setCutModal(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          activeId={tab}
          onChange={(id) => setTab(id as 'strategies' | 'cutoffs')}
          items={[
            {
              id: 'strategies',
              label: 'Preparation Strategies',
              count: state.strategies.length,
            },
            {
              id: 'cutoffs',
              label: 'Illustrative Cutoff Records',
              count: state.cutoffs.length,
            },
          ]}
        />
        <Button
          onClick={() => (tab === 'strategies' ? openStratModal() : openCutModal())}
        >
          <Plus className="h-4 w-4" />
          {tab === 'strategies' ? 'New Strategy' : 'Add Cutoff Reference'}
        </Button>
      </div>

      {tab === 'strategies' ? (
        <div className="grid gap-4 md:grid-cols-2">
          {state.strategies.map((s) => (
            <Card key={s.id} interactive="admin">
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-primary">
                    {s.focusArea}
                  </div>
                  <CardTitle className="mt-1 text-base">{s.title}</CardTitle>
                </div>
                <EditorialStatusBadge status={s.editorialStatus} />
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-on-surface-variant">{s.summary}</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openStratModal(s)}
                >
                  <Edit className="h-3.5 w-3.5" />
                  Edit Strategy
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container-low text-xs uppercase text-outline">
                  <th className="px-4 py-3">Exam &amp; Cycle</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Illustrative Marks</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60">
                {state.cutoffs.map((c) => {
                  const exam = state.examinations.find(
                    (e) => e.id === c.examinationId
                  );
                  return (
                    <tr key={c.id} className="et-table-row">
                      <td className="px-4 py-3 font-semibold">
                        {exam?.shortCode} ({c.cycleYear})
                      </td>
                      <td className="px-4 py-3">{c.stage}</td>
                      <td className="px-4 py-3">{c.categoryLabel}</td>
                      <td className="px-4 py-3 font-bold tabular-nums text-primary">
                        {c.cutoffMarks} / {c.maxMarks}
                      </td>
                      <td className="px-4 py-3">
                        <EditorialStatusBadge status={c.editorialStatus} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openCutModal(c)}
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => adminAdapter.deleteCutoff(c.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-error" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <Dialog
        open={stratModal}
        onClose={() => setStratModal(false)}
        title={editingStrat ? 'Edit Strategy' : 'New Preparation Strategy'}
      >
        <form onSubmit={handleSaveStrat} className="space-y-4">
          <div>
            <FieldLabel htmlFor="st-title">Title</FieldLabel>
            <Input
              id="st-title"
              required
              value={sTitle}
              onChange={(e) => setSTitle(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="st-ex">Examination</FieldLabel>
              <Select
                id="st-ex"
                value={sExamId}
                onChange={(e) => setSExamId(e.target.value)}
              >
                {state.examinations.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.shortCode}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="st-stat">Status</FieldLabel>
              <Select
                id="st-stat"
                value={sStatus}
                onChange={(e) => setSStatus(e.target.value as EditorialStatus)}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="st-focus">Focus Area</FieldLabel>
            <Input
              id="st-focus"
              value={sFocus}
              onChange={(e) => setSFocus(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="st-sum">Summary</FieldLabel>
            <Textarea
              id="st-sum"
              value={sSummary}
              onChange={(e) => setSSummary(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="st-tac">Tactics (One per line)</FieldLabel>
            <Textarea
              id="st-tac"
              rows={4}
              value={sTactics}
              onChange={(e) => setSTactics(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStratModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Strategy</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={cutModal}
        onClose={() => setCutModal(false)}
        title={editingCut ? 'Edit Cutoff Record' : 'Add Illustrative Cutoff'}
      >
        <form onSubmit={handleSaveCut} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="c-ex">Examination</FieldLabel>
              <Select
                id="c-ex"
                value={cExamId}
                onChange={(e) => setCExamId(e.target.value)}
              >
                {state.examinations.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.shortCode}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="c-yr">Cycle Year</FieldLabel>
              <Input
                id="c-yr"
                value={cYear}
                onChange={(e) => setCYear(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="c-st">Stage</FieldLabel>
              <Input
                id="c-st"
                value={cStage}
                onChange={(e) => setCStage(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="c-cat">Category</FieldLabel>
              <Input
                id="c-cat"
                value={cCat}
                onChange={(e) => setCCat(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <FieldLabel htmlFor="c-m">Cutoff Marks</FieldLabel>
              <Input
                id="c-m"
                type="number"
                step="0.5"
                value={cMarks}
                onChange={(e) => setCMarks(Number(e.target.value))}
              />
            </div>
            <div>
              <FieldLabel htmlFor="c-max">Max Marks</FieldLabel>
              <Input
                id="c-max"
                type="number"
                value={cMax}
                onChange={(e) => setCMax(Number(e.target.value))}
              />
            </div>
            <div>
              <FieldLabel htmlFor="c-stat">Status</FieldLabel>
              <Select
                id="c-stat"
                value={cStatus}
                onChange={(e) => setCStatus(e.target.value as EditorialStatus)}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="c-notes">Reference Notes</FieldLabel>
            <Input
              id="c-notes"
              value={cNotes}
              onChange={(e) => setCNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCutModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Cutoff</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
