// 추이 계산. 아무것도 기록하지 않은 날은 빼고 센다.
import { addDays, weekday, span } from './dates.js';
import { indexLogs, onDay, planOn } from './routines.js';

export const RANGES = [{ name: '1주', days: 7, step: 1 }, { name: '4주', days: 28, step: 7 }, { name: '12주', days: 84, step: 7 }];

export function stats(routines, logs, today, range) {
  const ix = indexLogs(logs), recorded = new Set(logs.map(l => l.day)), start = addDays(today, 1 - range.days);
  const win = Array.from({ length: range.days }, (_, i) => addDays(start, i)), prev = win.map(d => addDays(d, -range.days));
  const firstDay = logs.reduce((a, l) => !a || l.day < a ? l.day : a, '');
  const live = routines.filter(r => !r.archived), taps = (r, days) => days.reduce((a, d) => a + onDay(ix, r.id, d).taps, 0);

  const good = live.filter(r => r.kind === 'good').map(r => {
    let want = 0, did = 0;
    for (const d of win) {
      const p = planOn(r, d);
      if (!p || !recorded.has(d)) continue;
      const got = onDay(ix, r.id, d).amount;
      if (p.per === 'd') {
        if (p.days && !p.days.includes(weekday(d))) continue;
        if (d === today && got < p.count) continue; // 아직 끝나지 않은 오늘은 놓친 것으로 치지 않는다
        want += 1;
        did += got >= p.count ? 1 : 0;
      } else {
        if (d === today && !got) continue;
        want += p.count / span(p.per, d).len;
        did += got;
      }
    }
    return { routine: r, pct: want > 0 ? Math.min(100, Math.round(did / want * 100)) : null };
  }).sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1));

  const comparable = firstDay && firstDay <= prev[0];
  const bad = live.filter(r => r.kind === 'bad').map(r => {
    const n = taps(r, win);
    return { routine: r, n, diff: comparable ? n - taps(r, prev) : null };
  });

  // 막대: 지킨 것은 하루에 한 번만 세고, 줄이고 싶은 것은 횟수를 그대로 센다
  const buckets = Array.from({ length: range.days / range.step }, (_, i) => {
    const days = win.slice(i * range.step, (i + 1) * range.step);
    const list = kind => routines.filter(r => r.kind === kind)
      .map(r => ({ routine: r, n: kind === 'good' ? days.filter(d => onDay(ix, r.id, d).taps).length : taps(r, days) })).filter(x => x.n);
    const g = list('good'), sum = a => a.reduce((s, x) => s + x.n, 0);
    return { from: days[0], good: g, goodSum: sum(g), badSum: sum(list('bad')) };
  });
  return { good, bad, buckets, recordedDays: win.filter(d => recorded.has(d)).length };
}

/** 받침에 맞는 조사 */
export function josa(word, withFinal, without) {
  const c = word.charCodeAt(word.length - 1) - 44032;
  return word + (c >= 0 && c < 11172 && c % 28 ? withFinal : without);
}

export function headline(s) {
  const r = s.good.filter(x => x.pct !== null);
  if (!r.length) return '기록이 쌓이면 추이가 보여요';
  const a = r[0], b = r[r.length - 1];
  if (b.pct === 100) return '모든 루틴을 잘 지켰어요';
  if (r.length === 1 || a.pct === b.pct) return `${josa(a.routine.name, '을', '를')} ${a.pct}% 지켰어요`;
  return `${josa(a.routine.name, '을', '를')} 가장 잘 지켰고, ${josa(b.routine.name, '이', '가')} 자주 빠졌어요`;
}
