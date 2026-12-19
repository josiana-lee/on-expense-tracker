import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { db } from './db/db';
import { bootstrap } from './db/seed';
import { initAnalytics } from './lib/analytics';
import { isNative } from './lib/platform';
import './styles/base.css';

/* CSS로는 데스크톱 브라우저와 넓은 실기기를 구분할 방법이 없다. 폭만 보고
   판단하던 동안 펼친 폴더블이 개발용 폰 프레임을 그대로 받았다 — 네이티브
   앱이 화면 한가운데 그림자 달린 카드로 떠 있으면 덜 다듬어진 게 아니라
   고장 난 것으로 읽힌다. 렌더 전에 붙여야 첫 프레임부터 맞는다. */
if (isNative) document.documentElement.dataset.native = '';

const root = createRoot(document.getElementById('root')!);

function fatal(message: string) {
  root.render(
    <div
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        padding: 32,
        textAlign: 'center',
        fontFamily: 'Pretendard, system-ui, sans-serif',
      }}
    >
      <div style={{ fontSize: 17, fontWeight: 800 }}>앱을 열지 못했어</div>
      <div style={{ fontSize: 13, fontWeight: 600, color: '#8B9199', lineHeight: 1.6 }}>
        {message}
      </div>
      <button
        type="button"
        onClick={() => location.reload()}
        style={{
          marginTop: 8,
          border: 0,
          borderRadius: 14,
          padding: '12px 22px',
          background: '#7B87F5',
          color: '#fff',
          fontSize: 14,
          fontWeight: 800,
          fontFamily: 'inherit',
        }}
      >
        새로고침
      </button>
    </div>,
  );
}

/** Removes any service worker left over from a build that shipped one.
 *
 *  The app is packaged, so its assets already sit on the device and a worker
 *  buys nothing — but it costs something. Capacitor serves from
 *  https://localhost and the WebView's storage survives an app update, so a
 *  worker registered by one release keeps handing out that release's bundle
 *  to the next one. That is exactly how the back button looked broken here:
 *  new native code beside a cached bundle with no listener in it.
 *
 *  This cannot rescue an install that is already serving a stale bundle —
 *  that bundle does not contain this code. The generated self-destroying
 *  worker covers those, and this covers everything after. */
function dropServiceWorkers(): void {
  /* Skipped when the build deliberately shipped a worker. Without this the
     BUILD_PWA escape hatch was a dead promise — a web build would register a
     worker and then unregister it on the next load. */
  if (import.meta.env.VITE_BUILD_PWA === '1') return;
  if (!('serviceWorker' in navigator)) return;
  void navigator.serviceWorker
    .getRegistrations()
    .then((regs) => Promise.all(regs.map((r) => r.unregister())))
    .then(() => (typeof caches === 'undefined' ? [] : caches.keys()))
    .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
    .catch(() => {
      /* Storage may be unavailable; the app works either way. */
    });
}

dropServiceWorkers();

// A service worker that updates itself can leave an old tab holding the
// database open when a new one tries to upgrade it. Both directions need
// handling, or the app silently dies on a white screen.
db.on('versionchange', () => {
  db.close();
  fatal('앱이 업데이트됐어. 새로고침하면 이어서 쓸 수 있어.');
});

db.on('blocked', () => {
  fatal('다른 탭에서 앱이 열려 있어. 모두 닫고 새로고침해줘.');
});

bootstrap()
  .then(() => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    /* 화면을 먼저 띄우고 깨운다. 키가 없거나 사용자가 껐으면 아무것도 하지 않는다(lib/analytics.ts). */
    initAnalytics();
  })
  .catch((err: unknown) => {
    const name = err instanceof Error ? err.name : '';
    if (name === 'VersionError') {
      fatal('앱 버전이 맞지 않아. 새로고침해줘.');
    } else {
      console.error('bootstrap failed', err);
      fatal('저장소를 여는 데 실패했어. 브라우저의 시크릿 모드이거나 저장 공간이 부족할 수 있어.');
    }
  });
