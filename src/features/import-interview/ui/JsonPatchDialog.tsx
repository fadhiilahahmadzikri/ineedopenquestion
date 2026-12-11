'use client';

import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { CheckIcon, CopyIcon, DownloadIcon, UploadIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { Textarea } from '@/shared/ui/textarea';
import type { InterviewBuilderDraft } from '../model/builder';
import {
  SELECTIVE_EXPORT_FIELD_LABELS,
  applyPartialJsonPatchToDraft,
  buildSelectiveInterviewJsonExport,
  type SelectiveExportFieldKey,
} from '../model/json-patch';

interface JsonPatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draft: InterviewBuilderDraft;
  onApplyDraft: (nextDraft: InterviewBuilderDraft) => void;
}

const ALL_EXPORT_FIELDS = Object.keys(
  SELECTIVE_EXPORT_FIELD_LABELS,
) as SelectiveExportFieldKey[];

function triggerJsonDownload(filename: string, text: string) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function JsonPatchDialog({
  open,
  onOpenChange,
  draft,
  onApplyDraft,
}: JsonPatchDialogProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFields, setSelectedFields] = useState<SelectiveExportFieldKey[]>([
    'promptAudioUrl',
  ]);
  const [copied, setCopied] = useState(false);
  const [patchText, setPatchText] = useState('');
  const [patchError, setPatchError] = useState<string | null>(null);

  const exportPayloadText = useMemo(() => {
    if (selectedFields.length === 0) return '{}';
    return JSON.stringify(buildSelectiveInterviewJsonExport(draft, selectedFields), null, 2);
  }, [draft, selectedFields]);

  const patchPreview = useMemo(() => {
    if (!patchText.trim()) return null;
    return applyPartialJsonPatchToDraft(draft, patchText);
  }, [draft, patchText]);

  function toggleField(field: SelectiveExportFieldKey) {
    setSelectedFields((prev) =>
      prev.includes(field) ? prev.filter((item) => item !== field) : [...prev, field],
    );
  }

  async function handleCopyExport() {
    await navigator.clipboard?.writeText(exportPayloadText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
    toast.success('JSON selektif tersalin ke clipboard.');
  }

  async function handleUploadPatchFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    setPatchText(text);
    setPatchError(null);
  }

  function handleApplyPatch() {
    const res = applyPartialJsonPatchToDraft(draft, patchText);
    if (!res.ok) {
      setPatchError(res.error);
      toast.error(res.error);
      return;
    }

    onApplyDraft(res.value.nextDraft);
    const parts: string[] = [];
    if (res.value.updatedGeneralFields.length > 0) {
      parts.push(`${res.value.updatedGeneralFields.length} field umum`);
    }
    if (res.value.updatedQuestionIds.length > 0) {
      parts.push(`${res.value.updatedQuestionIds.length} pertanyaan`);
    }
    toast.success(`Patch berhasil diterapkan (${parts.join(' & ')}).`);
    if (res.value.unmatchedIds.length > 0) {
      toast.info(`ID tidak ditemukan di draf: ${res.value.unmatchedIds.join(', ')}`);
    }
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent flush className="max-h-[88vh] sm:max-w-2xl">
        <DialogHeader className="border-b border-border/60 px-4 py-3.5 pr-12 sm:px-5 sm:py-4">
          <DialogTitle className="text-base">Ekspor Selektif &amp; Patch JSON Parsial</DialogTitle>
          <DialogDescription>
            Ambil field tertentu saja tanpa payload membengkak, atau sisipkan patch per ID
            pertanyaan (misalnya tautan audio massal) langsung ke draf.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="export" className="flex min-h-0 flex-1 flex-col">
          <div className="border-b border-border/50 px-4 py-2.5 sm:px-5">
            <TabsList>
              <TabsTrigger value="export">Ekspor Per Field</TabsTrigger>
              <TabsTrigger value="import">Terapkan Patch JSON</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="export" className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-muted-foreground">Preset cepat:</span>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setSelectedFields(['promptAudioUrl'])}
              >
                Audio Saja
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setSelectedFields(['prompt', 'helper'])}
              >
                Teks Pertanyaan
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setSelectedFields(['title', 'slug', 'description'])}
              >
                Info Umum
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setSelectedFields(ALL_EXPORT_FIELDS)}
              >
                Pilih Semua
              </Button>
            </div>

            <div className="grid gap-2 rounded-xl bg-surface-tray p-3.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)] sm:grid-cols-2">
              {ALL_EXPORT_FIELDS.map((key) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-xs hover:bg-accent/50"
                >
                  <Checkbox
                    checked={selectedFields.includes(key)}
                    onCheckedChange={() => toggleField(key)}
                  />
                  <span>{SELECTIVE_EXPORT_FIELD_LABELS[key]}</span>
                </label>
              ))}
            </div>

            <Textarea
              readOnly
              rows={9}
              value={exportPayloadText}
              aria-label="Pratinjau JSON ekspor selektif"
              className="font-mono text-xs"
            />

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={selectedFields.length === 0}
                onClick={() => void handleCopyExport()}
              >
                {copied ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
                {copied ? 'Tersalin' : 'Salin JSON'}
              </Button>
              <Button
                type="button"
                disabled={selectedFields.length === 0}
                onClick={() =>
                  triggerJsonDownload(
                    `${draft.slug || 'wawancara'}-patch-selektif.json`,
                    exportPayloadText,
                  )
                }
              >
                <DownloadIcon className="size-4" aria-hidden="true" />
                Unduh File Patch
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="import" className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Format: objek <code className="font-mono">{'{ interview?, questions? }'}</code> atau
                array <code className="font-mono">{'[{ id, promptAudioUrl, ... }]'}</code>.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(e) => void handleUploadPatchFile(e)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadIcon className="size-3.5" aria-hidden="true" />
                Unggah Patch .json
              </Button>
            </div>

            <Textarea
              rows={10}
              value={patchText}
              onChange={(e) => {
                setPatchText(e.target.value);
                setPatchError(null);
              }}
              placeholder='Contoh: [{"id": "p1", "promptAudioUrl": "https://drive.google.com/file/d/.../view"}]'
              aria-label="Tempel JSON patch parsial"
              className="font-mono text-xs"
            />

            {patchError ? (
              <Alert variant="destructive">
                <AlertDescription className="text-xs">{patchError}</AlertDescription>
              </Alert>
            ) : patchPreview ? (
              patchPreview.ok ? (
                <Alert>
                  <AlertDescription className="text-xs">
                    Siap diterapkan: {patchPreview.value.updatedGeneralFields.length} field umum,{' '}
                    {patchPreview.value.updatedQuestionIds.length} pertanyaan cocok
                    {patchPreview.value.unmatchedIds.length > 0
                      ? ` (${patchPreview.value.unmatchedIds.length} ID tidak ada di draf: ${patchPreview.value.unmatchedIds.join(', ')})`
                      : ''}.
                  </AlertDescription>
                </Alert>
              ) : (
                <Alert variant="destructive">
                  <AlertDescription className="text-xs">{patchPreview.error}</AlertDescription>
                </Alert>
              )
            ) : null}

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Batal
              </Button>
              <Button type="button" disabled={!patchText.trim()} onClick={handleApplyPatch}>
                Terapkan ke Draf
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
