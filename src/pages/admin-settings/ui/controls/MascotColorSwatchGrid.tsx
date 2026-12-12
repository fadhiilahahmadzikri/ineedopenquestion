'use client';

import type { MascotOptionItem } from '@/shared/config';
import { cn } from '@/shared/lib/utils';

interface MascotColorSwatchGridProps {
  label: string;
  presets: ReadonlyArray<MascotOptionItem>;
  value: string;
  onChange: (nextHexOrAuto: string) => void;
  allowCustomPicker?: boolean;
}

export function MascotColorSwatchGrid({
  label,
  presets,
  value,
  onChange,
  allowCustomPicker = false,
}: MascotColorSwatchGridProps) {
  const activeUpper = value.toUpperCase();
  const pickerHex = value === 'auto' || !value.startsWith('#') ? '#EF4444' : value;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
        <span className="font-mono text-[10px] text-foreground/80">
          {value === 'auto' ? 'Auto' : activeUpper}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {presets.map((preset) => {
          const isAuto = preset.id === 'auto';
          const selected = value.toLowerCase() === preset.id.toLowerCase();
          return (
            <button
              key={preset.id}
              type="button"
              title={preset.label}
              aria-label={`${label}: ${preset.label}`}
              aria-pressed={selected}
              onClick={() => onChange(preset.id)}
              className={cn(
                'flex h-7 min-w-7 items-center justify-center rounded-md border px-1.5 text-[10px] font-medium transition-all',
                selected
                  ? 'border-primary ring-2 ring-primary/35'
                  : 'border-border/75 hover:border-foreground/40',
                isAuto ? 'bg-muted/60 text-foreground' : '',
              )}
              style={isAuto ? undefined : { backgroundColor: preset.id }}
            >
              {isAuto ? 'Auto' : <span className="sr-only">{preset.label}</span>}
            </button>
          );
        })}

        {allowCustomPicker ? (
          <label
            title={`Pilih warna kustom untuk ${label}`}
            className="flex h-7 w-7 cursor-pointer items-center justify-center overflow-hidden rounded-md border border-dashed border-border/80 bg-muted/40 text-[11px] font-semibold text-foreground hover:border-foreground/50"
          >
            <input
              type="color"
              aria-label={`Warna kustom ${label}`}
              value={pickerHex}
              onChange={(event) => onChange(event.target.value.toUpperCase())}
              className="sr-only"
            />
            <span>+</span>
          </label>
        ) : null}
      </div>
    </div>
  );
}
