// 수배와 군대. 부술수록 수배 게이지가 차고, 다 차면 군대가 온다.
// 군대를 다 날려 보내면 특수부대, 그다음은 탱크, 그 뒤로는 점점 센 기갑 부대가 끝없이 온다. 셀수록 경험치가 많다.
// 싸우기 싫으면 도망친다: 일정 시간 가까이에 아무도 없으면 따돌린 것으로 치고 수배가 풀린다.
// 군인은 맞으면 만화처럼 날아갔다가 일어나 도망간다. 다치지 않는다. 탈것은 부서지고 탄 사람은 뛰어내려 도망간다.
import { THREE, G, BUS, MOBILE, rand, pick, clamp, angDiff, shut } from './core.js';
import { districts, districtAt, query, gridAdd, gridRemove, sync, spawnFree, dropFree, ROAD, STEP, WW, WH } from './world.js';
import { DEF, VEH } from './props.js';
import { P, hurt, carHurt, explode, warp, punch, push } from './game.js';
import { near, puff, chunk, shake, DUST, SPARK, SMOKE } from './fx.js';
import { hud } from './hud.js';
import { SFX } from './sfx.js';
import { Level } from './level.js';
import { Save } from './save.js';

// 맷집과 화력은 주인공 레벨을 따라 같이 오른다 (레벨마다 2.5%). 레벨이 올라도 군대가 종이가 되지 않게
const lvK = () => 1 + ((G.lv || 1) - 1) * 0.025;
// 부대원 종류. hpk 탈것 맷집 배수, sp 속도, keep 이만큼 다가오면 서서 쏜다, cd 사격 간격, n 한 번에 쏘는 발 수, dmg 한 발 피해, xp 경험치
const TYPE = {
  man: { def: 'soldier', sp: 5.6, hp: 80, rad: 0.45, keep: [8, 14], range: 24, cd: [1.2, 2.0], n: 1, dmg: 5, xp: 15 },
  cmd: { def: 'commando', sp: 7.4, hp: 200, rad: 0.45, keep: [7, 12], range: 27, cd: [1.1, 1.8], n: 3, dmg: 5, xp: 30 },
  jeep: { veh: 'jeep', hpk: 1.6, sp: 12, rad: 1.3, keep: [11, 15], range: 28, cd: [1.4, 2.1], n: 4, dmg: 4, xp: 60, turn: 2.4, gunY: 1.95 },
  apc: { veh: 'apc', hpk: 1.6, sp: 8.5, rad: 1.9, keep: [13, 17], range: 30, cd: [1.6, 2.3], n: 4, dmg: 6, xp: 160, turn: 1.5, gunY: 2.35 },
  tank: { veh: 'tank', hpk: 1.6, sp: 5.2, rad: 2.5, keep: [20, 26], range: 46, cd: [2.8, 3.8], shell: 1, xp: 450, turn: 0.95, crush: 1 },
  // 공격 헬기: 주인공 둘레를 돌다가 머리 위로 내려온다. 그때 뛰어올라 치거나, 터지는 걸로 떨군다.
  heli: { def: 'heli', air: 1, sp: 13, hp: 700, rad: 1.6, keep: [0, 0], range: 32, cd: [2.1, 2.9], n: 5, dmg: 5, xp: 500, gunY: 0 },
};
const NAME = ['', '군대', '특수부대', '탱크 부대'];
const nameOf = l => NAME[l] || '기갑사단 ' + (l - 3) + '차';
const YELL = ['으악!', '엄마!', '퇴각!', '전역할래!', '살려줘!', '이게 뭐야!', '휴가 줘!'];
const HELMET = new THREE.Color(0x4b5a2c), BERET = new THREE.Color(0x9a1f1f);
const SEE = 34, N_BUL = 48, N_SHELL = 9;
const m = n => Math.max(1, Math.round(n * (MOBILE ? 0.7 : 1)));
function wave(l) {
  if (l === 1) return { man: m(7), jeep: 1 };
  if (l === 2) return { cmd: m(6), apc: 1, jeep: 2 };
  if (l === 3) return { tank: 2, cmd: m(5), apc: 1 };
  const e = l - 3; return { tank: Math.min(MOBILE ? 3 : 5, 2 + e), cmd: m(Math.min(9, 5 + e)), apc: e > 2 ? 2 : 1, heli: e > 1 && !MOBILE ? 2 : 1 };
}

