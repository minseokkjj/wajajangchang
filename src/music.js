/* 배경 음악. 소리 파일 없이 그 자리에서 한 번 만들어(32마디, 약 44초) 이어 붙여 돌린다.
   악기는 전부 숫자로 계산한다: 킥, 스네어, 하이햇, 베이스, 화음 찌르기, 아르페지오, 리드.
   한 번 만들어 두면 트는 데는 품이 거의 안 든다 (버퍼 하나를 돌려 틀 뿐이다).
   빠르기는 약 176 BPM이고, 군대가 뜨거나 보스전, 타임어택에서는 조금 더 빨라진다. */
import { SFX } from './sfx.js';

export const SR = 32000, S16 = 2720, BARS = 32;          // 16분음표 하나가 2720샘플 → 176.47 BPM, 마디가 샘플 수로 딱 떨어진다
export const LEN = BARS * 16 * S16, BPM = SR * 60 / (S16 * 4);
const TAU = Math.PI * 2, mtof = m => 440 * Math.pow(2, (m - 69) / 12);

// 화음: [베이스 음, 3화음]. 진행은 여덟 마디짜리 둘(가, 나)과 쉬어 가는 네 마디, 다시 터지는 네 마디
const CH = { Am: [33, [57, 60, 64]], F: [41, [53, 57, 60]], C: [36, [55, 60, 64]], G: [43, [55, 59, 62]], E: [40, [56, 59, 64]] };
const PROG = ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E', 'Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E', 'F', 'G', 'Am', 'Am', 'F', 'G', 'E', 'E', 'Am', 'F', 'C', 'E', 'Am', 'F', 'G', 'E'];
// 가락: 마디마다 8분음표 여덟 칸. 0은 쉼, -1은 앞 음을 이어 끈다
const TUNE_A = [
  [76, 76, 72, 76, 81, -1, 79, 76], [77, 77, 72, 77, 81, -1, 79, 77], [76, 79, 84, -1, 83, 79, 76, 79], [74, 79, 83, -1, 81, 79, 74, 71],
  [76, 76, 72, 76, 81, -1, 84, 81], [77, 81, 84, -1, 81, 77, 81, 84], [86, -1, 83, 79, 83, -1, 86, 83], [88, -1, 83, 80, 83, 88, 92, -1],
];
const TUNE_B = [
  [81, -1, 77, 81, 84, -1, 81, 77], [83, -1, 79, 83, 86, -1, 83, 79], [84, 83, 81, 79, 81, -1, 76, -1], [81, 79, 76, 72, 76, -1, 0, 0],
  [81, -1, 77, 81, 84, -1, 86, 84], [83, -1, 79, 83, 86, -1, 88, 86], [88, -1, 88, 86, 88, -1, 92, -1], [88, 86, 83, 80, 83, 86, 88, 92],
];
const ARP = [0, 1, 2, 12, 2, 1, 12, 2, 1, 0, 2, 13, 12, 2, 1, 2];          // 화음 음 번호(0~2), 12를 더하면 한 옥타브 위

// 톱니파 모서리를 다듬어 높은 음에서 지글거리지 않게 한다
function blep(t, dt) { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; }

/* 곡을 만든다. 오래 걸리는 일이라 마디마다, 마무리 단계마다 한 번씩 끊어 돌려준다(yield).
   다 끝나면 { L, R }를 돌려준다. 난수 씨앗이 정해져 있어 매번 똑같은 곡이 나온다. */
