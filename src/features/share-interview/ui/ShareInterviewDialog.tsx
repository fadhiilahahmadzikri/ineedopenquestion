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
import { Textarea } from '@/shared/ui/textarea';
import { useShareDialog } from '../model/use-share-dialog';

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
    emailInput,
    setEmailInput,
    parsedBatch,
    selectedShareIds,
    pendingRevokeTarget,
    setPendingRevokeTarget,
    handleVisibilityChange,
    handleInviteSubmit,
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
                  Terbuka untuk siapa saja lewat tautan.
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
                  Hanya email yang diundang dan masuk Clerk.
                </span>
              </button>
            </div>

            {currentVisibility === 'private' ? (
              <div className="space-y-3 rounded-xl bg-muted/25 p-3 ring-1 ring-border/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">Undang lewat Email</span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="squircleNeutral">
                      {activeShareCount}/{overview?.maxActiveShares ?? SHARE_LIMITS.MAX_ACTIVE_SHARES_PER_INTERVIEW} penerima
                    </Badge>
                    {overview ? (
                      <Badge variant="squircleNeutral">
                        {overview.dailyResendRemaining}/{SHARE_LIMITS.MAX_RESEND_DAILY_QUOTA} email hari ini
                      </Badge>
                    ) : null}
                  </div>
                </div>

                <Textarea
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Masukkan satu atau banyak email (pisahkan dengan koma atau baris baru)"
                  rows={2}
                  aria-label="Daftar email penerima undangan"
                />

                {parsedBatch.invalidEmails.length > 0 ? (
                  <p className="text-xs text-destructive">
                    Format tidak valid: {parsedBatch.invalidEmails.slice(0, 3).join(', ')}
                  </p>
                ) : null}
                {parsedBatch.exceededBatchLimit ? (
                  <p className="text-xs text-amber-400">
                    Maksimal {SHARE_LIMITS.MAX_RECIPIENTS_PER_CALL} email dalam sekali pengiriman.
                  </p>
                ) : null}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-muted-foreground">
                    Undangan berlaku {SHARE_LIMITS.INVITE_EXPIRES_DAYS} hari.
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    loading={submittingInvite}
                    disabled={
                      parsedBatch.validEmails.length === 0 || parsedBatch.invalidEmails.length > 0
                    }
                    onClick={() => void handleInviteSubmit()}
                  >
                    <MailPlusIcon aria-hidden="true" />
                    Undang ({parsedBatch.validEmails.length})
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Daftar Penerima ({activeItems.length})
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
                    Cabut Terpilih ({selectedShareIds.length})
                  </Button>
                ) : null}
              </div>

              {loading && !overview ? (
                <div className="flex items-center justify-center py-6 text-muted-foreground">
                  <Spinner className="size-4" />
                </div>
              ) : activeItems.length === 0 ? (
                <p className="rounded-xl bg-muted/20 px-3 py-4 text-center text-xs text-muted-foreground">
                  {currentVisibility === 'private'
                    ? 'Belum ada penerima. Tambahkan minimal satu email di atas agar tautan dapat dibagikan.'
                    : 'Mode publik aktif. Ubah ke Privat jika ingin membatasi akses per email.'}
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
                  {revokedItems.length} penerima sebelumnya berstatus dicabut. Mengundang ulang
                  alamat yang sama akan mengaktifkan aksesnya kembali.
                </p>
              ) : null}
            </div>
          </div>

          <DialogFooter className="flex-col-reverse sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={copyLinkDisabled}
                title={
                  copyLinkDisabled
                    ? 'Tambahkan orang yang boleh mengakses terlebih dahulu'
                    : 'Salin tautan narasumber'
                }
                onClick={() => void handleCopyLink()}
              >
                <CopyIcon aria-hidden="true" />
                Salin Tautan Narasumber
              </Button>
              {copyLinkDisabled ? (
                <span className="truncate text-[11px] text-muted-foreground">
                  Undang penerima dulu
                </span>
              ) : null}
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
