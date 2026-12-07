'use client';

import { AlertCircleIcon } from 'lucide-react';
import { useT } from '@/shared/i18n';
import { detectBrowserHintTarget } from '@/shared/lib/voice';
import { Alert, AlertDescription, AlertTitle } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import type { RecordErrorReason } from '../model/types';

interface PermissionDeniedProps {
  locale: string;
  reason: RecordErrorReason;
  onRetry: () => void;
}

export function PermissionDenied({ locale, reason, onRetry }: PermissionDeniedProps) {
  const t = useT(locale);
  const browser = detectBrowserHintTarget();

  if (reason === 'too-short') {
    return (
      <Alert className="w-full text-left">
        <AlertCircleIcon />
        <AlertTitle>{t.nothingHeard}</AlertTitle>
        <AlertDescription className="flex flex-col gap-3">
          <Button type="button" size="lg" className="h-12 w-full rounded-xl" onClick={onRetry}>
            {t.tapToAnswer}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const title =
    reason === 'no-device'
      ? t.micNoDeviceTitle
      : reason === 'busy'
        ? t.micBusyTitle
        : reason === 'insecure'
          ? t.micInsecureTitle
          : t.micDeniedTitle;

  const body =
    reason === 'no-device'
      ? t.micNoDeviceBody
      : reason === 'busy'
        ? t.micBusyBody
        : reason === 'insecure'
          ? t.micInsecureBody
          : t.micDeniedSteps[browser];

  return (
    <Alert variant="destructive" className="w-full text-left">
      <AlertCircleIcon />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <p>{body}</p>
        <Button type="button" size="lg" className="h-12 w-full rounded-xl" onClick={onRetry}>
          {t.micRetryCheck}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
