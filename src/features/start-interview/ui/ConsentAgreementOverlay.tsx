'use client';

import { useState } from 'react';
import { useT } from '@/shared/i18n';
import { useIsMobile } from '@/shared/lib/hooks';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/shared/ui/drawer';
import { Field, FieldLabel } from '@/shared/ui/field';
import { Spinner } from '@/shared/ui/spinner';

interface ConsentAgreementOverlayProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locale: string;
  consent: {
    title: string;
    body: string;
  };
  submitting: boolean;
  onConfirmStart: () => void | Promise<void>;
}

/**
 * Responsive consent interception overlay:
 * - Renders a centered Dialog modal on desktop viewports.
 * - Renders a swipeable bottom Drawer on mobile/Android viewports (< 768px).
 */
export function ConsentAgreementOverlay({
  open,
  onOpenChange,
  locale,
  consent,
  submitting,
  onConfirmStart,
}: ConsentAgreementOverlayProps) {
  const t = useT(locale);
  const isMobile = useIsMobile();
  const [agreed, setAgreed] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (submitting) return;
    if (!nextOpen) {
      setAgreed(false);
    }
    onOpenChange(nextOpen);
  }

  const bodyAndCheckbox = (
    <div className="flex flex-col gap-4">
      <div className="max-h-[42dvh] overflow-y-auto rounded-lg border border-border/80 bg-muted/35 p-3.5 text-sm leading-relaxed text-foreground/90">
        {consent.body}
      </div>

      <Field
        orientation="horizontal"
        className="min-h-11 items-start gap-3 rounded-lg border border-border/60 bg-background/50 p-3"
      >
        <Checkbox
          id="consent-checkbox"
          checked={agreed}
          disabled={submitting}
          onCheckedChange={(checked) => setAgreed(checked === true)}
          className="mt-0.5 size-5 shrink-0"
        />
        <FieldLabel
          htmlFor="consent-checkbox"
          className="cursor-pointer text-sm leading-snug font-normal text-foreground"
        >
          {t.consentCheckboxLabel}
        </FieldLabel>
      </Field>
    </div>
  );

  if (isMobile) {
    return (
      <Drawer
        open={open}
        onOpenChange={handleOpenChange}
        showSwipeHandle
        disablePointerDismissal={submitting}
      >
        <DrawerContent>
          <DrawerHeader className="gap-1 pb-2">
            <DrawerTitle>{consent.title}</DrawerTitle>
            <DrawerDescription>{t.consentDialogHint}</DrawerDescription>
          </DrawerHeader>

          <div className="px-4 py-2">{bodyAndCheckbox}</div>

          <DrawerFooter className="pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              type="button"
              size="lg"
              className="h-12 w-full rounded-xl"
              disabled={!agreed || submitting}
              onClick={() => void onConfirmStart()}
            >
              {submitting ? <Spinner data-icon="inline-start" aria-hidden="true" /> : null}
              {t.agreeAndStart}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-11 w-full rounded-xl"
              disabled={submitting}
              onClick={() => handleOpenChange(false)}
            >
              {t.cancel}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange} disablePointerDismissal={submitting}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{consent.title}</DialogTitle>
          <DialogDescription>{t.consentDialogHint}</DialogDescription>
        </DialogHeader>

        {bodyAndCheckbox}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={() => handleOpenChange(false)}
          >
            {t.cancel}
          </Button>
          <Button
            type="button"
            disabled={!agreed || submitting}
            onClick={() => void onConfirmStart()}
          >
            {submitting ? <Spinner data-icon="inline-start" aria-hidden="true" /> : null}
            {t.agreeAndStart}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
