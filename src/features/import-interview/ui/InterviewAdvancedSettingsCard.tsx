'use client';

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shared/ui/accordion';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field, FieldLabel } from '@/shared/ui/field';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import type { InterviewBuilderDraft } from '../model/builder';

interface InterviewAdvancedSettingsCardProps {
  draft: InterviewBuilderDraft;
  onUpdateDraft: (patch: Partial<InterviewBuilderDraft>) => void;
}

/** Flat grouped settings for intro consent, closing screen, recording limits, and data retention. */
export function InterviewAdvancedSettingsCard({
  draft,
  onUpdateDraft,
}: InterviewAdvancedSettingsCardProps) {
  return (
    <GroupedSection title="Pengaturan Lanjutan">
      <GroupedList>
        <GroupedListItem className="py-1.5 sm:py-2">
          <Accordion>
            <AccordionItem value="advanced-settings" className="border-b-0">
              <AccordionTrigger className="py-2 text-sm font-medium">
                Layar Pembuka, Penutup, Batas Rekam &amp; Retensi Data
              </AccordionTrigger>
              <AccordionContent className="flex flex-col gap-5 pt-3 pb-2">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field>
                    <FieldLabel htmlFor="iv-max-sec">Batas Rekam Default (dtk)</FieldLabel>
                    <Input
                      id="iv-max-sec"
                      type="number"
                      min={10}
                      max={300}
                      value={draft.defaultMaxAnswerSeconds}
                      onChange={(e) =>
                        onUpdateDraft({
                          defaultMaxAnswerSeconds: Math.min(
                            300,
                            Math.max(10, Number.parseInt(e.target.value, 10) || 90),
                          ),
                        })
                      }
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="iv-retention">Simpan Data (hari)</FieldLabel>
                    <Input
                      id="iv-retention"
                      type="number"
                      min={1}
                      max={3650}
                      value={draft.retentionDays}
                      onChange={(e) =>
                        onUpdateDraft({
                          retentionDays: Math.min(
                            3650,
                            Math.max(1, Number.parseInt(e.target.value, 10) || 365),
                          ),
                        })
                      }
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="iv-consent-ver">Versi Persetujuan</FieldLabel>
                    <Input
                      id="iv-consent-ver"
                      value={draft.consentVersion}
                      onChange={(e) => onUpdateDraft({ consentVersion: e.target.value })}
                    />
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="iv-consent-title">Judul Layar Pembuka</FieldLabel>
                    <Input
                      id="iv-consent-title"
                      value={draft.consentTitle}
                      onChange={(e) => onUpdateDraft({ consentTitle: e.target.value })}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="iv-end-title">Judul Layar Penutup</FieldLabel>
                    <Input
                      id="iv-end-title"
                      value={draft.endTitle}
                      onChange={(e) => onUpdateDraft({ endTitle: e.target.value })}
                    />
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="iv-consent-body">Teks Persetujuan Perekaman</FieldLabel>
                    <Textarea
                      id="iv-consent-body"
                      rows={3}
                      value={draft.consentBody}
                      onChange={(e) => onUpdateDraft({ consentBody: e.target.value })}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="iv-end-msg">Pesan Penutup</FieldLabel>
                    <Textarea
                      id="iv-end-msg"
                      rows={3}
                      value={draft.endMessage}
                      onChange={(e) => onUpdateDraft({ endMessage: e.target.value })}
                    />
                  </Field>
                </div>

                <div className="flex flex-wrap gap-6 pt-1 text-sm">
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <Checkbox
                      checked={draft.perAnswerConfirm}
                      onCheckedChange={(c) => onUpdateDraft({ perAnswerConfirm: c === true })}
                    />
                    <span>Konfirmasi tiap jawaban sebelum lanjut</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <Checkbox
                      checked={draft.finalReview}
                      onCheckedChange={(c) => onUpdateDraft({ finalReview: c === true })}
                    />
                    <span>Tampilkan halaman ulasan akhir</span>
                  </label>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </GroupedListItem>
      </GroupedList>
    </GroupedSection>
  );
}
