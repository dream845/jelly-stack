// 저장 데이터의 모양, 첫 실행 값, 버전 올리기, 백업 파일
import { isDay } from './dates.js';
import { ICONS } from '../data/icons.js';
import { FLAVORS } from '../data/flavors.js';
import { THEMES, POINTS } from '../data/themes.js';

/** 데이터 모양이 바뀔 때마다 1씩 올리고 MIGRATIONS에 이전 → 다음 변환을 더한다. 이미 있는 변환은 고치지 않는다. */
export const SCHEMA = 2;
export const MIGRATIONS = {
  // 2: 처음 설정 안내를 봤는지. 이미 쓰던 사람에게는 다시 띄우지 않는다.
  1: data => ({ ...data, schema: 2, settings: { ...data.settings, guided: true } })
};

export const DEFAULT_SETTINGS = { theme: 'grape', point: 'honey', sound: true, move: true, buzz: true, dayStart: 4, lastBackup: null, guided: false };

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

export function firstData(day) {
  const r = (id, name, short, kind, icon, per, count, slots = [], unitLabel = '번') =>
    ({ id, name, short, kind, icon, flavor: null, unit: 'count', unitLabel, slots, archived: false, plans: [{ from: day, per, count, step: 1, days: null }] });
  return {
    schema: SCHEMA, logs: [], settings: { ...DEFAULT_SETTINGS },
    routines: [
      r('water', '물 마시기', '물', 'good', 'water', 'd', 6, [], '잔'),
      r('meal', '아침 식사', '아침', 'good', 'meal', 'd', 1, [0]),
      r('walk', '걷기 30분', '걷기', 'good', 'walk', 'w', 5, [1, 2]),
      r('leaf', '식물성 단백질', '단백질', 'good', 'leaf', 'd', 1, [1, 2]),
      r('gym', '근력운동', '근력', 'good', 'gym', 'w', 3, [2]),
      r('meat', '육류', '육류', 'bad', 'meat', 'w', 3),
      r('beer', '술', '술', 'bad', 'beer', 'm', 4),
      r('soda', '단 음료', '단음료', 'bad', 'soda', 'w', 2),
      r('moon', '야식', '야식', 'bad', 'moon', 'm', 4)
    ]
  };
}

export function migrate(data, steps = MIGRATIONS, target = SCHEMA) {
  if (!Number.isInteger(data?.schema) || data.schema < 1) throw new Error('데이터 버전을 알 수 없어요');
  if (data.schema > target) throw new Error('더 새로운 버전의 앱에서 만든 데이터예요. 앱을 먼저 업데이트해 주세요');
  let d = data;
  while (d.schema < target) {
    const from = d.schema;
    d = steps[from](d);
    if (d.schema !== from + 1) throw new Error(`버전 ${from} 변환이 잘못됐어요`);
  }
  return d;
}

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const str = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;

/** 파일에서 읽은 값을 그대로 믿지 않고, 아는 항목만 골라 담는다 */
export function clean(d) {
  const fail = m => { throw new Error('백업 파일을 읽을 수 없어요: ' + m); };
  if (!d || !Array.isArray(d.routines) || !Array.isArray(d.logs)) fail('내용이 빠져 있어요');
  const ids = new Set(), logIds = new Set();
  const routines = d.routines.map(r => {
    if (!str(r?.id, 64) || ids.has(r.id) || !str(r.name, 40) || !['good', 'bad'].includes(r.kind) || !Array.isArray(r.plans) || !r.plans.length) fail('루틴 정보가 올바르지 않아요');
    ids.add(r.id);
    const plans = r.plans.map(p => {
      if (!isDay(p?.from) || !['d', 'w', 'm'].includes(p.per) || !int(p.count, r.kind === 'bad' ? 0 : 1, 100000) || !int(p.step, 1, 1440)) fail('목표가 올바르지 않아요');
      const days = Array.isArray(p.days) ? [...new Set(p.days.filter(x => int(x, 0, 6)))].sort() : null;
      return { from: p.from, per: p.per, count: p.count, step: p.step, days: days?.length ? days : null };
    }).sort((a, b) => a.from < b.from ? -1 : 1);
    return {
      id: r.id, name: r.name, short: str(r.short, 12) ? r.short : r.name.slice(0, 6), kind: r.kind,
      icon: Object.hasOwn(ICONS, r.icon) ? r.icon : 'star', flavor: Object.hasOwn(FLAVORS, r.flavor ?? '') ? r.flavor : null,
      unit: r.unit === 'min' ? 'min' : 'count', unitLabel: str(r.unitLabel, 4) ? r.unitLabel : '번',
      slots: Array.isArray(r.slots) ? r.slots.filter(x => int(x, 0, 3)) : [], archived: !!r.archived, plans
    };
  });
  const logs = d.logs.map(l => {
    if (!str(l?.id, 64) || logIds.has(l.id) || !ids.has(l.routineId) || !isDay(l.day) || !int(l.amount, 1, 1440) || !Number.isFinite(l.at)) fail('기록이 올바르지 않아요');
    logIds.add(l.id);
    return { id: l.id, routineId: l.routineId, day: l.day, at: l.at, amount: l.amount };
  });
  const s = { ...DEFAULT_SETTINGS }, g = d.settings || {};
  if (Object.hasOwn(THEMES, g.theme ?? '')) s.theme = g.theme;
  if (Object.hasOwn(POINTS, g.point ?? '')) s.point = g.point;
  for (const k of ['sound', 'move', 'buzz', 'guided']) if (typeof g[k] === 'boolean') s[k] = g[k];
  if (int(g.dayStart, 0, 6)) s.dayStart = g.dayStart;
  if (Number.isFinite(g.lastBackup)) s.lastBackup = g.lastBackup;
  return { schema: SCHEMA, routines, logs, settings: s };
}

export const toBackup = (data, now) => JSON.stringify({ app: 'jelly-stack', savedAt: now.toISOString(), data }, null, 1);

export function fromBackup(text) {
  let o;
  try { o = JSON.parse(text); } catch { throw new Error('백업 파일이 아니에요'); }
  if (o?.app !== 'jelly-stack' || !o.data) throw new Error('젤리스택 백업 파일이 아니에요');
  return clean(migrate(o.data));
}