const W = { heat: 0, lvl: 0, evade: 0, seen: false, calm: 0, gap: -1, spotted: false, hp: 100, hurtT: 9, inv: 0, k: 1, budget: 0.1, cool: 0 };
const beams = [], DOWN = new THREE.Vector3(0, -1, 0);
const rotors = [], ROTOR = new THREE.BoxGeometry(7.6, 0.06, 0.34), ROTOR_MAT = new THREE.MeshBasicMaterial({ color: 0x1f1f25, transparent: true, opacity: 0.75 });
const units = [], loose = [], bullets = [], shells = [], Q = [], _s = [0, 0, 0];
let scene = null, bulMesh = null, pvx = 0, pvz = 0, lx = 0, lz = 0, RX = 0, RZ = 0;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _sc = new THREE.Vector3(1, 1, 1), _e = new THREE.Euler(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const needT = () => 12 + 3 * Math.min(W.lvl, 5);
const regrid = o => { if (!o.cells || Math.abs(o.x - o.gx) + Math.abs(o.z - o.gz) > 0.8) { gridRemove(o); gridAdd(o); o.gx = o.x; o.gz = o.z; } };
function hidden(x, z) {
  const c = G.camera, dx = x - c.position.x, dz = z - c.position.z, d = Math.hypot(dx, dz); if (d > 85) return true; if (d < 24) return false;
  const fx = RX - c.position.x, fz = RZ - c.position.z, fl = Math.hypot(fx, fz) || 1; return (dx * fx + dz * fz) / (d * fl) < 0.25;
}

// ───────── 띄우기 ─────────
// 주인공 동네의 네거리 가운데, 너무 가깝지도 멀지도 않고 되도록 화면 밖인 곳
function spawnPoint(out) {
  const d = districtAt(RX, RZ); let best = -1e9;
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
    if (i === 3 && j === 3) continue;                     // 전통 구역 한가운데는 길이 없다
    const x = d.ox + i * STEP + ROAD / 2, z = d.oz + j * STEP + ROAD / 2, far = Math.hypot(x - RX, z - RZ);
    if (far < 38) continue; const sc = (hidden(x, z) ? 25 : 0) - Math.abs(far - 55) + rand(12);
    if (sc > best) { best = sc; out[0] = x; out[1] = z; }
  }
  if (best === -1e9) { out[0] = d.ox + ROAD / 2; out[1] = d.oz + ROAD / 2; }
  out[2] = Math.atan2(RX - out[0], RZ - out[1]); return out;
}
function add(type, x, z, hd, st = 'chase') {
  const T = TYPE[type], di = districtAt(x, z).i;
  const u = { type, T, st, hd, t: 0, fire: rand(1, 2.4), bl: 0, bt: 0, side: Math.random() < 0.5 ? 1 : -1, ang: 0, av: 0, keep: rand(T.keep[0], T.keep[1]), ph: rand(6), vx: 0, vy: 0, vz: 0, wx: 0, pt: 3, pd: 1e9, stun: 0, ram: 0, o: null };
  const o = T.veh ? spawnFree(scene, di, 'car', VEH[T.veh], x, z, hd, { army: u, boss: T.boss ? 1 : 0 }) : T.air ? spawnFree(scene, di, 'prop', DEF[T.def], x, z, hd, { army: u, hit: heliHit, fly: 1, y: 14 }) : spawnFree(scene, di, 'prop', DEF[T.def], x, z, hd, { army: u, hit: manHit });
  o.hp = o.max = (T.veh ? VEH[T.veh].hp * (T.hpk || 1) : T.hp) * (T.boss ? 1 : W.k); if (T.air) { u.rot = rotors.find(r => !r.visible) || null; if (u.rot) u.rot.visible = true; u.orb = rand(6.28); } if (T.veh) o.val = Math.round(VEH[T.veh].val * 0.25); o.gx = x; o.gz = z; u.o = o; units.push(u);
  if (st !== 'chase') { gridRemove(o); o.cells = null; }
  return u;
}
function start(l) {
  // evade를 -5에서 시작한다: 막 출동해서 아직 멀리 있는 동안은 따돌린 걸로 치지 않는다
  W.lvl = l; W.gap = -1; W.evade = -5; W.heat = 0; W.k = (l > 3 ? 1 + 0.2 * (l - 3) : 1) * lvK(); G.wanted = l;
  spawnPoint(_s); const [x, z, hd] = _s, comp = wave(l), fx = Math.sin(hd), fz = Math.cos(hd); let nv = 0, nm = 0;
  for (const type of Object.keys(comp)) for (let i = 0; i < comp[type]; i++) {
    if (TYPE[type].air) add(type, clamp(x - fx * 30 + rand(-8, 8), 4, WW - 4), clamp(z - fz * 30 + rand(-8, 8), 4, WH - 4), hd);
    else if (TYPE[type].veh) { const k = nv++; add(type, clamp(x - fx * k * 8.5 + fz * (k % 2 ? 2.2 : -2.2), 4, WW - 4), clamp(z - fz * k * 8.5 - fx * (k % 2 ? 2.2 : -2.2), 4, WH - 4), hd); }
    else { const k = nm++, a = k * 2.4; add(type, clamp(x + fx * 5 + Math.cos(a) * (1.5 + k * 0.5), 4, WW - 4), clamp(z + fz * 5 + Math.sin(a) * (1.5 + k * 0.5), 4, WH - 4), hd); }
  }
  SFX.siren(); hud.toast(nameOf(l) + ' 출동!', l === 1 ? `날리면 경험치 · 차를 타거나 건물에 숨어 ${needT()}초 버티면 따돌린다` : l === 2 ? '아까 그 친구들과는 다르다' : l === 3 ? '포탄은 빨간 원을 보고 피해라' : l === 4 ? '헬기가 떴다. 머리 위로 내려올 때 뛰어올라 쳐라' : '경험치 ' + (1 + 0.5 * (l - 1)).toFixed(1) + '배');
  BUS.emit('wave', l); if (!G.ta && l > (Save.S.bw | 0)) { Save.S.bw = l; G.dirty = true; }
}
const xpMul = () => 1 + 0.5 * (W.lvl - 1);

