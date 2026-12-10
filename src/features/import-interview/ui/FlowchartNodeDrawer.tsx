'use client';

import { useState } from 'react';
import { GitBranchIcon, MicIcon, PlusIcon } from 'lucide-react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Switch } from '@/shared/ui/switch';
import { Textarea } from '@/shared/ui/textarea';
import {
  END_NODE_ID,
  formatQuestionTargetLabel,
  nextAvailableQuestionId,
  type BuilderBinaryQuestion,
  type BuilderQuestion,
} from '../model/builder';
import type { CreateVisualNodeInput } from '../model/flowchart-workspace-actions';
import { DecisionBranchEditor } from './DecisionBranchEditor';
import { QuestionAudioField } from './QuestionAudioField';

interface FlowchartNodeDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  interviewId?: string;
  locale: 'id-ID' | 'en-US';
  existingQuestions: BuilderQuestion[];
  onCreateNode: (input: CreateVisualNodeInput) => void;
}

/**
 * Centered bottom-up Drawer for visual flowchart node creation with auto ID/sequence
 * numbering, Suara/Pilihan mode selection, optional audio attachment (no selfie), and
 * reusable DecisionBranchEditor controls for editable branch choices.
 */
export function FlowchartNodeDrawer({
  open,
  onOpenChange,
  interviewId,
  locale,
  existingQuestions,
  onCreateNode,
}: FlowchartNodeDrawerProps) {
  const autoId = nextAvailableQuestionId(existingQuestions);
  const autoNumber = existingQuestions.length + 1;
  const defaultTailId = existingQuestions[existingQuestions.length - 1]?.id ?? '';

  const [prompt, setPrompt] = useState('');
  const [promptError, setPromptError] = useState<string | null>(null);
  const [mode, setMode] = useState<'open' | 'binary'>('open');
  const [needsAudio, setNeedsAudio] = useState(false);
  const [audioUrl, setAudioUrl] = useState('');
  const [audioSrt, setAudioSrt] = useState('');
  const [audioCacheKey, setAudioCacheKey] = useState('');
  const [afterNodeId, setAfterNodeId] = useState(defaultTailId);
  const [positiveLabel, setPositiveLabel] = useState('Ya');
  const [positiveNext, setPositiveNext] = useState(END_NODE_ID);
  const [negativeLabel, setNegativeLabel] = useState('Tidak');
  const [negativeNext, setNegativeNext] = useState(END_NODE_ID);

  const syntheticBinary: BuilderBinaryQuestion = {
    id: autoId,
    type: 'binary',
    prompt,
    helper: '',
    promptAudioUrl: audioUrl,
    positiveLabel,
    positiveNext,
    negativeLabel,
    negativeNext,
  };

  const resetForm = () => {
    setPrompt('');
    setPromptError(null);
    setMode('open');
    setNeedsAudio(false);
    setAudioUrl('');
    setAudioSrt('');
    setAudioCacheKey('');
    setAfterNodeId(existingQuestions[existingQuestions.length - 1]?.id ?? '');
    setPositiveLabel('Ya');
    setPositiveNext(END_NODE_ID);
    setNegativeLabel('Tidak');
    setNegativeNext(END_NODE_ID);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetForm();
    } else {
      setAfterNodeId(existingQuestions[existingQuestions.length - 1]?.id ?? '');
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      setPromptError('Teks pertanyaan wajib diisi.');
      return;
    }
    onCreateNode({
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
      ...(mode === 'binary'
        ? { positiveLabel, positiveNext, negativeLabel, negativeNext }
        : {}),
      ...(afterNodeId ? { afterNodeId } : {}),
    });
    resetForm();
  };

  return (
    <Drawer open={open} onOpenChange={handleOpenChange} swipeDirection="down" showSwipeHandle>
      <DrawerContent className="mx-auto w-full max-w-xl rounded-t-2xl border-x">
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DrawerHeader className="border-b border-border/60 pb-3">
            <div className="flex items-center gap-3">
              <SkeuomorphicShelter size="md" tone={mode === 'binary' ? 'warning' : 'sky'}>
                {autoNumber}
              </SkeuomorphicShelter>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <DrawerTitle>Tambah Node Pertanyaan</DrawerTitle>
                  <Badge variant="squircleNeutral">Otomatis · {autoId}</Badge>
                </div>
                <DrawerDescription className="text-xs">
                  Isi pertanyaan dan mode jawaban. ID &amp; penomoran dibuat otomatis.
                </DrawerDescription>
              </div>
            </div>
          </DrawerHeader>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
            <Field data-invalid={Boolean(promptError)}>
              <FieldLabel htmlFor={`new-node-prompt-${autoId}`}>Teks Pertanyaan</FieldLabel>
              <Textarea
                id={`new-node-prompt-${autoId}`}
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

            {existingQuestions.length > 0 ? (
              <Field>
                <FieldLabel>Hubungkan setelah pertanyaan</FieldLabel>
                <Select
                  value={afterNodeId || 'none'}
                  onValueChange={(val) => setAfterNodeId(val && val !== 'none' ? val : '')}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {afterNodeId
                        ? formatQuestionTargetLabel(existingQuestions, afterNodeId)
                        : 'Jangan tautkan otomatis'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {existingQuestions.map((q) => (
                      <SelectItem key={q.id} value={q.id}>
                        {formatQuestionTargetLabel(existingQuestions, q.id)}
                      </SelectItem>
                    ))}
                    <SelectItem value="none">Jangan tautkan otomatis</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            ) : null}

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

            {needsAudio ? (
              <div className="rounded-xl border border-border/60 bg-muted/20 p-3.5">
                <QuestionAudioField
                  interviewId={interviewId}
                  locale={locale}
                  questionId={autoId}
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
                  targetLabel={(tid) => formatQuestionTargetLabel(existingQuestions, tid)}
                  onPatch={(patch) => {
                    if (patch.positiveLabel !== undefined) setPositiveLabel(patch.positiveLabel);
                    if (patch.positiveNext !== undefined) setPositiveNext(patch.positiveNext);
                    if (patch.negativeLabel !== undefined) setNegativeLabel(patch.negativeLabel);
                    if (patch.negativeNext !== undefined) setNegativeNext(patch.negativeNext);
                  }}
                />
              </div>
            ) : null}
          </div>

          <DrawerFooter className="flex-row items-center justify-end gap-2 border-t border-border/60 pt-3">
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit">
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              Tambahkan ke Flowchart
            </Button>
          </DrawerFooter>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
