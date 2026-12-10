'use client';

import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  CheckCircle2Icon,
  FileCode2Icon,
  MoreVerticalIcon,
  RotateCcwIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
  UploadCloudIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { type InterviewDefinition } from '@/entities/interview';
import { useIsMobile } from '@/shared/lib/hooks';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/shared/ui/accordion';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { DialogFooter } from '@/shared/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import type { InterviewBuilderDraft } from '../model/builder';
import { evaluateImportCodeInput, type ImportParseState } from '../model/import-code-parser';
import { ImportLogsAccordion } from './ImportLogsAccordion';
import { JsonManualPasteDialog } from './JsonManualPasteDialog';
import { JsonPatchDialog } from './JsonPatchDialog';
import { JsonTemplateMenuItems, JsonTemplatePopover } from './JsonTemplatePopover';
import { PumlReconciliationPreview } from './PumlReconciliationPreview';

interface JsonDropzoneImporterProps {
  currentDraft?: InterviewBuilderDraft;
  embedded?: boolean;
  submitting: boolean;
  onLoadToVisual: (def: InterviewDefinition) => void;
  onApplyPartialPatch?: (nextDraft: InterviewBuilderDraft) => void;
  onDismiss?: () => void;
}

/**
 * Unified bulk import and partial JSON/PUML patch modal body. Always initializes with a clean
 * dropzone, folds secondary actions into a Morpher dropdown on mobile, and keeps post-drop
 * focus solely on loading/applying or clearing the uploaded payload.
 */
