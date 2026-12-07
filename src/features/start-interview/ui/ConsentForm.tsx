'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { detectCapabilities } from '@/shared/lib/voice';
import { useZodValidationPipeline } from '@/shared/model';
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
import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Spinner } from '@/shared/ui/spinner';
import { startSessionClient } from '../api/start.client';
import { consentFormPipeline } from '../model/consent-schema';
import { ConsentAgreementOverlay } from './ConsentAgreementOverlay';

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
  collectRespondentName?: boolean;
  existingSessionState?: 'none' | 'in_progress' | 'completed';
}

export function ConsentForm({
  slug,
  title,
  description,
  estimatedMinutes,
  locale,
  consent,
  collectRespondentName = false,
  existingSessionState = 'none',
}: ConsentFormProps) {
  const t = useT(locale);
  const router = useRouter();
  const [respondentName, setRespondentName] = useState('');
  const [showFreshStart, setShowFreshStart] = useState(existingSessionState === 'none');
  const [consentOpen, setConsentOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const validation = useZodValidationPipeline(consentFormPipeline, { respondentName });
  const respondentNameError = validation.getError('respondentName');

  function handleRequestStart(e?: FormEvent) {
    e?.preventDefault();
    if (submitting) return;
    if (collectRespondentName) {
      const res = validation.submit({ respondentName });
      if (!res.ok) {
        toast.error(res.firstError ?? 'Periksa nama panggilan yang diisi.');
        return;
      }
    }
    setConsentOpen(true);
  }

  async function handleConfirmStart() {
    if (submitting) return;
    setSubmitting(true);
    try {
      const capability = detectCapabilities();
      const trimmedName = respondentName.trim();
      await startSessionClient({
        slug,
        consent: { version: consent.version },
        capability: capability as unknown as Record<string, unknown>,
        ...(trimmedName ? { metadata: { respondentName: trimmedName } } : {}),
      });
      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        void navigator.storage.persist().catch(() => {});
      }
      setConsentOpen(false);
      router.push(PAGE_ROUTES.INTERVIEW_RUN(slug));
    } catch (err) {
      if (err instanceof ApiHttpError) {
        toast.error(t.errors[err.code] ?? err.message);
      } else {
        toast.error(t.errors.internal_error ?? 'Terjadi kesalahan saat memulai sesi.');
      }
      setSubmitting(false);
    }
  }

  const hasIntroContent =
    existingSessionState !== 'none' || (showFreshStart && collectRespondentName);

  return (
    <>
      <Card className="w-full border-border/80 bg-card/90 backdrop-blur">
        <form
          onSubmit={handleRequestStart}
          noValidate
          className="flex flex-col gap-(--card-spacing)"
        >
          <CardHeader className="gap-2">
            <CardTitle className="text-xl font-semibold tracking-tight text-balance">
              {title}
            </CardTitle>
            {description ? <CardDescription className="text-sm">{description}</CardDescription> : null}
            {estimatedMinutes ? (
              <p className="text-xs text-muted-foreground">
                {t.estimatedDuration(estimatedMinutes)}
              </p>
            ) : null}
          </CardHeader>

          {hasIntroContent ? (
            <CardContent className="flex flex-col gap-4">
              {existingSessionState === 'in_progress' ? (
                <Alert>
                  <AlertDescription>{t.resumeNotice}</AlertDescription>
                </Alert>
              ) : null}

              {existingSessionState === 'completed' ? (
                <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/40 p-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <CheckCircle2Icon className="size-4 text-primary" aria-hidden="true" />
                    <span>{t.alreadyCompletedTitle}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{t.alreadyCompletedBody}</p>
                </div>
              ) : null}

              {showFreshStart && collectRespondentName ? (
                <Field data-invalid={Boolean(respondentNameError)}>
                  <FieldLabel htmlFor="respondent-name">{t.respondentNameLabel}</FieldLabel>
                  <Input
                    id="respondent-name"
                    placeholder={t.respondentNamePlaceholder}
                    value={respondentName}
                    aria-invalid={Boolean(respondentNameError) || undefined}
                    onChange={(e) => setRespondentName(e.target.value)}
                    onBlur={() => validation.touch('respondentName')}
                  />
                  <FieldError
                    errors={respondentNameError ? [{ message: respondentNameError }] : undefined}
                  />
                </Field>
              ) : null}
            </CardContent>
          ) : null}

          <CardFooter className="flex flex-col gap-2.5">
            {existingSessionState === 'in_progress' ? (
              <Button
                type="button"
                size="lg"
                className="h-12 w-full rounded-xl"
                onClick={() => router.push(PAGE_ROUTES.INTERVIEW_RUN(slug))}
              >
                {t.resumeInterview}
              </Button>
            ) : null}

            {existingSessionState === 'completed' ? (
              <Button
                render={<Link href={PAGE_ROUTES.INTERVIEW_DONE(slug)} />}
                nativeButton={false}
                size="lg"
                className="h-12 w-full rounded-xl"
              >
                {t.viewCompletionSummary}
              </Button>
            ) : null}

            {showFreshStart ? (
              <Button
                type="submit"
                size="lg"
                variant={existingSessionState === 'none' ? 'default' : 'secondary'}
                className="h-12 w-full rounded-xl"
                disabled={submitting}
              >
                {submitting ? <Spinner data-icon="inline-start" aria-hidden="true" /> : null}
                {t.start}
              </Button>
            ) : (
              <button
                type="button"
                onClick={() => setShowFreshStart(true)}
                className="mt-1 min-h-10 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                {t.startFreshSession}
              </button>
            )}
          </CardFooter>
        </form>
      </Card>

      <ConsentAgreementOverlay
        open={consentOpen}
        onOpenChange={setConsentOpen}
        locale={locale}
        consent={{ title: consent.title, body: consent.body }}
        submitting={submitting}
        onConfirmStart={handleConfirmStart}
      />
    </>
  );
}
