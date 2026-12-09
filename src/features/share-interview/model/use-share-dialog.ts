'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES, SHARE_LIMITS, type InterviewVisibility } from '@/shared/config';
import {
  bulkRevokeInterviewSharesClient,
  getInterviewSharingClient,
  inviteInterviewSharesClient,
  resendInterviewShareClient,
  revokeInterviewShareClient,
  updateInterviewVisibilityClient,
} from '../api/share.client';
import {
  appendEmailTokensToChips,
  tokenizeEmailText,
  type EmailChipItem,
  type InterviewSharingOverview,
} from '../model/contracts';

interface UseShareDialogOptions {
  open: boolean;
  interviewId: string;
  initialSlug: string;
  initialVisibility: InterviewVisibility;
}

export function useShareDialog({
  open,
  interviewId,
  initialSlug,
  initialVisibility,
}: UseShareDialogOptions) {
  const router = useRouter();
  const [isReloading, setIsReloading] = useState(false);
  const [initialFetchSettled, setInitialFetchSettled] = useState(false);
  const [submittingInvite, setSubmittingInvite] = useState(false);
  const [updatingVisibility, setUpdatingVisibility] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [overview, setOverview] = useState<InterviewSharingOverview | null>(null);
  const [emailChips, setEmailChips] = useState<EmailChipItem[]>([]);
  const [draftInput, setDraftInput] = useState('');
  const [exceededBatchLimit, setExceededBatchLimit] = useState(false);
  const [inviteConfirmOpen, setInviteConfirmOpen] = useState(false);
  const [composerExpanded, setComposerExpanded] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedShareIds, setSelectedShareIds] = useState<string[]>([]);
  const [pendingRevokeTarget, setPendingRevokeTarget] = useState<
    { mode: 'single'; shareId: string; email: string } | { mode: 'bulk'; shareIds: string[] } | null
  >(null);

  const loadOverview = useCallback(async () => {
    setIsReloading(true);
    try {
      const data = await getInterviewSharingClient(interviewId);
      setOverview(data);
      setSelectedShareIds([]);
      setSelectionMode(false);
    } catch (err) {
      const msg = err instanceof ApiHttpError ? err.message : 'Gagal memuat pengaturan berbagi.';
      toast.error(msg);
    } finally {
      setIsReloading(false);
      setInitialFetchSettled(true);
    }
  }, [interviewId]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void getInterviewSharingClient(interviewId)
      .then((data) => {
        if (!active) return;
        setOverview(data);
        setSelectedShareIds([]);
        setSelectionMode(false);
        setComposerExpanded(false);
      })
      .catch((err) => {
        if (!active) return;
        const msg = err instanceof ApiHttpError ? err.message : 'Gagal memuat pengaturan berbagi.';
        toast.error(msg);
      })
      .finally(() => {
        if (active) setInitialFetchSettled(true);
      });
    return () => {
      active = false;
    };
  }, [open, interviewId]);

  const loading = open && (isReloading || (!overview && !initialFetchSettled));
  const currentVisibility = overview?.visibility ?? initialVisibility;
  const activeShareCount = overview?.activeShareCount ?? 0;
  const copyLinkDisabled = currentVisibility === 'private' && activeShareCount === 0;
  const slug = overview?.slug ?? initialSlug;

  const previewResolution = useMemo(() => {
    const trimmed = draftInput.trim();
    if (!trimmed) return { chips: emailChips, exceededBatchLimit };
    const appended = appendEmailTokensToChips(emailChips, tokenizeEmailText(trimmed));
    return {
      chips: appended.chips,
      exceededBatchLimit: exceededBatchLimit || appended.exceededBatchLimit,
    };
  }, [emailChips, draftInput, exceededBatchLimit]);

  const validQueuedEmails = useMemo(
    () => previewResolution.chips.filter((c) => c.valid).map((c) => c.email),
    [previewResolution.chips],
  );
  const invalidQueuedEmails = useMemo(
    () => previewResolution.chips.filter((c) => !c.valid).map((c) => c.email),
    [previewResolution.chips],
  );

  function commitEmailTokens(tokens: readonly string[]) {
    const res = appendEmailTokensToChips(emailChips, tokens);
    setEmailChips(res.chips);
    if (res.exceededBatchLimit) {
      setExceededBatchLimit(true);
    }
  }

  function removeEmailChip(email: string) {
    setEmailChips((prev) => prev.filter((c) => c.email !== email));
    setExceededBatchLimit(false);
  }

  function removeLastEmailChip() {
    setEmailChips((prev) => prev.slice(0, -1));
    setExceededBatchLimit(false);
  }

  function requestInviteConfirm() {
    let committedChips = emailChips;
    let limitHit = exceededBatchLimit;

    const trimmed = draftInput.trim();
    if (trimmed) {
      const appended = appendEmailTokensToChips(emailChips, tokenizeEmailText(trimmed));
      committedChips = appended.chips;
      limitHit = limitHit || appended.exceededBatchLimit;
      setEmailChips(appended.chips);
      setDraftInput('');
      setExceededBatchLimit(limitHit);
    }

    const hasInvalid = committedChips.some((c) => !c.valid);
    const validList = committedChips.filter((c) => c.valid).map((c) => c.email);

    if (hasInvalid) {
      toast.error('Periksa alamat email yang tidak valid sebelum mengirim.');
      return;
    }
    if (validList.length === 0) {
      toast.error('Masukkan minimal satu alamat email.');
      return;
    }
    if (limitHit) {
      toast.warning(
        `Maksimal ${SHARE_LIMITS.MAX_RECIPIENTS_PER_CALL} email dalam sekali undang.`,
      );
    }

    setInviteConfirmOpen(true);
  }

  async function handleConfirmInvite() {
    const targetEmails = emailChips.filter((c) => c.valid).map((c) => c.email);
    if (targetEmails.length === 0) {
      setInviteConfirmOpen(false);
      return;
    }

    setSubmittingInvite(true);
    try {
      const res = await inviteInterviewSharesClient(interviewId, targetEmails);
      setInviteConfirmOpen(false);
      setComposerExpanded(false);
      setEmailChips([]);
      setDraftInput('');
      setExceededBatchLimit(false);
      toast.success(`${res.invited.length} undangan berhasil dikirim.`);
      await loadOverview();
      router.refresh();
    } catch (err) {
      const msg = err instanceof ApiHttpError ? err.message : 'Gagal mengundang penerima.';
      toast.error(msg);
    } finally {
      setSubmittingInvite(false);
    }
  }

  async function handleVisibilityChange(nextVisibility: InterviewVisibility) {
    if (nextVisibility === currentVisibility || updatingVisibility) return;
    setUpdatingVisibility(true);
    try {
      await updateInterviewVisibilityClient(interviewId, nextVisibility);
      setOverview((prev) => (prev ? { ...prev, visibility: nextVisibility } : prev));
      setComposerExpanded(false);
      setSelectionMode(false);
      setSelectedShareIds([]);
      toast.success(
        nextVisibility === 'private'
          ? 'Wawancara diubah ke akses privat.'
          : 'Wawancara dibuka untuk publik.',
      );
      await loadOverview();
      router.refresh();
    } catch (err) {
      const msg = err instanceof ApiHttpError ? err.message : 'Gagal mengubah akses wawancara.';
      toast.error(msg);
    } finally {
      setUpdatingVisibility(false);
    }
  }

  async function handleConfirmRevoke() {
    if (!pendingRevokeTarget) return;
    setRevoking(true);
    try {
      const res =
        pendingRevokeTarget.mode === 'single'
          ? await revokeInterviewShareClient(interviewId, pendingRevokeTarget.shareId)
          : await bulkRevokeInterviewSharesClient(interviewId, pendingRevokeTarget.shareIds);
      setPendingRevokeTarget(null);
      toast.success(
        res.blockedSessionCount > 0
          ? `Akses dicabut dan ${res.blockedSessionCount} sesi aktif langsung diblokir.`
          : 'Akses penerima berhasil dicabut.',
      );
      await loadOverview();
      router.refresh();
    } catch (err) {
      const msg = err instanceof ApiHttpError ? err.message : 'Gagal mencabut akses penerima.';
      toast.error(msg);
    } finally {
      setRevoking(false);
    }
  }

  async function handleResend(shareId: string) {
    setResendingId(shareId);
    try {
      await resendInterviewShareClient(interviewId, shareId);
      toast.success('Email pengingat masuk ke antrean pengiriman.');
      await loadOverview();
    } catch (err) {
      const msg = err instanceof ApiHttpError ? err.message : 'Gagal mengirim ulang email.';
      toast.error(msg);
    } finally {
      setResendingId(null);
    }
  }

  async function handleCopyLink() {
    if (copyLinkDisabled) return;
    const relative = PAGE_ROUTES.INTERVIEW_LANDING(slug);
    const fullUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${relative}` : relative;
    try {
      await navigator.clipboard.writeText(fullUrl);
      toast.success('Tautan narasumber disalin.');
    } catch {
      toast.error('Gagal menyalin tautan.');
    }
  }

  function enterSelectionMode() {
    setSelectedShareIds([]);
    setSelectionMode(true);
  }

  function exitSelectionMode() {
    setSelectedShareIds([]);
    setSelectionMode(false);
  }

  function toggleShareSelection(shareId: string, checked: boolean) {
    setSelectedShareIds((prev) =>
      checked ? [...new Set([...prev, shareId])] : prev.filter((id) => id !== shareId),
    );
  }

  return {
    loading,
    submittingInvite,
    updatingVisibility,
    revoking,
    resendingId,
    overview,
    currentVisibility,
    activeShareCount,
    copyLinkDisabled,
    composerExpanded,
    setComposerExpanded,
    selectionMode,
    enterSelectionMode,
    exitSelectionMode,
    emailChips,
    draftInput,
    setDraftInput,
    exceededBatchLimit: previewResolution.exceededBatchLimit,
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
  };
}
