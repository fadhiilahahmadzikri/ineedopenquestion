'use client';

import {
  BanIcon,
  CopyIcon,
  GlobeIcon,
  LockIcon,
  MailPlusIcon,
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
import { Spinner } from '@/shared/ui/spinner';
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

const SHARE_STATUS_BADGE_VARIANT = {
  invited: 'squircleSky',
  accepted: 'squircleEmerald',
  revoked: 'squircleDestructive',
} as const;

function getResendCooldownLabel(resendAvailableAt: string | null): {
  onCooldown: boolean;
  label: string;
} {
  if (!resendAvailableAt) return { onCooldown: false, label: 'Kirim ulang' };
  const diffMs = new Date(resendAvailableAt).getTime() - Date.now();
  if (diffMs <= 0) return { onCooldown: false, label: 'Kirim ulang' };
  const minutesLeft = Math.max(1, Math.ceil(diffMs / 60_000));
  return { onCooldown: true, label: `Tunggu ${minutesLeft} mnt` };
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
    activeShareCount,
    copyLinkDisabled,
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
  const revokedItems = (overview?.items ?? []).filter((item) => item.status === 'revoked');
  const maxActiveShares =
    overview?.maxActiveShares ?? SHARE_LIMITS.MAX_ACTIVE_SHARES_PER_INTERVIEW;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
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
                disabled={updatingVisibility}
                onClick={() => void handleVisibilityChange('public')}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-xl p-3 text-left ring-1 transition-colors',
                  currentVisibility === 'public'
                    ? 'bg-muted/70 text-foreground ring-ring/50'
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
                disabled={updatingVisibility}
                onClick={() => void handleVisibilityChange('private')}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-xl p-3 text-left ring-1 transition-colors',
                  currentVisibility === 'private'
                    ? 'bg-muted/70 text-foreground ring-ring/50'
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
              <div className="space-y-2.5 rounded-xl bg-muted/25 p-3 ring-1 ring-border/60">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">Undang Email</span>
                  <Badge variant="squircleNeutral">
                    {activeShareCount}/{maxActiveShares}
                  </Badge>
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

                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    loading={submittingInvite}
                    disabled={validQueuedEmails.length === 0 || invalidQueuedEmails.length > 0}
                    onClick={requestInviteConfirm}
                  >
                    <MailPlusIcon aria-hidden="true" />
                    {validQueuedEmails.length > 0 ? `Undang (${validQueuedEmails.length})` : 'Undang'}
                  </Button>
                </div>
              </div>
            ) : null}

            {currentVisibility === 'private' || activeItems.length > 0 || revokedItems.length > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Penerima ({activeItems.length})
                  </span>
                  {selectedShareIds.length > 0 ? (
                    <Button
                      type="button"
                      size="xs"
                      variant="destructive"
                      onClick={() =>
                        setPendingRevokeTarget({ mode: 'bulk', shareIds: selectedShareIds })
                      }
                    >
                      <BanIcon aria-hidden="true" />
                      Cabut ({selectedShareIds.length})
                    </Button>
                  ) : null}
                </div>

                {loading && !overview ? (
                  <div className="flex items-center justify-center py-5 text-muted-foreground">
                    <Spinner className="size-4" />
                  </div>
                ) : activeItems.length === 0 ? (
                  <p className="py-2 text-center text-xs text-muted-foreground">
                    Belum ada penerima.
                  </p>
                ) : (
                  <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                    {activeItems.map((item) => {
                      const cooldown = getResendCooldownLabel(item.resendAvailableAt);
                      const isChecked = selectedShareIds.includes(item.id);

                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-muted/25 px-3 py-2 ring-1 ring-border/50"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Checkbox
                              checked={isChecked}
                              aria-label={`Pilih ${item.email}`}
                              onCheckedChange={(checked) =>
                                toggleShareSelection(item.id, Boolean(checked))
                              }
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-foreground">
                                {item.email}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <Badge variant={SHARE_STATUS_BADGE_VARIANT[item.status]}>
                                  {formatShareStatusLabel(item.status)}
                                </Badge>
                                {item.outboxStatus ? (
                                  <Badge
                                    variant={
                                      item.outboxStatus === 'failed'
                                        ? 'squircleDestructive'
                                        : 'squircleNeutral'
                                    }
                                  >
                                    {formatOutboxStatusLabel(item.outboxStatus)}
                                  </Badge>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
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
                              <span className="hidden sm:inline">{cooldown.label}</span>
                            </Button>
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`Cabut akses ${item.email}`}
                              onClick={() =>
                                setPendingRevokeTarget({
                                  mode: 'single',
                                  shareId: item.id,
                                  email: item.email,
                                })
                              }
                            >
                              <BanIcon className="size-3.5 text-destructive" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {revokedItems.length > 0 ? (
                  <p className="pt-1 text-[11px] text-muted-foreground">
                    {revokedItems.length} penerima sebelumnya dicabut.
                  </p>
                ) : null}
              </div>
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
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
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
