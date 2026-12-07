'use client';

import { useState } from 'react';
import { Volume2Icon } from 'lucide-react';
import type { AnswerAttemptRecord } from '@/entities/answer';
import type { InterviewDefinition } from '@/entities/interview';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';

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
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          No answers recorded in this session yet.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {attempts.map((a) => {
        const q = questionById.get(a.questionId);
        return (
          <Card key={a.id} className={a.supersededAt ? 'opacity-70' : undefined}>
            <CardHeader className="gap-1.5 pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-sm font-medium">
                  [{a.questionId}] {q && q.type !== 'end' ? q.prompt : a.questionId}
                </CardTitle>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant={a.supersededAt ? 'outline' : 'default'}>
                    {a.supersededAt ? `superseded (${a.supersededReason})` : 'active'}
                  </Badge>
                  {a.polarity ? <Badge variant="secondary">{a.polarity}</Badge> : null}
                  {a.audioArchivedAt ? (
                    <Badge variant="outline">
                      {a.audioPath ? 'audio archived' : 'audio purged (archived)'}
                    </Badge>
                  ) : null}
                  <Badge variant="outline">{a.transcriptSource}</Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <p className="text-sm text-foreground">
                {a.transcript && a.transcript.length > 0 ? `“${a.transcript}”` : '(no transcript)'}
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>method: {a.inputMethod}</span>
                {a.audioDurationMs !== null ? (
                  <span>duration: {(a.audioDurationMs / 1000).toFixed(1)}s</span>
                ) : null}
                <span>at: {new Date(a.createdAt).toLocaleString()}</span>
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
                    Load Audio Player
                  </button>
                )
              ) : a.audioArchivedAt ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Audio telah diarsipkan ke webhook pada{' '}
                  {new Date(a.audioArchivedAt).toLocaleString()} dan dibersihkan dari Storage.
                </p>
              ) : null}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
