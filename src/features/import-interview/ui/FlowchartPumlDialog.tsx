'use client';

import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  FileCode2Icon,
  SparklesIcon,
  UploadIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { triggerBlobDownload } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { Textarea } from '@/shared/ui/textarea';
import type { InterviewBuilderDraft } from '../model/builder';
import { buildPumlAiPromptEn, draftToPuml } from '../model/puml-serializer';
import { reconcilePumlToDraft } from '../model/reconcile-puml.use-case';
import { PumlReconciliationPreview } from './PumlReconciliationPreview';

interface FlowchartPumlDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draft: InterviewBuilderDraft;
  onApplyReconciledDraft: (nextDraft: InterviewBuilderDraft) => void;
}

/**
 * Bidirectional PlantUML workspace opened from Flowchart Mode:
 * lets the admin copy raw PUML or an English AI prompt with constraints,
 * then paste/upload edited PUML back through 4-stage verification and reconciliation.
 */
export function FlowchartPumlDialog({
  open,
  onOpenChange,
  draft,
  onApplyReconciledDraft,
}: FlowchartPumlDialogProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<'export' | 'import'>('export');
  const [copiedPuml, setCopiedPuml] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [importText, setImportText] = useState('');

  const pumlCode = useMemo(() => draftToPuml(draft), [draft]);
  const aiPromptEn = useMemo(() => buildPumlAiPromptEn(draft), [draft]);
  const reconciliationPlan = useMemo(
    () => reconcilePumlToDraft({ rawText: importText, currentDraft: draft }),
    [draft, importText],
  );

  async function handleCopyPuml() {
    await navigator.clipboard?.writeText(pumlCode);
    setCopiedPuml(true);
    setTimeout(() => setCopiedPuml(false), 1600);
    toast.success('Kode PlantUML tersalin ke clipboard.');
  }

  async function handleCopyAiPrompt() {
    await navigator.clipboard?.writeText(aiPromptEn);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 1600);
    toast.success('English AI Prompt & constraints tersalin ke clipboard.');
  }

  function handleDownloadPuml() {
    const cleanSlug = (draft.slug || draft.title || 'wawancara')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-');
    const blob = new Blob([pumlCode], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, `${cleanSlug || 'wawancara'}-flow.puml`);
  }

  async function handleUploadFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    setImportText(text);
  }

  function handleApplyReconciliation() {
    if (!reconciliationPlan.isReady || !reconciliationPlan.nextDraft) {
      toast.error(reconciliationPlan.errors[0] ?? 'Periksa kembali kode PlantUML terlebih dahulu.');
      return;
    }

    onApplyReconciledDraft(reconciliationPlan.nextDraft);
    const diff = reconciliationPlan.diff;
    toast.success(
      diff
        ? `Perubahan PUML diterapkan (+${diff.addedCount} baru, ~${diff.modifiedCount} diubah, -${diff.removedCount} dihapus).`
        : 'Perubahan PUML diterapkan ke draf.',
    );
    setImportText('');
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent flush className="max-h-[88vh] sm:max-w-3xl">
        <DialogHeader className="border-b border-border/60 px-4 py-3.5 pr-12 sm:px-5 sm:py-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <FileCode2Icon className="size-4 text-muted-foreground" aria-hidden="true" />
            Kode PlantUML (PUML) &amp; Impor
          </DialogTitle>
          <DialogDescription>
            Salin diagram sebagai kode PUML beserta prompt AI berbahasa Inggris, lalu tempel balik
            hasil edit untuk diverifikasi secara granular sebelum masuk ke kanvas.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(val) => {
            if (val === 'export' || val === 'import') setActiveTab(val);
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="border-b border-border/50 px-4 py-2.5 sm:px-5">
            <TabsList>
              <TabsTrigger value="export">Ekspor &amp; Prompt AI</TabsTrigger>
              <TabsTrigger value="import">Impor &amp; Perbarui Alur</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="export" className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Salin ke agen AI agar penambahan atau perubahan alur tetap patuh aturan platform.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => void handleCopyPuml()}>
                  {copiedPuml ? (
                    <CheckIcon data-icon="inline-start" aria-hidden="true" />
                  ) : (
                    <CopyIcon data-icon="inline-start" aria-hidden="true" />
                  )}
                  {copiedPuml ? 'PUML Tersalin' : 'Salin PUML'}
                </Button>

                <Button type="button" size="sm" onClick={() => void handleCopyAiPrompt()}>
                  {copiedPrompt ? (
                    <CheckIcon data-icon="inline-start" aria-hidden="true" />
                  ) : (
                    <SparklesIcon data-icon="inline-start" aria-hidden="true" />
                  )}
                  {copiedPrompt ? 'AI Prompt Copied' : 'Copy AI Prompt'}
                </Button>

                <Button type="button" variant="outline" size="sm" onClick={handleDownloadPuml}>
                  <DownloadIcon data-icon="inline-start" aria-hidden="true" />
                  Unduh .puml
                </Button>
              </div>
            </div>

            <Textarea
              readOnly
              rows={14}
              value={pumlCode}
              aria-label="Kode PlantUML wawancara"
              className="font-mono text-xs leading-relaxed"
            />
          </TabsContent>

          <TabsContent value="import" className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Tempel hasil kode PlantUML dari AI atau unggah file <code className="font-mono">.puml</code>.
              </p>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".puml,.plantuml,.txt"
                  className="sr-only"
                  onChange={(e) => void handleUploadFile(e)}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <UploadIcon data-icon="inline-start" aria-hidden="true" />
                  Unggah .puml
                </Button>
              </div>
            </div>

            <Textarea
              rows={9}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="Contoh: @startuml&#10;[*] --> p1&#10;..."
              aria-label="Tempel kode PlantUML hasil edit"
              className="font-mono text-xs leading-relaxed"
            />

            <PumlReconciliationPreview plan={reconciliationPlan} />
          </TabsContent>
        </Tabs>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
          {activeTab === 'import' ? (
            <Button
              type="button"
              disabled={!reconciliationPlan.isReady || !reconciliationPlan.diff?.hasAnyChange}
              onClick={handleApplyReconciliation}
            >
              Terapkan Perubahan PUML
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
