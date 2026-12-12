'use client';

import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import type { InterviewBuilderDraft } from '../model/builder';
import { buildSearchTargetDomProps } from '../lib/builder-search-dom';
import { QuestionAudioField } from './QuestionAudioField';

interface InterviewEndScreenSettingsSectionProps {
  interviewId?: string;
  draft: InterviewBuilderDraft;
  highlightedAnchorId?: string | null;
  onUpdateDraft: (patch: Partial<InterviewBuilderDraft>) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

/**
 * Configures the respondent completion screen copy, optional CTA action button,
 * closing mascot voice audio, and AI-generated SRT captions.
 */
export function InterviewEndScreenSettingsSection({
  interviewId,
  draft,
  highlightedAnchorId,
  onUpdateDraft,
  getError,
  onTouchField,
}: InterviewEndScreenSettingsSectionProps) {
  const endTitleError = getError?.('endTitle');
  const endMessageError = getError?.('endMessage');
  const endAudioError = getError?.('endAudioUrl');
  const endActionLabelError = getError?.('endActionLabel');
  const endActionUrlError = getError?.('endActionUrl');

  return (
    <GroupedSection
      title="Halaman Terima Kasih & Suara Penutup"
      description="Tampilan penutup, tombol aksi opsional, dan audio yang dibacakan maskot saat selesai."
    >
      <GroupedList>
        <GroupedListItem className="space-y-4">
          <Field
            data-invalid={Boolean(endTitleError)}
            {...buildSearchTargetDomProps('builder-adv-end-title', highlightedAnchorId, 'rounded-lg')}
          >
            <FieldLabel htmlFor="iv-end-title">Header Halaman Terima Kasih</FieldLabel>
            <Input
              id="iv-end-title"
              placeholder="Contoh: Terima kasih atas partisipasi Anda"
              value={draft.endTitle}
              aria-invalid={Boolean(endTitleError) || undefined}
              onChange={(e) => onUpdateDraft({ endTitle: e.target.value })}
              onBlur={() => onTouchField?.('endTitle')}
            />
            <FieldError errors={endTitleError ? [{ message: endTitleError }] : undefined} />
          </Field>

          <Field
            data-invalid={Boolean(endMessageError)}
            {...buildSearchTargetDomProps('builder-adv-end-msg', highlightedAnchorId, 'rounded-lg')}
          >
            <FieldLabel htmlFor="iv-end-msg">Subtitle / Transkrip Penutup</FieldLabel>
            <Textarea
              id="iv-end-msg"
              rows={3}
              placeholder="Contoh: Jawaban Anda telah kami terima dengan baik."
              value={draft.endMessage}
              aria-invalid={Boolean(endMessageError) || undefined}
              onChange={(e) => onUpdateDraft({ endMessage: e.target.value })}
              onBlur={() => onTouchField?.('endMessage')}
            />
            <FieldError errors={endMessageError ? [{ message: endMessageError }] : undefined} />
          </Field>
        </GroupedListItem>

        <GroupedListItem
          {...buildSearchTargetDomProps('builder-adv-end-action', highlightedAnchorId)}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={Boolean(endActionLabelError)}>
              <FieldLabel htmlFor="iv-end-action-label">
                Label Tombol Aksi Penutup (opsional)
              </FieldLabel>
              <Input
                id="iv-end-action-label"
                placeholder="Contoh: Kembali ke Beranda"
                value={draft.endActionLabel}
                aria-invalid={Boolean(endActionLabelError) || undefined}
                onChange={(e) => onUpdateDraft({ endActionLabel: e.target.value })}
                onBlur={() => onTouchField?.('endActionLabel')}
              />
              <FieldError
                errors={endActionLabelError ? [{ message: endActionLabelError }] : undefined}
              />
            </Field>

            <Field data-invalid={Boolean(endActionUrlError)}>
              <FieldLabel htmlFor="iv-end-action-url">
                URL Tombol Aksi Penutup (opsional)
              </FieldLabel>
              <Input
                id="iv-end-action-url"
                type="url"
                placeholder="Contoh: https://contoh.id/selesai"
                value={draft.endActionUrl}
                aria-invalid={Boolean(endActionUrlError) || undefined}
                onChange={(e) => onUpdateDraft({ endActionUrl: e.target.value })}
                onBlur={() => onTouchField?.('endActionUrl')}
              />
              <FieldError
                errors={endActionUrlError ? [{ message: endActionUrlError }] : undefined}
              />
            </Field>
          </div>
        </GroupedListItem>

        <GroupedListItem
          {...buildSearchTargetDomProps('builder-adv-end-audio', highlightedAnchorId)}
        >
          <QuestionAudioField
            interviewId={interviewId}
            locale={draft.locale}
            questionId={draft.endId}
            questionPrompt={draft.endMessage}
            value={draft.endAudioUrl}
            srtValue={draft.endAudioSrt ?? ''}
            cacheKeyValue={draft.endAudioCacheKey ?? ''}
            label="Suara Maskot Penutup (opsional, Google Drive / URL HTTPS)"
            error={endAudioError}
            onChange={(nextUrl) =>
              onUpdateDraft({
                endAudioUrl: nextUrl,
                ...(nextUrl.trim() !== draft.endAudioUrl.trim()
                  ? { endAudioSrt: '', endAudioCacheKey: '' }
                  : {}),
              })
            }
            onSrtGenerated={(next) =>
              onUpdateDraft({
                endAudioSrt: next.srt,
                ...(next.cacheKey ? { endAudioCacheKey: next.cacheKey } : {}),
              })
            }
            onSrtChange={(nextSrt) => onUpdateDraft({ endAudioSrt: nextSrt })}
            onBlur={() => onTouchField?.('endAudioUrl')}
          />
        </GroupedListItem>
      </GroupedList>
    </GroupedSection>
  );
}
