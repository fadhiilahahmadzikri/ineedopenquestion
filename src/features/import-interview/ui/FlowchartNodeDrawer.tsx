'use client';

import { useState } from 'react';
import { CheckIcon, GitBranchIcon, MicIcon } from 'lucide-react';
import type { SkepticismMode } from '@/entities/interview';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/shared/ui/drawer';
import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Switch } from '@/shared/ui/switch';
import { Textarea } from '@/shared/ui/textarea';
import {
  formatQuestionTargetLabel,
  type BuilderBinaryQuestion,
  type BuilderQuestion,
} from '../model/builder';
import type { CreateVisualNodeInput } from '../model/flowchart-workspace-actions';
import { DecisionBranchEditor } from './DecisionBranchEditor';
import { QuestionAudioField } from './QuestionAudioField';

interface FlowchartNodeDrawerProps {
  question: BuilderQuestion | null;
  orderNumber: number;
  onDismiss: () => void;
  interviewId?: string;
  locale: 'id-ID' | 'en-US';
  skepticismMode?: SkepticismMode;
  existingQuestions: BuilderQuestion[];
  onSaveNode: (questionId: string, input: CreateVisualNodeInput) => void;
}

/**
 * Centered bottom-up Drawer bound directly to a newly spawned orphan node on the canvas.
 * Intentionally omits connection target dropdowns so users wire canvas arrows manually.
 */
