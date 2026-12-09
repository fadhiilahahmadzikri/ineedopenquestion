'use client';

import {
  BanIcon,
  CopyIcon,
  GlobeIcon,
  LockIcon,
  MailPlusIcon,
  MoreVerticalIcon,
  RefreshCwIcon,
} from 'lucide-react';
import { SHARE_LIMITS, type InterviewVisibility } from '@/shared/config';
import {
  formatInterviewVisibilityLabel,
  formatOutboxStatusLabel,
  formatShareStatusLabel,
} from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Spinner } from '@/shared/ui/spinner';
import type { InterviewShareListItem } from '../model/contracts';
import { useShareDialog } from '../model/use-share-dialog';
import { EmailChipsInput } from './EmailChipsInput';

interface ShareInterviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  interviewId: string;
  interviewTitle: string;
  slug: string;
  initialVisibility: InterviewVisibility;
}

function resolveSingleRecipientStatus(item: InterviewShareListItem): {
  label: string;
  variant: 'squircleDestructive' | 'squircleEmerald' | 'squircleNeutral' | 'squircleSky';
} {
  if (item.outboxStatus === 'failed') {
    return { label: formatOutboxStatusLabel('failed'), variant: 'squircleDestructive' };
  }
  if (item.status === 'accepted') {
    return { label: formatShareStatusLabel('accepted'), variant: 'squircleEmerald' };
  }
  if (item.outboxStatus === 'sent' || item.outboxStatus === 'pending' || item.outboxStatus === 'sending') {
    return { label: formatOutboxStatusLabel(item.outboxStatus), variant: 'squircleNeutral' };
  }
  return { label: formatShareStatusLabel(item.status), variant: 'squircleSky' };
}

function getResendCooldownLabel(resendAvailableAt: string | null): {
  onCooldown: boolean;
  label: string;
} {
  if (!resendAvailableAt) return { onCooldown: false, label: 'Kirim ulang email' };
  const diffMs = new Date(resendAvailableAt).getTime() - Date.now();
  if (diffMs <= 0) return { onCooldown: false, label: 'Kirim ulang email' };
  const minutesLeft = Math.max(1, Math.ceil(diffMs / 60_000));
  return { onCooldown: true, label: `Kirim ulang (tunggu ${minutesLeft} mnt)` };
}

