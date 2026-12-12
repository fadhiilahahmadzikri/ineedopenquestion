'use client';

import { useId, useState, type ReactNode } from 'react';
import { ChevronDownIcon, XIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Button } from './button';
import { FieldError } from './field';
import { GROUPED_ITEM_PADDING_CLASS, GroupedListItem } from './grouped-list';
import { Switch } from './switch';
import {
  Topper,
  TopperBody,
  TopperClose,
  TopperContent,
  TopperDescription,
  TopperFooter,
  TopperHeader,
  TopperTitle,
} from './topper';

export interface SettingToggleRowProps {
  title: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  itemProps?: React.ComponentProps<'div'>;
}

/**
 * Classification 1: Immediate boolean setting row without secondary input or Topper drawer.
 */
export function SettingToggleRow({
  title,
  description,
  checked,
  onCheckedChange,
  ariaLabel,
  disabled = false,
  className,
  itemProps,
}: SettingToggleRowProps) {
  const switchId = useId();

  return (
    <GroupedListItem
      interactive
      {...itemProps}
      className={cn(
        'flex min-h-[4.25rem] items-center justify-between gap-4',
        className,
        itemProps?.className,
      )}
    >
      <label
        htmlFor={switchId}
        className={cn(
          'min-w-0 flex-1 space-y-0.5',
          disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
        )}
      >
        <span className="block text-sm font-medium text-foreground">{title}</span>
        {description ? (
          <span className="block text-xs leading-relaxed text-muted-foreground">{description}</span>
        ) : null}
      </label>
      <Switch
        id={switchId}
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel ?? title}
        onCheckedChange={onCheckedChange}
      />
    </GroupedListItem>
  );
}

interface TopperAdjustDrawerProps {
  open: boolean;
  title: string;
  description?: string;
  saveLabel?: string;
  cancelLabel?: string;
  saveDisabled?: boolean;
  stacked?: boolean;
  onCancel: () => void;
  onSave: () => void;
  children: ReactNode;
}

/**
 * Shared top-down drawer shell for staged adjustment controls with explicit Batal/Simpan actions.
 */
export function TopperAdjustDrawer({
  open,
  title,
  description,
  saveLabel = 'Simpan',
  cancelLabel = 'Batal',
  saveDisabled = false,
  stacked = false,
  onCancel,
  onSave,
  children,
}: TopperAdjustDrawerProps) {
  return (
    <Topper
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
      stacked={stacked}
    >
      <TopperContent className="max-w-md">
        <TopperHeader className="flex flex-row items-start justify-between gap-3 border-b border-border/50 pb-3">
          <div className="min-w-0 space-y-0.5">
            <TopperTitle>{title}</TopperTitle>
            {description ? <TopperDescription>{description}</TopperDescription> : null}
          </div>
          <TopperClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Tutup ${title}`}
              />
            }
          >
            <XIcon aria-hidden="true" />
          </TopperClose>
        </TopperHeader>

        <TopperBody className="space-y-3 py-4">{children}</TopperBody>

        <TopperFooter className="flex-row items-center justify-end gap-2 border-t border-border/50 pt-3">
          <Button type="button" variant="outline" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button type="button" disabled={saveDisabled} onClick={onSave}>
            {saveLabel}
          </Button>
        </TopperFooter>
      </TopperContent>
    </Topper>
  );
}

export interface TopperAdjustRowProps {
  id?: string;
  title: string;
  description?: string;
  valueLabel: string;
  drawerTitle: string;
  drawerDescription?: string;
  saveLabel?: string;
  cancelLabel?: string;
  saveDisabled?: boolean;
  error?: string;
  disabled?: boolean;
  stacked?: boolean;
  onPrepareOpen?: () => void;
  onSave: () => boolean | void;
  onCancel?: () => void;
  children: ReactNode;
  className?: string;
  itemProps?: React.ComponentProps<'div'>;
}

/**
 * Classification 2a: Always-active value row displaying current value on the right
 * and opening a Topper drawer for focused input adjustment.
 */
export function TopperAdjustRow({
  id,
  title,
  description,
  valueLabel,
  drawerTitle,
  drawerDescription,
  saveLabel,
  cancelLabel,
  saveDisabled,
  error,
  disabled = false,
  stacked = false,
  onPrepareOpen,
  onSave,
  onCancel,
  children,
  className,
  itemProps,
}: TopperAdjustRowProps) {
  const [open, setOpen] = useState(false);

  function handleOpen() {
    if (disabled) return;
    onPrepareOpen?.();
    setOpen(true);
  }

  function handleCancel() {
    onCancel?.();
    setOpen(false);
  }

  function handleSave() {
    const res = onSave();
    if (res !== false) {
      setOpen(false);
    }
  }

  return (
    <GroupedListItem
      flush
      interactive
      {...itemProps}
      className={cn(className, itemProps?.className)}
    >
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${title}: ${valueLabel}`}
        onClick={handleOpen}
        className={cn(
          'flex min-h-[4.25rem] w-full cursor-pointer items-center justify-between gap-4 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-50',
          GROUPED_ITEM_PADDING_CLASS,
        )}
      >
        <span className="min-w-0 flex-1 space-y-0.5">
          <span className="block text-sm font-medium text-foreground">{title}</span>
          {description ? (
            <span className="block text-xs leading-relaxed text-muted-foreground">
              {description}
            </span>
          ) : null}
        </span>

        <span className="inline-flex max-w-[45%] shrink-0 items-center gap-1.5 text-right">
          <span className="truncate text-xs font-medium tabular-nums text-foreground sm:text-sm">
            {valueLabel}
          </span>
          <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </span>
      </button>

      {error ? (
        <div className="px-(--section-card-px,1rem) pb-3">
          <FieldError errors={[{ message: error }]} />
        </div>
      ) : null}

      <TopperAdjustDrawer
        open={open}
        title={drawerTitle}
        description={drawerDescription}
        saveLabel={saveLabel}
        cancelLabel={cancelLabel}
        saveDisabled={saveDisabled}
        stacked={stacked}
        onCancel={handleCancel}
        onSave={handleSave}
      >
        {children}
      </TopperAdjustDrawer>
    </GroupedListItem>
  );
}

