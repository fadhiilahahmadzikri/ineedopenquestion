'use client';

import { SearchIcon } from 'lucide-react';
import { formatTelegramChatTypeLabel } from '@/shared/i18n';
import { Button } from '@/shared/ui/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Spinner } from '@/shared/ui/spinner';
import type { ArchivePlatform, DiscoveredTelegramChat } from '../model/types';

interface DestinationPlatformFieldsProps {
  selectedPlatform: ArchivePlatform;
  discordUrl: string;
  discordUsername: string;
  telegramToken: string;
  telegramChatId: string;
  telegramThreadId: string;
  discoveredChats: DiscoveredTelegramChat[];
  discovering: boolean;
  showTelegramTargetFields: boolean;
  telegramReady: boolean;
  genericUrl: string;
  genericAuthHeader: string;
  driveFolderName: string;
  getError: (path: string) => string | undefined;
  tgTokenError?: string;
  onTouch: (path: string) => void;
  onDiscordUrlChange: (v: string) => void;
  onDiscordUsernameChange: (v: string) => void;
  onTelegramTokenChange: (v: string) => void;
  onTelegramChatIdChange: (v: string) => void;
  onTelegramThreadIdChange: (v: string) => void;
  onDiscoverTelegram: () => void;
  onEnableTelegramManualMode: () => void;
  onSelectDiscoveredChat: (chat: DiscoveredTelegramChat) => void;
  onGenericUrlChange: (v: string) => void;
  onGenericAuthHeaderChange: (v: string) => void;
  onDriveFolderNameChange: (v: string) => void;
}

