// 화면과 저장소 사이. 바꾼 내용을 바로 보여주고 동시에 저장한다.
import { dayOf } from '../core/dates.js';
import { firstData, migrate, clean, uid, SCHEMA } from '../core/data.js';

export class Store {
  constructor(adapter, { now = () => new Date(), onError = () => {} } = {}) {
    Object.assign(this, { adapter, now, onError });
    this.data = null;
  }

  async open() {
    const saved = await this.adapter.load();
    if (!saved) {
      this.data = firstData(dayOf(this.now()));
      await this.adapter.replaceAll(this.data);
      return;
    }
    const next = migrate(saved);
    // 버전을 올릴 때는 옛 데이터를 한 벌 남겨둔다
    if (saved.schema !== SCHEMA) await this.adapter.replaceAll(next, true);
    this.data = next;
  }
  async reload() {
    const d = await this.adapter.load();
    if (d && d.schema === SCHEMA) this.data = d;
  }

  get day() { return dayOf(this.now(), this.data.settings.dayStart); }
  routine(id) { return this.data.routines.find(r => r.id === id); }

  async #save(run) {
    try { await run(); return true; } catch (e) {
      try { await this.reload(); } catch { /* 화면에는 남아 있는 값을 보여준다 */ }
      this.onError(e);
      return false;
    }
  }

  addLog(routineId, amount, day = this.day) {
    const log = { id: uid(), routineId, day, at: this.now().getTime(), amount };
    this.data.logs.push(log);
    return { log, saved: this.#save(() => this.adapter.putLog(log)) };
  }
  /** 그날의 마지막 기록을 지운다. routineId를 주면 그 루틴에서만. */
  removeLast(day = this.day, routineId = null) {
    const i = this.data.logs.findLastIndex(l => l.day === day && (!routineId || l.routineId === routineId));
    if (i < 0) return null;
    const [log] = this.data.logs.splice(i, 1);
    return { log, saved: this.#save(() => this.adapter.deleteLog(log.id)) };
  }

  setRoutines(list) {
    this.data.routines = list;
    return this.#save(() => this.adapter.putRoutines(list));
  }
  /** 새로 만들거나 고친다. 목표는 오늘부터 바뀌고 지난날의 목표는 그대로 둔다. */
  saveRoutine(draft, plan) {
    const day = this.day, old = draft.id && this.routine(draft.id), next = { from: day, ...plan };
    if (!old) return this.setRoutines([...this.data.routines, { ...draft, id: uid(), archived: false, plans: [next] }]);
    const last = old.plans[old.plans.length - 1];
    const same = ['per', 'count', 'step'].every(k => last[k] === plan[k]) && JSON.stringify(last.days) === JSON.stringify(plan.days);
    const plans = same ? old.plans : [...old.plans.filter(p => p.from < day), next];
    return this.setRoutines(this.data.routines.map(r => r.id === old.id ? { ...old, ...draft, plans } : r));
  }
  archive(id, archived) { return this.setRoutines(this.data.routines.map(r => r.id === id ? { ...r, archived } : r)); }

  set(patch) {
    this.data.settings = { ...this.data.settings, ...patch };
    return this.#save(() => this.adapter.putSettings(this.data.settings));
  }
  /** 백업으로 바꾸기 전의 데이터는 한 벌 남겨둔다 */
  async restore(data) {
    const d = clean(data);
    d.settings.lastBackup = this.data.settings.lastBackup ?? d.settings.lastBackup;
    await this.adapter.replaceAll(d, true);
    this.data = d;
  }
}
