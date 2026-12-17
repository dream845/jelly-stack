// 브라우저용 저장소. 휴대폰 앱에서는 같은 함수를 가진 SQLite 저장소로 바꾼다.
const done = req => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });

export async function indexedDbAdapter(name = 'jelly-stack') {
  const open = indexedDB.open(name, 1);
  open.onupgradeneeded = () => {
    open.result.createObjectStore('logs', { keyPath: 'id' });
    open.result.createObjectStore('meta');
  };
  const db = await done(open);
  db.onversionchange = () => db.close();

  // 한 묶음의 쓰기는 모두 되거나 모두 안 되거나 둘 중 하나다
  const write = fn => new Promise((ok, no) => {
    const tx = db.transaction(['logs', 'meta'], 'readwrite');
    tx.oncomplete = () => ok();
    tx.onerror = tx.onabort = () => no(tx.error || new Error('저장이 취소됐어요'));
    fn(tx.objectStore('logs'), tx.objectStore('meta'));
  });
  const read = async () => {
    const tx = db.transaction(['logs', 'meta']), m = tx.objectStore('meta');
    const [logs, schema, routines, settings] = await Promise.all([
      done(tx.objectStore('logs').getAll()), done(m.get('schema')), done(m.get('routines')), done(m.get('settings'))
    ]);
    return schema === undefined ? null : { schema, routines, settings, logs: logs.sort((a, b) => a.at - b.at) };
  };

  return {
    kind: 'indexeddb',
    load: read,
    async replaceAll(d, keepCopy) {
      const old = keepCopy ? await read() : null;
      return write((logs, meta) => {
        if (old) meta.put(old, 'previous');
        logs.clear();
        d.logs.forEach(l => logs.put(l));
        meta.put(d.schema, 'schema');
        meta.put(d.routines, 'routines');
        meta.put(d.settings, 'settings');
      });
    },
    putLog: l => write(logs => logs.put(l)),
    deleteLog: id => write(logs => logs.delete(id)),
    putRoutines: list => write((_, meta) => meta.put(list, 'routines')),
    putSettings: s => write((_, meta) => meta.put(s, 'settings')),
    previousCopy: () => done(db.transaction('meta').objectStore('meta').get('previous'))
  };
}
