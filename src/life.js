// 거리의 움직임: 길을 달리는 차, 보도를 걷는 행인, 배달 로봇, 택배 드론.
// 전부 주인공 둘레에만 조금씩 띄우고, 멀어지면 다른 자리로 옮겨 쓴다. 행인은 다치지 않는다. 놀라서 도망갈 뿐이다.
import { THREE, G, BUS, MAT, MOBILE, rand, pick, clamp, angDiff, shut } from './core.js';
import { GB } from './geo.js';
import { districts, districtAt, query, gridAdd, gridRemove, sync, spawnFree, dropFree, ROAD, STEP, BLOCK, NB, HZ } from './world.js';
import { DEF, VEH } from './props.js';
import { weighted } from './data.js';
import { P } from './game.js';
import { near } from './fx.js';
import { hud } from './hud.js';
import { SFX } from './sfx.js';

const LEFT = { jp: 1, th: 1, uk: 1 };        // 좌측통행 나라
const N_CAR = MOBILE ? 5 : 8, N_PED = MOBILE ? 12 : 20, N_BOT = MOBILE ? 2 : 3, N_DRONE = MOBILE ? 2 : 3;
const cars = [], strays = [], bots = [], drones = [], peds = [];
const Q = [];
let RX = 0, RZ = 0;              // 띄우고 거두는 기준점. 건물 안에 있을 때는 들어간 문 앞.
let scene = null, carT = 0, pedT = 0, botT = 2, droneT = 4, yellT = 0, hornT = 0;

// ───────── 길 그물 ─────────
// 동네마다 가로세로 길이 다섯 줄씩. 교차점 (i,j)에서 이웃 교차점으로만 간다. 전통 구역 안쪽 길은 없다.
const seg = (ax, az, bx, bz) => {
  if (bx < 0 || bz < 0 || bx > NB || bz > NB) return false;
  if (ax === bx) return !(ax > HZ && ax < NB && Math.min(az, bz) >= HZ);
  return !(az > HZ && az < NB && Math.min(ax, bx) >= HZ);
};
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function nextNode(w) {            // w: { ax, az, bx, bz } → 다음 교차점을 고른다. 되도록 직진, 막다른 길이면 되돌아간다.
  const dx = w.bx - w.ax, dz = w.bz - w.az, opts = [];
  for (const [ex, ez] of DIRS) { if (ex === -dx && ez === -dz) continue; if (seg(w.bx, w.bz, w.bx + ex, w.bz + ez)) { opts.push(ex, ez); if (ex === dx && ez === dz) opts.push(ex, ez, ex, ez); } }
  let ex = -dx, ez = -dz; if (opts.length) { const k = (Math.random() * opts.length / 2 | 0) * 2; ex = opts[k]; ez = opts[k + 1]; }
  w.ax = w.bx; w.az = w.bz; w.bx += ex; w.bz += ez;
}
function randomWalker(w) {
  for (let t = 0; t < 20; t++) {
    const ax = Math.random() * (NB + 1) | 0, az = Math.random() * (NB + 1) | 0, [ex, ez] = DIRS[Math.random() * 4 | 0];
    if (ax > HZ && ax < NB && az > HZ && az < NB) continue;
    if (seg(ax, az, ax + ex, az + ez)) { w.ax = ax; w.az = az; w.bx = ax + ex; w.bz = az + ez; w.s = Math.random() * STEP; return true; }
  }
  return false;
}
const nodeAt = (d, i, j, out) => { out[0] = d.ox + i * STEP + ROAD / 2; out[1] = d.oz + j * STEP + ROAD / 2; return out; };
const _a = [0, 0], _b = [0, 0];
function walkerPos(d, w, out) {       // 길 한가운데 위의 점과 진행 방향
  nodeAt(d, w.ax, w.az, _a); nodeAt(d, w.bx, w.bz, _b); const k = w.s / STEP;
  out[0] = _a[0] + (_b[0] - _a[0]) * k; out[1] = _a[1] + (_b[1] - _a[1]) * k; out[2] = Math.atan2(w.bx - w.ax, w.bz - w.az); return out;
}
const _w = [0, 0, 0];
// 화면에 안 보이는 자리인가: 카메라 뒤쪽이거나 충분히 멀다
function hidden(x, z, far = 85) {
  const c = G.camera, dx = x - c.position.x, dz = z - c.position.z, d = Math.hypot(dx, dz); if (d > far) return true; if (d < 22) return false;
  const fx = P.x - c.position.x, fz = P.z - c.position.z, fl = Math.hypot(fx, fz) || 1; return (dx * fx + dz * fz) / (d * fl) < 0.25;
}
function regrid(o) { if (Math.abs(o.x - o.gx) + Math.abs(o.z - o.gz) > 0.8 || !o.cells) { gridRemove(o); gridAdd(o); o.gx = o.x; o.gz = o.z; } }

