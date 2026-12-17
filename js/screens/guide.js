// 처음 열 때의 안내: 반가워요 → (휴대폰 브라우저면) 홈 화면에 추가 → 루틴 고르기 → 하루가 바뀌는 시각
import { planOn, planText } from '../core/routines.js';
import { native, ios, otherBrowser, installed, canInstall, installReady, install } from '../platform.js';
import { pickBackup } from './manage.js';
import { esc } from '../ui/dom.js';
import { icon, routineIcon, ringSvg, ringColors, line, HONEY } from '../ui/jelly.js';

let steps = [], at = 0;
// 안내 중간에 홈 화면에 추가하고 아이콘으로 다시 열면 이어서 보여주려고, 어디까지 봤는지 적어 둔다.
// 안드로이드는 브라우저와 설치한 앱이 이 기록을 함께 쓰고, 아이폰은 따로 쓴다.
const SEEN = 'jelly-stack-guide';
const seen = () => { try { return localStorage.getItem(SEEN); } catch { return null; } };
const remember = step => { try { step ? localStorage.setItem(SEEN, step) : localStorage.removeItem(SEEN); } catch { /* 적지 못하면 처음부터 보여줄 뿐이다 */ } };
const first = app => !app.store.data.settings.guided;
const share = '<svg aria-label="공유" role="img" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-4px"><path d="M8 9H6.5A1.5 1.5 0 0 0 5 10.5v9A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 17.5 9H16M12 3v12M8.5 6.5 12 3l3.5 3.5"/></svg>';
const dots = '<b style="letter-spacing:1px">⋮</b>';
const list = items => `<ol class="howto">${items.map(t => `<li><span>${t}</span></li>`).join('')}</ol>`;
const note = (text, kind = '') => `<p class="card note ${kind}">${text}</p>`;

function hero(store) {
  const good = store.data.routines.filter(r => r.kind === 'good' && !r.archived);
  const pick = (good.length ? good : store.data.routines).slice(0, 3);
  return `<div class="hero" aria-hidden="true"><svg class="plate" width="300" height="70" viewBox="0 0 300 70"><ellipse cx="150" cy="39" rx="143" ry="27" fill="var(--plate)"/><ellipse cx="150" cy="29" rx="143" ry="27" fill="#fff"/></svg>
${pick.map((r, i) => { const w = 240 - i * 14, c = ringColors(r); return `<div class="ring" style="left:50%;margin-left:${-w / 2}px;bottom:${26 + i * 44}px;width:${w}px;color:${c.text}"><span class="wob" style="animation-delay:${-i * .35}s">${ringSvg(w, c, -i * .35)}<span class="lab" style="bottom:15px">${routineIcon(r, 26)}${esc(r.short)}</span></span></div>`; }).join('')}</div>`;
}

