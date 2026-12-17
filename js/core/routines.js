// 목표 계산: 어떤 루틴을 오늘 해야 하는지, 얼마나 했는지
import { span, weekday, addDays, WEEKDAYS } from './dates.js';

export const PERIODS = {
  d: { tag: '하루', now: '오늘', long: '하루' },
  w: { tag: '주', now: '이번 주', long: '일주일' },
  m: { tag: '월', now: '이번 달', long: '한 달' }
};
export const unitOf = r => r.unit === 'min' ? '분' : r.unitLabel || '번';

/** 그날 적용되는 목표. 목표를 바꿔도 지난날은 예전 목표로 계산한다. */
export function planOn(routine, day) {
  let found = null;
  for (const p of routine.plans) if (p.from <= day) found = p;
  return found;
}

/** 기록을 루틴 → 날짜 → {amount, taps}로 모은다 */
export function indexLogs(logs) {
  const ix = new Map();
  for (const l of logs) {
    if (!ix.has(l.routineId)) ix.set(l.routineId, new Map());
    const days = ix.get(l.routineId), o = days.get(l.day) || { amount: 0, taps: 0 };
    o.amount += l.amount;
    o.taps += 1;
    days.set(l.day, o);
  }
  return ix;
}
export const onDay = (ix, id, day) => ix.get(id)?.get(day) || { amount: 0, taps: 0 };

function sumBetween(ix, id, from, to) {
  let s = 0;
  for (const [day, o] of ix.get(id) || []) if (day >= from && day <= to) s += o.amount;
  return s;
}

/**
 * 루틴 하나의 그날 상태.
 * share: 오늘 몫. 매일 목표는 전부, 주·월 목표는 늦었거나 남은 날이 빠듯할 때만 한 번.
 */
export function statusOf(routine, day, ix) {
  const plan = planOn(routine, day) || routine.plans[0], { per, count, step } = plan;
  const s = span(per, day), today = onDay(ix, routine.id, day);
  const before = per === 'd' ? 0 : sumBetween(ix, routine.id, s.start, addDays(day, -1));
  const total = before + today.amount, rest = s.len - s.at + 1;
  const scheduled = per !== 'd' || !plan.days || plan.days.includes(weekday(day));
  let share = 0;
  if (routine.kind === 'good' && scheduled) {
    if (per === 'd') share = count;
    else if (before < count) {
      const need = Math.ceil(count / step), done = Math.floor(before / step);
      if (done < Math.round(need * s.at / s.len) || need - done >= rest) share = Math.min(step, count - before);
    }
  }
  return {
    routine, plan, per, count, step, rest, total, share, scheduled, today: today.amount, taps: today.taps,
    full: total >= count, left: Math.max(0, Math.ceil((share - today.amount) / step))
  };
}

/** 버튼에 붙는 짧은 진행 상황 */
export function progressText(st) {
  const good = st.routine.kind === 'good';
  if (good && st.full) return '완료';
  if (good && !st.scheduled) return '쉬는 날';
  const tag = st.per === 'd' ? (good ? '' : '하루 ') : PERIODS[st.per].tag + ' ';
  return `${tag}${st.total}/${st.count}${st.routine.unit === 'min' ? '분' : ''}`;
}

export function daysText(days) {
  return !days || days.length === 7 ? '매일' : [...days].sort().map(i => WEEKDAYS[i]).join('·');
}

/** 관리 목록에 보이는 목표 */
export function planText(routine, plan) {
  const { per, count, days } = plan, amount = count + unitOf(routine);
  if (routine.kind === 'bad') return count ? `${PERIODS[per].tag} ${amount}까지` : '안 하기';
  if (per !== 'd') return `${PERIODS[per].tag} ${amount}`;
  return count === 1 && routine.unit !== 'min' ? daysText(days) : `${daysText(days)} ${amount}`;
}

/** 오늘 화면에 필요한 루틴 묶음과 남은 목표 */
export function today(routines, logs, day, slot) {
  const ix = indexLogs(logs), all = routines.filter(r => !r.archived).map(r => statusOf(r, day, ix));
  const good = all.filter(s => s.routine.kind === 'good'), bad = all.filter(s => s.routine.kind === 'bad');
  // 지금 시간대 → 지나간 시간대 → 아직 오지 않은 시간대
  const turn = s => { const l = s.routine.slots; return !l.length || l.includes(slot) ? 0 : l.some(x => x < slot) ? 1 : 2; };
  const todo = good.filter(s => s.left > 0).sort((a, b) => turn(a) - turn(b) || (a.per === 'd') - (b.per === 'd'));
  const others = good.filter(s => s.left === 0), finished = s => s.full || !s.scheduled;
  return {
    good, bad, todo, free: others.filter(s => !finished(s)), done: others.filter(finished),
    left: good.reduce((a, s) => a + s.left, 0), goal: good.reduce((a, s) => a + Math.ceil(s.share / s.step), 0),
    later: todo.length > 0 && turn(todo[0]) === 2
  };
}

/** 오늘 화면의 추천 문구 */
export function tipFor(view) {
  const top = view.todo[0];
  if (top) {
    const u = unitOf(top.routine), remain = top.count - top.total + u, now = PERIODS[top.per].now;
    const ending = top.rest === 1 ? '오늘이 마지막 날이에요' : `오늘 포함 ${top.rest}일 남았어요`;
    // 하루 한 번씩 해도 채울 수 없으면 남은 횟수로 재촉하지 않는다
    const why = top.per !== 'd' ? ((top.count - top.total) / top.step > top.rest ? `${now === '이번 달' ? '이번 달은' : '이번 주는'} ${top.rest === 1 ? '오늘까지예요' : `${top.rest}일 남았어요`}. 한 번만 해도 좋아요` : `${now} ${remain} 남았고, ${ending}`)
      : top.count > top.step ? `오늘 ${top.total}${u} 했고, ${remain} 남았어요` : '오늘 아직 안 했어요';
    return { title: `${view.later ? '다음 차례' : '지금 추천'}: ${top.routine.name}`, why, id: top.routine.id };
  }
  if (!view.good.length) return { title: '아직 루틴이 없어요', why: '추가를 눌러 첫 루틴을 만들어 보세요' };
  const s = view.free[0];
  return { title: '오늘 몫은 다 했어요', why: s ? `여유가 있으면 ${s.routine.name}, ${PERIODS[s.per].now} ${s.count - s.total}${unitOf(s.routine)} 남았어요` : '푹 쉬어도 좋아요' };
}

/** 줄이고 싶은 것을 기록한 직후의 안내 */
export function badTip(st) {
  const now = PERIODS[st.per].now, limit = `정한 ${st.count}번`, over = st.total - st.count;
  return {
    title: `${st.routine.name}, ${now} ${st.total}번째`,
    why: !st.count ? '안 하려던 것이지만 기록한 것만으로도 충분해요'
      : over < 0 ? `${limit}까지 ${-over}번 남았어요` : over === 0 ? `${now} ${limit}을 다 썼어요` : `${limit}을 ${over}번 넘었어요`
  };
}
