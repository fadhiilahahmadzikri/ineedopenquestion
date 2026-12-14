import { useCallback, useEffect, useRef, useState } from 'react';
import { useOptionalUnsavedNavigation } from '@/shared/model';

interface UseBuilderUnsavedGuardOptions {
  unsavedChangesCount: number;
  onSaveNow: () => Promise<boolean>;
}

/**
 * Protects unsaved builder edits against accidental page reloads, tab closes,
 * keyboard refresh shortcuts (F5 / Ctrl+R / Cmd+R), and in-app link navigation.
 * Allows unrestricted refresh & navigation when unsavedChangesCount === 0.
 */
export function useBuilderUnsavedGuard({
  unsavedChangesCount,
  onSaveNow,
}: UseBuilderUnsavedGuardOptions) {
  const navContext = useOptionalUnsavedNavigation();
  const [leavePromptOpen, setLeavePromptOpen] = useState(false);
  const [savingBeforeLeave, setSavingBeforeLeave] = useState(false);

  const dirtyRef = useRef(unsavedChangesCount > 0);
  const pendingProceedRef = useRef<(() => void) | null>(null);
  const skipBeforeUnloadRef = useRef(false);

  useEffect(() => {
    dirtyRef.current = unsavedChangesCount > 0;
  }, [unsavedChangesCount]);

  useEffect(() => {
    if (!navContext) return;
    return navContext.registerGuard({
      isDirty: () => dirtyRef.current && !skipBeforeUnloadRef.current,
      onRequestLeave: (proceed) => {
        pendingProceedRef.current = proceed;
        setLeavePromptOpen(true);
      },
    });
  }, [navContext]);

  useEffect(() => {
    if (unsavedChangesCount <= 0) return;

    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (skipBeforeUnloadRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    }

    function onKeyDown(event: KeyboardEvent) {
      const isF5 = event.key === 'F5';
      const isCtrlReload = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'r';
      if (!isF5 && !isCtrlReload) return;
      if (!dirtyRef.current || skipBeforeUnloadRef.current) return;

      event.preventDefault();
      pendingProceedRef.current = () => {
        skipBeforeUnloadRef.current = true;
        window.location.reload();
      };
      setLeavePromptOpen(true);
    }

    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('keydown', onKeyDown, { capture: true });
    };
  }, [unsavedChangesCount]);

  const confirmLeaveWithoutSaving = useCallback(() => {
    const proceed = pendingProceedRef.current;
    pendingProceedRef.current = null;
    skipBeforeUnloadRef.current = true;
    setLeavePromptOpen(false);
    proceed?.();
  }, []);

  const confirmSaveAndContinue = useCallback(async () => {
    if (savingBeforeLeave) return;
    setSavingBeforeLeave(true);
    try {
      const saved = await onSaveNow();
      if (!saved) {
        setLeavePromptOpen(false);
        pendingProceedRef.current = null;
        return;
      }
      const proceed = pendingProceedRef.current;
      pendingProceedRef.current = null;
      skipBeforeUnloadRef.current = true;
      setLeavePromptOpen(false);
      proceed?.();
    } finally {
      setSavingBeforeLeave(false);
    }
  }, [onSaveNow, savingBeforeLeave]);

  const cancelLeavePrompt = useCallback(() => {
    pendingProceedRef.current = null;
    setLeavePromptOpen(false);
  }, []);

  return {
    leavePromptOpen,
    savingBeforeLeave,
    setLeavePromptOpen: (next: boolean) => {
      if (!next) cancelLeavePrompt();
    },
    confirmSaveAndContinue,
    confirmLeaveWithoutSaving,
    cancelLeavePrompt,
  };
}
