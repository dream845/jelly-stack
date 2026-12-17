// 꾸미기: 배경, 포인트 색, 소리와 움직임
import { THEMES, POINTS } from '../data/themes.js';
import { esc } from '../ui/dom.js';
import { routineIcon, ringSvg, ringColors, line, squish, wobble } from '../ui/jelly.js';
import { sound } from '../ui/sound.js';

const TOGGLES = [['sound', '효과음', '젤리를 누르거나 쌓을 때'], ['move', '살랑살랑 움직임', '가만히 있을 때의 흔들림과 반짝임'], ['buzz', '진동', '누를 때 손끝에 톡']];
const sample = store => store.data.routines.filter(r => r.kind === 'good' && !r.archived).slice(0, 2);

export const theme = {
  nav: 'manage',
  view({ store }) {
    const s = store.data.settings;
    const dots = (act, all, on, col) => `<div class="dots">${Object.entries(all).map(([k, o]) => `<button type="button" class="dot" data-act="${act}" data-arg="${k}" aria-pressed="${k === on}"><i style="background:${col(o)};--edge:var(--line)"></i>${o.name}</button>`).join('')}</div>`;
    return `
<header class="top back"><a class="ib" href="#/manage" aria-label="뒤로">${line.back()}</a><h1>꾸미기</h1></header>
<section id="stage" style="flex:none;position:relative;height:190px"><svg class="plate" aria-hidden="true" width="330" height="70" viewBox="0 0 330 70"><ellipse cx="165" cy="39" rx="158" ry="27" fill="var(--plate)"/><ellipse cx="165" cy="29" rx="158" ry="27" fill="#fff"/></svg>
${sample(store).map((r, i) => { const w = 264 - i * 11, c = ringColors(r); return `<button type="button" class="ring" data-act="ring" data-arg="${i}" aria-label="${esc(r.short)} 눌러보기" style="left:50%;margin-left:${-w / 2}px;bottom:${28 + i * 51}px;width:${w}px;color:${c.text}"><span class="wob" style="animation-delay:${-i * .35}s">${ringSvg(w, c, -i * .35)}<span class="lab" style="bottom:15px">${routineIcon(r, 26)}${esc(r.short)}</span></span></button>`; }).join('')}</section>
<section class="scroll form" style="padding-top:4px"><h2>배경</h2>${dots('theme', THEMES, s.theme, o => o.vars.bg)}<h2>포인트 색</h2>${dots('point', POINTS, s.point, o => o.colors[1])}
<div style="margin-top:8px">${TOGGLES.map(([k, n, t]) => `<button type="button" class="set" data-act="flip" data-arg="${k}" aria-pressed="${s[k]}"><span><b>${n}</b><span class="sub small" style="display:block">${t}</span></span><span class="switch"></span></button>`).join('')}</div></section>`;
  },
  actions: {
    theme(app, theme) { app.store.set({ theme }); app.applyLook(); app.render(); },
    point(app, point) { app.store.set({ point }); app.applyLook(); app.render(); },
    flip(app, k) { app.store.set({ [k]: !app.store.data.settings[k] }); app.applyLook(); app.render(); if (k !== 'move' && app.store.data.settings[k]) sound.tap(3, true); },
    ring(app, i) { i = Number(i); sound.tap(i + 2, true); document.querySelectorAll('#stage .ring').forEach((el, j) => i === j ? squish(el) : wobble(el, 45)); }
  }
};
