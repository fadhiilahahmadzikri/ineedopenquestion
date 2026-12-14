'use client';

import { useRef, useState } from 'react';
import { CheckIcon, GitBranchIcon, MicIcon } from 'lucide-react';
import { normalizePromptMediaConfig, type PromptMediaConfig, type SkepticismMode } from '@/entities/interview';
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
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Textarea } from '@/shared/ui/textarea';
import { SettingToggleRow } from '@/shared/ui/topper-setting-rows';
import {
  formatQuestionTargetLabel,
  type BuilderBinaryQuestion,
  type BuilderQuestion,
} from '../model/builder';
import type { CreateVisualNodeInput } from '../model/flowchart-workspace-actions';
import { DecisionBranchEditor } from './DecisionBranchEditor';
import { QuestionAudioField } from './QuestionAudioField';
import { QuestionMediaField } from './QuestionMediaField';
import { QuestionPromptSyncOffer } from './QuestionPromptSyncOffer';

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
  const [needsMedia, setNeedsMedia] = useState(
    () => Boolean(question?.promptMedia?.url.trim()),
  );
  const [mediaConfig, setMediaConfig] = useState<PromptMediaConfig | undefined>(
    () => question?.promptMedia,
  );
  const [positiveLabel, setPositiveLabel] = useState(() =>
    question?.type === 'binary' ? question.positiveLabel : 'Ya',
  );
  const [negativeLabel, setNegativeLabel] = useState(() =>
    question?.type === 'binary' ? question.negativeLabel : 'Tidak',
  );
  const promptInputRef = useRef<HTMLTextAreaElement | null>(null);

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
      promptMedia: needsMedia ? (normalizePromptMediaConfig(mediaConfig) ?? null) : null,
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
      <DrawerContent className="mx-auto w-full max-w-xl rounded-t-2xl border-x bg-background/95">
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DrawerHeader className="border-b border-border/60 bg-card px-4 pt-3 pb-3.5 sm:px-5">
            <div className="flex items-center gap-3">
              <SkeuomorphicShelter size="md" tone={mode === 'binary' ? 'warning' : 'sky'}>
                {orderNumber}
              </SkeuomorphicShelter>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <DrawerTitle>Edit Node Pertanyaan</DrawerTitle>
                  <Badge variant="squircleNeutral">Otomatis · {question.id}</Badge>
                </div>
                <DrawerDescription className="text-xs leading-4 tracking-[0.01em]">
                  Isi teks, mode jawaban, dan audio. Sambungkan panah langsung di kanvas.
                </DrawerDescription>
              </div>
            </div>
          </DrawerHeader>

          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            <GroupedSection title="Pertanyaan & Mode Jawaban">
              <GroupedList>
                <GroupedListItem className="space-y-4">
                  <Field data-invalid={Boolean(promptError)}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <FieldLabel htmlFor={`new-node-prompt-${question.id}`}>Teks Pertanyaan</FieldLabel>
                      <QuestionPromptSyncOffer
                        prompt={prompt}
                        audioUrl={needsAudio ? audioUrl : ''}
                        srt={needsAudio ? audioSrt : ''}
                        onApplyTranscript={(nextPrompt) => {
                          setPrompt(nextPrompt);
                          setPromptError(null);
                        }}
                        onKeepManual={() => {
                          requestAnimationFrame(() => promptInputRef.current?.focus());
                        }}
                      />
                    </div>
                    <Textarea
                      ref={promptInputRef}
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
                        'flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[0.375rem] px-3 text-xs font-medium ring-1 transition-[box-shadow,background-image,color]',
                        mode === 'open'
                          ? '[background-image:var(--btn-primary-bg)] text-primary-foreground ring-primary/60 shadow-[var(--shadow-clerk-btn-primary)]'
                          : '[background-image:var(--btn-outline-bg)] text-muted-foreground ring-border/75 shadow-[var(--shadow-clerk-btn-secondary)] hover:text-foreground',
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
                        'flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[0.375rem] px-3 text-xs font-medium ring-1 transition-[box-shadow,background-image,color]',
                        mode === 'binary'
                          ? '[background-image:var(--btn-primary-bg)] text-primary-foreground ring-primary/60 shadow-[var(--shadow-clerk-btn-primary)]'
                          : '[background-image:var(--btn-outline-bg)] text-muted-foreground ring-border/75 shadow-[var(--shadow-clerk-btn-secondary)] hover:text-foreground',
                      )}
                    >
                      <GitBranchIcon className="size-3.5" aria-hidden="true" />
                      Pertanyaan Pilihan
                    </button>
                  </div>
                </GroupedListItem>

                <SettingToggleRow
                  title="Butuh Audio Pertanyaan?"
                  description="Lampirkan audio narasi pertanyaan jika tersedia."
                  checked={needsAudio}
                  ariaLabel="Aktifkan audio pertanyaan"
                  onCheckedChange={setNeedsAudio}
                />

                {mode === 'open' && skepticismMode === 'per_question' ? (
                  <SettingToggleRow
                    title="Cek apakah sudah dijawab sebelumnya"
                    description="Tampilkan konfirmasi cepat setelah audio pertanyaan ini selesai diputar."
                    checked={skepticismEnabled}
                    ariaLabel="Aktifkan cek jawaban sebelumnya pada node ini"
                    onCheckedChange={setSkepticismEnabled}
                  />
                ) : null}

                {needsAudio ? (
                  <GroupedListItem>
                    <QuestionAudioField
                      interviewId={interviewId}
                      locale={locale}
                      questionId={question.id}
                      questionPrompt={prompt}
                      value={audioUrl}
                      srtValue={audioSrt}
                      cacheKeyValue={audioCacheKey}
                      onChange={(nextUrl) => {
                        setAudioUrl(nextUrl);
                        if (nextUrl.trim() !== audioUrl.trim()) {
                          setAudioSrt('');
                          setAudioCacheKey('');
                        }
                      }}
                      onSrtGenerated={(next) => {
                        setAudioSrt(next.srt);
                        if (next.cacheKey) setAudioCacheKey(next.cacheKey);
                      }}
                      onSrtChange={setAudioSrt}
                      onSyncQuestionPrompt={(nextPrompt) => {
                        setPrompt(nextPrompt);
                        setPromptError(null);
                      }}
                    />
                  </GroupedListItem>
                ) : null}

                <SettingToggleRow
                  title="Lampirkan Media Pendamping?"
                  description="Tampilkan video Google Drive atau gambar setelah pertanyaan ini."
                  checked={needsMedia}
                  ariaLabel="Aktifkan media pendamping pertanyaan"
                  onCheckedChange={setNeedsMedia}
                />

                {needsMedia ? (
                  <GroupedListItem>
                    <QuestionMediaField
                      interviewId={interviewId}
                      locale={locale}
                      questionId={question.id}
                      questionPrompt={prompt}
                      value={mediaConfig}
                      onChange={setMediaConfig}
                    />
                  </GroupedListItem>
                ) : null}
              </GroupedList>
            </GroupedSection>

            {mode === 'binary' ? (
              <GroupedSection title="Pesan & Pilihan Percabangan">
                <GroupedList>
                  <GroupedListItem>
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
                  </GroupedListItem>
                </GroupedList>
              </GroupedSection>
            ) : null}
          </div>

          <DrawerFooter className="flex-row items-center justify-end gap-2 border-t border-border/60 bg-card px-4 py-3 sm:px-5">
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
