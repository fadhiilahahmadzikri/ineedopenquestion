'use client';

import { useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { ApiHttpError } from '@/shared/api';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import {
  deleteDestinationClient,
  testDestinationClient,
  toggleDestinationClient,
  toggleInterviewDestinationClient,
  type ArchiveOverviewData,
} from '../api/archive.client';
import type { MaskedDestination } from '../model/types';
import { DestinationRow } from './DestinationRow';

interface DestinationManagerProps {
  destinations: MaskedDestination[];
  interviews?: ArchiveOverviewData['interviews'];
  interviewLinks?: ArchiveOverviewData['interviewLinks'];
  feedback: { kind: 'ok' | 'err'; text: string } | null;
  onFeedback: (feedback: { kind: 'ok' | 'err'; text: string } | null) => void;
  onOpenAddModal: () => void;
  onRefresh: () => Promise<void>;
}

export function DestinationManager({
  destinations,
  interviews = [],
  interviewLinks = [],
  feedback,
  onFeedback,
  onOpenAddModal,
  onRefresh,
}: DestinationManagerProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleToggle(dest: MaskedDestination, nextEnabled: boolean) {
    setBusyId(dest.id);
    onFeedback(null);
    try {
      await toggleDestinationClient(dest.id, nextEnabled);
      await onRefresh();
    } catch (error) {
      onFeedback({
        kind: 'err',
        text: error instanceof ApiHttpError ? error.message : 'Gagal memperbarui status.',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleInterviewLink(
    destId: string,
    interviewId: string,
    isActive: boolean,
  ) {
    setBusyId(destId);
    onFeedback(null);
    try {
      await toggleInterviewDestinationClient(interviewId, destId, isActive);
      await onRefresh();
    } catch (error) {
      onFeedback({
        kind: 'err',
        text:
          error instanceof ApiHttpError
            ? error.message
            : 'Gagal mengubah hubungan webhook dengan wawancara.',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleTest(dest: MaskedDestination) {
    setBusyId(dest.id);
    onFeedback(null);
    try {
      await testDestinationClient(dest.id);
      onFeedback({ kind: 'ok', text: `Pesan uji berhasil dikirim ke "${dest.name}".` });
    } catch (error) {
      onFeedback({
        kind: 'err',
        text: error instanceof ApiHttpError ? error.message : `Coba kirim ke "${dest.name}" gagal.`,
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(dest: MaskedDestination) {
    setBusyId(dest.id);
    onFeedback(null);
    try {
      await deleteDestinationClient(dest.id);
      onFeedback({ kind: 'ok', text: `Saluran "${dest.name}" dihapus.` });
      await onRefresh();
    } catch (error) {
      onFeedback({
        kind: 'err',
        text: error instanceof ApiHttpError ? error.message : 'Gagal menghapus saluran.',
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {feedback ? (
        <Alert variant={feedback.kind === 'err' ? 'destructive' : 'default'}>
          <AlertDescription>{feedback.text}</AlertDescription>
        </Alert>
      ) : null}

      {destinations.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-sm text-muted-foreground">
              Belum ada saluran webhook terhubung. Sambungkan Discord, Bot Telegram, atau Webhook
              Custom agar arsip audio terkirim otomatis.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={onOpenAddModal}>
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              Tambah Saluran Pertama
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {destinations.map((dest) => (
            <DestinationRow
              key={dest.id}
              destination={dest}
              interviews={interviews}
              interviewLinks={interviewLinks}
              busy={busyId === dest.id}
              onToggleEnabled={(enabled) => void handleToggle(dest, enabled)}
              onToggleInterviewLink={(interviewId, isActive) =>
                void handleToggleInterviewLink(dest.id, interviewId, isActive)
              }
              onTest={() => void handleTest(dest)}
              onDelete={() => void handleDelete(dest)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