export function JsonDropzoneImporter({
  currentDraft,
  embedded = false,
  submitting,
  onLoadToVisual,
  onApplyPartialPatch,
  onDismiss,
}: JsonDropzoneImporterProps) {
  const isMobile = useIsMobile();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dropzoneOpen, setDropzoneOpen] = useState(true);
  const [manualText, setManualText] = useState('');
  const [manualOpen, setManualOpen] = useState(false);
  const [patchDialogOpen, setPatchDialogOpen] = useState(false);
  const [parseState, setParseState] = useState<ImportParseState>({ status: 'empty' });

  const canPartialPatch = Boolean(currentDraft && onApplyPartialPatch);

  function evaluateText(text: string, fileName?: string): boolean {
    const nextState = evaluateImportCodeInput(text, currentDraft, fileName);
    setParseState(nextState);
    if (nextState.status === 'error') {
      toast.error(nextState.issues[0] ?? nextState.title);
      return false;
    }
    setDropzoneOpen(false);
    if (nextState.status === 'valid-patch') {
      toast.success(
        `Patch siap: ${nextState.summary.updatedQuestionIds.length} pertanyaan dapat diterapkan.`,
      );
      return true;
    }
    if (nextState.status === 'valid-puml') {
      toast.success('PlantUML valid dan siap diterapkan ke draf.');
      return true;
    }
    if (nextState.status === 'valid-full') {
      toast.success('JSON valid dan siap dimuat ke draf formulir.');
      return true;
    }
    return false;
  }

  async function processFile(file: File) {
    const lowerName = file.name.toLowerCase();
    const supportedExt =
      lowerName.endsWith('.json') ||
      lowerName.endsWith('.puml') ||
      lowerName.endsWith('.plantuml') ||
      file.type === 'application/json';
    if (!supportedExt) {
      toast.error('Jenis file tidak didukung. Unggah file .json atau .puml.');
      setParseState({
        status: 'error',
        title: 'Jenis file tidak didukung.',
        issues: ['Unggah file berekstensi .json atau .puml / .plantuml.'],
      });
      return;
    }

    const text = await file.text();
    setManualText(text);
    evaluateText(text, file.name);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
    e.target.value = '';
  }

  function handleDrop(e: DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) void processFile(file);
  }

  function clearLoadedPayload() {
    setManualText('');
    setParseState({ status: 'empty' });
    setDropzoneOpen(true);
  }

  const actionControls = isMobile ? (
    <div className="flex items-center justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="default"
              className="h-11 gap-2"
              aria-label="Opsi impor, patch & template"
            />
          }
        >
          <MoreVerticalIcon className="size-4" aria-hidden="true" />
          <span>Opsi &amp; Template</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72">
          {canPartialPatch ? (
            <DropdownMenuItem onClick={() => setPatchDialogOpen(true)}>
              <SlidersHorizontalIcon aria-hidden="true" />
              Ekspor / Patch Field
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onClick={() => setManualOpen(true)}>
            <FileCode2Icon aria-hidden="true" />
            Tempel Kode Manual
          </DropdownMenuItem>
          <JsonTemplateMenuItems
            currentDraft={currentDraft}
            onActionComplete={() => setDropzoneOpen(false)}
          />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  ) : (
    <div className="flex flex-wrap items-center gap-2">
      {canPartialPatch ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setPatchDialogOpen(true)}
        >
          <SlidersHorizontalIcon data-icon="inline-start" aria-hidden="true" />
          Ekspor / Patch Field
        </Button>
      ) : null}

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setManualOpen(true)}
      >
        <FileCode2Icon data-icon="inline-start" aria-hidden="true" />
        Tempel Kode Manual
      </Button>

      <JsonTemplatePopover
        currentDraft={currentDraft}
        onActionComplete={() => setDropzoneOpen(false)}
      />
    </div>
  );

  const isPayloadReady =
    parseState.status === 'valid-full' ||
    parseState.status === 'valid-patch' ||
    parseState.status === 'valid-puml';

  const primaryCtaButton =
    parseState.status === 'valid-full' ? (
      <Button
        type="button"
        size="sm"
        disabled={submitting}
        onClick={() => onLoadToVisual(parseState.definition)}
        className="max-md:h-10"
      >
        <FileCode2Icon data-icon="inline-start" aria-hidden="true" />
        Muat ke Draf Editor
      </Button>
    ) : parseState.status === 'valid-patch' && onApplyPartialPatch ? (
      <Button
        type="button"
        size="sm"
        disabled={submitting}
        onClick={() => {
          onApplyPartialPatch(parseState.summary.nextDraft);
          toast.success('Patch berhasil diterapkan ke draf.');
        }}
        className="max-md:h-10"
      >
        <SlidersHorizontalIcon data-icon="inline-start" aria-hidden="true" />
        Terapkan Patch ke Draf
      </Button>
    ) : parseState.status === 'valid-puml' ? (
      onApplyPartialPatch && parseState.plan.nextDraft ? (
        <Button
          type="button"
          size="sm"
          disabled={submitting || !parseState.plan.diff?.hasAnyChange}
          onClick={() => {
            if (!parseState.plan.nextDraft) return;
            onApplyPartialPatch(parseState.plan.nextDraft);
            toast.success('Perubahan PlantUML berhasil diterapkan ke draf.');
          }}
          className="max-md:h-10"
        >
          <SlidersHorizontalIcon data-icon="inline-start" aria-hidden="true" />
          Terapkan Perubahan PUML
        </Button>
      ) : parseState.plan.nextDefinition ? (
        <Button
          type="button"
          size="sm"
          disabled={submitting}
          onClick={() => {
            if (parseState.plan.nextDefinition) {
              onLoadToVisual(parseState.plan.nextDefinition);
            }
          }}
          className="max-md:h-10"
        >
          <FileCode2Icon data-icon="inline-start" aria-hidden="true" />
          Muat ke Draf Editor
        </Button>
      ) : null
    ) : null;

  const dropzoneAndResult = (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.puml,.plantuml,application/json,text/plain"
        className="sr-only"
        onChange={handleFileChange}
      />

      <Accordion
        value={dropzoneOpen ? ['dropzone'] : []}
        onValueChange={(next) => setDropzoneOpen(next.includes('dropzone'))}
      >
        <AccordionItem
          value="dropzone"
          className="rounded-xl border border-border/75 bg-muted/15 px-3"
        >
          <AccordionTrigger className="py-2.5 text-xs hover:no-underline">
            <span className="flex items-center gap-2">
              <UploadCloudIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span className="font-semibold text-foreground">
                {dropzoneOpen ? 'Area Unggah File (.json / .puml)' : 'Unggah File Baru (.json / .puml)'}
              </span>
            </span>
          </AccordionTrigger>
          <AccordionContent className="pb-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={`flex min-h-36 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-7 text-center transition-colors ${
                dragging
                  ? 'border-primary bg-accent/50'
                  : 'border-border bg-muted/20 hover:border-foreground/40 hover:bg-muted/35'
              }`}
            >
              <UploadCloudIcon className="size-7 text-muted-foreground" aria-hidden="true" />
              <span className="text-sm font-medium text-foreground">
                Jatuhkan file .json atau .puml di sini, atau klik untuk memilih
              </span>
              <span className="text-xs text-muted-foreground">
                Mendukung definisi JSON penuh, patch parsial per ID, dan kode PlantUML (.puml)
              </span>
            </button>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      {!dropzoneOpen && !isPayloadReady && parseState.status !== 'error' ? (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-tray px-4 py-2.5 text-xs ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)]">
          <span className="text-muted-foreground">
            Template siap. Buka area unggah lagi jika ingin memuat file atau mengulang proses.
          </span>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => setDropzoneOpen(true)}
          >
            <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
            Buka Area Unggah
          </Button>
        </div>
      ) : null}

      {parseState.status === 'error' ? (
        parseState.pumlPlan ? (
          <PumlReconciliationPreview plan={parseState.pumlPlan} />
        ) : (
          <ImportLogsAccordion
            errors={[parseState.title, ...parseState.issues]}
            defaultOpen
          />
        )
      ) : null}

      {isPayloadReady ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-tray px-4 py-3 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)]">
            <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
              <CheckCircle2Icon className="size-4 shrink-0 text-emerald-400" aria-hidden="true" />
              {parseState.fileName ? (
                <Badge variant="squircleNeutral">{parseState.fileName}</Badge>
              ) : null}
              {parseState.status === 'valid-full' ? (
                <span className="text-muted-foreground">
                  Siap dimuat ({parseState.definition.questions.filter((q) => q.type !== 'end').length}{' '}
                  pertanyaan{parseState.warnings.length > 0 ? `, ${parseState.warnings.length} catatan` : ''})
                </span>
              ) : parseState.status === 'valid-patch' ? (
                <span className="text-muted-foreground">
                  Patch siap ({parseState.summary.updatedQuestionIds.length} pertanyaan,{' '}
                  {parseState.summary.updatedGeneralFields.length} field umum)
                </span>
              ) : (
                <span className="text-muted-foreground">
                  PUML siap ({parseState.plan.nextDraft?.questions.length ?? 0} pertanyaan tervalidasi)
                </span>
              )}
            </div>

            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setDropzoneOpen((prev) => !prev)}
            >
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {dropzoneOpen ? 'Tutup Area Unggah' : 'Unggah Ulang'}
            </Button>
          </div>

          {parseState.status === 'valid-puml' ? (
            <PumlReconciliationPreview plan={parseState.plan} />
          ) : null}
        </div>
      ) : null}
    </>
  );

  const footerActions = (
    <>
      {isPayloadReady ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={submitting}
          onClick={clearLoadedPayload}
          className="max-md:h-10"
        >
          <Trash2Icon data-icon="inline-start" aria-hidden="true" />
          Bersihkan
        </Button>
      ) : null}
      {onDismiss ? (
        <Button type="button" variant="outline" size="sm" onClick={onDismiss}>
          Tutup
        </Button>
      ) : null}
      {primaryCtaButton}
    </>
  );

  const dialogs = (
    <>
      <JsonManualPasteDialog
        open={manualOpen}
        onOpenChange={setManualOpen}
        value={manualText}
        onChange={setManualText}
        canApplyPatch={canPartialPatch}
        onApplyText={(raw) => evaluateText(raw)}
      />

      {currentDraft && onApplyPartialPatch ? (
        <JsonPatchDialog
          open={patchDialogOpen}
          onOpenChange={setPatchDialogOpen}
          draft={currentDraft}
          onApplyDraft={onApplyPartialPatch}
        />
      ) : null}
    </>
  );

  if (embedded) {
    return (
      <>
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4 sm:p-5">
          {actionControls}
          {dropzoneAndResult}
        </div>
        <DialogFooter className="gap-2">{footerActions}</DialogFooter>
        {dialogs}
      </>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-base">Impor &amp; Patch Massal</CardTitle>
          <CardDescription>
            Unggah definisi JSON, patch parsial per ID, atau kode PlantUML (.puml) untuk dimuat ke
            draf formulir.
          </CardDescription>
        </div>
        {actionControls}
      </CardHeader>

      <CardContent className="flex flex-col gap-3">{dropzoneAndResult}</CardContent>

      {isPayloadReady ? (
        <CardFooter className="flex flex-wrap justify-end gap-2 border-t border-border/60 pt-4">
          {footerActions}
        </CardFooter>
      ) : null}
      {dialogs}
    </Card>
  );
}
