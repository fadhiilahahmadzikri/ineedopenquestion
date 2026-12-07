'use client';

import { useT } from '@/shared/i18n';

interface OnboardingHeaderProps {
  title: string;
  description?: string;
  estimatedMinutes?: number;
  locale: string;
}

export function OnboardingHeader({
  title,
  description,
  estimatedMinutes,
  locale,
}: OnboardingHeaderProps) {
  const t = useT(locale);

  return (
    <header data-slot="onboarding-header" className="flex flex-col gap-2.5 pt-1">
      <h1 className="text-2xl leading-tight font-semibold tracking-tight text-balance text-foreground sm:text-[1.75rem]">
        {title}
      </h1>
      {description ? (
        <p className="text-sm leading-relaxed text-pretty text-muted-foreground">{description}</p>
      ) : null}
      {estimatedMinutes ? (
        <p className="text-xs font-medium text-muted-foreground/85">
          {t.estimatedDuration(estimatedMinutes)}
        </p>
      ) : null}
    </header>
  );
}
