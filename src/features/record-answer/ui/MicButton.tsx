'use client';

import { MicIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

interface MicButtonProps {
  label: string;
  disabled?: boolean;
  onClick: () => void;
}

export function MicButton({ label, disabled, onClick }: MicButtonProps) {
  return (
    <div className="flex flex-col items-center gap-3 pb-4">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        title={label}
        className={cn(
          'relative flex size-20 items-center justify-center rounded-full border border-white/[0.18] text-white backdrop-blur-md transition-all duration-200',
          'bg-[linear-gradient(165deg,rgba(255,255,255,0.16)_0%,rgba(34,37,48,0.68)_42%,rgba(19,20,26,0.84)_100%)]',
          'shadow-[inset_0_1.5px_1.5px_rgba(255,255,255,0.28),inset_0_-2px_6px_rgba(0,0,0,0.45),0_12px_26px_-10px_rgba(0,0,0,0.7)]',
          'before:pointer-events-none before:absolute before:inset-[3px] before:rounded-full before:border before:border-white/[0.07]',
          'hover:border-white/[0.28] hover:bg-[linear-gradient(165deg,rgba(255,255,255,0.22)_0%,rgba(40,44,58,0.74)_42%,rgba(22,24,31,0.88)_100%)]',
          'active:scale-95 active:shadow-[inset_0_2px_6px_rgba(0,0,0,0.55),0_4px_12px_rgba(0,0,0,0.6)]',
          'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/40',
          'disabled:pointer-events-none disabled:opacity-50',
        )}
      >
        <MicIcon className="relative z-10 size-7 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]" aria-hidden="true" />
      </button>
    </div>
  );
}