// ───────── 달리는 차 ─────────
function mergeGeo(a, b) {
  const g = new THREE.BufferGeometry(), pa = a.attributes.position.array, pb = b.attributes.position.array, ca = a.attributes.color.array, cb = b.attributes.color.array, n = pa.length / 3;
  const p = new Float32Array(pa.length + pb.length), c = new Float32Array(ca.length + cb.length); p.set(pa); p.set(pb, pa.length); c.set(ca); c.set(cb, ca.length);
  const ia = a.index.array, ib = b.index.array, i = new Uint32Array(ia.length + ib.length); i.set(ia); for (let k = 0; k < ib.length; k++) i[ia.length + k] = ib[k] + n;
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(i, 1)); return g;
}
let RIDER = null;                 // 사람이 탄 오토바이(달릴 때만). 세우면 사람은 뛰어내리고 빈 오토바이가 남는다.
function spawnCar() {
  const d = districtAt(P.x, P.z); if (shut(d.i)) return;
  const w = { ax: 0, az: 0, bx: 0, bz: 0, s: 0 }; if (!randomWalker(w)) return;
  walkerPos(d, w, _w); const far = Math.hypot(_w[0] - P.x, _w[1] - P.z); if (far > 150 || far < 25 || !(cars.length < 3 || hidden(_w[0], _w[1]))) return;
  query(_w[0], _w[1], 7, Q); for (const o of Q) if (o.alive && o.kind === 'car' && Math.hypot(o.x - _w[0], o.z - _w[1]) < 6.5) return;       // 세워 둔 차나 다른 차 위에는 안 띄운다
  let name = weighted(d.c.cars, Math.random()), def = VEH[name]; if (!def) return;
  const rider = name === 'scooter'; if (rider) def = RIDER;
  const side = (LEFT[d.c.id] ? -1 : 1) * (def.len < 2.5 ? 1.8 : 1.05);
  const o = spawnFree(scene, d.i, 'car', def, _w[0], _w[1], _w[2]);
  o.gx = o.x; o.gz = o.z; cars.push({ o, d, w, hd: _w[2], sp: 0, top: rand(7, 10.5) * (rider ? 1.15 : 1), side, wait: 0, rider });
  placeCar(cars[cars.length - 1]);
}
function placeCar(c) {
  const o = c.o; walkerPos(c.d, c.w, _w);
  const rx = -Math.cos(c.hd), rz = Math.sin(c.hd);          // 진행 방향의 오른쪽
  o.x = _w[0] + rx * c.side; o.z = _w[1] + rz * c.side; o.ry = c.hd; sync(o); regrid(o);
}
function release(c, flee) {        // 운전을 그만둔다: 들이받혔거나, 맞았거나, 주인공이 뺏어 탔다
  const o = c.o;
  if (c.rider && o.alive) { o.def = VEH.scooter; o.solo.geometry = o.def.geo; }
  if (o.alive) { strays.push(o); if (flee) runner(o.x - Math.cos(o.ry) * 1.6, o.z + Math.sin(o.ry) * 1.6); }
}
// 내 차선 앞이 막혔는가. 옆에 세워 둔 차나 맞은편 차선은 막힌 게 아니다. 2는 주인공이 막아선 것.
function blocked(c) {
  const o = c.o, fx = Math.sin(c.hd), fz = Math.cos(c.hd), reach = o.def.len / 2 + 1.4 + c.sp * 0.5, hw = o.def.wid / 2;
  if (!P.car && !G.inside) { const dx = P.x - o.x, dz = P.z - o.z, al = dx * fx + dz * fz; if (al > 0 && al < reach + 1 && Math.abs(dx * fz - dz * fx) < hw + 0.6) return 2; }
  query(o.x + fx * reach * 0.6, o.z + fz * reach * 0.6, reach + 2, Q);
  for (let i = 0; i < Q.length; i++) {
    const q = Q[i]; if (q === o || !q.alive || q.fly) continue;
    const dx = q.x - o.x, dz = q.z - o.z, al = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx);
    if (q.kind === 'car') { const cross = Math.abs(Math.sin(q.ry - c.hd)) > 0.6, el = cross ? q.def.wid / 2 : q.def.len / 2, ew = cross ? q.def.len / 2 : q.def.wid / 2; if (al > 0 && al < reach + el && lat < hw + ew - 0.35) return 1; }
    else if (q.kind === 'prop') { if (q.solid && q.def.h > 0.5 && al > 0 && al < reach + q.ex && lat < hw + q.ex - 0.1) return 1; }
    else if (q.solid && al > 0 && Math.abs(q.x - (o.x + fx * reach)) < q.hw + 0.3 && Math.abs(q.z - (o.z + fz * reach)) < q.hd + 0.3) return 1;
  }
  return 0;
}
function stepCars(dt) {
  for (let i = cars.length - 1; i >= 0; i--) {
    const c = cars[i], o = c.o;
    if (!o.alive || o.mov || P.car === o || o.hp < o.max - 0.01 || o.fire) { release(c, o.alive && P.car !== o); cars.splice(i, 1); continue; }
    const far = Math.hypot(o.x - RX, o.z - RZ);
    if (far > 165 || c.d !== districts[c.d.i] || (c.wait > 9 && hidden(o.x, o.z, 60))) { dropFree(o, scene); cars.splice(i, 1); continue; }
    const b = blocked(c);
    if (b) { c.sp = Math.max(0, c.sp - 26 * dt); c.wait += dt; if (b === 2 && c.sp < 0.5 && hornT <= 0) { hornT = 1.6; SFX.horn(); } if (c.wait > 5 && c.sp === 0 && b === 1) { const w = c.w, ax = w.ax, az = w.az; w.ax = w.bx; w.az = w.bz; w.bx = ax; w.bz = az; w.s = STEP - w.s; c.wait = 2; } }       // 오래 막히면 돌아 나간다
    else { c.sp = Math.min(c.top, c.sp + 7 * dt); c.wait = Math.max(0, c.wait - dt * 2); }
    c.w.s += c.sp * dt; if (c.w.s >= STEP) { c.w.s -= STEP; nextNode(c.w); }
    walkerPos(c.d, c.w, _w); c.hd += angDiff(c.hd, _w[2]) * Math.min(1, 5 * dt);
    placeCar(c);
  }
  for (let i = strays.length - 1; i >= 0; i--) {         // 버려진 차는 멀어지면 치운다
    const o = strays[i];
    if (!o.alive || o.done) { strays.splice(i, 1); continue; }
    if (o !== P.car && !o.mov && Math.hypot(o.x - RX, o.z - RZ) > 170) { dropFree(o, scene); strays.splice(i, 1); }
  }
  carT -= dt; if (carT <= 0) { carT = 0.2; if (cars.length < N_CAR && !G.inside) spawnCar(); }
}

