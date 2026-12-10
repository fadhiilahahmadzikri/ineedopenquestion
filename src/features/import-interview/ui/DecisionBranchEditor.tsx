'use client';

import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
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
  questionIndex?: number;
  allQuestions: BuilderQuestion[];
  targetLabel: (targetId: string) => string;
  onPatch: (patch: Partial<BuilderBinaryQuestion>) => void;
  showTargetSelectors?: boolean;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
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
  questionIndex,
  allQuestions,
  targetLabel,
  onPatch,
  showTargetSelectors = true,
  getError,
  onTouchField,
}: DecisionBranchEditorProps) {
  const pathPrefix = questionIndex !== undefined ? `questions.${questionIndex}` : undefined;
  const posLabelError = pathPrefix ? getError?.(`${pathPrefix}.positiveLabel`) : undefined;
  const posNextError = pathPrefix ? getError?.(`${pathPrefix}.positiveNext`) : undefined;
  const negLabelError = pathPrefix ? getError?.(`${pathPrefix}.negativeLabel`) : undefined;
  const negNextError = pathPrefix ? getError?.(`${pathPrefix}.negativeNext`) : undefined;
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
          <SelectTrigger id={`preset-${question.id}`} className="w-full">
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
        <div className="flex flex-col gap-3 rounded-xl bg-surface-tray p-4 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)]">
          <Field data-invalid={Boolean(posLabelError)}>
            <FieldLabel htmlFor={`pos-label-${question.id}`}>Tombol Pilihan 1 (Pro / Ya)</FieldLabel>
            <Input
              id={`pos-label-${question.id}`}
              value={question.positiveLabel}
              aria-invalid={Boolean(posLabelError) || undefined}
              onChange={(e) => onPatch({ positiveLabel: e.target.value })}
              onBlur={() => {
                if (pathPrefix) onTouchField?.(`${pathPrefix}.positiveLabel`);
              }}
            />
            <FieldError errors={posLabelError ? [{ message: posLabelError }] : undefined} />
          </Field>
          {showTargetSelectors ? (
            <Field data-invalid={Boolean(posNextError)}>
              <FieldLabel>Setelah dipilih, lanjut ke</FieldLabel>
              <Select
                value={question.positiveNext}
                onValueChange={(value) => {
                  if (value) {
                    onPatch({ positiveNext: value });
                    if (pathPrefix) onTouchField?.(`${pathPrefix}.positiveNext`);
                  }
                }}
              >
                <SelectTrigger
                  className="w-full"
                  aria-invalid={Boolean(posNextError) || undefined}
                >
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
              <FieldError errors={posNextError ? [{ message: posNextError }] : undefined} />
            </Field>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 rounded-xl bg-surface-tray p-4 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)]">
          <Field data-invalid={Boolean(negLabelError)}>
            <FieldLabel htmlFor={`neg-label-${question.id}`}>Tombol Pilihan 2 (Kontra / Tidak)</FieldLabel>
            <Input
              id={`neg-label-${question.id}`}
              value={question.negativeLabel}
              aria-invalid={Boolean(negLabelError) || undefined}
              onChange={(e) => onPatch({ negativeLabel: e.target.value })}
              onBlur={() => {
                if (pathPrefix) onTouchField?.(`${pathPrefix}.negativeLabel`);
              }}
            />
            <FieldError errors={negLabelError ? [{ message: negLabelError }] : undefined} />
          </Field>
          {showTargetSelectors ? (
            <Field data-invalid={Boolean(negNextError)}>
              <FieldLabel>Setelah dipilih, lanjut ke</FieldLabel>
              <Select
                value={question.negativeNext}
                onValueChange={(value) => {
                  if (value) {
                    onPatch({ negativeNext: value });
                    if (pathPrefix) onTouchField?.(`${pathPrefix}.negativeNext`);
                  }
                }}
              >
                <SelectTrigger
                  className="w-full"
                  aria-invalid={Boolean(negNextError) || undefined}
                >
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
              <FieldError errors={negNextError ? [{ message: negNextError }] : undefined} />
            </Field>
          ) : null}
        </div>
      </div>
    </div>
  );
}
