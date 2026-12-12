'use client';

import {
  MASCOT_STUDIO_GROUP_TABS,
  type MascotStudioConfig,
  type MascotStudioGroupId,
  type MascotVowel,
} from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { BentoWorkspaceSidebar } from '@/shared/ui/bento-workspace-shell';
import { HorizontalScrollStrip } from '@/shared/ui/horizontal-scroll-strip';
import type { RetroGhostCommand } from '@/shared/ui/retro-ghost';
import { MascotAuraFxGroup } from './controls/MascotAuraFxGroup';
import { MascotBodyPhysicsGroup } from './controls/MascotBodyPhysicsGroup';
import { MascotColorTintGroup } from './controls/MascotColorTintGroup';
import { MascotFaceStyleGroup } from './controls/MascotFaceStyleGroup';
import { MascotVoicePlaygroundGroup } from './controls/MascotVoicePlaygroundGroup';

interface MascotStudioControlsSidebarProps {
  open: boolean;
  activeGroup: MascotStudioGroupId;
  onSelectGroup: (group: MascotStudioGroupId) => void;
  config: MascotStudioConfig;
  onPatch: (partial: Partial<MascotStudioConfig>) => void;
  activeVowel: MascotVowel | null;
  onVowelHold: (vowel: MascotVowel | null) => void;
  onTriggerCommand: (cmd: RetroGhostCommand) => void;
  micActive: boolean;
  audioFileName: string | null;
  audioPlaying: boolean;
  audioError: string | null;
  onToggleMic: () => void;
  onUploadAudioFile: (file: File) => void;
}

export function MascotStudioControlsSidebar({
  open,
  activeGroup,
  onSelectGroup,
  config,
  onPatch,
  activeVowel,
  onVowelHold,
  onTriggerCommand,
  micActive,
  audioFileName,
  audioPlaying,
  audioError,
  onToggleMic,
  onUploadAudioFile,
}: MascotStudioControlsSidebarProps) {
  const showAll = activeGroup === 'all';

  return (
    <BentoWorkspaceSidebar
      open={open}
      side="right"
      widthClassName="w-[310px] sm:w-[344px]"
      className="z-20 max-sm:absolute max-sm:inset-y-0 max-sm:right-0 max-sm:shadow-xl"
    >
      <div className="flex h-full flex-col bg-card">
        <div className="shrink-0 border-b border-border/75 px-3 py-2">
          <HorizontalScrollStrip fadeSurface="card">
            <div className="flex items-center gap-1" role="tablist" aria-label="Kategori kontrol maskot">
              {MASCOT_STUDIO_GROUP_TABS.map((tab) => {
                const active = tab.id === activeGroup;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSelectGroup(tab.id)}
                    className={cn(
                      'shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </HorizontalScrollStrip>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-3.5">
          {showAll || activeGroup === 'colors' ? (
            <MascotColorTintGroup config={config} onPatch={onPatch} />
          ) : null}

          {showAll || activeGroup === 'style_face' ? (
            <MascotFaceStyleGroup config={config} onPatch={onPatch} />
          ) : null}

          {showAll || activeGroup === 'physics' ? (
            <MascotBodyPhysicsGroup config={config} onPatch={onPatch} />
          ) : null}

          {showAll || activeGroup === 'aura_fx' ? (
            <MascotAuraFxGroup config={config} onPatch={onPatch} />
          ) : null}

          {showAll || activeGroup === 'voice_actions' ? (
            <MascotVoicePlaygroundGroup
              activeVowel={activeVowel}
              onVowelHold={onVowelHold}
              onTriggerCommand={onTriggerCommand}
              micActive={micActive}
              audioFileName={audioFileName}
              audioPlaying={audioPlaying}
              audioError={audioError}
              onToggleMic={onToggleMic}
              onUploadAudioFile={onUploadAudioFile}
            />
          ) : null}
        </div>
      </div>
    </BentoWorkspaceSidebar>
  );
}
