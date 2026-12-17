// 오늘: 쌓인 젤리와 추천
import { today, tipFor, badTip, progressText, PERIODS, unitOf } from '../core/routines.js';
import { longDay, slotOf } from '../core/dates.js';
import { esc } from '../ui/dom.js';
import { icon, routineIcon, ringSvg, ringColors, line, gridIcon, squish, wobble, drop } from '../ui/jelly.js';
import { sound } from '../ui/sound.js';

const LABEL = 26; // 이름이 보이려면 필요한 젤리 사이 간격
let size = { w: 390, h: 534 }, last = null; // last: 방금 한 일 {kind: 'add'|'tap', id, key}

/** 젤리를 어디에 어떤 크기로 놓을지 정한다 */
export function layout(entries, { w, h }) {
  const k = entries.length, base = w - 112, room = Math.max(60, h - 244), taper = Math.min(11, 120 / Math.max(k - 1, 1));
  const even = k < 2 || room / (k - 1) >= LABEL - 2;
  // 다 보일 자리가 없으면 위쪽 몇 개만 이름을 보이고 아래는 얇게 눌린다
  const wide = Math.max(1, Math.min(k - 2, Math.floor(room * .63 / LABEL)));
  let y = 28;
  return entries.map((e, i) => {
    const slim = !even && i < k - 1 - wide;
    const gap = even ? Math.min(51, room / Math.max(k - 1, 1)) : slim ? (room - wide * LABEL) / (k - 1 - wide) : LABEL;
    const o = { ...e, i, slim, gap, y, width: base - i * taper };
    if (i < k - 1) y += gap;
    return o;
  });
}

/** 하루 기록을 젤리로 바꾼다. 많아지면 같은 루틴끼리 하나로 묶는다. */
export function entriesOf(logs, find, limit) {
  if (logs.length <= limit) return logs.map(l => ({ key: l.id, routine: find(l.routineId), n: 1 })).filter(e => e.routine);
  const m = new Map();
  for (const l of logs) { const r = find(l.routineId); if (r) m.set(r.id, { key: 'g-' + r.id, routine: r, n: (m.get(r.id)?.n || 0) + 1 }); }
  return [...m.values()];
}
const nameOf = e => e.routine.short + (e.n > 1 ? ' ×' + e.n : '');

function model(app) {
  const { store } = app, day = store.day, v = today(store.data.routines, store.data.logs, day, slotOf(store.now().getHours()));
  const logs = store.data.logs.filter(l => l.day === day), limit = Math.max(3, Math.min(10, Math.floor((size.h - 244) / LABEL) + 1));
  return { day, v, logs, rings: layout(entriesOf(logs, id => store.routine(id), limit), size) };
}

function tile(st, hot) {
  const r = st.routine, over = r.kind === 'bad' && st.full;
  return `<button type="button" class="tile${hot ? ' hot' : ''}${r.kind === 'bad' ? ' isbad' : ''}" data-key="t-${r.id}" data-act="add" data-arg="${r.id}" aria-label="${esc(r.name)} 쌓기, ${progressText(st)}">${routineIcon(r, 44)}<span class="cut">${esc(r.short)}</span><span class="prog${over ? ' over' : ''}">${progressText(st)}</span></button>`;
}

function tipOf(app, { v, rings }) {
  const all = [...v.good, ...v.bad], st = last && all.find(s => s.routine.id === last.id);
  if (last?.kind === 'add' && st?.routine.kind === 'bad') return badTip(st);
  if (last?.kind === 'tap' && st) {
    const e = rings.find(x => x.key === last.key);
    if (e?.slim) return { title: nameOf(e), why: `${PERIODS[st.per].now} ${st.total}/${st.count}${unitOf(st.routine)}` };
  }
  return tipFor(v);
}

