'use client';

import { useState } from 'react';
import {
  RotateCcwIcon,
  ScissorsIcon,
  SparklesIcon,
  Trash2Icon,
  XIcon,
  ZoomOutIcon,
} from 'lucide-react';
import {
  QUESTION_AUDIO_EXPORT_FORMAT_LIST,
  SOUND_STUDIO_LIMITS,
  type QuestionAudioExportFormat,
  type QuestionAudioVadEngineId,
  type QuestionAudioVadMode,
} from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import {
  Topper,
  TopperBody,
  TopperClose,
  TopperContent,
  TopperDescription,
  TopperHeader,
  TopperTitle,
} from '@/shared/ui/topper';
import { TopperSelectRow, type TopperSelectOption } from '@/shared/ui/topper-select';
import { SettingToggleRow } from '@/shared/ui/topper-setting-rows';
import type { PreprocessedAudioSnapshot } from '../../model/question-audio-preprocess.service';
import type { SoundStudioHistoryItem } from '../../model/sound-studio-history';
import { SoundStudioHistorySection } from './SoundStudioHistorySection';

type CombinedEnginePresetId = 'auto-span' | 'silero-multi' | 'spectral-span';

const VAD_PRESET_OPTIONS: readonly TopperSelectOption<CombinedEnginePresetId>[] = [
  {
    value: 'auto-span',
    label: 'Auto: Silero VAD v5 (Pangkas Ujung)',
    description: 'Memotong hening awal & akhir ucapan secara otomatis.',
  },
  {
    value: 'silero-multi',
    label: 'Silero VAD v5 (Multi-Klip Hening)',
    description: 'Memecah rekaman menjadi beberapa klip agar jeda panjang ikut terpotong.',
  },
  {
    value: 'spectral-span',
    label: 'Spektral Goertzel',
    description: 'Deteksi pita energi vokal 300 hingga 3200 Hz.',
  },
];

const BITRATE_OPTIONS: readonly TopperSelectOption<string>[] = SOUND_STUDIO_LIMITS.MP3_BITRATES.map(
  (kbps) => ({
    value: String(kbps),
    label: `${kbps} kbps`,
    description: kbps >= 192 ? 'Kualitas studio tinggi' : 'Ukuran ringkas optimal web',
  }),
);

const CHANNEL_OPTIONS: readonly TopperSelectOption<'1' | '2'>[] = [
  { value: '1', label: 'Mono (1 Channel)', description: 'Disarankan untuk suara narasi wawancara.' },
  { value: '2', label: 'Stereo (2 Channel)', description: 'Mempertahankan dua saluran audio.' },
];

interface QuestionAudioAdvancedTopperProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  snapshot: PreprocessedAudioSnapshot | null;
  vadEngine: QuestionAudioVadEngineId;
  vadMode: QuestionAudioVadMode;
  exportFormat: QuestionAudioExportFormat;
  bitrateKbps: number;
  channelCount: 1 | 2;
  gainScale: number;
  normalizeLoudness: boolean;
  soundCuesEnabled: boolean;
  estimatedBytes: number;
  zoomFactor: number;
  isBusy: boolean;
  historyItems: readonly SoundStudioHistoryItem[];
  onRerunAutoCut: (engine?: QuestionAudioVadEngineId, mode?: QuestionAudioVadMode) => void;
  onSetTrimBounds: (startSec: number, endSec: number) => void;
  onSplitAtCursor: () => void;
  onRemoveActiveRegion: () => void;
  onCutMiddleRange: (startSec: number, endSec: number) => void;
  onResetOriginal: () => void;
  onResetZoom: () => void;
  onSelectExportFormat: (fmt: QuestionAudioExportFormat) => void;
  onChangeBitrateKbps: (kbps: number) => void;
  onChangeChannelCount: (count: 1 | 2) => void;
  onChangeGainScale: (gain: number) => void;
  onToggleNormalizeLoudness: (next: boolean) => void;
  onToggleSoundCues: (next: boolean) => void;
  onLoadHistoryTake: (id: string) => void;
  onTogglePinHistoryTake: (id: string) => void;
  onDeleteHistoryTake: (id: string) => void;
}

function resolveCombinedPreset(
  engine: QuestionAudioVadEngineId,
  mode: QuestionAudioVadMode,
): CombinedEnginePresetId {
  if (engine === 'spectral-goertzel') return 'spectral-span';
  return mode === 'multi' ? 'silero-multi' : 'auto-span';
}

/**
 * Stacked Clerk-style Topper holding advanced Sound Studio tuning, multi-clip splitting,
 * codec/FLAC bitrate settings, tactile cues, and IndexedDB take history.
 */
