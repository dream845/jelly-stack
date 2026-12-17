// 루틴 추가와 편집
import { planOn, PERIODS, daysText } from '../core/routines.js';
import { SLOTS, WEEKDAYS } from '../core/dates.js';
import { ICON_GROUPS } from '../data/icons.js';
import { FLAVORS } from '../data/flavors.js';
import { esc } from '../ui/dom.js';
import { icon, routineIcon, colorsOf, ringSvg, ringColors, line, squish } from '../ui/jelly.js';
import { sound } from '../ui/sound.js';

const ALL = ICON_GROUPS.flatMap(g => g[1]), GROUPS = [['전체', ALL], ...ICON_GROUPS], PER = ['d', 'w', 'm'], EVERY = [0, 1, 2, 3, 4, 5, 6];
let d = null, start = '', group = 0, locked = false;

const shortOf = d => d.short.trim() || d.name.replace(/\s+/g, '').slice(0, 4);
const changed = () => JSON.stringify(d) !== start;

function sentence() {
  const { per, count, step, days, unit } = d, p = PERIODS[per].long, min = unit === 'min';
  if (d.kind === 'bad') return count ? `${p} ${count}번까지는 괜찮아요. 남은 횟수는 오늘 화면에 보여요.` : '한 번도 안 하는 것이 목표예요.';
  const taps = min && count > step ? ` ${Math.ceil(count / step)}번 쌓으면 채워져요.` : '';
  if (per === 'd') return `${daysText(days)}${days.length < 7 ? '요일마다' : ''} ${count}${min ? '분' : d.unitLabel}씩 추천해요.${taps}`;
  if (min) return `${p} 동안 ${count}분을 채울 때까지 추천해요.${taps}`;
  const gap = { w: 7, m: 30 }[per] / count;
  return `${gap <= 1 ? '거의 매일 하는 셈이에요.' : `약 ${Math.round(gap)}일에 한 번꼴이에요.`} 늦어지면 먼저 추천해요.`;
}

