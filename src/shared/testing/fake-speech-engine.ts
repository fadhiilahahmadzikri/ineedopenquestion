import type { SpeechEngine, SpeechEvent } from '@/shared/lib/voice/web-speech-engine';

export class FakeSpeechEngine implements SpeechEngine {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private text: string;

  constructor(
    private readonly emit: (event: SpeechEvent) => void,
    scriptedText = 'Iya saya pernah mencari di Google',
  ) {
    this.text = scriptedText;
  }

  start(): void {
    const words = this.text.split(' ');
    const half = words.slice(0, Math.max(1, Math.floor(words.length / 2))).join(' ');
    this.emit({ type: 'caption', text: half, resultCount: 1 });
    this.timer = setTimeout(() => {
      this.emit({ type: 'caption', text: this.text, resultCount: 2 });
    }, 150);
  }

  async stop(): Promise<{ transcript: string; confidence: number | null }> {
    if (this.timer) clearTimeout(this.timer);
    this.emit({ type: 'caption', text: this.text, resultCount: 2 });
    this.emit({ type: 'ended' });
    return { transcript: this.text, confidence: 0.96 };
  }
}
