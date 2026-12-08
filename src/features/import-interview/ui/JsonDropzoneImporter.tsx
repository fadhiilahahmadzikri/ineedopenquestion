'use client';

import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  CheckCircle2Icon,
  CopyIcon,
  FileCode2Icon,
  MoreVerticalIcon,
  SendIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
  UploadCloudIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  validateInterview,
  type InterviewDefinition,
  type ValidationIssue,
} from '@/entities/interview';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import type { InterviewBuilderDraft } from '../model/builder';
import { applyPartialJsonPatchToDraft, type AppliedPatchSummary } from '../model/json-patch';
import { JsonManualPasteDialog } from './JsonManualPasteDialog';
import { JsonPatchDialog } from './JsonPatchDialog';
import { JsonTemplatePopover } from './JsonTemplatePopover';

interface JsonDropzoneImporterProps {
  initialJson?: string;
  currentDraft?: InterviewBuilderDraft;
  embedded?: boolean;
  submitting: boolean;
  onLoadToVisual: (def: InterviewDefinition) => void;
  onApplyPartialPatch?: (nextDraft: InterviewBuilderDraft) => void;
  onPublishJson: (def: InterviewDefinition) => Promise<void>;
}

type ParseState =
  | { status: 'empty' }
  | { status: 'error'; title: string; issues: string[] }
  | {
      status: 'valid-full';
      definition: InterviewDefinition;
      warnings: ValidationIssue[];
      fileName?: string;
      rawText: string;
    }
  | {
      status: 'valid-patch';
      summary: AppliedPatchSummary;
      fileName?: string;
      rawText: string;
    };

function isPatchShape(parsed: unknown): boolean {
  if (Array.isArray(parsed)) return true;
  if (typeof parsed !== 'object' || parsed === null) return false;
  const obj = parsed as Record<string, unknown>;
  return 'patchVersion' in obj || 'interview' in obj || (!('schemaVersion' in obj) && 'questions' in obj);
}