export const home = {
  nav: 'home',
  view(app) {
    const m = model(app), { v, logs, rings } = m, { w, h } = size, tip = tipOf(app, m), top = rings[rings.length - 1];
    const goods = logs.filter(l => app.store.routine(l.routineId)?.kind === 'good').length, bads = logs.length - goods, full = v.goal > 0 && v.left === 0;
    const title = full ? '오늘 목표를 다 채웠어요' : goods ? `오늘 ${goods}개 쌓았어요` : '첫 젤리를 쌓아보세요';
    const sub = [v.left ? `목표까지 ${v.left}개` : goods ? `모두 ${goods}개` : '', bads ? `줄이고 싶은 것 ${bads}번` : ''].filter(Boolean).join(', ') || '오늘은 정해둔 목표가 없어요';
    const pegY = top ? top.y + 59 : 44, pegH = Math.max(16, Math.min(h - 130 - pegY, 14 + v.left * 22)), pw = w - 40;
    const count = v.good.length + v.bad.length, bad = [...v.bad];
    return `
<section class="stage" id="stage">
  <svg class="plate" aria-hidden="true" width="${pw}" height="70" viewBox="0 0 ${pw} 70"><ellipse cx="${pw / 2}" cy="39" rx="${pw / 2 - 7}" ry="27" fill="var(--plate)"/><ellipse cx="${pw / 2}" cy="29" rx="${pw / 2 - 7}" ry="27" fill="#fff"/></svg>
  <header><div><div class="sub">${longDay(m.day)}</div><h1>${title}</h1><div class="sub" style="margin-top:2px">${sub}</div></div><button type="button" class="textbtn sub" data-act="undo" ${logs.length ? '' : 'disabled'}>되돌리기</button></header>
  ${rings.map(e => {
    const c = ringColors(e.routine), lag = -(e.i % 9) * .35, s = e.slim ? Math.max(.4, Math.min(.8, e.gap / 26)) : 1;
    return `<button type="button" class="ring" data-key="${e.key}" data-act="ring" data-arg="${e.key}" data-id="${e.routine.id}" aria-label="${esc(nameOf(e))}" style="left:${(w - e.width) / 2}px;bottom:${e.y}px;width:${e.width}px;color:${c.text}"><span class="wob" style="animation-delay:${lag}s">${ringSvg(e.width, c, lag)}<span class="lab" style="bottom:${e.slim ? e.gap / 2 - 11 : Math.max(3, Math.min(15, e.gap / 2 - 10))}px"><span style="transform:scale(${s})">${routineIcon(e.routine, 26)}</span>${e.slim ? '' : esc(nameOf(e))}</span></span></button>`;
  }).join('')}
  ${full ? `<div class="goalstar" data-key="star" id="star" style="bottom:${pegY - 14}px">${icon('star', 64)}</div>` : v.left ? `<div class="peg" data-key="peg" style="bottom:${pegY}px;height:${pegH}px"></div>` : ''}
</section>
<section class="dock">
  <div class="tip" aria-live="polite"><b>${esc(tip.title)}</b><span class="sub">${esc(tip.why)}</span></div>
  <div class="goods"><a class="tile all" href="#/all">${gridIcon}전체<span class="prog">${count}</span></a><div class="row" id="goodrow">${[...v.todo, ...v.free, ...v.done].map(s => tile(s, s === v.todo[0])).join('')}<a class="tile add" data-key="add" href="#/edit">${line.plus(26)}추가</a></div></div>
  ${bad.length ? `<div class="row bads">${bad.map(s => `<button type="button" class="bad" data-key="b-${s.routine.id}" data-act="add" data-arg="${s.routine.id}" aria-label="${esc(s.routine.name)} 기록, ${progressText(s)}">${routineIcon(s.routine, 29)}<span><span class="cut">${esc(s.routine.short)}</span><span class="prog${s.full ? ' over' : ''}">${progressText(s)}</span></span></button>`).join('')}</div>` : ''}
</section>${app.route.name === 'all' ? sheet(v, count, logs.length) : ''}`;
  },
  after(app) {
    // 실제 화면 크기를 재서, 달라졌으면 한 번 더 그린다
    const s = document.getElementById('stage');
    if (s && s.clientHeight && (s.clientWidth !== size.w || s.clientHeight !== size.h)) { size = { w: s.clientWidth, h: s.clientHeight }; app.render(); }
  },
  leave() { last = null; },
  actions: {
    add(app, id) {
      const { store } = app, before = model(app).v, st = [...before.good, ...before.bad].find(s => s.routine.id === id);
      if (!st) return;
      const good = st.routine.kind === 'good', { log } = store.addLog(id, st.step);
      last = { kind: 'add', id };
      app.render();
      const after = model(app), grouped = after.rings.some(e => e.key === 'g-' + id), at = after.rings.findIndex(e => e.key === (grouped ? 'g-' + id : log.id));
      sound.add(Math.max(0, at), good);
      ripple(at, grouped ? squish : drop, grouped ? 0 : 300);
      if (good && before.left > 0 && after.v.left === 0) { sound.complete(); drop(document.getElementById('star')); }
      if (app.route.name === 'home') document.getElementById('goodrow')?.scrollTo({ left: 0, behavior: 'smooth' });
    },
    ring(app, key, el) {
      const at = model(app).rings.findIndex(e => e.key === key);
      if (at < 0) return;
      last = { kind: 'tap', id: el.dataset.id, key };
      app.render();
      sound.tap(at, app.store.routine(last.id).kind === 'good');
      ripple(at, squish, 0);
    },
    undo(app) { last = null; app.store.removeLast(); app.render(); },
    closeSheet(app) { app.go('home', true); }
  }
};

/** 누른 젤리는 크게, 위아래 젤리는 거리만큼 늦게 출렁인다 */
function ripple(at, main, wait) {
  document.querySelectorAll('#stage .ring').forEach((el, i) => i === at ? main(el) : wobble(el, wait + Math.abs(i - at) * 45));
}

function sheet(v, count, logged) {
  const groups = [['오늘 남은 것', v.todo], ['여유 있는 것', v.free], ['끝낸 것', v.done], ['줄이고 싶은 것', v.bad]].filter(g => g[1].length);
  return `<div class="sheet" data-key="sheet"><button type="button" class="dim" data-act="closeSheet" aria-label="전체 창 닫기"></button>
<div class="panel tall" role="dialog" aria-label="전체 루틴"><div style="flex:none;padding:12px 8px 6px 20px;display:flex;align-items:center"><h2 style="font:400 22px 'Jua',sans-serif">전체 루틴 ${count}개</h2><button type="button" class="textbtn sub" style="margin-left:auto" data-act="undo" ${logged ? '' : 'disabled'}>되돌리기</button><button type="button" class="textbtn" data-act="closeSheet"><b>닫기</b></button></div>
<div class="scroll" style="padding:0 16px 20px">${groups.map(([name, list]) => `<h3 class="group" data-key="h-${name}">${name} <span class="prog">${list.length}</span></h3><div class="grid5" data-key="g-${name}">${list.map(s => tile(s)).join('')}</div>`).join('')}</div>
<div class="foot"><a class="btn main" href="#/edit">${line.plus(20)}새 루틴 추가</a></div></div></div>`;
}
