'use client';

import { useMemo, useRef } from 'react';
import { ArrowLeftIcon, ChevronRightIcon, WebhookIcon } from 'lucide-react';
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
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { InfoTooltip } from '@/shared/ui/info-tooltip';
import { Input } from '@/shared/ui/input';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';
import { TopperMultiSelectRow, type TopperMultiSelectOption } from '@/shared/ui/topper-multi-select';
import { UnsavedChangesIndicator } from '@/shared/ui/unsaved-changes-indicator';
import type { ArchiveOverviewData } from '../api/archive.client';
import { DESTINATION_PLATFORM_OPTIONS } from '../model/destination-payload';
import type { MaskedDestination } from '../model/types';
import { useDestinationDialogForm } from '../model/use-destination-dialog-form';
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

const SCOPE_INFO_TOOLTIP =
  'Centang wawancara tertentu, atau kosongkan untuk meng-backup semua wawancara.';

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

  const scopeOptions = useMemo<TopperMultiSelectOption<string>[]>(
    () =>
      interviews.map((interview) => ({
        value: interview.id,
        label: interview.title,
        description: `/${interview.slug}`,
      })),
    [interviews],
  );

  const nameError = form.validation.getError('name');
  const tgTokenError =
    form.validation.getError('botToken') ?? form.discoverValidation.getError('botToken');
  const selectedPlatformLabel = form.selectedPlatform
    ? formatArchivePlatformLabel(form.selectedPlatform)
    : '';
  const selectedInterviewCsv = useMemo(
    () => [...form.selectedInterviewIds].join(','),
    [form.selectedInterviewIds],
  );

  return (
    <Dialog open={open} onOpenChange={form.handleCloseChange}>
      <DialogContent
        flush
        className="max-h-[88vh] sm:max-w-2xl"
        cardClassName="bg-background/95"
      >
        {form.selectedPlatform === null ? (
          <>
            <DialogHeader className="border-b border-border/60 bg-card px-4 py-3.5 pr-12 sm:px-5 sm:py-4">
              <div className="flex items-center gap-3.5">
                <SkeuomorphicShelter size="lg">
                  <WebhookIcon className="size-5" aria-hidden="true" />
                </SkeuomorphicShelter>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <DialogTitle className="text-base">Pilih Saluran Webhook</DialogTitle>
                  <DialogDescription>
                    Tentukan layanan tujuan tempat paket ZIP arsip rekaman dikirimkan.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              <GroupedSection title="Layanan Tujuan">
                <GroupedList>
                  {DESTINATION_PLATFORM_OPTIONS.map((option) => (
                    <GroupedListItem key={option.id} interactive className="p-0 sm:p-0">
                      <button
                        type="button"
                        onClick={() => form.selectPlatform(option.id)}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:px-5 sm:py-4"
                      >
                        <div className="flex items-start gap-3">
                          <PlatformLogo platform={option.id} className="mt-0.5 size-9 rounded-lg" />
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm font-medium text-foreground">
                              {option.title}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {option.description}
                            </span>
                          </div>
                        </div>
                        <ChevronRightIcon
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      </button>
                    </GroupedListItem>
                  ))}
                </GroupedList>
              </GroupedSection>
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
          >
            <DialogHeader className="border-b border-border/60 bg-card px-4 py-3.5 pr-12 sm:px-5 sm:py-4">
              <div className="flex items-center gap-3.5">
                <SkeuomorphicShelter size="lg">
                  <PlatformLogo
                    platform={form.selectedPlatform}
                    className="size-full border-0 bg-transparent ring-0"
                  />
                </SkeuomorphicShelter>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <DialogTitle className="text-base">
                    {form.isEditMode
                      ? `Edit ${selectedPlatformLabel}`
                      : `Hubungkan ${selectedPlatformLabel}`}
                  </DialogTitle>
                  <DialogDescription className="truncate">
                    {form.isEditMode && editingDestination
                      ? editingDestination.maskedTarget
                      : 'Atur identitas saluran, kredensial, dan cakupan wawancara.'}
                  </DialogDescription>
                </div>
                {!form.isEditMode ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => form.selectPlatform(null)}
                  >
                    <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
                    Ganti Platform
                  </Button>
                ) : null}
              </div>
            </DialogHeader>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              {!form.isEditMode && form.selectedPlatform === 'google_drive' && tenantId ? (
                <input type="hidden" name="tenantId" value={tenantId} />
              ) : null}
              {!form.isEditMode &&
              form.selectedPlatform === 'google_drive' &&
              selectedInterviewCsv ? (
                <input type="hidden" name="interviewIds" value={selectedInterviewCsv} />
              ) : null}

              <GroupedSection
                title="Identitas Saluran"
                action={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="squircleNeutral">{selectedPlatformLabel}</Badge>
                    {form.isEditMode && editingDestination ? (
                      <Badge
                        variant={
                          editingDestination.isEnabled ? 'squircleEmerald' : 'squircleAmber'
                        }
                      >
                        {editingDestination.isEnabled ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    ) : null}
                  </div>
                }
              >
                <GroupedList>
                  <GroupedListItem>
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
                      <FieldDescription revealOnFocus>
                        Bebas diisi. Ini hanya nama penanda di panel admin (bukan nama channel
                        Discord atau grup Telegram).
                      </FieldDescription>
                      <FieldError errors={nameError ? [{ message: nameError }] : undefined} />
                    </Field>
                  </GroupedListItem>
                </GroupedList>
              </GroupedSection>

              <GroupedSection
                title="Konfigurasi & Kredensial"
                action={
                  <InfoTooltip
                    label={`Informasi batas ukuran ${selectedPlatformLabel}`}
                    content={`Batas ukuran tiap bagian ZIP untuk ${selectedPlatformLabel} adalah ${formatBytes(ARCHIVE_LIMITS.PLATFORMS[form.selectedPlatform].maxPartBytes)}.`}
                    side="left"
                  />
                }
              >
                <GroupedList>
                  <GroupedListItem className="space-y-4">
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
                  </GroupedListItem>
                </GroupedList>
              </GroupedSection>

              <GroupedSection title="Cakupan Pengiriman">
                <GroupedList>
                  <GroupedListItem interactive className="px-2 py-1 sm:py-1.5">
                    <TopperMultiSelectRow
                      id="modal-dest-scope"
                      label="Cakupan wawancara"
                      drawerTitle="Cakupan Wawancara"
                      infoTooltip={SCOPE_INFO_TOOLTIP}
                      infoTooltipLabel="Informasi cakupan wawancara"
                      values={form.selectedInterviewIds}
                      options={scopeOptions}
                      emptySummary="Semua wawancara"
                      formatSummary={(selected) => {
                        if (selected.length === 0) return 'Semua wawancara';
                        if (selected.length === 1) return selected[0]?.label ?? '1 wawancara';
                        return `${selected.length} wawancara`;
                      }}
                      searchThreshold={4}
                      searchPlaceholder="Cari judul wawancara"
                      emptyText={
                        scopeOptions.length === 0
                          ? 'Belum ada wawancara. Saluran ini berlaku untuk semua wawancara nanti.'
                          : 'Tidak ada wawancara yang cocok.'
                      }
                      monoDescription
                      stacked
                      onToggleValue={form.toggleInterview}
                    />
                  </GroupedListItem>
                </GroupedList>
              </GroupedSection>
            </div>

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
