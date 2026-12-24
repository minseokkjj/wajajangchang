// 밤낮과 날씨. 5분에 하루가 돈다: 낮 → 노을 → 밤 → 새벽.
// 밤에는 하늘·안개·조명이 어두워지고 간판과 창이 빛난다(core.js NIGHT). 날씨는 나라마다 다르게 비, 눈, 모래바람.
// 비·눈·모래는 카메라를 따라다니는 점/선 한 묶음이라 그리기 호출은 하나씩이다.
import { THREE, G, NIGHT, MOBILE, CALM, rand } from './core.js';
import { districtAt } from './world.js';
import { P } from './game.js';
import { HORIZON } from './sky.js';
import { hud } from './hud.js';

const DAY = 300;                               // 하루 길이(초, 게임 시간)
const C = h => new THREE.Color(h);
const TOP = [C(0x3f8fe0), C(0x4a5fa8), C(0x070c20)], HOR = [C(HORIZON), C(0xffb27a), C(0x232c4e)];
const HEMI = [C(0xcfe6ff), C(0x8794c4)], GRD = [C(0xa89c8c), C(0x3a3d55)], SUNC = [C(0xfff0d8), C(0xa9bcff)], DUSKC = C(0xffa86b);
const FLAT = [C(0xffffff), C(0x2c3552)], SEA = [C(0x2f7fb8), C(0x0b1a30)], DUSTC = C(0xd9b98a), RAINC = C(0x8e9aa6);
// 나라별 날씨 확률: [비, 눈, 모래바람]. 나머지는 맑음.
const ODDS = { kr: [0.25, 0.1, 0], jp: [0.25, 0.15, 0], cn: [0.2, 0, 0.12], us: [0.15, 0.1, 0], vn: [0.45, 0, 0], th: [0.45, 0, 0], uk: [0.7, 0.05, 0], fr: [0.3, 0.05, 0], eg: [0, 0, 0.5] };
const NAME = { rain: ['비가 온다', '바닥이 젖는다'], snow: ['눈이 온다', '부수기 좋은 날씨다'], dust: ['모래바람이 분다', '멀리는 안 보인다'], clear: ['날이 갰다', ''] };
const N = Math.round((MOBILE ? 420 : 1100) * (CALM ? 0.5 : 1));