function parseJsonInput(
  rawText: string,
  currentDraft?: InterviewBuilderDraft,
  fileName?: string,
): ParseState {
  if (!rawText.trim()) return { status: 'empty' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (error) {
    return {
      status: 'error',
      title: 'File atau teks bukan format JSON yang valid.',
      issues: [error instanceof Error ? error.message : 'Periksa tanda kurung, koma, atau tanda kutip.'],
    };
  }

  if (currentDraft && isPatchShape(parsed)) {
    const patchRes = applyPartialJsonPatchToDraft(currentDraft, rawText);
    if (patchRes.ok) {
      return {
        status: 'valid-patch',
        summary: patchRes.value,
        fileName,
        rawText,
      };
    }
    return {
      status: 'error',
      title: 'JSON patch belum sesuai.',
      issues: [patchRes.error],
    };
  }

  const res = validateInterview(parsed);
  if (!res.ok) {
    return {
      status: 'error',
      title: 'Struktur JSON belum sesuai aturan platform.',
      issues: res.error.slice(0, 8).map((err) => {
        const prefix = err.path && err.path !== '$' ? `[${err.path}] ` : '';
        const hint = err.hint ? ` (${err.hint})` : '';
        return `${err.rule} ${prefix}${err.message}${hint}`;
      }),
    };
  }

  return {
    status: 'valid-full',
    definition: res.value.definition,
    warnings: res.value.warnings,
    fileName,
    rawText,
  };
}

export function JsonDropzoneImporter({
  initialJson = '',
  currentDraft,
  embedded = false,
  submitting,
  onLoadToVisual,
  onApplyPartialPatch,
  onPublishJson,
}: JsonDropzoneImporterProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [manualText, setManualText] = useState(initialJson);
  const [manualOpen, setManualOpen] = useState(false);
  const [patchDialogOpen, setPatchDialogOpen] = useState(false);
  const [parseState, setParseState] = useState<ParseState>(() =>
    initialJson.trim() ? parseJsonInput(initialJson) : { status: 'empty' },
  );

  function evaluateText(text: string, fileName?: string): boolean {
    const nextState = parseJsonInput(text, currentDraft, fileName);
    setParseState(nextState);
    if (nextState.status === 'error') {
      toast.error(nextState.issues[0] ?? nextState.title);
      return false;
    }
    if (nextState.status === 'valid-patch') {
      toast.success(
        `Patch siap: ${nextState.summary.updatedQuestionIds.length} pertanyaan dapat diterapkan lewat menu aksi.`,
      );
      return true;
    }
    if (nextState.status === 'valid-full') {
      toast.success('JSON valid dan siap diproses lewat menu aksi.');
      return true;
    }
    return false;
  }

  async function processFile(file: File) {
    if (!file.name.toLowerCase().endsWith('.json') && file.type !== 'application/json') {
      toast.error('Jenis file tidak didukung. Unggah file berekstensi .json.');
      setParseState({
        status: 'error',
        title: 'Jenis file tidak didukung.',
        issues: ['Unggah file berekstensi .json yang sesuai dengan format template.'],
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

  const actionControls = (
    <div className="flex flex-wrap items-center gap-2">
      {currentDraft && onApplyPartialPatch ? (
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
        Tempel JSON Manual
      </Button>

      <JsonTemplatePopover />
    </div>
  );

  const dropzoneAndResult = (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="sr-only"
        onChange={handleFileChange}
      />

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex min-h-40 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
          dragging
            ? 'border-primary bg-accent/50'
            : 'border-border bg-muted/20 hover:border-foreground/40 hover:bg-muted/35'
        }`}
      >
        <UploadCloudIcon className="size-7 text-muted-foreground" aria-hidden="true" />
        <span className="text-sm font-medium text-foreground">
          Jatuhkan file .json di sini, atau klik untuk memilih
        </span>
        <span className="text-xs text-muted-foreground">
          Mendukung definisi wawancara penuh maupun patch parsial per ID pertanyaan
        </span>
      </button>

      {parseState.status === 'error' ? (
        <Alert variant="destructive">
          <AlertDescription className="space-y-1 text-xs">
            <p className="font-medium">{parseState.title}</p>
            {parseState.issues.map((issue) => (
              <p key={issue}>{issue}</p>
            ))}
          </AlertDescription>
        </Alert>
      ) : null}

      {parseState.status === 'valid-full' || parseState.status === 'valid-patch' ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2.5">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
            <CheckCircle2Icon className="size-4 shrink-0 text-emerald-400" aria-hidden="true" />
            {parseState.fileName ? (
              <Badge variant="squircleNeutral" className="font-mono">
                {parseState.fileName}
              </Badge>
            ) : null}
            {parseState.status === 'valid-full' ? (
              <span className="text-muted-foreground">
                Siap ({parseState.definition.questions.filter((q) => q.type !== 'end').length}{' '}
                pertanyaan{parseState.warnings.length > 0 ? `, ${parseState.warnings.length} catatan` : ''})
              </span>
            ) : (
              <span className="text-muted-foreground">
                Patch siap ({parseState.summary.updatedQuestionIds.length} pertanyaan,{' '}
                {parseState.summary.updatedGeneralFields.length} field umum)
              </span>
            )}
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  disabled={submitting}
                  aria-label="Menu aksi hasil JSON"
                />
              }
            >
              <MoreVerticalIcon className="size-4" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {parseState.status === 'valid-full' ? (
                <>
                  <DropdownMenuItem onClick={() => onLoadToVisual(parseState.definition)}>
                    <FileCode2Icon aria-hidden="true" />
                    Buka di Editor Visual
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => void onPublishJson(parseState.definition)}>
                    <SendIcon aria-hidden="true" />
                    Terbitkan Wawancara
                  </DropdownMenuItem>
                </>
              ) : onApplyPartialPatch ? (
                <DropdownMenuItem
                  onClick={() => {
                    onApplyPartialPatch(parseState.summary.nextDraft);
                    toast.success('Patch berhasil diterapkan ke editor visual.');
                  }}
                >
                  <SlidersHorizontalIcon aria-hidden="true" />
                  Terapkan Patch ke Draf
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem
                onClick={() => {
                  void navigator.clipboard?.writeText(parseState.rawText);
                  toast.success('Teks JSON disalin.');
                }}
              >
                <CopyIcon aria-hidden="true" />
                Salin Teks JSON
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => {
                  setManualText('');
                  setParseState({ status: 'empty' });
                }}
              >
                <Trash2Icon aria-hidden="true" />
                Bersihkan Hasil Muatan
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : null}
    </>
  );

  const dialogs = (
    <>
      <JsonManualPasteDialog
        open={manualOpen}
        onOpenChange={setManualOpen}
        value={manualText}
        onChange={setManualText}
        canApplyPatch={Boolean(currentDraft && onApplyPartialPatch)}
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
      <div className="flex flex-col gap-3">
        {actionControls}
        {dropzoneAndResult}
        {dialogs}
      </div>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-base">Impor &amp; Patch JSON</CardTitle>
          <CardDescription>
            Unggah JSON definisi lengkap atau file patch parsial per field. Aksi penerapan tersedia
            pada menu kontekstual di sebelah hasil validasi.
          </CardDescription>
        </div>
        {actionControls}
      </CardHeader>

      <CardContent className="flex flex-col gap-3">{dropzoneAndResult}</CardContent>
      {dialogs}
    </Card>
  );
}