export function FlowchartNodeDrawer({
  question,
  orderNumber,
  onDismiss,
  interviewId,
  locale,
  skepticismMode = 'global',
  existingQuestions,
  onSaveNode,
}: FlowchartNodeDrawerProps) {
  const [prompt, setPrompt] = useState(() => question?.prompt ?? '');
  const [promptError, setPromptError] = useState<string | null>(null);
  const [mode, setMode] = useState<'open' | 'binary'>(
    () => (question?.type === 'binary' ? 'binary' : 'open'),
  );
  const [needsAudio, setNeedsAudio] = useState(
    () => Boolean(question?.promptAudioUrl.trim()),
  );
  const [skepticismEnabled, setSkepticismEnabled] = useState(() =>
    question?.type === 'open' ? Boolean(question.skepticismEnabled) : false,
  );
  const [audioUrl, setAudioUrl] = useState(() => question?.promptAudioUrl ?? '');
  const [audioSrt, setAudioSrt] = useState(() => question?.promptAudioSrt ?? '');
  const [audioCacheKey, setAudioCacheKey] = useState(
    () => question?.promptAudioCacheKey ?? '',
  );
  const [positiveLabel, setPositiveLabel] = useState(() =>
    question?.type === 'binary' ? question.positiveLabel : 'Ya',
  );
  const [negativeLabel, setNegativeLabel] = useState(() =>
    question?.type === 'binary' ? question.negativeLabel : 'Tidak',
  );

  if (!question) return null;

  const syntheticBinary: BuilderBinaryQuestion = {
    id: question.id,
    type: 'binary',
    prompt,
    helper: question.helper,
    promptAudioUrl: audioUrl,
    positiveLabel,
    positiveNext: question.type === 'binary' ? question.positiveNext : '',
    negativeLabel,
    negativeNext: question.type === 'binary' ? question.negativeNext : '',
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      setPromptError('Teks pertanyaan wajib diisi.');
      return;
    }
    onSaveNode(question.id, {
      prompt,
      mode,
      needsAudio,
      ...(needsAudio
        ? {
            promptAudioUrl: audioUrl,
            promptAudioSrt: audioSrt,
            promptAudioCacheKey: audioCacheKey,
          }
        : {}),
      ...(mode === 'open' && skepticismMode === 'per_question'
        ? { skepticismEnabled }
        : {}),
      ...(mode === 'binary' ? { positiveLabel, negativeLabel } : {}),
    });
  };

  return (
    <Drawer
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onDismiss();
      }}
      swipeDirection="down"
      showSwipeHandle
    >
      <DrawerContent className="mx-auto w-full max-w-xl rounded-t-2xl border-x">
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DrawerHeader className="border-b border-border/60 pb-3">
            <div className="flex items-center gap-3">
              <SkeuomorphicShelter size="md" tone={mode === 'binary' ? 'warning' : 'sky'}>
                {orderNumber}
              </SkeuomorphicShelter>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <DrawerTitle>Edit Node Pertanyaan</DrawerTitle>
                  <Badge variant="squircleNeutral">Otomatis · {question.id}</Badge>
                </div>
                <DrawerDescription className="text-xs">
                  Isi teks, mode jawaban, dan audio. Sambungkan panah langsung di kanvas.
                </DrawerDescription>
              </div>
            </div>
          </DrawerHeader>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
            <Field data-invalid={Boolean(promptError)}>
              <FieldLabel htmlFor={`new-node-prompt-${question.id}`}>Teks Pertanyaan</FieldLabel>
              <Textarea
                id={`new-node-prompt-${question.id}`}
                rows={3}
                autoFocus
                placeholder="Contoh: Bagaimana pengalaman Anda selama proses pendaftaran?"
                value={prompt}
                aria-invalid={Boolean(promptError) || undefined}
                onChange={(ev) => {
                  setPrompt(ev.target.value);
                  if (promptError) setPromptError(null);
                }}
              />
              <FieldError errors={promptError ? [{ message: promptError }] : undefined} />
            </Field>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={mode === 'open'}
                onClick={() => setMode('open')}
                className={cn(
                  'flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-xs font-medium transition-colors',
                  mode === 'open'
                    ? 'border-sky-500/60 bg-sky-500/12 text-foreground'
                    : 'border-border/70 bg-card text-muted-foreground hover:text-foreground',
                )}
              >
                <MicIcon className="size-3.5" aria-hidden="true" />
                Pertanyaan Suara
              </button>
              <button
                type="button"
                aria-pressed={mode === 'binary'}
                onClick={() => setMode('binary')}
                className={cn(
                  'flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-xs font-medium transition-colors',
                  mode === 'binary'
                    ? 'border-amber-500/60 bg-amber-500/12 text-foreground'
                    : 'border-border/70 bg-card text-muted-foreground hover:text-foreground',
                )}
              >
                <GitBranchIcon className="size-3.5" aria-hidden="true" />
                Pertanyaan Pilihan
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/25 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-medium text-foreground">Butuh Audio Pertanyaan?</p>
                <p className="text-[11px] text-muted-foreground">
                  Lampirkan audio narasi pertanyaan jika tersedia.
                </p>
              </div>
              <Switch
                checked={needsAudio}
                onCheckedChange={setNeedsAudio}
                aria-label="Aktifkan audio pertanyaan"
              />
            </div>

            {mode === 'open' && skepticismMode === 'per_question' ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/25 px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-medium text-foreground">
                    Cek apakah sudah dijawab sebelumnya
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Tampilkan konfirmasi cepat setelah audio pertanyaan ini selesai diputar.
                  </p>
                </div>
                <Switch
                  checked={skepticismEnabled}
                  onCheckedChange={setSkepticismEnabled}
                  aria-label="Aktifkan cek jawaban sebelumnya pada node ini"
                />
              </div>
            ) : null}

            {needsAudio ? (
              <div className="rounded-xl border border-border/60 bg-muted/20 p-3.5">
                <QuestionAudioField
                  interviewId={interviewId}
                  locale={locale}
                  questionId={question.id}
                  questionPrompt={prompt}
                  value={audioUrl}
                  srtValue={audioSrt}
                  cacheKeyValue={audioCacheKey}
                  onChange={setAudioUrl}
                  onSrtGenerated={(next) => {
                    setAudioSrt(next.srt);
                    if (next.cacheKey) setAudioCacheKey(next.cacheKey);
                  }}
                  onSrtChange={setAudioSrt}
                />
              </div>
            ) : null}

            {mode === 'binary' ? (
              <div className="rounded-xl border border-border/60 bg-muted/20 p-3.5">
                <p className="mb-2.5 text-xs font-medium text-muted-foreground">
                  Pesan &amp; Pilihan Percabangan
                </p>
                <DecisionBranchEditor
                  question={syntheticBinary}
                  allQuestions={existingQuestions}
                  showTargetSelectors={false}
                  targetLabel={(tid) => formatQuestionTargetLabel(existingQuestions, tid)}
                  onPatch={(patch) => {
                    if (patch.positiveLabel !== undefined) setPositiveLabel(patch.positiveLabel);
                    if (patch.negativeLabel !== undefined) setNegativeLabel(patch.negativeLabel);
                  }}
                />
              </div>
            ) : null}
          </div>

          <DrawerFooter className="flex-row items-center justify-end gap-2 border-t border-border/60 pt-3">
            <Button type="button" variant="outline" onClick={onDismiss}>
              Tutup
            </Button>
            <Button type="submit">
              <CheckIcon data-icon="inline-start" aria-hidden="true" />
              Simpan Node
            </Button>
          </DrawerFooter>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