const VIEWS = {
  added: app => `${hero(app.store)}
<h1>${ios ? '홈 화면에서 열었어요' : '홈 화면에 잘 추가됐어요'}</h1>
<p class="sub">이어서 쓸 루틴과 하루가 바뀌는 시각만 정하면 끝이에요.</p>
${ios ? note('앞으로는 이 아이콘으로 열어서 쓰세요. 사파리에서 쌓은 기록이 있다면, 사파리에서 <b>관리 → 백업 파일 저장</b>을 한 뒤 아래 <b>백업 파일로 시작하기</b>로 가져올 수 있어요.') : ''}`,

  hello: app => `${hero(app.store)}
<h1>젤리스택에 오신 걸 환영해요</h1>
<ul class="points">
<li>${icon('star', 30, { colors: HONEY })}<span>할 일을 할 때마다 눌러서 오늘의 젤리를 하나씩 쌓아요.</span></li>
<li>${icon('moon', 30, { colors: ['#b7aec4', '#8d84a0', '#4e4660'], good: false })}<span>줄이고 싶은 것은 아래 줄에 기록하면, 괜찮은 횟수를 넘을 때 알려줘요.</span></li>
<li>${icon('leaf', 30)}<span>기록은 이 기기에만 저장되고 어디에도 보내지 않아요.</span></li>
</ul>`,

  home: () => ios ? `<h1>홈 화면에 추가하세요</h1>
<p class="sub">앱처럼 아이콘으로 열리고, 인터넷이 없어도 쓸 수 있어요.</p>
${otherBrowser ? note('지금 브라우저에서는 홈 화면에 추가가 안 될 수 있어요. 주소를 복사해 <b>사파리</b>에서 열어 주세요.<button type="button" class="btn" style="width:100%;margin-top:10px" data-act="copy">주소 복사하기</button>', 'warn') : ''}
${list([`화면 아래의 ${share} 공유 버튼을 눌러요. 아이패드는 위쪽에 있어요.`, '목록을 위로 올려 <b>홈 화면에 추가</b>를 눌러요.', '오른쪽 위의 <b>추가</b>를 누르면 끝이에요.'])}
${note('<b>홈 화면의 젤리스택 아이콘으로 열어서 쓰세요.</b> 아이폰은 사파리와 홈 화면 앱의 기록을 따로 보관해서, 사파리에서 쌓은 기록은 홈 화면 앱에 보이지 않아요. 사파리에서만 쓰면 오래 열지 않을 때 기록이 지워질 수도 있어요.')}`
    : `<h1>홈 화면에 추가하세요</h1>
<p class="sub">앱처럼 아이콘으로 열리고, 인터넷이 없어도 쓸 수 있어요. 지금까지의 기록도 그대로 이어져요.</p>
${otherBrowser ? note('지금 브라우저에서는 설치가 안 될 수 있어요. 주소를 복사해 <b>크롬</b>에서 열어 주세요.<button type="button" class="btn" style="width:100%;margin-top:10px" data-act="copy">주소 복사하기</button>', 'warn') : ''}
${installReady() ? '<button type="button" class="btn main" style="width:100%" data-act="install">홈 화면에 설치하기</button><p class="sub" style="margin:2px 4px 0">버튼이 안 되면 아래처럼 해 보세요.</p>' : ''}
${list([`브라우저 오른쪽 위의 ${dots} 메뉴를 눌러요.`, '<b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 눌러요.', '<b>설치</b>나 <b>추가</b>를 누르면 끝이에요.'])}`,

  pick: ({ store }) => {
    const row = r => `<button type="button" class="set" data-key="${r.id}" data-act="toggle" data-arg="${r.id}" aria-pressed="${!r.archived}">${routineIcon(r, 34)}<span style="flex:1;min-width:0"><b class="cut" style="display:block">${esc(r.name)}</b><span class="sub small">${planText(r, planOn(r, store.day) || r.plans[0])}</span></span><span class="switch"></span></button>`;
    const group = (kind, name) => { const l = store.data.routines.filter(r => r.kind === kind); return l.length ? `<h2>${name}</h2><section class="card list" style="padding:2px 14px">${l.map(row).join('')}</section>` : ''; };
    return `<h1>무엇을 쌓을까요?</h1>
<p class="sub">요산 관리에 도움이 되는 것들을 넣어 두었어요. 쓰지 않을 것은 꺼 두세요. 횟수를 바꾸거나 새 루틴을 만드는 것은 나중에 <b>관리</b>에서 할 수 있어요.</p>
${group('good', '하면 좋은 것')}${group('bad', '줄이고 싶은 것')}`;
  },

  rhythm: ({ store }) => {
    const s = store.data.settings;
    const flip = (k, n, t) => `<button type="button" class="set" data-act="flip" data-arg="${k}" aria-pressed="${s[k]}"><span><b>${n}</b><span class="sub small" style="display:block">${t}</span></span><span class="switch"></span></button>`;
    return `<h1>하루는 언제 바뀌나요?</h1>
<p class="sub">늦게 자는 편이라면 새벽에 바뀌게 하세요. 새벽 4시로 두면, 새벽 1시에 마신 물도 전날 기록이 돼요.</p>
<section class="card" style="padding:4px 14px"><label class="set"><span><b>하루가 바뀌는 시각</b></span><select data-change="dayStart">${[0, 1, 2, 3, 4, 5, 6].map(h => `<option value="${h}" ${h === s.dayStart ? 'selected' : ''}>${h ? `새벽 ${h}시` : '밤 12시'}</option>`).join('')}</select></label>
${flip('sound', '효과음', '젤리를 누르거나 쌓을 때')}${ios ? '' : flip('buzz', '진동', '누를 때 손끝에 톡')}</section>
${note('<b>가끔 백업해 두세요.</b> 기록은 이 기기에만 있어서, 기기를 바꾸거나 앱을 지우면 사라져요. <b>관리 → 백업 파일 저장</b>으로 언제든 파일로 남길 수 있어요.')}`
  }
};

