'use client';

import { useState, type FormEvent } from 'react';
import { PlusIcon, SearchIcon } from 'lucide-react';
import { ApiHttpError } from '@/shared/api';
import { ARCHIVE_LIMITS } from '@/shared/config';
import { formatTelegramChatTypeLabel } from '@/shared/i18n';
import { formatBytes } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Field, FieldDescription, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Spinner } from '@/shared/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import {
  createDestinationClient,
  deleteDestinationClient,
  discoverTelegramChatsClient,
  testDestinationClient,
  toggleDestinationClient,
  toggleInterviewDestinationClient,
  type ArchiveOverviewData,
} from '../api/archive.client';
import type {
  ArchivePlatform,
  DiscoveredTelegramChat,
  MaskedDestination,
} from '../model/types';
import { DestinationRow } from './DestinationRow';

interface DestinationManagerProps {
  destinations: MaskedDestination[];
  interviews?: ArchiveOverviewData['interviews'];
  interviewLinks?: ArchiveOverviewData['interviewLinks'];
  onRefresh: () => Promise<void>;
}

export function DestinationManager({
  destinations,
  interviews = [],
  interviewLinks = [],
  onRefresh,
}: DestinationManagerProps) {
  const [platform, setPlatform] = useState<ArchivePlatform>('discord_webhook');
  const [name, setName] = useState('');
  const [discordUrl, setDiscordUrl] = useState('');
  const [discordUsername, setDiscordUsername] = useState('');
  const [telegramToken, setTelegramToken] = useState('');
  const [telegramChatId, setTelegramChatId] = useState('');
  const [telegramThreadId, setTelegramThreadId] = useState('');
  const [discoveredChats, setDiscoveredChats] = useState<DiscoveredTelegramChat[]>([]);
  const [discovering, setDiscovering] = useState(false);
  const [genericUrl, setGenericUrl] = useState('');
  const [genericAuthHeader, setGenericAuthHeader] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  async function handleDiscoverTelegram() {
    setDiscovering(true);
    setFeedback(null);
    try {
      const chats = await discoverTelegramChatsClient(telegramToken.trim());
      setDiscoveredChats(chats);
      if (chats.length === 0) {
        setFeedback({
          kind: 'err',
          text: 'Belum ada pesan terdeteksi. Kirim /start atau pesan tes ke bot atau grup Telegram dulu, lalu coba lagi.',
        });
      }
    } catch (error) {
      setFeedback({
        kind: 'err',
        text: error instanceof ApiHttpError ? error.message : 'Gagal mendeteksi grup atau chat Telegram.',
      });
    } finally {
      setDiscovering(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      if (platform === 'discord_webhook') {
        await createDestinationClient({
          platform: 'discord_webhook',
          name: name.trim(),
          webhookUrl: discordUrl.trim(),
          ...(discordUsername.trim() ? { username: discordUsername.trim() } : {}),
        });
        setDiscordUrl('');
        setDiscordUsername('');
      } else if (platform === 'telegram_bot') {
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
        setTelegramToken('');
        setTelegramChatId('');
        setTelegramThreadId('');
        setDiscoveredChats([]);
      } else {
        await createDestinationClient({
          platform: 'generic_webhook',
          name: name.trim(),
          url: genericUrl.trim(),
          ...(genericAuthHeader.trim() ? { authHeader: genericAuthHeader.trim() } : {}),
        });
        setGenericUrl('');
        setGenericAuthHeader('');
      }
      setName('');
      setFeedback({ kind: 'ok', text: 'Destinasi webhook tersimpan dengan aman.' });
      await onRefresh();
    } catch (error) {
      setFeedback({
        kind: 'err',
        text: error instanceof ApiHttpError ? error.message : 'Gagal menambahkan destinasi.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(dest: MaskedDestination, nextEnabled: boolean) {
    setBusyId(dest.id);
    setFeedback(null);
    try {
      await toggleDestinationClient(dest.id, nextEnabled);
      await onRefresh();
    } catch (error) {
      setFeedback({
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
    setFeedback(null);
    try {
      await toggleInterviewDestinationClient(interviewId, destId, isActive);
      await onRefresh();
    } catch (error) {
      setFeedback({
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
    setFeedback(null);
    try {
      await testDestinationClient(dest.id);
      setFeedback({ kind: 'ok', text: `Pesan uji berhasil dikirim ke "${dest.name}".` });
    } catch (error) {
      setFeedback({
        kind: 'err',
        text: error instanceof ApiHttpError ? error.message : `Coba kirim ke "${dest.name}" gagal.`,
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(dest: MaskedDestination) {
    setBusyId(dest.id);
    setFeedback(null);
    try {
      await deleteDestinationClient(dest.id);
      setFeedback({ kind: 'ok', text: `Destinasi "${dest.name}" dihapus.` });
      await onRefresh();
    } catch (error) {
      setFeedback({
        kind: 'err',
        text: error instanceof ApiHttpError ? error.message : 'Gagal menghapus destinasi.',
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Saluran Tujuan Pengiriman</CardTitle>
        <CardDescription>
          Tambahkan beberapa channel Discord, Bot Telegram, atau Webhook HTTP sesuai kebutuhan, lalu
          nyalakan untuk wawancara tertentu menggunakan sakelar di setiap saluran.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {feedback ? (
          <Alert variant={feedback.kind === 'err' ? 'destructive' : 'default'}>
            <AlertDescription>{feedback.text}</AlertDescription>
          </Alert>
        ) : null}

        {destinations.length > 0 ? (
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
        ) : (
          <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            Belum ada saluran webhook tersimpan. Tambahkan di bawah ini.
          </p>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 rounded-lg border border-border p-4">
          <p className="text-sm font-medium">Tambah Saluran Baru</p>

          <Tabs
            value={platform}
            onValueChange={(value) => {
              if (
                value === 'discord_webhook' ||
                value === 'telegram_bot' ||
                value === 'generic_webhook'
              ) {
                setPlatform(value);
              }
            }}
          >
            <TabsList>
              <TabsTrigger value="discord_webhook">Discord Webhook</TabsTrigger>
              <TabsTrigger value="telegram_bot">Bot Telegram</TabsTrigger>
              <TabsTrigger value="generic_webhook">Webhook Custom</TabsTrigger>
            </TabsList>

            <div className="pt-4">
              <Field>
                <FieldLabel htmlFor="dest-name">Nama Saluran</FieldLabel>
                <Input
                  id="dest-name"
                  required
                  placeholder="Contoh: Discord Tim Riset"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
            </div>

            <TabsContent value="discord_webhook" className="flex flex-col gap-3 pt-3">
              <Field>
                <FieldLabel htmlFor="discord-url">Alamat Webhook Discord</FieldLabel>
                <Input
                  id="discord-url"
                  type="url"
                  required={platform === 'discord_webhook'}
                  placeholder="https://discord.com/api/webhooks/..."
                  value={discordUrl}
                  onChange={(e) => setDiscordUrl(e.target.value)}
                />
                <FieldDescription>
                  Buka Channel Discord → Edit Channel → Integrations → Webhooks → Salin URL. File
                  ZIP dipecah otomatis maksimal{' '}
                  {formatBytes(ARCHIVE_LIMITS.PLATFORMS.discord_webhook.maxPartBytes)} per bagian.
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="discord-username">Nama Pengirim (Opsional)</FieldLabel>
                <Input
                  id="discord-username"
                  placeholder="Arsip Wawancara"
                  value={discordUsername}
                  onChange={(e) => setDiscordUsername(e.target.value)}
                />
              </Field>
            </TabsContent>

            <TabsContent value="telegram_bot" className="flex flex-col gap-3 pt-3">
              <Field>
                <FieldLabel htmlFor="tg-token">Token Bot (dari @BotFather)</FieldLabel>
                <Input
                  id="tg-token"
                  type="password"
                  required={platform === 'telegram_bot'}
                  placeholder="123456789:AAH..."
                  value={telegramToken}
                  onChange={(e) => setTelegramToken(e.target.value)}
                />
              </Field>

              <div className="flex flex-wrap items-center gap-2">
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
                    <SearchIcon data-icon="inline-start" />
                  )}
                  Deteksi Tujuan Otomatis
                </Button>
                <span className="text-xs text-muted-foreground">
                  Kirim /start atau pesan tes ke bot atau grup Telegram dulu, lalu klik deteksi.
                </span>
              </div>

              {discoveredChats.length > 0 ? (
                <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-muted/30 p-3">
                  <p className="text-xs font-medium">Tujuan terdeteksi (klik untuk memilih):</p>
                  <div className="flex flex-wrap gap-2">
                    {discoveredChats.map((chat) => (
                      <Button
                        key={`${chat.chatId}:${chat.threadId ?? 'root'}`}
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setTelegramChatId(chat.chatId);
                          setTelegramThreadId(chat.threadId ? String(chat.threadId) : '');
                        }}
                      >
                        {chat.title} ({formatTelegramChatTypeLabel(chat.chatType)} · {chat.chatId}
                        {chat.threadId ? ` #${chat.threadId}` : ''})
                      </Button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="tg-chat-id">ID Chat / Grup Tujuan</FieldLabel>
                  <Input
                    id="tg-chat-id"
                    required={platform === 'telegram_bot'}
                    placeholder="-1001234567890 atau ID pribadi"
                    value={telegramChatId}
                    onChange={(e) => setTelegramChatId(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="tg-thread-id">ID Topik Forum (Opsional)</FieldLabel>
                  <Input
                    id="tg-thread-id"
                    inputMode="numeric"
                    placeholder="Kosongkan jika bukan grup topik"
                    value={telegramThreadId}
                    onChange={(e) => setTelegramThreadId(e.target.value)}
                  />
                </Field>
              </div>
              <p className="text-xs text-muted-foreground">
                Batas file Telegram Bot adalah{' '}
                {formatBytes(ARCHIVE_LIMITS.PLATFORMS.telegram_bot.maxPartBytes)} per kiriman.
              </p>
            </TabsContent>

            <TabsContent value="generic_webhook" className="flex flex-col gap-3 pt-3">
              <Field>
                <FieldLabel htmlFor="generic-url">Alamat Webhook Custom</FieldLabel>
                <Input
                  id="generic-url"
                  type="url"
                  required={platform === 'generic_webhook'}
                  placeholder="https://example.com/hooks/archive"
                  value={genericUrl}
                  onChange={(e) => setGenericUrl(e.target.value)}
                />
                <FieldDescription>
                  Sistem akan mengirim file ZIP rekaman beserta ringkasan jawaban ke alamat ini.
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="generic-auth">Kunci Otorisasi (Opsional)</FieldLabel>
                <Input
                  id="generic-auth"
                  type="password"
                  placeholder="Bearer token-rahasia"
                  value={genericAuthHeader}
                  onChange={(e) => setGenericAuthHeader(e.target.value)}
                />
              </Field>
            </TabsContent>
          </Tabs>

          <div className="flex justify-end pt-1">
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? <Spinner className="size-3.5" /> : <PlusIcon data-icon="inline-start" />}
              Simpan Saluran
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