export const edit = {
  nav: null,
  enter({ store, route, go }) {
    const r = route.arg && store.routine(route.arg);
    if (route.arg && !r) return go('manage', true);
    const p = r && (planOn(r, store.day) || r.plans[0]);
    d = r ? { id: r.id, name: r.name, short: r.short, kind: r.kind, icon: r.icon, flavor: r.flavor, unit: r.unit, unitLabel: r.unitLabel, slots: [...r.slots], per: p.per, count: p.count, step: p.step, days: p.days ? [...p.days] : [...EVERY] }
      : { name: '', short: '', kind: 'good', icon: 'bear', flavor: null, unit: 'count', unitLabel: '번', slots: [], per: 'd', count: 1, step: 1, days: [...EVERY] };
    start = JSON.stringify(d);
    group = 0;
    // 기록이 있으면 종류와 세는 방법을 바꿀 수 없다. 지난 기록의 뜻이 달라지기 때문이다.
    locked = !!r && store.data.logs.some(l => l.routineId === r.id);
  },
  view() {
    const good = d.kind === 'good', min = d.unit === 'min', look = { ...d, short: shortOf(d) || '새 루틴' }, c = ringColors(look), unit = min ? '분' : d.unitLabel;
    const opt = (act, arg, name, on, off) => `<button type="button" class="opt" data-act="${act}" data-arg="${arg}" aria-pressed="${on}" ${off ? 'disabled' : ''}>${name}</button>`;
    const stepper = (act, name, value) => `<div class="stepper"><span>${name}</span><span><button type="button" class="ib" data-act="${act}" data-arg="-1" aria-label="${name} 줄이기">${line.minus(20)}</button><b>${value}</b><button type="button" class="ib" data-act="${act}" data-arg="1" aria-label="${name} 늘리기">${line.plus(20)}</button></span></div>`;
    return `
<header class="top back"><button type="button" class="ib" data-act="back" aria-label="뒤로">${line.back()}</button><h1>${d.id ? '루틴 편집' : '루틴 추가'}</h1></header>
<div style="flex:none;height:92px;display:flex;justify-content:center"><div class="ring" id="preview" style="position:relative;width:250px;color:${c.text}"><span class="wob">${ringSvg(250, c)}<span class="lab" style="bottom:13px;height:26px;font-size:15px">${routineIcon(look, 30)}${esc(look.short)}</span></span></div></div>
<div class="scroll form">
<div class="names"><label>이름<input data-input="name" value="${esc(d.name)}" maxlength="20" placeholder="예: 스트레칭" autocomplete="off"></label><label>짧은 이름<input data-input="short" value="${esc(d.short)}" maxlength="6" placeholder="${esc(shortOf({ ...d, short: '' }) || '4자쯤')}" autocomplete="off"></label></div>
<h2>종류</h2><div class="seg">${opt('kind', 'good', '하면 좋은 것', good, locked && !good)}${opt('kind', 'bad', '줄이고 싶은 것', !good, locked && good)}</div>
${locked ? '<p>이미 기록이 있어서 종류와 세는 방법은 바꿀 수 없어요.</p>' : ''}
<h2>${good ? '얼마나 자주' : '어디까지 괜찮나요'}</h2><div class="seg">${PER.map(p => opt('per', p, PERIODS[p].long, p === d.per)).join('')}</div>
${stepper('count', PERIODS[d.per].long + (good ? ' 목표' : ' 최대'), d.count + unit)}
${min ? stepper('step', '한 번 누르면', d.step + '분') : ''}
<p aria-live="polite">${esc(sentence())}</p>
${good && d.per === 'd' ? `<h2>하는 요일</h2><div class="seg" style="gap:5px">${WEEKDAYS.map((w, i) => opt('day', i, w, d.days.includes(i))).join('')}</div>` : ''}
${good ? `<h2>세는 방법</h2><div class="seg">${opt('unit', 'count', '횟수', !min, locked && min)}${opt('unit', 'min', '시간(분)', min, locked && !min)}</div>
<h2>추천할 시간대</h2><div class="seg">${SLOTS.map((s, i) => opt('slot', i, s, d.slots.includes(i))).join('')}</div>${d.slots.length ? '' : '<p>고르지 않으면 언제든 추천해요.</p>'}` : ''}
<h2>아이콘</h2><div class="row" style="margin:0 -16px 8px;padding:0 16px">${GROUPS.map(([n], i) => `<button type="button" class="opt" style="flex:none;padding:0 14px;border-radius:22px" data-act="group" data-arg="${i}" aria-pressed="${i === group}">${n}</button>`).join('')}</div>
<div class="row icons">${GROUPS[group][1].map((k, i) => `<button type="button" class="pick" data-key="${k}" data-act="icon" data-arg="${k}" aria-pressed="${k === d.icon}" aria-label="아이콘 ${i + 1}">${icon(k, 38, k === d.icon || !good ? { colors: colorsOf({ ...d, icon: k }), good } : {})}</button>`).join('')}</div>
${good ? `<h2>맛</h2><div class="dots">${Object.entries(FLAVORS).map(([k, f]) => `<button type="button" class="dot" data-act="flavor" data-arg="${k}" aria-pressed="${k === d.flavor}"><i style="background:${f.colors[1]};--edge:${f.colors[2]}33;box-shadow:inset 4px 4px 0 rgba(255,255,255,.5)"></i>${f.name}</button>`).join('')}</div>` : ''}
${d.id ? '<button type="button" class="btn" style="width:100%;margin-top:20px" data-act="archive">이 루틴 보관하기</button>' : ''}
</div>
<div class="foot"><button type="button" class="btn main" data-act="save" ${d.name.trim() ? '' : 'disabled'}>저장</button></div>`;
  },
  inputs: {
    name(app, v) { d.name = v; app.render(); },
    short(app, v) { d.short = v; app.render(); }
  },
  actions: {
    back(app) {
      const out = () => app.back('manage');
      changed() ? app.ask({ title: '저장하지 않고 나갈까요?', body: '바꾼 내용이 사라져요.', ok: '나가기', run: out }) : out();
    },
    kind(app, k) {
      if (k === d.kind) return;
      Object.assign(d, k === 'bad' ? { kind: k, unit: 'count', unitLabel: '번', step: 1, per: 'w', count: 3 } : { kind: k, per: 'd', count: 1 });
      app.render();
    },
    per(app, p) { d.per = p; app.render(); },
    count(app, n) { const by = d.unit === 'min' ? 5 : 1; d.count = Math.min(d.unit === 'min' ? 6000 : 999, Math.max(d.kind === 'bad' ? 0 : by, d.count + n * by)); app.render(); },
    step(app, n) { d.step = Math.min(600, Math.max(5, d.step + n * 5)); app.render(); },
    unit(app, u) { if (u !== d.unit) Object.assign(d, u === 'min' ? { unit: u, count: 30, step: 30 } : { unit: u, unitLabel: '번', count: 1, step: 1 }); app.render(); },
    day(app, i) { i = Number(i); const next = d.days.includes(i) ? d.days.filter(x => x !== i) : [...d.days, i].sort(); if (next.length) d.days = next; app.render(); },
    slot(app, i) { i = Number(i); d.slots = d.slots.includes(i) ? d.slots.filter(x => x !== i) : [...d.slots, i].sort(); app.render(); },
    group(app, i) { group = Number(i); app.render(); },
    icon(app, k) { d.icon = k; d.flavor = null; app.render(); sound.tap(GROUPS[group][1].indexOf(k) % 10, d.kind === 'good'); squish(document.getElementById('preview')); },
    flavor(app, k) { d.flavor = d.flavor === k ? null : k; app.render(); sound.tap(Object.keys(FLAVORS).indexOf(k) % 10, true); squish(document.getElementById('preview')); },
    save(app) {
      const name = d.name.trim();
      if (!name) return;
      const { per, count, step, days, ...r } = d;
      app.store.saveRoutine({ ...r, name, short: shortOf(d) }, { per, count, step: r.unit === 'min' ? step : 1, days: per === 'd' && days.length < 7 ? days : null });
      app.back('manage');
      app.toast(d.id ? '바꿨어요. 새 목표는 오늘부터 적용돼요' : `${name} 루틴을 만들었어요`);
    },
    archive(app) {
      app.ask({ title: `${d.name} 루틴을 보관할까요?`, body: '오늘 화면과 추이에서 빠지고, 지난 기록은 달력에 남아요. 관리에서 언제든 다시 쓸 수 있어요.', ok: '보관하기', run: () => { app.store.archive(d.id, true); app.back('manage'); app.toast('보관했어요'); } });
    }
  }
};
