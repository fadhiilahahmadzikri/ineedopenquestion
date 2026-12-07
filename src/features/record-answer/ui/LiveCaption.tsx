'use client';

import { useEffect, useRef } from 'react';

interface LiveCaptionProps {
  label: string;
  text: string;
  placeholder: string;
}

export function LiveCaption({ label, text, placeholder }: LiveCaptionProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [text]);

  return (
    <div className="flex min-h-24 flex-col gap-1.5 rounded-2xl border border-white/[0.09] bg-[#191A1E]/90 p-4 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div ref={scrollRef} className="max-h-28 overflow-y-auto pr-1">
        <p
          aria-live="polite"
          aria-atomic="false"
          className="text-sm leading-relaxed text-foreground sm:text-base"
        >
          {text.trim().length > 0 ? (
            text
          ) : (
            <span className="text-sm text-muted-foreground">{placeholder}</span>
          )}
        </p>
      </div>
    </div>
  );
}
