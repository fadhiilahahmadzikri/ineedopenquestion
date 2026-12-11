'use client';

import { useMemo, useState, type FormEvent } from 'react';
import {
  SOCIAL_PLATFORM_TEMPLATES,
  createSocialLinkSchema,
  detectSocialPlatform,
  getSocialPlatformLabel,
  SocialPlatformLogo,
  type SocialLinkRecord,
  type SocialPlatformTemplate,
} from '@/entities/social-link';
import { ApiHttpError } from '@/shared/api';
import { cn, formatExamplePlaceholder } from '@/shared/lib/utils';
import {
  countRecordFieldChanges,
  createZodValidationPipeline,
  useZodValidationPipeline,
} from '@/shared/model';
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
import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Spinner } from '@/shared/ui/spinner';
import { UnsavedChangesIndicator } from '@/shared/ui/unsaved-changes-indicator';
import { createSocialLinkClient, updateSocialLinkClient } from '../api/social-links.client';

interface SocialLinkFormValues {
  title: string;
  subtitle: string;
  url: string;
}

const socialFormPipeline = createZodValidationPipeline(createSocialLinkSchema);

interface SocialLinkFormDialogProps {
  open: boolean;
  editingItem?: SocialLinkRecord | null;
  nextSortOrder?: number;
  onOpenChange: (open: boolean) => void;
  onSaved: (message: string) => Promise<void>;
}