export function* build() {
  const N = LEN, L = new Float32Array(N), R = new Float32Array(N), D = new Float32Array(N);          // D: 킥에 눌리지 않는 쪽(북)
  const tmp = new Float32Array(SR * 3), kicks = [];
  let seed = 20261224; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2147483648) - 1;
  // tmp에 만든 소리를 곡 위에 얹는다. 끝을 넘어가면 앞으로 돌아가 얹는다 → 이어 붙인 자리가 티 나지 않는다
  const put = (buf, at, n, g) => { for (let i = 0, j = ((at % N) + N) % N; i < n; i++) { buf[j] += tmp[i] * g; if (++j === N) j = 0; } };

  const kick = (at, g = 1) => {
    const n = Math.floor(SR * 0.25); let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * (52 + 160 * Math.exp(-t * 40)) / SR; tmp[i] = Math.sin(ph) * Math.exp(-t * 15) * Math.min(1, i / 16) + rnd() * Math.exp(-t * 500) * 0.3; }
    put(D, at, n, 0.7 * g); kicks.push(at);
  };
  const snare = (at, g = 1) => {
    const n = Math.floor(SR * 0.2); let lp = 0;
    for (let i = 0; i < n; i++) { const t = i / SR, x = rnd(); lp += 0.22 * (x - lp); tmp[i] = (x - lp) * Math.exp(-t * 24) * 0.85 + Math.sin(TAU * 192 * t) * Math.exp(-t * 38) * 0.55; }
    put(D, at, n, 0.62 * g);
  };
  const hat = (at, g, open) => {
    const n = Math.floor(SR * (open ? 0.13 : 0.045)), k = open ? 30 : 115; let pv = 0;
    for (let i = 0; i < n; i++) { const x = rnd(); tmp[i] = (x - pv) * 0.5 * Math.exp(-i / SR * k); pv = x; }
    if (open) { put(L, at, n, g * 1.6); put(R, at, n, g * 1.8); } else put(D, at, n, g * 1.9);
  };
  const crash = (at, g = 1) => {
    const n = Math.floor(SR * 1.5); let pv = 0;
    for (let i = 0; i < n; i++) { const x = rnd(); tmp[i] = (x - pv) * 0.5 * Math.exp(-i / SR * 3.2); pv = x; }
    put(L, at, n, 0.17 * g); put(R, at + 300, n, 0.17 * g);
  };
  const riser = (at, n) => {          // 터지기 직전에 차오르는 바람 소리
    let lp = 0;
    for (let i = 0; i < n; i++) { const u = i / n, x = rnd(); lp += (0.02 + 0.5 * u * u) * (x - lp); tmp[i] = lp * u * u; }
    put(L, at, n, 0.3); put(R, at, n, 0.3);
  };
  const bass = (at, n16, m, g = 1) => {
    const n = n16 * S16 - 160, f = mtof(m), dt = f / SR; let ph = 0, a = 0, b = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR; ph += dt; if (ph >= 1) ph -= 1;
      const s = 2 * ph - 1 - blep(ph, dt) + 0.35 * Math.sin(TAU * ph), k = 1 - Math.exp(-TAU * (650 + 3200 * Math.exp(-t * 16)) / SR);
      a += k * (s - a); b += k * (a - b); tmp[i] = b * Math.min(1, i / 50) * Math.min(1, (n - i) / 260);
    }
    put(L, at, n, 0.2 * g); put(R, at, n, 0.2 * g);
  };
  const stab = (at, notes, g = 1, slow = 0) => {          // 화음 찌르기
    const n = Math.floor(SR * (slow ? 0.6 : 0.17)), k = slow ? 5 : 20; tmp.fill(0, 0, n);
    for (let v = 0; v < notes.length * 2; v++) {
      const f = mtof(notes[v >> 1]) * (v & 1 ? 1.005 : 0.995), dt = f / SR; let ph = (v * 0.37) % 1;
      for (let i = 0; i < n; i++) { ph += dt; if (ph >= 1) ph -= 1; tmp[i] += 2 * ph - 1 - blep(ph, dt); }
    }
    let lp = 0; for (let i = 0; i < n; i++) { lp += 0.7 * (tmp[i] - lp); tmp[i] = lp * Math.exp(-i / SR * k) * Math.min(1, i / 40); }
    put(L, at, n, 0.085 * g); put(R, at, n, 0.085 * g);
  };
  const arp = (at, m, pan, g = 1) => {          // 네모파 아르페지오. 16분음표 셋 뒤에 좌우를 바꿔 가며 메아리친다
    const n = Math.floor(SR * 0.1), f = mtof(m), dt = f / SR; let ph = 0;
    for (let i = 0; i < n; i++) { ph += dt; if (ph >= 1) ph -= 1; let q = ph + 0.25; if (q >= 1) q -= 1; tmp[i] = (2 * ph - 1 - blep(ph, dt) - (2 * q - 1 - blep(q, dt))) * Math.exp(-i / SR * 27) * Math.min(1, i / 24); }
    let e = 0.2 * g, p = pan;
    for (let k = 0; k < 4; k++) { put(L, at + k * 3 * S16, n, e * (1 - p) * 1.2); put(R, at + k * 3 * S16, n, e * p * 1.2); e *= 0.42; p = 1 - p; }
  };
  const lead = (at, n8, m, g = 1) => {          // 톱니파 셋을 살짝 어긋나게 겹친 리드, 음이 길면 떨린다
    const n = n8 * 2 * S16 - 240, f0 = mtof(m); let p0 = 0, p1 = 0.33, p2 = 0.71, lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR, f = f0 * (1 + 0.006 * Math.sin(TAU * 6.3 * t) * Math.min(1, Math.max(0, (t - 0.11) / 0.1))), d0 = f / SR, d1 = d0 * 1.006, d2 = d0 * 0.994;
      p0 += d0; if (p0 >= 1) p0 -= 1; p1 += d1; if (p1 >= 1) p1 -= 1; p2 += d2; if (p2 >= 1) p2 -= 1;
      const s = (2 * p0 - 1 - blep(p0, d0)) + 0.7 * (2 * p1 - 1 - blep(p1, d1)) + 0.7 * (2 * p2 - 1 - blep(p2, d2));
      lp += 0.8 * (s - lp); tmp[i] = lp * Math.min(1, i / 110) * (0.72 + 0.28 * Math.exp(-t * 9)) * Math.min(1, (n - i) / 700);
    }
    put(L, at, n, 0.15 * g); put(R, at, n, 0.15 * g); put(L, at + 3 * S16, n, 0.05 * g); put(R, at + 6 * S16, n, 0.035 * g);
  };
  const tune = (base, row, g, oct) => {
    for (let s = 0; s < 8; s++) { const m = row[s]; if (m <= 0) continue; let n8 = 1; while (s + n8 < 8 && row[s + n8] === -1) n8++; lead(base + s * 2 * S16, n8, m, g); if (oct) lead(base + s * 2 * S16, n8, m - 12, g * 0.6); }
  };

  for (let b = 0; b < BARS; b++) {
    const base = b * 16 * S16, at = s => base + s * S16, [root, tri] = CH[PROG[b]];
    const sec = b < 8 ? 0 : b < 16 ? 1 : b < 24 ? 2 : b < 28 ? 3 : 4, last = b === 7 || b === 15 || b === 23 || b === 31;
    if (b === 0 || b === 8 || b === 16 || b === 24 || b === 28) crash(base, b === 28 ? 1.3 : 1);
    if (sec !== 3) {
      for (let s = 0; s < 16; s += 4) kick(at(s));
      if (b % 4 === 3) kick(at(14), 0.8);
      snare(at(4)); snare(at(12));
      if (last) { for (let s = 8; s < 16; s++) if (s !== 12) snare(at(s), 0.35 + (s - 8) * 0.07); }          // 여덟 마디 끝의 필인
      for (let s = 0; s < 16; s++) { if (s % 4 === 2) hat(at(s), 0.3, 1); else if (s & 1) hat(at(s), sec === 0 && b < 4 ? 0.1 : 0.16, 0); }
      for (let q = 0; q < 4; q++) {          // 베이스: 킥 자리는 비우고 그 사이를 달린다
        const s = q * 4; bass(at(s + 1), 1, root, 0.8); bass(at(s + 2), 1, q === 3 ? root + 7 : root); bass(at(s + 3), 1, root + 12, 0.9);
      }
      for (let s = 2; s < 16; s += 4) stab(at(s), tri, sec === 0 ? 0.8 : 1);
    } else {
      // 숨 고르는 네 마디: 북을 빼고 화음만 깔았다가, 뒤 두 마디에서 스네어를 점점 빠르게 굴려 올린다
      if (b === 24) kick(base);
      stab(base, tri, 1.5, 1); stab(at(6), tri, 1.1, 1); stab(at(12), tri, 1.1, 1);
      for (let s = 0; s < 16; s += 2) hat(at(s), 0.12, 0);
      if (b === 26) { for (let s = 0; s < 16; s += 2) snare(at(s), 0.25 + s * 0.02); riser(base, 32 * S16 - 400); }
      if (b === 27) { for (let s = 0; s < 12; s++) snare(at(s), 0.45 + s * 0.03); for (let s = 24; s < 31; s++) snare(base + s * (S16 >> 1), 0.8 + (s - 24) * 0.04); for (let s = 0; s < 12; s += 4) kick(at(s), 0.7); }
    }
    yield b / (BARS + 6);
    for (let s = 0; s < 16; s++) { const a = ARP[s]; arp(at(s), tri[a % 12 % 3] + 12 + (a >= 12 ? 12 : 0), s & 1 ? 0.8 : 0.2, sec === 3 ? 1.25 : sec === 0 && b < 4 ? 0.8 : 1); }
    yield b / (BARS + 6);
    if (sec === 1) tune(base, TUNE_A[b - 8], 1, 0);
    else if (sec === 2) tune(base, TUNE_B[b - 16], 1, 0);
    else if (sec === 4) tune(base, TUNE_A[b - 24], 1.05, 1);
    yield b / (BARS + 6);
  }

  // 섞기: 킥이 칠 때마다 나머지를 잠깐 눌러 쿵쿵 숨 쉬게 하고(펌핑), 넘치는 소리는 둥글게 깎는다
  kicks.sort((a, b) => a - b);
  let ki = 0, since = 1e9, peak = 0; const tau = SR * 0.075, CH_N = Math.ceil(N / 24);
  for (let i = 0; i < N; i++) {
    while (ki < kicks.length && kicks[ki] <= i) { since = 0; ki++; }
    const duck = 1 - 0.62 * Math.exp(-since / tau); since++;
    const l = Math.tanh((D[i] + L[i] * duck) * 1.25), r = Math.tanh((D[i] + R[i] * duck) * 1.25);
    L[i] = l; R[i] = r; const m = Math.max(Math.abs(l), Math.abs(r)); if (m > peak) peak = m;
    if (i % CH_N === CH_N - 1) yield (BARS + 1 + i / N * 4) / (BARS + 6);
  }
  const k = peak > 0 ? 0.92 / peak : 1;
  yield 0.98;
  for (let i = 0; i < N; i++) { L[i] *= k; R[i] *= k; }
  return { L, R };
}

