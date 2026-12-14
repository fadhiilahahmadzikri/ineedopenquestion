'use client';

import type { ReactNode } from 'react';
import { MicIcon } from 'lucide-react';
import { CircularTriggerButton } from '@/shared/ui/circular-trigger-button';

interface MicButtonProps {
  label: string;
  disabled?: boolean;
  icon?: ReactNode;
  onClick: () => void;
}

export function MicButton({ label, disabled, icon, onClick }: MicButtonProps) {
  return (
    <CircularTriggerButton
      label={label}
      disabled={disabled}
      onClick={onClick}
      icon={icon ?? <MicIcon className="size-7" aria-hidden="true" />}
    />
  );
}
