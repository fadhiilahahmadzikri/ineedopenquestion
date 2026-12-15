import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const channelMock = {
  subscribe: vi.fn(),
  track: vi.fn().mockResolvedValue('ok'),
  untrack: vi.fn().mockResolvedValue('ok'),
};
const removeChannelSpy = vi.fn().mockResolvedValue('ok');
const channelFactorySpy = vi.fn().mockReturnValue(channelMock);

vi.mock('@/shared/api', () => ({
  createSupabaseBrowserClient: () => ({
    channel: channelFactorySpy,
    removeChannel: removeChannelSpy,
  }),
}));

import { useInterviewPresence } from '../model/use-interview-presence';
import { summarizePresenceState } from './AdminLivePresenceProvider';
import { LiveSessionStatusBadge } from './LiveSessionStatusBadge';

function RespondentHarness({
  tenantId,
  presenceKey,
  interviewId,
}: {
  tenantId: string;
  presenceKey: string;
  interviewId: string;
}) {
  useInterviewPresence({ tenantId, presenceKey, interviewId });
  return <div>running</div>;
}

describe('WebSocket session presence helpers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('aggregates liveKeys and unique interview active counts cleanly from presence state', () => {
    const summary = summarizePresenceState({
      k1: [{ interviewId: 'i1' }, { interviewId: 'i1' }],
      k2: [{ interviewId: 'i1' }],
      k3: [{ interviewId: 'i2' }],
      emptyKey: [],
    });

    expect(summary.liveKeys).toEqual(new Set(['k1', 'k2', 'k3']));
    expect(summary.liveCountByInterviewId).toEqual({ i1: 2, i2: 1 });
    expect(summary.liveKeysByInterviewId).toEqual({ i1: ['k1', 'k2'], i2: ['k3'] });
  });

  it('tracks respondent presence via WebSocket on SUBSCRIBED with enabled=false and untracks on pagehide', () => {
    let subscribeCb: ((status: string) => void) | undefined;
    channelMock.subscribe.mockImplementation((cb: (status: string) => void) => {
      subscribeCb = cb;
      return channelMock;
    });

    const { unmount } = render(
      <RespondentHarness
        tenantId="org_123"
        presenceKey="deadbeef0011223344556677"
        interviewId="i-1"
      />,
    );

    expect(channelFactorySpy).toHaveBeenCalledWith('presence:tenant:org_123', {
      config: { presence: { key: 'deadbeef0011223344556677', enabled: false } },
    });

    subscribeCb?.('SUBSCRIBED');
    expect(channelMock.track).toHaveBeenCalledWith({ interviewId: 'i-1' });

    window.dispatchEvent(new Event('pagehide'));
    expect(channelMock.untrack).toHaveBeenCalledTimes(1);
    expect(removeChannelSpy).toHaveBeenCalledTimes(1);

    unmount();
  });

  it('renders Belum selesai outside provider when status is in_progress without live socket', () => {
    render(<LiveSessionStatusBadge status="in_progress" presenceKey="k1" />);
    expect(screen.getByText('Belum selesai')).toBeInTheDocument();
  });
});
