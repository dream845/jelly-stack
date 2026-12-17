// 앱의 시작점: 저장소를 열고, 주소에 맞는 화면을 그리고, 누르기를 화면에 전달한다
import { Store } from './store/store.js';
import { native, openAdapter, matchBars, onBack, keepOffline, onInstallChange } from './platform.js';
import { memoryAdapter } from './store/memory.js';
import { THEMES, POINTS } from './data/themes.js';
import { morph, esc } from './ui/dom.js';
import { icon, HONEY, PALE } from './ui/jelly.js';
import { prefs } from './ui/sound.js';
import { home } from './screens/home.js';
import { calendar } from './screens/calendar.js';
import { trend } from './screens/trend.js';
import { manage, archive } from './screens/manage.js';
import { edit } from './screens/edit.js';
import { theme } from './screens/theme.js';
import { guide } from './screens/guide.js';

const SCREENS = { home, all: home, day: calendar, stats: trend, manage, archive, edit, theme, guide };
const NAV = [['home', '오늘', 'home'], ['day', '달력', 'cal'], ['stats', '추이', 'chart'], ['manage', '관리', 'set']];
const root = document.getElementById('app');
let asking = null, message = '', timer = 0, seenDay = '', moves = 0;

const parse = () => { const [name, arg] = location.hash.replace(/^#\/?/, '').split('/'); return { name: Object.hasOwn(SCREENS, name) ? name : 'home', arg: arg && decodeURIComponent(arg) }; };
const screen = () => SCREENS[app.route.name];

const app = {
  store: null, route: parse(),
  render() {
    const s = screen();
    const nav = s.nav ? `<nav class="nav" data-key="nav">${NAV.map(([to, label, ic]) => { const on = to === s.nav; return `<a href="#/${to}" ${on ? 'aria-current="page"' : ''}>${icon(ic, 32, { colors: on ? HONEY : PALE, face: on })}${label}</a>`; }).join('')}</nav>` : '';
    const dialog = asking ? `<div class="sheet" data-key="ask" style="z-index:8"><button type="button" class="dim" data-act="askNo" aria-label="취소"></button><div class="panel ask" role="alertdialog" aria-label="${esc(asking.title)}"><h2>${esc(asking.title)}</h2><p class="sub" style="white-space:pre-line">${esc(asking.body)}</p><div class="pair"><button type="button" class="btn" data-act="askNo">취소</button><button type="button" class="btn main" data-act="askYes">${esc(asking.ok)}</button></div></div></div>` : '';
    morph(root, `<main data-key="${app.route.name === 'all' ? 'home' : app.route.name}" style="display:contents">${s.view(app)}</main>${nav}${dialog}${message ? `<div class="toast" data-key="toast" role="status">${esc(message)}</div>` : ''}`);
    s.after?.(app);
  },
  go(to, replace) { replace ? location.replace('#/' + to) : location.assign('#/' + to); },
  /** 앱 안에서 왔으면 이전 화면으로, 아니면 fallback으로 */
  back(fallback) { moves > 0 ? history.back() : app.go(fallback, true); },
  toast(text) { message = text; clearTimeout(timer); timer = setTimeout(() => { message = ''; app.render(); }, 2600); app.render(); },
  ask(o) { asking = o; app.render(); root.querySelector('[data-act=askYes]')?.focus(); },
  applyLook() {
    const s = app.store.data.settings, el = document.documentElement, t = THEMES[s.theme].vars;
    for (const k in t) el.style.setProperty('--' + k, t[k]);
    POINTS[s.point].colors.forEach((c, i) => el.style.setProperty('--p' + (i + 1), c));
    el.toggleAttribute('data-still', !s.move);
    el.toggleAttribute('data-dark', s.theme === 'night');
    el.style.colorScheme = s.theme === 'night' ? 'dark' : 'light';
    document.querySelector('meta[name=theme-color]').content = t.bg;
    matchBars(s.theme === 'night');
    Object.assign(prefs, { sound: s.sound, buzz: s.buzz });
  }
};

const common = {
  askNo() { asking = null; app.render(); },
  askYes() { const { run } = asking; asking = null; app.render(); run(); }
};

root.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const { act, arg } = el.dataset;
  (common[act] || screen().actions?.[act])?.(app, arg, el);
});
root.addEventListener('input', e => { const k = e.target.dataset.input; if (k) screen().inputs?.[k]?.(app, e.target.value); });
root.addEventListener('change', e => { const k = e.target.dataset.change; if (k) screen().changes?.[k]?.(app, e.target.value); });
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (asking) common.askNo(); else if (app.route.name === 'all') app.go('home', true); });

addEventListener('hashchange', () => {
  const from = screen();
  app.route = parse();
  moves += 1;
  asking = null;
  if (from !== screen()) from.leave?.(app);
  if (from !== screen() || app.route.name === 'edit') screen().enter?.(app);
  app.render();
});
addEventListener('resize', () => app.store?.data && app.render());
onInstallChange(() => app.store?.data && app.render());

onBack(() => {
  const { name } = app.route;
  if (asking) return common.askNo();
  if (name === 'home') return false;
  if (name === 'edit') return edit.actions.back(app);
  if (name === 'guide') return guide.back(app);
  app.go(name === 'archive' || name === 'theme' ? 'manage' : 'home', true);
});

// 다른 창에서 바꾼 내용과 날짜가 바뀐 것을 다시 볼 때 반영한다
async function refresh() {
  if (document.hidden || !app.store?.data) return;
  await app.store.reload();
  seenDay = app.store.day;
  if (app.route.name !== 'edit') { if (app.route.name === 'day') screen().enter(app); app.applyLook(); app.render(); }
}
document.addEventListener('visibilitychange', () => refresh().catch(e => app.toast(e.message)));
setInterval(() => { if (app.store?.data && app.store.day !== seenDay) refresh().catch(() => {}); }, 30000);

const opts = { onError: e => { console.error(e); app.toast('저장하지 못했어요. 다시 시도해 주세요'); } };
try {
  let adapter, broken = false;
  try { adapter = await openAdapter(); } catch (e) {
    // 휴대폰에서는 임시 저장소로 넘어가지 않는다. 기록이 사라지는 줄 모르고 쓰게 되기 때문이다.
    if (native) throw e;
    console.error(e); adapter = memoryAdapter(); broken = true; }
  app.store = new Store(adapter, opts);
  await app.store.open();
  seenDay = app.store.day;
  // 처음 여는 사람에게는 안내부터 보여준다
  if (!app.store.data.settings.guided && app.route.name !== 'guide') { history.replaceState(null, '', '#/guide'); app.route = parse(); }
  navigator.storage?.persist?.();
  keepOffline();
  app.applyLook();
  screen().enter?.(app);
  app.render();
  if (broken) app.toast('이 브라우저에서는 저장할 수 없어, 닫으면 기록이 사라져요');
} catch (e) {
  console.error(e);
  root.innerHTML = `<div style="margin:auto;padding:32px;text-align:center"><h1>기록을 열지 못했어요</h1><p class="sub" style="margin-top:8px">${esc(e.message)}</p></div>`;
}