let scene = null, sky = null, hemi = null, sun = null, setFog = null;
let kind = 'clear', amt = 0, next = 50, lastDi = -1, wasNight = false, t0 = 0;
let rain = null, flakes = null, rp = null, fp = null;
const cur = { top: C(0), hor: C(0) }, _c = C(0);
const lerp3 = (out, a, b, c, d, n) => { out.copy(a).lerp(b, d); if (n > 0) out.lerp(c, n); return out; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function roll(force) {
  const d = districtAt(P.x, P.z), o = ODDS[d.c.id] || [0.2, 0, 0], r = Math.random();
  const k = force || (r < o[0] ? 'rain' : r < o[0] + o[1] ? 'snow' : r < o[0] + o[1] + o[2] ? 'dust' : 'clear');
  next = rand(70, 110); if (k === kind) return; kind = k; if (G.time > 3) hud.toast(NAME[k][0], NAME[k][1]);
}

export const Weather = {
  get night() { return G.night || 0; },
  get kind() { return kind; },
  // 점검용: 시각(0~1)과 날씨를 정한다
  set(phase, k) { if (phase !== undefined && phase !== null) t0 = phase * DAY - G.time; if (k) { kind = k; next = 1e9; amt = 1; } },
  init(sc, sk, he, su, fogFn) {
    scene = sc; sky = sk; hemi = he; sun = su; setFog = fogFn;
    rp = new Float32Array(N * 6); fp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const x = rand(-30, 30), y = rand(0, 30), z = rand(-30, 30); rp.set([x, y, z, x, y, z], i * 6); fp.set([x, y, z], i * 3); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage));
    rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xd4e6f7, transparent: true, opacity: 0.62, depthWrite: false, fog: false })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3).setUsage(THREE.DynamicDrawUsage));
    flakes = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); flakes.frustumCulled = false; flakes.visible = false; scene.add(flakes);
    this.step(0, G.camera);
  },
  step(dt, cam) {
    // ── 시각
    const ph = ((G.time + t0) / DAY % 1 + 1) % 1;                  // 0 아침, 0.55 노을, 0.65 밤, 0.9 새벽
    const night = ph < 0.55 ? 0 : ph < 0.65 ? smooth(0.55, 0.65, ph) : ph < 0.9 ? 1 : 1 - smooth(0.9, 1, ph);
    const dusk = ph > 0.5 && ph < 0.68 ? 1 - Math.abs(ph - 0.59) / 0.09 : ph > 0.88 ? 1 - Math.abs(ph - 0.95) / 0.07 : 0, dk = Math.max(0, dusk) * 0.8;
    G.night = night;
    if (night > 0.5 !== wasNight) { wasNight = night > 0.5; if (G.time > 3) hud.toast(wasNight ? '밤이 됐다' : '아침이다', wasNight ? '간판에 불이 들어온다 · 군대는 탐조등을 켠다' : '출근 시간이다. 안 간다'); }
    // ── 날씨
    const di = districtAt(P.x, P.z).i; next -= dt;
    if (di !== lastDi) { const first = lastDi < 0; lastDi = di; const id = districtAt(P.x, P.z).c.id; if (!first || id === 'uk' || id === 'eg') roll(id === 'uk' ? 'rain' : id === 'eg' && Math.random() < 0.7 ? 'dust' : null); }
    else if (next <= 0) roll();
    amt += ((kind === 'clear' ? 0 : 1) - amt) * Math.min(1, dt * 0.5); const wet = kind === 'clear' ? amt : amt;
    const out = !G.inside, dust = kind === 'dust' ? amt : 0, grey = kind === 'rain' || kind === 'snow' ? amt : 0;
    const ln = out ? night : 0; NIGHT.value = ln;          // 건물 안은 언제나 불이 켜져 있다
    // ── 색
    lerp3(cur.top, TOP[0], TOP[2], TOP[1], night, dk * 0.5); lerp3(cur.hor, HOR[0], HOR[2], HOR[1], night, dk);
    if (grey > 0) { _c.copy(RAINC).multiplyScalar(1 - night * 0.8); cur.top.lerp(_c, grey * 0.7); cur.hor.lerp(_c, grey * 0.6); }
    if (dust > 0) { _c.copy(DUSTC).multiplyScalar(1 - night * 0.75); cur.top.lerp(_c, dust * 0.8); cur.hor.lerp(_c, dust); }
    const u = sky.dome.material.uniforms; u.top.value.copy(cur.top); u.hor.value.copy(cur.hor); u.gk.value = (1 - night * 0.6) * (1 - wet * 0.8);
    hemi.color.copy(HEMI[0]).lerp(HEMI[1], ln); hemi.groundColor.copy(GRD[0]).lerp(GRD[1], ln); hemi.intensity = (2.1 - ln * 0.95) * (1 - (out ? grey : 0) * 0.12 * (1 - ln));
    sun.color.copy(SUNC[0]).lerp(SUNC[1], ln).lerp(DUSKC, out ? dk * 0.6 : 0); sun.intensity = (2.9 - ln * 1.85) * (1 - (out ? wet : 0) * 0.45 * (1 - 0.8 * ln));
    _c.copy(FLAT[0]).lerp(FLAT[1], night); for (const m of sky.flat) m.color.copy(_c); sky.cloud.emissiveIntensity = 0.55 - night * 0.47; sky.cloud.color.copy(_c);
    sky.stars.visible = night > 0.05 && wet < 0.6; sky.stars.material.opacity = night * (1 - wet);
    if (G.sea) G.sea.material.color.copy(SEA[0]).lerp(SEA[1], night);
    G.fogK = 1 - dust * 0.55 - grey * 0.15;
    if (out) { scene.background.copy(cur.hor); scene.fog.color.copy(cur.hor); setFog(G.view); }
    // ── 비, 눈, 모래
    const showR = out && kind === 'rain' && amt > 0.03, showF = out && (kind === 'snow' || kind === 'dust') && amt > 0.03;
    rain.visible = showR; flakes.visible = showF; if (!cam || (!showR && !showF)) return;
    const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, n = Math.ceil(N * amt * G.quality);
    if (showR) {
      rain.position.set(cx, 0, cz); rain.geometry.setDrawRange(0, n * 2); rain.material.opacity = 0.62 - night * 0.22;
      for (let i = 0; i < n; i++) { const a = i * 6; let y = rp[a + 1] - 42 * dt; let x = rp[a] - 5 * dt; if (y < 0) { y += 30; x = rand(-30, 30); rp[a + 2] = rp[a + 5] = rand(-30, 30); } rp[a] = x; rp[a + 1] = y; rp[a + 3] = x + 0.18; rp[a + 4] = y + 1.3; }
      rain.geometry.attributes.position.needsUpdate = true;
    } else {
      const sand = kind === 'dust'; flakes.position.set(cx, Math.max(0, cy - 12), cz); flakes.geometry.setDrawRange(0, n); flakes.material.color.set(sand ? 0xe2c79a : 0xffffff); flakes.material.size = sand ? 0.16 : 0.24; flakes.material.opacity = sand ? 0.7 : 0.9;
      const vx = sand ? 17 : 1.2, vy = sand ? 0.6 : 3.2;
      for (let i = 0; i < n; i++) { const a = i * 3; let x = fp[a] + (vx + Math.sin(G.time * 2 + i) * 0.8) * dt, y = fp[a + 1] - vy * dt; if (x > 30) x -= 60; if (y < 0) y += 30; fp[a] = x; fp[a + 1] = y; }
      flakes.geometry.attributes.position.needsUpdate = true;
    }
  },
};
