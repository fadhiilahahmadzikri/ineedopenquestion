import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_ROUTES, DASHBOARD_DITHER_CONFIG } from '@/shared/config';
import { TooltipProvider } from '@/shared/ui/tooltip';
import {
  DEFAULT_DASHBOARD_DITHER_CONFIG,
  resetDashboardDitherConfig,
} from '../model/background-config-storage';
import { AdminSettingsConsole } from './AdminSettingsConsole';
import { DashboardDitherLayer } from './DashboardDitherLayer';

vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: 'dark' }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

function installMockCanvas2D(): void {
  const mockCtx = {
    globalAlpha: 1,
    fillStyle: '#000000',
    save: vi.fn(),
    restore: vi.fn(),
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
  } as unknown as CanvasRenderingContext2D;

  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => mockCtx);
}

function installMockDitherApiFetch(): ReturnType<typeof vi.fn> {
  let stored = { ...DEFAULT_DASHBOARD_DITHER_CONFIG };
  const mockFetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === 'PATCH' && typeof init.body === 'string') {
      const parsed = JSON.parse(init.body) as { config?: typeof stored };
      if (parsed.config) {
        stored = { ...stored, ...parsed.config };
      }
    }
    return new Response(
      JSON.stringify({ config: stored, updatedAt: '2026-12-12T10:00:00.000Z' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  });
  vi.stubGlobal('fetch', mockFetch);
  return mockFetch;
}

describe('AdminSettingsConsole, DitherStudioWorkspace, and DashboardDitherLayer', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    resetDashboardDitherConfig();
    installMockCanvas2D();
  });

  it('toggles dashboard dither state and saves selected texture + custom OKLCH palette via Bento Studio', async () => {
    const user = userEvent.setup();
    const fetchMock = installMockDitherApiFetch();

    render(
      <TooltipProvider>
        <AdminSettingsConsole />
      </TooltipProvider>,
    );

    expect(screen.getByText('Ubah Background Body')).toBeInTheDocument();

    const toggleSwitch = screen.getByRole('switch', {
      name: /aktifkan latar belakang dithering dashboard/i,
    });
    await user.click(toggleSwitch);
    expect(fetchMock).toHaveBeenCalledWith(
      API_ROUTES.ADMIN_SETTINGS_DITHER,
      expect.objectContaining({ method: 'PATCH' }),
    );
    expect(window.localStorage.getItem(DASHBOARD_DITHER_CONFIG.STORAGE_KEY)).toContain(
      '"enabled":false',
    );

    await user.click(screen.getByRole('button', { name: /buka studio tekstur/i }));

    expect(await screen.findByText('Studio Tekstur Latar Belakang')).toBeInTheDocument();
    expect(screen.getByText('50 / 50 pola')).toBeInTheDocument();

    // Ensure no raw HTML range sliders are used inside the inspector
    expect(document.querySelectorAll('input[type="range"]')).toHaveLength(0);

    const searchInput = screen.getByRole('textbox', { name: /cari pola tekstur dithering/i });
    await user.type(searchInput, 'Aurora');
    expect(screen.getByText('1 / 50 pola')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /26\. aurora matrix/i }));
    await user.click(screen.getByRole('button', { name: /^OKLCH$/i }));

    const colorInput = screen.getByLabelText(/color picker srgb ke oklch/i);
    fireEvent.change(colorInput, { target: { value: '#14b8a6' } });

    await user.click(screen.getByRole('switch', { name: /aktifkan di body dashboard/i }));
    await user.click(screen.getByRole('button', { name: /simpan & terapkan/i }));

    const storedRaw = window.localStorage.getItem(DASHBOARD_DITHER_CONFIG.STORAGE_KEY);
    expect(storedRaw).not.toBeNull();
    const parsed = JSON.parse(storedRaw!);
    expect(parsed.textureId).toBe('aurora-soft-matrix');
    expect(parsed.colorSource).toBe('custom');
    expect(parsed.enabled).toBe(true);
  });

  it('mounts DashboardDitherLayer canvas when enabled and unmounts when disabled', () => {
    const { container, rerender } = render(
      <TooltipProvider>
        <DashboardDitherLayer />
      </TooltipProvider>,
    );

    expect(container.querySelector('canvas')).not.toBeNull();

    act(() => {
      resetDashboardDitherConfig();
      window.localStorage.setItem(
        DASHBOARD_DITHER_CONFIG.STORAGE_KEY,
        JSON.stringify({ enabled: false }),
      );
      window.dispatchEvent(new CustomEvent(DASHBOARD_DITHER_CONFIG.CHANGE_EVENT));
    });

    rerender(
      <TooltipProvider>
        <DashboardDitherLayer />
      </TooltipProvider>,
    );

    expect(container.querySelector('canvas')).toBeNull();
  });
});
