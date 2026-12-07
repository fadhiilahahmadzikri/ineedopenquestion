'use client';

import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  CheckCircle2Icon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  FileCode2Icon,
  FileJsonIcon,
  FileTextIcon,
  UploadCloudIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  estimateInterviewMinutes,
  validateInterview,
  type InterviewDefinition,
  type ValidationIssue,
} from '@/entities/interview';
import { useZodValidationPipeline } from '@/shared/model';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shared/ui/accordion';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Field, FieldError } from '@/shared/ui/field';
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/shared/ui/popover';
import { Spinner } from '@/shared/ui/spinner';
import { Textarea } from '@/shared/ui/textarea';
import { interviewJsonImportPipeline } from '../model/interview-form-pipeline';
import { buildFormatGuideMarkdown, buildStarterJsonTemplate } from '../model/json-template';

interface JsonDropzoneImporterProps {
  initialJson?: string;
  submitting: boolean;
  onLoadToVisual: (def: InterviewDefinition) => void;
  onPublishJson: (def: InterviewDefinition) => Promise<void>;
}

type ParseState =
  | { status: 'empty' }
  | { status: 'error'; title: string; issues: string[] }
  | { status: 'valid'; definition: InterviewDefinition; warnings: ValidationIssue[]; fileName?: string };

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function parseAndValidateText(rawText: string, fileName?: string): ParseState {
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
    status: 'valid',
    definition: res.value.definition,
    warnings: res.value.warnings,
    fileName,
  };
}

