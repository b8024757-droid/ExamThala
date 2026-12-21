import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { adminCbtApi } from '@/services/adminCbtApi';
import { adminContentApi } from '@/services/adminContentApi';
import { publicContentApi } from '@/services/publicContentApi';
import type { NormalizedAdminQuestion } from '@/services/cbtMappers';
import { ApiError } from '@/services/apiClient';
import { PERMISSIONS, hasAnyPermission } from '@/utils/rbac';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import { FieldValidationBanner } from '@/components/shared/AsyncStateBanner';
import type {
  AnswerOptionDto,
  QuestionDifficulty,
  QuestionLanguage,
  QuestionMediaAttachmentDto,
  QuestionVerificationStatus,
} from '@/types/cbtApi';

interface ExamOption {
  id: string;
  label: string;
}

interface ManualQuestionModalProps {
  open: boolean;
  onClose: () => void;
  editingQuestion?: NormalizedAdminQuestion | null;
  defaultExaminationId?: string;
  onSaved?: (question: NormalizedAdminQuestion) => void;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

function makeBlankOptions(): AnswerOptionDto[] {
  const stamp = Date.now();
  return [
    { id: `opt-${stamp}-a`, label: 'A', textEn: '', textTa: '' },
    { id: `opt-${stamp}-b`, label: 'B', textEn: '', textTa: '' },
    { id: `opt-${stamp}-c`, label: 'C', textEn: '', textTa: '' },
    { id: `opt-${stamp}-d`, label: 'D', textEn: '', textTa: '' },
  ];
}

export function ManualQuestionModal({
  open,
  onClose,
  editingQuestion,
  defaultExaminationId,
  onSaved,
}: ManualQuestionModalProps) {
  const { user } = useAuth();
  const canReadAdminExams = hasAnyPermission(user, [
    PERMISSIONS.EXAMS_WRITE,
    PERMISSIONS.APPROVALS_MANAGE,
  ]);

  const [examOptions, setExamOptions] = useState<ExamOption[]>([]);
  const [examinationId, setExaminationId] = useState(defaultExaminationId || '');
  const [subject, setSubject] = useState('Indian Polity');
  const [topic, setTopic] = useState('General Concepts');
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>('moderate');
  const [language, setLanguage] = useState<QuestionLanguage>('bilingual');
  const [marks, setMarks] = useState(1.5);
  const [negativeMarks, setNegativeMarks] = useState(0);
  const [textEn, setTextEn] = useState('');
  const [textTa, setTextTa] = useState('');
  const [explanationEn, setExplanationEn] = useState('');
  const [explanationTa, setExplanationTa] = useState('');
  const [mediaType, setMediaType] = useState<'' | 'image' | 'diagram' | 'math' | 'table'>('');
  const [mediaLabel, setMediaLabel] = useState('');
  const [mediaContent, setMediaContent] = useState('');
  const [options, setOptions] = useState<AnswerOptionDto[]>(makeBlankOptions);
  const [correctOptionId, setCorrectOptionId] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] =
    useState<QuestionVerificationStatus>('verified');
  const [saving, setSaving] = useState(false);
  const [errorObj, setErrorObj] = useState<ApiError | Error | null>(null);

