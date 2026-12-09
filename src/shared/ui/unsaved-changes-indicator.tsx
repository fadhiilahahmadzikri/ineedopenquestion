import { Badge } from '@/shared/ui/badge';

interface UnsavedChangesIndicatorProps {
  count: number;
  className?: string;
}

/**
 * Consistent borderless counter pill showing exact unsaved change count across editors.
 */
export function UnsavedChangesIndicator({ count, className }: UnsavedChangesIndicatorProps) {
  if (count <= 0) return null;

  return (
    <Badge variant="squircleAmber" data-slot="unsaved-changes-indicator" className={className}>
      {count} perubahan belum disimpan
    </Badge>
  );
}
