'use client';

interface LiveCaptionProps {
  label: string;
  text: string;
  placeholder: string;
}

export function LiveCaption({ label, text, placeholder }: LiveCaptionProps) {
  return (
    <div className="flex min-h-24 flex-col gap-1.5 rounded-xl border border-border/80 bg-background/70 p-4">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <p
        aria-live="polite"
        aria-atomic="false"
        className="text-base leading-relaxed text-foreground"
      >
        {text.trim().length > 0 ? (
          text
        ) : (
          <span className="text-sm text-muted-foreground">{placeholder}</span>
        )}
      </p>
    </div>
  );
}
