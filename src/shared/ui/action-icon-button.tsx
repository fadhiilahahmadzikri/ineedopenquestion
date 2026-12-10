'use client';

import type { ComponentProps, ReactNode } from 'react';
import Link from 'next/link';
import { RefreshCwIcon } from 'lucide-react';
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
  prefetch?: boolean;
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
  prefetch,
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
      <Link href={href} prefetch={prefetch} className={classes} aria-label={label} />
    );

  return (
    <Tooltip>
      <TooltipTrigger render={triggerNode}>{icon}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

interface SyncIconButtonProps {
  syncing: boolean;
  onSync: () => void;
  label?: string;
  syncingLabel?: string;
  className?: string;
}

export function SyncIconButton({
  syncing,
  onSync,
  label = 'Sinkronkan data',
  syncingLabel = 'Menyinkronkan data...',
  className,
}: SyncIconButtonProps) {
  return (
    <ActionIconButton
      label={syncing ? syncingLabel : label}
      variant="outline"
      size="icon"
      aria-busy={syncing}
      className={cn('shrink-0', className)}
      onClick={() => {
        if (!syncing) onSync();
      }}
      icon={
        <RefreshCwIcon
          className={cn('size-4 transition-transform', syncing && 'motion-safe:animate-spin')}
          aria-hidden="true"
        />
      }
    />
  );
}
