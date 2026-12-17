// 젤리 그림: 고리와 아이콘
import { ICONS } from '../data/icons.js';
import { FLAVORS, BAD_COLORS } from '../data/flavors.js';

export const HONEY = ['var(--p1)', 'var(--p2)', 'var(--p3)'], PALE = ['var(--nav-a)', 'var(--nav-b)', 'var(--field)'];

/** 루틴의 색. 맛을 고르지 않았으면 아이콘 본래 색을 쓴다. */
export const colorsOf = r => r.kind === 'bad' ? BAD_COLORS : r.flavor ? FLAVORS[r.flavor].colors : ICONS[r.icon].colors;

export function icon(key, size, { colors = ICONS[key].colors, good = true, face = true } = {}) {
  const g = ICONS[key], [a, b, c] = colors, line = `stroke="${c}" stroke-width="2.8" stroke-linejoin="round"`;
  const blush = good ? '#ff5f6d' : '#6d5a94', mouth = good ? 'M-3 5.5Q0 8.5 3 5.5' : 'M-3.2 7.5Q0 4.5 3.2 7.5';
  const back = g.back ? `<path d="${g.back}" fill="${g.backFill === 'mid' ? b : g.backFill || a}" ${line}/>` : '';
  const over = g.over ? `<path d="${g.over}" fill="${g.overFill || a}" ${line}/>` : '';
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 64 64" overflow="visible">${back}<path d="${g.body}" fill="${b}" ${line}/><path d="${g.body}" fill="${a}" transform="translate(4 2.6) scale(.86)"/>${over}<path d="${g.gloss}" fill="none" stroke="#fff" stroke-width="4.2" stroke-linecap="round" opacity=".9"/>${face
    ? `<g transform="translate(${g.face[0]} ${g.face[1]})"><ellipse cx="-11.5" cy="5" rx="3.4" ry="2.2" fill="${blush}" opacity=".4"/><ellipse cx="11.5" cy="5" rx="3.4" ry="2.2" fill="${blush}" opacity=".4"/><circle class="eye" cx="-7" r="2.7" fill="#3b2319"/><circle class="eye" cx="7" r="2.7" fill="#3b2319"/><path d="${mouth}" fill="none" stroke="#3b2319" stroke-width="2" stroke-linecap="round"/></g>` : ''}</svg>`;
}
export const routineIcon = (r, size) => icon(r.icon, size, { colors: colorsOf(r), good: r.kind === 'good' });

const light = hex => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
/** 고리의 몸통색, 외곽선, 글자색, 지나가는 빛의 색 */
export function ringColors(r) {
  if (r.kind === 'bad') return { body: '#5d5568', edge: '#1d1826', text: '#ffffff', glow: '#a58fd6' };
  const [, body, edge] = colorsOf(r), l = light(body), dark = '#1f1230';
  return { body, edge, text: (l + .05) / (light(dark) + .05) >= 1.05 / (l + .05) ? dark : '#ffffff', glow: '#fff6b0' };
}

// 고리 윤곽은 폭에 따라서만 달라지므로 한 번 계산해 둔다
const shapes = new Map();
function shape(w) {
  if (shapes.has(w)) return shapes.get(w);
  const P = Math.PI, t = 33, e = 11, a = w / 2 - t, cx = w / 2, f = v => v.toFixed(1);
  const pt = (g, k) => { const x = Math.cos(g), y = Math.sin(g), l = Math.hypot(a * x, e * y); return [cx + a * a * x / l + k * x, 44 + e * e * y / l + k * y]; };
  const arc = (p, q, k, d = 0) => Array.from({ length: 121 }, (_, i) => { const v = pt(p + (q - p) * i / 120, k); return f(v[0]) + ' ' + f(v[1] + d); }).join('L');
  const s = {
    outline: 'M' + arc(0, 2 * P, t) + 'Z', core: 'M' + arc(0, P, t * .62) + 'L' + arc(P, 0, t * .1, -6) + 'Z',
    glow: 'M' + arc(.25, P - .25, t - 4) + 'L' + arc(P - .25, .25, t - 8, -3) + 'Z',
    gloss: 'M' + arc(P * .84, P * 1.12, t * .52), spark: 'M' + arc(P * .74, P * .79, t * .56),
    bubbles: [[-72, 60], [-58, 70], [66, 55], [80, 66], [54, 72]].map(([x, y]) => `M${f(cx + x * w / 270)} ${y}h.1`).join(''), cx: f(cx), rx: f(a * .8)
  };
  if (shapes.size > 400) shapes.clear();
  shapes.set(w, s);
  return s;
}
export function ringSvg(width, c, delay = 0) {
  const w = Math.round(width), s = shape(w), lag = `style="animation-delay:${delay}s"`;
  return `<svg class="jelly" aria-hidden="true" width="${w}" height="88" viewBox="0 0 ${w} 88"><path d="${s.outline}" fill="${c.body}" stroke="${c.edge}" stroke-width="2" opacity=".9"/><path d="${s.core}" fill="${c.edge}" opacity=".3"/><path class="sheen" d="${s.outline}" fill="${c.glow}" ${lag}/><path d="${s.glow}" fill="#fff" opacity=".42"/><ellipse cx="${s.cx}" cy="25" rx="${s.rx}" ry="17" fill="#fff" opacity=".3"/><ellipse cx="${s.cx}" cy="23" rx="35" ry="10" fill="${c.edge}" opacity=".55"/><path d="${s.bubbles}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".55"/><path class="glint" d="${s.gloss}" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".92" ${lag}/><path d="${s.spark}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/></svg>`;
}

// 눌렀을 때의 움직임
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const play = (el, frames, duration, delay = 0) => el?.animate(frames.map(([offset, transform, opacity]) => ({ offset, transform, ...(opacity === undefined ? {} : { opacity }) })), { duration, delay, easing: 'ease-out', fill: 'backwards' });
export const squish = el => !still() && play(el, [[0, 'scale(1)'], [.18, 'scale(1.13,.72)'], [.42, 'scale(.92,1.14)'], [.62, 'scale(1.05,.93)'], [.8, 'scale(.98,1.03)'], [1, 'scale(1)']], 620);
export const wobble = (el, delay) => !still() && play(el, [[0, 'none'], [.25, 'translateX(4px) rotate(.8deg)'], [.55, 'translateX(-3px) rotate(-.6deg)'], [.8, 'translateX(1px)'], [1, 'none']], 500, delay);
export const drop = el => !still() && play(el, [[0, 'translateY(-170px)', 0], [.5, 'translateY(0) scale(.94,1.1)', 1], [.64, 'scale(1.13,.74)', 1], [.8, 'scale(.95,1.08)', 1], [1, 'none', 1]], 620);

const L = d => (size = 24, w = 2.6) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
export const line = { plus: L('M12 5v14M5 12h14'), minus: L('M5 12h14'), back: L('M15 5l-7 7 7 7'), next: L('M9 5l7 7-7 7'), grip: L('M5 9h14M5 15h14') };
export const gridIcon = '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="8" height="8" rx="3"/><rect x="13" y="3" width="8" height="8" rx="3"/><rect x="3" y="13" width="8" height="8" rx="3"/><rect x="13" y="13" width="8" height="8" rx="3"/></svg>';
