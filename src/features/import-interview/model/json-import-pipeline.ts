import { z } from 'zod';
import { validateInterview } from '@/entities/interview';
import { createZodValidationPipeline } from '@/shared/model';
import { detectInterviewImportFormat } from './import-code-format';
import { reconcilePumlToDraft } from './reconcile-puml.use-case';

const jsonTextSchema = z
  .string()
  .trim()
  .min(1, 'Tempel atau pilih file JSON maupun PlantUML (.puml) terlebih dahulu.');

/** Real-time Zod validation pipeline supporting both JSON and PlantUML manual paste inputs. */
export const interviewJsonImportPipeline = createZodValidationPipeline<{ jsonText: string }>(
  z.object({ jsonText: jsonTextSchema }),
  ({ jsonText }) => {
    const trimmed = jsonText.trim();
    if (!trimmed) return [];

    if (detectInterviewImportFormat(trimmed) === 'puml') {
      const pumlRes = reconcilePumlToDraft({ rawText: trimmed });
      if (!pumlRes.isReady) {
        return [
          {
            path: 'jsonText',
            message: pumlRes.errors[0] ?? 'Format PlantUML (.puml) belum valid.',
          },
        ];
      }
      return [];
    }

    let raw: unknown;
    try {
      raw = JSON.parse(trimmed);
    } catch (e) {
      return [
        {
          path: 'jsonText',
          message: `Format JSON belum valid: ${e instanceof Error ? e.message : 'kesalahan sintaks'}.`,
        },
      ];
    }

    const res = validateInterview(raw);
    if (!res.ok) {
      const first = res.error[0];
      return [
        {
          path: 'jsonText',
          message: first ? `${first.path}: ${first.message}` : 'Skema JSON tidak valid.',
        },
      ];
    }

    return [];
  },
);
