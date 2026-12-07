'use client';

import { Field, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { END_NODE_ID, type BuilderBinaryQuestion, type BuilderQuestion } from '../model/builder';

const DECISION_PRESETS = [
  { id: 'ya_tidak', title: 'Ya / Tidak', positive: 'Ya', negative: 'Tidak' },
  { id: 'setuju', title: 'Setuju / Tidak Setuju', positive: 'Setuju', negative: 'Tidak Setuju' },
  {
    id: 'pernah',
    title: 'Sudah Pernah / Belum Pernah',
    positive: 'Sudah Pernah',
    negative: 'Belum Pernah',
  },
  { id: 'pro_kontra', title: 'Pro / Kontra', positive: 'Pro', negative: 'Kontra' },
] as const;

interface DecisionBranchEditorProps {
  question: BuilderBinaryQuestion;
  allQuestions: BuilderQuestion[];
  targetLabel: (targetId: string) => string;
  onPatch: (patch: Partial<BuilderBinaryQuestion>) => void;
}

function detectPresetId(positiveLabel: string, negativeLabel: string): string {
  const matched = DECISION_PRESETS.find(
    (p) =>
      p.positive.toLowerCase() === positiveLabel.trim().toLowerCase() &&
      p.negative.toLowerCase() === negativeLabel.trim().toLowerCase(),
  );
  return matched ? matched.id : 'custom';
}

export function DecisionBranchEditor({
  question,
  allQuestions,
  targetLabel,
  onPatch,
}: DecisionBranchEditorProps) {
  const activePresetId = detectPresetId(question.positiveLabel, question.negativeLabel);
  const currentPresetLabel =
    DECISION_PRESETS.find((p) => p.id === activePresetId)?.title ?? 'Kustom (isi sendiri)';

  const otherQuestions = allQuestions.filter((other) => other.id !== question.id);

  return (
    <div className="flex flex-col gap-3">
      <Field>
        <FieldLabel htmlFor={`preset-${question.id}`}>Gaya Pilihan Jawaban di Drawer</FieldLabel>
        <Select
          value={activePresetId}
          onValueChange={(nextId) => {
            const preset = DECISION_PRESETS.find((p) => p.id === nextId);
            if (preset) {
              onPatch({
                positiveLabel: preset.positive,
                negativeLabel: preset.negative,
              });
            }
          }}
        >
          <SelectTrigger id={`preset-${question.id}`} className="w-full sm:max-w-xs">
            <SelectValue>{currentPresetLabel}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {DECISION_PRESETS.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.title}
              </SelectItem>
            ))}
            <SelectItem value="custom">Kustom (isi sendiri)</SelectItem>
          </SelectContent>
        </Select>
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
          <Field>
            <FieldLabel htmlFor={`pos-label-${question.id}`}>Tombol Pilihan 1 (Pro / Ya)</FieldLabel>
            <Input
              id={`pos-label-${question.id}`}
              value={question.positiveLabel}
              onChange={(e) => onPatch({ positiveLabel: e.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel>Setelah dipilih, lanjut ke</FieldLabel>
            <Select
              value={question.positiveNext}
              onValueChange={(value) => {
                if (value) onPatch({ positiveNext: value });
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue>{targetLabel(question.positiveNext)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {otherQuestions.map((other) => (
                  <SelectItem key={other.id} value={other.id}>
                    {targetLabel(other.id)}
                  </SelectItem>
                ))}
                <SelectItem value={END_NODE_ID}>Selesai (Halaman Terima Kasih)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>

        <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
          <Field>
            <FieldLabel htmlFor={`neg-label-${question.id}`}>Tombol Pilihan 2 (Kontra / Tidak)</FieldLabel>
            <Input
              id={`neg-label-${question.id}`}
              value={question.negativeLabel}
              onChange={(e) => onPatch({ negativeLabel: e.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel>Setelah dipilih, lanjut ke</FieldLabel>
            <Select
              value={question.negativeNext}
              onValueChange={(value) => {
                if (value) onPatch({ negativeNext: value });
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue>{targetLabel(question.negativeNext)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {otherQuestions.map((other) => (
                  <SelectItem key={other.id} value={other.id}>
                    {targetLabel(other.id)}
                  </SelectItem>
                ))}
                <SelectItem value={END_NODE_ID}>Selesai (Halaman Terima Kasih)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
      </div>
    </div>
  );
}
