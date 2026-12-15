'use client';

import Link from 'next/link';
import { CheckCircle2Icon } from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Field, FieldError } from '@/shared/ui/field';
import { FloatingLabelInput } from '@/shared/ui/floating-label-input';
import { Spinner } from '@/shared/ui/spinner';
import { CreateOwnInterviewPrompt } from './CreateOwnInterviewPrompt';

interface OnboardingActionDockProps {
  slug: string;
  locale: string;
  existingSessionState: 'none' | 'in_progress' | 'completed';
  showFreshStart: boolean;
  isAuthenticated?: boolean;
  collectRespondentName: boolean;
  respondentName: string;
  respondentNameError?: string;
  collectRespondentAge: boolean;
  respondentAge: string;
  respondentAgeError?: string;
  submitting: boolean;
  onRespondentNameChange: (value: string) => void;
  onRespondentNameBlur: () => void;
  onRespondentAgeChange: (value: string) => void;
  onRespondentAgeBlur: () => void;
  onResume: () => void;
  onNavigateDone?: () => void;
  onShowFreshStart: () => void;
}

export function OnboardingActionDock({
  slug,
  locale,
  existingSessionState,
  showFreshStart,
  isAuthenticated = false,
  collectRespondentName,
  respondentName,
  respondentNameError,
  collectRespondentAge,
  respondentAge,
  respondentAgeError,
  submitting,
  onRespondentNameChange,
  onRespondentNameBlur,
  onRespondentAgeChange,
  onRespondentAgeBlur,
  onResume,
  onNavigateDone,
  onShowFreshStart,
}: OnboardingActionDockProps) {
  const t = useT(locale);

  return (
    <div
      data-slot="onboarding-action-dock"
      className="mt-auto flex shrink-0 flex-col gap-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      {existingSessionState === 'in_progress' ? (
        <Alert className="rounded-xl border-border/75 bg-card/75 backdrop-blur-md">
          <AlertDescription>{t.resumeNotice}</AlertDescription>
        </Alert>
      ) : null}

      {existingSessionState === 'completed' && !showFreshStart ? (
        <div className="flex flex-col gap-1.5 rounded-xl border border-border/75 bg-card/75 p-4 backdrop-blur-md">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <CheckCircle2Icon className="size-4 text-primary" aria-hidden="true" />
            <span>{t.alreadyCompletedTitle}</span>
          </div>
          <p className="text-xs text-muted-foreground">{t.alreadyCompletedBody}</p>
        </div>
      ) : null}

      {showFreshStart && collectRespondentName ? (
        <Field data-invalid={Boolean(respondentNameError)}>
          <FloatingLabelInput
            id="respondent-name"
            label={t.respondentNameLabel}
            value={respondentName}
            aria-invalid={Boolean(respondentNameError) || undefined}
            className="border-border/80 bg-card/75 backdrop-blur-md dark:bg-card/75"
            onChange={(e) => onRespondentNameChange(e.target.value)}
            onBlur={onRespondentNameBlur}
          />
          <FieldError
            errors={respondentNameError ? [{ message: respondentNameError }] : undefined}
          />
        </Field>
      ) : null}

      {showFreshStart && collectRespondentAge ? (
        <Field data-invalid={Boolean(respondentAgeError)}>
          <FloatingLabelInput
            id="respondent-age"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={3}
            autoComplete="off"
            label={t.respondentAgeLabel}
            suffix={t.respondentAgeSuffix}
            value={respondentAge}
            aria-invalid={Boolean(respondentAgeError) || undefined}
            className="border-border/80 bg-card/75 backdrop-blur-md dark:bg-card/75"
            onChange={(e) => onRespondentAgeChange(e.target.value.replace(/\D+/g, '').slice(0, 3))}
            onBlur={onRespondentAgeBlur}
          />
          <FieldError
            errors={respondentAgeError ? [{ message: respondentAgeError }] : undefined}
          />
        </Field>
      ) : null}

      <div className="flex flex-col gap-2.5">
        {existingSessionState === 'in_progress' ? (
          <Button
            type="button"
            size="lg"
            className="h-12 w-full rounded-xl shadow-sm"
            onClick={onResume}
          >
            {t.resumeInterview}
          </Button>
        ) : null}

        {existingSessionState === 'completed' && !showFreshStart ? (
          <Button
            render={
              <Link
                href={PAGE_ROUTES.INTERVIEW_DONE(slug)}
                onClick={(e) => {
                  if (
                    !onNavigateDone ||
                    e.metaKey ||
                    e.ctrlKey ||
                    e.shiftKey ||
                    e.altKey ||
                    e.button !== 0
                  ) {
                    return;
                  }
                  e.preventDefault();
                  onNavigateDone();
                }}
              />
            }
            nativeButton={false}
            size="lg"
            className="h-12 w-full rounded-xl shadow-sm"
          >
            {t.viewCompletionSummary}
          </Button>
        ) : null}

        {showFreshStart ? (
          <Button
            type="submit"
            size="lg"
            variant={existingSessionState === 'none' ? 'default' : 'secondary'}
            className="h-12 w-full rounded-xl shadow-sm"
            disabled={submitting}
          >
            {submitting ? <Spinner data-icon="inline-start" aria-hidden="true" /> : null}
            {t.start}
          </Button>
        ) : (
          <button
            type="button"
            onClick={onShowFreshStart}
            className="min-h-11 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            {t.startFreshSession}
          </button>
        )}

        {existingSessionState === 'completed' && !showFreshStart ? (
          <CreateOwnInterviewPrompt locale={locale} isAuthenticated={isAuthenticated} />
        ) : null}
      </div>
    </div>
  );
}
