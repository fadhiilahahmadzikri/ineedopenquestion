import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useStepSnackBar } from './use-step-snack-bar';

describe('useStepSnackBar', () => {
  it('tracks boundary guards and navigates prev/next across agnostic steps', () => {
    const steps = ['general', 'questions', 'advanced', 'destinations'] as const;
    const onStepChange = vi.fn();

    const { result, rerender } = renderHook(
      ({ activeStep }) => useStepSnackBar({ steps, activeStep, onStepChange }),
      { initialProps: { activeStep: 'general' as (typeof steps)[number] } },
    );

    expect(result.current.currentIndex).toBe(0);
    expect(result.current.totalSteps).toBe(4);
    expect(result.current.canGoPrev).toBe(false);
    expect(result.current.canGoNext).toBe(true);
    expect(result.current.nextStep).toBe('questions');

    act(() => {
      result.current.goPrev();
    });
    expect(onStepChange).not.toHaveBeenCalled();

    act(() => {
      result.current.goNext();
    });
    expect(onStepChange).toHaveBeenCalledWith('questions');

    rerender({ activeStep: 'destinations' });
    expect(result.current.canGoPrev).toBe(true);
    expect(result.current.canGoNext).toBe(false);
    expect(result.current.prevStep).toBe('advanced');

    act(() => {
      result.current.goPrev();
    });
    expect(onStepChange).toHaveBeenCalledWith('advanced');
  });
});
