import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import type {
  AnswerOption,
  DifficultyLevel,
  LanguageSupport,
  Question,
} from '@/types/models';

interface ManualQuestionModalProps {
  open: boolean;
  onClose: () => void;
  editingQuestion?: Question | null;
  defaultExaminationId?: string;
  onSaved?: (question: Question) => void;
}

export function ManualQuestionModal({
  open,
  onClose,
  editingQuestion,
  defaultExaminationId,
  onSaved,
}: ManualQuestionModalProps) {
  const { state, adminAdapter } = useExamThalaStore();

  const [examinationId, setExaminationId] = useState(
    defaultExaminationId || state.examinations[0]?.id || ''
  );
  const [subject, setSubject] = useState('Indian Polity');
  const [topic, setTopic] = useState('Constitutional Framework');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('moderate');
  const [language, setLanguage] = useState<LanguageSupport>('bilingual');
  const [marks, setMarks] = useState(1.5);
  const [negativeMarks, setNegativeMarks] = useState(0);
  const [textEn, setTextEn] = useState('');
  const [textTa, setTextTa] = useState('');
  const [explanationEn, setExplanationEn] = useState('');
  const [options, setOptions] = useState<AnswerOption[]>([
    { id: 'opt-a', label: 'A', textEn: '', textTa: '' },
    { id: 'opt-b', label: 'B', textEn: '', textTa: '' },
    { id: 'opt-c', label: 'C', textEn: '', textTa: '' },
    { id: 'opt-d', label: 'D', textEn: '', textTa: '' },
  ]);
  const [correctOptionId, setCorrectOptionId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (editingQuestion) {
      setExaminationId(editingQuestion.examinationId);
      setSubject(editingQuestion.subject);
      setTopic(editingQuestion.topic);
      setDifficulty(editingQuestion.difficulty);
      setLanguage(editingQuestion.language);
      setMarks(editingQuestion.marks);
      setNegativeMarks(editingQuestion.negativeMarks);
      setTextEn(editingQuestion.textEn);
      setTextTa(editingQuestion.textTa || '');
      setExplanationEn(editingQuestion.explanationEn || '');
      setOptions(editingQuestion.options.map((o) => ({ ...o })));
      setCorrectOptionId(editingQuestion.correctOptionId);
    } else {
      setExaminationId(defaultExaminationId || state.examinations[0]?.id || '');
      setSubject('Indian Polity');
      setTopic('General Concepts');
      setDifficulty('moderate');
      setLanguage('bilingual');
      setMarks(1.5);
      setNegativeMarks(0);
      setTextEn('');
      setTextTa('');
      setExplanationEn('');
      setOptions([
        { id: `opt-${Date.now()}-a`, label: 'A', textEn: '', textTa: '' },
        { id: `opt-${Date.now()}-b`, label: 'B', textEn: '', textTa: '' },
        { id: `opt-${Date.now()}-c`, label: 'C', textEn: '', textTa: '' },
        { id: `opt-${Date.now()}-d`, label: 'D', textEn: '', textTa: '' },
      ]);
      setCorrectOptionId(null);
    }
  }, [open, editingQuestion, defaultExaminationId, state.examinations]);

  const updateOption = (
    idx: number,
    field: 'textEn' | 'textTa',
    value: string
  ) => {
    setOptions((prev) =>
      prev.map((opt, i) => (i === idx ? { ...opt, [field]: value } : opt))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (textEn.trim().length < 8) {
      setErrorMsg('Question text in English must be at least 8 characters.');
      return;
    }

    const nonEmpty = options.filter((o) => o.textEn.trim().length > 0);
    if (nonEmpty.length < 2) {
      setErrorMsg('Provide at least 2 non-empty answer options.');
      return;
    }

    if (!correctOptionId || !nonEmpty.some((o) => o.id === correctOptionId)) {
      setErrorMsg(
        'Correct answer selection is mandatory before saving as verified.'
      );
      return;
    }

    const res = adminAdapter.upsertQuestion({
      id: editingQuestion?.id,
      examinationId,
      subject: subject.trim(),
      topic: topic.trim(),
      difficulty,
      language,
      source: editingQuestion?.source || 'manual',
      pdfImportJobId: editingQuestion?.pdfImportJobId || null,
      sourcePageNumber: editingQuestion?.sourcePageNumber || null,
      textEn: textEn.trim(),
      textTa: textTa.trim() || null,
      options: nonEmpty.map((o, idx) => ({
        ...o,
        label: ['A', 'B', 'C', 'D', 'E'][idx] || o.label,
        textEn: o.textEn.trim(),
        textTa: o.textTa?.trim() || null,
      })),
      correctOptionId,
      explanationEn: explanationEn.trim() || null,
      explanationTa: editingQuestion?.explanationTa || null,
      marks: Number(marks) || 1,
      negativeMarks: Number(negativeMarks) || 0,
      media: editingQuestion?.media || null,
      verificationStatus: 'verified',
      duplicateSimilarityPercent: null,
      extractionWarning: null,
      isArchived: editingQuestion?.isArchived ?? false,
    });

    if (!res.ok) {
      setErrorMsg(res.error || 'Could not save question.');
      return;
    }

    if (res.question && onSaved) {
      onSaved(res.question);
    }
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        editingQuestion
          ? 'Manual Question Editor'
          : 'Add Verified Question Manually'
      }
      description="Bilingual English & Tamil question authoring. Selecting the correct option is mandatory before verification."
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-error bg-error-container p-3 text-xs text-on-error-container">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <FieldLabel htmlFor="mq-exam">Examination</FieldLabel>
            <Select
              id="mq-exam"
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
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="mq-diff">Difficulty</FieldLabel>
            <Select
              id="mq-diff"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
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
              placeholder="Enter complete question stem..."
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
          <div className="flex items-center justify-between">
            <FieldLabel className="mb-0">
              Answer Options (Select Correct Answer Radio)
            </FieldLabel>
            <span className="text-[11px] font-medium text-primary">
              {correctOptionId ? (
                <span className="inline-flex items-center gap-1 text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Correct option assigned
                </span>
              ) : (
                'Mandatory: select one correct option'
              )}
            </span>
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
              <div className="sm:col-span-5">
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
            </div>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <FieldLabel htmlFor="mq-marks">Marks</FieldLabel>
            <Input
              id="mq-marks"
              type="number"
              step="0.5"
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
              onChange={(e) => setLanguage(e.target.value as LanguageSupport)}
            >
              <option value="bilingual">Bilingual (EN + TA)</option>
              <option value="en">English</option>
              <option value="ta">Tamil</option>
            </Select>
          </div>
        </div>

        <div>
          <FieldLabel htmlFor="mq-exp">Answer Explanation (Shown After Submission)</FieldLabel>
          <Textarea
            id="mq-exp"
            rows={2}
            value={explanationEn}
            onChange={(e) => setExplanationEn(e.target.value)}
            placeholder="Clarify why the selected option is correct..."
          />
        </div>

        <div className="flex justify-end gap-3 border-t border-outline-variant pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save Verified Question</Button>
        </div>
      </form>
    </Dialog>
  );
}
