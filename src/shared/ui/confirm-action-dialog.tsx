'use client';

import type * as React from 'react';
import { DownloadIcon } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';

export interface ConfirmBackupAction {
  label?: string;
  pendingLabel?: string;
  pending?: boolean;
  disabled?: boolean;
  onConfirmWithBackup: () => void | Promise<void>;
}

export interface ConfirmActionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  confirmLabel?: string;
  pendingLabel?: string;
  cancelLabel?: string;
  variant?: 'default' | 'destructive';
  pending?: boolean;
  confirmDisabled?: boolean;
  backupAction?: ConfirmBackupAction;
  onConfirm: () => void | Promise<void>;
}

/**
 * Minimalist confirmation dialog backed by shadcn AlertDialog.
 * Shared across create, update, publish, toggle, archive, delete, and purge flows,
 * with an optional pre-deletion local backup action (`Backup & Hapus`).
 */
export function ConfirmActionDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel = 'Ya, Lanjutkan',
  pendingLabel,
  cancelLabel = 'Batal',
  variant = 'default',
  pending = false,
  confirmDisabled = false,
  backupAction,
  onConfirm,
}: ConfirmActionDialogProps) {
  const backupPending = Boolean(backupAction?.pending);
  const anyPending = pending || backupPending;

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (anyPending) return;
        onOpenChange(nextOpen);
      }}
    >
      <AlertDialogContent
        size={children || backupAction ? 'default' : 'sm'}
        className={backupAction ? 'sm:max-w-md' : undefined}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description ? (
            <AlertDialogDescription>{description}</AlertDialogDescription>
          ) : null}
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={anyPending}>{cancelLabel}</AlertDialogCancel>
          {backupAction ? (
            <Button
              type="button"
              variant="outline"
              disabled={anyPending || backupAction.disabled}
              onClick={() => void backupAction.onConfirmWithBackup()}
            >
              {backupPending ? (
                <Spinner data-icon="inline-start" aria-hidden="true" />
              ) : (
                <DownloadIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {backupPending
                ? (backupAction.pendingLabel ?? 'Membackup...')
                : (backupAction.label ?? 'Backup & Hapus')}
            </Button>
          ) : null}
          <AlertDialogAction
            variant={variant}
            disabled={anyPending || confirmDisabled}
            onClick={() => void onConfirm()}
          >
            {pending ? <Spinner aria-hidden="true" /> : null}
            {pending && pendingLabel ? pendingLabel : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
