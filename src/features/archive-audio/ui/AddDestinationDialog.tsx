'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowLeftIcon, ChevronRightIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ApiHttpError } from '@/shared/api';
import { API_ROUTES, ARCHIVE_LIMITS } from '@/shared/config';
import { formatArchivePlatformLabel } from '@/shared/i18n';
import { formatBytes } from '@/shared/lib/utils';
import { useZodValidationPipeline } from '@/shared/model';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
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
import { Spinner } from '@/shared/ui/spinner';
import { UnsavedChangesIndicator } from '@/shared/ui/unsaved-changes-indicator';
import { createDestinationClient, discoverTelegramChatsClient } from '../api/archive.client';
import {
  destinationFormPipeline,
  telegramDiscoverPipeline,
  type DestinationFormInput,
} from '../model/destination-schemas';
import type { ArchivePlatform, DiscoveredTelegramChat } from '../model/types';
import { DestinationPlatformFields } from './DestinationPlatformFields';
import { PlatformLogo } from './PlatformLogo';

interface AddDestinationDialogProps {
  open: boolean;
  tenantId?: string;
  onOpenChange: (open: boolean) => void;
  onCreated: (message: string) => Promise<void>;
}

const PLATFORM_OPTIONS: Array<{
  id: ArchivePlatform;
  title: string;
  description: string;
}> = [
  {
    id: 'discord_webhook',
    title: 'Discord Webhook',
    description: 'Kirim paket ZIP rekaman & ringkasan jawaban ke channel Discord.',
  },
  {
    id: 'telegram_bot',
    title: 'Bot Telegram',
    description: 'Kirim dokumen arsip via bot ke grup, topik forum, atau chat pribadi.',
  },
  {
    id: 'generic_webhook',
    title: 'Webhook Custom',
    description: 'Kirim request HTTP multipart ke server atau aplikasi Anda sendiri.',
  },
  {
    id: 'google_drive',
    title: 'Google Drive',
    description: 'Simpan arsip ZIP & audio ke folder Google Drive Anda via Google OAuth.',
  },
];

