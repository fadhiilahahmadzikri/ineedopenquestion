'use client';

import { MicIcon } from 'lucide-react';
import { CircularTriggerButton } from '@/shared/ui/circular-trigger-button';

interface MicButtonProps {
  label: string;
  disabled?: boolean;
  onClick: () => void;
}

export function MicButton({ label, disabled, onClick }: MicButtonProps) {
  return (
    <CircularTriggerButton
      label={label}
      disabled={disabled}
      onClick={onClick}
      icon={<MicIcon className="size-7" aria-hidden="true" />}
    />
  );
}
