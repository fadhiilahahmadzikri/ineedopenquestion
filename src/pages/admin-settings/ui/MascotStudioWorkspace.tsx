'use client';

import { CheckIcon, Loader2Icon, RotateCcwIcon, Undo2Icon } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  MASCOT_EMOTION_OPTIONS,
  MASCOT_HAND_POSE_OPTIONS,
  type MascotStudioConfig,
  type MascotStudioGroupId,
  type MascotVowel,
} from '@/shared/config';
import { BentoWorkspaceCanvas, BentoWorkspaceShell } from '@/shared/ui/bento-workspace-shell';
import { Button } from '@/shared/ui/button';
import {
  RetroGhostMascot,
  createRetroSoundEngine,
  type MouthVisemeKey,
  type RetroGhostCommand,
} from '@/shared/ui/retro-ghost';
import { hexToRgb, clamp } from '@/shared/ui/retro-ghost/palette';
import { useMascotAudioLab } from '../model/use-mascot-audio-lab';
import { MascotStudioControlsSidebar } from './MascotStudioControlsSidebar';
import { MascotStudioHeaderBar } from './MascotStudioHeaderBar';
import { MascotStudioPresetSidebar } from './MascotStudioPresetSidebar';

interface MascotStudioWorkspaceProps {
  draft: MascotStudioConfig;
  isDirty: boolean;
  isSaving: boolean;
  onPatch: (partial: Partial<MascotStudioConfig>) => void;
  onRevert: () => void;
  onResetDefault: () => void;
  onSave: () => void;
  onImportJson: (file: File) => void;
  onExportJson: () => void;
  onRequestClose: () => void;
}

