'use client';

import { useState } from 'react';
import { CheckIcon, FileCode2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { useZodValidationPipeline } from '@/shared/model';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Field, FieldError } from '@/shared/ui/field';
import { Textarea } from '@/shared/ui/textarea';
import { interviewJsonImportPipeline } from '../model/interview-form-pipeline';

interface JsonManualPasteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: string;
  onChange: (nextText: string) => void;
  canApplyPatch: boolean;
  onApplyText: (rawText: string) => boolean;
}

export function JsonManualPasteDialog({
  open,
  onOpenChange,
  value,
  onChange,
  canApplyPatch,
  onApplyText,
}: JsonManualPasteDialogProps) {
  const [appliedOnce, setAppliedOnce] = useState(false);
  const validation = useZodValidationPipeline(interviewJsonImportPipeline, { jsonText: value });

  function handleInspect() {
    const res = validation.submit({ jsonText: value });
    if (!res.ok) {
      toast.error(res.firstError ?? 'Periksa format JSON Anda.');
      return;
    }
    const ok = onApplyText(value);
    if (ok) {
      setAppliedOnce(true);
      setTimeout(() => setAppliedOnce(false), 1200);
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <FileCode2Icon className="size-4 text-muted-foreground" aria-hidden="true" />
            Tempel Kode Manual (JSON / PUML)
          </DialogTitle>
          <DialogDescription>
            {canApplyPatch
              ? 'Tempel skema JSON lengkap, patch parsial JSON, atau kode PlantUML (@startuml ... @enduml).'
              : 'Tempel seluruh isi kode JSON atau PlantUML (.puml) lalu klik periksa untuk memuat.'}
          </DialogDescription>
        </DialogHeader>

        <Field data-invalid={Boolean(validation.getError('jsonText'))}>
          <Textarea
            rows={12}
            value={value}
            aria-label="Konten teks kode wawancara"
            aria-invalid={Boolean(validation.getError('jsonText')) || undefined}
            onChange={(e) => onChange(e.target.value)}
            onBlur={() => validation.touch('jsonText')}
            placeholder='Contoh: {"schemaVersion": 1, ...} atau @startuml ... @enduml'
            className="font-mono text-xs"
          />
          <FieldError
            errors={
              validation.getError('jsonText')
                ? [{ message: validation.getError('jsonText') }]
                : undefined
            }
          />
        </Field>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
          <Button type="button" disabled={!value.trim()} onClick={handleInspect}>
            {appliedOnce ? <CheckIcon className="size-4" aria-hidden="true" /> : null}
            Periksa &amp; Muat
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
