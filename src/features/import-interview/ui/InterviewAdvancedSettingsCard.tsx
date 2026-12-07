'use client';

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shared/ui/accordion';
import { Card, CardContent } from '@/shared/ui/card';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import type { InterviewBuilderDraft } from '../model/builder';

interface InterviewAdvancedSettingsCardProps {
  draft: InterviewBuilderDraft;
  onUpdateDraft: (patch: Partial<InterviewBuilderDraft>) => void;
}

/** Collapsible card for intro consent, closing screen, recording limits, and data retention. */
export function InterviewAdvancedSettingsCard({
  draft,
  onUpdateDraft,
}: InterviewAdvancedSettingsCardProps) {
  return (
    <Card>
      <CardContent className="pt-4">
        <Accordion>
          <AccordionItem value="advanced-settings" className="border-b-0">
            <AccordionTrigger className="py-1 text-sm font-medium">
              Pengaturan Lanjutan (Layar Pembuka, Penutup, Batas Rekam &amp; Retensi)
            </AccordionTrigger>
            <AccordionContent className="flex flex-col gap-4 pt-3">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field>
                  <FieldLabel htmlFor="iv-max-sec">Batas Rekam Bawaan (detik)</FieldLabel>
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
                  <FieldLabel htmlFor="iv-end-title">Judul Layar Terima Kasih</FieldLabel>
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
                  <Input
                    id="iv-consent-body"
                    value={draft.consentBody}
                    onChange={(e) => onUpdateDraft({ consentBody: e.target.value })}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="iv-end-msg">Pesan Penutup</FieldLabel>
                  <Input
                    id="iv-end-msg"
                    value={draft.endMessage}
                    onChange={(e) => onUpdateDraft({ endMessage: e.target.value })}
                  />
                </Field>
              </div>

              <div className="flex flex-wrap gap-5 pt-1 text-sm">
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={draft.perAnswerConfirm}
                    onCheckedChange={(c) => onUpdateDraft({ perAnswerConfirm: c === true })}
                  />
                  <span>Konfirmasi tiap jawaban sebelum lanjut</span>
                </label>
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={draft.finalReview}
                    onCheckedChange={(c) => onUpdateDraft({ finalReview: c === true })}
                  />
                  <span>Tampilkan ringkasan akhir sebelum selesai</span>
                </label>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </CardContent>
    </Card>
  );
}