export function SocialLinkFormDialog({
  open,
  editingItem = null,
  nextSortOrder = 0,
  onOpenChange,
  onSaved,
}: SocialLinkFormDialogProps) {
  const [baselineValues] = useState<SocialLinkFormValues>(() => ({
    title: editingItem?.title ?? '',
    subtitle: editingItem?.subtitle ?? '',
    url: editingItem?.url ?? '',
  }));
  const [values, setValues] = useState<SocialLinkFormValues>(() => baselineValues);
  const unsavedCount = countRecordFieldChanges(
    baselineValues as unknown as Record<string, unknown>,
    values as unknown as Record<string, unknown>,
  );
  const [selectedTemplate, setSelectedTemplate] = useState<SocialPlatformTemplate | null>(null);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const normalizedValues = useMemo(
    () => ({
      title: values.title,
      ...(values.subtitle.trim() ? { subtitle: values.subtitle } : {}),
      url: values.url,
    }),
    [values],
  );
  const validation = useZodValidationPipeline(socialFormPipeline, normalizedValues);

  const detectedPlatform = useMemo(
    () => detectSocialPlatform(values.url, values.title),
    [values.title, values.url],
  );
  const activePlatformLabel = getSocialPlatformLabel(detectedPlatform);

  function applyTemplate(tpl: SocialPlatformTemplate) {
    setSelectedTemplate(tpl);
    setValues((prev) => ({
      ...prev,
      title: prev.title.trim() ? prev.title : tpl.defaultTitle,
    }));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const checked = validation.submit(normalizedValues);
    if (!checked.ok) return;
    setConfirmSaveOpen(true);
  }

  async function handleConfirmSave() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const cleanSubtitle = values.subtitle.trim();
      if (editingItem) {
        await updateSocialLinkClient(editingItem.id, {
          title: values.title.trim(),
          subtitle: cleanSubtitle ? cleanSubtitle : null,
          url: values.url.trim(),
        });
        setConfirmSaveOpen(false);
        onOpenChange(false);
        await onSaved(`Tautan "${values.title.trim()}" diperbarui.`);
      } else {
        await createSocialLinkClient({
          title: values.title.trim(),
          ...(cleanSubtitle ? { subtitle: cleanSubtitle } : {}),
          url: values.url.trim(),
          sortOrder: nextSortOrder,
        });
        setConfirmSaveOpen(false);
        onOpenChange(false);
        await onSaved(`Tautan "${values.title.trim()}" ditambahkan.`);
      }
    } catch (error) {
      setConfirmSaveOpen(false);
      setSubmitError(
        error instanceof ApiHttpError ? error.message : 'Gagal menyimpan link sosial media.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const titleError = validation.getError('title');
  const subtitleError = validation.getError('subtitle');
  const urlError = validation.getError('url');

  return (
    <>
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (submitting) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent flush className="max-h-[88vh] sm:max-w-lg">
        <form onSubmit={handleSubmit} noValidate>
          <DialogHeader className="border-b border-border/60 px-4 py-3.5 pr-12 sm:px-5 sm:py-4">
            <div className="flex items-center gap-3">
              <SocialPlatformLogo platformKey={detectedPlatform} />
              <div className="min-w-0 space-y-0.5">
                <DialogTitle className="text-base">
                  {editingItem ? 'Ubah Link Sosmed' : 'Tambah Link Sosmed'}
                </DialogTitle>
                <DialogDescription className="flex items-center gap-2 text-xs">
                  <span>Ikon otomatis:</span>
                  <Badge variant="squircleNeutral">{activePlatformLabel}</Badge>
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            {!editingItem ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Template Cepat</p>
                <div className="flex flex-wrap gap-1.5">
                  {SOCIAL_PLATFORM_TEMPLATES.map((tpl) => {
                    const active = selectedTemplate?.key === tpl.key;
                    return (
                      <button
                        key={tpl.key}
                        type="button"
                        disabled={submitting}
                        onClick={() => applyTemplate(tpl)}
                        className={cn(
                          'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium ring-1 transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                          active
                            ? 'bg-card text-foreground ring-primary/65 shadow-[var(--shadow-clerk-card)]'
                            : 'bg-surface-tray text-muted-foreground ring-border/75 hover:bg-muted/60 hover:text-foreground',
                        )}
                      >
                        <SocialPlatformLogo
                          platformKey={tpl.key}
                          className="size-5 rounded-md ring-0"
                        />
                        <span>{tpl.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <Field data-invalid={Boolean(urlError)}>
              <FieldLabel htmlFor="social-url">Tautan (URL)</FieldLabel>
              <Input
                id="social-url"
                type="url"
                placeholder={formatExamplePlaceholder(
                  selectedTemplate?.placeholderUrl ?? 'https://instagram.com/username',
                )}
                value={values.url}
                aria-invalid={Boolean(urlError) || undefined}
                onChange={(e) => setValues((prev) => ({ ...prev, url: e.target.value }))}
                onBlur={() => validation.touch('url')}
              />
              <FieldError errors={urlError ? [{ message: urlError }] : undefined} />
            </Field>

            <Field data-invalid={Boolean(titleError)}>
              <FieldLabel htmlFor="social-title">Nama Tampilan</FieldLabel>
              <Input
                id="social-title"
                placeholder={formatExamplePlaceholder(
                  selectedTemplate?.defaultTitle ?? 'Instagram Resmi',
                )}
                value={values.title}
                aria-invalid={Boolean(titleError) || undefined}
                onChange={(e) => setValues((prev) => ({ ...prev, title: e.target.value }))}
                onBlur={() => validation.touch('title')}
              />
              <FieldError errors={titleError ? [{ message: titleError }] : undefined} />
            </Field>

            <Field data-invalid={Boolean(subtitleError)}>
              <FieldLabel htmlFor="social-subtitle">Handle atau Keterangan (opsional)</FieldLabel>
              <Input
                id="social-subtitle"
                placeholder={formatExamplePlaceholder(
                  selectedTemplate?.subtitlePlaceholder ?? '@username atau deskripsi singkat',
                )}
                value={values.subtitle}
                aria-invalid={Boolean(subtitleError) || undefined}
                onChange={(e) => setValues((prev) => ({ ...prev, subtitle: e.target.value }))}
                onBlur={() => validation.touch('subtitle')}
              />
              <FieldError errors={subtitleError ? [{ message: subtitleError }] : undefined} />
            </Field>

            {submitError ? <p className="text-xs font-medium text-destructive">{submitError}</p> : null}
          </div>

          <DialogFooter className="items-center gap-2">
            <UnsavedChangesIndicator count={unsavedCount} className="sm:mr-auto" />
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? <Spinner data-icon="inline-start" aria-hidden="true" /> : null}
              {editingItem ? 'Simpan Perubahan' : 'Tambahkan Tautan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <ConfirmActionDialog
      open={confirmSaveOpen}
      onOpenChange={(nextOpen) => {
        if (submitting) return;
        setConfirmSaveOpen(nextOpen);
      }}
      title={
        editingItem
          ? `Simpan perubahan tautan "${values.title.trim()}"?`
          : `Tambahkan tautan "${values.title.trim()}"?`
      }
      description={
        editingItem
          ? 'Perubahan tautan akan langsung tampil di halaman selesai wawancara yang aktif.'
          : 'Tautan sosial media baru akan langsung disimpan dan ditampilkan di halaman selesai.'
      }
      confirmLabel={editingItem ? 'Ya, Simpan' : 'Ya, Tambahkan'}
      pendingLabel="Menyimpan..."
      pending={submitting}
      onConfirm={handleConfirmSave}
    />
  </>
  );
}