// ───────── 배달 로봇, 드론 ─────────
// 보도 둘레를 도는 길: 블록 가장자리에서 안쪽으로 in만큼 들어간 사각형
function loopPos(d, bx, bz, t, inset, out) {
  const x0 = d.ox + ROAD + bx * STEP + inset, z0 = d.oz + ROAD + bz * STEP + inset, L = BLOCK - inset * 2; t = ((t % (4 * L)) + 4 * L) % (4 * L);
  if (t < L) { out[0] = x0 + t; out[1] = z0; out[2] = Math.PI / 2; }
  else if (t < 2 * L) { out[0] = x0 + L; out[1] = z0 + t - L; out[2] = 0; }
  else if (t < 3 * L) { out[0] = x0 + L - (t - 2 * L); out[1] = z0 + L; out[2] = -Math.PI / 2; }
  else { out[0] = x0; out[1] = z0 + L - (t - 3 * L); out[2] = Math.PI; }
  return out;
}
function pickBlock(out) {         // 주인공 동네의 블록 하나(전통 구역 제외)
  const d = districtAt(P.x, P.z); if (shut(d.i)) return null;
  for (let k = 0; k < 6; k++) { const bx = Math.random() * NB | 0, bz = Math.random() * NB | 0; if (bx >= HZ && bz >= HZ) continue; out.d = d; out.bx = bx; out.bz = bz; return out; }
  return null;
}
const _blk = { d: null, bx: 0, bz: 0 };
function spawnBot() {
  if (!pickBlock(_blk)) return; const t = Math.random() * 150; loopPos(_blk.d, _blk.bx, _blk.bz, t, 2.05, _w);
  if (!hidden(_w[0], _w[1], 70) || Math.hypot(_w[0] - P.x, _w[1] - P.z) > 130) return;
  const o = spawnFree(scene, _blk.d.i, 'prop', DEF.robot, _w[0], _w[1], _w[2]); o.gx = o.x; o.gz = o.z;
  bots.push({ o, d: _blk.d, bx: _blk.bx, bz: _blk.bz, t, dir: Math.random() < 0.5 ? 1 : -1 });
}
function spawnDrone() {
  const d = districtAt(P.x, P.z); if (shut(d.i)) return;
  const w = { ax: 0, az: 0, bx: 0, bz: 0, s: 0 }; if (!randomWalker(w)) return; walkerPos(d, w, _w);
  if (!hidden(_w[0], _w[1], 70) || Math.hypot(_w[0] - P.x, _w[1] - P.z) > 130) return;
  const o = spawnFree(scene, d.i, 'prop', DEF.drone, _w[0], _w[1], _w[2], { fly: 1, y: 4 }); o.gx = o.x; o.gz = o.z;
  drones.push({ o, d, w, hd: _w[2], ph: rand(6) });
}
function stepBots(dt) {
  for (let i = bots.length - 1; i >= 0; i--) {
    const b = bots[i], o = b.o;
    if (!o.alive) { bots.splice(i, 1); continue; }
    if (b.d !== districts[b.d.i] || Math.hypot(o.x - RX, o.z - RZ) > 150) { dropFree(o, scene); bots.splice(i, 1); continue; }
    if (o.shk > 0) continue;                               // 맞아서 흔들리는 동안은 선다
    b.t += b.dir * 2.3 * dt; loopPos(b.d, b.bx, b.bz, b.t, 2.05, _w);
    o.x = _w[0]; o.z = _w[1]; o.ry += angDiff(o.ry, b.dir > 0 ? _w[2] : _w[2] + Math.PI) * Math.min(1, 6 * dt); sync(o); regrid(o);
  }
  for (let i = drones.length - 1; i >= 0; i--) {
    const b = drones[i], o = b.o;
    if (!o.alive) { drones.splice(i, 1); continue; }
    if (b.d !== districts[b.d.i] || Math.hypot(o.x - RX, o.z - RZ) > 150) { dropFree(o, scene); drones.splice(i, 1); continue; }
    if (o.shk > 0) continue;
    b.w.s += 5.2 * dt; if (b.w.s >= STEP) { b.w.s -= STEP; nextNode(b.w); }
    walkerPos(b.d, b.w, _w); b.hd += angDiff(b.hd, _w[2]) * Math.min(1, 3 * dt); b.ph += dt;
    o.x = _w[0] + Math.sin(b.ph * 0.7) * 1.2; o.z = _w[1] + Math.cos(b.ph * 0.9) * 1.2; o.y = 3.9 + Math.sin(b.ph * 2.2) * 0.25; o.ry = b.hd; o.rx = 0.12; sync(o); regrid(o);
  }
  if (G.inside) return;
  botT -= dt; if (botT <= 0) { botT = 1.2; if (bots.length < N_BOT) spawnBot(); }
  droneT -= dt; if (droneT <= 0) { droneT = 1.5; if (drones.length < N_DRONE) spawnDrone(); }
}

