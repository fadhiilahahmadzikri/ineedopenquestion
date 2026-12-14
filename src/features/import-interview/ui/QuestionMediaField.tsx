'use client';

import { useState } from 'react';
import { EyeIcon, EyeOffIcon, FilmIcon, LinkIcon, XIcon } from 'lucide-react';
import {
  makePostMediaAudioId,
  resolveQuestionMediaPresentation,
  validateQuestionMediaUrl,
} from '@/entities/interview';
import {
  PROMPT_MEDIA_DEFAULTS,
  PROMPT_MEDIA_KIND_LABELS,
  PROMPT_MEDIA_KINDS,
  PROMPT_MEDIA_ORIENTATION_LABELS,
  PROMPT_MEDIA_ORIENTATIONS,
  type PromptMediaConfig,
  type PromptMediaKind,
  type PromptMediaOrientation,
} from '@/shared/config';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { PromptMediaPlayer } from '@/shared/ui/prompt-media';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { SettingToggleRow } from '@/shared/ui/topper-setting-rows';
import { QuestionAudioField } from './QuestionAudioField';

interface QuestionMediaFieldProps {
  interviewId?: string;
  locale?: 'id-ID' | 'en-US';
  questionId: string;
  questionPrompt: string;
  value?: PromptMediaConfig;
  error?: string;
  postMediaAudioError?: string;
  onChange: (next: PromptMediaConfig | undefined) => void;
  onBlur?: () => void;
  onPostMediaAudioBlur?: () => void;
}

/**
 * Link-only media attachment control for questions (Google Drive share links, YouTube/Vimeo,
 * direct HTTPS video/image URLs) with landscape auto-rotate, inline preview, and conditional
 * post-media closing audio ("padding akhir") configuration.
 */
