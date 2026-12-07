'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { detectCapabilities } from '@/shared/lib/voice';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field, FieldLabel } from '@/shared/ui/field';
import { Spinner } from '@/shared/ui/spinner';
import { startSessionClient } from '../api/start.client';

interface ConsentFormProps {
  slug: string;
  title: string;
  description?: string;
  estimatedMinutes?: number;
  locale: string;
  consent: {
    version: string;
    title: string;
    body: string;
  };
  hasExistingSession?: boolean;
}

export function ConsentForm({
  slug,
  title,
  description,
  estimatedMinutes,
  locale,
  consent,
  hasExistingSession = false,
}: ConsentFormProps) {
  const t = useT(locale);
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleStart() {
    if (!agreed || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const capability = detectCapabilities();
      await startSessionClient({
        slug,
        consent: { version: consent.version },
        capability: capability as unknown as Record<string, unknown>,
      });
      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        void navigator.storage.persist().catch(() => {});
      }
      router.push(PAGE_ROUTES.INTERVIEW_RUN(slug));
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
    <Card className="w-full border-border/80 bg-card/90 backdrop-blur">
      <CardHeader className="gap-2">
        <CardTitle className="text-xl font-semibold tracking-tight text-balance">{title}</CardTitle>
        {description ? <CardDescription className="text-sm">{description}</CardDescription> : null}
        {estimatedMinutes ? (
          <p className="text-xs text-muted-foreground">{t.estimatedDuration(estimatedMinutes)}</p>
        ) : null}
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="rounded-lg border border-border/80 bg-background/60 p-4">
          <h2 className="mb-1.5 text-sm font-medium text-foreground">{consent.title}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{consent.body}</p>
        </div>

        <Field orientation="horizontal" className="items-start gap-3">
          <Checkbox
            id="consent-checkbox"
            checked={agreed}
            onCheckedChange={(checked) => setAgreed(checked === true)}
            className="mt-0.5 size-5"
          />
          <FieldLabel htmlFor="consent-checkbox" className="text-sm leading-snug font-normal">
            {t.consentCheckboxLabel}
          </FieldLabel>
        </Field>

        {errorMsg ? (
          <Alert variant="destructive">
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
        ) : null}
      </CardContent>

      <CardFooter className="flex flex-col gap-2.5">
        {hasExistingSession ? (
          <Button
            type="button"
            size="lg"
            className="h-12 w-full rounded-xl"
            onClick={() => router.push(PAGE_ROUTES.INTERVIEW_RUN(slug))}
          >
            {t.resumeInterview}
          </Button>
        ) : null}

        <Button
          type="button"
          size="lg"
          variant={hasExistingSession ? 'secondary' : 'default'}
          className="h-12 w-full rounded-xl"
          disabled={!agreed || submitting}
          onClick={handleStart}
        >
          {submitting ? <Spinner data-icon="inline-start" /> : null}
          {t.start}
        </Button>
      </CardFooter>
    </Card>
  );
}