function finish(app) {
  if (!first(app)) return app.go('manage', true);
  app.store.set({ guided: true });
  remember(null);
  app.go('home', true);
  app.toast('첫 젤리를 쌓아보세요');
}

export const guide = {
  nav: null,
  enter(app) {
    at = 0;
    if (app.route.arg === 'home') { steps = ['home']; return; }
    const was = first(app) ? seen() : null;
    // 홈 화면 아이콘으로 처음 열었으면 인사부터 하고 루틴 고르기로 넘어간다
    if (installed() && !native && (ios || was === 'home' || was === 'pick' || was === 'rhythm')) { steps = ['added', 'pick', 'rhythm']; return; }
    steps = ['hello', ...(canInstall() ? ['home'] : []), 'pick', 'rhythm'];
    at = Math.max(0, steps.indexOf(was));
  },
  view(app) {
    const step = steps[at], last = at === steps.length - 1, firstRun = first(app);
    if (firstRun && step !== 'added') remember(step);
    const label = last ? (firstRun ? '시작하기' : '닫기') : step === 'home' && ios && !otherBrowser ? '사파리에서 계속 쓰기' : '다음';
    return `
<header class="top back guidebar">${at > 0 || !firstRun ? `<button type="button" class="ib" data-act="prev" aria-label="뒤로">${line.back()}</button>` : '<span class="ib"></span>'}
<span class="steps" aria-label="${at + 1}/${steps.length}단계">${steps.map((_, i) => `<i${i === at ? ' class="on"' : ''}></i>`).join('')}</span>
${firstRun && !last ? '<button type="button" class="textbtn sub" data-act="skip">건너뛰기</button>' : '<span class="ib"></span>'}</header>
<div class="scroll page guide" data-key="${step}">${VIEWS[step](app)}</div>
<div class="foot"><button type="button" class="btn main" data-act="next">${label}</button>${(step === 'hello' || step === 'added') && firstRun ? '<button type="button" class="btn" style="width:100%;margin-top:8px;background:none" data-act="restore">백업 파일로 시작하기</button>' : ''}</div>`;
  },
  /** 휴대폰의 뒤로 가기. 처음 화면이면 false */
  back(app) {
    if (at > 0) { at -= 1; app.render(); return true; }
    if (!first(app)) { app.go('manage', true); return true; }
    return false;
  },
  actions: {
    next(app) { if (at < steps.length - 1) { at += 1; app.render(); document.querySelector('.guide')?.scrollTo(0, 0); } else finish(app); },
    prev(app) { guide.back(app); },
    skip: finish,
    toggle(app, id) { app.store.archive(id, !app.store.routine(id).archived); app.render(); },
    flip(app, k) { app.store.set({ [k]: !app.store.data.settings[k] }); app.applyLook(); app.render(); },
    restore(app) { pickBackup(app, () => { if (app.store.data.settings.guided) app.go('home', true); else app.render(); }); },
    async install(app) { if (await install()) app.toast('설치했어요. 홈 화면의 젤리스택으로 열어 보세요'); app.render(); },
    async copy(app) {
      const url = location.href.split('#')[0];
      try { await navigator.clipboard.writeText(url); app.toast('주소를 복사했어요'); } catch { app.toast(url); }
    }
  },
  changes: { dayStart(app, v) { app.store.set({ dayStart: Number(v) }); app.render(); } }
};