// ───────── 군인: 맞으면 날아간다 ─────────
function manHit(o, dmg, dx, dz, pow) {
  const u = o.army; if (u.st !== 'chase') return;
  if (!dx && !dz) { dx = o.x - P.x; dz = o.z - P.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
  o.hp -= dmg;
  if (o.hp > 0) { u.stun = 0.3; u.vx = dx * 4; u.vz = dz * 4; SFX.smack(near(o.x, o.z) * 0.7); puff(DUST, o.x, 1, o.z, 2, 0.3, 1.5, 0.8, 0.4); return; }
  ko(u, dx, dz, pow);
}
function ko(u, dx, dz, pow) {
  const o = u.o; u.st = 'fly'; u.t = 0; gridRemove(o); o.cells = null;
  const s = 5 + pow * 3 + rand(3); u.vx = dx * s + rand(-1.5, 1.5); u.vz = dz * s + rand(-1.5, 1.5); u.vy = 8 + pow * 2 + rand(2); u.wx = rand(7, 13) * (Math.random() < 0.5 ? -1 : 1); o.y = 0.3;
  const v = near(o.x, o.z); SFX.smack(v, true); hud.boom(o.x, 2.6, o.z, pick(YELL)); puff(DUST, o.x, 0.4, o.z, 4, 0.5, 2, 1.2, 0.6);
  chunk(o.x, 1.8, o.z, u.vx * 0.4 + rand(-2, 2), 9 + rand(3), u.vz * 0.4 + rand(-2, 2), 0.36, u.type === 'cmd' ? BERET : HELMET);       // 철모가 튄다
  Level.add(u.T.xp * xpMul(), o.x, o.z); punch(0.03, 0.2, 0.3); G.combo++; G.comboT = Math.max(G.comboT, 2.8); BUS.emit('ko', u.type);
}
// 탈것에서 뛰어내려 도망가는 사람
function bail(x, z, type = 'man') { const u = add(type, x + rand(-1, 1), z + rand(-1, 1), rand(6.28), 'flee'); u.t = 0; u.o.y = 0; hud.boom(x, 2.6, z, pick(YELL)); }
function drop(u) { if (u.rot) { u.rot.visible = false; u.rot = null; } dropFree(u.o, scene); }

// ───────── 헬기 ─────────
function heliHit(o, dmg, dx, dz) {
  const u = o.army; if (u.st !== 'chase') return;
  o.hp -= dmg; puff(SPARK, o.x, o.y + 0.8, o.z, 5, 0.6, 5, 0.3, 0.4); SFX.metal(near(o.x, o.z));
  if (o.hp > 0) { u.stun = 0.5; return; }
  u.st = 'crash'; u.t = 0; u.vy = 2.5; u.vx = (dx || 0) * 5; u.vz = (dz || 0) * 5; gridRemove(o); o.cells = null;
  hud.boom(o.x, o.y + 2, o.z, '헬기 격추!', true); Level.add(u.T.xp * xpMul(), o.x, o.z); punch(0.07, 0.6, 0.6); G.combo++; G.comboT = Math.max(G.comboT, 2.8); BUS.emit('ko', 'heli');
}
// 바로 밑에 건물이 있으면 그 위로 넘어 다닌다
function roof(x, z) { let h = 0; query(x, z, 3, Q); for (let i = 0; i < Q.length; i++) { const q = Q[i]; if (q.alive && (q.kind === 'bld' || q.kind === 'tower') && Math.abs(x - q.x) < q.hw + 1.2 && Math.abs(z - q.z) < q.hd + 1.2) h = Math.max(h, q.h || 9); } return Math.min(h, 16); }
function stepHeli(u, dt) {
  const o = u.o, T = u.T, R = u.rot; u.t += dt;
  if (R) { R.position.set(o.x, o.y + 2.5, o.z); R.rotation.y += dt * (u.st === 'crash' ? 9 : 26); }
  if (u.st === 'crash') {                                 // 빙글빙글 돌며 떨어진다. 탄 사람은 뛰어내린다.
    u.vy -= 11 * dt; o.y += u.vy * dt; o.x = clamp(o.x + u.vx * dt, 2, WW - 2); o.z = clamp(o.z + u.vz * dt, 2, WH - 2); o.ry += 7 * dt; o.rz = Math.sin(u.t * 9) * 0.3;
    if (Math.random() < 0.6) puff(SMOKE, o.x, o.y + 1, o.z, 1, 0.5, 1.5, 1.6, 0.8);
    if (o.y <= 0.6) { G.ff = true; explode(o.x, o.z, 5, 60); G.ff = false; bail(o.x, o.z, 'cmd'); bail(o.x, o.z, 'cmd'); drop(u); return false; }
    sync(o); return true;
  }
  if (u.st === 'leave') { o.y += 5 * dt; const a = Math.atan2(o.x - RX, o.z - RZ); u.hd += angDiff(u.hd, a) * Math.min(1, 2 * dt); o.x = clamp(o.x + Math.sin(u.hd) * 14 * dt, 2, WW - 2); o.z = clamp(o.z + Math.cos(u.hd) * 14 * dt, 2, WH - 2); o.ry = u.hd; sync(o); if (u.t > 7 || (u.t > 1.5 && hidden(o.x, o.z))) { drop(u); return false; } return true; }
  if (u.stun > 0) u.stun -= dt;
  // 주인공 둘레를 돌면서 9초에 한 번 머리 위까지 다가온다
  u.orb += dt * 0.55 * u.side; const rr = 1.5 + 14 * Math.pow(0.5 + 0.5 * Math.cos(u.t * 0.7), 1.7), tx = RX + Math.sin(u.orb) * rr, tz = RZ + Math.cos(u.orb) * rr;
  const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz), v = Math.min(T.sp, d * 2.2) * (u.stun > 0 ? 0.3 : 1);
  if (d > 0.01) { o.x = clamp(o.x + dx / d * v * dt, 2, WW - 2); o.z = clamp(o.z + dz / d * v * dt, 2, WH - 2); }
  const px = RX - o.x, pz = RZ - o.z, dist = Math.hypot(px, pz); u.hd += angDiff(u.hd, Math.atan2(px, pz)) * Math.min(1, 4 * dt);
  if (u.alt === undefined) u.alt = 14; u.alt += (Math.max(4.3, roof(o.x, o.z) + 2.5) - u.alt) * Math.min(1, 1.6 * dt);
  o.y += (u.alt + Math.sin(u.t * 2.2) * 0.25 - o.y) * Math.min(1, 3 * dt); o.ry = u.hd; o.rx = 0.12 + Math.min(0.25, v * 0.02); o.rz = Math.sin(u.t * 1.3) * 0.06; regrid(o); sync(o);
  if (G.inside || W.inv > 0) return true;
  if (u.bl > 0) { u.bt -= dt; if (u.bt <= 0) { u.bt = 0.1; u.bl--; shoot(o.x + Math.sin(u.hd) * 2, o.y + 0.3, o.z + Math.cos(u.hd) * 2, T.dmg * W.k); } return true; }
  u.fire -= dt; if (u.fire <= 0 && dist < T.range && dist > 5) { u.fire = rand(T.cd[0], T.cd[1]); u.bl = T.n; u.bt = 0; }
  return true;
}