/** Platform-specific destination inputs with field-level Zod validation errors. */
export function DestinationPlatformFields({
  selectedPlatform,
  discordUrl,
  discordUsername,
  telegramToken,
  telegramChatId,
  telegramThreadId,
  discoveredChats,
  discovering,
  showTelegramTargetFields,
  telegramReady,
  genericUrl,
  genericAuthHeader,
  driveFolderName,
  getError,
  tgTokenError,
  onTouch,
  onDiscordUrlChange,
  onDiscordUsernameChange,
  onTelegramTokenChange,
  onTelegramChatIdChange,
  onTelegramThreadIdChange,
  onDiscoverTelegram,
  onEnableTelegramManualMode,
  onSelectDiscoveredChat,
  onGenericUrlChange,
  onGenericAuthHeaderChange,
  onDriveFolderNameChange,
}: DestinationPlatformFieldsProps) {
  const discordUrlError = getError('webhookUrl');
  const discordUserError = getError('username');
  const tgChatIdError = getError('chatId');
  const tgThreadError = getError('threadId');
  const genericUrlError = getError('url');
  const genericAuthError = getError('authHeader');
  const driveFolderError = getError('folderName');

  if (selectedPlatform === 'discord_webhook') {
    return (
      <>
        <Field data-invalid={Boolean(discordUrlError)}>
          <FieldLabel htmlFor="modal-discord-url">Alamat Webhook Discord</FieldLabel>
          <Input
            id="modal-discord-url"
            type="url"
            placeholder="https://discord.com/api/webhooks/..."
            value={discordUrl}
            aria-invalid={Boolean(discordUrlError) || undefined}
            onChange={(e) => onDiscordUrlChange(e.target.value)}
            onBlur={() => onTouch('webhookUrl')}
          />
          <FieldDescription>
            Cara ambil di Discord: klik ikon gerigi (Edit Channel) di channel tujuan -&gt;
            Integrations -&gt; Webhooks -&gt; New Webhook -&gt; Copy Webhook URL.
          </FieldDescription>
          <FieldError errors={discordUrlError ? [{ message: discordUrlError }] : undefined} />
        </Field>
        <Field data-invalid={Boolean(discordUserError)}>
          <FieldLabel htmlFor="modal-discord-user">Nama Pengirim di Chat (Opsional)</FieldLabel>
          <Input
            id="modal-discord-user"
            placeholder="Bot Arsip Wawancara"
            value={discordUsername}
            aria-invalid={Boolean(discordUserError) || undefined}
            onChange={(e) => onDiscordUsernameChange(e.target.value)}
            onBlur={() => onTouch('username')}
          />
          <FieldDescription>
            Nama bot yang muncul di chat Discord saat mengirim file. Boleh dikosongkan untuk
            memakai nama bawaan webhook.
          </FieldDescription>
          <FieldError errors={discordUserError ? [{ message: discordUserError }] : undefined} />
        </Field>
      </>
    );
  }

  if (selectedPlatform === 'telegram_bot') {
    return (
      <>
        <Field data-invalid={Boolean(tgTokenError)}>
          <FieldLabel htmlFor="modal-tg-token">Token Bot (dari @BotFather)</FieldLabel>
          <Input
            id="modal-tg-token"
            type="password"
            placeholder="123456789:AAH..."
            value={telegramToken}
            aria-invalid={Boolean(tgTokenError) || undefined}
            onChange={(e) => onTelegramTokenChange(e.target.value)}
            onBlur={() => onTouch('botToken')}
          />
          <FieldDescription>
            1. Buat bot di @BotFather lalu tempel token di sini. 2. Kirim /start ke bot (atau
            undang bot ke grup lalu kirim 1 pesan), lalu klik Deteksi Otomatis.
          </FieldDescription>
          <FieldError errors={tgTokenError ? [{ message: tgTokenError }] : undefined} />
        </Field>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={discovering || !telegramToken.trim()}
            onClick={onDiscoverTelegram}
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
              onClick={onEnableTelegramManualMode}
              className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Isi ID secara manual
            </button>
          ) : null}
        </div>

        {!telegramReady && !showTelegramTargetFields ? (
          <p className="text-xs text-muted-foreground">
            Tombol Simpan aktif setelah ID Chat / Grup terisi lewat Deteksi Otomatis atau pengisian
            manual.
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
                    onClick={() => onSelectDiscoveredChat(chat)}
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
            <Field data-invalid={Boolean(tgChatIdError)}>
              <FieldLabel htmlFor="modal-tg-chat-id">ID Chat / Grup Tujuan</FieldLabel>
              <Input
                id="modal-tg-chat-id"
                placeholder="-1001234567890"
                value={telegramChatId}
                aria-invalid={Boolean(tgChatIdError) || undefined}
                onChange={(e) => onTelegramChatIdChange(e.target.value)}
                onBlur={() => onTouch('chatId')}
              />
              <FieldError errors={tgChatIdError ? [{ message: tgChatIdError }] : undefined} />
            </Field>
            <Field data-invalid={Boolean(tgThreadError)}>
              <FieldLabel htmlFor="modal-tg-thread">ID Topik Forum (Opsional)</FieldLabel>
              <Input
                id="modal-tg-thread"
                inputMode="numeric"
                placeholder="Kosongkan jika bukan topik"
                value={telegramThreadId}
                aria-invalid={Boolean(tgThreadError) || undefined}
                onChange={(e) => onTelegramThreadIdChange(e.target.value)}
                onBlur={() => onTouch('threadId')}
              />
              <FieldError errors={tgThreadError ? [{ message: tgThreadError }] : undefined} />
            </Field>
          </div>
        ) : null}
      </>
    );
  }

  if (selectedPlatform === 'generic_webhook') {
    return (
      <>
        <Field data-invalid={Boolean(genericUrlError)}>
          <FieldLabel htmlFor="modal-generic-url">Alamat Webhook HTTPS</FieldLabel>
          <Input
            id="modal-generic-url"
            type="url"
            placeholder="https://example.com/hooks/archive"
            value={genericUrl}
            aria-invalid={Boolean(genericUrlError) || undefined}
            onChange={(e) => onGenericUrlChange(e.target.value)}
            onBlur={() => onTouch('url')}
          />
          <FieldDescription>
            File ZIP dan ringkasan jawaban akan dikirim ke alamat ini lewat HTTP POST.
          </FieldDescription>
          <FieldError errors={genericUrlError ? [{ message: genericUrlError }] : undefined} />
        </Field>
        <Field data-invalid={Boolean(genericAuthError)}>
          <FieldLabel htmlFor="modal-generic-auth">Kunci Otorisasi (Opsional)</FieldLabel>
          <Input
            id="modal-generic-auth"
            type="password"
            placeholder="Bearer token-rahasia"
            value={genericAuthHeader}
            aria-invalid={Boolean(genericAuthError) || undefined}
            onChange={(e) => onGenericAuthHeaderChange(e.target.value)}
            onBlur={() => onTouch('authHeader')}
          />
          <FieldError errors={genericAuthError ? [{ message: genericAuthError }] : undefined} />
        </Field>
      </>
    );
  }

  return (
    <Field data-invalid={Boolean(driveFolderError)}>
      <FieldLabel htmlFor="modal-gdrive-folder">Nama Folder di Google Drive</FieldLabel>
      <Input
        id="modal-gdrive-folder"
        name="folderName"
        placeholder="open-question-backup"
        value={driveFolderName}
        aria-invalid={Boolean(driveFolderError) || undefined}
        onChange={(e) => onDriveFolderNameChange(e.target.value)}
        onBlur={() => onTouch('folderName')}
      />
      <FieldDescription>
        Folder dibuat otomatis di Google Drive Anda. Izin hanya sebatas file yang dibuat oleh
        aplikasi ini (<code>drive.file</code>), sehingga file Drive lain tetap aman.
      </FieldDescription>
      <FieldError errors={driveFolderError ? [{ message: driveFolderError }] : undefined} />
    </Field>
  );
}
