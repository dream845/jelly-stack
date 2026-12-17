// 젤리 소리: 음이 통통 휘었다가 제자리로 돌아온다. 소리 파일 없이 그때그때 만든다.
let audio = null;
export const prefs = { sound: true, buzz: true };

function boing(f, { at = 0, from = .55, len = .32, type = 'sine', vol = .3 } = {}) {
  if (!prefs.sound) return;
  try {
    audio ||= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime + at, v = audio.createOscillator(), g = audio.createGain();
    v.type = type;
    v.frequency.setValueAtTime(f * from, t);
    v.frequency.exponentialRampToValueAtTime(f * 1.25, t + .06);
    v.frequency.exponentialRampToValueAtTime(f * .92, t + .13);
    v.frequency.exponentialRampToValueAtTime(f, t + .2);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + .015);
    g.gain.exponentialRampToValueAtTime(.0001, t + len);
    v.connect(g).connect(audio.destination);
    v.start(t);
    v.stop(t + len + .02);
  } catch { /* 소리를 낼 수 없는 기기에서는 조용히 넘어간다 */ }
}
const buzz = ms => { if (prefs.buzz) navigator.vibrate?.(ms); };
const note = i => [262, 294, 330, 392, 440][i % 5] * 2 ** Math.min(3, Math.floor(i / 5));

export const sound = {
  tap(i, good) { buzz(good ? 12 : 30); good ? boing(note(i)) : boing(150, { type: 'triangle', from: 1.5 }); },
  add(i, good) { buzz(good ? 12 : 30); good ? boing(note(i), { at: .22 }) : boing(130, { at: .22, type: 'triangle', from: 1.6, len: .4 }); },
  complete() { [523, 659, 784, 1047].forEach((f, j) => boing(f, { at: .25 + j * .11, vol: .22 })); }
};