export interface TopperToggleAdjustRowProps {
  id?: string;
  title: string;
  description: string;
  checked: boolean;
  valueLabel?: string;
  drawerTitle: string;
  drawerDescription?: string;
  switchAriaLabel?: string;
  editAriaLabel?: string;
  saveLabel?: string;
  cancelLabel?: string;
  saveDisabled?: boolean;
  error?: string;
  disabled?: boolean;
  stacked?: boolean;
  onDisable: () => void;
  onPrepareOpen: () => void;
  onConfirmSave: () => boolean | void;
  onCancel?: () => void;
  children: ReactNode;
  className?: string;
  itemProps?: React.ComponentProps<'div'>;
}

/**
 * Classification 2b: Switch-gated setting row whose configuration lives in a Topper drawer.
 * Turning ON or clicking the row opens Topper; Save commits and activates; Cancel preserves prior state;
 * turning OFF disables immediately without opening the drawer.
 */
export function TopperToggleAdjustRow({
  id,
  title,
  description,
  checked,
  valueLabel,
  drawerTitle,
  drawerDescription,
  switchAriaLabel,
  editAriaLabel,
  saveLabel,
  cancelLabel,
  saveDisabled,
  error,
  disabled = false,
  stacked = false,
  onDisable,
  onPrepareOpen,
  onConfirmSave,
  onCancel,
  children,
  className,
  itemProps,
}: TopperToggleAdjustRowProps) {
  const [open, setOpen] = useState(false);

  function openDrawer() {
    if (disabled) return;
    onPrepareOpen();
    setOpen(true);
  }

  function handleSwitchChange(nextChecked: boolean) {
    if (!nextChecked) {
      setOpen(false);
      onDisable();
      return;
    }
    openDrawer();
  }

  function handleCancel() {
    onCancel?.();
    setOpen(false);
  }

  function handleSave() {
    const res = onConfirmSave();
    if (res !== false) {
      setOpen(false);
    }
  }

  return (
    <GroupedListItem
      flush
      interactive
      {...itemProps}
      className={cn(className, itemProps?.className)}
    >
      <div className="flex min-h-[4.25rem] items-center gap-3 pr-(--section-card-px,1rem)">
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={
            editAriaLabel ??
            (checked && valueLabel ? `${title}: ${valueLabel}. Ubah` : title)
          }
          onClick={openDrawer}
          className="flex min-h-[4.25rem] min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 py-3.5 pl-(--section-card-px,1rem) text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-50 sm:py-4"
        >
          <span className="min-w-0 flex-1 space-y-0.5">
            <span className="block text-sm font-medium text-foreground">{title}</span>
            <span className="block text-xs leading-relaxed text-muted-foreground">
              {description}
            </span>
          </span>

          {checked && valueLabel ? (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium tabular-nums text-foreground sm:text-sm">
              <span>{valueLabel}</span>
              <ChevronDownIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            </span>
          ) : null}
        </button>

        <Switch
          checked={checked}
          disabled={disabled}
          aria-label={switchAriaLabel ?? title}
          onCheckedChange={handleSwitchChange}
        />
      </div>

      {error ? (
        <div className="px-(--section-card-px,1rem) pb-3">
          <FieldError errors={[{ message: error }]} />
        </div>
      ) : null}

      <TopperAdjustDrawer
        open={open}
        title={drawerTitle}
        description={drawerDescription}
        saveLabel={saveLabel}
        cancelLabel={cancelLabel}
        saveDisabled={saveDisabled}
        stacked={stacked}
        onCancel={handleCancel}
        onSave={handleSave}
      >
        {children}
      </TopperAdjustDrawer>
    </GroupedListItem>
  );
}
