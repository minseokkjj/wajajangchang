/* 소리는 전부 Web Audio로 그 자리에서 합성한다. 파일을 받지 않으니 용량이 0이다. v는 거리에 따른 음량(0~1). */
let ac = null, out = null, nbuf = null, muted = false, eng = null, flame = null;
const last = {};
const r = (a, b) => a + Math.random() * (b - a);

function ok(key, gap, v) {
  if (!ac || muted || v < 0.03) return false;
  const t = ac.currentTime; if (last[key] !== undefined && t - last[key] < gap) return false;
  last[key] = t; return true;
}
function noise(dur, type, f0, f1, q, g, delay = 0) {
  const t = ac.currentTime + delay, src = ac.createBufferSource(), f = ac.createBiquadFilter(), ga = ac.createGain();
  src.buffer = nbuf; src.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  ga.gain.setValueAtTime(g, t); ga.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(ga); ga.connect(out); src.start(t, Math.random()); src.stop(t + dur + 0.03);
}
function tone(type, f0, f1, dur, g, delay = 0) {
  const t = ac.currentTime + delay, o = ac.createOscillator(), ga = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  ga.gain.setValueAtTime(g, t); ga.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(ga); ga.connect(out); o.start(t); o.stop(t + dur + 0.03);
}

export const SFX = {
  init() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 7; comp.attack.value = 0.003; comp.release.value = 0.2;
      out = ac.createGain(); out.gain.value = muted ? 0 : 0.8; out.connect(comp); comp.connect(ac.destination);
      nbuf = ac.createBuffer(1, Math.floor(ac.sampleRate * 1.5), ac.sampleRate);
      const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  },
  get muted() { return muted; },
  get ac() { return ac; },
  // 탭이 가려지면 소리 장치를 통째로 재운다 (음악이 뒤에서 계속 울리지 않게)
  hush(on) { if (!ac) return; try { if (on) ac.suspend(); else ac.resume(); } catch (e) {} },
  mute(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.8; },
  glass(v = 1) { if (!ok('glass', .05, v)) return; noise(.3, 'highpass', 2600, 6500, .7, .45 * v); for (let i = 0; i < 4; i++) { const f = r(2200, 6200); tone('sine', f, f * .97, r(.08, .26), .1 * v, r(0, .1)); } },
  crunch(v = 1) { if (!ok('crunch', .05, v)) return; noise(.14, 'bandpass', 1100, 350, 1.2, .7 * v); tone('square', 180, 70, .07, .16 * v); },
  wood(v = 1) { if (!ok('wood', .05, v)) return; noise(.14, 'bandpass', 950, 280, 2, .8 * v); tone('triangle', 230, 85, .09, .4 * v); },
  metal(v = 1) { if (!ok('metal', .06, v)) return; tone('square', 830, 810, .22, .06 * v); tone('sine', 1240, 1225, .3, .14 * v); noise(.07, 'bandpass', 1500, 500, 1, .5 * v); },
  thud(v = 1) { if (!ok('thud', .05, v)) return; tone('sine', 150, 45, .14, .7 * v); noise(.08, 'lowpass', 520, 120, .7, .45 * v); },
  rubble(v = 1) { if (!ok('rubble', .08, v)) return; noise(.9, 'lowpass', 1100, 90, 1, .95 * v); tone('sine', 95, 35, .6, .6 * v); noise(.5, 'bandpass', 2200, 600, .8, .3 * v, .05); },
  boom(v = 1, big) { if (!ok('boom', .06, v)) return; noise(big ? 1.0 : .6, 'lowpass', big ? 1700 : 2300, 45, .8, 1.1 * v); tone('sine', big ? 110 : 150, 28, big ? .8 : .45, .95 * v); noise(.06, 'highpass', 2200, 900, .5, .5 * v); },
  crash(v = 1) { if (!ok('crash', .08, v)) return; noise(.25, 'bandpass', 900, 250, 1, .9 * v); tone('square', 140, 50, .15, .3 * v); noise(.2, 'highpass', 3000, 5000, .7, .25 * v, .02); },
  whoosh(v = 1) { if (!ok('whoosh', .12, v)) return; noise(.18, 'bandpass', 480, 1900, 1.5, .22 * v); },
  splash(v = 1) { if (!ok('splash', .08, v)) return; noise(.4, 'bandpass', 1300, 480, .9, .5 * v); },
  coin(v = 1, step = 0) { if (!ok('coin', .06, v)) return; const f = 1300 * Math.pow(1.0595, Math.min(step, 26)); tone('sine', f, f, .1, .09 * v); tone('sine', f * 1.5, f * 1.5, .18, .05 * v, .03); },
  // 망치가 뭔가에 맞는 소리: 묵직한 저음 + 날카로운 딱 소리
  smack(v = 1, big) { if (!ok('smack', .04, v)) return; tone('sine', big ? 130 : 170, 38, big ? .2 : .12, 1.0 * v); tone('square', 240, 70, .05, .22 * v); noise(.05, 'highpass', 2400, 900, .7, .55 * v); if (big) noise(.28, 'lowpass', 900, 80, .8, .8 * v); },
  slam(v = 1) { if (!ok('slam', .1, v)) return; tone('sine', 95, 26, .5, 1.1 * v); noise(.45, 'lowpass', 1400, 60, .8, 1.0 * v); noise(.07, 'highpass', 2000, 700, .6, .5 * v); },
  shot(v = 1) { if (!ok('shot', .045, v)) return; noise(.07, 'bandpass', 2400, 700, .8, .5 * v); tone('square', 520, 150, .05, .16 * v); },
  cannon(v = 1) { if (!ok('cannon', .2, v)) return; tone('sine', 120, 30, .5, 1.1 * v); noise(.5, 'lowpass', 1500, 70, .8, 1.0 * v); },
  ouch() { if (!ok('ouch', .12, 1)) return; tone('sawtooth', 300, 110, .13, .3); noise(.08, 'bandpass', 700, 300, 1, .4); },
  tick() { if (!ok('tick', .1, 1)) return; tone('square', 1450, 1450, .03, .05); },
  door() { if (!ok('door', .2, 1)) return; tone('sine', 110, 60, .09, .5); noise(.06, 'lowpass', 700, 200, .7, .4); },
  horn() { if (!ok('horn', .25, 1)) return; tone('square', 420, 420, .3, .12); tone('square', 520, 520, .3, .1); },
  siren() { if (!ok('siren', 2.6, 1)) return; for (let i = 0; i < 6; i++) tone('sine', i % 2 ? 520 : 820, i % 2 ? 820 : 520, .42, .1, i * .42); },
  fanfare() { if (!ok('fan', 1, 1)) return; [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, i === 3 ? .5 : .16, .2, i * .11)); },
  // 엔진음: 속도에 따라 음높이가 바뀌는 지속음
  engine(on, k = 0) {
    if (!ac) return;
    if (on && !eng && !muted) {
      const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
      o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = 0.0001;
      o.connect(f); o2.connect(f); f.connect(g); g.connect(out); o.start(); o2.start(); eng = { o, o2, g, f };
    }
    if (eng) {
      const t = ac.currentTime;
      if (!on || muted) { eng.g.gain.setTargetAtTime(0.0001, t, 0.05); eng.o.stop(t + 0.3); eng.o2.stop(t + 0.3); eng = null; return; }
      const fq = 48 + k * 120; eng.o.frequency.setTargetAtTime(fq, t, 0.06); eng.o2.frequency.setTargetAtTime(fq * 0.502, t, 0.06);
      eng.f.frequency.setTargetAtTime(380 + k * 900, t, 0.08); eng.g.gain.setTargetAtTime(0.05 + k * 0.05, t, 0.08);
    }
  },
  flame(on) {
    if (!ac) return;
    if (on && !flame && !muted) {
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = nbuf; src.loop = true; f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.6; g.gain.value = 0.0001; g.gain.setTargetAtTime(0.3, ac.currentTime, 0.05);
      src.connect(f); f.connect(g); g.connect(out); src.start(); flame = { src, g };
    } else if ((!on || muted) && flame) { const t = ac.currentTime; flame.g.gain.setTargetAtTime(0.0001, t, 0.05); flame.src.stop(t + 0.3); flame = null; }
  },
};
