'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES, type InterviewVisibility } from '@/shared/config';
import {
  bulkRevokeInterviewSharesClient,
  getInterviewSharingClient,
  inviteInterviewSharesClient,
  resendInterviewShareClient,
  revokeInterviewShareClient,
  updateInterviewVisibilityClient,
} from '../api/share.client';
import { parseEmailBatchInput, type InterviewSharingOverview } from '../model/contracts';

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
  const [emailInput, setEmailInput] = useState('');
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

  const parsedBatch = useMemo(() => parseEmailBatchInput(emailInput), [emailInput]);

  const currentVisibility = overview?.visibility ?? initialVisibility;
  const activeShareCount = overview?.activeShareCount ?? 0;
  const copyLinkDisabled = currentVisibility === 'private' && activeShareCount === 0;
  const slug = overview?.slug ?? initialSlug;

  async function handleVisibilityChange(nextVisibility: InterviewVisibility) {
    if (nextVisibility === currentVisibility || updatingVisibility) return;
    setUpdatingVisibility(true);
    try {
      await updateInterviewVisibilityClient(interviewId, nextVisibility);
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

  async function handleInviteSubmit() {
    if (parsedBatch.validEmails.length === 0 || parsedBatch.invalidEmails.length > 0) {
      toast.error('Periksa kembali format alamat email yang dimasukkan.');
      return;
    }

    setSubmittingInvite(true);
    try {
      const res = await inviteInterviewSharesClient(interviewId, parsedBatch.validEmails);
      setEmailInput('');
      toast.success(`${res.invited.length} undangan berhasil diproses.`);
      await loadOverview();
      router.refresh();
    } catch (err) {
      const msg = err instanceof ApiHttpError ? err.message : 'Gagal mengundang penerima.';
      toast.error(msg);
    } finally {
      setSubmittingInvite(false);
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
  };
}
