'use client';

import { useState } from 'react';
import { CopyIcon, ExternalLinkIcon } from 'lucide-react';
import { useT } from '@/shared/i18n';
import { Alert, AlertDescription, AlertTitle } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';

interface UnsupportedBrowserProps {
  locale: string;
}

export function UnsupportedBrowser({ locale }: UnsupportedBrowserProps) {
  const t = useT(locale);
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Alert className="w-full text-left">
      <ExternalLinkIcon />
      <AlertTitle>{t.inAppBrowserTitle}</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <p>{t.inAppBrowserBody}</p>
        <Button type="button" size="lg" className="h-12 w-full rounded-xl" onClick={handleCopy}>
          <CopyIcon data-icon="inline-start" />
          {copied ? t.linkCopied : t.copyLink}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
