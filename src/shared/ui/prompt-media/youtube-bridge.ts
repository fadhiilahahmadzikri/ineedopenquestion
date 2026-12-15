import { PROMPT_MEDIA_LIMITS } from '@/shared/config';

export type YouTubePlayerCommand = 'playVideo' | 'pauseVideo' | 'mute' | 'unMute' | 'seekTo';

export interface YouTubeIframeEvent {
  isReady?: boolean;
  playerState?: number;
}

export function isYouTubeEmbedUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    return (
      PROMPT_MEDIA_LIMITS.YOUTUBE_HOSTS.includes(
        host as (typeof PROMPT_MEDIA_LIMITS.YOUTUBE_HOSTS)[number],
      ) && parsed.pathname.startsWith('/embed/')
    );
  } catch {
    return false;
  }
}

export function resolveEmbedOrigin(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).origin;
  } catch {
    return null;
  }
}

/**
 * Normalizes initial YouTube embed params so a pre-warmed hidden player boots silently
 * with `autoplay=0&enablejsapi=1` and can start instantly via postMessage without reloading.
 */
export function buildPrewarmAwareYouTubeSrc(
  rawUrl: string,
  prewarm: boolean,
  autoPlay: boolean,
): string {
  if (!prewarm || !isYouTubeEmbedUrl(rawUrl)) {
    return rawUrl;
  }
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.set('enablejsapi', '1');
    parsed.searchParams.set('autoplay', autoPlay ? '1' : '0');
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export function registerYouTubeListening(
  iframe: HTMLIFrameElement | null,
  embedOrigin: string | null,
  channelId: string,
): void {
  if (!iframe?.contentWindow || !embedOrigin) return;
  try {
    iframe.contentWindow.postMessage(
      JSON.stringify({ event: 'listening', id: channelId }),
      embedOrigin,
    );
  } catch {
    // Cross-origin frame might still be navigating
  }
}

export function postYouTubeCommand(
  iframe: HTMLIFrameElement | null,
  embedOrigin: string | null,
  func: YouTubePlayerCommand,
  args: unknown[] = [],
): void {
  if (!iframe?.contentWindow || !embedOrigin) return;
  try {
    iframe.contentWindow.postMessage(
      JSON.stringify({ event: 'command', func, args }),
      embedOrigin,
    );
  } catch {
    // Ignore detached iframe transport error
  }
}

export function parseYouTubeIframeMessage(
  event: MessageEvent,
  expectedOrigin: string | null,
): YouTubeIframeEvent | null {
  if (!expectedOrigin || event.origin !== expectedOrigin) return null;
  if (typeof event.data !== 'string') return null;
  try {
    const parsed = JSON.parse(event.data) as {
      event?: string;
      info?: { playerState?: unknown };
    };
    if (parsed.event === 'onReady') {
      return { isReady: true };
    }
    if (parsed.event === 'infoDelivery' && typeof parsed.info?.playerState === 'number') {
      return { playerState: parsed.info.playerState };
    }
    return null;
  } catch {
    return null;
  }
}