export function QuestionMediaField({
  interviewId,
  locale = 'id-ID',
  questionId,
  questionPrompt,
  value,
  error,
  postMediaAudioError,
  onChange,
  onBlur,
  onPostMediaAudioBlur,
}: QuestionMediaFieldProps) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [prevQuestionId, setPrevQuestionId] = useState(questionId);
  const hasStoredPostAudio = Boolean(value?.postMediaAudioUrl?.trim());
  const [postAudioExpanded, setPostAudioExpanded] = useState(hasStoredPostAudio);

  if (questionId !== prevQuestionId) {
    setPrevQuestionId(questionId);
    setPostAudioExpanded(hasStoredPostAudio);
  }

  const rawUrl = value?.url ?? '';
  const trimmedUrl = rawUrl.trim();
  const kind: PromptMediaKind = value?.kind ?? PROMPT_MEDIA_DEFAULTS.KIND;
  const orientation: PromptMediaOrientation =
    value?.orientation ?? PROMPT_MEDIA_DEFAULTS.ORIENTATION;
  const autoRotate = value?.autoRotate ?? PROMPT_MEDIA_DEFAULTS.AUTO_ROTATE;
  const autoPlayAfterAudio =
    value?.autoPlayAfterAudio ?? PROMPT_MEDIA_DEFAULTS.AUTO_PLAY_AFTER_AUDIO;
  const revealQuestionAfterMedia =
    value?.revealQuestionAfterMedia ?? PROMPT_MEDIA_DEFAULTS.REVEAL_QUESTION_AFTER_MEDIA;
  const showPostMediaAudio = postAudioExpanded || hasStoredPostAudio;

  const urlValidation = trimmedUrl ? validateQuestionMediaUrl(trimmedUrl) : null;
  const resolvedError =
    error ?? (urlValidation && !urlValidation.ok ? urlValidation.error.message : undefined);
  const previewSpec = resolveQuestionMediaPresentation(value, { adminPreview: true });

  const patchValue = (partial: Partial<PromptMediaConfig>) => {
    const nextUrl = partial.url !== undefined ? partial.url : rawUrl;
    if (!nextUrl.trim()) {
      setPreviewOpen(false);
      onChange(undefined);
      return;
    }

    const nextConfig: PromptMediaConfig = {
      ...(value ?? { url: nextUrl }),
      ...partial,
      url: nextUrl,
      kind: partial.kind ?? kind,
      orientation: partial.orientation ?? orientation,
      autoRotate: partial.autoRotate ?? autoRotate,
      autoPlayAfterAudio: partial.autoPlayAfterAudio ?? autoPlayAfterAudio,
    };

    if (partial.postMediaAudioUrl !== undefined && !partial.postMediaAudioUrl.trim()) {
      delete nextConfig.postMediaAudioUrl;
      delete nextConfig.postMediaAudioSrt;
      delete nextConfig.postMediaAudioCacheKey;
      delete nextConfig.postMediaAudioSrtSourceUrl;
      delete nextConfig.postMediaAudioSrtAudioSha256;
      delete nextConfig.postMediaAudioSrtMeta;
    }

    onChange(nextConfig);
  };

  return (
    <div className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-3">
      <Field data-invalid={Boolean(resolvedError)}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <FieldLabel htmlFor={`q-media-url-${questionId}`} className="flex items-center gap-1.5">
            <FilmIcon className="size-3.5 text-sky-400" aria-hidden="true" />
            Media Pendamping / Video Link (Opsional)
          </FieldLabel>
          {previewSpec ? (
            <Badge variant="squircleSky">{previewSpec.providerLabel}</Badge>
          ) : null}
        </div>

        <div className="relative flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <LinkIcon
              className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id={`q-media-url-${questionId}`}
              type="url"
              value={rawUrl}
              aria-invalid={Boolean(resolvedError) || undefined}
              placeholder="https://drive.google.com/file/d/.../view atau URL video/gambar"
              className="pl-8 pr-8"
              onChange={(e) => patchValue({ url: e.target.value })}
              onBlur={onBlur}
            />
            {rawUrl ? (
              <button
                type="button"
                aria-label="Hapus tautan media"
                onClick={() => {
                  setPreviewOpen(false);
                  onChange(undefined);
                }}
                className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <XIcon className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {previewSpec ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPreviewOpen((prev) => !prev)}
              className="h-9 shrink-0 gap-1.5"
            >
              {previewOpen ? (
                <EyeOffIcon className="size-3.5" aria-hidden="true" />
              ) : (
                <EyeIcon className="size-3.5" aria-hidden="true" />
              )}
              {previewOpen ? 'Tutup' : 'Pratinjau'}
            </Button>
          ) : null}
        </div>

        <FieldDescription>
          Tempel tautan Google Drive video/gambar (setel akses ke &quot;Siapa saja yang memiliki link&quot;), YouTube, Vimeo, atau tautan HTTPS langsung. Tidak mengunggah file media.
        </FieldDescription>
        <FieldError errors={resolvedError ? [{ message: resolvedError }] : undefined} />
      </Field>

      {trimmedUrl ? (
        <div className="space-y-3 border-t border-border/60 pt-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor={`q-media-kind-${questionId}`}>Jenis Media</FieldLabel>
              <Select
                value={kind}
                onValueChange={(next) => patchValue({ kind: next as PromptMediaKind })}
              >
                <SelectTrigger id={`q-media-kind-${questionId}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROMPT_MEDIA_KINDS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {PROMPT_MEDIA_KIND_LABELS[option]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel htmlFor={`q-media-orient-${questionId}`}>Orientasi Video</FieldLabel>
              <Select
                value={orientation}
                onValueChange={(next) =>
                  patchValue({ orientation: next as PromptMediaOrientation })
                }
              >
                <SelectTrigger id={`q-media-orient-${questionId}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROMPT_MEDIA_ORIENTATIONS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {PROMPT_MEDIA_ORIENTATION_LABELS[option]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          {orientation === 'landscape' ? (
            <SettingToggleRow
              title="Auto-rotate landscape saat fullscreen"
              description="Otomatis masuk layar penuh horizontal di ponsel narasumber (dapat ditutup/dilewati kapan saja)."
              checked={autoRotate}
              ariaLabel="Aktifkan auto-rotate landscape untuk media pertanyaan"
              onCheckedChange={(checked) => patchValue({ autoRotate: checked })}
            />
          ) : null}

          <SettingToggleRow
            title="Putar otomatis setelah suara maskot selesai"
            description="Jika dinonaktifkan, narasumber bisa menekan tombol Putar Media secara manual."
            checked={autoPlayAfterAudio}
            ariaLabel="Aktifkan putar otomatis media setelah audio pertanyaan"
            onCheckedChange={(checked) => patchValue({ autoPlayAfterAudio: checked })}
          />

          <SettingToggleRow
            title="Tambahkan Audio / Recording Penutup Setelah Media"
            description="Maskot membacakan audio ini setelah gambar ditutup atau video selesai, baru kemudian pertanyaan dan laci jawaban muncul."
            checked={showPostMediaAudio}
            ariaLabel="Tambahkan audio atau rekaman penutup setelah media selesai"
            onCheckedChange={(checked) => {
              setPostAudioExpanded(checked);
              if (!checked) {
                patchValue({ postMediaAudioUrl: '' });
              }
            }}
          />

          {showPostMediaAudio ? (
            <div className="space-y-3 rounded-lg border border-border/70 bg-background/60 p-3">
              <QuestionAudioField
                interviewId={interviewId}
                locale={locale}
                questionId={makePostMediaAudioId(questionId)}
                questionPrompt={questionPrompt}
                label="Audio / Recording Penutup Setelah Media"
                value={value?.postMediaAudioUrl ?? ''}
                srtValue={value?.postMediaAudioSrt ?? ''}
                cacheKeyValue={value?.postMediaAudioCacheKey ?? ''}
                error={postMediaAudioError}
                onChange={(nextPostUrl) => {
                  const changed =
                    nextPostUrl.trim() !== (value?.postMediaAudioUrl?.trim() ?? '');
                  patchValue({
                    postMediaAudioUrl: nextPostUrl,
                    ...(changed
                      ? {
                          postMediaAudioSrt: undefined,
                          postMediaAudioCacheKey: undefined,
                          postMediaAudioSrtSourceUrl: undefined,
                          postMediaAudioSrtAudioSha256: undefined,
                          postMediaAudioSrtMeta: undefined,
                        }
                      : {}),
                  });
                }}
                onSrtGenerated={(next) =>
                  patchValue({
                    postMediaAudioSrt: next.srt,
                    ...(next.cacheKey ? { postMediaAudioCacheKey: next.cacheKey } : {}),
                    ...(next.sourceUrl ? { postMediaAudioSrtSourceUrl: next.sourceUrl } : {}),
                    ...(next.audioSha256
                      ? { postMediaAudioSrtAudioSha256: next.audioSha256 }
                      : {}),
                    ...(next.srtMeta ? { postMediaAudioSrtMeta: next.srtMeta } : {}),
                  })
                }
                onSrtChange={(nextSrt) => patchValue({ postMediaAudioSrt: nextSrt })}
                onBlur={onPostMediaAudioBlur}
              />

              <SettingToggleRow
                title="Munculkan Teks Pertanyaan Setelah Media & Penutup Selesai"
                description="Menyembunyikan teks pertanyaan di tengah layar selama media dan audio penutup berjalan agar pertanyaan tidak bocor lebih awal."
                checked={revealQuestionAfterMedia}
                ariaLabel="Munculkan teks pertanyaan setelah media dan audio penutup selesai"
                onCheckedChange={(checked) =>
                  patchValue({ revealQuestionAfterMedia: checked })
                }
              />
            </div>
          ) : null}

          {previewOpen && previewSpec ? (
            <div className="aspect-video w-full overflow-hidden rounded-lg border border-border/80 bg-black">
              <PromptMediaPlayer
                media={previewSpec}
                title={questionPrompt || 'Pratinjau media pertanyaan'}
                autoPlay={false}
                controls
                className="size-full"
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
