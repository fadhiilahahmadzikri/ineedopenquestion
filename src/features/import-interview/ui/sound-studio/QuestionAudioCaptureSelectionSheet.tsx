'use client';

import {
  MicIcon,
  MonitorSpeakerIcon,
  ScissorsIcon,
  ShieldCheckIcon,
  UnplugIcon,
  UploadIcon,
} from 'lucide-react';
import type { QuestionAudioCaptureSourceMode } from '@/shared/config';
import { Button } from '@/shared/ui/button';
import { GroupedList, GroupedListItem } from '@/shared/ui/grouped-list';
import { TopperSelectRow, type TopperSelectOption } from '@/shared/ui/topper-select';

interface QuestionAudioCaptureSelectionSheetProps {
  sourceMode: QuestionAudioCaptureSourceMode;
  isSessionArmed: boolean;
  isSourceSupported: boolean;
  isBusy: boolean;
  errorMessage: string | null;
  onSelectSourceMode: (mode: QuestionAudioCaptureSourceMode) => void;
  onArmSource: () => void;
  onStartRecording: () => void;
  onReleaseSessionPermission: () => void;
  onPickLocalFileForTrim: () => void;
  hasPreviousTakes?: boolean;
  onOpenHistoryOrAdvanced?: () => void;
}

const CAPTURE_SOURCE_OPTIONS: readonly TopperSelectOption<QuestionAudioCaptureSourceMode>[] = [
  {
    value: 'tab',
    label: 'Audio Tab',
    description: 'Tangkap audio langsung dari tab Google TTS tanpa berpindah aplikasi.',
  },
  {
    value: 'mic',
    label: 'Mikrofon',
    description: 'Rekam suara langsung melalui mikrofon perangkat Anda.',
  },
];

/**
 * Clean Topper selection sheet holding capture source, 1x session permission arming,
 * record trigger, and local file cut actions so inline audio rows stay uncluttered.
 */
export function QuestionAudioCaptureSelectionSheet({
  sourceMode,
  isSessionArmed,
  isSourceSupported,
  isBusy,
  errorMessage,
  onSelectSourceMode,
  onArmSource,
  onStartRecording,
  onReleaseSessionPermission,
  onPickLocalFileForTrim,
  hasPreviousTakes = false,
  onOpenHistoryOrAdvanced,
}: QuestionAudioCaptureSelectionSheetProps) {
  return (
    <div className="space-y-3">
      <GroupedList className="border-0 bg-muted/20 ring-1 ring-border/45">
        <TopperSelectRow
          title="Sumber Audio"
          description="Pilih asal suara yang akan direkam ke Studio."
          value={sourceMode}
          drawerTitle="Pilih Sumber Audio"
          drawerDescription="Tab aktif cocok untuk Google TTS; Mikrofon untuk suara langsung."
          options={CAPTURE_SOURCE_OPTIONS}
          stacked
          disabled={isBusy}
          onValueChange={onSelectSourceMode}
        />

        <GroupedListItem
          flush
          interactive
          className="px-(--section-card-px,1rem) py-3"
        >
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-sm font-medium text-foreground">
                {isSessionArmed ? 'Izin Sesi Aktif' : 'Siapkan Izin Sesi'}
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {isSessionArmed
                  ? 'Izin tetap tersimpan untuk pertanyaan lain selama sesi edit berlangsung.'
                  : 'Minta izin 1x lebih awal agar siap sebelum memutar Google TTS.'}
              </p>
            </div>

            {isSessionArmed ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isBusy}
                onClick={onReleaseSessionPermission}
                aria-label="Putuskan izin rekam sesi ini"
                className="shrink-0 max-md:h-11"
              >
                <UnplugIcon className="size-3.5" aria-hidden="true" />
                <span>Putuskan</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy || !isSourceSupported}
                onClick={onArmSource}
                className="shrink-0 max-md:h-11"
              >
                <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
                <span>Siapkan Izin</span>
              </Button>
            )}
          </div>
        </GroupedListItem>
      </GroupedList>

      {!isSourceSupported ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {sourceMode === 'tab'
            ? 'Rekam Audio Tab membutuhkan browser desktop modern (Chrome/Edge HTTPS). Anda dapat memilih sumber Mikrofon atau memotong file lokal.'
            : 'Browser ini belum mendukung penangkapan mikrofon langsung.'}
        </p>
      ) : null}

      {errorMessage ? (
        <p role="alert" className="text-xs leading-relaxed text-destructive">
          {errorMessage}
        </p>
      ) : null}

      <div className="flex flex-col gap-2 pt-0.5">
        <Button
          type="button"
          variant="default"
          disabled={isBusy || !isSourceSupported}
          onClick={onStartRecording}
          className="h-11 w-full justify-center"
        >
          {sourceMode === 'tab' ? (
            <MonitorSpeakerIcon className="size-4" aria-hidden="true" />
          ) : (
            <MicIcon className="size-4" aria-hidden="true" />
          )}
          <span>
            {isSessionArmed
              ? 'Mulai Rekam Sekarang'
              : sourceMode === 'tab'
                ? 'Rekam Audio Tab'
                : 'Rekam Suara Mikrofon'}
          </span>
        </Button>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            disabled={isBusy}
            onClick={onPickLocalFileForTrim}
            className="h-11 w-full justify-center border-border/50"
          >
            <UploadIcon className="size-4" aria-hidden="true" />
            <span>Potong File Lokal</span>
          </Button>

          {hasPreviousTakes && onOpenHistoryOrAdvanced ? (
            <Button
              type="button"
              variant="ghost"
              disabled={isBusy}
              onClick={onOpenHistoryOrAdvanced}
              className="h-11 w-full justify-center"
            >
              <ScissorsIcon className="size-4" aria-hidden="true" />
              <span>Riwayat Rekaman</span>
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
