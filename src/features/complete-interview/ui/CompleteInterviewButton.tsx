'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';
import { completeSessionClient } from '../api/complete.client';

interface CompleteInterviewButtonProps {
  sessionId: string;
  slug: string;
  locale: string;
  disabled?: boolean;
}

export function CompleteInterviewButton({
  sessionId,
  slug,
  locale,
  disabled,
}: CompleteInterviewButtonProps) {
  const t = useT(locale);
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleComplete() {
    if (submitting || disabled) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await completeSessionClient(sessionId);
      router.push(PAGE_ROUTES.INTERVIEW_DONE(slug));
    } catch (err) {
      if (err instanceof ApiHttpError) {
        setErrorMsg(t.errors[err.code] ?? err.message);
      } else {
        setErrorMsg(t.errors.internal_error ?? 'Error');
      }
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {errorMsg ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      ) : null}
      <Button
        type="button"
        size="lg"
        className="h-12 w-full rounded-xl"
        disabled={disabled || submitting}
        onClick={handleComplete}
      >
        {submitting ? <Spinner data-icon="inline-start" /> : null}
        {t.submitAnswers}
      </Button>
    </div>
  );
}
