import { useSyncExternalStore } from 'react';
import { isAnalyticsEnabled, subscribeAnalyticsEnabled } from '../lib/analytics';

/** 설정의 "사용 통계 보내기" 스위치가 읽는 값. 기기 설정이라 백업에 실리지 않는다(lib/analytics.ts). */
export function useAnalyticsEnabled(): boolean {
  return useSyncExternalStore(subscribeAnalyticsEnabled, isAnalyticsEnabled, isAnalyticsEnabled);
}
