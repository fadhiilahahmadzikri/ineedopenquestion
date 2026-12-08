'use client';

import { RotateCcwIcon } from 'lucide-react';
import { useT } from '@/shared/i18n';
import { Button } from '@/shared/ui/button';
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/shared/ui/drawer';

interface QuestionTextDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locale: string;
  prompt: string;
  helper?: string;
  hasPromptAudio: boolean;
  onReplayQuestion?: () => void;
}

export function QuestionTextDrawer({
  open,
  onOpenChange,
  locale,
  prompt,
  helper,
  hasPromptAudio,
  onReplayQuestion,
}: QuestionTextDrawerProps) {
  const t = useT(locale);

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-w-lg pb-[max(1rem,env(safe-area-inset-bottom))]">
        <DrawerHeader className="text-left">
          <DrawerTitle>{t.questionTextDrawerTitle}</DrawerTitle>
        </DrawerHeader>
        <div className="flex flex-col gap-3 px-4 py-2">
          <p className="text-base leading-relaxed font-medium text-foreground sm:text-lg">
            {prompt}
          </p>
          {helper?.trim() ? (
            <p className="text-sm leading-relaxed text-muted-foreground">{helper.trim()}</p>
          ) : null}
        </div>
        {hasPromptAudio && onReplayQuestion ? (
          <DrawerFooter>
            <Button
              type="button"
              size="lg"
              className="min-h-11 w-full"
              onClick={() => {
                onOpenChange(false);
                onReplayQuestion();
              }}
            >
              <RotateCcwIcon className="mr-2 size-4" />
              {t.repeatQuestion}
            </Button>
          </DrawerFooter>
        ) : null}
      </DrawerContent>
    </Drawer>
  );
}
