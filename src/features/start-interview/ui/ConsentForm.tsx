'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { detectCapabilities } from '@/shared/lib/voice';
import { createZodValidationPipeline, useZodValidationPipeline } from '@/shared/model';
import {
  useOptionalIntentTransition,
  useSyncIntentTransitionEnabled,
} from '@/shared/ui/intent-transition';
import { startSessionClient } from '../api/start.client';
import { createConsentFormSchema, parseOptionalRespondentAge } from '../model/consent-schema';
import { RetroGhostMascot } from '@/shared/ui/retro-ghost';
import { ConsentAgreementOverlay } from './ConsentAgreementOverlay';
import { OnboardingActionDock } from './OnboardingActionDock';
import { OnboardingHeader } from './OnboardingHeader';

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
  collectRespondentAge?: boolean;
  intentTransitionEnabled?: boolean;
  existingSessionState?: 'none' | 'in_progress' | 'completed';
  isAuthenticated?: boolean;
}

export function ConsentForm({
  slug,
  title,
  description,
  estimatedMinutes,
  locale,
  consent,
  collectRespondentName = false,
  collectRespondentAge = false,
  intentTransitionEnabled = false,
  existingSessionState = 'none',
  isAuthenticated = false,
}: ConsentFormProps) {
  const t = useT(locale);
  const router = useRouter();
  const intentTransition = useOptionalIntentTransition();
  useSyncIntentTransitionEnabled(intentTransitionEnabled);

  const navigateWithTransition = useCallback(
    (targetUrl: string) => {
      router.prefetch?.(targetUrl);
      if (intentTransition) {
        intentTransition.startTransition({
          onMidpoint: () => router.push(targetUrl),
        });
        return;
      }
      router.push(targetUrl);
    },
    [intentTransition, router],
  );
  const [respondentName, setRespondentName] = useState('');
  const [respondentAge, setRespondentAge] = useState('');
  const [showFreshStart, setShowFreshStart] = useState(existingSessionState === 'none');
  const [consentOpen, setConsentOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const resetOnRestore = () => setSubmitting(false);
    window.addEventListener('pageshow', resetOnRestore);
    return () => window.removeEventListener('pageshow', resetOnRestore);
  }, []);

  const localizedPipeline = useMemo(
    () => createZodValidationPipeline(createConsentFormSchema(locale)),
    [locale],
  );
  const validation = useZodValidationPipeline(localizedPipeline, {
    respondentName,
    respondentAge,
  });
  const respondentNameError = validation.getError('respondentName');
  const respondentAgeError = validation.getError('respondentAge');

  function handleRequestStart(e?: FormEvent) {
    e?.preventDefault();
    if (submitting) return;
    if (collectRespondentName || collectRespondentAge) {
      const res = validation.submit({ respondentName, respondentAge });
      if (!res.ok) {
        toast.error(res.firstError ?? 'Periksa data yang diisi sebelum memulai.');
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
      const parsedAge = collectRespondentAge
        ? parseOptionalRespondentAge(respondentAge)
        : undefined;
      const metadata = {
        ...(trimmedName ? { respondentName: trimmedName } : {}),
        ...(parsedAge !== undefined ? { respondentAge: parsedAge } : {}),
      };
      await startSessionClient({
        slug,
        consent: { version: consent.version },
        capability: capability as unknown as Record<string, unknown>,
        ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
      });
      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        void navigator.storage.persist().catch(() => {});
      }
      setConsentOpen(false);
      navigateWithTransition(PAGE_ROUTES.INTERVIEW_RUN(slug));
    } catch (err) {
      if (err instanceof ApiHttpError) {
        toast.error(t.errors[err.code] ?? err.message);
      } else {
        toast.error(t.errors.internal_error ?? 'Terjadi kesalahan saat memulai sesi.');
      }
      setSubmitting(false);
    }
  }

  return (
    <>
      <form
        onSubmit={handleRequestStart}
        noValidate
        className="flex flex-1 flex-col justify-between gap-6 pt-2 sm:pt-4"
      >
        <OnboardingHeader
          title={title}
          description={description}
          estimatedMinutes={estimatedMinutes}
          locale={locale}
        />

        <div
          data-slot="mascot-stage"
          className="flex min-h-36 flex-1 items-center justify-center sm:min-h-48"
        >
          <RetroGhostMascot decoyEnabled={!consentOpen} soundEnabled />
        </div>

        <OnboardingActionDock
          slug={slug}
          locale={locale}
          existingSessionState={existingSessionState}
          showFreshStart={showFreshStart}
          isAuthenticated={isAuthenticated}
          collectRespondentName={collectRespondentName}
          respondentName={respondentName}
          respondentNameError={respondentNameError}
          collectRespondentAge={collectRespondentAge}
          respondentAge={respondentAge}
          respondentAgeError={respondentAgeError}
          submitting={submitting}
          onRespondentNameChange={setRespondentName}
          onRespondentNameBlur={() => validation.touch('respondentName')}
          onRespondentAgeChange={setRespondentAge}
          onRespondentAgeBlur={() => validation.touch('respondentAge')}
          onResume={() => navigateWithTransition(PAGE_ROUTES.INTERVIEW_RUN(slug))}
          onNavigateDone={
            intentTransitionEnabled
              ? () => navigateWithTransition(PAGE_ROUTES.INTERVIEW_DONE(slug))
              : undefined
          }
          onShowFreshStart={() => setShowFreshStart(true)}
        />
      </form>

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