// ───────── 움직임 ─────────
function blocked(x, z, rad, u) {
  if (x < 3 || z < 3 || x > WW - 3 || z > WH - 3 || shut(districtAt(x, z).i)) return true;
  query(x, z, rad + 0.5, Q);
  for (let i = 0; i < Q.length; i++) {
    const q = Q[i]; if (!q.alive || q === u.o) continue;
    if (q.kind === 'bld' || q.kind === 'tower') { if (q.solid && Math.abs(x - q.x) < q.hw + rad && Math.abs(z - q.z) < q.hd + rad) return true; }
    else if (u.T.veh && !u.T.crush && !q.army && !q.fly) { const rr = q.kind === 'car' ? (q.def.len + q.def.wid) * 0.25 : q.ex; if ((q.kind === 'car' || q.def.heavy || rr >= 0.9) && Math.hypot(x - q.x, z - q.z) < rad * 0.8 + rr) return true; }
  }
  return false;
}
// 목표 쪽으로 가되, 건물에 막히면 옆으로 돌아간다. 고른 방향(각도)을 돌려준다.
function steer(u, tx, tz) {
  const o = u.o, want = Math.atan2(tx - o.x, tz - o.z), look = u.T.rad + 1.7;
  let a = u.av > 0 ? want + u.side * u.ang : want;
  if (blocked(o.x + Math.sin(a) * look, o.z + Math.cos(a) * look, u.T.rad, u)) {
    let ok = false;
    for (const ang of [0.7, 1.3, 1.9, 2.6]) { for (const s of [u.side, -u.side]) { const b = want + s * ang; if (!blocked(o.x + Math.sin(b) * look, o.z + Math.cos(b) * look, u.T.rad, u)) { u.side = s; u.ang = ang; u.av = 0.9; a = b; ok = true; break; } } if (ok) break; }
    if (!ok) a = want + Math.PI;
  }
  return a;
}
function tryMove(u, nx, nz) {
  const o = u.o, r = u.T.rad * 0.8;
  if (!blocked(nx, nz, r, u)) { o.x = nx; o.z = nz; return true; }
  if (!blocked(nx, o.z, r, u)) { o.x = nx; return true; }
  if (!blocked(o.x, nz, r, u)) { o.z = nz; return true; }
  return false;
}
// 탱크는 길에 있는 걸 깔아뭉개고, 지프·장갑차는 작은 것만 치고 지나간다
function crush(u, fx, fz) {
  const o = u.o, r = u.T.rad + 0.6; query(o.x + fx * 1.2, o.z + fz * 1.2, r, Q);
  for (let i = 0; i < Q.length; i++) {
    const q = Q[i]; if (!q.alive || q === o || q.army || q.fly || q.kind === 'bld' || q.kind === 'tower') continue;
    const rr = q.kind === 'car' ? (q.def.len + q.def.wid) * 0.25 : q.ex; if (Math.hypot(q.x - o.x - fx * 1.2, q.z - o.z - fz * 1.2) > r * 0.8 + rr) continue;
    if (q.kind === 'car') { if (u.T.crush && q !== P.car) { q.vx += fx * 7 + rand(-2, 2); q.vz += fz * 7 + rand(-2, 2); q.w = rand(-3, 3); push(q); carHurt(q, 12); } }
    else if (u.T.crush || (!q.def.heavy && rr < 0.9)) hurt(q, 1e5, fx, fz, 2);
  }
}

