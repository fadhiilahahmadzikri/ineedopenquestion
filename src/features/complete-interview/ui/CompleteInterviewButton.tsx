'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { Button } from '@/shared/ui/button';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import { useOptionalIntentTransition } from '@/shared/ui/intent-transition';
import { Spinner } from '@/shared/ui/spinner';
import { completeSessionClient } from '../api/complete.client';

interface CompleteInterviewButtonProps {
  sessionId: string;
  slug: string;
  locale: string;
  disabled?: boolean;
  onBeforeComplete?: () => Promise<boolean>;
}

export function CompleteInterviewButton({
  sessionId,
  slug,
  locale,
  disabled,
  onBeforeComplete,
}: CompleteInterviewButtonProps) {
  const t = useT(locale);
  const router = useRouter();
  const intentTransition = useOptionalIntentTransition();
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function handleComplete() {
    if (submitting || disabled) return;
    setSubmitting(true);
    try {
      if (onBeforeComplete) {
        const synced = await onBeforeComplete();
        if (!synced) {
          setConfirmOpen(false);
          setSubmitting(false);
          return;
        }
      }
      await completeSessionClient(sessionId);
      const doneUrl = PAGE_ROUTES.INTERVIEW_DONE(slug);
      router.prefetch?.(doneUrl);
      setConfirmOpen(false);
      if (intentTransition) {
        intentTransition.startTransition({
          onMidpoint: () => router.replace(doneUrl),
        });
        return;
      }
      router.replace(doneUrl);
    } catch (err) {
      setConfirmOpen(false);
      if (err instanceof ApiHttpError) {
        toast.error(t.errors[err.code] ?? err.message);
      } else {
        toast.error(t.errors.internal_error ?? 'Gagal mengirim jawaban.');
      }
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        size="lg"
        className="h-12 w-full rounded-xl"
        disabled={disabled || submitting}
        onClick={() => setConfirmOpen(true)}
      >
        {submitting ? <Spinner data-icon="inline-start" /> : null}
        {t.submitAnswers}
      </Button>

      <ConfirmActionDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={locale === 'en-US' ? 'Submit all answers now?' : 'Kirim semua jawaban sekarang?'}
        description={
          locale === 'en-US'
            ? 'Your answers will be finalized and you cannot edit them afterwards.'
            : 'Jawaban Anda akan difinalisasi dan tidak dapat diubah kembali setelah dikirim.'
        }
        confirmLabel={t.submitAnswers}
        cancelLabel={locale === 'en-US' ? 'Cancel' : 'Batal'}
        pending={submitting}
        onConfirm={() => void handleComplete()}
      />
    </>
  );
}
