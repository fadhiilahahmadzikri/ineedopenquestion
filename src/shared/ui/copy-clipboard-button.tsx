'use client';

import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { ClipboardIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ActionIconButton } from './action-icon-button';
import { AnimatedSuccessCheck } from './animated-success-check';
import type { Button } from './button';

const DEFAULT_RESET_MS = 1600;

interface CopyClipboardButtonProps {
  value: string;
  label?: string;
  copiedLabel?: string;
  errorMessage?: string;
  showToast?: boolean;
  resetMs?: number;
  variant?: ComponentProps<typeof Button>['variant'];
  size?: ComponentProps<typeof Button>['size'];
  className?: string;
}

/**
 * Icon-only clipboard copy button that choreographs into the shared stroke-drawn
 * SVG emerald checkmark upon successful copy and resets cleanly afterward.
 */
export function CopyClipboardButton({
  value,
  label = 'Salin ke clipboard',
  copiedLabel = 'Tersalin ke clipboard',
  errorMessage = 'Gagal menyalin teks ke clipboard.',
  showToast = false,
  resetMs = DEFAULT_RESET_MS,
  variant = 'ghost',
  size = 'icon-sm',
  className,
}: CopyClipboardButtonProps) {
  const [copied, setCopied] = useState(false);
  const [copyCount, setCopyCount] = useState(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    if (!value) return;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(value);
      setCopyCount((prev) => prev + 1);
      setCopied(true);
      if (showToast) {
        toast.success(copiedLabel);
      }
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, resetMs);
    } catch {
      toast.error(errorMessage);
    }
  }

  return (
    <ActionIconButton
      label={copied ? copiedLabel : label}
      variant={variant}
      size={size}
      data-slot="copy-clipboard-button"
      data-copied={copied ? 'true' : 'false'}
      disabled={!value}
      className={className}
      onClick={() => void handleCopy()}
      icon={
        copied ? (
          <AnimatedSuccessCheck key={copyCount} size="sm" />
        ) : (
          <ClipboardIcon className="size-4 text-muted-foreground" aria-hidden="true" />
        )
      }
    />
  );
}
