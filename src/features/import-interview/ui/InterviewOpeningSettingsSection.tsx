'use client';

import { useRef } from 'react';
import { OPENING_GREETING_ID } from '@/shared/config';
import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { SettingToggleRow } from '@/shared/ui/topper-setting-rows';
import type { InterviewBuilderDraft } from '../model/builder';
import { buildSearchTargetDomProps } from '../lib/builder-search-dom';
import { QuestionAudioField } from './QuestionAudioField';
import { QuestionPromptSyncOffer } from './QuestionPromptSyncOffer';

interface InterviewOpeningSettingsSectionProps {
  interviewId?: string;
  draft: InterviewBuilderDraft;
  highlightedAnchorId?: string | null;
  onUpdateDraft: (patch: Partial<InterviewBuilderDraft>) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

/**
 * Configures the optional pre-question welcome greeting (title, copy, spoken audio,
 * AI-generated SRT subtitles, and transcript synchronization) in Pengaturan Lanjutan.
 */
export function InterviewOpeningSettingsSection({
  interviewId,
  draft,
  highlightedAnchorId,
  onUpdateDraft,
  getError,
  onTouchField,
}: InterviewOpeningSettingsSectionProps) {
  const openingTitleError = getError?.('openingTitle');
  const openingMessageError = getError?.('openingMessage');
  const openingAudioError = getError?.('openingAudioUrl');
  const openingMessageRef = useRef<HTMLTextAreaElement | null>(null);

  return (
    <GroupedSection
      title="Sambutan Pembuka & Suara Pembuka"
      description="Sambut narasumber sebelum Pertanyaan #1 dimulai tanpa memengaruhi nomor urut pertanyaan."
    >
      <GroupedList>
        <SettingToggleRow
          itemProps={buildSearchTargetDomProps('builder-adv-opening', highlightedAnchorId)}
          title="Aktifkan sambutan pembuka"
          description="Putar sambutan suara atau tampilkan pesan pengantar di layar wawancara sebelum Pertanyaan #1."
          checked={draft.openingEnabled}
          ariaLabel="Aktifkan sambutan pembuka"
          onCheckedChange={(checked) => onUpdateDraft({ openingEnabled: checked })}
        />

        {draft.openingEnabled ? (
          <>
            <GroupedListItem className="space-y-4">
              <Field
                data-invalid={Boolean(openingTitleError)}
                {...buildSearchTargetDomProps(
                  'builder-adv-opening-title',
                  highlightedAnchorId,
                  'rounded-lg',
                )}
              >
                <FieldLabel htmlFor="iv-opening-title">Judul Sambutan (opsional)</FieldLabel>
                <Input
                  id="iv-opening-title"
                  placeholder="Contoh: Selamat datang di survei layanan kami"
                  value={draft.openingTitle}
                  aria-invalid={Boolean(openingTitleError) || undefined}
                  onChange={(e) => onUpdateDraft({ openingTitle: e.target.value })}
                  onBlur={() => onTouchField?.('openingTitle')}
                />
                <FieldError
                  errors={openingTitleError ? [{ message: openingTitleError }] : undefined}
                />
              </Field>

              <Field
                data-invalid={Boolean(openingMessageError)}
                {...buildSearchTargetDomProps(
                  'builder-adv-opening-message',
                  highlightedAnchorId,
                  'rounded-lg',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <FieldLabel htmlFor="iv-opening-message">
                    Naskah / Transkrip Pembuka
                  </FieldLabel>
                  <QuestionPromptSyncOffer
                    prompt={draft.openingMessage}
                    audioUrl={draft.openingAudioUrl}
                    srt={draft.openingAudioSrt}
                    dialogTitle="Sinkronkan naskah pembuka dari transkrip suara?"
                    currentFieldTitle="Naskah pembuka saat ini"
                    onApplyTranscript={(nextPrompt) => {
                      onUpdateDraft({ openingMessage: nextPrompt });
                      onTouchField?.('openingMessage');
                    }}
                    onKeepManual={() => {
                      requestAnimationFrame(() => openingMessageRef.current?.focus());
                    }}
                  />
                </div>
                <Textarea
                  ref={openingMessageRef}
                  id="iv-opening-message"
                  rows={3}
                  placeholder="Contoh: Halo! Terima kasih sudah meluangkan waktu. Sebelum mulai ke pertanyaan pertama, berikut pengantar singkat kami."
                  value={draft.openingMessage}
                  aria-invalid={Boolean(openingMessageError) || undefined}
                  onChange={(e) => onUpdateDraft({ openingMessage: e.target.value })}
                  onBlur={() => onTouchField?.('openingMessage')}
                />
                <FieldError
                  errors={openingMessageError ? [{ message: openingMessageError }] : undefined}
                />
              </Field>
            </GroupedListItem>

            <GroupedListItem
              {...buildSearchTargetDomProps('builder-adv-opening-audio', highlightedAnchorId)}
            >
              <QuestionAudioField
                interviewId={interviewId}
                locale={draft.locale}
                questionId={OPENING_GREETING_ID}
                questionPrompt={draft.openingMessage}
                value={draft.openingAudioUrl}
                srtValue={draft.openingAudioSrt ?? ''}
                cacheKeyValue={draft.openingAudioCacheKey ?? ''}
                label="Suara Pembuka (opsional, Google Drive / URL HTTPS)"
                error={openingAudioError}
                onChange={(nextUrl) =>
                  onUpdateDraft({
                    openingAudioUrl: nextUrl,
                    ...(nextUrl.trim() !== draft.openingAudioUrl.trim()
                      ? { openingAudioSrt: '', openingAudioCacheKey: '' }
                      : {}),
                  })
                }
                onSrtGenerated={(next) =>
                  onUpdateDraft({
                    openingAudioSrt: next.srt,
                    ...(next.cacheKey ? { openingAudioCacheKey: next.cacheKey } : {}),
                  })
                }
                onSrtChange={(nextSrt) => onUpdateDraft({ openingAudioSrt: nextSrt })}
                onSyncQuestionPrompt={(nextPrompt) => onUpdateDraft({ openingMessage: nextPrompt })}
                onBlur={() => onTouchField?.('openingAudioUrl')}
              />
            </GroupedListItem>
          </>
        ) : null}
      </GroupedList>
    </GroupedSection>
  );
}
