import * as amplitude from '@amplitude/analytics-browser';
import { PRESET_CATEGORIES } from '../data/categories';
import { APP_INFO } from '../data/appInfo';

/** 사용 통계(Amplitude).
 *
 *  무엇을 알고 싶은가: 설치한 사람이 첫 기록까지 가는지, 다음 날 다시 와서 또 적는지. 그 두 가지를 보려고 붙였다.
 *  그래서 보내는 것은 "어떤 일이 일어났다"는 사건 이름과 몇 가지 분류 값뿐이다.
 *
 *  **절대 보내지 않는 것:** 금액, 메모, 세부항목 이름, 결제수단·카드·계좌 이름, 사용자가 만든 카테고리 이름,
 *  백업 파일 내용, 앱의 deviceId(백업에 실려 다니는 값이라 Amplitude가 따로 만든 임의 ID를 쓴다). 이 앱은
 *  "기록은 내 폰에만"을 약속하고 있고, 개인정보처리방침과 Play 데이터 보안 양식이 그 약속을 적고 있다. 여기에
 *  속성을 하나 더할 때는 그 문서들과 맞는지 먼저 본다 — docs/privacy-policy.md 제6조.
 *
 *  자동 수집(클릭, 화면 주소, 폼 입력, 네트워크 요청 등)은 모두 끈다. 원격 설정도 받지 않는다 — 대시보드에서
 *  누군가 자동 수집을 켜면 앱이 모르는 사이에 화면 내용이 나갈 수 있어서다. IP도 보내지 않는다.
 *
 *  키(VITE_AMPLITUDE_API_KEY)가 없는 빌드, 사용자가 설정에서 끈 경우에는 아무것도 하지 않는다. */

const OPT_OUT_KEY = 'onon.analytics.optOut';

type EventMap = {
  /** 앱이 열릴 때마다 한 번. 첫 실행 여부는 Amplitude가 "New User"로 안다. */
  'App Opened': Record<string, never>;
  /** 새 기록 저장. 고치기는 세지 않는다. */
  'Entry Saved': {
    /** 기본 카테고리면 그 키(food, cafe…), 직접 만든 카테고리면 'custom' — 이름은 보내지 않는다. */
    category: string;
    installment: boolean;
    has_memo: boolean;
    /** 입력 탭의 큰 키패드인지, 달력 등에서 연 입력 시트인지. */
    source: 'input' | 'sheet';
  };
  'Tab Viewed': { tab: string };
  'Backup Exported': { method: 'file' | 'email' };
  'CSV Exported': Record<string, never>;
  'Fx Lookup Changed': { enabled: boolean };
  'Analytics Changed': { enabled: boolean };
  'Review Prompt Shown': Record<string, never>;
};

const PRESET_KEYS = new Set(PRESET_CATEGORIES.map((p) => p.key));

/** 카테고리 id를 보내도 되는 값으로. 기본 카테고리는 id가 프리셋 키 그대로라 그것을, 나머지는 'custom'. */
export function categoryLabel(categoryId: string): string {
  return PRESET_KEYS.has(categoryId) ? categoryId : 'custom';
}

type Client = Pick<typeof amplitude, 'init' | 'track' | 'setOptOut'>;

let client: Client = amplitude;
let started = false;

function readOptOut(): boolean {
  try {
    return globalThis.localStorage?.getItem(OPT_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

const listeners = new Set<() => void>();

/** 사용자가 사용 통계를 허용했는가(기본은 허용, 설정에서 끌 수 있다). */
export function isAnalyticsEnabled(): boolean {
  return !readOptOut();
}

export function subscribeAnalyticsEnabled(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function apiKey(): string {
  return (import.meta.env.VITE_AMPLITUDE_API_KEY as string | undefined)?.trim() ?? '';
}

/** 앱 시작 때 한 번. 키가 없거나 사용자가 껐으면 SDK를 깨우지 않는다. */
export function initAnalytics(): void {
  if (started || !apiKey() || readOptOut()) return;
  started = true;
  client.init(apiKey(), {
    appVersion: APP_INFO.version,
    autocapture: false,
    fetchRemoteConfig: false,
    enableDiagnostics: false,
    trackingOptions: { ipAddress: false, language: true, platform: true },
    /* 웹뷰는 앱을 내리면 곧 멈춘다. 모아 두었다 보내다 끊기면 다음 실행 때 다시 보낸다(로컬 저장). */
    flushIntervalMillis: 5000,
  });
  track('App Opened', {});
}

export function track<K extends keyof EventMap>(name: K, props: EventMap[K]): void {
  if (!started || readOptOut()) return;
  try {
    client.track(name, props);
  } catch {
    /* 통계가 앱을 멈추게 해서는 안 된다. */
  }
}

/** 설정의 "사용 통계 보내기" 스위치. 끄면 그 순간부터 보내지 않고, 쌓여 있던 것도 버린다. */
export function setAnalyticsEnabled(enabled: boolean): void {
  try {
    if (enabled) globalThis.localStorage?.removeItem(OPT_OUT_KEY);
    else globalThis.localStorage?.setItem(OPT_OUT_KEY, '1');
  } catch {
    /* 저장소를 못 쓰면 이번 실행에서만 따른다. */
  }
  if (enabled) {
    if (started) client.setOptOut(false);
    else initAnalytics();
    track('Analytics Changed', { enabled: true });
  } else if (started) {
    /* 끈다는 사실조차 보내지 않는다. 끈 사람에게 "마지막 한 건"은 약속을 어기는 것이다. */
    client.setOptOut(true);
  }
  listeners.forEach((fn) => fn());
}

export function setAnalyticsClientForTest(c: Client | null): void {
  client = c ?? amplitude;
  started = false;
}
