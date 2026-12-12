'use client';

import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { TopperSelectField, type TopperSelectOption } from '@/shared/ui/topper-select';
import { END_NODE_ID, type BuilderBinaryQuestion, type BuilderQuestion } from '../model/builder';
import type { QuestionModalFieldKey } from '../model/builder-unsaved-diff';
import { buildModalFieldTargetDomProps } from '../lib/builder-search-dom';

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

const DECISION_PRESET_OPTIONS: readonly TopperSelectOption<string>[] = [
  ...DECISION_PRESETS.map((preset) => ({
    value: preset.id,
    label: preset.title,
    description: `Tombol pilihan: "${preset.positive}" dan "${preset.negative}"`,
  })),
  {
    value: 'custom',
    label: 'Kustom (isi sendiri)',
    description: 'Gunakan teks tombol pilihan yang Anda tulis manual.',
  },
];

interface DecisionBranchEditorProps {
  question: BuilderBinaryQuestion;
  questionIndex?: number;
  allQuestions: BuilderQuestion[];
  targetLabel: (targetId: string) => string;
  onPatch: (patch: Partial<BuilderBinaryQuestion>) => void;
  highlightedFieldKey?: QuestionModalFieldKey | null;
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
  highlightedFieldKey = null,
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

  const otherQuestions = allQuestions.filter((other) => other.id !== question.id);
  const targetOptions: TopperSelectOption[] = [
    ...otherQuestions.map((other) => ({
      value: other.id,
      label: targetLabel(other.id),
    })),
    {
      value: END_NODE_ID,
      label: 'Selesai (Halaman Terima Kasih)',
      description: 'Mengakhiri wawancara dan menampilkan layar penutup.',
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <Field>
        <TopperSelectField
          id={`preset-${question.id}`}
          label="Gaya Pilihan Jawaban di Drawer"
          drawerTitle="Gaya Pilihan Jawaban"
          drawerDescription="Pilih pasangan label tombol untuk pertanyaan bercabang."
          value={activePresetId}
          options={DECISION_PRESET_OPTIONS}
          stacked
          onValueChange={(nextId) => {
            const preset = DECISION_PRESETS.find((p) => p.id === nextId);
            if (preset) {
              onPatch({
                positiveLabel: preset.positive,
                negativeLabel: preset.negative,
              });
            }
          }}
        />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-xl bg-surface-tray p-4 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)]">
          <Field
            data-invalid={Boolean(posLabelError)}
            {...buildModalFieldTargetDomProps('positiveLabel', highlightedFieldKey)}
          >
            <FieldLabel htmlFor={`pos-label-${question.id}`}>Tombol Pilihan 1 (Pro / Ya)</FieldLabel>
            <Input
              id={`pos-label-${question.id}`}
              value={question.positiveLabel}
              placeholder="Contoh: Ya / Setuju"
              aria-invalid={Boolean(posLabelError) || undefined}
              onChange={(e) => onPatch({ positiveLabel: e.target.value })}
              onBlur={() => {
                if (pathPrefix) onTouchField?.(`${pathPrefix}.positiveLabel`);
              }}
            />
            <FieldError errors={posLabelError ? [{ message: posLabelError }] : undefined} />
          </Field>
          {showTargetSelectors ? (
            <Field
              data-invalid={Boolean(posNextError)}
              {...buildModalFieldTargetDomProps('positiveNext', highlightedFieldKey)}
            >
              <FieldLabel htmlFor={`pos-next-${question.id}`}>Setelah dipilih, lanjut ke</FieldLabel>
              <TopperSelectField
                id={`pos-next-${question.id}`}
                drawerTitle="Tujuan Pilihan 1"
                drawerDescription="Pilih langkah berikutnya saat tombol pilihan 1 ditekan."
                value={question.positiveNext}
                options={targetOptions}
                placeholder={targetLabel(question.positiveNext)}
                invalid={Boolean(posNextError)}
                stacked
                onValueChange={(value) => {
                  onPatch({ positiveNext: value });
                  if (pathPrefix) onTouchField?.(`${pathPrefix}.positiveNext`);
                }}
                onBlur={() => {
                  if (pathPrefix) onTouchField?.(`${pathPrefix}.positiveNext`);
                }}
              />
              <FieldError errors={posNextError ? [{ message: posNextError }] : undefined} />
            </Field>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 rounded-xl bg-surface-tray p-4 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)]">
          <Field
            data-invalid={Boolean(negLabelError)}
            {...buildModalFieldTargetDomProps('negativeLabel', highlightedFieldKey)}
          >
            <FieldLabel htmlFor={`neg-label-${question.id}`}>Tombol Pilihan 2 (Kontra / Tidak)</FieldLabel>
            <Input
              id={`neg-label-${question.id}`}
              value={question.negativeLabel}
              placeholder="Contoh: Tidak / Kurang setuju"
              aria-invalid={Boolean(negLabelError) || undefined}
              onChange={(e) => onPatch({ negativeLabel: e.target.value })}
              onBlur={() => {
                if (pathPrefix) onTouchField?.(`${pathPrefix}.negativeLabel`);
              }}
            />
            <FieldError errors={negLabelError ? [{ message: negLabelError }] : undefined} />
          </Field>
          {showTargetSelectors ? (
            <Field
              data-invalid={Boolean(negNextError)}
              {...buildModalFieldTargetDomProps('negativeNext', highlightedFieldKey)}
            >
              <FieldLabel htmlFor={`neg-next-${question.id}`}>Setelah dipilih, lanjut ke</FieldLabel>
              <TopperSelectField
                id={`neg-next-${question.id}`}
                drawerTitle="Tujuan Pilihan 2"
                drawerDescription="Pilih langkah berikutnya saat tombol pilihan 2 ditekan."
                value={question.negativeNext}
                options={targetOptions}
                placeholder={targetLabel(question.negativeNext)}
                invalid={Boolean(negNextError)}
                stacked
                onValueChange={(value) => {
                  onPatch({ negativeNext: value });
                  if (pathPrefix) onTouchField?.(`${pathPrefix}.negativeNext`);
                }}
                onBlur={() => {
                  if (pathPrefix) onTouchField?.(`${pathPrefix}.negativeNext`);
                }}
              />
              <FieldError errors={negNextError ? [{ message: negNextError }] : undefined} />
            </Field>
          ) : null}
        </div>
      </div>
    </div>
  );
}
