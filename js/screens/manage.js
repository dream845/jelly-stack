// 관리: 루틴 목록, 백업, 설정, 보관한 루틴
import { planOn, planText } from '../core/routines.js';
import { toBackup, fromBackup } from '../core/data.js';
import { native, saveFile, canInstall } from '../platform.js';
import { THEMES } from '../data/themes.js';
import { esc } from '../ui/dom.js';
import { icon, routineIcon, line, HONEY } from '../ui/jelly.js';

const when = t => t ? new Date(t).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '아직 없음';

export const manage = {
  nav: 'manage',
  view({ store }) {
    const { routines, settings } = store.data, live = routines.filter(r => !r.archived), kept = routines.length - live.length;
    const row = r => `<div class="item" data-key="${r.id}" data-id="${r.id}"><a href="#/edit/${r.id}">${routineIcon(r, 36)}<b class="cut">${esc(r.name)}</b><span class="sub">${planText(r, planOn(r, store.day) || r.plans[0])}</span></a><button type="button" class="ib grip" data-grip aria-label="${esc(r.name)} 순서 바꾸기, 위아래 화살표 키로도 옮길 수 있어요">${line.grip(20, 2.4)}</button></div>`;
    const list = (kind, cls) => { const l = live.filter(r => r.kind === kind); return l.length ? `<section class="card list ${cls}" data-key="${kind}" data-list>${l.map(row).join('')}</section>` : ''; };
    return `
<header class="top"><h1>내 루틴</h1><a class="btn main" style="min-height:46px;border-radius:23px;padding:0 18px" href="#/edit">${line.plus(20)}추가</a></header>
<div class="scroll page">
${list('good', '')}${list('bad', 'bads-list')}
${live.length ? '' : '<p class="sub" style="margin:8px 4px">추가를 눌러 첫 루틴을 만들어 보세요.</p>'}
${canInstall() ? `<a class="card" data-key="install" style="display:flex;align-items:center;gap:12px;padding:12px 14px" href="#/guide/home">${icon('star', 36, { colors: HONEY })}<span style="flex:1"><b>홈 화면에 추가하기</b><span class="sub small" style="display:block">아이콘으로 열고, 인터넷 없이도 써요</span></span>${line.next(20)}</a>` : ''}
<a class="card" data-key="theme" style="display:flex;align-items:center;gap:12px;height:60px;padding:0 14px" href="#/theme">${icon('star', 36, { colors: HONEY })}<b>꾸미기</b><span class="sub" style="margin-left:auto">${THEMES[settings.theme].name} 배경, 소리, 움직임</span></a>
<section class="card" data-key="backup"><h2>기록 보관</h2><div class="set"><span>마지막 백업</span><span class="sub">${when(settings.lastBackup)}</span></div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button type="button" class="btn main" data-act="backup">백업 파일 저장</button><button type="button" class="btn" data-act="restore">백업에서 복원</button></div></section>
<section class="card" data-key="settings" style="padding-bottom:4px"><h2>설정</h2>
<label class="set"><span>하루가 바뀌는 시각</span><select data-change="dayStart">${[0, 1, 2, 3, 4, 5, 6].map(h => `<option value="${h}" ${h === settings.dayStart ? 'selected' : ''}>${h ? `새벽 ${h}시` : '밤 12시'}</option>`).join('')}</select></label>
<a class="set" href="#/archive"><span>보관한 루틴</span><span class="sub">${kept}개</span></a>
<a class="set" href="#/guide"><span>처음 안내 다시 보기</span>${line.next(20)}</a></section>
</div>`;
  },
  actions: {
    async backup(app) {
      const { store } = app, now = store.now();
      try {
        if (!await saveFile(`젤리스택-백업-${store.day}.json`, toBackup(store.data, now))) return;
      } catch (e) { return app.toast(e.message); }
      await store.set({ lastBackup: now.getTime() });
      app.render();
      app.toast('백업 파일을 저장했어요');
    },
    restore(app) { pickBackup(app, () => {}); }
  },
  changes: { dayStart(app, v) { app.store.set({ dayStart: Number(v) }); app.render(); } },
  after(app) { document.querySelectorAll('[data-list]').forEach(el => sortable(el, ids => reorder(app, ids))); }
};

