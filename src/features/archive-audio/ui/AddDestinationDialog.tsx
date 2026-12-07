'use client';

import { useState, type FormEvent } from 'react';
import { ArrowLeftIcon, ChevronRightIcon, SearchIcon } from 'lucide-react';
import { ApiHttpError } from '@/shared/api';
import { API_ROUTES, ARCHIVE_LIMITS } from '@/shared/config';
import { formatArchivePlatformLabel, formatTelegramChatTypeLabel } from '@/shared/i18n';
import { formatBytes } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Field, FieldDescription, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Spinner } from '@/shared/ui/spinner';
import { createDestinationClient, discoverTelegramChatsClient } from '../api/archive.client';
import type { ArchivePlatform, DiscoveredTelegramChat } from '../model/types';
import { PlatformLogo } from './PlatformLogo';

interface AddDestinationDialogProps {
  open: boolean;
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

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
    setErrorMsg(null);
  }

  function handleCloseChange(nextOpen: boolean) {
    if (!nextOpen) {
      resetAll();
    }
    onOpenChange(nextOpen);
  }

  async function handleDiscoverTelegram() {
    setDiscovering(true);
    setErrorMsg(null);
    try {
      const chats = await discoverTelegramChatsClient(telegramToken.trim());
      setDiscoveredChats(chats);
      if (chats.length === 0) {
        setErrorMsg(
          'Belum ada pesan terdeteksi. Kirim /start atau pesan tes ke bot atau grup Telegram dulu, lalu coba lagi.',
        );
      } else if (chats.length === 1 && chats[0]) {
        setTelegramChatId(chats[0].chatId);
        setTelegramThreadId(chats[0].threadId ? String(chats[0].threadId) : '');
      }
    } catch (error) {
      setErrorMsg(
        error instanceof ApiHttpError
          ? error.message
          : 'Gagal mendeteksi chat Telegram. Periksa token bot Anda.',
      );
    } finally {
      setDiscovering(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedPlatform || selectedPlatform === 'google_drive') return;

    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (selectedPlatform === 'discord_webhook') {
        await createDestinationClient({
          platform: 'discord_webhook',
          name: name.trim(),
          webhookUrl: discordUrl.trim(),
          ...(discordUsername.trim() ? { username: discordUsername.trim() } : {}),
        });
      } else if (selectedPlatform === 'telegram_bot') {
        const parsedThread = telegramThreadId.trim()
          ? Number.parseInt(telegramThreadId.trim(), 10)
          : undefined;
        await createDestinationClient({
          platform: 'telegram_bot',
          name: name.trim(),
          botToken: telegramToken.trim(),
          chatId: telegramChatId.trim(),
          ...(parsedThread && Number.isFinite(parsedThread) ? { threadId: parsedThread } : {}),
        });
      } else {
        await createDestinationClient({
          platform: 'generic_webhook',
          name: name.trim(),
          url: genericUrl.trim(),
          ...(genericAuthHeader.trim() ? { authHeader: genericAuthHeader.trim() } : {}),
        });
      }

      const savedLabel = name.trim();
      resetAll();
      onOpenChange(false);
      await onCreated(`Saluran "${savedLabel}" tersimpan.`);
    } catch (error) {
      setErrorMsg(
        error instanceof ApiHttpError ? error.message : 'Gagal menyimpan saluran webhook.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const showTelegramTargetFields = discoveredChats.length > 0 || telegramManualMode;
  const telegramReady = selectedPlatform !== 'telegram_bot' || telegramChatId.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={handleCloseChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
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
                    setErrorMsg(null);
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
            action={
              selectedPlatform === 'google_drive'
                ? API_ROUTES.ADMIN_ARCHIVE_GDRIVE_AUTH
                : undefined
            }
            method={selectedPlatform === 'google_drive' ? 'get' : undefined}
            onSubmit={
              selectedPlatform === 'google_drive'
                ? () => setSubmitting(true)
                : handleSubmit
            }
            className="flex flex-col gap-4"
          >
            <DialogHeader>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="-ml-2 h-7 px-2"
                  onClick={() => {
                    setSelectedPlatform(null);
                    setErrorMsg(null);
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

            {errorMsg ? (
              <Alert variant="destructive">
                <AlertDescription>{errorMsg}</AlertDescription>
              </Alert>
            ) : null}

            <Field>
              <FieldLabel htmlFor="modal-dest-name">Label di Aplikasi</FieldLabel>
              <Input
                id="modal-dest-name"
                name="name"
                required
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
                onChange={(e) => setName(e.target.value)}
              />
              <FieldDescription>
                Bebas diisi. Ini hanya nama penanda di panel admin (bukan nama channel Discord atau
                grup Telegram).
              </FieldDescription>
            </Field>

            {selectedPlatform === 'discord_webhook' ? (
              <>
                <Field>
                  <FieldLabel htmlFor="modal-discord-url">Alamat Webhook Discord</FieldLabel>
                  <Input
                    id="modal-discord-url"
                    type="url"
                    required
                    placeholder="https://discord.com/api/webhooks/..."
                    value={discordUrl}
                    onChange={(e) => setDiscordUrl(e.target.value)}
                  />
                  <FieldDescription>
                    Cara ambil di Discord: klik ikon gerigi (Edit Channel) di channel tujuan -&gt;
                    Integrations -&gt; Webhooks -&gt; New Webhook -&gt; Copy Webhook URL.
                  </FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="modal-discord-user">Nama Pengirim di Chat (Opsional)</FieldLabel>
                  <Input
                    id="modal-discord-user"
                    placeholder="Bot Arsip Wawancara"
                    value={discordUsername}
                    onChange={(e) => setDiscordUsername(e.target.value)}
                  />
                  <FieldDescription>
                    Nama bot yang muncul di chat Discord saat mengirim file. Boleh dikosongkan
                    untuk memakai nama bawaan webhook.
                  </FieldDescription>
                </Field>
              </>
            ) : null}

            {selectedPlatform === 'telegram_bot' ? (
              <>
                <Field>
                  <FieldLabel htmlFor="modal-tg-token">Token Bot (dari @BotFather)</FieldLabel>
                  <Input
                    id="modal-tg-token"
                    type="password"
                    required
                    placeholder="123456789:AAH..."
                    value={telegramToken}
                    onChange={(e) => setTelegramToken(e.target.value)}
                  />
                  <FieldDescription>
                    1. Buat bot di @BotFather lalu tempel token di sini. 2. Kirim /start ke bot
                    (atau undang bot ke grup lalu kirim 1 pesan), lalu klik Deteksi Otomatis.
                  </FieldDescription>
                </Field>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={discovering || !telegramToken.trim()}
                    onClick={() => void handleDiscoverTelegram()}
                  >
                    {discovering ? (
                      <Spinner className="size-3.5" />
                    ) : (
                      <SearchIcon data-icon="inline-start" aria-hidden="true" />
                    )}
                    Deteksi Tujuan Otomatis
                  </Button>
                  {!showTelegramTargetFields ? (
                    <button
                      type="button"
                      onClick={() => setTelegramManualMode(true)}
                      className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                    >
                      Isi ID secara manual
                    </button>
                  ) : null}
                </div>

                {!telegramReady && !showTelegramTargetFields ? (
                  <p className="text-xs text-muted-foreground">
                    Tombol Simpan aktif setelah ID Chat / Grup terisi lewat Deteksi Otomatis atau
                    pengisian manual.
                  </p>
                ) : null}

                {discoveredChats.length > 0 ? (
                  <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-3">
                    <p className="text-xs font-medium">Pilih chat atau grup yang terdeteksi:</p>
                    <div className="flex flex-wrap gap-2">
                      {discoveredChats.map((chat) => {
                        const selected =
                          telegramChatId === chat.chatId &&
                          (chat.threadId ? telegramThreadId === String(chat.threadId) : !telegramThreadId);
                        return (
                          <Button
                            key={`${chat.chatId}:${chat.threadId ?? 'root'}`}
                            type="button"
                            variant={selected ? 'default' : 'secondary'}
                            size="sm"
                            onClick={() => {
                              setTelegramChatId(chat.chatId);
                              setTelegramThreadId(chat.threadId ? String(chat.threadId) : '');
                            }}
                          >
                            {chat.title} ({formatTelegramChatTypeLabel(chat.chatType)})
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {showTelegramTargetFields ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="modal-tg-chat-id">ID Chat / Grup Tujuan</FieldLabel>
                      <Input
                        id="modal-tg-chat-id"
                        required
                        placeholder="-1001234567890"
                        value={telegramChatId}
                        onChange={(e) => setTelegramChatId(e.target.value)}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="modal-tg-thread">ID Topik Forum (Opsional)</FieldLabel>
                      <Input
                        id="modal-tg-thread"
                        inputMode="numeric"
                        placeholder="Kosongkan jika bukan topik"
                        value={telegramThreadId}
                        onChange={(e) => setTelegramThreadId(e.target.value)}
                      />
                    </Field>
                  </div>
                ) : null}
              </>
            ) : null}

            {selectedPlatform === 'generic_webhook' ? (
              <>
                <Field>
                  <FieldLabel htmlFor="modal-generic-url">Alamat Webhook HTTPS</FieldLabel>
                  <Input
                    id="modal-generic-url"
                    type="url"
                    required
                    placeholder="https://example.com/hooks/archive"
                    value={genericUrl}
                    onChange={(e) => setGenericUrl(e.target.value)}
                  />
                  <FieldDescription>
                    File ZIP dan ringkasan jawaban akan dikirim ke alamat ini lewat HTTP POST.
                  </FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="modal-generic-auth">Kunci Otorisasi (Opsional)</FieldLabel>
                  <Input
                    id="modal-generic-auth"
                    type="password"
                    placeholder="Bearer token-rahasia"
                    value={genericAuthHeader}
                    onChange={(e) => setGenericAuthHeader(e.target.value)}
                  />
                </Field>
              </>
            ) : null}

            {selectedPlatform === 'google_drive' ? (
              <Field>
                <FieldLabel htmlFor="modal-gdrive-folder">Nama Folder di Google Drive</FieldLabel>
                <Input
                  id="modal-gdrive-folder"
                  name="folderName"
                  required
                  placeholder="open-question-backup"
                  value={driveFolderName}
                  onChange={(e) => setDriveFolderName(e.target.value)}
                />
                <FieldDescription>
                  Folder dibuat otomatis di Google Drive Anda. Izin hanya sebatas file yang dibuat
                  oleh aplikasi ini (<code>drive.file</code>), sehingga file Drive lain tetap aman.
                </FieldDescription>
              </Field>
            ) : null}

            <DialogFooter>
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
    </Dialog>
  );
}
