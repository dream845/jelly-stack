// 시험용, 그리고 저장소를 열 수 없을 때의 임시 저장소
export function memoryAdapter(initial = null) {
  let data = initial && structuredClone(initial), copy = null;
  return {
    kind: 'memory',
    async load() { return data && structuredClone(data); },
    async replaceAll(d, keepCopy) { if (keepCopy) copy = data; data = structuredClone(d); },
    async putLog(l) { data.logs.push({ ...l }); },
    async deleteLog(id) { data.logs = data.logs.filter(l => l.id !== id); },
    async putRoutines(list) { data.routines = structuredClone(list); },
    async putSettings(s) { data.settings = { ...s }; },
    async previousCopy() { return copy; }
  };
}
