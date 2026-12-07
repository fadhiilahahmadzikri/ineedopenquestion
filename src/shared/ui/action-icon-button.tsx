'use client';

import type { ComponentProps, ReactNode } from 'react';
import Link from 'next/link';
import { Button, buttonVariants } from '@/shared/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { cn } from '@/shared/lib/utils';

interface BaseActionIconProps {
  label: string;
  icon: ReactNode;
}

type ActionIconButtonProps = BaseActionIconProps &
  Omit<ComponentProps<typeof Button>, 'aria-label' | 'children'> & {
    className?: string;
  };

export function ActionIconButton({
  label,
  icon,
  className,
  variant = 'ghost',
  size = 'icon-sm',
  type = 'button',
  ...props
}: ActionIconButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type={type}
            variant={variant}
            size={size}
            className={className}
            aria-label={label}
            {...props}
          />
        }
      >
        {icon}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

interface ActionIconLinkProps extends BaseActionIconProps {
  href: string;
  external?: boolean;
  download?: boolean;
  className?: string;
  variant?: ComponentProps<typeof Button>['variant'];
  size?: ComponentProps<typeof Button>['size'];
}

export function ActionIconLink({
  label,
  icon,
  href,
  external = false,
  download = false,
  variant = 'ghost',
  size = 'icon-sm',
  className,
}: ActionIconLinkProps) {
  const classes = cn(buttonVariants({ variant, size }), className);
  const triggerNode =
    external || download ? (
      <a
        href={href}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        {...(download ? { download: '' } : {})}
        className={classes}
        aria-label={label}
      />
    ) : (
      <Link href={href} className={classes} aria-label={label} />
    );

  return (
    <Tooltip>
      <TooltipTrigger render={triggerNode}>{icon}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