// ───────── 틀기 ─────────
const KEY = 'wajangchang.music';
let pcm = null, job = false, src = null, gain = null, lpf = null, cur = { r: 0, g: -1, f: 0 };

export const Music = {
  on: true, ready: false,
  get state() { return { playing: !!src, rate: cur.r, gain: cur.g, cut: cur.f }; },
  init() { try { this.on = localStorage.getItem(KEY) !== '0'; } catch (e) {} },
  // 시작 화면에 떠 있는 동안 한 번에 몇 밀리초씩만 써서 만든다 (화면이 멈칫하지 않게)
  prepare() {
    if (job || !this.on) return; job = true; const it = build();
    const run = () => {
      const t = performance.now(); let r;
      try { do r = it.next(); while (!r.done && performance.now() - t < 6); } catch (e) { return; }
      if (r.done) { pcm = r.value; this.ready = true; this.sync(); } else setTimeout(run, 10);
    };
    setTimeout(run, 400);
  },
  set(on) { this.on = on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {} if (on) this.prepare(); this.sync(); },
  // 켜져 있고, 곡이 다 만들어졌고, 소리 장치가 열려 있으면 튼다. 꺼지면 멈춘다
  sync() {
    const ac = SFX.ac;
    if (!this.on || !pcm || !ac) { if (src) { try { src.stop(); } catch (e) {} src.disconnect(); src = null; cur = { r: 0, g: -1, f: 0 }; } return; }
    if (src) return;
    try {
      const buf = ac.createBuffer(2, LEN, SR); buf.getChannelData(0).set(pcm.L); buf.getChannelData(1).set(pcm.R);
      if (!gain) { lpf = ac.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = 18000; lpf.Q.value = 0.5; gain = ac.createGain(); gain.gain.value = 0; lpf.connect(gain); gain.connect(ac.destination); }
      src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(lpf); src.start();
    } catch (e) { src = null; }
  },
  // heat: 0 평소, 1 군대 출동, 2 타임어택, 3 보스전이나 타임어택 막판. dim: 상점, 기록, 시작 화면처럼 놀이가 멈춘 동안
  step(heat, dim) {
    if (!src) { if (this.on && pcm && SFX.ac) this.sync(); return; }
    const t = SFX.ac.currentTime, r = [1, 1.03, 1.05, 1.09][heat] || 1, g = SFX.muted ? 0 : dim ? 0.13 : 0.3, f = dim ? 900 : 18000;
    if (r !== cur.r) { src.playbackRate.setTargetAtTime(r, t, 0.5); cur.r = r; }
    if (g !== cur.g) { gain.gain.setTargetAtTime(g, t, 0.12); cur.g = g; }
    if (f !== cur.f) { lpf.frequency.setTargetAtTime(f, t, 0.15); cur.f = f; }
  },
};