export function MascotStudioWorkspace({
  draft,
  isDirty,
  isSaving,
  onPatch,
  onRevert,
  onResetDefault,
  onSave,
  onImportJson,
  onExportJson,
  onRequestClose,
}: MascotStudioWorkspaceProps) {
  const [presetsOpen, setPresetsOpen] = useState(true);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [activeGroup, setActiveGroup] = useState<MascotStudioGroupId>('all');
  const [activeVowel, setActiveVowel] = useState<MascotVowel | null>(null);
  const [liveViseme, setLiveViseme] = useState<MouthVisemeKey>('CLOSED');

  const commandBridgeRef = useRef<((cmd: RetroGhostCommand) => void) | null>(null);
  const soundPreviewRef = useRef<ReturnType<typeof createRetroSoundEngine> | null>(null);
  const audioLab = useMascotAudioLab();

  const handleTriggerCommand = useCallback((cmd: RetroGhostCommand) => {
    commandBridgeRef.current?.(cmd);
  }, []);

  const handleVowelHold = useCallback(
    (vowel: MascotVowel | null) => {
      setActiveVowel(vowel);
      if (vowel && draft.soundEnabled) {
        if (!soundPreviewRef.current) {
          soundPreviewRef.current = createRetroSoundEngine();
        }
        soundPreviewRef.current.markUserGesture();
        soundPreviewRef.current.playVowelSample(
          true,
          vowel,
          draft.emotion === 'auto' ? 'happy' : draft.emotion,
        );
      }
    },
    [draft.emotion, draft.soundEnabled],
  );

  const emotionLabel =
    MASCOT_EMOTION_OPTIONS.find((item) => item.id === draft.emotion)?.label ?? 'Auto';
  const poseLabel =
    MASCOT_HAND_POSE_OPTIONS.find((item) => item.id === draft.pose)?.label ?? 'Rest';

  const backdropStyle = useMemo(() => {
    const [r, g, b] = hexToRgb(draft.previewBgColor || '#181C33');
    const cCenter = `rgb(${clamp(r + 14, 0, 255)}, ${clamp(g + 16, 0, 255)}, ${clamp(b + 24, 0, 255)})`;
    const cMid = `rgb(${r}, ${g}, ${b})`;
    const cEdge = `rgb(${Math.max(0, r - 8)}, ${Math.max(0, g - 9)}, ${Math.max(0, b - 14)})`;
    return {
      background: `radial-gradient(ellipse at 50% 42%, ${cCenter} 0%, ${cMid} 56%, ${cEdge} 100%)`,
    };
  }, [draft.previewBgColor]);

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-background">
      <MascotStudioHeaderBar
        presetsOpen={presetsOpen}
        controlsOpen={controlsOpen}
        emotionLabel={`${emotionLabel} · ${poseLabel}`}
        visemeLabel={liveViseme}
        onTogglePresets={() => setPresetsOpen((prev) => !prev)}
        onToggleControls={() => setControlsOpen((prev) => !prev)}
        onImportJson={onImportJson}
        onExportJson={onExportJson}
        onRequestClose={onRequestClose}
      />

      <BentoWorkspaceShell className="rounded-none border-0">
        <MascotStudioPresetSidebar
          open={presetsOpen}
          config={draft}
          onApplyPreset={onPatch}
        />

        <BentoWorkspaceCanvas
          className="relative flex items-center justify-center p-4"
          style={backdropStyle}
        >
          <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5">
            <span className="rounded-full border border-white/15 bg-black/35 px-2.5 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-sm">
              Mulut: {liveViseme}
            </span>
            {draft.decoyEnabled ? (
              <span className="rounded-full border border-sky-400/30 bg-sky-500/20 px-2.5 py-0.5 text-[10px] font-medium text-sky-100 backdrop-blur-sm">
                Decoy Chase Aktif
              </span>
            ) : null}
          </div>

          <RetroGhostMascot
            positioning="container"
            confinement="viewport"
            fogColorHex={draft.previewBgColor}
            configOverride={draft}
            audioAnalyserRef={audioLab.audioAnalyserRef}
            externalCommandRef={commandBridgeRef}
            manualVowel={activeVowel}
            onLiveViseme={setLiveViseme}
            onConfigPatch={onPatch}
            ariaLabel="Pratinjau langsung studio maskot"
            className="h-full min-h-[340px] items-center justify-center pb-14"
          />

          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-30 flex items-center justify-between gap-2">
            <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-border/75 bg-card/90 p-1.5 shadow-lg backdrop-blur-md">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={isSaving}
                onClick={onResetDefault}
                className="gap-1.5 text-xs"
              >
                <RotateCcwIcon className="size-3.5" />
                <span>Reset Default</span>
              </Button>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-border/75 bg-card/90 p-1.5 shadow-lg backdrop-blur-md">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!isDirty || isSaving}
                onClick={onRevert}
                className="gap-1.5 text-xs"
              >
                <Undo2Icon className="size-3.5" />
                <span>Urungkan</span>
              </Button>

              <Button
                type="button"
                size="sm"
                variant="default"
                disabled={isSaving}
                onClick={onSave}
                className="gap-1.5 text-xs"
              >
                {isSaving ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <CheckIcon className="size-3.5" />
                )}
                <span>Simpan &amp; Terapkan</span>
              </Button>
            </div>
          </div>
        </BentoWorkspaceCanvas>

        <MascotStudioControlsSidebar
          open={controlsOpen}
          activeGroup={activeGroup}
          onSelectGroup={setActiveGroup}
          config={draft}
          onPatch={onPatch}
          activeVowel={activeVowel}
          onVowelHold={handleVowelHold}
          onTriggerCommand={handleTriggerCommand}
          micActive={audioLab.micActive}
          audioFileName={audioLab.audioFileName}
          audioPlaying={audioLab.audioPlaying}
          audioError={audioLab.audioError}
          onToggleMic={() => void audioLab.startMicSync()}
          onUploadAudioFile={(file) => void audioLab.playAudioFile(file)}
        />
      </BentoWorkspaceShell>
    </div>
  );
}