  // Load authorized examination lookup (never call /admin/examinations without permission).
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const loadExams = async () => {
      try {
        if (canReadAdminExams) {
          const res = await adminContentApi.listExaminations(
            { size: 100 },
            { signal: controller.signal }
          );
          if (controller.signal.aborted) return;
          const opts = res.content.map((e) => ({
            id: e.id,
            label: `${e.shortCode} — ${e.title}`,
          }));
          setExamOptions(opts);
          if (!editingQuestion && !defaultExaminationId && opts[0]) {
            setExaminationId((prev) => prev || opts[0].id);
          }
        } else {
          const res = await publicContentApi.getExaminations(
            { size: 100 },
            { signal: controller.signal }
          );
          if (controller.signal.aborted) return;
          const opts = res.content.map((e) => ({
            id: e.id,
            label: `${e.shortCode} — ${e.title}`,
          }));
          setExamOptions(opts);
          if (!editingQuestion && !defaultExaminationId && opts[0]) {
            setExaminationId((prev) => prev || opts[0].id);
          }
        }
      } catch {
        // Fallback silently to manual UUID input if lookup is unavailable.
      }
    };
    void loadExams();
    return () => controller.abort();
  }, [open, canReadAdminExams, editingQuestion, defaultExaminationId]);

  useEffect(() => {
    if (!open) return;
    setErrorObj(null);
    if (editingQuestion) {
      setExaminationId(editingQuestion.examinationId || '');
      setSubject(editingQuestion.subject);
      setTopic(editingQuestion.topic || '');
      setDifficulty(editingQuestion.difficulty);
      setLanguage(editingQuestion.language);
      setMarks(editingQuestion.marks);
      setNegativeMarks(editingQuestion.negativeMarks);
      setTextEn(editingQuestion.textEn);
      setTextTa(editingQuestion.textTa || '');
      setExplanationEn(editingQuestion.explanationEn || '');
      setExplanationTa(editingQuestion.explanationTa || '');
      setMediaType(editingQuestion.media?.type || '');
      setMediaLabel(editingQuestion.media?.label || '');
      setMediaContent(editingQuestion.media?.content || '');
      setOptions(
        editingQuestion.options.length >= 2
          ? editingQuestion.options.map((o) => ({ ...o, textTa: o.textTa ?? '' }))
          : makeBlankOptions()
      );
      setCorrectOptionId(editingQuestion.correctOptionId ?? null);
      setVerificationStatus(editingQuestion.verificationStatus || 'verified');
    } else {
      setExaminationId(defaultExaminationId || '');
      setSubject('Indian Polity');
      setTopic('General Concepts');
      setDifficulty('moderate');
      setLanguage('bilingual');
      setMarks(1.5);
      setNegativeMarks(0);
      setTextEn('');
      setTextTa('');
      setExplanationEn('');
      setExplanationTa('');
      setMediaType('');
      setMediaLabel('');
      setMediaContent('');
      setOptions(makeBlankOptions());
      setCorrectOptionId(null);
      setVerificationStatus('verified');
    }
  }, [open, editingQuestion, defaultExaminationId]);

  const updateOption = (idx: number, field: 'textEn' | 'textTa', value: string) => {
    setOptions((prev) => prev.map((opt, i) => (i === idx ? { ...opt, [field]: value } : opt)));
  };

  const addOption = () => {
    if (options.length >= 6) return;
    const label = OPTION_LABELS[options.length] || String(options.length + 1);
    setOptions((prev) => [
      ...prev,
      { id: `opt-${Date.now()}-${label.toLowerCase()}`, label, textEn: '', textTa: '' },
    ]);
  };

  const removeOption = (idx: number) => {
    if (options.length <= 2) return;
    const removed = options[idx];
    const next = options
      .filter((_, i) => i !== idx)
      .map((o, i) => ({ ...o, label: OPTION_LABELS[i] || String(i + 1) }));
    setOptions(next);
    if (removed && correctOptionId === removed.id) {
      setCorrectOptionId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setErrorObj(null);

    if (textEn.trim().length < 8) {
      setErrorObj(new Error('Question text in English must be at least 8 characters.'));
      return;
    }

    const nonEmpty = options.filter((o) => o.textEn.trim().length > 0);
    if (nonEmpty.length < 2 || nonEmpty.length > 6) {
      setErrorObj(new Error('Provide between 2 and 6 non-empty answer options.'));
      return;
    }

    if (
      verificationStatus === 'verified' &&
      (!correctOptionId || !nonEmpty.some((o) => o.id === correctOptionId))
    ) {
      setErrorObj(
        new Error('Correct answer selection is mandatory when saving a question as verified.')
      );
      return;
    }

    const media: QuestionMediaAttachmentDto | null =
      mediaType && mediaLabel.trim() && mediaContent.trim()
        ? {
            type: mediaType,
            label: mediaLabel.trim(),
            content: mediaContent.trim(),
            tableHeaders: editingQuestion?.media?.tableHeaders ?? null,
            tableRows: editingQuestion?.media?.tableRows ?? null,
          }
        : null;

    const payload = {
      examinationId: examinationId.trim() || null,
      subject: subject.trim(),
      topic: topic.trim() || null,
      difficulty,
      language,
      source: editingQuestion?.source || 'manual',
      verificationStatus,
      textEn: textEn.trim(),
      textTa: textTa.trim() || null,
      options: nonEmpty.map((o, idx) => ({
        id: o.id,
        label: OPTION_LABELS[idx] || o.label,
        textEn: o.textEn.trim(),
        textTa: o.textTa?.trim() || null,
      })),
      correctOptionId:
        correctOptionId && nonEmpty.some((o) => o.id === correctOptionId)
          ? correctOptionId
          : null,
      explanationEn: explanationEn.trim() || null,
      explanationTa: explanationTa.trim() || null,
      marks: Math.max(0.01, Number(marks) || 1),
      negativeMarks: Math.max(0, Number(negativeMarks) || 0),
      media,
    };

    setSaving(true);
    try {
      const saved = editingQuestion
        ? await adminCbtApi.updateQuestion(editingQuestion.id, payload)
        : await adminCbtApi.createQuestion(payload);
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setErrorObj(err instanceof Error ? err : new Error('Could not save question.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      title={editingQuestion ? 'Manual Question Editor' : 'Add Verified Question Manually'}
      description="Bilingual English & Tamil question authoring persisted to the Spring Boot question bank."
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <FieldValidationBanner error={errorObj} />

        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <FieldLabel htmlFor="mq-exam">Examination</FieldLabel>
            {examOptions.length > 0 ? (
              <Select
                id="mq-exam"
                value={examinationId}
                onChange={(e) => setExaminationId(e.target.value)}
              >
                <option value="">General / Unlinked</option>
                {examOptions.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.label}
                  </option>
                ))}
              </Select>
            ) : (
              <Input
                id="mq-exam"
                value={examinationId}
                onChange={(e) => setExaminationId(e.target.value)}
                placeholder="Exam UUID (optional)"
              />
            )}
          </div>
          <div>
            <FieldLabel htmlFor="mq-sub">Subject</FieldLabel>
            <Input
              id="mq-sub"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="mq-top">Topic</FieldLabel>
            <Input
              id="mq-top"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="mq-diff">Difficulty</FieldLabel>
            <Select
              id="mq-diff"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty)}
            >
              <option value="easy">Easy</option>
              <option value="moderate">Moderate</option>
              <option value="hard">Hard</option>
            </Select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="mq-en">Question Stem (English)</FieldLabel>
            <Textarea
              id="mq-en"
              required
              rows={3}
              value={textEn}
              onChange={(e) => setTextEn(e.target.value)}
              placeholder="Enter complete question stem (min 8 chars)..."
            />
          </div>
          <div>
            <FieldLabel htmlFor="mq-ta">Question Stem (Tamil — Optional)</FieldLabel>
            <Textarea
              id="mq-ta"
              rows={3}
              className="font-tamil"
              value={textTa}
              onChange={(e) => setTextTa(e.target.value)}
              placeholder="தமிழ் கேள்வி..."
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <FieldLabel className="mb-0">
              Answer Options ({options.length}/6 — Select Correct Answer Radio)
            </FieldLabel>
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-medium text-primary">
                {correctOptionId ? (
                  <span className="inline-flex items-center gap-1 text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Correct option assigned
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-warning">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Select correct option for verification
                  </span>
                )}
              </span>
              {options.length < 6 && (
                <Button type="button" variant="outline" size="sm" onClick={addOption}>
                  <Plus className="h-3 w-3" />
                  Add Option
                </Button>
              )}
            </div>
          </div>

          {options.map((opt, idx) => (
            <div
              key={opt.id}
              className={`grid items-center gap-2 rounded-xl border p-3 sm:grid-cols-12 ${
                correctOptionId === opt.id
                  ? 'border-success bg-success-container/35'
                  : 'border-outline-variant bg-surface-container-low/50'
              }`}
            >
              <div className="flex items-center gap-2 sm:col-span-2">
                <input
                  type="radio"
                  name="mq-correct-option"
                  checked={correctOptionId === opt.id}
                  onChange={() => setCorrectOptionId(opt.id)}
                  aria-label={`Mark Option ${opt.label} as correct`}
                  className="h-4 w-4 accent-primary cursor-pointer"
                />
                <span className="text-xs font-bold">Option {opt.label}</span>
              </div>
              <div className="sm:col-span-4">
                <Input
                  value={opt.textEn}
                  onChange={(e) => updateOption(idx, 'textEn', e.target.value)}
                  placeholder={`Option ${opt.label} (English)`}
                />
              </div>
              <div className="sm:col-span-5">
                <Input
                  className="font-tamil"
                  value={opt.textTa || ''}
                  onChange={(e) => updateOption(idx, 'textTa', e.target.value)}
                  placeholder={`Option ${opt.label} (Tamil optional)`}
                />
              </div>
              <div className="flex justify-end sm:col-span-1">
                {options.length > 2 && (
                  <button
                    type="button"
                    aria-label={`Remove option ${opt.label}`}
                    onClick={() => removeOption(idx)}
                    className="rounded p-1 text-outline hover:text-error cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <FieldLabel htmlFor="mq-marks">Marks</FieldLabel>
            <Input
              id="mq-marks"
              type="number"
              step="0.25"
              min="0.01"
              value={marks}
              onChange={(e) => setMarks(Number(e.target.value))}
            />
          </div>
          <div>
            <FieldLabel htmlFor="mq-neg">Negative Marks</FieldLabel>
            <Input
              id="mq-neg"
              type="number"
              step="0.25"
              min="0"
              value={negativeMarks}
              onChange={(e) => setNegativeMarks(Number(e.target.value))}
            />
          </div>
          <div>
            <FieldLabel htmlFor="mq-lang">Language Support</FieldLabel>
            <Select
              id="mq-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as QuestionLanguage)}
            >
              <option value="bilingual">Bilingual (EN + TA)</option>
              <option value="en">English</option>
              <option value="ta">Tamil</option>
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="mq-verif">Verification Status</FieldLabel>
            <Select
              id="mq-verif"
              value={verificationStatus}
              onChange={(e) =>
                setVerificationStatus(e.target.value as QuestionVerificationStatus)
              }
            >
              <option value="verified">Verified</option>
              <option value="needs_review">Needs Review</option>
              <option value="missing_answer">Missing Answer</option>
              <option value="extraction_error">Extraction Error</option>
            </Select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="mq-exp">Explanation (English)</FieldLabel>
            <Textarea
              id="mq-exp"
              rows={2}
              value={explanationEn}
              onChange={(e) => setExplanationEn(e.target.value)}
              placeholder="Clarify why the selected option is correct..."
            />
          </div>
          <div>
            <FieldLabel htmlFor="mq-exp-ta">Explanation (Tamil — Optional)</FieldLabel>
            <Textarea
              id="mq-exp-ta"
              rows={2}
              className="font-tamil"
              value={explanationTa}
              onChange={(e) => setExplanationTa(e.target.value)}
              placeholder="தமிழ் விளக்கம்..."
            />
          </div>
        </div>

        <div className="rounded-xl border border-outline-variant/80 bg-surface-container-low/40 p-3.5 space-y-3">
          <div className="text-xs font-semibold text-on-surface">
            Optional Media / Reference Attachment
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Select
              aria-label="Media type"
              value={mediaType}
              onChange={(e) =>
                setMediaType(e.target.value as '' | 'image' | 'diagram' | 'math' | 'table')
              }
            >
              <option value="">None</option>
              <option value="image">Image</option>
              <option value="diagram">Diagram</option>
              <option value="math">Math Expression</option>
              <option value="table">Table</option>
            </Select>
            <Input
              aria-label="Media label"
              disabled={!mediaType}
              value={mediaLabel}
              onChange={(e) => setMediaLabel(e.target.value)}
              placeholder="Label (e.g., Table 1)"
            />
            <Input
              aria-label="Media content"
              disabled={!mediaType}
              value={mediaContent}
              onChange={(e) => setMediaContent(e.target.value)}
              placeholder="Description / formula / reference"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-outline-variant pt-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{editingQuestion ? 'Update Question' : 'Save Question'}</span>
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