export function AddDestinationDialog({
  open,
  tenantId,
  onOpenChange,
  onCreated,
}: AddDestinationDialogProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<ArchivePlatform | null>(null);
  const [name, setName] = useState('');
  const [discordUrl, setDiscordUrl] = useState('');
  const [discordUsername, setDiscordUsername] = useState('');

  const [telegramToken, setTelegramToken] = useState('');
  const [telegramChatId, setTelegramChatId] = useState('');
  const [telegramThreadId, setTelegramThreadId] = useState('');
  const [discoveredChats, setDiscoveredChats] = useState<DiscoveredTelegramChat[]>([]);
  const [discovering, setDiscovering] = useState(false);
  const [telegramManualMode, setTelegramManualMode] = useState(false);

  const [genericUrl, setGenericUrl] = useState('');
  const [genericAuthHeader, setGenericAuthHeader] = useState('');
  const [driveFolderName, setDriveFolderName] = useState('open-question-backup');

  const formRef = useRef<HTMLFormElement | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);

  const formSnapshot = useMemo<DestinationFormInput>(() => {
    if (selectedPlatform === 'telegram_bot') {
      return {
        platform: 'telegram_bot',
        name,
        botToken: telegramToken,
        chatId: telegramChatId,
        threadId: telegramThreadId,
      };
    }
    if (selectedPlatform === 'generic_webhook') {
      return {
        platform: 'generic_webhook',
        name,
        url: genericUrl,
        authHeader: genericAuthHeader,
      };
    }
    if (selectedPlatform === 'google_drive') {
      return {
        platform: 'google_drive',
        name,
        folderName: driveFolderName,
      };
    }
    return {
      platform: 'discord_webhook',
      name,
      webhookUrl: discordUrl,
      username: discordUsername,
    };
  }, [
    discordUrl,
    discordUsername,
    driveFolderName,
    genericAuthHeader,
    genericUrl,
    name,
    selectedPlatform,
    telegramChatId,
    telegramThreadId,
    telegramToken,
  ]);

  const validation = useZodValidationPipeline(destinationFormPipeline, formSnapshot);
  const discoverValidation = useZodValidationPipeline(telegramDiscoverPipeline, {
    botToken: telegramToken,
  });

  function resetAll() {
    setSelectedPlatform(null);
    setName('');
    setDiscordUrl('');
    setDiscordUsername('');
    setTelegramToken('');
    setTelegramChatId('');
    setTelegramThreadId('');
    setDiscoveredChats([]);
    setTelegramManualMode(false);
    setGenericUrl('');
    setGenericAuthHeader('');
    setDriveFolderName('open-question-backup');
    setConfirmSaveOpen(false);
    validation.reset();
    discoverValidation.reset();
  }

  function handleCloseChange(nextOpen: boolean) {
    if (!nextOpen) {
      resetAll();
    }
    onOpenChange(nextOpen);
  }

  async function handleDiscoverTelegram() {
    const tokenRes = discoverValidation.submit({ botToken: telegramToken });
    if (!tokenRes.ok) {
      validation.touch('botToken');
      toast.error(tokenRes.firstError ?? 'Token Bot Telegram tidak valid.');
      return;
    }

    setDiscovering(true);
    try {
      const chats = await discoverTelegramChatsClient(telegramToken.trim());
      setDiscoveredChats(chats);
      if (chats.length === 0) {
        toast.info(
          'Belum ada pesan terdeteksi. Kirim /start atau pesan tes ke bot atau grup Telegram dulu, lalu coba lagi.',
        );
      } else if (chats.length === 1 && chats[0]) {
        setTelegramChatId(chats[0].chatId);
        setTelegramThreadId(chats[0].threadId ? String(chats[0].threadId) : '');
        validation.touch('chatId');
      }
    } catch (error) {
      toast.error(
        error instanceof ApiHttpError
          ? error.message
          : 'Gagal mendeteksi chat Telegram. Periksa token bot Anda.',
      );
    } finally {
      setDiscovering(false);
    }
  }

  function handleFormSubmitRequest(e: FormEvent) {
    e.preventDefault();
    if (!selectedPlatform) return;

    const res = validation.submit(formSnapshot);
    if (!res.ok) {
      toast.error(res.firstError ?? 'Periksa kembali isian formulir saluran.');
      return;
    }

    setConfirmSaveOpen(true);
  }

  async function executeSaveDestination() {
    if (!selectedPlatform) return;

    if (selectedPlatform === 'google_drive') {
      setSubmitting(true);
      setConfirmSaveOpen(false);
      formRef.current?.submit();
      return;
    }

    setSubmitting(true);
    try {
      if (selectedPlatform === 'discord_webhook') {
        await createDestinationClient(
          {
            platform: 'discord_webhook',
            name: name.trim(),
            webhookUrl: discordUrl.trim(),
            ...(discordUsername.trim() ? { username: discordUsername.trim() } : {}),
          },
          tenantId,
        );
      } else if (selectedPlatform === 'telegram_bot') {
        const parsedThread = telegramThreadId.trim()
          ? Number.parseInt(telegramThreadId.trim(), 10)
          : undefined;
        await createDestinationClient(
          {
            platform: 'telegram_bot',
            name: name.trim(),
            botToken: telegramToken.trim(),
            chatId: telegramChatId.trim(),
            ...(parsedThread && Number.isFinite(parsedThread) ? { threadId: parsedThread } : {}),
          },
          tenantId,
        );
      } else {
        await createDestinationClient(
          {
            platform: 'generic_webhook',
            name: name.trim(),
            url: genericUrl.trim(),
            ...(genericAuthHeader.trim() ? { authHeader: genericAuthHeader.trim() } : {}),
          },
          tenantId,
        );
      }

      const savedLabel = name.trim();
      resetAll();
      onOpenChange(false);
      await onCreated(`Saluran "${savedLabel}" tersimpan.`);
    } catch (error) {
      setConfirmSaveOpen(false);
      toast.error(
        error instanceof ApiHttpError ? error.message : 'Gagal menyimpan saluran webhook.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const showTelegramTargetFields = discoveredChats.length > 0 || telegramManualMode;
  const telegramReady = selectedPlatform !== 'telegram_bot' || telegramChatId.trim().length > 0;
  const dirtyCount =
    selectedPlatform === null
      ? 0
      : Object.entries(formSnapshot).reduce((acc, [key, val]) => {
          if (key === 'platform') return acc;
          if (selectedPlatform === 'google_drive' && key === 'folderName') {
            return val !== 'open-question-backup' ? acc + 1 : acc;
          }
          return typeof val === 'string' && val.trim().length > 0 ? acc + 1 : acc;
        }, 0);
  const nameError = validation.getError('name');
  const tgTokenError = validation.getError('botToken') ?? discoverValidation.getError('botToken');

  return (
    <Dialog open={open} onOpenChange={handleCloseChange}>
      <DialogContent className="sm:max-w-lg">
        {selectedPlatform === null ? (
          <>
            <DialogHeader>
              <DialogTitle>Pilih Saluran Webhook</DialogTitle>
              <DialogDescription>
                Tentukan layanan tujuan tempat paket ZIP arsip rekaman akan dikirimkan.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2.5">
              {PLATFORM_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    setSelectedPlatform(option.id);
                    validation.reset();
                    discoverValidation.reset();
                  }}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 text-left transition-colors hover:border-foreground/30 hover:bg-accent/50"
                >
                  <div className="flex items-start gap-3">
                    <PlatformLogo platform={option.id} className="mt-0.5 size-9 rounded-lg" />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm font-medium">{option.title}</span>
                      <span className="text-xs text-muted-foreground">{option.description}</span>
                    </div>
                  </div>
                  <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              ))}
            </div>
          </>
        ) : (
          <form
            ref={formRef}
            action={
              selectedPlatform === 'google_drive'
                ? API_ROUTES.ADMIN_ARCHIVE_GDRIVE_AUTH
                : undefined
            }
            method={selectedPlatform === 'google_drive' ? 'get' : undefined}
            noValidate
            onSubmit={handleFormSubmitRequest}
            className="flex flex-col gap-4"
          >
            {selectedPlatform === 'google_drive' && tenantId ? (
              <input type="hidden" name="tenantId" value={tenantId} />
            ) : null}
            <DialogHeader>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="-ml-2 px-2"
                  onClick={() => {
                    setSelectedPlatform(null);
                    validation.reset();
                    discoverValidation.reset();
                  }}
                >
                  <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
                  Ganti Platform
                </Button>
                <Badge variant="secondary">{formatArchivePlatformLabel(selectedPlatform)}</Badge>
              </div>
              <DialogTitle className="pt-1">
                Hubungkan {formatArchivePlatformLabel(selectedPlatform)}
              </DialogTitle>
              <DialogDescription>
                Batas ukuran tiap bagian ZIP untuk platform ini adalah{' '}
                {formatBytes(ARCHIVE_LIMITS.PLATFORMS[selectedPlatform].maxPartBytes)}.
              </DialogDescription>
            </DialogHeader>

            <Field data-invalid={Boolean(nameError)}>
              <FieldLabel htmlFor="modal-dest-name">Label di Aplikasi</FieldLabel>
              <Input
                id="modal-dest-name"
                name="name"
                placeholder={
                  selectedPlatform === 'discord_webhook'
                    ? 'Contoh: Backup Discord Tim Riset'
                    : selectedPlatform === 'telegram_bot'
                      ? 'Contoh: Telegram Arsip Klinik'
                      : selectedPlatform === 'google_drive'
                        ? 'Contoh: Google Drive Arsip'
                        : 'Contoh: Server Backup Internal'
                }
                value={name}
                aria-invalid={Boolean(nameError) || undefined}
                onChange={(e) => setName(e.target.value)}
                onBlur={() => validation.touch('name')}
              />
              <FieldDescription>
                Bebas diisi. Ini hanya nama penanda di panel admin (bukan nama channel Discord atau
                grup Telegram).
              </FieldDescription>
              <FieldError errors={nameError ? [{ message: nameError }] : undefined} />
            </Field>

            <DestinationPlatformFields
              selectedPlatform={selectedPlatform}
              discordUrl={discordUrl}
              discordUsername={discordUsername}
              telegramToken={telegramToken}
              telegramChatId={telegramChatId}
              telegramThreadId={telegramThreadId}
              discoveredChats={discoveredChats}
              discovering={discovering}
              showTelegramTargetFields={showTelegramTargetFields}
              telegramReady={telegramReady}
              genericUrl={genericUrl}
              genericAuthHeader={genericAuthHeader}
              driveFolderName={driveFolderName}
              getError={validation.getError}
              tgTokenError={tgTokenError}
              onTouch={validation.touch}
              onDiscordUrlChange={setDiscordUrl}
              onDiscordUsernameChange={setDiscordUsername}
              onTelegramTokenChange={setTelegramToken}
              onTelegramChatIdChange={setTelegramChatId}
              onTelegramThreadIdChange={setTelegramThreadId}
              onDiscoverTelegram={() => void handleDiscoverTelegram()}
              onEnableTelegramManualMode={() => setTelegramManualMode(true)}
              onSelectDiscoveredChat={(chat) => {
                setTelegramChatId(chat.chatId);
                setTelegramThreadId(chat.threadId ? String(chat.threadId) : '');
                validation.touch('chatId');
              }}
              onGenericUrlChange={setGenericUrl}
              onGenericAuthHeaderChange={setGenericAuthHeader}
              onDriveFolderNameChange={setDriveFolderName}
            />

            <DialogFooter className="items-center">
              <UnsavedChangesIndicator count={dirtyCount} className="sm:mr-auto" />
              <Button type="button" variant="outline" onClick={() => handleCloseChange(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={submitting || !telegramReady}>
                {submitting ? <Spinner data-icon="inline-start" /> : null}
                {selectedPlatform === 'google_drive'
                  ? 'Hubungkan dengan Google'
                  : 'Simpan Saluran'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>

      <ConfirmActionDialog
        open={confirmSaveOpen}
        onOpenChange={setConfirmSaveOpen}
        title={
          selectedPlatform === 'google_drive'
            ? 'Hubungkan akun Google Drive?'
            : 'Simpan saluran baru?'
        }
        description={
          selectedPlatform === 'google_drive'
            ? `Anda akan diarahkan ke halaman izin Google untuk folder "${driveFolderName.trim()}".`
            : `Saluran "${name.trim()}" akan disimpan dan langsung aktif untuk menerima arsip.`
        }
        confirmLabel={selectedPlatform === 'google_drive' ? 'Lanjutkan' : 'Simpan'}
        pendingLabel="Menyimpan..."
        pending={submitting}
        onConfirm={() => void executeSaveDestination()}
      />
    </Dialog>
  );
}
