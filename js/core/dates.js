// 날짜는 모두 'YYYY-MM-DD' 문자열(하루 키)로 다룬다. 요일은 월요일이 0.
export const WEEKDAYS = [...'월화수목금토일'];

const toDate = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const toKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** 시각이 속한 하루. 새벽 startHour시 전이면 어제로 친다. */
export function dayOf(date, startHour = 4) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  if (date.getHours() < startHour) d.setDate(d.getDate() - 1);
  return toKey(d);
}
export function addDays(key, n) { const d = toDate(key); d.setDate(d.getDate() + n); return toKey(d); }
export const weekday = key => (toDate(key).getDay() + 6) % 7;
export const parts = key => { const [y, m, d] = key.split('-').map(Number); return { y, m, d }; };
export const monthLength = (y, m) => new Date(y, m, 0).getDate();
export const isDay = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && toKey(toDate(s)) === s;

/** 하루(d)·주(w)·월(m) 기간에서 key의 위치. at은 1부터. */
export function span(per, key) {
  if (per === 'w') { const at = weekday(key) + 1; return { start: addDays(key, 1 - at), at, len: 7 }; }
  if (per === 'm') { const { y, m, d } = parts(key); return { start: addDays(key, 1 - d), at: d, len: monthLength(y, m) }; }
  return { start: key, at: 1, len: 1 };
}
export function longDay(key) { const { m, d } = parts(key); return `${m}월 ${d}일 ${WEEKDAYS[weekday(key)]}요일`; }

export const SLOTS = ['아침', '낮', '저녁', '밤'];
/** 지금 시간대의 번호(0 아침, 1 낮, 2 저녁, 3 밤) */
export const slotOf = hour => hour >= 4 && hour < 11 ? 0 : hour >= 11 && hour < 17 ? 1 : hour >= 17 && hour < 21 ? 2 : 3;
