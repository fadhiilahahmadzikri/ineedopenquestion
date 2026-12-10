'use client';

import type { ReactNode } from 'react';
import {
  CheckSquareIcon,
  DownloadIcon,
  RefreshCwIcon,
} from 'lucide-react';
import { ExportResponsesPopover } from '@/features/export-responses';
import { SnackBar, SnackBarAction, SnackBarDivider } from '@/shared/ui/snack-bar';

interface AdminSessionsMobileSnackBarProps {
  selectionMode: boolean;
  hasItems: boolean;
  syncing: boolean;
  onSync: () => void;
  onSelectAll: () => void;
  mobileExportContext?: {
    tenantId?: string;
    interviewId?: string;
    interviewSlug?: string;
    status?: string;
    query?: string;
  };
  customActions?: (ctx: {
    onSelectAllMobile?: () => void;
    syncing: boolean;
    onSync: () => void;
  }) => ReactNode;
}

/**
 * Bottom mobile SnackBar consolidating session sync, export download, share,
 * row actions, and Pilih Semua trigger off the search bar while active selections
 * live inside BulkSelectionTopper.
 */
export function AdminSessionsMobileSnackBar({
  selectionMode,
  hasItems,
  syncing,
  onSync,
  onSelectAll,
  mobileExportContext,
  customActions,
}: AdminSessionsMobileSnackBarProps) {
  const onSelectAllMobile = !selectionMode && hasItems ? onSelectAll : undefined;

  if (customActions) {
    return (
      <SnackBar visibility="mobile" aria-label="Tindakan wawancara dan jawaban">
        {customActions({ onSelectAllMobile, syncing, onSync })}
      </SnackBar>
    );
  }

  return (
    <SnackBar visibility="mobile" aria-label="Tindakan daftar jawaban masuk">
      <SnackBarAction
        variant="secondary"
        disabled={syncing}
        onClick={onSync}
        aria-label={syncing ? 'Menyinkronkan data...' : 'Sinkronkan data'}
        title={syncing ? 'Menyinkronkan data...' : 'Sinkronkan data'}
      >
        <RefreshCwIcon
          className={syncing ? 'motion-safe:animate-spin' : undefined}
          aria-hidden="true"
        />
      </SnackBarAction>

      {mobileExportContext ? (
        <ExportResponsesPopover
          {...mobileExportContext}
          trigger={
            <SnackBarAction variant="secondary" aria-label="Unduh data jawaban">
              <DownloadIcon aria-hidden="true" />
            </SnackBarAction>
          }
        />
      ) : null}

      {onSelectAllMobile ? (
        <>
          <SnackBarDivider />
          <SnackBarAction variant="primary" fill onClick={onSelectAllMobile}>
            <CheckSquareIcon aria-hidden="true" />
            <span>Pilih Semua</span>
          </SnackBarAction>
        </>
      ) : null}
    </SnackBar>
  );
}
