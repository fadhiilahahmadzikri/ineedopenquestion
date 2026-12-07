import type { ZodError, ZodType } from 'zod';
import type { $ZodIssue } from 'zod/v4/core';
import { extractZodIssuesId, formatZodIssueId } from './zod-id-messages';

export type FieldErrorMap = Record<string, string>;

export interface ExtraValidationIssue {
  path: string;
  message: string;
}

export interface ValidationPipelineResult<TOutput> {
  ok: boolean;
  data?: TOutput;
  errors: FieldErrorMap;
  firstError?: string;
}

export type ExtraValidationFn<TInput> = (input: TInput) => ExtraValidationIssue[];

/** Converts a ZodError into a flat field-path -> Indonesian message map, keeping the first issue per path. */
export function formatZodFieldErrors(error: Pick<ZodError, 'issues'>): FieldErrorMap {
  const errors: FieldErrorMap = {};
  for (const item of extractZodIssuesId(error.issues as readonly $ZodIssue[])) {
    if (!errors[item.path]) {
      errors[item.path] = item.message;
    }
  }
  return errors;
}

/** Returns the first human-readable Indonesian error message from a ZodError. */
export function formatFirstZodErrorId(
  error: Pick<ZodError, 'issues'>,
  fallback = 'Periksa kembali isian yang bermasalah.',
): string {
  const first = error.issues[0] as $ZodIssue | undefined;
  return first ? formatZodIssueId(first) : fallback;
}

/**
 * Reusable use-case validation pipeline backed by a canonical Zod schema
 * plus optional synchronous domain invariants (uniqueness, graph consistency).
 */
export class ZodValidationPipeline<TInput, TOutput = TInput> {
  private readonly schema: ZodType<TOutput, TInput>;
  private readonly extraValidator?: ExtraValidationFn<TInput>;

  constructor(options: {
    schema: ZodType<TOutput, TInput>;
    extraValidator?: ExtraValidationFn<TInput>;
  }) {
    this.schema = options.schema;
    this.extraValidator = options.extraValidator;
  }

  validate(input: TInput): ValidationPipelineResult<TOutput> {
    const parsed = this.schema.safeParse(input);
    const errors: FieldErrorMap = parsed.success ? {} : formatZodFieldErrors(parsed.error);

    if (this.extraValidator) {
      for (const issue of this.extraValidator(input)) {
        if (!errors[issue.path]) {
          errors[issue.path] = issue.message;
        }
      }
    }

    const keys = Object.keys(errors);
    if (keys.length === 0 && parsed.success) {
      return {
        ok: true,
        data: parsed.data,
        errors: {},
      };
    }

    return {
      ok: false,
      errors,
      firstError: keys.length > 0 ? errors[keys[0]!] : 'Periksa kembali isian formulir.',
    };
  }
}

export function createZodValidationPipeline<TInput, TOutput = TInput>(
  schema: ZodType<TOutput, TInput>,
  extraValidator?: ExtraValidationFn<TInput>,
): ZodValidationPipeline<TInput, TOutput> {
  return new ZodValidationPipeline({ schema, extraValidator });
}

/** Parses an `<input type="number">` string without silent clamping so invalid numbers are caught by Zod. */
export function parseNumberInput(raw: string): number {
  const trimmed = raw.trim();
  return trimmed === '' ? Number.NaN : Number(trimmed);
}

/** Formats a finite numeric draft state back to an `<input type="number">` controlled value. */
export function formatNumberInput(value: number): string {
  return Number.isFinite(value) ? String(value) : '';
}
