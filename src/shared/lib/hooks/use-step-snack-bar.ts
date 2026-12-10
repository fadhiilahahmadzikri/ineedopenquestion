import { useCallback } from 'react';

export interface UseStepSnackBarOptions<T extends string> {
  steps: readonly T[];
  activeStep: T;
  onStepChange: (nextStep: T) => void;
}

export interface StepSnackBarController<T extends string> {
  currentIndex: number;
  totalSteps: number;
  canGoPrev: boolean;
  canGoNext: boolean;
  prevStep: T | null;
  nextStep: T | null;
  goPrev: () => void;
  goNext: () => void;
}

/**
 * Agnostic step controller linking any ordered section list to SnackBar prev/next actions.
 */
export function useStepSnackBar<T extends string>({
  steps,
  activeStep,
  onStepChange,
}: UseStepSnackBarOptions<T>): StepSnackBarController<T> {
  const rawIndex = steps.indexOf(activeStep);
  const currentIndex = rawIndex >= 0 ? rawIndex : 0;
  const totalSteps = steps.length;
  const canGoPrev = currentIndex > 0;
  const canGoNext = totalSteps > 0 && currentIndex < totalSteps - 1;
  const prevStep = canGoPrev ? (steps[currentIndex - 1] ?? null) : null;
  const nextStep = canGoNext ? (steps[currentIndex + 1] ?? null) : null;

  const goPrev = useCallback(() => {
    if (prevStep !== null) {
      onStepChange(prevStep);
    }
  }, [onStepChange, prevStep]);

  const goNext = useCallback(() => {
    if (nextStep !== null) {
      onStepChange(nextStep);
    }
  }, [nextStep, onStepChange]);

  return {
    currentIndex,
    totalSteps,
    canGoPrev,
    canGoNext,
    prevStep,
    nextStep,
    goPrev,
    goNext,
  };
}
