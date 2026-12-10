'use client';

import { useMemo, useState } from 'react';
import { KeyboardIcon, RotateCcwIcon, SearchIcon } from 'lucide-react';
import {
  APP_HOTKEYS,
  APP_HOTKEY_GROUP_ORDER,
  useAppHotkeyList,
  useCustomHotkeys,
  useHotkey,
  type AppHotkeyIdKey,
  type AppHotkeyListItem,
} from '@/shared/hotkeys';
import { cn } from '@/shared/lib/utils';
import { Badge } from './badge';
import { Button } from './button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './dialog';
import { HotkeyRecorderButton } from './hotkey-recorder-button';
import { Input } from './input';
import { Switch } from './switch';

const STATUS_BADGES: Record<
  AppHotkeyListItem['status'],
  { label: string; className: string }
> = {
  active: {
    label: 'Aktif',
    className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  suspended: {
    label: 'Tertunda',
    className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  disabled: {
    label: 'Nonaktif',
    className: 'bg-muted text-muted-foreground',
  },
  inactive: {
    label: 'Di luar kanvas',
    className: 'bg-muted text-muted-foreground',
  },
  unbound: {
    label: 'Kosong',
    className: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  },
};

function CheatSheetCloseShortcut({
  open,
  recordingAny,
  onClose,
}: {
  open: boolean;
  recordingAny: boolean;
  onClose: () => void;
}) {
  useHotkey(APP_HOTKEYS['help.shortcuts'], onClose, {
    enabled: open && !recordingAny,
    conflictBehavior: 'allow',
  });
  return null;
}

interface HotkeyCheatSheetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  suspendCharacterKeys: boolean;
  onSuspendCharacterKeysChange: (suspended: boolean) => void;
}

/**
 * Searchable, platform-aware keyboard shortcuts cheat sheet built directly from
 * useAppHotkeyList with inline click-to-rebind conflict checking and WCAG 2.1.4 control.
 */
export function HotkeyCheatSheetDialog({
  open,
  onOpenChange,
  suspendCharacterKeys,
  onSuspendCharacterKeysChange,
}: HotkeyCheatSheetDialogProps) {
  const items = useAppHotkeyList();
  const { customHotkeys, resetCustomHotkeys } = useCustomHotkeys();
  const [search, setSearch] = useState('');
  const [isRecordingAny, setIsRecordingAny] = useState(false);

  const hasCustomBindings = Object.keys(customHotkeys).length > 0;

  const grouped = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const byGroup = new Map<string, AppHotkeyListItem[]>();
    for (const item of items) {
      const name = (item.appHotkey.meta?.name ?? item.appHotkey.id).toLowerCase();
      const desc = (item.appHotkey.meta?.description ?? '').toLowerCase();
      const groupName = (item.appHotkey.meta?.group ?? 'Lainnya').trim();
      if (needle && !name.includes(needle) && !desc.includes(needle) && !groupName.toLowerCase().includes(needle)) {
        continue;
      }
      const bucket = byGroup.get(groupName) ?? [];
      bucket.push(item);
      byGroup.set(groupName, bucket);
    }

    const orderedGroups: Array<{ group: string; entries: AppHotkeyListItem[] }> = [];
    for (const preferred of APP_HOTKEY_GROUP_ORDER) {
      const entries = byGroup.get(preferred);
      if (entries && entries.length > 0) {
        orderedGroups.push({ group: preferred, entries });
        byGroup.delete(preferred);
      }
    }
    for (const [group, entries] of byGroup.entries()) {
      orderedGroups.push({ group, entries });
    }
    return orderedGroups;
  }, [items, search]);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isRecordingAny) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        hotkeyScope="hotkey-cheatsheet"
        hotkeyExclusive
        className="w-[min(46rem,calc(100vw-1.5rem))] sm:max-w-2xl"
      >
        <CheatSheetCloseShortcut
          open={open}
          recordingAny={isRecordingAny}
          onClose={() => onOpenChange(false)}
        />

        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyboardIcon className="size-4 text-sky-400" aria-hidden="true" />
            Pintasan Keyboard Aplikasi
          </DialogTitle>
          <DialogDescription>
            Menyesuaikan otomatis untuk macOS, Windows, dan Linux. Klik pintasan mana pun untuk
            mengubahnya atau tekan urutan beberapa tombol lalu Enter.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari aksi atau kategori pintasan..."
                aria-label="Cari pintasan keyboard"
                className="pl-8"
              />
            </div>

            {hasCustomBindings ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetCustomHotkeys}
              >
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                Reset Semua
              </Button>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-surface-tray/60 px-3 py-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground">
                Aksesibilitas: Nonaktifkan pintasan satu tombol huruf
              </p>
              <p className="text-[11px] text-muted-foreground">
                Menonaktifkan tombol tunggal seperti V, H, M, G tanpa menahan Ctrl/Cmd (WCAG 2.1.4).
              </p>
            </div>
            <Switch
              checked={suspendCharacterKeys}
              onCheckedChange={onSuspendCharacterKeysChange}
              aria-label="Nonaktifkan pintasan satu huruf tanpa Ctrl atau Cmd"
            />
          </div>

          <div className="no-scrollbar max-h-[46dvh] space-y-4 overflow-y-auto pr-1">
            {grouped.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Tidak ada pintasan yang cocok dengan kata kunci &ldquo;{search}&rdquo;.
              </p>
            ) : (
              grouped.map(({ group, entries }) => (
                <section key={group} className="space-y-1.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {group}
                  </h3>
                  <div className="divide-y divide-border/50 rounded-xl border border-border/60 bg-card/60">
                    {entries.map((item) => {
                      const statusMeta = STATUS_BADGES[item.status];
                      const hotkeyId = item.appHotkey.id as AppHotkeyIdKey;
                      return (
                        <div
                          key={hotkeyId}
                          className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-medium text-foreground">
                                {item.appHotkey.meta?.name ?? hotkeyId}
                              </span>
                              <Badge className={cn('text-[10px]', statusMeta.className)}>
                                {statusMeta.label}
                              </Badge>
                              {item.isCustom ? (
                                <Badge variant="secondary" className="text-[10px]">
                                  Kustom
                                </Badge>
                              ) : null}
                            </div>
                            {item.appHotkey.meta?.description ? (
                              <p className="text-[11px] text-muted-foreground">
                                {item.appHotkey.meta.description}
                              </p>
                            ) : null}
                          </div>

                          <HotkeyRecorderButton
                            hotkeyId={hotkeyId}
                            onRecordingChange={setIsRecordingAny}
                          />
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
