// 달력: 지난날을 보고 고친다
import { parts, monthLength, weekday, longDay, WEEKDAYS } from '../core/dates.js';
import { indexLogs, onDay, planOn } from '../core/routines.js';
import { esc } from '../ui/dom.js';
import { routineIcon, colorsOf, line } from '../ui/jelly.js';
import { sound } from '../ui/sound.js';

let sel = null, month = null, erase = false;
const keyFor = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export const calendar = {
  nav: 'day',
  enter(app) { sel = app.store.day; const { y, m } = parts(sel); month = { y, m }; erase = false; },
  view({ store }) {
    const now = store.day, { y, m } = month, ix = indexLogs(store.data.logs), all = store.data.routines, t = parts(now);
    const lead = weekday(keyFor(y, m, 1)), len = monthLength(y, m), picked = all.filter(r => !r.archived || onDay(ix, r.id, sel).taps);
    const cell = d => {
      const key = keyFor(y, m, d), past = key <= now, on = key === sel, did = past ? all.filter(r => onDay(ix, r.id, key).taps) : [];
      const pills = did.slice(0, 6).map((r, i) => `<i style="width:${27 - i * 2}px;background:${r.kind === 'bad' ? (on ? 'var(--dim)' : '#5d5568') : colorsOf(r)[1]}"></i>`).join('');
      return `<button type="button" class="cell${key === now ? ' today' : ''}" data-act="pick" data-arg="${key}" aria-pressed="${on}" ${past ? '' : 'disabled'} aria-label="${m}월 ${d}일, 기록 ${did.length}가지"><span>${d}</span><span class="pills">${pills}</span></button>`;
    };
    const tile = r => {
      const o = onDay(ix, r.id, sel), plan = planOn(r, sel) || r.plans[0], min = r.unit === 'min';
      const text = !o.taps ? '' : min ? o.amount + '분' : plan.per === 'd' && r.kind === 'good' && plan.count > 1 ? `${o.amount}/${plan.count}` : o.amount > 1 ? o.amount + '번' : '했어요';
      return `<button type="button" class="tile${o.taps ? '' : ' off'}" data-key="${r.id}" data-act="edit" data-arg="${r.id}" ${erase && !o.taps ? 'disabled' : ''} aria-label="${esc(r.name)} ${erase ? '빼기' : '쌓기'}, 지금 ${o.taps}번">${routineIcon(r, 42)}<span class="cut">${esc(r.short)}</span><span class="prog">${text || '&nbsp;'}</span></button>`;
    };
    const group = kind => { const l = picked.filter(r => r.kind === kind); return l.length ? `<div class="grid5" style="margin-bottom:8px" data-key="${kind}">${l.map(tile).join('')}</div>` : ''; };
    return `
<div class="scroll">
<header class="month"><h1 style="flex:1">${y}년 ${m}월</h1><button type="button" class="ib" data-act="move" data-arg="-1" aria-label="지난달">${line.back(22)}</button><button type="button" class="ib" data-act="move" data-arg="1" aria-label="다음 달" ${y === t.y && m === t.m ? 'disabled' : ''}>${line.next(22)}</button></header>
<div class="card cal">${WEEKDAYS.map(x => `<span>${x}</span>`).join('')}${'<span></span>'.repeat(lead)}${Array.from({ length: len }, (_, i) => cell(i + 1)).join('')}</div>
<section style="padding:14px 16px">
<div style="display:flex;justify-content:space-between;align-items:center;margin:0 0 10px 4px"><h2>${longDay(sel)}${sel === now ? ', 오늘' : ''}</h2><div class="tabs mini"><button type="button" data-act="mode" data-arg="" aria-pressed="${!erase}">쌓기</button><button type="button" data-act="mode" data-arg="1" aria-pressed="${erase}">빼기</button></div></div>
${group('good')}${group('bad')}
<p class="sub small" style="margin:0 4px">${store.data.logs.some(l => l.day === sel) ? '눌러서 빠뜨린 기록을 고칠 수 있어요' : '기록이 없는 날은 추이에서 빼요'}</p>
</section></div>`;
  },
  actions: {
    pick(app, key) { sel = key; erase = false; app.render(); },
    move(app, n) { const d = new Date(month.y, month.m - 1 + Number(n), 1); month = { y: d.getFullYear(), m: d.getMonth() + 1 }; app.render(); },
    mode(app, on) { erase = !!on; app.render(); },
    edit({ store, render }, id) {
      const r = store.routine(id);
      if (erase) store.removeLast(sel, id); else store.addLog(id, (planOn(r, sel) || r.plans[0]).step, sel);
      sound.tap(2, !erase && r.kind === 'good');
      if (erase && !store.data.logs.some(l => l.day === sel)) erase = false;
      render();
    }
  }
};