// ───────── 사격 ─────────
function shoot(x, y, z, dmg) {
  let b = bullets.find(b => !b.on); if (!b) { if (bullets.length >= N_BUL) return; b = { i: bullets.length, on: false }; bullets.push(b); }
  const lead = Math.hypot(RX - x, RZ - z) / 26 * 0.55, a = Math.atan2(P.x + pvx * lead - x, P.z + pvz * lead - z) + rand(-0.07, 0.07);
  b.on = true; b.mine = 0; b.x = x; b.y = y; b.z = z; b.vx = Math.sin(a) * 26; b.vz = Math.cos(a) * 26; b.a = a; b.t = 1.7; b.dmg = dmg; b.vy = (1.1 - y) / Math.max(0.3, Math.hypot(P.x - x, P.z - z) / 26);
  SFX.shot(near(x, z) * 0.8);
}
function fire(x, y, z, a, dmg) {
  let b = bullets.find(b => !b.on); if (!b) { if (bullets.length >= N_BUL) return; b = { i: bullets.length, on: false }; bullets.push(b); }
  b.on = true; b.mine = 0; b.x = x; b.y = y; b.z = z; b.vx = Math.sin(a) * 19; b.vz = Math.cos(a) * 19; b.a = a; b.t = 2.1; b.dmg = dmg; b.vy = 0;
}
function stepBullets(dt) {
  for (const b of bullets) {
    if (!b.on) continue;
    b.t -= dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y = Math.max(0.9, b.y + b.vy * dt); let dead = b.t <= 0;
    if (!dead && !G.inside) {
      const c = P.car;
      if (c) { if (Math.hypot(b.x - c.x, b.z - c.z) < c.def.len * 0.45) { dead = true; damage(b.dmg, b.vx, b.vz); puff(SPARK, b.x, b.y, b.z, 3, 0.2, 4, 0.25, 0.3); } }
      else if (!b.mine && Math.hypot(b.x - P.x, b.z - P.z) < 0.7 && P.y < 1.5) {
        if (G.parry && G.parry()) { b.mine = 1; b.vx = -b.vx; b.vz = -b.vz; b.vy = 0; b.a += Math.PI; b.t = 1.3; puff(SPARK, b.x, b.y, b.z, 4, 0.2, 5, 0.3, 0.3); SFX.metal(0.7); hud.boom(P.x, P.y + 2.6, P.z, '팅!'); }
        else { dead = true; damage(b.dmg, b.vx, b.vz); }
      }
    }
    if (!dead && b.mine) {                                // 튕겨 낸 총알은 쏜 쪽을 날린다
      query(b.x, b.z, 1.6, Q);
      for (let i = 0; i < Q.length; i++) { const q = Q[i]; if (!q.alive || !q.army || q.army.st !== 'chase' || q.fly || Math.hypot(q.x - b.x, q.z - b.z) > (q.kind === 'car' ? 2.4 : 1.1)) continue; const l = Math.hypot(b.vx, b.vz) || 1; hurt(q, 70, b.vx / l, b.vz / l, 1); dead = true; break; }
    }
    if (!dead) { query(b.x, b.z, 0.4, Q); for (let i = 0; i < Q.length; i++) { const q = Q[i]; if (q.alive && q.solid && (q.kind === 'bld' || q.kind === 'tower') && Math.abs(b.x - q.x) < q.hw && Math.abs(b.z - q.z) < q.hd) { dead = true; puff(SPARK, b.x, b.y, b.z, 2, 0.2, 3, 0.25, 0.3); break; } } }
    if (dead) { b.on = false; bulMesh.setMatrixAt(b.i, ZERO); continue; }
    _e.set(0, b.a, 0); _q.setFromEuler(_e); _p.set(b.x, b.y, b.z); _m.compose(_p, _q, _sc); bulMesh.setMatrixAt(b.i, _m);
  }
  bulMesh.instanceMatrix.needsUpdate = true;
}
// 탱크 포탄: 떨어질 자리에 빨간 원이 먼저 뜬다
function lob(u, k = 0) {
  const s = shells.find(s => !s.on); if (!s) return; const o = u.o, fx = Math.sin(u.hd), fz = Math.cos(u.hd), m = o.def.s || 1, sp = k ? 7 : 0, an = k * 2.1 + u.t;
  s.on = true; s.t = 0; s.T = 1.25 + k * 0.22; s.sx = o.x + fx * 4.4 * m; s.sz = o.z + fz * 4.4 * m; s.x = P.x + pvx * 0.6 + rand(-2, 2) + Math.sin(an) * sp; s.z = P.z + pvz * 0.6 + rand(-2, 2) + Math.cos(an) * sp;
  s.ring.visible = true; s.ring.position.set(s.x, 0.12, s.z); s.ball.visible = true;
  SFX.cannon(near(o.x, o.z)); puff(SMOKE, s.sx, 2.3, s.sz, 4, 0.4, 2, 1.4, 0.7); shake(near(o.x, o.z) * 0.3);
}
function stepShells(dt) {
  for (const s of shells) {
    if (!s.on) continue; s.t += dt; const k = Math.min(1, s.t / s.T);
    s.ball.position.set(s.sx + (s.x - s.sx) * k, 2.3 + Math.sin(k * Math.PI) * 9 - 2.3 * k, s.sz + (s.z - s.sz) * k);
    const p = 0.75 + k * 0.5 + Math.sin(s.t * 22) * 0.06; s.ring.scale.set(p, p, p); s.ring.material.opacity = 0.35 + k * 0.5;
    if (k >= 1) {
      s.on = false; s.ring.visible = s.ball.visible = false;
      G.ff = true; explode(s.x, s.z, 5.5, 90); G.ff = false;             // 주변은 살짝만 부순다. 아픈 건 주인공 몫.
      const d = Math.hypot(P.x - s.x, P.z - s.z); if (d < 6.5 && !P.car) damage((18 + 34 * (1 - d / 6.5)) * Math.sqrt(lvK()), P.x - s.x, P.z - s.z);
    }
  }
}

// ───────── 주인공 체력 ─────────
function damage(n, dx = 0, dz = 0) {
  if (W.inv > 0 || G.inside || G.paused) return;
  if (P.car) { carHurt(P.car, n * 1.6); return; }
  if (G.rage > 0) { puff(SPARK, P.x, P.y + 1.4, P.z, 3, 0.3, 4, 0.3, 0.3); return; }              // 분노 중엔 안 아프다
  if (G.onHurt) G.onHurt(n);
  W.hp -= n; W.hurtT = 0; hud.hit(); SFX.ouch(); punch(0, 0.22, 0.25);
  const l = Math.hypot(dx, dz) || 1; P.kx += dx / l * 2.2; P.kz += dz / l * 2.2;
  if (W.hp <= 0) knockout();
}
function standDown(flee) {
  for (const u of units) { if (u.st === 'chase' && !u.T.guard) { if (u.T.veh || u.T.air) { u.st = 'leave'; u.t = 0; if (u.T.air) { gridRemove(u.o); u.o.cells = null; } } else { u.st = 'flee'; u.t = 0; gridRemove(u.o); u.o.cells = null; } } }
  for (const b of bullets) if (b.on) { b.on = false; bulMesh.setMatrixAt(b.i, ZERO); } bulMesh.instanceMatrix.needsUpdate = true;
  for (const s of shells) { s.on = false; s.ring.visible = s.ball.visible = false; }
  W.lvl = 0; W.heat = 0; W.evade = 0; W.gap = -1; W.spotted = false; W.seen = false; G.wanted = 0; W.calm = 0; W.cool = flee ? 12 : 20; W.budget = 0;
}
function knockout() {
  const lvl = W.lvl, fee = Math.min(Math.floor(G.money * 0.1), 2e9); G.money -= fee; G.dirty = true; G.saveNow = true;
  standDown(false); W.hp = Level.hpMax(); W.inv = 4; W.hurtT = 9;
  const d = districtAt(P.x, P.z), t = d.i === 0 && d.towers.find(t => t.alive && t.def.name === '보람없는병원');
  if (t) warp(t.x, t.z + t.hd + 5.5, Math.PI); else warp(d.spawn[0], d.spawn[1], d.spawn[2]);
  hud.fade(); SFX.thud(1); hud.toast('기절했다', (t ? '눈 떠 보니 병원 앞 · ' : '') + '치료비 ₩' + new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 }).format(fee)); BUS.emit('down', lvl);
}