export function JsonDropzoneImporter({
  initialJson = '',
  submitting,
  onLoadToVisual,
  onPublishJson,
}: JsonDropzoneImporterProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [copiedGuide, setCopiedGuide] = useState(false);
  const [manualText, setManualText] = useState(initialJson);
  const [parseState, setParseState] = useState<ParseState>(() => parseAndValidateText(initialJson));
  const jsonValidation = useZodValidationPipeline(interviewJsonImportPipeline, {
    jsonText: manualText,
  });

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
    const nextState = parseAndValidateText(text, file.name);
    setParseState(nextState);
    if (nextState.status === 'error') {
      toast.error(nextState.issues[0] ?? nextState.title);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  }

  function handleDrop(e: DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      void processFile(file);
    }
  }

  async function handleCopyGuide() {
    await navigator.clipboard?.writeText(buildFormatGuideMarkdown());
    setCopiedGuide(true);
    setTimeout(() => setCopiedGuide(false), 1800);
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-base">Impor JSON</CardTitle>
          <CardDescription>
            Unduh template beserta panduan formatnya, lalu jatuhkan file .json hasil penyusunan Anda
            ke area di bawah ini.
          </CardDescription>
        </div>

        <Popover>
          <PopoverTrigger render={<Button type="button" variant="outline" size="sm" />}>
            <DownloadIcon data-icon="inline-start" aria-hidden="true" />
            Unduh Template
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 p-2">
            <PopoverHeader className="px-2 py-1">
              <PopoverTitle className="text-xs font-medium text-muted-foreground">
                Template &amp; Panduan Format
              </PopoverTitle>
            </PopoverHeader>
            <div className="flex flex-col gap-1 pt-1">
              <button
                type="button"
                className="flex items-start gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                onClick={() =>
                  downloadTextFile(
                    'panduan-format-wawancara.md',
                    buildFormatGuideMarkdown(),
                    'text/markdown;charset=utf-8',
                  )
                }
              >
                <FileTextIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="flex flex-col">
                  <span className="font-medium">Panduan Format &amp; Skema (.md)</span>
                  <span className="text-xs text-muted-foreground">
                    Aturan skema, tipe pertanyaan, dan contoh
                  </span>
                </span>
              </button>

              <button
                type="button"
                className="flex items-start gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                onClick={() =>
                  downloadTextFile(
                    'template-wawancara.json',
                    JSON.stringify(buildStarterJsonTemplate(), null, 2),
                    'application/json',
                  )
                }
              >
                <FileJsonIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="flex flex-col">
                  <span className="font-medium">Contoh Template JSON (.json)</span>
                  <span className="text-xs text-muted-foreground">
                    Struktur siap pakai dengan cabang biner
                  </span>
                </span>
              </button>

              <button
                type="button"
                className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                onClick={() => void handleCopyGuide()}
              >
                {copiedGuide ? (
                  <CheckIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                ) : (
                  <CopyIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                )}
                <span className="font-medium">
                  {copiedGuide ? 'Panduan Tersalin' : 'Salin Panduan Format'}
                </span>
              </button>
            </div>
          </PopoverContent>
        </Popover>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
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
          className={`flex min-h-40 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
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
            Sistem langsung memeriksa struktur skema dan alur percabangan secara otomatis
          </span>
        </button>

        {parseState.status === 'valid' ? (
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/20 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-medium">{parseState.definition.title}</span>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {parseState.fileName ? (
                      <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-foreground/90">
                        {parseState.fileName}
                      </span>
                    ) : null}
                    <span>
                      {parseState.definition.questions.filter((q) => q.type !== 'end').length}{' '}
                      pertanyaan
                    </span>
                    <span>
                      ~
                      {parseState.definition.estimatedMinutes ??
                        estimateInterviewMinutes(parseState.definition)}{' '}
                      menit
                    </span>
                    <span>
                      {parseState.definition.locale === 'en-US' ? 'English' : 'Bahasa Indonesia'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {parseState.warnings.length > 0 ? (
              <Alert>
                <AlertDescription className="text-xs">
                  Catatan ringan: {parseState.warnings.map((w) => w.message).join(' ')}
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                disabled={submitting}
                onClick={() => void onPublishJson(parseState.definition)}
              >
                {submitting ? <Spinner data-icon="inline-start" /> : null}
                Terbitkan Wawancara
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => onLoadToVisual(parseState.definition)}
              >
                <FileCode2Icon data-icon="inline-start" aria-hidden="true" />
                Buka di Editor Visual
              </Button>
            </div>
          </div>
        ) : null}

        <Accordion className="border-t border-border/60 pt-2">
          <AccordionItem value="manual-json" className="border-b-0">
            <AccordionTrigger className="text-xs text-muted-foreground hover:text-foreground">
              Tempel teks JSON secara manual
            </AccordionTrigger>
            <AccordionContent>
              <div className="flex flex-col gap-3 pt-2">
                <Field data-invalid={Boolean(jsonValidation.getError('jsonText'))}>
                  <Textarea
                    rows={10}
                    value={manualText}
                    aria-invalid={Boolean(jsonValidation.getError('jsonText')) || undefined}
                    onChange={(e) => {
                      const next = e.target.value;
                      setManualText(next);
                      const checked = parseAndValidateText(next);
                      if (checked.status === 'valid') setParseState(checked);
                    }}
                    onBlur={() => jsonValidation.touch('jsonText')}
                    placeholder='{"schemaVersion": 1, ...}'
                    className="font-mono text-xs"
                  />
                  <FieldError
                    errors={
                      jsonValidation.getError('jsonText')
                        ? [{ message: jsonValidation.getError('jsonText') }]
                        : undefined
                    }
                  />
                </Field>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!manualText.trim()}
                  className="self-start"
                  onClick={() => {
                    const res = jsonValidation.submit({ jsonText: manualText });
                    if (!res.ok) {
                      toast.error(res.firstError ?? 'Periksa format JSON Anda.');
                      return;
                    }
                    const nextState = parseAndValidateText(manualText);
                    setParseState(nextState);
                    if (nextState.status === 'valid') {
                      toast.success('Struktur JSON valid dan siap diterbitkan.');
                    }
                  }}
                >
                  Periksa Teks JSON
                </Button>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </CardContent>
    </Card>
  );
}
