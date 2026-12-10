'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronRightIcon } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/shared/lib/utils';
import { TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { UnsavedChangesIndicator } from '@/shared/ui/unsaved-changes-indicator';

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
  unsavedChangesCount,
  aboveTabsSlot,
  stickyTopClassName = 'top-14',
}: {
  activeSection: BuilderSectionTab;
  questionCount: number;
  unsavedChangesCount: number;
  aboveTabsSlot?: ReactNode;
  stickyTopClassName?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const syncOverflowState = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollRight(el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    const rafId = requestAnimationFrame(syncOverflowState);
    const el = scrollContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      return () => cancelAnimationFrame(rafId);
    }
    const observer = new ResizeObserver(() => syncOverflowState());
    observer.observe(el);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [questionCount, syncOverflowState]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const activeTab = el.querySelector<HTMLElement>('[aria-selected="true"]');
    if (activeTab && typeof activeTab.scrollIntoView === 'function') {
      activeTab.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
    const rafId = requestAnimationFrame(syncOverflowState);
    return () => cancelAnimationFrame(rafId);
  }, [activeSection, syncOverflowState]);

  function handleScrollRight() {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (typeof el.scrollBy === 'function') {
      el.scrollBy({ left: 160, behavior: 'smooth' });
      return;
    }
    el.scrollLeft += 160;
    syncOverflowState();
  }

  return (
    <div
      className={cn(
        'sticky z-20 -mx-4 bg-background px-4 py-2.5 before:pointer-events-none before:absolute before:inset-x-0 before:-top-2 before:h-2 before:bg-background md:-mx-6 md:px-6 lg:mx-0 lg:px-0',
        stickyTopClassName,
      )}
    >
      <div className="flex flex-col gap-2">
        {aboveTabsSlot ? <div>{aboveTabsSlot}</div> : null}
        <div className="relative">
          <div
            ref={scrollContainerRef}
            onScroll={syncOverflowState}
            data-slot="stepper-scroll-strip"
            className={cn(
              'no-scrollbar w-full overflow-x-auto scroll-smooth',
              canScrollRight && 'pr-12',
            )}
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
          </div>

          {canScrollRight ? (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-background via-background/90 to-transparent"
              />
              <button
                type="button"
                onClick={handleScrollRight}
                aria-label="Geser tab langkah ke kanan"
                className="absolute top-1/2 right-0.5 z-20 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg border border-border/75 bg-card/95 text-foreground shadow-[var(--shadow-clerk-card)] transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="inline-flex items-center -space-x-2">
                  <motion.span
                    aria-hidden="true"
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : { opacity: [0.3, 1, 0.3], x: [0, 1.5, 0] }
                    }
                    transition={
                      prefersReducedMotion
                        ? undefined
                        : { duration: 1.4, repeat: Number.POSITIVE_INFINITY, ease: 'easeInOut' }
                    }
                    className="inline-flex"
                  >
                    <ChevronRightIcon className="size-3.5" />
                  </motion.span>
                  <motion.span
                    aria-hidden="true"
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : { opacity: [0.45, 1, 0.45], x: [0, 3, 0] }
                    }
                    transition={
                      prefersReducedMotion
                        ? undefined
                        : {
                            duration: 1.4,
                            delay: 0.18,
                            repeat: Number.POSITIVE_INFINITY,
                            ease: 'easeInOut',
                          }
                    }
                    className="inline-flex"
                  >
                    <ChevronRightIcon className="size-3.5" />
                  </motion.span>
                </span>
              </button>
            </>
          ) : null}
        </div>
        {unsavedChangesCount > 0 ? (
          <div className="flex justify-end lg:hidden">
            <UnsavedChangesIndicator count={unsavedChangesCount} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
