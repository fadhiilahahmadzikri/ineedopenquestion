'use client';

import { useRef } from 'react';
import { ArrowLeftIcon, ChevronRightIcon } from 'lucide-react';
import { API_ROUTES, ARCHIVE_LIMITS } from '@/shared/config';
import { formatArchivePlatformLabel } from '@/shared/i18n';
import { formatBytes } from '@/shared/lib/utils';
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
import type { ArchiveOverviewData } from '../api/archive.client';
import { DESTINATION_PLATFORM_OPTIONS } from '../model/destination-payload';
import type { MaskedDestination } from '../model/types';
import { useDestinationDialogForm } from '../model/use-destination-dialog-form';
import { DestinationDialogScopeField } from './DestinationDialogScopeField';
import { DestinationPlatformFields } from './DestinationPlatformFields';
import { PlatformLogo } from './PlatformLogo';

interface AddDestinationDialogProps {
  open: boolean;
  tenantId?: string;
  editingDestination?: MaskedDestination | null;
  interviews?: ArchiveOverviewData['interviews'];
  initialLinkedInterviewIds?: ReadonlySet<string>;
  onOpenChange: (open: boolean) => void;
  onCreated?: (message: string) => Promise<void>;
  onSaved?: (message: string) => Promise<void>;
}

function AddDestinationDialogBody({
  open,
  tenantId,
  editingDestination = null,
  interviews = [],
  initialLinkedInterviewIds,
  onOpenChange,
  onCreated,
  onSaved,
}: AddDestinationDialogProps) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const form = useDestinationDialogForm({
    tenantId,
    editingDestination,
    initialLinkedInterviewIds,
    onOpenChange,
    onSubmitGoogleDrive: () => formRef.current?.submit(),
    onCreated,
    onSaved,
  });

  const nameError = form.validation.getError('name');
  const tgTokenError =
    form.validation.getError('botToken') ?? form.discoverValidation.getError('botToken');

  return (
    <Dialog open={open} onOpenChange={form.handleCloseChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {form.selectedPlatform === null ? (
          <>
            <DialogHeader>
              <DialogTitle>Pilih Saluran Webhook</DialogTitle>
              <DialogDescription>
                Tentukan layanan tujuan tempat paket ZIP arsip rekaman akan dikirimkan.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2.5">
              {DESTINATION_PLATFORM_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => form.selectPlatform(option.id)}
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
              !form.isEditMode && form.selectedPlatform === 'google_drive'
                ? API_ROUTES.ADMIN_ARCHIVE_GDRIVE_AUTH
                : undefined
            }
            method={!form.isEditMode && form.selectedPlatform === 'google_drive' ? 'get' : undefined}
            noValidate
            onSubmit={form.handleFormSubmitRequest}
            className="flex flex-col gap-4"
          >
            {!form.isEditMode && form.selectedPlatform === 'google_drive' && tenantId ? (
              <input type="hidden" name="tenantId" value={tenantId} />
            ) : null}
            <DialogHeader>
              <div className="flex items-center gap-2">
                {!form.isEditMode ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="-ml-2 px-2"
                    onClick={() => form.selectPlatform(null)}
                  >
                    <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
                    Ganti Platform
                  </Button>
                ) : null}
                <Badge variant="secondary">{formatArchivePlatformLabel(form.selectedPlatform)}</Badge>
              </div>
              <DialogTitle className="pt-1">
                {form.isEditMode
                  ? `Edit ${formatArchivePlatformLabel(form.selectedPlatform)}`
                  : `Hubungkan ${formatArchivePlatformLabel(form.selectedPlatform)}`}
              </DialogTitle>
              <DialogDescription>
                {form.isEditMode && editingDestination
                  ? `Target terhubung: ${editingDestination.maskedTarget}. Kosongkan kolom kredensial jika tidak ingin mengubahnya.`
                  : `Batas ukuran tiap bagian ZIP untuk platform ini adalah ${formatBytes(ARCHIVE_LIMITS.PLATFORMS[form.selectedPlatform].maxPartBytes)}.`}
              </DialogDescription>
            </DialogHeader>

            <Field data-invalid={Boolean(nameError)}>
              <FieldLabel htmlFor="modal-dest-name">Label di Aplikasi</FieldLabel>
              <Input
                id="modal-dest-name"
                name="name"
                placeholder={
                  form.selectedPlatform === 'discord_webhook'
                    ? 'Contoh: Backup Discord Tim Riset'
                    : form.selectedPlatform === 'telegram_bot'
                      ? 'Contoh: Telegram Arsip Klinik'
                      : form.selectedPlatform === 'google_drive'
                        ? 'Contoh: Google Drive Arsip'
                        : 'Contoh: Server Backup Internal'
                }
                value={form.name}
                aria-invalid={Boolean(nameError) || undefined}
                onChange={(e) => form.setName(e.target.value)}
                onBlur={() => form.validation.touch('name')}
              />
              <FieldDescription>
                Bebas diisi. Ini hanya nama penanda di panel admin (bukan nama channel Discord atau
                grup Telegram).
              </FieldDescription>
              <FieldError errors={nameError ? [{ message: nameError }] : undefined} />
            </Field>

            <DestinationPlatformFields
              selectedPlatform={form.selectedPlatform}
              isEditMode={form.isEditMode}
              maskedTarget={editingDestination?.maskedTarget}
              discordUrl={form.discordUrl}
              discordUsername={form.discordUsername}
              telegramToken={form.telegramToken}
              telegramChatId={form.telegramChatId}
              telegramThreadId={form.telegramThreadId}
              discoveredChats={form.discoveredChats}
              discovering={form.discovering}
              showTelegramTargetFields={form.showTelegramTargetFields}
              telegramReady={form.telegramReady}
              genericUrl={form.genericUrl}
              genericAuthHeader={form.genericAuthHeader}
              driveFolderName={form.driveFolderName}
              getError={form.validation.getError}
              tgTokenError={tgTokenError}
              onTouch={form.validation.touch}
              onDiscordUrlChange={form.setDiscordUrl}
              onDiscordUsernameChange={form.setDiscordUsername}
              onTelegramTokenChange={form.setTelegramToken}
              onTelegramChatIdChange={form.setTelegramChatId}
              onTelegramThreadIdChange={form.setTelegramThreadId}
              onDiscoverTelegram={() => void form.handleDiscoverTelegram()}
              onEnableTelegramManualMode={() => form.setTelegramManualMode(true)}
              onSelectDiscoveredChat={(chat) => {
                form.setTelegramChatId(chat.chatId);
                form.setTelegramThreadId(chat.threadId ? String(chat.threadId) : '');
                form.validation.touch('chatId');
              }}
              onGenericUrlChange={form.setGenericUrl}
              onGenericAuthHeaderChange={form.setGenericAuthHeader}
              onDriveFolderNameChange={form.setDriveFolderName}
            />

            {form.isEditMode ? (
              <DestinationDialogScopeField
                interviews={interviews}
                selectedIds={form.selectedInterviewIds}
                onToggleInterview={form.toggleInterview}
              />
            ) : null}

            <DialogFooter className="items-center">
              <UnsavedChangesIndicator count={form.dirtyCount} className="sm:mr-auto" />
              <Button type="button" variant="outline" onClick={() => form.handleCloseChange(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={form.submitting || !form.telegramReady}>
                {form.submitting ? <Spinner data-icon="inline-start" /> : null}
                {form.isEditMode
                  ? 'Simpan Perubahan'
                  : form.selectedPlatform === 'google_drive'
                    ? 'Hubungkan dengan Google'
                    : 'Simpan Saluran'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>

      <ConfirmActionDialog
        open={form.confirmSaveOpen}
        onOpenChange={form.setConfirmSaveOpen}
        title={
          form.isEditMode
            ? 'Simpan perubahan saluran?'
            : form.selectedPlatform === 'google_drive'
              ? 'Hubungkan akun Google Drive?'
              : 'Simpan saluran baru?'
        }
        description={
          form.isEditMode
            ? `Konfigurasi dan cakupan wawancara untuk saluran "${form.name.trim()}" akan diperbarui.`
            : form.selectedPlatform === 'google_drive'
              ? `Anda akan diarahkan ke halaman izin Google untuk folder "${form.driveFolderName.trim()}".`
              : `Saluran "${form.name.trim()}" akan disimpan dan langsung aktif untuk menerima arsip.`
        }
        confirmLabel={
          !form.isEditMode && form.selectedPlatform === 'google_drive' ? 'Lanjutkan' : 'Simpan'
        }
        pendingLabel="Menyimpan..."
        pending={form.submitting}
        onConfirm={() => void form.executeSaveDestination()}
      />
    </Dialog>
  );
}

export function AddDestinationDialog(props: AddDestinationDialogProps) {
  const sessionKey = `${props.open ? 'open' : 'closed'}:${props.editingDestination?.id ?? 'new'}`;
  return <AddDestinationDialogBody key={sessionKey} {...props} />;
}
