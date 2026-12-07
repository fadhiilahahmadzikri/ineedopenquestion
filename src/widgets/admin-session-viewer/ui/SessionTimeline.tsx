'use client';

import { useState } from 'react';
import { MessageSquareTextIcon, Volume2Icon } from 'lucide-react';
import type { AnswerAttemptRecord } from '@/entities/answer';
import type { InterviewDefinition } from '@/entities/interview';
import {
  formatDurationHuman,
  formatInputMethodLabel,
  formatPolarityLabel,
  formatSupersededReasonLabel,
  formatTranscriptSourceLabel,
} from '@/shared/i18n';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';

interface TimelineItem extends AnswerAttemptRecord {
  signedAudioUrl: string | null;
}

export function SessionTimeline({
  definition,
  attempts,
}: {
  definition: InterviewDefinition;
  attempts: TimelineItem[];
}) {
  const questionById = new Map(definition.questions.map((q) => [q.id, q] as const));
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);

  if (attempts.length === 0) {
    return (
      <Card>
        <CardContent className="p-0">
          <Empty className="py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MessageSquareTextIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>Belum ada jawaban terekam</EmptyTitle>
              <EmptyDescription>
                Narasumber belum menyimpan jawaban apa pun pada sesi ini.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {attempts.map((a, index) => {
        const q = questionById.get(a.questionId);
        const promptText = q && q.type !== 'end' ? q.prompt : `Pertanyaan ${index + 1}`;
        return (
          <Card key={a.id} className={a.supersededAt ? 'opacity-70' : undefined}>
            <CardHeader className="gap-1.5 pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-sm font-medium">{promptText}</CardTitle>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant={a.supersededAt ? 'outline' : 'default'}>
                    {a.supersededAt
                      ? `Jawaban Lama (${formatSupersededReasonLabel(a.supersededReason ?? 'replaced')})`
                      : 'Jawaban Utama'}
                  </Badge>
                  {a.polarity ? (
                    <Badge variant="secondary">
                      {q?.type === 'binary' ? q[a.polarity].label : formatPolarityLabel(a.polarity)}
                    </Badge>
                  ) : null}
                  {a.audioArchivedAt ? (
                    <Badge variant="outline">
                      {a.audioPath ? 'Audio Terarsip' : 'Audio Dihapus (Sudah Diarsip)'}
                    </Badge>
                  ) : null}
                  <Badge variant="outline">{formatTranscriptSourceLabel(a.transcriptSource)}</Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <p className="text-sm text-foreground">
                {a.transcript && a.transcript.length > 0
                  ? `“${a.transcript}”`
                  : '(Belum ada transkrip teks)'}
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>Cara jawab: {formatInputMethodLabel(a.inputMethod)}</span>
                {a.audioDurationMs !== null ? (
                  <span>Durasi: {formatDurationHuman(a.audioDurationMs)}</span>
                ) : null}
                <span>Direkam: {new Date(a.createdAt).toLocaleString('id-ID')}</span>
              </div>

              {a.signedAudioUrl ? (
                activeAudioId === a.id ? (
                  <audio controls src={a.signedAudioUrl} className="mt-1 h-9 w-full" />
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveAudioId(a.id)}
                    className="mt-1 inline-flex w-fit items-center gap-1.5 text-xs font-medium text-foreground underline underline-offset-4"
                  >
                    <Volume2Icon className="size-3.5" />
                    Putar Rekaman Suara
                  </button>
                )
              ) : a.audioArchivedAt ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Rekaman suara telah dikirim ke arsip pada{' '}
                  {new Date(a.audioArchivedAt).toLocaleString('id-ID')} dan dibersihkan dari
                  penyimpanan.
                </p>
              ) : null}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
