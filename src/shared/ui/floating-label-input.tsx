'use client';

import * as React from 'react';
import { cn } from 'cn';
import { Input } from '@/shared/ui/input';

interface FloatingLabelInputProps extends Omit<React.ComponentProps<typeof Input>, 'placeholder'> {
  label: string;
  containerClassName?: string;
}

/**
 * Text input with an embedded label that serves as the resting placeholder and
 * smoothly floats to the upper edge when focused or populated.
 */
function FloatingLabelInput({
  id,
  label,
  className,
  containerClassName,
  ...props
}: FloatingLabelInputProps) {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;

  return (
    <div data-slot="floating-label-field" className={cn('relative w-full', containerClassName)}>
      <Input
        id={inputId}
        placeholder=" "
        className={cn(
          'peer h-14 rounded-xl px-4 pt-5 pb-1.5 text-base leading-snug md:text-sm',
          className,
        )}
        {...props}
      />
      <label
        htmlFor={inputId}
        className={cn(
          'pointer-events-none absolute left-4 max-w-[calc(100%-2rem)] origin-left truncate select-none',
          'transition-all duration-150 ease-out',
          'top-2 translate-y-0 text-[11px] leading-tight font-medium text-muted-foreground',
          'peer-[:placeholder-shown:not(:focus)]:top-1/2 peer-[:placeholder-shown:not(:focus)]:-translate-y-1/2 peer-[:placeholder-shown:not(:focus)]:text-sm peer-[:placeholder-shown:not(:focus)]:font-normal',
          'peer-focus:text-foreground',
          'peer-aria-invalid:text-destructive',
        )}
      >
        {label}
      </label>
    </div>
  );
}

export { FloatingLabelInput };
