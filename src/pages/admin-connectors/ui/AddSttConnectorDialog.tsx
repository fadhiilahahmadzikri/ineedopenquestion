'use client';

import { useState, type FormEvent } from 'react';
import { EyeIcon, EyeOffIcon, KeyRoundIcon } from 'lucide-react';
import { ApiHttpError } from '@/shared/api';
import { GROQ_STT_CONNECTOR_CONFIG } from '@/shared/config';
import type { MaskedSttConnector } from '@/shared/lib/stt';
import { ArchivePlatformLogo } from '@/shared/ui/archive-platform-logo';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';
import { createSttConnectorClient, updateSttConnectorClient } from '../api/connectors.client';

interface AddSttConnectorDialogProps {
  open: boolean;
  tenantId?: string;
  editingConnector?: MaskedSttConnector | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (message: string) => Promise<void>;
}

function AddSttConnectorDialogBody({
  tenantId,
  editingConnector = null,
  onOpenChange,
  onSaved,
}: Omit<AddSttConnectorDialogProps, 'open'>) {
  const isEditMode = Boolean(editingConnector);
  const [name, setName] = useState(editingConnector?.name ?? '');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFieldError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFieldError('Nama koneksi wajib diisi.');
      return;
    }

    const trimmedKey = apiKey.trim();
    if (!isEditMode && trimmedKey.length < GROQ_STT_CONNECTOR_CONFIG.API_KEY_MIN) {
      setFieldError(
        `Masukkan API key Groq yang valid (minimal ${GROQ_STT_CONNECTOR_CONFIG.API_KEY_MIN} karakter).`,
      );
      return;
    }
    if (trimmedKey && /\s/.test(trimmedKey)) {
      setFieldError('API key Groq tidak boleh mengandung spasi.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEditMode && editingConnector) {
        await updateSttConnectorClient(
          editingConnector.id,
          {
            name: trimmedName,
            ...(trimmedKey ? { apiKey: trimmedKey } : {}),
          },
          tenantId,
        );
        await onSaved(`Koneksi Groq "${trimmedName}" diperbarui.`);
      } else {
        await createSttConnectorClient(
          {
            provider: GROQ_STT_CONNECTOR_CONFIG.PROVIDER_ID,
            name: trimmedName,
            apiKey: trimmedKey,
          },
          tenantId,
        );
        await onSaved(`Koneksi Groq "${trimmedName}" tersimpan dan terenkripsi.`);
      }
      onOpenChange(false);
    } catch (error) {
      setFieldError(
        error instanceof ApiHttpError
          ? error.message
          : 'Gagal menyimpan koneksi Groq. Coba lagi beberapa saat.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form noValidate onSubmit={(e) => void handleSubmit(e)}>
      <DialogHeader className="border-b border-border/60 bg-card px-4 py-3.5 pr-12 sm:px-5 sm:py-4">
        <div className="flex items-center gap-3.5">
          <SkeuomorphicShelter size="lg">
            <ArchivePlatformLogo
              platform="groq"
              className="size-full border-0 bg-transparent ring-0"
            />
          </SkeuomorphicShelter>
          <div className="min-w-0 flex-1 space-y-0.5">
            <DialogTitle className="text-base">
              {isEditMode ? 'Edit Koneksi Groq' : 'Tambah Koneksi Groq'}
            </DialogTitle>
            <DialogDescription>
              API key Groq disimpan terenkripsi AES-256-GCM per organisasi di database.
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <div className="space-y-4 p-4 sm:p-5">
        <Field data-invalid={Boolean(fieldError && !name.trim())}>
          <FieldLabel htmlFor="groq-connector-name">Nama Koneksi</FieldLabel>
          <Input
            id="groq-connector-name"
            type="text"
            autoFocus
            value={name}
            maxLength={GROQ_STT_CONNECTOR_CONFIG.NAME_MAX}
            disabled={submitting}
            placeholder="Contoh: Groq Utama atau Groq Cadangan #2"
            onChange={(e) => setName(e.target.value)}
          />
          <FieldDescription>
            Label ini memudahkan Anda memantau status kuota masing-masing key.
          </FieldDescription>
        </Field>

        <Field data-invalid={Boolean(fieldError && name.trim())}>
          <FieldLabel htmlFor="groq-connector-apikey">
            API Key Groq {isEditMode ? '(Opsional jika tidak mengganti)' : ''}
          </FieldLabel>
          <div className="relative flex items-center">
            <KeyRoundIcon
              className="pointer-events-none absolute left-3 size-3.5 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="groq-connector-apikey"
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              disabled={submitting}
              autoComplete="off"
              spellCheck={false}
              placeholder={
                isEditMode && editingConnector
                  ? `Saat ini ${editingConnector.maskedKey} · isi untuk mengganti`
                  : 'gsk_...'
              }
              className="pl-8 pr-11 font-mono text-xs"
              onChange={(e) => setApiKey(e.target.value)}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={showKey ? 'Sembunyikan API key' : 'Tampilkan API key'}
              onClick={() => setShowKey((prev) => !prev)}
              className="absolute right-1 size-8"
            >
              {showKey ? (
                <EyeOffIcon className="size-3.5" aria-hidden="true" />
              ) : (
                <EyeIcon className="size-3.5" aria-hidden="true" />
              )}
            </Button>
          </div>
          <FieldDescription>
            Setelah disimpan, API key tidak akan pernah ditampilkan ulang secara utuh.
          </FieldDescription>
        </Field>

        {fieldError ? <FieldError>{fieldError}</FieldError> : null}
      </div>

      <DialogFooter className="border-t border-border/60 bg-card px-4 py-3 sm:px-5">
        <Button
          type="button"
          variant="outline"
          disabled={submitting}
          onClick={() => onOpenChange(false)}
          className="h-10 max-md:h-11"
        >
          Batal
        </Button>
        <Button type="submit" disabled={submitting} className="h-10 max-md:h-11">
          {submitting ? (
            <>
              <Spinner className="size-4" />
              Menyimpan...
            </>
          ) : isEditMode ? (
            'Simpan Perubahan'
          ) : (
            'Simpan Koneksi Groq'
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function AddSttConnectorDialog({
  open,
  tenantId,
  editingConnector = null,
  onOpenChange,
  onSaved,
}: AddSttConnectorDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent flush className="sm:max-w-lg" cardClassName="bg-background/95">
        {open ? (
          <AddSttConnectorDialogBody
            key={editingConnector?.id ?? 'new-connector'}
            tenantId={tenantId}
            editingConnector={editingConnector}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
