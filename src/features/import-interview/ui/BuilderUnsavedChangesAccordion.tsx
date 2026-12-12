'use client';

import { ArrowUpRightIcon } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/shared/ui/accordion';
import { Badge } from '@/shared/ui/badge';
import type {
  BuilderDiffJumpTarget,
  BuilderUnsavedChangesReport,
} from '../model/builder-unsaved-diff';

interface BuilderUnsavedChangesAccordionProps {
  report: BuilderUnsavedChangesReport;
  onJumpToTarget: (target: BuilderDiffJumpTarget) => void;
}

/**
 * Two-level nested accordion inside Terbitkan & Simpan summarizing unsaved changes
 * per record (Level 1 summary -> Level 2 per record -> clickable property details
 * that jump to the tab, question editor dialog, or highlighted field).
 */
export function BuilderUnsavedChangesAccordion({
  report,
  onJumpToTarget,
}: BuilderUnsavedChangesAccordionProps) {
  if (report.totalCount <= 0 || report.groups.length === 0) {
    return null;
  }

  return (
    <div
      data-slot="unsaved-changes-accordion"
      className="rounded-lg border border-amber-500/35 bg-amber-500/[0.06] px-2.5 py-1 dark:border-amber-400/30 dark:bg-amber-400/[0.06]"
    >
      <Accordion multiple>
        <AccordionItem value="root" className="border-b-0">
          <AccordionTrigger className="min-h-10 cursor-pointer items-center gap-2 py-1.5 text-xs font-medium text-amber-900 hover:no-underline dark:text-amber-200">
            <span className="truncate">Rincian perubahan ({report.totalCount})</span>
          </AccordionTrigger>
          <AccordionContent className="h-auto pt-1 pb-2">
            <Accordion multiple className="space-y-1.5">
              {report.groups.map((group) => (
                <AccordionItem
                  key={group.id}
                  value={group.id}
                  className="rounded-md border border-border/75 bg-background/90 px-2.5 not-last:border-b"
                >
                  <AccordionTrigger className="min-h-10 cursor-pointer items-center gap-2 py-2 text-xs font-medium text-foreground hover:no-underline">
                    <span className="min-w-0 flex-1 text-left">
                      <span className="block truncate">{group.title}</span>
                      {group.subtitle ? (
                        <span className="block truncate text-[11px] font-normal text-muted-foreground">
                          {group.subtitle}
                        </span>
                      ) : null}
                    </span>
                    <Badge variant="squircleNeutral" className="shrink-0 tabular-nums">
                      {group.changeCount}
                    </Badge>
                  </AccordionTrigger>
                  <AccordionContent className="h-auto pt-0.5 pb-2">
                    <div className="space-y-1">
                      {group.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onJumpToTarget(item.target)}
                          className="group flex min-h-11 w-full cursor-pointer items-start justify-between gap-2 rounded-md border border-transparent bg-muted/45 px-2.5 py-2 text-left transition-colors hover:border-border/80 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="min-w-0 flex-1 space-y-0.5">
                            <span className="block text-[11px] font-medium text-foreground">
                              {item.fieldLabel}
                            </span>
                            <span className="block text-[11px] leading-snug text-muted-foreground">
                              {item.changeSummary}
                            </span>
                          </span>
                          <ArrowUpRightIcon
                            className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
                            aria-hidden="true"
                          />
                        </button>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
