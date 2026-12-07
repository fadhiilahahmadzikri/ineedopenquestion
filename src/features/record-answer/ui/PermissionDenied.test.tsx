import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PermissionDenied } from './PermissionDenied';

describe('PermissionDenied', () => {
  it('renders specific recovery instructions for denied, no-device, busy, insecure, and too-short', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <PermissionDenied locale="id-ID" reason="denied" onRetry={onRetry} />,
    );
    expect(screen.getByText('Akses mikrofon masih diblokir')).toBeInTheDocument();

    rerender(<PermissionDenied locale="id-ID" reason="no-device" onRetry={onRetry} />);
    expect(screen.getByText('Mikrofon tidak ditemukan')).toBeInTheDocument();

    rerender(<PermissionDenied locale="id-ID" reason="busy" onRetry={onRetry} />);
    expect(screen.getByText('Mikrofon sedang dipakai aplikasi lain')).toBeInTheDocument();

    rerender(<PermissionDenied locale="id-ID" reason="insecure" onRetry={onRetry} />);
    expect(screen.getByText('Halaman harus dibuka lewat HTTPS')).toBeInTheDocument();

    rerender(<PermissionDenied locale="id-ID" reason="too-short" onRetry={onRetry} />);
    expect(
      screen.getByText('Kami tidak mendengar apa pun. Silakan coba lagi.'),
    ).toBeInTheDocument();
  });
});
