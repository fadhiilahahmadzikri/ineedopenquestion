'use client';

import type { ReactNode } from 'react';
import {
  CheckSquareIcon,
  DownloadIcon,
  RefreshCwIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import { ExportResponsesPopover } from '@/features/export-responses';
import { SnackBar, SnackBarAction, SnackBarDivider } from '@/shared/ui/snack-bar';

interface AdminSessionsMobileSnackBarProps {
  selectionMode: boolean;
  hasItems: boolean;
  allVisibleSelected: boolean;
  selectedCount: number;
  deleting: boolean;
  backingUp: boolean;
  syncing: boolean;
  onSync: () => void;
  onSelectAll: () => void;
  onToggleSelectAllVisible: () => void;
  onClearSelection: () => void;
  onRequestDeleteSelected: () => void;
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
 * row actions, and multi-select delete controls off the crowded search bar.
 */
export function AdminSessionsMobileSnackBar({
  selectionMode,
  hasItems,
  allVisibleSelected,
  selectedCount,
  deleting,
  backingUp,
  syncing,
  onSync,
  onSelectAll,
  onToggleSelectAllVisible,
  onClearSelection,
  onRequestDeleteSelected,
  mobileExportContext,
  customActions,
}: AdminSessionsMobileSnackBarProps) {
  if (selectionMode && hasItems) {
    return (
      <SnackBar visibility="mobile" aria-label="Tindakan pilihan sesi jawaban">
        <SnackBarAction
          variant="secondary"
          onClick={onToggleSelectAllVisible}
        >
          <CheckSquareIcon aria-hidden="true" />
          <span>{allVisibleSelected ? 'Lepas' : 'Semua'}</span>
        </SnackBarAction>

        <SnackBarAction
          variant="secondary"
          disabled={deleting || backingUp}
          onClick={onClearSelection}
          aria-label="Batalkan pilihan"
        >
          <XIcon aria-hidden="true" />
        </SnackBarAction>

        <SnackBarDivider />

        <SnackBarAction
          variant="destructive"
          fill
          disabled={selectedCount === 0 || deleting || backingUp}
          onClick={onRequestDeleteSelected}
        >
          <Trash2Icon aria-hidden="true" />
          <span>Hapus ({selectedCount})</span>
        </SnackBarAction>
      </SnackBar>
    );
  }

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
