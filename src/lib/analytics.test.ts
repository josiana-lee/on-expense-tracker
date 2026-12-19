import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  categoryLabel,
  initAnalytics,
  isAnalyticsEnabled,
  setAnalyticsClientForTest,
  setAnalyticsEnabled,
  track,
} from './analytics';

function fakeClient() {
  return {
    init: vi.fn(),
    track: vi.fn(),
    setOptOut: vi.fn(),
  };
}

describe('analytics', () => {
  let c: ReturnType<typeof fakeClient>;

  beforeEach(() => {
    localStorage.clear();
    c = fakeClient();
    setAnalyticsClientForTest(c as never);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    setAnalyticsClientForTest(null);
  });

  it('키가 없는 빌드에서는 SDK를 깨우지도, 보내지도 않는다', () => {
    vi.stubEnv('VITE_AMPLITUDE_API_KEY', '');
    initAnalytics();
    track('Tab Viewed', { tab: 'calendar' });
    expect(c.init).not.toHaveBeenCalled();
    expect(c.track).not.toHaveBeenCalled();
  });

  it('키가 있으면 자동 수집과 IP를 끈 채로 시작하고 App Opened를 보낸다', () => {
    vi.stubEnv('VITE_AMPLITUDE_API_KEY', 'k');
    initAnalytics();
    expect(c.init).toHaveBeenCalledTimes(1);
    const opts = c.init.mock.calls[0][1];
    expect(opts.autocapture).toBe(false);
    expect(opts.fetchRemoteConfig).toBe(false);
    expect(opts.trackingOptions.ipAddress).toBe(false);
    expect(c.track).toHaveBeenCalledWith('App Opened', {});
  });

  it('사용자가 끈 기기에서는 시작하지 않는다', () => {
    vi.stubEnv('VITE_AMPLITUDE_API_KEY', 'k');
    setAnalyticsEnabled(false);
    initAnalytics();
    track('CSV Exported', {});
    expect(isAnalyticsEnabled()).toBe(false);
    expect(c.init).not.toHaveBeenCalled();
    expect(c.track).not.toHaveBeenCalled();
  });

  it('쓰는 도중에 끄면 끈다는 사실도 보내지 않고 멈춘다', () => {
    vi.stubEnv('VITE_AMPLITUDE_API_KEY', 'k');
    initAnalytics();
    c.track.mockClear();
    setAnalyticsEnabled(false);
    track('CSV Exported', {});
    expect(c.setOptOut).toHaveBeenCalledWith(true);
    expect(c.track).not.toHaveBeenCalled();
  });

  it('다시 켜면 그때 시작한다', () => {
    vi.stubEnv('VITE_AMPLITUDE_API_KEY', 'k');
    setAnalyticsEnabled(false);
    setAnalyticsEnabled(true);
    expect(c.init).toHaveBeenCalledTimes(1);
    expect(c.track).toHaveBeenCalledWith('Analytics Changed', { enabled: true });
  });

  it('직접 만든 카테고리는 이름 대신 custom으로만 보낸다', () => {
    expect(categoryLabel('0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b')).toBe('custom');
  });
});