/** 백업 파일을 골라 확인을 받은 뒤 바꾼다. 바꾸고 나면 done을 부른다. */
export function pickBackup(app, done) {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: native ? '*/*' : '.json,application/json' });
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      const next = fromBackup(await file.text()), now = app.store.data;
      app.ask({
        title: '이 백업으로 바꿀까요?', body: `백업: 루틴 ${next.routines.length}개, 기록 ${next.logs.length}개\n지금: 루틴 ${now.routines.length}개, 기록 ${now.logs.length}개\n지금 기록은 백업 내용으로 모두 바뀌어요.`, ok: '바꾸기',
        run: async () => { try { await app.store.restore(next); app.applyLook(); app.render(); done(); app.toast('백업에서 복원했어요'); } catch (e) { app.toast(e.message); } }
      });
    } catch (e) { app.toast(e.message); }
  };
  input.click();
}

function reorder(app, ids) {
  const { store } = app, moved = ids.map(id => store.routine(id));
  let i = 0;
  store.setRoutines(store.data.routines.map(r => ids.includes(r.id) ? moved[i++] : r));
  app.render();
}

/** 손잡이를 끌거나 화살표 키로 순서를 바꾼다 */
function sortable(list, save) {
  if (list.sortable) return;
  list.sortable = true;
  const ids = () => [...list.children].map(e => e.dataset.id);
  list.addEventListener('pointerdown', e => {
    const grip = e.target.closest('[data-grip]');
    if (!grip) return;
    const item = grip.closest('.item'), before = ids().join();
    let y = e.clientY;
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    item.classList.add('drag');
    const move = ev => {
      const dy = ev.clientY - y, prev = item.previousElementSibling, next = item.nextElementSibling, h = item.offsetHeight;
      if (dy > h / 2 && next) { next.after(item); y += h; grip.setPointerCapture(ev.pointerId); }
      else if (dy < -h / 2 && prev) { prev.before(item); y -= h; grip.setPointerCapture(ev.pointerId); }
      item.style.transform = `translateY(${ev.clientY - y}px)`;
    };
    const end = () => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', end);
      grip.removeEventListener('pointercancel', end);
      item.classList.remove('drag');
      item.style.transform = '';
      if (ids().join() !== before) save(ids());
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
  });
  list.addEventListener('keydown', e => {
    const grip = e.target.closest('[data-grip]'), item = grip?.closest('.item');
    const to = e.key === 'ArrowUp' ? item?.previousElementSibling : e.key === 'ArrowDown' ? item?.nextElementSibling : null;
    if (!item || !to) return;
    e.preventDefault();
    e.key === 'ArrowUp' ? to.before(item) : to.after(item);
    grip.focus();
    save(ids());
  });
}

export const archive = {
  nav: 'manage',
  view({ store }) {
    const l = store.data.routines.filter(r => r.archived);
    return `
<header class="top back"><a class="ib" href="#/manage" aria-label="뒤로">${line.back()}</a><h1>보관한 루틴</h1></header>
<div class="scroll page" style="padding-top:10px">${l.length ? `<section class="card list">${l.map(r => `<div class="item" data-key="${r.id}">${routineIcon(r, 36)}<b class="cut" style="margin-left:12px;flex:1">${esc(r.name)}</b><button type="button" class="textbtn" data-act="unarchive" data-arg="${r.id}"><b>다시 쓰기</b></button></div>`).join('')}</section>` : ''}
<p class="sub" style="margin:0 4px">${l.length ? '보관한 루틴의 지난 기록은 달력에 그대로 남아 있어요.' : '보관한 루틴이 없어요. 루틴을 눌러 보관할 수 있어요.'}</p></div>`;
  },
  actions: { unarchive(app, id) { app.store.archive(id, false); app.render(); app.toast('다시 쓸 수 있어요'); } }
};