export function ShareInterviewDialog({
  open,
  onOpenChange,
  interviewId,
  interviewTitle,
  slug,
  initialVisibility,
}: ShareInterviewDialogProps) {
  const {
    loading,
    submittingInvite,
    updatingVisibility,
    revoking,
    resendingId,
    overview,
    currentVisibility,
    copyLinkDisabled,
    composerExpanded,
    setComposerExpanded,
    selectionMode,
    enterSelectionMode,
    exitSelectionMode,
    emailChips,
    draftInput,
    setDraftInput,
    exceededBatchLimit,
    validQueuedEmails,
    invalidQueuedEmails,
    inviteConfirmOpen,
    setInviteConfirmOpen,
    selectedShareIds,
    pendingRevokeTarget,
    setPendingRevokeTarget,
    commitEmailTokens,
    removeEmailChip,
    removeLastEmailChip,
    requestInviteConfirm,
    handleConfirmInvite,
    handleVisibilityChange,
    handleConfirmRevoke,
    handleResend,
    handleCopyLink,
    toggleShareSelection,
  } = useShareDialog({
    open,
    interviewId,
    initialSlug: slug,
    initialVisibility,
  });

  const activeItems = (overview?.items ?? []).filter((item) => item.status !== 'revoked');
  const canBulkSelect = activeItems.length >= 2;
  const effectiveSelectionMode = selectionMode && canBulkSelect;
  const showComposer = currentVisibility === 'private' && (activeItems.length === 0 || composerExpanded);

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setComposerExpanded(false);
      exitSelectionMode();
    }
    onOpenChange(nextOpen);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="pr-8">
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle>Bagikan Wawancara</DialogTitle>
              <Badge
                variant={currentVisibility === 'private' ? 'squircleAmber' : 'squircleEmerald'}
              >
                {formatInterviewVisibilityLabel(currentVisibility)}
              </Badge>
            </div>
            <DialogDescription className="truncate">{interviewTitle}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={currentVisibility === 'public'}
                disabled={updatingVisibility}
                onClick={() => void handleVisibilityChange('public')}
                className={cn(
                  'flex cursor-pointer flex-col items-start gap-1 rounded-xl p-3 text-left ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed',
                  currentVisibility === 'public'
                    ? 'bg-muted/70 text-foreground ring-ring/60'
                    : 'bg-background/40 text-muted-foreground ring-border/70 hover:bg-muted/40',
                )}
              >
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <GlobeIcon className="size-3.5" aria-hidden="true" />
                  Publik
                </span>
                <span className="text-[11px] leading-snug text-muted-foreground">
                  Siapa saja dengan tautan
                </span>
              </button>

              <button
                type="button"
                aria-pressed={currentVisibility === 'private'}
                disabled={updatingVisibility}
                onClick={() => void handleVisibilityChange('private')}
                className={cn(
                  'flex cursor-pointer flex-col items-start gap-1 rounded-xl p-3 text-left ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed',
                  currentVisibility === 'private'
                    ? 'bg-muted/70 text-foreground ring-ring/60'
                    : 'bg-background/40 text-muted-foreground ring-border/70 hover:bg-muted/40',
                )}
              >
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <LockIcon className="size-3.5" aria-hidden="true" />
                  Privat
                </span>
                <span className="text-[11px] leading-snug text-muted-foreground">
                  Hanya email yang diundang
                </span>
              </button>
            </div>

            {currentVisibility === 'private' ? (
              loading && !overview ? (
                <div
                  className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground"
                  role="status"
                >
                  <Spinner className="size-4" aria-hidden="true" />
                  <span>Memuat daftar penerima...</span>
                </div>
              ) : (
                <div className="space-y-4">
                  {activeItems.length > 0 ? (
                    <div className="space-y-2">
                      <div className="flex min-h-8 items-center justify-between gap-2">
                        <span className="text-xs font-medium text-foreground">
                          Penerima Aktif ({activeItems.length})
                        </span>

                        {canBulkSelect ? (
                          effectiveSelectionMode ? (
                            <div className="flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="xs"
                                variant="ghost"
                                onClick={exitSelectionMode}
                              >
                                Batal
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                variant="destructive"
                                disabled={selectedShareIds.length === 0}
                                onClick={() =>
                                  setPendingRevokeTarget({ mode: 'bulk', shareIds: selectedShareIds })
                                }
                              >
                                <BanIcon aria-hidden="true" />
                                Cabut ({selectedShareIds.length})
                              </Button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              onClick={enterSelectionMode}
                            >
                              Pilih
                            </Button>
                          )
                        ) : null}
                      </div>

                      <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                        {activeItems.map((item) => {
                          const statusBadge = resolveSingleRecipientStatus(item);
                          const cooldown = getResendCooldownLabel(item.resendAvailableAt);
                          const isChecked = selectedShareIds.includes(item.id);
                          const isFailed = item.outboxStatus === 'failed';

                          return (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-3 rounded-xl bg-muted/25 px-3 py-2.5 ring-1 ring-border/60"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                {effectiveSelectionMode ? (
                                  <Checkbox
                                    checked={isChecked}
                                    aria-label={`Pilih ${item.email}`}
                                    onCheckedChange={(checked) =>
                                      toggleShareSelection(item.id, Boolean(checked))
                                    }
                                  />
                                ) : null}
                                <div className="min-w-0 space-y-1">
                                  <p className="truncate text-sm font-medium text-foreground">
                                    {item.email}
                                  </p>
                                  <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                                </div>
                              </div>

                              {!effectiveSelectionMode ? (
                                <div className="flex shrink-0 items-center gap-1">
                                  {isFailed ? (
                                    <Button
                                      type="button"
                                      size="xs"
                                      variant="outline"
                                      disabled={cooldown.onCooldown || resendingId === item.id}
                                      loading={resendingId === item.id}
                                      title={cooldown.label}
                                      onClick={() => void handleResend(item.id)}
                                    >
                                      <RefreshCwIcon aria-hidden="true" />
                                      Kirim Ulang
                                    </Button>
                                  ) : null}

                                  <DropdownMenu>
                                    <DropdownMenuTrigger
                                      render={
                                        <Button
                                          type="button"
                                          size="icon-xs"
                                          variant="ghost"
                                          aria-label={`Aksi untuk ${item.email}`}
                                        />
                                      }
                                    >
                                      <MoreVerticalIcon aria-hidden="true" />
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-56">
                                      {!isFailed ? (
                                        <>
                                          <DropdownMenuItem
                                            disabled={
                                              cooldown.onCooldown || resendingId === item.id
                                            }
                                            onClick={() => void handleResend(item.id)}
                                          >
                                            <RefreshCwIcon aria-hidden="true" />
                                            <span>{cooldown.label}</span>
                                          </DropdownMenuItem>
                                          <DropdownMenuSeparator />
                                        </>
                                      ) : null}
                                      <DropdownMenuItem
                                        variant="destructive"
                                        onClick={() =>
                                          setPendingRevokeTarget({
                                            mode: 'single',
                                            shareId: item.id,
                                            email: item.email,
                                          })
                                        }
                                      >
                                        <BanIcon aria-hidden="true" />
                                        <span>Cabut akses</span>
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {showComposer ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-foreground">Undang Email</span>
                        {activeItems.length > 0 ? (
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            onClick={() => setComposerExpanded(false)}
                          >
                            Batal
                          </Button>
                        ) : null}
                      </div>

                      <EmailChipsInput
                        chips={emailChips}
                        draftValue={draftInput}
                        disabled={submittingInvite}
                        onDraftChange={setDraftInput}
                        onCommitTokens={commitEmailTokens}
                        onRemoveChip={removeEmailChip}
                        onRemoveLastChip={removeLastEmailChip}
                        onEnterSubmit={requestInviteConfirm}
                      />

                      {invalidQueuedEmails.length > 0 ? (
                        <p className="text-xs text-destructive">
                          Email tidak valid: {invalidQueuedEmails.slice(0, 3).join(', ')}
                        </p>
                      ) : null}
                      {exceededBatchLimit ? (
                        <p className="text-xs text-amber-400">
                          Maksimal {SHARE_LIMITS.MAX_RECIPIENTS_PER_CALL} email per pengiriman.
                        </p>
                      ) : null}

                      <Button
                        type="button"
                        className="w-full"
                        loading={submittingInvite}
                        disabled={validQueuedEmails.length === 0 || invalidQueuedEmails.length > 0}
                        onClick={requestInviteConfirm}
                      >
                        <MailPlusIcon aria-hidden="true" />
                        {validQueuedEmails.length > 0
                          ? `Undang (${validQueuedEmails.length})`
                          : 'Undang'}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => setComposerExpanded(true)}
                    >
                      <MailPlusIcon aria-hidden="true" />
                      Undang Penerima Baru
                    </Button>
                  )}
                </div>
              )
            ) : null}
          </div>

          <DialogFooter className="flex-col-reverse sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={copyLinkDisabled}
              title={
                copyLinkDisabled
                  ? 'Tambahkan minimal satu penerima terlebih dahulu'
                  : 'Salin tautan narasumber'
              }
              onClick={() => void handleCopyLink()}
            >
              <CopyIcon aria-hidden="true" />
              Salin Tautan Narasumber
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleDialogOpenChange(false)}
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmActionDialog
        open={inviteConfirmOpen}
        onOpenChange={setInviteConfirmOpen}
        title={`Undang ${validQueuedEmails.length} penerima?`}
        description="Tautan akses wawancara privat akan dikirimkan ke alamat email berikut:"
        confirmLabel="Kirim Undangan"
        pendingLabel="Mengirim..."
        pending={submittingInvite}
        onConfirm={() => void handleConfirmInvite()}
      >
        <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pt-1">
          {validQueuedEmails.map((email) => (
            <Badge key={email} variant="squircleNeutral">
              {email}
            </Badge>
          ))}
        </div>
      </ConfirmActionDialog>

      <ConfirmActionDialog
        open={Boolean(pendingRevokeTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPendingRevokeTarget(null);
        }}
        title={
          pendingRevokeTarget?.mode === 'bulk'
            ? `Cabut akses ${pendingRevokeTarget.shareIds.length} penerima?`
            : `Cabut akses "${pendingRevokeTarget?.email ?? ''}"?`
        }
        description="Akses tautan langsung ditutup dan sesi wawancara yang sedang berjalan akan langsung diblokir tanpa menghapus jawaban yang sudah tersimpan."
        confirmLabel="Cabut Akses"
        pendingLabel="Mencabut..."
        variant="destructive"
        pending={revoking}
        onConfirm={() => void handleConfirmRevoke()}
      />
    </>
  );
}
