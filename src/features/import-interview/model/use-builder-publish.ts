'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { InterviewDefinition } from '@/entities/interview';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { publishInterviewClient } from '../api/interview.client';
import { builderDraftToDefinition, type InterviewBuilderDraft } from './builder';
import type { BuilderSectionTab } from '../ui/InterviewStepperTabs';

interface UseBuilderPublishOptions {
  interviewId?: string;
  draft: InterviewBuilderDraft;
  linkedDestIds: string[];
  validation: {
    submit: (draft: InterviewBuilderDraft) =>
      | { ok: true }
      | { ok: false; errors: Record<string, string | undefined>; firstError?: string | null };
  };
  resolveTabForErrorPath: (firstPath: string) => BuilderSectionTab;
  onActiveSectionChange: (next: BuilderSectionTab) => void;
  onPublishSucceeded: (resSlug: string) => void;
}

/**
 * Coordinates validation, confirmation preview state, and API submission for InterviewBuilderForm.
 */
export function useBuilderPublish({
  interviewId,
  draft,
  linkedDestIds,
  validation,
  resolveTabForErrorPath,
  onActiveSectionChange,
  onPublishSucceeded,
}: UseBuilderPublishOptions) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [pendingDefinition, setPendingDefinition] = useState<InterviewDefinition | null>(null);

  async function publishDefinition(
    def: InterviewDefinition,
    options?: { skipCreateRedirect?: boolean },
  ): Promise<boolean> {
    setSubmitting(true);
    try {
      const res = await publishInterviewClient({
        ...(interviewId ? { interviewId } : {}),
        definition: def,
        destinationIds: linkedDestIds,
      });
      setPendingDefinition(null);
      onPublishSucceeded(res.slug);
      toast.success(
        interviewId
          ? 'Perubahan wawancara berhasil disimpan.'
          : 'Wawancara baru berhasil diterbitkan.',
      );
      if (!interviewId && !options?.skipCreateRedirect) {
        router.push(PAGE_ROUTES.ADMIN_INTERVIEW(res.interviewId));
      }
      if (!options?.skipCreateRedirect) {
        router.refresh();
      }
      return true;
    } catch (error) {
      toast.error(error instanceof ApiHttpError ? error.message : 'Gagal menyimpan wawancara.');
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  function validateOrToast(): boolean {
    const res = validation.submit(draft);
    if (res.ok) return true;
    const firstPath = Object.keys(res.errors)[0] ?? '';
    onActiveSectionChange(resolveTabForErrorPath(firstPath));
    toast.error(res.firstError ?? 'Periksa kembali isian formulir.');
    return false;
  }

  async function saveDraftDirect(): Promise<boolean> {
    if (!validateOrToast()) return false;
    return publishDefinition(builderDraftToDefinition(draft), { skipCreateRedirect: true });
  }

  function submitVisual(e: FormEvent) {
    e.preventDefault();
    if (!validateOrToast()) return;
    setPendingDefinition(builderDraftToDefinition(draft));
  }

  return {
    submitting,
    pendingDefinition,
    clearPendingDefinition: () => setPendingDefinition(null),
    publishDefinition,
    saveDraftDirect,
    submitVisual,
  };
}