// ───────── 행인 ─────────
const SHIRT = [0xe0322b, 0x2f6fd8, 0x2f9e55, 0xf2c230, 0xf2f0ea, 0x7a4fb0, 0xf08030, 0x3a3a44, 0x4ab0c8, 0xe88aa8].map(h => new THREE.Color(h));
const PANTS = [0x2a3550, 0x3a3a44, 0x6b5a48, 0x1f1f28, 0x4a5f88, 0x8a8478].map(h => new THREE.Color(h));
const SKIN = [1, 0.93, 0.84, 0.72].map(k => new THREE.Color(k, k, k));
const YELL = ['으악!', '엄마야!', '도망쳐!', '살려줘!', '저 사람 왜 저래!', '출근 안 해!', '내 커피!', '112! 112!', '아이고!'];
let mBody = null, mPanic = null, mHead = null, mLegL = null, mLegR = null;
let pedN = 0;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _qx = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), AX = new THREE.Vector3(1, 0, 0);
function initPeds() {
  const inst = g => { const m = new THREE.InstancedMesh(g.build(), MAT, N_PED); m.frustumCulled = false; m.castShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < N_PED; i++) { m.setMatrixAt(i, ZERO); m.setColorAt(i, SHIRT[0]); } scene.add(m); return m; };
  const W = 0xffffff;
  mBody = inst(new GB().box(0, 0.8, 0, 0.5, 0.62, 0.28, W).box(-0.33, 0.84, 0, 0.14, 0.56, 0.18, W).box(0.33, 0.84, 0, 0.14, 0.56, 0.18, W).box(0, 0.74, 0, 0.52, 0.1, 0.3, 0x9a9aa2));
  mPanic = inst(new GB().box(0, 0.8, 0, 0.5, 0.62, 0.28, W).box(-0.36, 1.3, 0, 0.14, 0.62, 0.18, W).box(0.36, 1.3, 0, 0.14, 0.62, 0.18, W).box(0, 0.74, 0, 0.52, 0.1, 0.3, 0x9a9aa2));
  mHead = inst(new GB().box(0, 1.44, 0, 0.34, 0.34, 0.32, 0xf0c29a).box(0, 1.7, -0.02, 0.38, 0.14, 0.37, 0x33261f).box(0, 1.5, -0.17, 0.38, 0.22, 0.05, 0x33261f).box(-0.08, 1.6, 0.165, 0.05, 0.05, 0.01, 0x1b1b22).box(0.08, 1.6, 0.165, 0.05, 0.05, 0.01, 0x1b1b22));
  const leg = () => new GB().box(0, -0.74, 0, 0.2, 0.76, 0.22, W).box(0, -0.84, 0.05, 0.22, 0.12, 0.32, 0x55504c);
  mLegL = inst(leg()); mLegR = inst(leg());
  for (let i = 0; i < N_PED; i++) peds.push({ i, on: false, d: null, bx: 0, bz: 0, t: 0, dir: 1, sp: 1.4, panic: 0, ph: rand(6), off: 0, x: 0, z: 0, h: 0, k: rand(0.92, 1.08), run: 0, vx: 0, vz: 0, hop: 0 });
}
function dress(p) {
  const sc = pick(SHIRT); mBody.setColorAt(p.i, sc); mPanic.setColorAt(p.i, sc); const pc = pick(PANTS); mLegL.setColorAt(p.i, pc); mLegR.setColorAt(p.i, pc); mHead.setColorAt(p.i, pick(SKIN));
  for (const m of [mBody, mPanic, mHead, mLegL, mLegR]) m.instanceColor.needsUpdate = true;
}
function placePed(p) {
  if (!pickBlock(_blk)) return false;
  const t = Math.random() * 150; loopPos(_blk.d, _blk.bx, _blk.bz, t, 2.45, _w);
  // 처음 들어섰을 때는 가까이에도 바로 세우고, 그 뒤로는 화면 밖이나 먼 곳에만 세운다
  const far = Math.hypot(_w[0] - P.x, _w[1] - P.z), few = pedN < N_PED * 0.45; if (far > 95 || far < 12 || !(few || hidden(_w[0], _w[1], 48))) return false;
  p.on = true; p.x = _w[0]; p.z = _w[1]; p.h = _w[2]; p.d = _blk.d; p.bx = _blk.bx; p.bz = _blk.bz; p.t = t; p.dir = Math.random() < 0.5 ? 1 : -1; p.sp = rand(1.1, 1.8); p.panic = 0; p.run = 0; p.off = 0; p.hop = 0; dress(p); return true;
}
function hidePed(p) { p.on = false; for (const m of [mBody, mPanic, mHead, mLegL, mLegR]) { m.setMatrixAt(p.i, ZERO); m.instanceMatrix.needsUpdate = true; } }
// 운전자나 구경꾼이 길 한복판에서 튀어나와 달아난다
function runner(x, z) {
  let p = peds.find(q => !q.on); if (!p) { let best = -1; for (const q of peds) { if (q.run > 0) continue; const d = Math.hypot(q.x - P.x, q.z - P.z); if (d > best) { best = d; p = q; } } }
  if (!p) return; const dx = x - P.x, dz = z - P.z, l = Math.hypot(dx, dz) || 1, a = rand(-0.5, 0.5), cs = Math.cos(a), sn = Math.sin(a);
  p.on = true; p.d = districtAt(x, z); p.x = x; p.z = z; p.run = 6; p.panic = 6; p.vx = (dx / l * cs - dz / l * sn) * 7; p.vz = (dz / l * cs + dx / l * sn) * 7; p.h = Math.atan2(p.vx, p.vz); p.hop = 0; dress(p);
}
function scare(x, z, r) {
  let n = 0;
  for (const p of peds) {
    if (!p.on || p.run > 0) continue; const d = Math.hypot(p.x - x, p.z - z); if (d > r) continue;
    if (p.panic <= 0) { n++; loopPos(p.d, p.bx, p.bz, p.t + 2, 2.45, _w); p.dir = Math.hypot(_w[0] - x, _w[1] - z) > d ? 1 : -1; }      // 터진 곳에서 멀어지는 쪽으로
    p.panic = rand(4, 6.5);
  }
  if (n) { BUS.emit('scare', n); if (yellT <= 0) { yellT = 0.7; const p = peds.find(q => q.on && q.panic > 0 && near(q.x, q.z) > 0.15); if (p) hud.boom(p.x, 2.6, p.z, pick(YELL)); } }
}
function drawPed(p, dt) {
  const fast = p.panic > 0; p.ph += dt * (fast ? 16 : 7.5) * (p.sp > 0.1 ? 1 : 0);
  const sw = Math.sin(p.ph) * (fast ? 0.95 : 0.55), bob = Math.abs(Math.cos(p.ph)) * (fast ? 0.09 : 0.04) + p.hop, k = p.k;
  _s.set(k, k, k); _e.set(0, p.h, 0); _q.setFromEuler(_e);
  _p.set(p.x, bob, p.z); _m.compose(_p, _q, _s);
  (fast ? mPanic : mBody).setMatrixAt(p.i, _m); (fast ? mBody : mPanic).setMatrixAt(p.i, ZERO); mHead.setMatrixAt(p.i, _m);
  const cs = Math.cos(p.h), sn = Math.sin(p.h);
  for (const s of [-1, 1]) {
    _qx.setFromAxisAngle(AX, sw * s); _p.set(p.x + cs * 0.13 * s * k, 0.84 * k + bob, p.z - sn * 0.13 * s * k);
    _m.compose(_p, _qx.premultiply(_q), _s); (s < 0 ? mLegL : mLegR).setMatrixAt(p.i, _m);
  }
}
function stepPeds(dt) {
  yellT -= dt; const car = P.car, cs = car ? Math.hypot(car.vx, car.vz) : 0;
  for (const p of peds) {
    if (!p.on) continue;
    if (p.run > 0) {                                       // 길로 튀어나온 사람: 곧장 달아났다가 사라진다
      p.run -= dt; p.x += p.vx * dt; p.z += p.vz * dt; if (p.run <= 0 && hidden(p.x, p.z, 45)) { hidePed(p); continue; } if (p.run <= 0) p.run = 0.5;
      drawPed(p, dt); continue;
    }
    if (p.d !== districts[p.d.i] || Math.hypot(p.x - RX, p.z - RZ) > 115) { hidePed(p); continue; }
    if (p.panic > 0) p.panic -= dt;
    const v = p.panic > 0 ? 6.6 : p.sp; p.t += p.dir * v * dt;
    if (car && cs > 3 && Math.hypot(p.x - car.x, p.z - car.z) < 6.5) { if (p.panic <= 0) BUS.emit('scare', 1); p.panic = Math.max(p.panic, 4); p.offT = 1.6; if (p.hop <= 0) p.vy = 5; }       // 차가 달려들면 건물 쪽으로 펄쩍 비킨다
    p.off += ((p.offT > 0 ? 0.75 : 0) - p.off) * Math.min(1, 8 * dt); if (p.offT > 0) p.offT -= dt;
    if (p.vy || p.hop > 0) { p.vy = (p.vy || 0) - 20 * dt; p.hop += p.vy * dt; if (p.hop <= 0) { p.hop = 0; p.vy = 0; } }
    loopPos(p.d, p.bx, p.bz, p.t, 2.45 + p.off, _w); p.x = _w[0]; p.z = _w[1];
    p.h += angDiff(p.h, p.dir > 0 ? _w[2] : _w[2] + Math.PI) * Math.min(1, 9 * dt);
    drawPed(p, dt);
  }
  for (const m of [mBody, mPanic, mHead, mLegL, mLegR]) m.instanceMatrix.needsUpdate = true;
  pedN = 0; for (const p of peds) if (p.on) pedN++;
  pedT -= dt; if (pedT <= 0 && !G.inside) { pedT = 0.12; for (let k = 0; k < 3; k++) { const p = peds.find(q => !q.on); if (p && placePed(p)) break; } }
}

