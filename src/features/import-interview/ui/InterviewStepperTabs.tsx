'use client';

import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { HorizontalScrollStrip } from '@/shared/ui/horizontal-scroll-strip';
import { TabsList, TabsTrigger } from '@/shared/ui/tabs';

export type BuilderSectionTab = 'general' | 'questions' | 'advanced' | 'destinations';

export function resolveTabForErrorPath(path: string): BuilderSectionTab {
  if (path.startsWith('questions')) return 'questions';
  if (
    path.startsWith('defaultMaxAnswerSeconds') ||
    path.startsWith('retentionDays') ||
    path.startsWith('consent') ||
    path.startsWith('end')
  ) {
    return 'advanced';
  }
  return 'general';
}

function StepperDiamondConnector({ active }: { active?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="flex min-w-5 shrink-0 items-center px-0.5 sm:flex-1 sm:px-0.5"
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        className={active ? 'shrink-0 text-primary' : 'shrink-0 text-border'}
      >
        <path
          d="M8 2L14 8L8 14L2 8L8 2Z"
          stroke="currentColor"
          strokeWidth="1.25"
          className="fill-background"
        />
        <path d="M8 5L11 8L8 11L5 8L8 5Z" stroke="currentColor" strokeWidth="1.1" />
      </svg>
      <span
        className={
          active
            ? 'h-[1.5px] min-w-2 flex-1 bg-primary/65'
            : 'h-[1.5px] min-w-2 flex-1 bg-border/80'
        }
      />
    </div>
  );
}

export function InterviewStepperTabs({
  activeSection,
  questionCount,
  aboveTabsSlot,
  stickyTopClassName = 'top-14',
}: {
  activeSection: BuilderSectionTab;
  questionCount: number;
  aboveTabsSlot?: ReactNode;
  stickyTopClassName?: string;
}) {
  return (
    <div
      className={cn(
        'sticky z-20 -mx-4 bg-background px-4 py-2.5 before:pointer-events-none before:absolute before:inset-x-0 before:-top-2 before:h-2 before:bg-background md:-mx-6 md:px-6 lg:mx-0 lg:px-0',
        stickyTopClassName,
      )}
    >
      <div className="flex flex-col gap-2">
        {aboveTabsSlot ? <div>{aboveTabsSlot}</div> : null}
        <HorizontalScrollStrip
          activeKey={activeSection}
          fadeSurface="background"
          showLeftCue={false}
          stripSlotName="stepper-scroll-strip"
          rightCueAriaLabel="Geser tab langkah ke kanan"
          dependencies={[questionCount]}
        >
          <TabsList
            variant="stepper"
            className="flex h-auto w-max min-w-full flex-nowrap items-center justify-start bg-transparent p-0 ring-0"
          >
            <TabsTrigger
              value="general"
              className="h-9 flex-initial shrink-0 rounded-xl border-0 bg-surface-tray px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground data-active:bg-card data-active:text-foreground data-active:shadow-[var(--shadow-clerk-card)]"
            >
              Informasi Umum
            </TabsTrigger>
            <StepperDiamondConnector
              active={
                activeSection === 'questions' ||
                activeSection === 'advanced' ||
                activeSection === 'destinations'
              }
            />
            <TabsTrigger
              value="questions"
              className="h-9 flex-initial shrink-0 rounded-xl border-0 bg-surface-tray px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground data-active:bg-card data-active:text-foreground data-active:shadow-[var(--shadow-clerk-card)]"
            >
              Daftar Pertanyaan ({questionCount})
            </TabsTrigger>
            <StepperDiamondConnector
              active={activeSection === 'advanced' || activeSection === 'destinations'}
            />
            <TabsTrigger
              value="advanced"
              className="h-9 flex-initial shrink-0 rounded-xl border-0 bg-surface-tray px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground data-active:bg-card data-active:text-foreground data-active:shadow-[var(--shadow-clerk-card)]"
            >
              Pengaturan Lanjutan
            </TabsTrigger>
            <StepperDiamondConnector active={activeSection === 'destinations'} />
            <TabsTrigger
              value="destinations"
              className="h-9 flex-initial shrink-0 rounded-xl border-0 bg-surface-tray px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground data-active:bg-card data-active:text-foreground data-active:shadow-[var(--shadow-clerk-card)]"
            >
              Tujuan Pengiriman Audio
            </TabsTrigger>
          </TabsList>
        </HorizontalScrollStrip>
      </div>
    </div>
  );
}
