'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { ApiHttpError, fetchJson } from '@/shared/api';
import { API_ROUTES } from '@/shared/config';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Field, FieldLabel } from '@/shared/ui/field';
import { Spinner } from '@/shared/ui/spinner';

const publishResponseSchema = z.object({
  interviewId: z.string(),
  version: z.number(),
  unchanged: z.boolean(),
});

export function ImportInterviewForm() {
  const router = useRouter();
  const [rawJson, setRawJson] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  async function handlePublish() {
    setSubmitting(true);
    setMessage(null);
    try {
      const parsed = JSON.parse(rawJson);
      const res = await fetchJson(API_ROUTES.ADMIN_INTERVIEWS_PUBLISH, publishResponseSchema, {
        method: 'POST',
        body: JSON.stringify({ definition: parsed }),
      });
      setMessage({
        kind: 'ok',
        text: res.unchanged
          ? `Already up to date (v${res.version}).`
          : `Published immutable version v${res.version}.`,
      });
      setRawJson('');
      router.refresh();
    } catch (err) {
      if (err instanceof ApiHttpError) {
        setMessage({ kind: 'err', text: `${err.code}: ${err.message}` });
      } else {
        setMessage({
          kind: 'err',
          text: err instanceof Error ? err.message : 'Invalid JSON.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Publish Interview JSON</CardTitle>
        <CardDescription>
          Validates IDL v1 schema + DAG rules and creates a new immutable version.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Field>
          <FieldLabel htmlFor="interview-json-input">Interview Definition JSON</FieldLabel>
          <textarea
            id="interview-json-input"
            rows={6}
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            placeholder='{"schemaVersion": 1, "slug": "..."}'
            className="w-full rounded-lg border border-input bg-background p-3 font-mono text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </Field>

        {message ? (
          <Alert variant={message.kind === 'err' ? 'destructive' : 'default'}>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        ) : null}

        <Button
          type="button"
          onClick={handlePublish}
          disabled={!rawJson.trim() || submitting}
          className="self-start"
        >
          {submitting ? <Spinner data-icon="inline-start" /> : null}
          Validate &amp; Publish
        </Button>
      </CardContent>
    </Card>
  );
}
