'use client';

import { useState, type ReactNode } from 'react';
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  FileCode2Icon,
  FileJsonIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FilmIcon,
  SparklesIcon,
} from 'lucide-react';
import { triggerBlobDownload } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/shared/ui/dropdown-menu';
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/shared/ui/popover';
import { createEmptyBuilderDraft, type InterviewBuilderDraft } from '../model/builder';
import {
  buildAudioPatchTemplate,
  buildFormatGuideMarkdown,
  buildMediaPatchTemplate,
  buildStarterJsonTemplate,
  buildTextPatchTemplate,
} from '../model/json-template';
import { buildPumlAiPromptEn, draftToPuml } from '../model/puml-serializer';

function downloadTextFile(filename: string, content: string, mimeType: string) {
  triggerBlobDownload(new Blob([content], { type: mimeType }), filename);
}

interface TemplateActionDescriptor {
  key: string;
  label: string;
  description?: string;
  icon: ReactNode;
  onSelect: () => void;
}

function useTemplateActionDescriptors(
  currentDraft?: InterviewBuilderDraft,
): TemplateActionDescriptor[] {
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

  return [
    {
      key: 'puml',
      label: 'Kode Diagram (.puml)',
      description: 'PlantUML ringkas untuk diedit AI lalu dimuat kembali',
      icon: <FileCode2Icon className="size-4 shrink-0 text-sky-400" aria-hidden="true" />,
      onSelect: () => {
        const sourceDraft = currentDraft ?? createEmptyBuilderDraft();
        downloadTextFile(
          `${sourceDraft.slug || 'template-wawancara'}.puml`,
          draftToPuml(sourceDraft),
          'text/plain;charset=utf-8',
        );
      },
    },
    {
      key: 'ai-prompt',
      label: copiedAiPrompt ? 'AI Prompt Copied' : 'Copy AI Prompt',
      icon: copiedAiPrompt ? (
        <CheckIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
      ) : (
        <SparklesIcon className="size-4 shrink-0 text-sky-400" aria-hidden="true" />
      ),
      onSelect: () => void handleCopyAiPrompt(),
    },
    {
      key: 'starter-json',
      label: 'Starter Lengkap (.json)',
      description: 'Definisi penuh beserta cabang biner',
      icon: (
        <FileJsonIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      ),
      onSelect: () =>
        downloadTextFile(
          'template-wawancara-lengkap.json',
          JSON.stringify(buildStarterJsonTemplate(), null, 2),
          'application/json',
        ),
    },
    {
      key: 'audio-patch',
      label: 'Template Patch Audio (.json)',
      description: 'Ringkas: id + promptAudioUrl untuk penyisipan massal',
      icon: (
        <FileSpreadsheetIcon
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      ),
      onSelect: () =>
        downloadTextFile(
          'template-patch-audio.json',
          JSON.stringify(buildAudioPatchTemplate(), null, 2),
          'application/json',
        ),
    },
    {
      key: 'media-patch',
      label: 'Template Patch Media (.json)',
      description: 'Sisipkan tautan Google Drive video/gambar & auto-rotate per ID',
      icon: (
        <FilmIcon
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      ),
      onSelect: () =>
        downloadTextFile(
          'template-patch-media.json',
          JSON.stringify(buildMediaPatchTemplate(), null, 2),
          'application/json',
        ),
    },
    {
      key: 'text-patch',
      label: 'Template Patch Teks (.json)',
      description: 'Ubah judul atau teks pertanyaan tanpa menimpa field lain',
      icon: (
        <FileCode2Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      ),
      onSelect: () =>
        downloadTextFile(
          'template-patch-teks.json',
          JSON.stringify(buildTextPatchTemplate(), null, 2),
          'application/json',
        ),
    },
    {
      key: 'guide-md',
      label: 'Panduan Format & Skema (.md)',
      description: 'Aturan validasi skema, graf DAG, dan contoh',
      icon: (
        <FileTextIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      ),
      onSelect: () =>
        downloadTextFile(
          'panduan-format-wawancara.md',
          buildFormatGuideMarkdown(),
          'text/markdown;charset=utf-8',
        ),
    },
    {
      key: 'copy-guide',
      label: copiedGuide ? 'Panduan Tersalin' : 'Salin Panduan Format',
      icon: copiedGuide ? (
        <CheckIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
      ) : (
        <CopyIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      ),
      onSelect: () => void handleCopyGuide(),
    },
  ];
}

export function JsonTemplateMenuItems({
  currentDraft,
  onActionComplete,
}: {
  currentDraft?: InterviewBuilderDraft;
  onActionComplete?: () => void;
}) {
  const items = useTemplateActionDescriptors(currentDraft);

  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
          Unduh Template &amp; Panduan
        </DropdownMenuLabel>
        {items.map((item) => (
          <DropdownMenuItem
            key={item.key}
            onClick={() => {
              item.onSelect();
              onActionComplete?.();
            }}
          >
            {item.icon}
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuGroup>
    </>
  );
}

interface JsonTemplatePopoverProps {
  currentDraft?: InterviewBuilderDraft;
  onActionComplete?: () => void;
}

export function JsonTemplatePopover({
  currentDraft,
  onActionComplete,
}: JsonTemplatePopoverProps) {
  const items = useTemplateActionDescriptors(currentDraft);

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
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              className="flex cursor-pointer items-start gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
              onClick={() => {
                item.onSelect();
                onActionComplete?.();
              }}
            >
              <span className={item.description ? 'mt-0.5' : undefined}>{item.icon}</span>
              {item.description ? (
                <span className="flex flex-col">
                  <span className="font-medium">{item.label}</span>
                  <span className="text-xs text-muted-foreground">{item.description}</span>
                </span>
              ) : (
                <span className="font-medium">{item.label}</span>
              )}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
