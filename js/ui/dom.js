// 화면 그리기 도구: 글자 안전 처리와, 바뀐 곳만 고치는 morph
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s).replace(/[&<>"']/g, c => MAP[c]);

const keyOf = n => n.nodeType === 1 ? n.getAttribute('data-key') : null;
const alike = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && keyOf(a) === keyOf(b);

function patch(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  // 입력 중인 칸의 글자는 건드리지 않는다
  if (a.nodeName === 'INPUT' && a !== document.activeElement && a.value !== b.value) a.value = b.value;
  children(a, b);
  if (a.nodeName === 'SELECT' && a.value !== b.value) a.value = b.value;
}

function children(a, b) {
  const keyed = new Map();
  for (const n of a.childNodes) { const k = keyOf(n); if (k) keyed.set(k, n); }
  let at = a.firstChild;
  for (const want of [...b.childNodes]) {
    const k = keyOf(want), have = k ? keyed.get(k) : at;
    if (have && alike(have, want)) {
      if (have === at) at = at.nextSibling; else a.insertBefore(have, at);
      patch(have, want);
    } else a.insertBefore(want, at);
  }
  while (at) { const next = at.nextSibling; at.remove(); at = next; }
}

/** 스크롤 위치, 포커스, 진행 중인 애니메이션을 지키면서 html로 바꾼다 */
export function morph(root, html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  children(root, document.importNode(t.content, true));
}