export const Life = {
  cars, peds, bots, drones, scare,
  init(sc) {
    scene = sc;
    const rider = new GB().box(0, 0.62, 0.15, 0.42, 0.5, 0.3, 0x3a4a6a).box(-0.27, 0.74, -0.12, 0.1, 0.14, 0.5, 0x3a4a6a).box(0.27, 0.74, -0.12, 0.1, 0.14, 0.5, 0x3a4a6a).box(-0.2, 0.28, 0.0, 0.14, 0.4, 0.3, 0x2a3550).box(0.2, 0.28, 0.0, 0.14, 0.4, 0.3, 0x2a3550)
      .box(0, 1.12, 0.12, 0.3, 0.3, 0.3, 0xf0c29a).box(0, 1.3, 0.12, 0.36, 0.18, 0.36, 0xe0322b).box(0, 0.7, 0.42, 0.44, 0.4, 0.36, 0x2f9e55).build();
    RIDER = { ...VEH.scooter, geo: mergeGeo(VEH.scooter.geo, rider) };
    initPeds();
    BUS.on('boom', scare);
  },
  step(dt) { const r = G.inside; RX = r ? r.ox : P.x; RZ = r ? r.oz : P.z; hornT -= dt; stepCars(dt); stepBots(dt); stepPeds(dt); },
};
