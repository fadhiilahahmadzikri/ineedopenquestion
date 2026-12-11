'use client';

import { useState, type ComponentProps, type ElementType, type ReactNode } from 'react';
import { CheckSquareIcon, ChevronDownIcon, XIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Button } from './button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from './drawer';

type TopperRootProps = Omit<ComponentProps<typeof Drawer>, 'swipeDirection'> & {
  showSwipeHandle?: boolean;
  stacked?: boolean;
};

/**
 * Top-down inverted drawer built on Drawer (swipeDirection="up") with Clerk tray aesthetics
 * and safe-area top spacing. Supports modal overlay and non-blocking (modal={false}) toolbars.
 */
export function Topper({
  showSwipeHandle = true,
  modal = true,
  stacked = false,
  ...props
}: TopperRootProps) {
  return (
    <Drawer
      modal={modal}
      stacked={stacked}
      swipeDirection="up"
      showSwipeHandle={showSwipeHandle}
      {...props}
    />
  );
}

export function TopperTrigger({ ...props }: ComponentProps<typeof DrawerTrigger>) {
  return <DrawerTrigger data-slot="topper-trigger" {...props} />;
}

export function TopperClose({ ...props }: ComponentProps<typeof DrawerClose>) {
  return <DrawerClose data-slot="topper-close" {...props} />;
}

export function TopperContent({
  className,
  children,
  ...props
}: ComponentProps<typeof DrawerContent>) {
  return (
    <DrawerContent
      data-slot="topper-content"
      className={cn(
        'mx-auto max-w-2xl rounded-b-2xl border-b border-border/75 bg-surface-tray p-2 pb-1.5 pt-[calc(0.5rem+env(safe-area-inset-top))] shadow-[var(--shadow-clerk-dialog)]',
        className,
      )}
      {...props}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-card ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
        {children}
      </div>
    </DrawerContent>
  );
}

export function TopperHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <DrawerHeader
      data-slot="topper-header"
      className={cn('px-4 pt-3.5 pb-2', className)}
      {...props}
    />
  );
}

export function TopperTitle({ className, ...props }: ComponentProps<typeof DrawerTitle>) {
  return (
    <DrawerTitle
      data-slot="topper-title"
      className={cn('text-base font-semibold tracking-tight text-foreground', className)}
      {...props}
    />
  );
}

export function TopperDescription({
  className,
  ...props
}: ComponentProps<typeof DrawerDescription>) {
  return (
    <DrawerDescription
      data-slot="topper-description"
      className={cn('text-xs leading-relaxed text-muted-foreground', className)}
      {...props}
    />
  );
}

export function TopperBody({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="topper-body"
      className={cn('min-h-0 flex-1 overflow-y-auto px-4 py-3', className)}
      {...props}
    />
  );
}

export function TopperFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <DrawerFooter
      data-slot="topper-footer"
      className={cn('px-4 pt-1 pb-3.5', className)}
      {...props}
    />
  );
}

interface ExpandableTopperTitleProps {
  title: string;
  subtitle?: string;
  topperHeading?: string;
  as?: 'h1' | 'h2';
  className?: string;
}

/**
 * Interactive single-line truncated heading that opens Topper on tap/click so users
 * can read the complete wrapped title without truncation anywhere.
 */
export function ExpandableTopperTitle({
  title,
  subtitle,
  topperHeading = 'Judul Lengkap',
  as = 'h1',
  className,
}: ExpandableTopperTitleProps) {
  const [open, setOpen] = useState(false);
  const HeadingTag: ElementType = as;

  return (
    <>
      <HeadingTag className={cn('min-w-0', className)}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Lihat judul lengkap: ${title}`}
          title={title}
          className="group flex max-w-full min-w-0 cursor-pointer items-center gap-1 rounded-md py-1 text-left transition-colors outline-none hover:text-foreground/85 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="block min-w-0 truncate">{title}</span>
          <ChevronDownIcon
            className="size-3.5 shrink-0 text-muted-foreground/70 transition-transform group-hover:translate-y-0.5 md:opacity-0 md:group-hover:opacity-100"
            aria-hidden="true"
          />
        </button>
      </HeadingTag>

      <Topper open={open} onOpenChange={setOpen}>
        <TopperContent className="max-w-xl">
          <TopperHeader className="flex flex-row items-start justify-between gap-3 pb-1">
            <TopperTitle className="text-xs font-medium text-muted-foreground">
              {topperHeading}
            </TopperTitle>
            <TopperClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Tutup panel judul"
                />
              }
            >
              <XIcon aria-hidden="true" />
            </TopperClose>
          </TopperHeader>
          <TopperBody className="space-y-1.5 pt-1 pb-4">
            <p className="text-lg leading-snug font-semibold break-words text-foreground">
              {title}
            </p>
            {subtitle ? (
              <p className="text-xs break-words text-muted-foreground">{subtitle}</p>
            ) : null}
          </TopperBody>
        </TopperContent>
      </Topper>
    </>
  );
}

interface BulkSelectionTopperProps {
  open: boolean;
  summaryLabel: string;
  allSelected?: boolean;
  selectAllLabel?: string;
  clearAllLabel?: string;
  cancelLabel?: string;
  disabled?: boolean;
  ariaLabel?: string;
  onToggleSelectAll?: () => void;
  onCancel: () => void;
  children: ReactNode;
}

/**
 * Non-blocking top-edge Topper for bulk selection actions so search and filter bars inside
 * lists never jump, wrap, or shrink while items stay interactive beneath it.
 */
export function BulkSelectionTopper({
  open,
  summaryLabel,
  allSelected = false,
  selectAllLabel = 'Pilih Semua',
  clearAllLabel = 'Lepas Semua',
  cancelLabel = 'Batalkan',
  disabled = false,
  ariaLabel = 'Panel aksi pilihan massal',
  onToggleSelectAll,
  onCancel,
  children,
}: BulkSelectionTopperProps) {
  return (
    <Topper
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
      modal={false}
      disablePointerDismissal
      showSwipeHandle={false}
    >
      <TopperContent
        role="region"
        aria-label={ariaLabel}
        className="max-w-xl"
      >
        <div className="flex flex-col gap-2.5 p-3 sm:p-3.5">
          <div className="flex items-center justify-between gap-2">
            <TopperTitle className="text-sm font-semibold tabular-nums text-foreground">
              {summaryLabel}
            </TopperTitle>
          </div>

          <div
            data-slot="bulk-selection-actions"
            className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end"
          >
            {children}
            {onToggleSelectAll ? (
              <Button
                type="button"
                variant="outline"
                size="default"
                disabled={disabled}
                onClick={onToggleSelectAll}
                className="h-10 w-full max-md:h-11 sm:w-auto"
              >
                <CheckSquareIcon data-icon="inline-start" aria-hidden="true" />
                {allSelected ? clearAllLabel : selectAllLabel}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="default"
              disabled={disabled}
              onClick={onCancel}
              className="h-10 w-full max-md:h-11 sm:w-auto"
            >
              {cancelLabel}
            </Button>
          </div>
        </div>
      </TopperContent>
    </Topper>
  );
}
