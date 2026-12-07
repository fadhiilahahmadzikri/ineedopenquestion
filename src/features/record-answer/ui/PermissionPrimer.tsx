'use client';

import { MicIcon } from 'lucide-react';
import { useT } from '@/shared/i18n';
import { Alert, AlertDescription, AlertTitle } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';

interface PermissionPrimerProps {
  locale: string;
  onAllow: () => void;
  onCancel: () => void;
}

export function PermissionPrimer({ locale, onAllow, onCancel }: PermissionPrimerProps) {
  const t = useT(locale);
  return (
    <Alert className="w-full text-left">
      <MicIcon />
      <AlertTitle>{t.allowMicTitle}</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <p>{t.allowMicBody}</p>
        <div className="flex flex-col gap-2">
          <Button type="button" size="lg" className="h-12 w-full rounded-xl" onClick={onAllow}>
            {t.allowMic}
          </Button>
          <Button type="button" variant="ghost" className="h-11 w-full rounded-xl" onClick={onCancel}>
            {t.cancel}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
