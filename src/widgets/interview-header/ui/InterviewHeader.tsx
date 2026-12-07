'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeftIcon } from 'lucide-react';
import { SessionProgress } from '@/entities/session';
import { PAGE_ROUTES } from '@/shared/config';
import { useT } from '@/shared/i18n';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';

interface InterviewHeaderProps {
  slug: string;
  locale: string;
  questionNumber: number;
  percent: number;
}

export function InterviewHeader({
  slug,
  locale,
  questionNumber,
  percent,
}: InterviewHeaderProps) {
  const t = useT(locale);
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <header className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="-ml-2 text-muted-foreground"
              />
            }
          >
            <ChevronLeftIcon data-icon="inline-start" />
            {t.exit}
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.exitConfirmTitle}</AlertDialogTitle>
              <AlertDialogDescription>{t.exitConfirmBody}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t.exitConfirmStay}</AlertDialogCancel>
              <AlertDialogAction onClick={() => router.push(PAGE_ROUTES.INTERVIEW_LANDING(slug))}>
                {t.exitConfirmLeave}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <span className="text-xs font-medium text-muted-foreground">
          {t.questionProgress(questionNumber)}
        </span>
      </div>

      <SessionProgress label={t.questionProgress(questionNumber)} percent={percent} />
    </header>
  );
}
