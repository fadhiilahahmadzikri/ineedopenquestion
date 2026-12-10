'use client';

import { ChevronUpIcon, SaveIcon, XIcon } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/shared/ui/drawer';
import { UnsavedChangesIndicator } from '@/shared/ui/unsaved-changes-indicator';
import {
  InterviewPublishCardBody,
  type InterviewPublishCardBodyProps,
} from './InterviewPublishCardBody';

interface InterviewBuilderMobileDrawerProps extends InterviewPublishCardBodyProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  showPublishCard: boolean;
  showCollapsedDock?: boolean;
  hasBottomSnackBar?: boolean;
}

/**
 * Non-blocking swipeable bottom drawer for Android/compact screens (< lg) that
 * slides up on builder events and optionally collapses into an elevated action dock
 * cleanly above the bottom SnackBar.
 */
export function InterviewBuilderMobileDrawer({
  open,
  onOpenChange,
  showPublishCard,
  showCollapsedDock = true,
  hasBottomSnackBar = false,
  ...bodyProps
}: InterviewBuilderMobileDrawerProps) {
  if (!showPublishCard) return null;

  const { isEditingExisting, submitting, unsavedChangesCount, selectedCount = 0 } = bodyProps;
  const actionTitle = isEditingExisting ? 'Simpan' : 'Terbitkan';
  const summaryLabel =
    selectedCount > 0
      ? `${selectedCount} pertanyaan dipilih`
      : unsavedChangesCount > 0
        ? `${unsavedChangesCount} perubahan belum disimpan`
        : 'Siap diterbitkan';

  return (
    <>
      {showCollapsedDock && !open ? (
        <div
          data-slot="builder-mobile-dock"
          className={
            hasBottomSnackBar
              ? 'fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 rounded-2xl border border-white/10 bg-surface-tray/95 p-1.5 shadow-[var(--shadow-clerk-dialog)] backdrop-blur-md lg:hidden'
              : 'fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 rounded-2xl border border-white/10 bg-surface-tray/95 p-1.5 shadow-[var(--shadow-clerk-dialog)] backdrop-blur-md lg:hidden'
          }
        >
          <div className="flex items-center gap-2 rounded-xl bg-card px-3 py-2 ring-1 ring-white/[0.08]">
            <button
              type="button"
              onClick={() => onOpenChange(true)}
              className="flex min-w-0 flex-1 items-center gap-2 text-left outline-none focus-visible:rounded-md focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronUpIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground">
                  Terbitkan &amp; Simpan
                </p>
                <p className="truncate text-[11px] text-muted-foreground">{summaryLabel}</p>
              </div>
            </button>

            <Button
              type="submit"
              form="interview-builder-form"
              size="default"
              disabled={submitting}
              className="h-10 shrink-0 max-md:h-11"
            >
              <SaveIcon data-icon="inline-start" aria-hidden="true" />
              {actionTitle}
            </Button>
          </div>
        </div>
      ) : null}

      <Drawer
        modal={false}
        open={open}
        onOpenChange={onOpenChange}
        swipeDirection="down"
        showSwipeHandle
      >
        <DrawerContent className="mx-auto max-w-xl rounded-t-2xl border-t border-white/10 bg-surface-tray p-1.5 pt-0 shadow-[var(--shadow-clerk-dialog)] lg:hidden">
          <DrawerHeader className="flex flex-row items-center justify-between gap-2 px-3.5 pt-1 pb-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <DrawerTitle className="text-sm font-semibold">Terbitkan &amp; Simpan</DrawerTitle>
              <UnsavedChangesIndicator count={unsavedChangesCount} />
            </div>
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Tutup panel terbitkan dan simpan"
                />
              }
            >
              <XIcon className="size-3.5" aria-hidden="true" />
            </DrawerClose>
          </DrawerHeader>

          <div className="max-h-[70dvh] overflow-y-auto px-0.5 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
            <InterviewPublishCardBody {...bodyProps} />
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}
