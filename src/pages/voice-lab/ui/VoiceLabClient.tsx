'use client';

import { useState } from 'react';
import { CopyIcon, MicIcon, SquareIcon } from 'lucide-react';
import {
  detectCapabilities,
  queryMicPermission,
  VoiceCaptureSession,
  type CaptureResult,
  type MicPermission,
  type VoiceCapabilities,
} from '@/shared/lib/voice';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

export function VoiceLabClient() {
  const [caps, setCaps] = useState<VoiceCapabilities | null>(null);
  const [permission, setPermission] = useState<MicPermission>('unknown');
  const [recording, setRecording] = useState(false);
  const [caption, setCaption] = useState('');
  const [degraded, setDegraded] = useState<string | null>(null);
  const [result, setResult] = useState<CaptureResult | null>(null);
  const [sessionRef, setSessionRef] = useState<VoiceCaptureSession | null>(null);
  const [copied, setCopied] = useState(false);

  async function runProbe() {
    setCaps(detectCapabilities());
    setPermission(await queryMicPermission());
  }

  async function startConcurrentTest() {
    setDegraded(null);
    setCaption('');
    setResult(null);
    const session = new VoiceCaptureSession('id-ID', 15, {
      onCaption: setCaption,
      onDegrade: (r) => setDegraded(r),
      onAutoStop: (res) => {
        setRecording(false);
        setResult(res);
      },
    });
    const started = await session.start();
    if (!started.ok) {
      setDegraded(started.reason);
      return;
    }
    setSessionRef(session);
    setRecording(true);
  }

  async function stopConcurrentTest() {
    if (!sessionRef) return;
    const res = await sessionRef.stop(false);
    setSessionRef(null);
    setRecording(false);
    setResult(res);
  }

  const reportJson = JSON.stringify(
    {
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      capabilities: caps,
      permission,
      captureResult: result
        ? {
            mime: result.mime,
            sizeBytes: result.audio?.size ?? 0,
            durationMs: result.durationMs,
            strategy: result.strategy,
            degraded: result.degraded,
            hasBrowserTranscript: Boolean(result.browserTranscript),
          }
        : null,
    },
    null,
    2,
  );

  async function copyReport() {
    await navigator.clipboard.writeText(reportJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-5 py-6">
      <Card>
        <CardHeader>
          <CardTitle>Phase 0 Voice Lab</CardTitle>
          <CardDescription>
            Diagnostic probe for device capability matrix &amp; concurrent watchdog.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={runProbe}>
              1. Probe Capabilities
            </Button>
            {!recording ? (
              <Button type="button" onClick={startConcurrentTest}>
                <MicIcon data-icon="inline-start" />
                2. Test Capture (id-ID)
              </Button>
            ) : (
              <Button type="button" variant="destructive" onClick={stopConcurrentTest}>
                <SquareIcon data-icon="inline-start" />
                Stop Capture
              </Button>
            )}
          </div>

          {caps ? (
            <div className="flex flex-wrap gap-1.5 text-xs">
              <Badge variant="outline">platform: {caps.platform}</Badge>
              <Badge variant="outline">perm: {permission}</Badge>
              <Badge variant="outline">speech: {String(caps.speechRecognition)}</Badge>
              <Badge variant="outline">inApp: {String(caps.inAppBrowser)}</Badge>
              <Badge variant="outline">mime: {caps.recorderMime || 'default'}</Badge>
            </div>
          ) : null}

          {caption || degraded ? (
            <div className="rounded-lg border border-border bg-background p-3 text-sm">
              {degraded ? <p className="text-xs text-destructive">Degraded: {degraded}</p> : null}
              <p>{caption || '(no live caption yet)'}</p>
            </div>
          ) : null}

          <pre className="max-h-60 overflow-auto rounded-lg border border-border bg-background p-3 font-mono text-xs">
            {reportJson}
          </pre>

          <Button type="button" variant="secondary" onClick={copyReport}>
            <CopyIcon data-icon="inline-start" />
            {copied ? 'Copied JSON' : 'Copy Diagnostic JSON'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
