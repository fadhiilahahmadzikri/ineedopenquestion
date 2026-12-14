'use client';

import { useState } from 'react';
import { FilmIcon, Link2Icon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import {
  PROMPT_MEDIA_DEFAULTS,
  PROMPT_MEDIA_KIND_LABELS,
  PROMPT_MEDIA_KINDS,
  PROMPT_MEDIA_ORIENTATION_LABELS,
  PROMPT_MEDIA_ORIENTATIONS,
  type PromptMediaKind,
  type PromptMediaOrientation,
} from '@/shared/config';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Field, FieldDescription, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { Textarea } from '@/shared/ui/textarea';
import { SettingToggleRow } from '@/shared/ui/topper-setting-rows';
import type { BuilderQuestion } from '../model/builder';
import {
  applyBatchMediaLinesToQuestions,
  applySingleMediaLinkToQuestions,
  clearMediaFromTargetQuestions,
  type BulkMediaScope,
} from '../model/bulk-media-utils';

interface BulkMediaOperationDialogProps {
  open: boolean;
  initialScope?: BulkMediaScope;
  onOpenChange: (open: boolean) => void;
  questions: readonly BuilderQuestion[];
  selectedQuestionIds: readonly string[];
  onApplyQuestions: (nextQuestions: BuilderQuestion[]) => void;
}

/**
 * Link-only bulk media dialog allowing admins to attach one shared Google Drive/HTTPS link,
 * paste multiple links line-by-line (or `id | link`), adjust landscape auto-rotate, or clear media.
 */
export function BulkMediaOperationDialog({
  open,
  initialScope = 'all',
  onOpenChange,
  questions,
  selectedQuestionIds,
  onApplyQuestions,
}: BulkMediaOperationDialogProps) {
  const [prevOpen, setPrevOpen] = useState(open);
  const [scope, setScope] = useState<BulkMediaScope>(() =>
    selectedQuestionIds.length > 0 ? initialScope : 'all',
  );
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setScope(selectedQuestionIds.length > 0 ? initialScope : 'all');
    }
  }
  const [tab, setTab] = useState<'single' | 'batch' | 'clear'>('single');
  const [singleUrl, setSingleUrl] = useState('');
  const [batchLines, setBatchLines] = useState('');
  const [kind, setKind] = useState<PromptMediaKind>(PROMPT_MEDIA_DEFAULTS.KIND);
  const [orientation, setOrientation] = useState<PromptMediaOrientation>(
    PROMPT_MEDIA_DEFAULTS.ORIENTATION,
  );
  const [autoRotate, setAutoRotate] = useState<boolean>(PROMPT_MEDIA_DEFAULTS.AUTO_ROTATE);
  const [autoPlayAfterAudio, setAutoPlayAfterAudio] = useState<boolean>(
    PROMPT_MEDIA_DEFAULTS.AUTO_PLAY_AFTER_AUDIO,
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const effectiveScope: BulkMediaScope =
    scope === 'selected' && selectedQuestionIds.length > 0 ? 'selected' : 'all';
  const targetIds =
    effectiveScope === 'selected' ? selectedQuestionIds : questions.map((q) => q.id);
  const targetWithMediaCount = questions.filter(
    (q) => targetIds.includes(q.id) && Boolean(q.promptMedia?.url),
  ).length;

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setErrorMsg(null);
    }
    onOpenChange(nextOpen);
  };

  function handleApply() {
    setErrorMsg(null);
    const options = { kind, orientation, autoRotate, autoPlayAfterAudio };

    if (tab === 'single') {
      const res = applySingleMediaLinkToQuestions({
        questions,
        targetIds,
        url: singleUrl,
        options,
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      onApplyQuestions(res.value.nextQuestions);
      toast.success(`Link media diterapkan ke ${res.value.updatedCount} pertanyaan.`);
      handleOpenChange(false);
      return;
    }

    if (tab === 'batch') {
      const res = applyBatchMediaLinesToQuestions({
        questions,
        targetIds,
        rawLines: batchLines,
        options,
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      onApplyQuestions(res.value.nextQuestions);
      toast.success(`Link media diperbarui pada ${res.value.updatedCount} pertanyaan.`);
      handleOpenChange(false);
      return;
    }

    const cleared = clearMediaFromTargetQuestions(questions, targetIds);
    if (cleared.updatedCount === 0) {
      setErrorMsg('Belum ada link media terpasang pada pertanyaan target.');
      return;
    }
    onApplyQuestions(cleared.nextQuestions);
    toast.success(`Link media dihapus dari ${cleared.updatedCount} pertanyaan.`);
    handleOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[88vh] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <FilmIcon className="size-4 text-sky-400" aria-hidden="true" />
            Atur Link Media Massal
          </DialogTitle>
          <DialogDescription>
            Tempel tautan Google Drive video/gambar atau URL HTTPS agnostik ke banyak pertanyaan sekaligus. Hanya berbasis link (tanpa upload file).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 overflow-y-auto py-1">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={effectiveScope === 'all' ? 'secondary' : 'outline'}
              size="sm"
              className="min-h-10"
              onClick={() => {
                setScope('all');
                setErrorMsg(null);
              }}
            >
              Semua ({questions.length})
            </Button>
            <Button
              type="button"
              variant={effectiveScope === 'selected' ? 'secondary' : 'outline'}
              size="sm"
              disabled={selectedQuestionIds.length === 0}
              className="min-h-10"
              onClick={() => {
                setScope('selected');
                setErrorMsg(null);
              }}
            >
              Terpilih ({selectedQuestionIds.length})
            </Button>
          </div>

          <Tabs
            value={tab}
            onValueChange={(next) => {
              setTab(next as 'single' | 'batch' | 'clear');
              setErrorMsg(null);
            }}
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="single">Satu Link</TabsTrigger>
              <TabsTrigger value="batch">Banyak Baris</TabsTrigger>
              <TabsTrigger value="clear">Hapus Media</TabsTrigger>
            </TabsList>

            <TabsContent value="single" className="space-y-3 pt-2">
              <Field>
                <FieldLabel htmlFor="bulk-media-single-url">Tautan Google Drive / Media</FieldLabel>
                <Input
                  id="bulk-media-single-url"
                  type="url"
                  placeholder="https://drive.google.com/file/d/.../view"
                  value={singleUrl}
                  onChange={(e) => {
                    setSingleUrl(e.target.value);
                    setErrorMsg(null);
                  }}
                />
                <FieldDescription>
                  Link ini akan dipasang ke seluruh {targetIds.length} pertanyaan target.
                </FieldDescription>
              </Field>
            </TabsContent>

            <TabsContent value="batch" className="space-y-3 pt-2">
              <Field>
                <FieldLabel htmlFor="bulk-media-batch-lines">
                  Daftar Link ({targetIds.length} target)
                </FieldLabel>
                <Textarea
                  id="bulk-media-batch-lines"
                  rows={5}
                  placeholder={'p1 | https://drive.google.com/file/d/ID_VIDEO_1/view\np2 | https://drive.google.com/file/d/ID_VIDEO_2/view'}
                  value={batchLines}
                  onChange={(e) => {
                    setBatchLines(e.target.value);
                    setErrorMsg(null);
                  }}
                />
                <FieldDescription>
                  Tulis 1 link per baris sesuai urutan target, atau gunakan format &quot;id_pertanyaan | link&quot;.
                </FieldDescription>
              </Field>
            </TabsContent>

            <TabsContent value="clear" className="space-y-2 pt-2">
              <p className="rounded-lg border border-border/70 bg-muted/20 p-3 text-xs leading-relaxed text-muted-foreground">
                Menghapus lampiran <span className="font-medium text-foreground">promptMedia</span> dari{' '}
                {targetWithMediaCount} pertanyaan ber-media dalam target terpilih. Audio suara, SRT, dan rute cabang tetap aman.
              </p>
            </TabsContent>
          </Tabs>

          {tab !== 'clear' ? (
            <div className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="bulk-media-kind">Jenis Media</FieldLabel>
                  <Select value={kind} onValueChange={(v) => setKind(v as PromptMediaKind)}>
                    <SelectTrigger id="bulk-media-kind">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PROMPT_MEDIA_KINDS.map((opt) => (
                        <SelectItem key={opt} value={opt}>
                          {PROMPT_MEDIA_KIND_LABELS[opt]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field>
                  <FieldLabel htmlFor="bulk-media-orient">Orientasi Video</FieldLabel>
                  <Select
                    value={orientation}
                    onValueChange={(v) => setOrientation(v as PromptMediaOrientation)}
                  >
                    <SelectTrigger id="bulk-media-orient">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PROMPT_MEDIA_ORIENTATIONS.map((opt) => (
                        <SelectItem key={opt} value={opt}>
                          {PROMPT_MEDIA_ORIENTATION_LABELS[opt]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>

              {orientation === 'landscape' ? (
                <SettingToggleRow
                  title="Auto-rotate landscape saat fullscreen"
                  description="Putar otomatis layar ponsel ke landscape saat video diputar narasumber."
                  checked={autoRotate}
                  ariaLabel="Aktifkan auto-rotate landscape massal"
                  onCheckedChange={setAutoRotate}
                />
              ) : null}

              <SettingToggleRow
                title="Putar otomatis setelah suara selesai"
                description="Buka media otomatis begitu suara pertanyaan selesai diputar."
                checked={autoPlayAfterAudio}
                ariaLabel="Aktifkan putar otomatis media massal"
                onCheckedChange={setAutoPlayAfterAudio}
              />
            </div>
          ) : null}

          {errorMsg ? (
            <Alert variant="destructive">
              <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
            </Alert>
          ) : null}
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
            Batal
          </Button>
          <Button
            type="button"
            variant={tab === 'clear' ? 'destructive' : 'default'}
            onClick={handleApply}
            className="gap-1.5"
          >
            {tab === 'clear' ? (
              <Trash2Icon className="size-4" aria-hidden="true" />
            ) : (
              <Link2Icon className="size-4" aria-hidden="true" />
            )}
            {tab === 'clear' ? 'Hapus Media Target' : 'Terapkan Link Media'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
