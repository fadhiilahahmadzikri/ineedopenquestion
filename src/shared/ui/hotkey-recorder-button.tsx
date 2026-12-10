'use client';

import { useState } from 'react';
import { KeyboardIcon, RotateCcwIcon, XIcon } from 'lucide-react';
import {
  useAppHotkeys,
  useCustomHotkeys,
  useFormatForDisplay,
  useHotkeyRecorder,
  type AppHotkeyIdKey,
  type Hotkey,
  type RecordedKeyPresses,
  type RecorderRejection,
} from '@/shared/hotkeys';
import { cn } from '@/shared/lib/utils';
import { Button } from './button';

interface HotkeyRecorderButtonProps {
  hotkeyId: AppHotkeyIdKey;
  onRecordingChange?: (recording: boolean) => void;
  className?: string;
}

function resolveRejectionMessage(rejection: RecorderRejection): string {
  if (rejection.reason === 'conflict') {
    const first = rejection.conflicts?.[0];
    const targetName =
      typeof first?.registration.options.meta?.name === 'string'
        ? first.registration.options.meta.name
        : first?.registration.hotkey;
    return targetName
      ? `Bentrok dengan "${targetName}".`
      : 'Pintasan sudah dipakai oleh aksi lain.';
  }
  if (rejection.reason === 'validation' && rejection.message) {
    return rejection.message;
  }
  if (rejection.reason === 'whitespace') {
    return 'Spasi polos tidak dapat dipakai sebagai pintasan.';
  }
  if (rejection.reason === 'alt-graph') {
    return 'Tombol AltGr tidak didukung untuk pintasan ini.';
  }
  return 'Kombinasi tombol tidak valid.';
}

/**
 * Interactive key sequence/chord recorder powered by useHotkeyRecorder with live and app-wide
 * conflict detection, explicit rejection feedback via onReject, and custom reset control.
 */
export function HotkeyRecorderButton({
  hotkeyId,
  onRecordingChange,
  className,
}: HotkeyRecorderButtonProps) {
  const appHotkeys = useAppHotkeys();
  const formatForDisplay = useFormatForDisplay();
  const { findConflicts, setCustomHotkey, resetCustomHotkey } = useCustomHotkeys();
  const [rejectionText, setRejectionText] = useState<string | null>(null);

  const entry = appHotkeys[hotkeyId];

  const recorder = useHotkeyRecorder({
    maxSteps: Infinity,
    detectConflicts: {
      scope: 'overlapping',
      exclude: (reg) => reg.options.appHotkeyId === hotkeyId,
    },
    validate: (hotkey, ctx) => {
      const recordedWith: RecordedKeyPresses =
        ctx.kind === 'chord' ? { event: ctx.event } : { events: ctx.events };
      const conflicts = findConflicts(hotkeyId, hotkey, recordedWith);
      if (conflicts.length > 0) {
        const blocker = conflicts[0]!;
        return `Bentrok dengan "${blocker.meta?.name ?? blocker.id}".`;
      }
      return true;
    },
    onRecord: (hotkey: Hotkey, ctx) => {
      const recordedWith: RecordedKeyPresses =
        ctx.kind === 'chord' ? { event: ctx.event } : { events: ctx.events };
      const remainingConflicts = findConflicts(hotkeyId, hotkey, recordedWith);
      if (remainingConflicts.length > 0) {
        setRejectionText(
          `Bentrok dengan "${remainingConflicts[0]!.meta?.name ?? remainingConflicts[0]!.id}".`,
        );
        return;
      }
      setCustomHotkey(hotkeyId, hotkey, recordedWith);
      setRejectionText(null);
      onRecordingChange?.(false);
    },
    onReject: (rejection) => {
      setRejectionText(resolveRejectionMessage(rejection));
    },
    onCancel: () => {
      setRejectionText(null);
      onRecordingChange?.(false);
    },
    onClear: () => {
      setCustomHotkey(hotkeyId, null);
      setRejectionText(null);
      onRecordingChange?.(false);
    },
  });

  const handleToggleRecord = () => {
    if (recorder.isRecording) {
      recorder.cancelRecording();
      return;
    }
    setRejectionText(null);
    onRecordingChange?.(true);
    recorder.startRecording();
  };

  const displayLabel = entry.hotkey ? formatForDisplay(entry.hotkey) : 'Belum ditetapkan';
  const stepPreview =
    recorder.steps.length > 0
      ? recorder.steps.map((step) => formatForDisplay(step)).join(' ')
      : 'Tekan tombol... (Enter simpan, Backspace hapus, Esc batal)';

  return (
    <div className={cn('flex flex-col items-end gap-1', className)}>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant={recorder.isRecording ? 'default' : 'outline'}
          size="xs"
          onClick={handleToggleRecord}
          aria-pressed={recorder.isRecording}
          aria-label={
            recorder.isRecording
              ? `Batalkan perekaman ${entry.meta?.name ?? hotkeyId}`
              : `Ubah pintasan ${entry.meta?.name ?? hotkeyId}`
          }
          className="font-mono text-[11px]"
        >
          <KeyboardIcon data-icon="inline-start" aria-hidden="true" />
          <span dir="ltr">{recorder.isRecording ? stepPreview : displayLabel}</span>
        </Button>

        {recorder.isRecording && recorder.steps.length > 0 ? (
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => recorder.commitRecording()}
          >
            Simpan
          </Button>
        ) : null}

        {entry.hotkey ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => {
              setRejectionText(null);
              setCustomHotkey(hotkeyId, null);
            }}
            aria-label={`Kosongkan pintasan ${entry.meta?.name ?? hotkeyId}`}
            title="Kosongkan pintasan"
          >
            <XIcon aria-hidden="true" />
          </Button>
        ) : null}

        {entry.hotkey !== entry.defaultHotkey ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => {
              setRejectionText(null);
              resetCustomHotkey(hotkeyId);
            }}
            aria-label={`Reset pintasan ${entry.meta?.name ?? hotkeyId} ke default`}
            title="Reset ke bawaan"
          >
            <RotateCcwIcon aria-hidden="true" />
          </Button>
        ) : null}
      </div>

      {rejectionText ? (
        <p role="alert" className="text-[11px] font-medium text-destructive">
          {rejectionText}
        </p>
      ) : null}
    </div>
  );
}
