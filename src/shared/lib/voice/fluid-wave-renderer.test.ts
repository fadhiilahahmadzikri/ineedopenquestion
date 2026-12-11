import { describe, expect, it, vi } from 'vitest';
import { AmbientAudioSource } from './ambient-audio-source';
import { FluidWaveRenderer, computeFluidCanvasSize } from './fluid-wave-renderer';

describe('computeFluidCanvasSize', () => {
  it('caps large desktop hero dimensions proportionally within pixel budget', () => {
    const hero = computeFluidCanvasSize(1480, 426, 460, 170, 200, 80);
    expect(hero.width).toBeLessThanOrEqual(460);
    expect(hero.height).toBeLessThanOrEqual(170);
    expect(hero.width * hero.height).toBeLessThanOrEqual(78200);
    expect(hero.width / hero.height).toBeCloseTo(1480 / 426, 1);
  });

  it('caps mobile respondent footer and audio cover squares cleanly', () => {
    const mobileFooter = computeFluidCanvasSize(390, 250, 460, 170, 200, 80);
    expect(mobileFooter.width).toBeLessThanOrEqual(460);
    expect(mobileFooter.height).toBeLessThanOrEqual(170);

    const cover = computeFluidCanvasSize(128, 112, 96, 96, 48, 48);
    expect(cover).toEqual({ width: 96, height: 84 });
  });
});

describe('FluidWaveRenderer tones', () => {
  function captureBackdropStops(tone: 'cobalt' | 'obsidian') {
    const stopColors: string[] = [];
    const mockGrad = {
      addColorStop: vi.fn((_offset: number, color: string) => {
        stopColors.push(color);
      }),
    };
    const mockCtx = {
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      bezierCurveTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      arc: vi.fn(),
      createLinearGradient: vi.fn(() => mockGrad),
      createRadialGradient: vi.fn(() => mockGrad),
      fillStyle: '',
      globalCompositeOperation: 'source-over',
    } as unknown as CanvasRenderingContext2D;

    const renderer = new FluidWaveRenderer(8, 4);
    renderer.renderFrame(mockCtx, 96, 84, 0.016, 1.0, new AmbientAudioSource(), {
      withBackdrop: true,
      disableCpuBlur: true,
      tone,
    });
    return stopColors;
  }

  it('renders bright cobalt gradient by default and switches to dark obsidian monochrome when tone="obsidian"', () => {
    const cobaltStops = captureBackdropStops('cobalt');
    const obsidianStops = captureBackdropStops('obsidian');

    expect(cobaltStops.slice(0, 4)).toEqual(['#4f63f6', '#2840ec', '#1a2ee8', '#3e7bfa']);
    expect(obsidianStops.slice(0, 4)).toEqual(['#090b10', '#0c1018', '#111827', '#080a0f']);
  });
});
