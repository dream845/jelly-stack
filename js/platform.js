// 브라우저와 휴대폰 앱의 차이를 한곳에 모은다
import { Capacitor, registerPlugin, SystemBars } from './vendor/capacitor.js';
import { indexedDbAdapter } from './store/indexeddb.js';
import { sqliteAdapter } from './store/sqlite.js';

export const native = Capacitor.isNativePlatform();
const bridge = native ? registerPlugin('JellyNative') : null, system = native ? registerPlugin('App') : null;
const ua = navigator.userAgent;
export const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const android = /Android/.test(ua);
/** 홈 화면 추가가 잘 안 되는 브라우저(카카오톡 같은 앱 속 브라우저, 아이폰의 사파리 아닌 브라우저) */
export const otherBrowser = /KAKAOTALK|NAVER\(|Instagram|FBAN|FB_IAB|Line\/|; wv\)/.test(ua) || (ios && /CriOS|FxiOS|EdgiOS/.test(ua));
const touch = matchMedia('(pointer: coarse)').matches;

export const openAdapter = () => !native ? indexedDbAdapter() : sqliteAdapter({
  query: async sql => (await bridge.query({ sql })).rows,
  batch: steps => bridge.batch({ steps })
});

/** 홈 화면 아이콘으로 열었는지 */
export const installed = () => native || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
/** 홈 화면에 추가하라고 안내할 만한 곳인지(휴대폰 브라우저) */
export const canInstall = () => !installed() && (ios || android);

// 안드로이드 크롬은 '설치' 창을 직접 띄울 수 있다
let installEvent = null;
const installWatchers = new Set();
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; installWatchers.forEach(f => f()); });
addEventListener('appinstalled', () => { installEvent = null; installWatchers.forEach(f => f()); });
export const installReady = () => !!installEvent;
export const onInstallChange = f => installWatchers.add(f);
export async function install() {
  const e = installEvent;
  if (!e) return false;
  installEvent = null;
  await e.prompt();
  return (await e.userChoice).outcome === 'accepted';
}

/** 인터넷 없이도 열리게 한다. npm run web으로 만든 곳에만 sw.js가 있다. */
export function keepOffline() {
  if (native || !('serviceWorker' in navigator) || !document.querySelector('meta[name=jelly-offline]')) return;
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

/** 파일로 저장한다. 사용자가 취소하면 false. */
export async function saveFile(name, text) {
  if (native) return (await bridge.saveFile({ name, text })).saved;
  // 휴대폰 브라우저는 내려받기 대신 공유 창에서 '파일에 저장'을 고르는 편이 확실하다
  const file = new File([text], name, { type: 'application/json' });
  if (touch && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; throw e; }
  }
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}

/** 휴대폰 위아래 막대의 글자색을 배경에 맞춘다 */
export function matchBars(dark) { if (native) SystemBars.setStyle({ style: dark ? 'DARK' : 'LIGHT' }).catch(console.error); }

/** 휴대폰의 뒤로 가기. run이 false를 돌려주면 앱을 뒤로 보낸다. */
export function onBack(run) { system?.addListener('backButton', () => { if (run() === false) system.minimizeApp(); }); }
