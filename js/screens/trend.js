// 추이: 지킨 것과 줄이고 싶은 것의 흐름
import { stats, headline, RANGES } from '../core/stats.js';
import { parts } from '../core/dates.js';
import { esc } from '../ui/dom.js';
import { routineIcon, colorsOf } from '../ui/jelly.js';

let range = 1, sel = -1;
const short = key => { const { m, d } = parts(key); return `${m}/${d}`; };

export const trend = {
  nav: 'stats',
  enter() { sel = -1; },
  view({ store }) {
    const g = RANGES[range], s = stats(store.data.routines, store.data.logs, store.day, g), up = 112, down = 34;
    const max = Math.max(1, ...s.buckets.map(b => Math.max(b.goodSum, b.badSum * up / down))), b = s.buckets[sel];
    const say = b => `${short(b.from)}${g.step > 1 ? '부터 한 주' : ''}: 지킨 루틴 ${b.goodSum}회, 줄이고 싶은 것 ${b.badSum}회`;
    const diff = x => x.diff === null ? ['sub', '비교할 기록 없음'] : !x.diff ? ['sub', '변화 없음'] : x.diff < 0 ? ['', `${-x.diff}번 줄었어요`, 'up'] : ['', `${x.diff}번 늘었어요`, 'down'];
    return `
<header style="padding:22px 16px 0;flex:none"><div class="tabs">${RANGES.map((r, i) => `<button type="button" data-act="range" data-arg="${i}" aria-pressed="${i === range}">${r.name}</button>`).join('')}</div></header>
<div class="scroll page" style="padding-top:14px">
<h1 style="font-size:23px;margin:0 4px">${esc(headline(s))}</h1>
<section class="card" style="padding:14px 12px 12px"><div class="bars">${s.buckets.map((b, i) => `<button type="button" class="bar" data-act="bar" data-arg="${i}" aria-pressed="${i === sel}" aria-label="${say(b)}"><span class="upper">${b.good.map(x => `<i style="height:${Math.max(2, x.n / max * up - 2)}px;background:${colorsOf(x.routine)[1]}"></i>`).join('')}</span><span class="lower"><i style="height:${b.badSum / max * up}px;background:#5d5568"></i></span><span class="name">${g.days / g.step > 8 && i % 2 ? '' : short(b.from)}</span></button>`).join('')}</div>
<p class="sub" style="margin:6px 4px 0;min-height:20px" aria-live="polite">${b ? say(b) : s.recordedDays ? '막대를 누르면 횟수를 볼 수 있어요' : '이 기간에는 아직 기록이 없어요'}</p></section>
${s.good.length ? `<section class="card"><h2>루틴별로 지킨 비율</h2>${s.good.map(x => `<div class="rate" data-key="${x.routine.id}">${routineIcon(x.routine, 34)}<span class="cut">${esc(x.routine.short)}</span><span class="track"><i style="width:${x.pct || 0}%;background:${colorsOf(x.routine)[1]}"></i></span><span style="text-align:right">${x.pct === null ? '–' : x.pct + '%'}</span></div>`).join('')}<p class="sub small" style="margin-top:4px">기록한 ${s.recordedDays}일을 기준으로 계산했어요</p></section>` : ''}
${s.bad.length ? `<section class="card"><h2>줄이고 싶은 것, 앞 기간과 비교</h2>${s.bad.map(x => { const [c, t, v] = diff(x); return `<div class="change" data-key="${x.routine.id}">${routineIcon(x.routine, 34)}<b class="cut">${esc(x.routine.name)}</b><span>${x.n}번</span><span class="${c}" style="text-align:right;${v ? `color:var(--${v});font-weight:700` : ''}">${t}</span></div>`; }).join('')}</section>` : ''}
</div>`;
  },
  actions: {
    range(app, i) { range = Number(i); sel = -1; app.render(); },
    bar(app, i) { sel = sel === Number(i) ? -1 : Number(i); app.render(); }
  }
};
