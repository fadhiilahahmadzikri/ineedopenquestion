'use client';

import { useT } from '@/shared/i18n';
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

interface BranchChangeDialogProps {
  open: boolean;
  locale: string;
  supersededCount: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export function BranchChangeDialog({
  open,
  locale,
  supersededCount,
  onConfirm,
  onCancel,
}: BranchChangeDialogProps) {
  const t = useT(locale);
  return (
    <AlertDialog open={open} onOpenChange={(next) => (!next ? onCancel() : undefined)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.branchChangeTitle}</AlertDialogTitle>
          <AlertDialogDescription>{t.branchChangeBody(supersededCount)}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onCancel}>{t.cancel}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{t.branchChangeConfirm}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
