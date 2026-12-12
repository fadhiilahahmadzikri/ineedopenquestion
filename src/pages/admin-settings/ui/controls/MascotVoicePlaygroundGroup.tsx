'use client';

import { MicIcon, MicOffIcon, PlayIcon, SendIcon, UploadIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  MASCOT_STUDIO_CONFIG,
  MASCOT_VOWELS,
  type MascotVowel,
} from '@/shared/config';
import { Button } from '@/shared/ui/button';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import type { RetroGhostCommand } from '@/shared/ui/retro-ghost';

interface MascotVoicePlaygroundGroupProps {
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

export function MascotVoicePlaygroundGroup({
  activeVowel,
  onVowelHold,
  onTriggerCommand,
  micActive,
  audioFileName,
  audioPlaying,
  audioError,
  onToggleMic,
  onUploadAudioFile,
}: MascotVoicePlaygroundGroupProps) {
  const [sayText, setSayText] = useState('');
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmitSay = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = sayText.trim();
    if (!trimmed) return;
    onTriggerCommand({ type: 'say', text: trimmed });
    setSayText('');
  };

  return (
    <GroupedSection title="Uji Suara, Mulut & Aksi">
      <GroupedList>
        <GroupedListItem flush className="space-y-2.5 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted-foreground">
              Uji Bentuk Vokal Bibir (Tahan Tombol)
            </span>
            <span className="font-mono text-[10px] text-foreground">
              {activeVowel ?? 'Idle'}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {MASCOT_VOWELS.map((vowel) => (
              <Button
                key={vowel}
                type="button"
                size="sm"
                variant={activeVowel === vowel ? 'default' : 'outline'}
                onPointerDown={() => onVowelHold(vowel)}
                onPointerUp={() => onVowelHold(null)}
                onPointerLeave={() => onVowelHold(null)}
                onPointerCancel={() => onVowelHold(null)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') onVowelHold(vowel);
                }}
                onKeyUp={() => onVowelHold(null)}
                className="font-mono text-xs"
              >
                {vowel}
              </Button>
            ))}
          </div>
        </GroupedListItem>

        <GroupedListItem flush className="space-y-2 p-3">
          <span className="text-[11px] font-medium text-muted-foreground">Aksi Instan</span>
          <div className="grid grid-cols-3 gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onTriggerCommand({ type: 'pose' })}
              className="text-xs"
            >
              Ganti Pose
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onTriggerCommand({ type: 'warp' })}
              className="text-xs"
            >
              Vanish Warp
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onTriggerCommand({ type: 'spoof' })}
              className="text-xs"
            >
              Boo! Lunge
            </Button>
          </div>
        </GroupedListItem>

        <GroupedListItem flush className="space-y-2 p-3">
          <form onSubmit={handleSubmitSay} className="flex items-center gap-1.5">
            <Input
              value={sayText}
              maxLength={MASCOT_STUDIO_CONFIG.MAX_CUSTOM_SAY_CHARS}
              onChange={(event) => setSayText(event.target.value)}
              placeholder="Ketik ucapan maskot..."
              aria-label="Ucapkan teks lewat bubble maskot"
              className="h-8 text-xs"
            />
            <Button type="submit" size="sm" variant="secondary" disabled={!sayText.trim()}>
              <SendIcon className="size-3.5" />
            </Button>
          </form>
        </GroupedListItem>

        <GroupedListItem flush className="space-y-2 p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={micActive ? 'destructive' : 'outline'}
              onClick={onToggleMic}
              className="flex-1 gap-1.5 text-xs"
            >
              {micActive ? <MicOffIcon className="size-3.5" /> : <MicIcon className="size-3.5" />}
              <span>{micActive ? 'Hentikan Mic' : 'Mic Live'}</span>
            </Button>

            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              aria-label="Unggah audio uji sinkronisasi bibir"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onUploadAudioFile(file);
                event.target.value = '';
              }}
              className="sr-only"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => audioInputRef.current?.click()}
              className="flex-1 gap-1.5 text-xs"
            >
              {audioPlaying ? <PlayIcon className="size-3.5" /> : <UploadIcon className="size-3.5" />}
              <span>{audioPlaying ? 'Memutar...' : 'Putar Audio'}</span>
            </Button>
          </div>

          {audioFileName ? (
            <p className="truncate text-[11px] text-muted-foreground">Audio: {audioFileName}</p>
          ) : null}
          {audioError ? <p className="text-[11px] text-destructive">{audioError}</p> : null}
        </GroupedListItem>
      </GroupedList>
    </GroupedSection>
  );
}
