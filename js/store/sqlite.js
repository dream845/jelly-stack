// 휴대폰용 저장소. engine은 SQL을 실행하는 얇은 다리다.
//   query(sql) → 행 배열,  batch([[sql, 값들], ...]) → 모두 되거나 모두 안 되는 한 묶음

/** 표 모양의 버전. 바꿀 때는 1을 올리고 UPGRADES에 이전 → 다음 명령을 더한다. 이미 있는 명령은 고치지 않는다. */
export const UPGRADES = [
  [
    'CREATE TABLE logs (id TEXT PRIMARY KEY NOT NULL, routine_id TEXT NOT NULL, day TEXT NOT NULL, at INTEGER NOT NULL, amount INTEGER NOT NULL)',
    'CREATE INDEX logs_day ON logs (day)',
    'CREATE TABLE meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)',
    'CREATE TABLE old_logs (id TEXT PRIMARY KEY NOT NULL, routine_id TEXT NOT NULL, day TEXT NOT NULL, at INTEGER NOT NULL, amount INTEGER NOT NULL)',
    'CREATE TABLE old_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)'
  ]
];

const PUT_LOG = 'INSERT OR REPLACE INTO logs (id, routine_id, day, at, amount) VALUES (?, ?, ?, ?, ?)';
const PUT_META = 'INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)';
const logArgs = l => [l.id, l.routineId, l.day, l.at, l.amount];
const meta = (key, value) => [PUT_META, [key, JSON.stringify(value)]];

export async function sqliteAdapter(engine) {
  const [{ user_version: have }] = await engine.query('PRAGMA user_version');
  if (have > UPGRADES.length) throw new Error('더 새로운 버전의 앱에서 만든 데이터예요. 앱을 먼저 업데이트해 주세요');
  for (let v = have; v < UPGRADES.length; v++) await engine.batch([...UPGRADES[v].map(sql => [sql, []]), [`PRAGMA user_version = ${v + 1}`, []]]);

  const read = async (logs, table) => {
    const m = Object.fromEntries((await engine.query(`SELECT key, value FROM ${table}`)).map(r => [r.key, JSON.parse(r.value)]));
    if (m.schema === undefined) return null;
    const rows = await engine.query(`SELECT id, routine_id, day, at, amount FROM ${logs} ORDER BY at, rowid`);
    return { schema: m.schema, routines: m.routines, settings: m.settings, logs: rows.map(r => ({ id: r.id, routineId: r.routine_id, day: r.day, at: r.at, amount: r.amount })) };
  };

  return {
    kind: 'sqlite',
    load: () => read('logs', 'meta'),
    replaceAll: (d, keepCopy) => engine.batch([
      ...(keepCopy ? ['DELETE FROM old_logs', 'DELETE FROM old_meta', 'INSERT INTO old_logs SELECT * FROM logs', 'INSERT INTO old_meta SELECT * FROM meta'].map(sql => [sql, []]) : []),
      ['DELETE FROM logs', []],
      ...d.logs.map(l => [PUT_LOG, logArgs(l)]),
      meta('schema', d.schema), meta('routines', d.routines), meta('settings', d.settings)
    ]),
    putLog: l => engine.batch([[PUT_LOG, logArgs(l)]]),
    deleteLog: id => engine.batch([['DELETE FROM logs WHERE id = ?', [id]]]),
    putRoutines: list => engine.batch([meta('routines', list)]),
    putSettings: s => engine.batch([meta('settings', s)]),
    previousCopy: () => read('old_logs', 'old_meta')
  };
}
