import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar';

interface UserAvatarProfileProps {
  className?: string;
  showInfo?: boolean;
  fallbackEmail?: string | null;
  user: {
    imageUrl?: string;
    fullName?: string | null;
    emailAddresses?: Array<{ emailAddress: string }>;
  } | null;
}

export function UserAvatarProfile({
  className,
  showInfo = false,
  fallbackEmail,
  user,
}: UserAvatarProfileProps) {
  const email = user?.emailAddresses?.[0]?.emailAddress || fallbackEmail || '';
  const displayName = user?.fullName?.trim() || email.split('@')[0] || 'Admin';
  const initials = displayName.slice(0, 2).toUpperCase() || 'AD';

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar className={className}>
        <AvatarImage src={user?.imageUrl || undefined} alt={displayName} />
        <AvatarFallback className="rounded-lg bg-muted text-xs font-medium text-muted-foreground">
          {initials}
        </AvatarFallback>
      </Avatar>

      {showInfo ? (
        <div className="grid min-w-0 flex-1 text-left text-sm leading-tight">
          <span className="truncate font-medium">{displayName}</span>
          {email ? <span className="truncate text-xs text-muted-foreground">{email}</span> : null}
        </div>
      ) : null}
    </div>
  );
}
