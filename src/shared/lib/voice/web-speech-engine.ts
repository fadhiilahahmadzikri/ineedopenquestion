import {
  SPEECH_MAX_RESTARTS,
  SPEECH_RESTART_DELAY_MS,
  SPEECH_STOP_FLUSH_MS,
} from '@/shared/config';

export type SpeechErrorCode =
  | 'no-speech'
  | 'aborted'
  | 'audio-capture'
  | 'network'
  | 'not-allowed'
  | 'service-not-allowed'
  | 'language-not-supported'
  | 'bad-grammar';

export type SpeechEvent =
  | { type: 'caption'; text: string; resultCount: number }
  | { type: 'error'; code: SpeechErrorCode; fatal: boolean }
  | { type: 'ended' };

export interface SpeechEngine {
  start(): void;
  stop(): Promise<{ transcript: string; confidence: number | null }>;
}

const FATAL_ERRORS: ReadonlySet<SpeechErrorCode> = new Set([
  'audio-capture',
  'network',
  'not-allowed',
  'service-not-allowed',
  'language-not-supported',
]);

type Segment = { text: string; confidence: number };

function getSpeechRecognitionCtor(): (new () => SpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  return (
    (window as unknown as { SpeechRecognition?: new () => SpeechRecognition }).SpeechRecognition ??
    (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognition })
      .webkitSpeechRecognition ??
    null
  );
}

export class WebSpeechEngine implements SpeechEngine {
  private rec: SpeechRecognition | null = null;
  private wantRunning = false;
  private restarts = 0;
  private committed: Segment[] = [];
  private current: Segment[] = [];
  private interim = '';
  private resultCount = 0;
  private flushed: (() => void) | null = null;

  constructor(
    private readonly lang: string,
    private readonly emit: (event: SpeechEvent) => void,
  ) {}

  static isSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  start(): void {
    this.wantRunning = true;
    this.spawn();
  }

  stop(): Promise<{ transcript: string; confidence: number | null }> {
    this.wantRunning = false;
    return new Promise((resolve) => {
      const finish = () => resolve(this.snapshot());
      const timer = setTimeout(finish, SPEECH_STOP_FLUSH_MS);
      this.flushed = () => {
        clearTimeout(timer);
        finish();
      };
      if (!this.rec) {
        this.flushed();
        return;
      }
      try {
        this.rec.stop();
      } catch {
        this.flushed();
      }
    });
  }

  private snapshot(): { transcript: string; confidence: number | null } {
    const segs = [...this.committed, ...this.current];
    const transcript = [...segs.map((s) => s.text), this.interim]
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    const confidence = segs.length
      ? segs.reduce((sum, seg) => sum + seg.confidence, 0) / segs.length
      : null;
    return { transcript, confidence };
  }

  private spawn(): void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      this.emit({ type: 'error', code: 'service-not-allowed', fatal: true });
      return;
    }

    const rec = new Ctor();
    rec.lang = this.lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    this.current = [];

    rec.onresult = (ev) => {
      const finals: Segment[] = [];
      let interimText = '';
      for (let i = 0; i < ev.results.length; i++) {
        const result = ev.results[i];
        const alt = result?.[0];
        if (!result || !alt) continue;
        if (result.isFinal) {
          finals.push({ text: alt.transcript.trim(), confidence: alt.confidence });
        } else {
          interimText += alt.transcript;
        }
      }
      this.current = finals;
      this.interim = interimText.trim();
      this.resultCount += 1;
      this.emit({
        type: 'caption',
        text: this.snapshot().transcript,
        resultCount: this.resultCount,
      });
    };

    rec.onerror = (ev) => {
      const code = ev.error as SpeechErrorCode;
      const fatal = FATAL_ERRORS.has(code);
      if (fatal) this.wantRunning = false;
      this.emit({ type: 'error', code, fatal });
    };

    rec.onend = () => {
      this.committed.push(...this.current);
      this.current = [];
      this.interim = '';
      if (this.wantRunning && this.restarts < SPEECH_MAX_RESTARTS) {
        this.restarts += 1;
        setTimeout(() => {
          if (this.wantRunning) this.spawn();
        }, SPEECH_RESTART_DELAY_MS);
        return;
      }
      this.flushed?.();
      this.emit({ type: 'ended' });
    };

    this.rec = rec;
    try {
      rec.start();
    } catch {
      // Ignore already-started transition error on slow mobile browsers.
    }
  }
}
