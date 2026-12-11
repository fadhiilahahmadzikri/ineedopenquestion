'use client';

import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { XIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import type { EmailChipItem } from '../model/contracts';

interface EmailChipsInputProps {
  chips: readonly EmailChipItem[];
  draftValue: string;
  onDraftChange: (nextDraft: string) => void;
  onCommitTokens: (tokens: readonly string[]) => void;
  onRemoveChip: (email: string) => void;
  onRemoveLastChip: () => void;
  onEnterSubmit: () => void;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
}

const TOKEN_SEPARATOR_RE = /[\s,;]/;

export function EmailChipsInput({
  chips,
  draftValue,
  onDraftChange,
  onCommitTokens,
  onRemoveChip,
  onRemoveLastChip,
  onEnterSubmit,
  placeholder = 'Contoh: nama@klinik.id (spasi untuk tambah)',
  disabled = false,
  ariaLabel = 'Daftar email penerima undangan',
}: EmailChipsInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  function handleDraftChange(raw: string) {
    if (!TOKEN_SEPARATOR_RE.test(raw)) {
      onDraftChange(raw);
      return;
    }

    const endedWithSeparator = /[\s,;]$/.test(raw);
    const parts = raw.split(/[\s,;]+/).filter((part) => part.length > 0);

    if (endedWithSeparator) {
      if (parts.length > 0) onCommitTokens(parts);
      onDraftChange('');
      return;
    }

    const trailing = parts.pop() ?? '';
    if (parts.length > 0) onCommitTokens(parts);
    onDraftChange(trailing);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (disabled) return;

    if (e.key === ' ' || e.key === ',' || e.key === ';') {
      e.preventDefault();
      const trimmed = draftValue.trim();
      if (trimmed) {
        onCommitTokens([trimmed]);
        onDraftChange('');
      }
      return;
    }

    if (e.key === 'Tab' && draftValue.trim()) {
      e.preventDefault();
      onCommitTokens([draftValue.trim()]);
      onDraftChange('');
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onEnterSubmit();
      return;
    }

    if (e.key === 'Backspace' && draftValue.length === 0 && chips.length > 0) {
      e.preventDefault();
      onRemoveLastChip();
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData('text');
    if (!text || !TOKEN_SEPARATOR_RE.test(text)) return;

    e.preventDefault();
    const combined = `${draftValue} ${text}`;
    const tokens = combined.split(/[\s,;]+/).filter((t) => t.length > 0);
    if (tokens.length > 0) onCommitTokens(tokens);
    onDraftChange('');
  }

  function handleBlur() {
    const trimmed = draftValue.trim();
    if (!trimmed) return;
    onCommitTokens([trimmed]);
    onDraftChange('');
  }

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className={cn(
        'flex min-h-20 w-full cursor-text flex-wrap content-start items-center gap-1.5 rounded-[0.375rem] border border-transparent bg-background px-2.5 py-2 shadow-[var(--shadow-clerk-btn-secondary)] transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-[oklch(0.195_0.012_258)]',
        disabled && 'pointer-events-none cursor-not-allowed opacity-50',
      )}
    >
      {chips.map((chip) => (
        <Badge
          key={chip.email}
          variant={chip.valid ? 'squircleNeutral' : 'squircleDestructive'}
          className="h-6 max-w-full gap-1 pr-1 pl-2 text-xs"
        >
          <span className="truncate">{chip.email}</span>
          <button
            type="button"
            aria-label={`Hapus ${chip.email}`}
            onClick={(e) => {
              e.stopPropagation();
              onRemoveChip(chip.email);
            }}
            className="inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm text-current/70 hover:bg-black/10 hover:text-current dark:hover:bg-white/15"
          >
            <XIcon className="size-3" aria-hidden="true" />
          </button>
        </Badge>
      ))}

      <input
        ref={inputRef}
        type="text"
        value={draftValue}
        disabled={disabled}
        aria-label={ariaLabel}
        placeholder={chips.length === 0 ? placeholder : ''}
        onChange={(e) => handleDraftChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onBlur={handleBlur}
        className="h-6 min-w-36 flex-1 bg-transparent text-sm text-placeholder outline-none placeholder:text-placeholder focus:text-foreground"
      />
    </div>
  );
}
