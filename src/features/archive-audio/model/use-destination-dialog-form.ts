'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { ApiHttpError } from '@/shared/api';
import { useZodValidationPipeline } from '@/shared/model';
import {
  createDestinationClient,
  discoverTelegramChatsClient,
  updateDestinationClient,
} from '../api/archive.client';
import {
  buildCreateDestinationPayload,
  buildUpdateDestinationPayload,
} from './destination-payload';
import {
  destinationEditFormPipeline,
  destinationFormPipeline,
  telegramDiscoverPipeline,
  type DestinationEditFormInput,
  type DestinationFormInput,
} from './destination-schemas';
import type { ArchivePlatform, DiscoveredTelegramChat, MaskedDestination } from './types';

function setsEqual(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}

export function useDestinationDialogForm({
  tenantId,
  editingDestination,
  initialLinkedInterviewIds,
  onOpenChange,
  onSubmitGoogleDrive,
  onCreated,
  onSaved,
}: {
  tenantId?: string;
  editingDestination: MaskedDestination | null;
  initialLinkedInterviewIds?: ReadonlySet<string>;
  onOpenChange: (open: boolean) => void;
  onSubmitGoogleDrive: () => void;
  onCreated?: (message: string) => Promise<void>;
  onSaved?: (message: string) => Promise<void>;
}) {
  const isEditMode = editingDestination !== null;
  const [selectedPlatform, setSelectedPlatform] = useState<ArchivePlatform | null>(
    () => editingDestination?.platform ?? null,
  );
  const [name, setName] = useState(() => editingDestination?.name ?? '');
  const [discordUrl, setDiscordUrl] = useState('');
  const [discordUsername, setDiscordUsername] = useState(
    () => editingDestination?.meta?.username ?? '',
  );

  const [telegramToken, setTelegramToken] = useState('');
  const [telegramChatId, setTelegramChatId] = useState(
    () => editingDestination?.meta?.chatId ?? '',
  );
  const [telegramThreadId, setTelegramThreadId] = useState(() =>
    editingDestination?.meta?.threadId !== undefined
      ? String(editingDestination.meta.threadId)
      : '',
  );
  const [discoveredChats, setDiscoveredChats] = useState<DiscoveredTelegramChat[]>([]);
  const [discovering, setDiscovering] = useState(false);
  const [telegramManualMode, setTelegramManualMode] = useState(
    () => editingDestination?.platform === 'telegram_bot',
  );

  const [genericUrl, setGenericUrl] = useState('');
  const [genericAuthHeader, setGenericAuthHeader] = useState('');
  const [driveFolderName, setDriveFolderName] = useState(
    () => editingDestination?.meta?.folderName ?? 'open-question-backup',
  );
  const [selectedInterviewIds, setSelectedInterviewIds] = useState<Set<string>>(
    () => new Set(initialLinkedInterviewIds ?? []),
  );

  const [submitting, setSubmitting] = useState(false);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);

  const formSnapshot = useMemo<DestinationFormInput | DestinationEditFormInput>(() => {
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

  const activePipeline = isEditMode ? destinationEditFormPipeline : destinationFormPipeline;
  const validation = useZodValidationPipeline(
    activePipeline as typeof destinationEditFormPipeline,
    formSnapshot,
  );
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
    setSelectedInterviewIds(new Set());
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

  function selectPlatform(platform: ArchivePlatform | null) {
    setSelectedPlatform(platform);
    validation.reset();
    discoverValidation.reset();
  }

  function toggleInterview(interviewId: string, checked: boolean) {
    setSelectedInterviewIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(interviewId);
      else next.delete(interviewId);
      return next;
    });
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

    if (!isEditMode && selectedPlatform === 'google_drive') {
      setSubmitting(true);
      setConfirmSaveOpen(false);
      onSubmitGoogleDrive();
      return;
    }

    const fieldValues = {
      platform: selectedPlatform,
      name,
      discordUrl,
      discordUsername,
      telegramToken,
      telegramChatId,
      telegramThreadId,
      genericUrl,
      genericAuthHeader,
      driveFolderName,
      interviewIds: [...selectedInterviewIds],
    };

    setSubmitting(true);
    try {
      if (editingDestination) {
        await updateDestinationClient(
          editingDestination.id,
          buildUpdateDestinationPayload(fieldValues),
        );
      } else {
        await createDestinationClient(buildCreateDestinationPayload(fieldValues), tenantId);
      }

      const savedLabel = name.trim();
      const message = editingDestination
        ? `Perubahan saluran "${savedLabel}" tersimpan.`
        : `Saluran "${savedLabel}" tersimpan.`;
      resetAll();
      onOpenChange(false);
      await (onSaved ?? onCreated)?.(message);
    } catch (error) {
      setConfirmSaveOpen(false);
      toast.error(
        error instanceof ApiHttpError ? error.message : 'Gagal menyimpan saluran webhook.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const showTelegramTargetFields = isEditMode || discoveredChats.length > 0 || telegramManualMode;
  const telegramReady = selectedPlatform !== 'telegram_bot' || telegramChatId.trim().length > 0;
  const scopeChanged = isEditMode
    ? !setsEqual(selectedInterviewIds, initialLinkedInterviewIds ?? new Set())
    : false;
  const dirtyCount = useMemo(() => {
    if (!selectedPlatform) return 0;
    if (editingDestination) {
      let changes = 0;
      if (name.trim() !== editingDestination.name) changes += 1;
      if (discordUrl.trim() || telegramToken.trim() || genericUrl.trim() || genericAuthHeader.trim()) {
        changes += 1;
      }
      if (
        selectedPlatform === 'discord_webhook' &&
        discordUsername.trim() !== (editingDestination.meta?.username ?? '')
      ) {
        changes += 1;
      }
      if (
        selectedPlatform === 'telegram_bot' &&
        (telegramChatId.trim() !== (editingDestination.meta?.chatId ?? '') ||
          telegramThreadId.trim() !==
            (editingDestination.meta?.threadId !== undefined
              ? String(editingDestination.meta.threadId)
              : ''))
      ) {
        changes += 1;
      }
      if (
        selectedPlatform === 'google_drive' &&
        driveFolderName.trim() !== (editingDestination.meta?.folderName ?? 'open-question-backup')
      ) {
        changes += 1;
      }
      if (scopeChanged) changes += 1;
      return changes;
    }

    const formCount = Object.entries(formSnapshot).reduce((acc, [key, val]) => {
      if (key === 'platform') return acc;
      if (selectedPlatform === 'google_drive' && key === 'folderName') {
        return val !== 'open-question-backup' ? acc + 1 : acc;
      }
      return typeof val === 'string' && val.trim().length > 0 ? acc + 1 : acc;
    }, 0);
    return formCount + (selectedInterviewIds.size > 0 ? 1 : 0);
  }, [
    discordUrl,
    discordUsername,
    driveFolderName,
    editingDestination,
    formSnapshot,
    genericAuthHeader,
    genericUrl,
    name,
    scopeChanged,
    selectedInterviewIds,
    selectedPlatform,
    telegramChatId,
    telegramThreadId,
    telegramToken,
  ]);

  return {
    isEditMode,
    selectedPlatform,
    name,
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
    selectedInterviewIds,
    submitting,
    confirmSaveOpen,
    dirtyCount,
    validation,
    discoverValidation,
    setName,
    setDiscordUrl,
    setDiscordUsername,
    setTelegramToken,
    setTelegramChatId,
    setTelegramThreadId,
    setGenericUrl,
    setGenericAuthHeader,
    setDriveFolderName,
    setConfirmSaveOpen,
    setTelegramManualMode,
    selectPlatform,
    toggleInterview,
    handleCloseChange,
    handleDiscoverTelegram,
    handleFormSubmitRequest,
    executeSaveDestination,
  };
}
