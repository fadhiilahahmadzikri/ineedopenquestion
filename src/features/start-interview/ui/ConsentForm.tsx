'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { detectCapabilities } from '@/shared/lib/voice';
import { useZodValidationPipeline } from '@/shared/model';
import { startSessionClient } from '../api/start.client';
import { consentFormPipeline } from '../model/consent-schema';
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
  existingSessionState = 'none',
  isAuthenticated = false,
}: ConsentFormProps) {
  const t = useT(locale);
  const router = useRouter();
  const [respondentName, setRespondentName] = useState('');
  const [showFreshStart, setShowFreshStart] = useState(existingSessionState === 'none');
  const [consentOpen, setConsentOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const resetOnRestore = () => setSubmitting(false);
    window.addEventListener('pageshow', resetOnRestore);
    return () => window.removeEventListener('pageshow', resetOnRestore);
  }, []);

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
          <RetroGhostMascot soundEnabled />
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
          submitting={submitting}
          onRespondentNameChange={setRespondentName}
          onRespondentNameBlur={() => validation.touch('respondentName')}
          onResume={() => router.push(PAGE_ROUTES.INTERVIEW_RUN(slug))}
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
