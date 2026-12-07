'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeftIcon,
  LogOutIcon,
  MenuIcon,
  MoreHorizontalIcon,
  Volume2Icon,
} from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/shared/ui/sheet';

export interface VisitedQuestionNavItem {
  id: string;
  prompt: string;
  answered: boolean;
}

interface InterviewHeaderProps {
  slug: string;
  locale: string;
  percent: number;
  previousQuestionId: string | null;
  currentQuestionId: string;
  visitedQuestions: VisitedQuestionNavItem[];
  isEditing: boolean;
  hasPromptAudio?: boolean;
  isPromptAudioPlaying?: boolean;
  isPromptAudioBlocked?: boolean;
  onGoBack: () => void;
  onSelectQuestion: (questionId: string) => void;
  onReturnToLatest?: () => void;
  onTogglePromptAudio?: () => void;
}

export function InterviewHeader({
  slug,
  locale,
  percent,
  previousQuestionId,
  currentQuestionId,
  visitedQuestions,
  isEditing,
  hasPromptAudio = false,
  isPromptAudioPlaying = false,
  isPromptAudioBlocked = false,
  onGoBack,
  onSelectQuestion,
  onReturnToLatest,
  onTogglePromptAudio,
}: InterviewHeaderProps) {
  const t = useT(locale);
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);

  return (
    <header className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {previousQuestionId ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t.previousQuestion}
              title={t.previousQuestion}
              onClick={onGoBack}
              className="size-10 rounded-full text-white/80 hover:bg-white/10 hover:text-white"
            >
              <ArrowLeftIcon className="size-5" aria-hidden="true" />
            </Button>
          ) : null}

          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t.questionListTitle}
                  title={t.questionListTitle}
                  className="size-10 rounded-full text-white/80 hover:bg-white/10 hover:text-white"
                />
              }
            >
              <MenuIcon className="size-5" aria-hidden="true" />
            </SheetTrigger>
            <SheetContent
              side="left"
              className="border-white/10 bg-[#0b0f19] text-white sm:max-w-xs"
            >
              <SheetHeader className="border-b border-white/10 pb-3">
                <SheetTitle className="text-base text-white">{t.questionListTitle}</SheetTitle>
              </SheetHeader>

              <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto px-4 py-3">
                {visitedQuestions.map((item, idx) => {
                  const active = item.id === currentQuestionId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!item.answered && !active}
                      onClick={() => {
                        setMenuOpen(false);
                        onSelectQuestion(item.id);
                      }}
                      className={cn(
                        'flex min-h-11 items-start gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors',
                        active
                          ? 'bg-white/12 font-medium text-white'
                          : 'text-white/75 hover:bg-white/[0.06] hover:text-white disabled:pointer-events-none disabled:opacity-45',
                      )}
                    >
                      <span className="mt-0.5 shrink-0 font-mono text-xs text-blue-400">
                        {idx + 1}.
                      </span>
                      <span className="line-clamp-2 leading-snug">{item.prompt}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-auto flex flex-col gap-2 border-t border-white/10 p-4">
                {isEditing && onReturnToLatest ? (
                  <Button
                    type="button"
                    variant="secondary"
                    className="h-11 w-full rounded-xl bg-white/10 text-white hover:bg-white/15"
                    onClick={() => {
                      setMenuOpen(false);
                      onReturnToLatest();
                    }}
                  >
                    {t.backToCurrentQuestion}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11 w-full justify-start rounded-xl text-white/75 hover:bg-white/10 hover:text-white"
                  onClick={() => {
                    setMenuOpen(false);
                    setExitOpen(true);
                  }}
                >
                  <LogOutIcon data-icon="inline-start" aria-hidden="true" />
                  {t.exit}
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>

        <div className="flex items-center gap-1">
          {hasPromptAudio && onTogglePromptAudio ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t.toggleQuestionAudio}
              title={t.toggleQuestionAudio}
              onClick={onTogglePromptAudio}
              className={cn(
                'size-10 rounded-full transition-colors',
                isPromptAudioPlaying
                  ? 'bg-blue-500/20 text-blue-300 ring-1 ring-blue-400/40'
                  : isPromptAudioBlocked
                    ? 'text-blue-400 ring-1 ring-blue-400/50 hover:bg-white/10'
                    : 'text-white/80 hover:bg-white/10 hover:text-white',
              )}
            >
              <Volume2Icon className="size-5" aria-hidden="true" />
            </Button>
          ) : null}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t.moreOptions}
            title={t.moreOptions}
            onClick={() => setExitOpen(true)}
            className="size-10 rounded-full text-white/80 hover:bg-white/10 hover:text-white"
          >
            <MoreHorizontalIcon className="size-5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.max(0, Math.min(100, Math.round(percent)))}
        className="h-0.5 w-full overflow-hidden rounded-full bg-white/10"
      >
        <div
          className="h-full bg-blue-400/80 transition-[width] duration-300"
          style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
        />
      </div>

      <AlertDialog open={exitOpen} onOpenChange={setExitOpen}>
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
    </header>
  );
}
