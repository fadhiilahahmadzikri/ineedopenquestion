'use client';

import { useState } from 'react';
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  FileCode2Icon,
  FileJsonIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  SparklesIcon,
} from 'lucide-react';
import { triggerBlobDownload } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/shared/ui/popover';
import { createEmptyBuilderDraft, type InterviewBuilderDraft } from '../model/builder';
import {
  buildAudioPatchTemplate,
  buildFormatGuideMarkdown,
  buildStarterJsonTemplate,
  buildTextPatchTemplate,
} from '../model/json-template';
import { buildPumlAiPromptEn, draftToPuml } from '../model/puml-serializer';

function downloadTextFile(filename: string, content: string, mimeType: string) {
  triggerBlobDownload(new Blob([content], { type: mimeType }), filename);
}

interface JsonTemplatePopoverProps {
  currentDraft?: InterviewBuilderDraft;
}

export function JsonTemplatePopover({ currentDraft }: JsonTemplatePopoverProps) {
  const [copiedGuide, setCopiedGuide] = useState(false);
  const [copiedAiPrompt, setCopiedAiPrompt] = useState(false);

  async function handleCopyGuide() {
    await navigator.clipboard?.writeText(buildFormatGuideMarkdown());
    setCopiedGuide(true);
    setTimeout(() => setCopiedGuide(false), 1800);
  }

  async function handleCopyAiPrompt() {
    const sourceDraft = currentDraft ?? createEmptyBuilderDraft();
    await navigator.clipboard?.writeText(buildPumlAiPromptEn(sourceDraft));
    setCopiedAiPrompt(true);
    setTimeout(() => setCopiedAiPrompt(false), 1800);
  }

  return (
    <Popover>
      <PopoverTrigger render={<Button type="button" variant="outline" size="sm" />}>
        <DownloadIcon data-icon="inline-start" aria-hidden="true" />
        Unduh Template
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-2">
        <PopoverHeader className="px-2 py-1">
          <PopoverTitle className="text-xs font-medium text-muted-foreground">
            Template JSON, PlantUML &amp; Panduan
          </PopoverTitle>
        </PopoverHeader>
        <div className="flex flex-col gap-1 pt-1">
          <button
            type="button"
            className="flex cursor-pointer items-start gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
            onClick={() => {
              const sourceDraft = currentDraft ?? createEmptyBuilderDraft();
              downloadTextFile(
                `${sourceDraft.slug || 'template-wawancara'}.puml`,
                draftToPuml(sourceDraft),
                'text/plain;charset=utf-8',
              );
            }}
          >
            <FileCode2Icon className="mt-0.5 size-4 shrink-0 text-sky-400" aria-hidden="true" />
            <span className="flex flex-col">
              <span className="font-medium">Kode Diagram (.puml)</span>
              <span className="text-xs text-muted-foreground">
                PlantUML ringkas untuk diedit AI lalu direkonsiliasi ulang
              </span>
            </span>
          </button>

          <button
            type="button"
            className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
            onClick={() => void handleCopyAiPrompt()}
          >
            {copiedAiPrompt ? (
              <CheckIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
            ) : (
              <SparklesIcon className="size-4 shrink-0 text-sky-400" aria-hidden="true" />
            )}
            <span className="font-medium">
              {copiedAiPrompt ? 'AI Prompt Copied' : 'Copy AI Prompt'}
            </span>
          </button>
          <button
            type="button"
            className="flex cursor-pointer items-start gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
            onClick={() =>
              downloadTextFile(
                'template-wawancara-lengkap.json',
                JSON.stringify(buildStarterJsonTemplate(), null, 2),
                'application/json',
              )
            }
          >
            <FileJsonIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="flex flex-col">
              <span className="font-medium">Starter Lengkap (.json)</span>
              <span className="text-xs text-muted-foreground">
                Definisi penuh beserta cabang biner
              </span>
            </span>
          </button>

          <button
            type="button"
            className="flex cursor-pointer items-start gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
            onClick={() =>
              downloadTextFile(
                'template-patch-audio.json',
                JSON.stringify(buildAudioPatchTemplate(), null, 2),
                'application/json',
              )
            }
          >
            <FileSpreadsheetIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="flex flex-col">
              <span className="font-medium">Template Patch Audio (.json)</span>
              <span className="text-xs text-muted-foreground">
                Ringkas: id + promptAudioUrl untuk penyisipan massal
              </span>
            </span>
          </button>

          <button
            type="button"
            className="flex cursor-pointer items-start gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
            onClick={() =>
              downloadTextFile(
                'template-patch-teks.json',
                JSON.stringify(buildTextPatchTemplate(), null, 2),
                'application/json',
              )
            }
          >
            <FileCode2Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="flex flex-col">
              <span className="font-medium">Template Patch Teks (.json)</span>
              <span className="text-xs text-muted-foreground">
                Ubah judul atau teks pertanyaan tanpa menimpa field lain
              </span>
            </span>
          </button>

          <button
            type="button"
            className="flex cursor-pointer items-start gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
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
                Aturan validasi skema, graf DAG, dan contoh
              </span>
            </span>
          </button>

          <button
            type="button"
            className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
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
  );
}
