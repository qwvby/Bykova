// Увесь звук синтезується в браузері. Мелодія: «Щедрик» М. Леонтовича (суспільне надбання).
let ac, out, mus, timer, step = 0, next = 0, mood = 'calm';
export const snd = { on: true, music: true };
export function initAudio() {
  if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C();
  out = ac.createGain(); out.gain.value = .5; const cp = ac.createDynamicsCompressor(); out.connect(cp); cp.connect(ac.destination);
  mus = ac.createGain(); mus.gain.value = .3; const d = ac.createDelay(1), fb = ac.createGain(), w = ac.createGain(); d.delayTime.value = .31; fb.gain.value = .38; w.gain.value = .35; mus.connect(out); mus.connect(d); d.connect(fb); fb.connect(d); d.connect(w); w.connect(out);
  next = ac.currentTime + .1; timer = setInterval(sched, 60);
}
const hz = m => 440 * 2 ** ((m - 69) / 12);
function bell(t, m, v, len = 1.1, dst = mus) { for (const [k, a] of [[1, 1], [2.01, .35], [3.98, .12]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz(m) * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len / Math.sqrt(k)); o.connect(g); g.connect(dst); o.start(t); o.stop(t + len); } }
function pad(t, m, v, len) { const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = hz(m); f.type = 'lowpass'; f.frequency.value = 420; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .3); g.gain.linearRampToValueAtTime(0, t + len); o.connect(f); f.connect(g); g.connect(mus); o.start(t); o.stop(t + len); }
const M = [70, 69, 70, 67], BASS = [[55, 58, 62], [55, 58, 62], [51, 55, 58], [51, 55, 58], [48, 51, 55], [48, 51, 55], [50, 54, 57], [50, 54, 57]];
const MOOD = { calm: [.30, 0, .5], sky: [.24, 0, .6], cave: [.42, -12, .45], factory: [.21, 0, .55], boss: [.17, -5, .7], win: [.25, 5, .7] };
function sched() {
  if (!ac || ac.state !== 'running') return; if (next < ac.currentTime) next = ac.currentTime + .05;
  const [q, tr, v] = MOOD[mood];
  while (next < ac.currentTime + .25) {
    const s = step % 6, bar = Math.floor(step / 6);
    if (snd.on && snd.music) {
      const n = { 0: 0, 2: 1, 3: 2, 4: 3 }[s], sec = bar % 16; // ритм остинато 3/4
      if (n !== undefined && !(mood === 'cave' && bar % 2)) bell(next, M[n] + tr + (sec >= 8 && sec < 12 ? 12 : 0), v * (n ? .5 : .75));
      if (sec >= 4 && s % 2 === 0) bell(next, BASS[bar % 8][s / 2] + tr + 12, v * .28, 1.6);
      if (s === 0 && bar % 2 === 0) for (const m of BASS[bar % 8]) pad(next, m + tr - 12, v * .16, q * 12);
      if (mood === 'boss') { if (s % 2 === 0) noise(next, .06, 180, .5); if (s === 3) noise(next, .05, 3000, .2); } else if (mood === 'factory' && s % 3 === 0) noise(next, .03, 5000, .12);
    }
    step++; next += q;
  }
}
let nb; function noise(t, len, freq, v, type = 'bandpass', dst = out) { if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f); f.connect(g); g.connect(dst); s.start(t, Math.random() * .5, len); }
function tone(f0, f1, len, v, type = 'square', del = 0) { const t = ac.currentTime + del, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len); }
const FX = {
  step: () => noise(ac.currentTime, .07, 900 + Math.random() * 500, .14), jump: () => tone(260, 460, .13, .07, 'sine'), land: () => noise(ac.currentTime, .1, 300, .3),
  dig: () => noise(ac.currentTime, .09, 700 + Math.random() * 600, .4), brk: () => { noise(ac.currentTime, .22, 500, .7); tone(160, 60, .14, .15, 'triangle'); }, place: () => { noise(ac.currentTime, .08, 1100, .35); tone(200, 140, .08, .15, 'triangle'); },
  pick: () => tone(700, 1100, .09, .06, 'sine'), craft: () => [0, .09, .18].forEach((d, i) => tone(520 * 1.25 ** i, 540 * 1.25 ** i, .2, .1, 'triangle', d)), hit: () => { tone(320, 110, .12, .18); noise(ac.currentTime, .08, 1600, .4); },
  hurt: () => tone(300, 90, .28, .22, 'sawtooth'), die: () => tone(420, 50, .7, .2, 'sawtooth'), check: () => [0, .1, .2].forEach((d, i) => bell(ac.currentTime + d, 79 + i * 5, .3, .9, out)), lever: () => { noise(ac.currentTime, .05, 2200, .4); tone(180, 240, .07, .15); },
  bad: () => { tone(200, 150, .22, .16, 'sawtooth'); tone(150, 110, .3, .14, 'sawtooth', .14); }, good: () => [0, .08, .16, .24].forEach((d, i) => bell(ac.currentTime + d, [74, 78, 81, 86][i], .35, 1, out)), door: () => { noise(ac.currentTime, .9, 160, .9, 'lowpass'); tone(70, 50, .9, .2, 'sawtooth'); },
  star: () => [0, .1, .2, .3, .45, .6].forEach((d, i) => bell(ac.currentTime + d, [67, 70, 74, 79, 82, 86][i], .4, 1.6, out)), pad: () => tone(200, 900, .3, .14, 'sine'), throw: () => noise(ac.currentTime, .12, 1800, .22), boom: () => { noise(ac.currentTime, .8, 120, 1.3, 'lowpass'); tone(90, 30, .6, .4, 'sine'); },
  ice: () => { noise(ac.currentTime, .2, 4200, .35); tone(1500, 700, .15, .06); }, warn: () => tone(880, 880, .08, .08), roar: () => { tone(110, 55, 1.1, .35, 'sawtooth'); noise(ac.currentTime, 1, 240, .7); }, ui: () => tone(620, 720, .05, .06, 'sine'),
};
export function sfx(n, ...a) { if (ac && ac.state === 'running' && snd.on) try { FX[n]?.(...a); } catch {} }
export function note(m, v = .5) { if (ac && snd.on) bell(ac.currentTime, m, v, 1.4, out); }
export function setMood(m) { mood = m; }
export function hush(on) { if (ac && ac.state !== 'closed') (on ? ac.suspend() : ac.resume())?.catch?.(() => {}); }
