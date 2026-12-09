import {
  validateInterview,
  type InterviewDefinition,
  type ValidationIssue,
} from '@/entities/interview';
import type { InterviewBuilderDraft } from './builder';
import { detectInterviewImportFormat } from './import-code-format';
import { applyPartialJsonPatchToDraft, type AppliedPatchSummary } from './json-patch';
import { reconcilePumlToDraft, type PumlReconciliationPlan } from './reconcile-puml.use-case';

export type ImportParseState =
  | { status: 'empty' }
  | {
      status: 'error';
      title: string;
      issues: string[];
      pumlPlan?: PumlReconciliationPlan;
    }
  | {
      status: 'valid-full';
      definition: InterviewDefinition;
      warnings: ValidationIssue[];
      fileName?: string;
      rawText: string;
    }
  | {
      status: 'valid-patch';
      summary: AppliedPatchSummary;
      fileName?: string;
      rawText: string;
    }
  | {
      status: 'valid-puml';
      plan: PumlReconciliationPlan;
      fileName?: string;
      rawText: string;
    };

function isPatchShape(parsed: unknown): boolean {
  if (Array.isArray(parsed)) return true;
  if (typeof parsed !== 'object' || parsed === null) return false;
  const obj = parsed as Record<string, unknown>;
  return 'patchVersion' in obj || 'interview' in obj || (!('schemaVersion' in obj) && 'questions' in obj);
}

/**
 * Evaluates raw imported text (JSON schema, partial JSON patch, or PlantUML) against
 * platform constraints and the active builder draft.
 */
export function evaluateImportCodeInput(
  rawText: string,
  currentDraft?: InterviewBuilderDraft,
  fileName?: string,
): ImportParseState {
  if (!rawText.trim()) return { status: 'empty' };

  if (detectInterviewImportFormat(rawText, fileName) === 'puml') {
    const plan = reconcilePumlToDraft({ rawText, currentDraft });
    if (!plan.isReady) {
      return {
        status: 'error',
        title: 'Kode PlantUML belum sesuai aturan sistem.',
        issues: plan.errors.slice(0, 8),
        pumlPlan: plan,
      };
    }
    return {
      status: 'valid-puml',
      plan,
      fileName,
      rawText,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (error) {
    return {
      status: 'error',
      title: 'File atau teks bukan format JSON maupun PlantUML yang valid.',
      issues: [
        error instanceof Error
          ? error.message
          : 'Periksa tanda kurung, koma, atau sintaks @startuml.',
      ],
    };
  }

  if (currentDraft && isPatchShape(parsed)) {
    const patchRes = applyPartialJsonPatchToDraft(currentDraft, rawText);
    if (patchRes.ok) {
      return {
        status: 'valid-patch',
        summary: patchRes.value,
        fileName,
        rawText,
      };
    }
    return {
      status: 'error',
      title: 'JSON patch belum sesuai.',
      issues: [patchRes.error],
    };
  }

  const res = validateInterview(parsed);
  if (!res.ok) {
    return {
      status: 'error',
      title: 'Struktur JSON belum sesuai aturan platform.',
      issues: res.error.slice(0, 8).map((err) => {
        const prefix = err.path && err.path !== '$' ? `[${err.path}] ` : '';
        const hint = err.hint ? ` (${err.hint})` : '';
        return `${err.rule} ${prefix}${err.message}${hint}`;
      }),
    };
  }

  return {
    status: 'valid-full',
    definition: res.value.definition,
    warnings: res.value.warnings,
    fileName,
    rawText,
  };
}