// ───────── 한 명씩 ─────────
function stepUnit(u, dt) {
  const o = u.o, T = u.T;
  if (T.air) return stepHeli(u, dt);
  if (u.st === 'fly') {                                   // 날아가는 중
    u.vy -= 24 * dt; o.x += u.vx * dt; o.y += u.vy * dt; o.z += u.vz * dt; o.rx += u.wx * dt;
    if (o.y <= 0.15 && u.vy < 0) { if (u.vy < -9 && !u.bn) { u.bn = 1; u.vy *= -0.35; u.vx *= 0.5; u.vz *= 0.5; o.y = 0.16; SFX.thud(near(o.x, o.z) * 0.5); } else { u.st = 'dizzy'; u.t = 0; o.y = 0.2; o.rx = -Math.PI / 2; o.rz = 0; puff(DUST, o.x, 0.2, o.z, 3, 0.5, 1.5, 1, 0.5); } }
    o.x = clamp(o.x, 2, WW - 2); o.z = clamp(o.z, 2, WH - 2); sync(o); return true;
  }
  if (u.st === 'dizzy') { u.t += dt; o.ry += Math.sin(u.t * 18) * 0.04; if (u.t > 1.3) { u.st = 'flee'; u.t = 0; o.rx = 0; o.y = 0; } sync(o); return true; }
  if (u.st === 'flee') {                                  // 일어나서 도망간다
    u.t += dt; const a = Math.atan2(o.x - RX, o.z - RZ) + Math.sin(u.ph) * 0.5; u.hd += angDiff(u.hd, a) * Math.min(1, 8 * dt);
    o.x = clamp(o.x + Math.sin(u.hd) * 8.6 * dt, 2, WW - 2); o.z = clamp(o.z + Math.cos(u.hd) * 8.6 * dt, 2, WH - 2); u.ph += dt * 17; o.y = Math.abs(Math.sin(u.ph)) * 0.16; o.rz = Math.sin(u.ph) * 0.16; o.ry = u.hd; sync(o);
    if (u.t > 6 || (u.t > 1.5 && hidden(o.x, o.z))) { drop(u); return false; }
    return true;
  }
  if (u.st === 'leave') {                                 // 탈것이 물러간다
    u.t += dt; if (!o.alive) return false; if (P.car === o) { loose.push(o); o.army = null; BUS.emit('hijack', u.type); return false; }
    const a = Math.atan2(o.x - RX, o.z - RZ); u.hd += angDiff(u.hd, a) * Math.min(1, T.turn * dt); const fx = Math.sin(u.hd), fz = Math.cos(u.hd);
    if (!o.mov) { tryMove(u, o.x + fx * T.sp * dt, o.z + fz * T.sp * dt); o.ry = u.hd; regrid(o); sync(o); }
    if (u.t > 9 || (u.t > 1 && hidden(o.x, o.z))) { if (!hidden(o.x, o.z)) puff(DUST, o.x, 1, o.z, 8, 1.5, 3, 2, 0.8); drop(u); return false; }
    return true;
  }
  // 쫓는 중
  if (!o.alive) { if (T.veh) { if (T.boss) { hud.boom(o.x, 5, o.z, T.title + ' 격파!', true); G.slow = Math.max(G.slow, 1.6); } Level.add(T.xp * (T.boss ? 1 : xpMul()), o.x, o.z); bail(o.x, o.z, W.lvl > 1 ? 'cmd' : 'man'); if (T.rad > 1.5) bail(o.x, o.z, W.lvl > 1 ? 'cmd' : 'man'); BUS.emit('ko', u.type); } return false; }
  if (P.car === o) { loose.push(o); o.army = null; Level.add(T.xp * xpMul() * 0.5, o.x, o.z); bail(o.x + 2, o.z, W.lvl > 1 ? 'cmd' : 'man'); hud.toast(T.veh === 'tank' ? '탱크 탈취!' : T.veh === 'apc' ? '장갑차 탈취!' : '지프 탈취!', T.veh === 'tank' ? '공격 키로 포를 쏜다' : '공격 키로 기관총을 쏜다'); BUS.emit('ko', u.type); BUS.emit('hijack', u.type); return false; }
  const dx = RX - o.x, dz = RZ - o.z, dist = Math.hypot(dx, dz);
  if (u.av > 0) u.av -= dt; if (u.ram > 0) u.ram -= dt;
  if (T.guard && Army.bossStep && Army.bossStep(u, dt, dist, dx, dz)) { o.ry = u.hd; regrid(o); sync(o); return true; }          // 보스가 특수 동작 중 (boss.js)
  // 한참 못 다가오면(건물에 끼었으면) 가까운 네거리로 다시 온다
  u.pt -= dt; if (u.pt <= 0) { u.pt = 3; if (dist > 30 && dist < 95 && u.pd - dist < 2.5 && hidden(o.x, o.z)) { spawnPoint(_s); if (hidden(_s[0], _s[1])) { o.x = _s[0] + rand(-3, 3); o.z = _s[1] + rand(-3, 3); u.hd = _s[2]; } } u.pd = dist; }
  if (T.veh) {
    if (o.mov) return true;                               // 얻어맞고 밀려나는 중
    const go = dist > u.keep, a = go ? steer(u, RX, RZ) : Math.atan2(dx, dz); u.hd += angDiff(u.hd, a) * Math.min(1, T.turn * dt);
    const fx = Math.sin(u.hd), fz = Math.cos(u.hd), al = Math.cos(angDiff(u.hd, a));
    if (go) { const v = T.sp * clamp(al, 0.2, 1) * dt; crush(u, fx, fz); if (!tryMove(u, o.x + fx * v, o.z + fz * v)) u.hd += u.side * T.turn * dt; }
    o.ry = u.hd; regrid(o); sync(o);
    if (!P.car && !G.inside && u.ram <= 0 && go && dist < T.rad + 0.9 && P.y < 1.6) { u.ram = 1.2; damage(T.crush ? 30 : 18, dx, dz); P.kx += dx / dist * 9; P.kz += dz / dist * 9; P.vy = Math.max(P.vy, 6); hud.boom(P.x, 2.4, P.z, '쿵!'); }
  } else {
    if (u.stun > 0) { u.stun -= dt; tryMove(u, o.x + u.vx * dt, o.z + u.vz * dt); u.vx *= 0.9; u.vz *= 0.9; }
    else if (dist > u.keep) { const a = steer(u, RX, RZ); u.hd += angDiff(u.hd, a) * Math.min(1, 10 * dt); tryMove(u, o.x + Math.sin(a) * T.sp * dt, o.z + Math.cos(a) * T.sp * dt); u.ph += dt * 13; o.y = Math.abs(Math.sin(u.ph)) * 0.12; o.rz = Math.sin(u.ph) * 0.1; }
    else { u.hd += angDiff(u.hd, Math.atan2(dx, dz)) * Math.min(1, 10 * dt); o.y = 0; o.rz = 0; }
    for (const v of units) {                              // 서로 겹치지 않게 조금씩 밀어낸다
      if (v === u || v.st !== 'chase') continue; const ex = o.x - v.o.x, ez = o.z - v.o.z, d = Math.hypot(ex, ez), need = v.T.veh ? v.T.rad + 0.6 : 1.3;
      if (d < need && d > 0.01) { const k = (need - d) / d * 0.5; tryMove(u, o.x + ex * k, o.z + ez * k); }
    }
    o.ry = u.hd; regrid(o); sync(o);
  }
  // 사격
  if (G.inside || W.inv > 0) return true;
  if (u.bl > 0) { u.bt -= dt; if (u.bt <= 0) { u.bt = 0.11; u.bl--; const fx = Math.sin(u.hd), fz = Math.cos(u.hd); shoot(o.x + fx * (T.veh ? 1 : 0.9), T.gunY || 1.15, o.z + fz * (T.veh ? 1 : 0.9), T.dmg * W.k); } return true; }
  u.fire -= dt;
  if (u.fire <= 0 && dist < T.range && Math.abs(angDiff(u.hd, Math.atan2(dx, dz))) < 0.5) { u.fire = rand(T.cd[0], T.cd[1]); if (T.shell) { for (let k = 0; k < T.shell; k++) lob(u, k); } else { u.bl = T.n; u.bt = 0; } }
  return true;
}

