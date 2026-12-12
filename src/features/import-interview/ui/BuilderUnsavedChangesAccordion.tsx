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
  BuilderUnsavedRecordGroup,
} from '../model/builder-unsaved-diff';

interface UnsavedChangesGroupListProps {
  groups: readonly BuilderUnsavedRecordGroup[];
  onJumpToTarget?: (target: BuilderDiffJumpTarget) => void;
}

/**
 * Shared nested record-to-field change list used both inside the sticky builder
 * sidebar accordion and inside the Flowchart close confirmation breakdown.
 */
export function UnsavedChangesGroupList({
  groups,
  onJumpToTarget,
}: UnsavedChangesGroupListProps) {
  return (
    <Accordion multiple className="min-w-0 space-y-1.5">
      {groups.map((group) => (
        <AccordionItem
          key={group.id}
          value={group.id}
          className="min-w-0 overflow-hidden rounded-md border border-border/75 bg-card px-2.5 not-last:border-b"
        >
          <AccordionTrigger className="min-h-10 w-full min-w-0 cursor-pointer items-center gap-2 py-2 text-xs font-medium text-foreground hover:no-underline">
            <span className="min-w-0 flex-1 overflow-hidden text-left">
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
            <div className="min-w-0 space-y-1">
              {group.items.map((item) =>
                onJumpToTarget ? (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onJumpToTarget(item.target)}
                    className="group flex min-h-11 w-full min-w-0 cursor-pointer items-start justify-between gap-2 rounded-md border border-transparent bg-muted/45 px-2.5 py-2 text-left transition-colors hover:border-border/80 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="block text-[11px] font-medium break-words text-foreground">
                        {item.fieldLabel}
                      </span>
                      <span className="block text-[11px] leading-snug break-words text-muted-foreground">
                        {item.changeSummary}
                      </span>
                    </span>
                    <ArrowUpRightIcon
                      className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <div
                    key={item.id}
                    className="min-w-0 space-y-0.5 rounded-md bg-muted/45 px-2.5 py-2 text-left"
                  >
                    <p className="text-[11px] font-medium break-words text-foreground">
                      {item.fieldLabel}
                    </p>
                    <p className="text-[11px] leading-snug break-words text-muted-foreground">
                      {item.changeSummary}
                    </p>
                  </div>
                ),
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

interface BuilderUnsavedChangesAccordionProps {
  report: BuilderUnsavedChangesReport;
  onJumpToTarget: (target: BuilderDiffJumpTarget) => void;
}

/**
 * Neutral outline two-level nested accordion inside Terbitkan & Simpan summarizing
 * unsaved changes per record with clickable drill-down targets.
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
      className="min-w-0 overflow-hidden rounded-[0.375rem] border border-border/80 bg-input-surface [background-image:var(--btn-outline-bg)] px-2.5 py-0.5 shadow-[var(--shadow-clerk-btn-secondary)]"
    >
      <Accordion multiple className="min-w-0">
        <AccordionItem value="root" className="min-w-0 border-b-0">
          <AccordionTrigger className="min-h-9 w-full min-w-0 cursor-pointer items-center gap-2 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:no-underline">
            <span className="min-w-0 truncate">Rincian perubahan ({report.totalCount})</span>
          </AccordionTrigger>
          <AccordionContent className="h-auto pt-1 pb-2">
            <UnsavedChangesGroupList groups={report.groups} onJumpToTarget={onJumpToTarget} />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
