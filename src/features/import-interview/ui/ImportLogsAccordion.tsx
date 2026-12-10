'use client';

import { useState } from 'react';
import { CheckIcon, CopyIcon, TerminalIcon } from 'lucide-react';
import { toast } from 'sonner';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/shared/ui/accordion';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';

interface ImportLogsAccordionProps {
  title?: string;
  errors: readonly string[];
  warnings?: readonly string[];
  defaultOpen?: boolean;
}

/**
 * Collapsible validation and parse log panel enabling quick copy-paste of structured
 * diagnostic messages directly into an external AI prompt or debugging workflow.
 */
export function ImportLogsAccordion({
  title = 'Logs',
  errors,
  warnings = [],
  defaultOpen = errors.length > 0,
}: ImportLogsAccordionProps) {
  const [copied, setCopied] = useState(false);

  if (errors.length === 0 && warnings.length === 0) {
    return null;
  }

  const lines = [
    ...errors.map((item, idx) => `[ERROR ${idx + 1}] ${item}`),
    ...warnings.map((item, idx) => `[WARN ${idx + 1}] ${item}`),
  ];
  const rawLogText = lines.join('\n');

  async function handleCopyLogs() {
    await navigator.clipboard?.writeText(rawLogText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
    toast.success('Log validasi tersalin ke clipboard.');
  }

  return (
    <Accordion defaultValue={defaultOpen ? ['logs'] : []}>
      <AccordionItem
        value="logs"
        className="rounded-xl border border-border/75 bg-muted/20 px-3"
      >
        <AccordionTrigger className="py-2.5 text-xs hover:no-underline">
          <span className="flex min-w-0 items-center gap-2">
            <TerminalIcon
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span className="font-semibold text-foreground">{title}</span>
            {errors.length > 0 ? (
              <Badge variant="destructive">{errors.length} error</Badge>
            ) : null}
            {warnings.length > 0 ? (
              <Badge variant="squircleAmber">{warnings.length} catatan</Badge>
            ) : null}
          </span>
        </AccordionTrigger>
        <AccordionContent className="space-y-2 pb-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              Salin log ini untuk memudahkan perbaikan kode bersama agen AI.
            </span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => void handleCopyLogs()}
            >
              {copied ? (
                <CheckIcon data-icon="inline-start" aria-hidden="true" />
              ) : (
                <CopyIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {copied ? 'Log Tersalin' : 'Salin Log'}
            </Button>
          </div>
          <pre
            role="region"
            aria-label="Detail log validasi impor"
            className="max-h-40 overflow-y-auto rounded-lg border border-border/70 bg-card/90 p-2.5 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-foreground"
          >
            {rawLogText}
          </pre>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