export function QuestionAudioAdvancedTopper({
  open,
  onOpenChange,
  snapshot,
  vadEngine,
  vadMode,
  exportFormat,
  bitrateKbps,
  channelCount,
  gainScale,
  normalizeLoudness,
  soundCuesEnabled,
  estimatedBytes,
  zoomFactor,
  isBusy,
  historyItems,
  onRerunAutoCut,
  onSetTrimBounds,
  onSplitAtCursor,
  onRemoveActiveRegion,
  onCutMiddleRange,
  onResetOriginal,
  onResetZoom,
  onSelectExportFormat,
  onChangeBitrateKbps,
  onChangeChannelCount,
  onChangeGainScale,
  onToggleNormalizeLoudness,
  onToggleSoundCues,
  onLoadHistoryTake,
  onTogglePinHistoryTake,
  onDeleteHistoryTake,
}: QuestionAudioAdvancedTopperProps) {
  const [middleStart, setMiddleStart] = useState('0.5');
  const [middleEnd, setMiddleEnd] = useState('1.0');

  const formatOptions: readonly TopperSelectOption<QuestionAudioExportFormat>[] =
    QUESTION_AUDIO_EXPORT_FORMAT_LIST.map((fmt) => ({
      value: fmt.id,
      label: `${fmt.label} (.${fmt.extension})`,
      description: fmt.id === 'flac' ? 'Lossless arsip jernih' : undefined,
    }));

  return (
    <Topper open={open} onOpenChange={onOpenChange} stacked>
      <TopperContent className="max-w-xl">
        <TopperHeader className="flex flex-row items-start justify-between gap-3 border-b border-border/50 pb-3">
          <div className="min-w-0 space-y-0.5">
            <TopperTitle>Pengaturan Lanjutan Audio</TopperTitle>
            <TopperDescription>
              Engine VAD, pemotongan presisi, format ekspor, dan riwayat rekaman lokal.
            </TopperDescription>
          </div>
          <TopperClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Tutup pengaturan lanjutan"
              />
            }
          >
            <XIcon aria-hidden="true" />
          </TopperClose>
        </TopperHeader>

        <TopperBody className="max-h-[70dvh] space-y-4 py-3.5">
          {snapshot ? (
            <>
              <GroupedSection title="Engine & Pemotongan">
                <GroupedList>
                  <TopperSelectRow
                    title="Mode Deteksi Ucapan"
                    description="Pilih algoritma Silero VAD v5 atau spektral Goertzel."
                    value={resolveCombinedPreset(vadEngine, vadMode)}
                    drawerTitle="Mode Deteksi Ucapan"
                    options={VAD_PRESET_OPTIONS}
                    stacked
                    disabled={isBusy}
                    onValueChange={(nextPreset) => {
                      if (nextPreset === 'auto-span') onRerunAutoCut('auto', 'span');
                      else if (nextPreset === 'silero-multi') {
                        onRerunAutoCut('silero-vad-v5', 'multi');
                      } else onRerunAutoCut('spectral-goertzel', 'span');
                    }}
                  />

                  <GroupedListItem className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="flex flex-col gap-1 text-xs">
                        <span className="font-medium text-foreground">Awal Aktif (dtk)</span>
                        <Input
                          type="number"
                          min={0}
                          max={Number(Math.max(0, snapshot.trimEndSec - 0.12).toFixed(2))}
                          step={0.05}
                          value={snapshot.trimStartSec}
                          disabled={isBusy}
                          onChange={(e) =>
                            onSetTrimBounds(Number(e.target.value), snapshot.trimEndSec)
                          }
                          className="h-9 font-mono text-xs tabular-nums"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs">
                        <span className="font-medium text-foreground">Akhir Aktif (dtk)</span>
                        <Input
                          type="number"
                          min={Number(
                            Math.min(snapshot.workingTrack.durationSec, snapshot.trimStartSec + 0.12).toFixed(2),
                          )}
                          max={Number(snapshot.workingTrack.durationSec.toFixed(2))}
                          step={0.05}
                          value={snapshot.trimEndSec}
                          disabled={isBusy}
                          onChange={(e) =>
                            onSetTrimBounds(snapshot.trimStartSec, Number(e.target.value))
                          }
                          className="h-9 font-mono text-xs tabular-nums"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        disabled={isBusy}
                        onClick={() => onRerunAutoCut()}
                        className="max-md:h-11"
                      >
                        <SparklesIcon data-icon="inline-start" aria-hidden="true" />
                        <span>Auto-Potong Ulang</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        disabled={isBusy}
                        onClick={onSplitAtCursor}
                        className="max-md:h-11"
                      >
                        <ScissorsIcon data-icon="inline-start" aria-hidden="true" />
                        <span>Split di Kursor</span>
                      </Button>
                      {snapshot.regions.length > 1 ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={isBusy}
                          onClick={onRemoveActiveRegion}
                          className="max-md:h-11"
                        >
                          <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                          <span>Hapus Klip ({snapshot.regions.length})</span>
                        </Button>
                      ) : null}
                      {zoomFactor > 1.05 ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={onResetZoom}
                          className="max-md:h-11"
                        >
                          <ZoomOutIcon data-icon="inline-start" aria-hidden="true" />
                          <span>Reset Zoom ({zoomFactor.toFixed(1)}x)</span>
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        disabled={isBusy}
                        onClick={onResetOriginal}
                        className="max-md:h-11"
                      >
                        <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                        <span>Reset Audio Asli</span>
                      </Button>
                    </div>

                    <div className="flex flex-wrap items-end gap-2 border-t border-border/40 pt-2.5">
                      <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
                        <span>Buang Bagian Tengah (dtk)</span>
                        <div className="flex items-center gap-1.5">
                          <Input
                            type="number"
                            min={0}
                            max={snapshot.workingTrack.durationSec}
                            step={0.05}
                            value={middleStart}
                            onChange={(e) => setMiddleStart(e.target.value)}
                            aria-label="Potong tengah mulai detik"
                            className="h-8 w-20 font-mono text-xs tabular-nums"
                          />
                          <span>s/d</span>
                          <Input
                            type="number"
                            min={0}
                            max={snapshot.workingTrack.durationSec}
                            step={0.05}
                            value={middleEnd}
                            onChange={(e) => setMiddleEnd(e.target.value)}
                            aria-label="Potong tengah akhir detik"
                            className="h-8 w-20 font-mono text-xs tabular-nums"
                          />
                        </div>
                      </label>
                      <Button
                        type="button"
                        variant="secondary"
                        size="xs"
                        disabled={isBusy || Number(middleEnd) <= Number(middleStart)}
                        onClick={() => onCutMiddleRange(Number(middleStart), Number(middleEnd))}
                        className="max-md:h-11"
                      >
                        Terapkan Potong Tengah
                      </Button>
                    </div>
                  </GroupedListItem>
                </GroupedList>
              </GroupedSection>

              <GroupedSection title="Kualitas & Format Ekspor">
                <GroupedList>
                  <TopperSelectRow
                    title="Format File Ekspor"
                    description={
                      estimatedBytes > 0
                        ? `Estimasi ukuran hasil: ~${formatBytes(estimatedBytes)}`
                        : undefined
                    }
                    value={exportFormat}
                    drawerTitle="Format Ekspor Audio"
                    options={formatOptions}
                    stacked
                    disabled={isBusy}
                    onValueChange={onSelectExportFormat}
                  />

                  {exportFormat === 'mp3' || exportFormat === 'm4a' ? (
                    <TopperSelectRow
                      title="Bitrate Audio"
                      value={String(bitrateKbps)}
                      drawerTitle="Bitrate Kompresi"
                      options={BITRATE_OPTIONS}
                      stacked
                      disabled={isBusy}
                      onValueChange={(val) => onChangeBitrateKbps(Number(val))}
                    />
                  ) : null}

                  <TopperSelectRow
                    title="Saluran Audio"
                    value={String(channelCount) as '1' | '2'}
                    drawerTitle="Pilih Saluran Audio"
                    options={CHANNEL_OPTIONS}
                    stacked
                    disabled={isBusy}
                    onValueChange={(val) => onChangeChannelCount(val === '2' ? 2 : 1)}
                  />

                  <GroupedListItem className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">Gain / Volume Output</span>
                      <span className="font-mono tabular-nums text-muted-foreground">
                        {Math.round(gainScale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={SOUND_STUDIO_LIMITS.MIN_GAIN_SCALE}
                      max={SOUND_STUDIO_LIMITS.MAX_GAIN_SCALE}
                      step={0.05}
                      value={gainScale}
                      disabled={isBusy}
                      aria-label="Atur gain output audio"
                      onChange={(e) => onChangeGainScale(Number(e.target.value))}
                      className="h-2 w-full cursor-pointer accent-foreground"
                    />
                  </GroupedListItem>

                  <SettingToggleRow
                    title="Normalisasi Volume"
                    description="Ratakan kenyaringan ucapan sesuai standar EBU R128 sebelum diekspor."
                    checked={normalizeLoudness}
                    disabled={isBusy}
                    onCheckedChange={onToggleNormalizeLoudness}
                  />

                  <SettingToggleRow
                    title="Sinyal Suara Studio (Cues)"
                    description="Putar nada konfirmasi halus saat mulai, jeda, dan selesai rekam."
                    checked={soundCuesEnabled}
                    onCheckedChange={onToggleSoundCues}
                  />
                </GroupedList>
              </GroupedSection>
            </>
          ) : null}

          <SoundStudioHistorySection
            historyItems={historyItems}
            onLoadTake={onLoadHistoryTake}
            onTogglePinTake={onTogglePinHistoryTake}
            onDeleteTake={onDeleteHistoryTake}
            onAfterLoad={() => onOpenChange(false)}
          />
        </TopperBody>
      </TopperContent>
    </Topper>
  );
}