export const Army = {
  W, units, shells, bullets,
  TYPE, bossStep: null, add, fire, lob, standDown, blocked, lvK,
  spawnPoint(out) { return spawnPoint(out); },
  get hp() { return W.hp; },
  damage, start, knockout,
  // 수배를 걷는다 (점검용, 저장을 다시 불러왔을 때)
  clear() { standDown(false); for (let i = units.length - 1; i >= 0; i--) drop(units[i]); units.length = 0; W.hp = Level.hpMax(); W.cool = 0; hud.foe(null); },
  init(sc) {
    scene = sc; G.foes = units;
    bulMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.16, 1.3), new THREE.MeshBasicMaterial({ color: 0xfff08a, fog: false }), N_BUL); bulMesh.frustumCulled = false;
    for (let i = 0; i < N_BUL; i++) bulMesh.setMatrixAt(i, ZERO); scene.add(bulMesh);
    for (let i = 0; i < N_SHELL; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(4.6, 6, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3b2e, transparent: true, opacity: 0.5, depthWrite: false, fog: false })); ring.visible = false; ring.frustumCulled = false; scene.add(ring);
      const ball = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial({ color: 0x2b2b30, fog: false })); ball.visible = false; ball.frustumCulled = false; scene.add(ball);
      shells.push({ on: false, ring, ball });
    }
    const HEAT = { prop: 0.009, car: 0.025, bld: 0.05 };
    // 한꺼번에 많이 부숴도 게이지는 초당 5%까지만 찬다 (아무리 빨라도 20초)
    const heat = n => { W.calm = 0; if (W.lvl || W.cool > 0) return; n = Math.min(n, W.budget); W.budget -= n; W.heat = Math.min(1, W.heat + n); };
    BUS.on('earn', o => { if (!o.army) heat(HEAT[o.kind] || 0.01); });
    BUS.on('floor', () => heat(0.04));
    BUS.on('enter', () => { if (!W.lvl) return; W.spotted = units.some(u => u.st === 'chase' && Math.hypot(u.o.x - G.inside.ox, u.o.z - G.inside.oz) < 16); hud.toast(W.spotted ? '숨는 걸 들켰다!' : '숨었다', W.spotted ? '문 앞에 진을 친다. 여기선 못 따돌린다' : '들키지 않았다. 조금만 버텨라'); });
    BUS.on('level', () => { W.hp = Level.hpMax(); });
    BUS.on('stage', () => { standDown(true); W.cool = 8; W.inv = 6; });          // 나라를 넘어갈 때는 군대도 물러간다
    // 탐조등: 위 꼭짓점이 원점이고 아래로 벌어지는 뿔, 그리고 바닥에 닿는 둥근 빛
    const cg = new THREE.ConeGeometry(1, 1, 14, 1, true).translate(0, -0.5, 0), sg = new THREE.CircleGeometry(3.2, 20).rotateX(-Math.PI / 2);
    for (let i = 0; i < (MOBILE ? 2 : 4); i++) {
      const mk = g => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xfff2b8, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; m.frustumCulled = false; scene.add(m); return m; };
      beams.push({ cone: mk(cg), spot: mk(sg) });
    }
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(ROTOR, ROTOR_MAT); r.visible = false; r.frustumCulled = false; scene.add(r); rotors.push(r); }
  },
  step(dt) {
    const r = G.inside; RX = r ? r.ox : P.x; RZ = r ? r.oz : P.z;
    if (dt > 0) { pvx += ((P.x - lx) / dt - pvx) * 0.2; pvz += ((P.z - lz) / dt - pvz) * 0.2; } lx = P.x; lz = P.z; if (r) pvx = pvz = 0;
    if (W.inv > 0) W.inv -= dt; if (W.cool > 0) W.cool -= dt; W.budget = Math.min(0.1, W.budget + dt * 0.05);
    const max = Level.hpMax(); const hot = W.lvl || G.boss; W.hurtT += dt; if (W.hurtT > (hot ? 7 : 4) && W.hp < max) W.hp = Math.min(max, W.hp + max * (hot ? 0.03 : 0.3) * dt); if (W.hp > max) W.hp = max;          // 싸우는 중에는 천천히 찬다
    let chase = 0, seen = false, nearU = null, nd = 1e9;
    for (let i = units.length - 1; i >= 0; i--) {
      const u = units[i];
      if (!stepUnit(u, dt)) { units[i] = units[units.length - 1]; units.pop(); continue; }
      if (u.st === 'chase') { chase++; const d = Math.hypot(u.o.x - RX, u.o.z - RZ); if (d < nd) { nd = d; nearU = u; } if (d < (u.T.veh ? SEE + 6 : SEE) && (!r || W.spotted)) seen = true; }
    }
    // 가장 가까운 놈이 화면 밖에 있으면 어느 쪽인지 화살표로 알려 준다
    let arrow = null;
    if (nearU && !r && nd < 70) {
      const o = nearU.o; _p.set(o.x, 1.2, o.z).project(G.camera);
      if (!(_p.z < 1 && Math.abs(_p.x) < 0.92 && Math.abs(_p.y) < 0.92)) { G.camera.getWorldDirection(_p); const fl = Math.hypot(_p.x, _p.z) || 1, fx = _p.x / fl, fz = _p.z / fl, dx = o.x - P.x, dz = o.z - P.z; arrow = Math.atan2(dx * -fz + dz * fx, dx * fx + dz * fz); }
    }
    hud.foe(arrow);
    stepBullets(dt); stepShells(dt);
    // 밤에는 탈것과 헬기가 탐조등으로 주인공을 비춘다
    let nb = 0; const nt = G.night || 0;
    if (nt > 0.25 && !r) for (const u of units) {
      if (nb >= beams.length) break; if (u.st !== 'chase' || !(u.T.veh || u.T.air)) continue; const o = u.o, d = Math.hypot(o.x - RX, o.z - RZ); if (d > 60 || d < 3) continue;
      const B = beams[nb++], sy = u.T.air ? o.y : (u.T.gunY || 2.6) + 0.3; if (u.bx === undefined) { u.bx = RX; u.bz = RZ; }
      const wob = u.ph + G.time * 0.9; u.bx += (RX + Math.sin(wob) * 3 - u.bx) * Math.min(1, 2.2 * dt); u.bz += (RZ + Math.cos(wob * 1.3) * 3 - u.bz) * Math.min(1, 2.2 * dt);
      _p.set(u.bx - o.x, 0.1 - sy, u.bz - o.z); const len = _p.length(); _p.multiplyScalar(1 / len);
      B.cone.visible = B.spot.visible = true; B.cone.position.set(o.x, sy, o.z); B.cone.quaternion.setFromUnitVectors(DOWN, _p); B.cone.scale.set(3.2, len, 3.2); B.spot.position.set(u.bx, 0.14, u.bz);
      B.cone.material.opacity = 0.05 * nt; B.spot.material.opacity = 0.11 * nt;
    }
    for (let i = nb; i < beams.length; i++) if (beams[i].cone.visible) beams[i].cone.visible = beams[i].spot.visible = false;
    for (let i = loose.length - 1; i >= 0; i--) { const o = loose[i]; if (!o.alive || (o !== P.car && Math.hypot(o.x - RX, o.z - RZ) > 170)) { if (o.alive) dropFree(o, scene); loose.splice(i, 1); } }
    if (!W.lvl) {
      W.calm += dt; if (W.calm > 6) W.heat = Math.max(0, W.heat - dt * 0.035);
      if (W.heat >= 1 && !r) start(1);
    } else {
      if (!chase && W.gap < 0) { W.gap = 4.5; Level.add(60 * W.lvl * xpMul(), P.x, P.z); SFX.fanfare(); hud.toast(nameOf(W.lvl) + ' 격파!', '더 센 놈들이 온다 · 싫으면 지금 튀어라'); BUS.emit('waveclear', W.lvl); }
      if (W.gap >= 0 && !r) { W.gap -= dt; if (W.gap < 0) start(W.lvl + 1); }
      W.seen = seen; if (seen) W.evade = Math.max(0, W.evade - dt * 1.5); else if (chase || W.evade >= 0) W.evade += dt; else W.evade = 0;
      if (W.lvl && W.evade >= needT()) { const l = W.lvl; Level.add(25 * l, P.x, P.z); standDown(true); SFX.fanfare(); hud.toast('따돌렸다!', '수배 해제'); BUS.emit('escape', l); }
    }
    hud.wanted(W.lvl, W.lvl ? nameOf(W.lvl) : '', W.lvl ? W.evade / needT() : W.heat, W.seen || W.evade < 0, W.hp / max, W.hp < max - 0.5);
  },
};
