'use client';

import { useCallback, useMemo, useState } from 'react';
import type {
  FieldErrorMap,
  ValidationPipelineResult,
  ZodValidationPipeline,
} from './pipeline';

export interface UseZodPipelineReturn<TInput, TOutput> {
  touch: (path: string) => void;
  submit: (overrideValue?: TInput) => ValidationPipelineResult<TOutput>;
  reset: (nextTouched?: Record<string, boolean>) => void;
  clearPathPrefix: (prefix: string) => void;
  getError: (path: string) => string | undefined;
  visibleErrors: FieldErrorMap;
  hasVisibleErrors: boolean;
  submitAttempted: boolean;
}

/**
 * Real-time per-field Zod validation hook:
 * - Zero overhead while untouched (stays quiet on initial typing before blur).
 * - Evaluates immediately on field blur (`touch(path)`).
 * - Re-evaluates live on subsequent edits for touched/submitted fields so errors clear immediately when fixed.
 */
export function useZodValidationPipeline<TInput, TOutput = TInput>(
  pipeline: ZodValidationPipeline<TInput, TOutput>,
  value: TInput,
): UseZodPipelineReturn<TInput, TOutput> {
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const hasAnyTouched = useMemo(
    () => submitAttempted || Object.values(touched).some(Boolean),
    [submitAttempted, touched],
  );

  const latestResult = useMemo<ValidationPipelineResult<TOutput> | null>(() => {
    if (!hasAnyTouched) return null;
    return pipeline.validate(value);
  }, [hasAnyTouched, pipeline, value]);

  const touch = useCallback((path: string) => {
    setTouched((prev) => (prev[path] ? prev : { ...prev, [path]: true }));
  }, []);

  const clearPathPrefix = useCallback((prefix: string) => {
    setTouched((prev) => {
      const next: Record<string, boolean> = {};
      let changed = false;
      for (const [k, v] of Object.entries(prev)) {
        if (k === prefix || k.startsWith(`${prefix}.`)) {
          changed = true;
          continue;
        }
        next[k] = v;
      }
      return changed ? next : prev;
    });
  }, []);

  const reset = useCallback((nextTouched: Record<string, boolean> = {}) => {
    setTouched(nextTouched);
    setSubmitAttempted(false);
  }, []);

  const submit = useCallback(
    (overrideValue?: TInput): ValidationPipelineResult<TOutput> => {
      const targetValue = overrideValue ?? value;
      const result = pipeline.validate(targetValue);
      setSubmitAttempted(true);
      if (!result.ok) {
        const erroredTouches: Record<string, boolean> = {};
        for (const path of Object.keys(result.errors)) {
          erroredTouches[path] = true;
        }
        setTouched((prev) => ({ ...prev, ...erroredTouches }));
      }
      return result;
    },
    [pipeline, value],
  );

  const visibleErrors = useMemo<FieldErrorMap>(() => {
    if (!latestResult || latestResult.ok) return {};
    if (submitAttempted) return latestResult.errors;

    const filtered: FieldErrorMap = {};
    for (const [path, message] of Object.entries(latestResult.errors)) {
      if (touched[path]) {
        filtered[path] = message;
      }
    }
    return filtered;
  }, [latestResult, submitAttempted, touched]);

  const getError = useCallback(
    (path: string): string | undefined => visibleErrors[path],
    [visibleErrors],
  );

  const hasVisibleErrors = Object.keys(visibleErrors).length > 0;

  return {
    touch,
    submit,
    reset,
    clearPathPrefix,
    getError,
    visibleErrors,
    hasVisibleErrors,
    submitAttempted,
  };
}
