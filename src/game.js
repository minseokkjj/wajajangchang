import { THREE, G, BUS, STAT, BUFF, MOBILE, CALM, rand, pick, clamp, lerp, angDiff, RAZE, shut } from './core.js';
import { SUN_DIR } from './sky.js';
import { GB } from './geo.js';
import { MAT } from './core.js';
import { districts, query, gridAdd, gridRemove, sync, setTint, killSign, districtAt, detach, rebuild, D, WW, WH } from './world.js';
import { burst, part, puff, flash, shake, near, FIRE, SMOKE, DUST, SPARK, WATER, PAPER } from './fx.js';
import { SFX } from './sfx.js';
import { hud } from './hud.js';
import { input } from './input.js';

export const P = { x: 51.5, y: 0, z: 106, h: Math.PI, vy: 0, kx: 0, kz: 0, tool: 0, car: null, cool: 0, hitT: -1, combo: 0, lastSwing: -9, slam: false, air: 0, flameT: 0, jumps: 0, dive: false, root: null, mixer: null, acts: {}, cur: '', lock: 0, tools: [], shadow: null };
let camYaw = Math.PI, refYaw = Math.PI, refSeq = -1, camDist = 13.5, camK = 1, camH = 7.6, lastSlow = -9;
const QA = [], QB = [], QC = [];
const fires = [], dyn = [], collapsing = [], movers = [], hot = [], pending = [], bombs = [], shakers = [], fountains = [], moving = [];
const ICEC = new THREE.Color(0.75, 1.5, 2.3), iced = [];
const GOLDC = new THREE.Color(2.7, 1.95, 0.3), CHAR = new THREE.Color(0.07, 0.065, 0.06), HOT = new THREE.Color(3.4, 3.3, 3.0), _c = new THREE.Color(), lit = [];
const OPEN = { scooter: 0.32, tuktuk: 0.42 };          // 타면 사람이 보이는 탈것과 앉는 높이
const PAPERY = { desk: 1, printer: 1, reception: 1, newsbox: 1, mailbox: 1 };

// ───────── 공통 ─────────
function earn(o, val, x, y, z) {
  const d = districts[o.di]; G.combo++; G.comboT = STAT.comboT;
  const cm = 1 + Math.min(STAT.comboMax, G.combo * 0.02); let mult = cm * G.fever * STAT.gain;      // 연달아 부술수록 배율이 붙는다
  if (o.gold) { o.gold = 0; mult *= 10; hud.toast('황금 타깃 명중!', '보상 10배'); SFX.fanfare(); }
  if (o.ice > G.time) { o.ice = 0; mult *= 2; hud.boom(x, y + 1.2, z, '산산조각! ×2'); SFX.glass(near(x, z)); puff(WATER, x, y * 0.5, z, 8, 0.6, 5, 0.4, 0.6); }          // 얼린 걸 부수면 두 배
  const got = Math.round(val * mult);
  G.money += got; G.total += got; G.dirty = true; if (!o.free) d.done += val; hud.pop(x, y, z, got, d.c); BUS.emit('earn', o, got); hud.combo(G.combo, cm); if (val >= 1e5) SFX.coin(near(x, z) * 0.7, G.combo);
  if (!d.razed && d.done >= d.total * RAZE) { d.razed = true; d.razedAt = G.time; G.razedN++; G.saveNow = true; BUS.emit('razed', d); SFX.fanfare(); }
}
const big = o => o.kind === 'bld' || o.kind === 'tower';
function gap(o, x, z) {           // 점에서 물체 겉면까지 거리
  if (big(o)) return Math.hypot(Math.max(0, Math.abs(x - o.x) - o.hw), Math.max(0, Math.abs(z - o.z) - o.hd));
  return Math.max(0, Math.hypot(x - o.x, z - o.z) - (o.kind === 'car' ? o.def.wid * 0.6 : o.ex));
}
function hide(o) { o.sx = o.sy = o.sz = 0; o.ta = 0; sync(o); if (o.free && !o.done) { o.done = true; G.scene.remove(o.solo); o.solo.material.dispose(); } }       // 동네에 속하지 않는 물체는 장면에서도 뺀다
function snd(o, v) {
  const d = o.def;
  if (big(o)) { SFX.thud(v); SFX.crunch(v * 0.7); } else if (o.kind === 'car') SFX.metal(v); else if (d.glass) SFX.glass(v); else if (d.heavy) SFX.metal(v); else if (d.flam) SFX.wood(v); else SFX.crunch(v);
}
function fxHit(o, x, y, z, dx = 0, dz = 0) { burst(x, y, z, 6, o.def.pal, big(o) ? 0.42 : 0.26, 6, 6, dx * 0.7, dz * 0.7); puff(DUST, x, y, z, 3, 0.4, 1.5, 1.3, 0.6); puff(SPARK, x, y, z, 6, 0.2, 7, 0.32, 0.35); flash(x, y, z, 1.3, true); snd(o, near(x, z)); }
// 맞는 순간 잠깐 멈추고(히트스톱), 화면을 흔들고, 시야를 살짝 튕긴다
export function punch(stop, shk, kick = 0) { if (!CALM && stop > G.hitStop) G.hitStop = stop; if (shk) shake(shk); if (kick > G.kick) G.kick = kick; }
function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* 진동이 막힌 환경 */ } }
function carTint(c) { if (c.gold) return setTint(c, GOLDC); if (c.ice > G.time) return setTint(c, ICEC); setTint(c, _c.copy(c.tint).lerp(CHAR, clamp(1 - c.hp / c.max, 0, 1) * 0.6)); }
function glow(o) { if (o.kind === 'tower' || !o.alive) return; if (!(o.fl > 0)) lit.push(o); o.fl = 0.075; setTint(o, HOT); }     // 맞은 물체가 하얗게 번쩍
function jolt(o, t = 0.16) {
  if (o.kind === 'tower') { o.shk = t; if (!o.mv) { o.mv = true; moving.push(o); } return; }
  if (o.kind === 'car' || o.dyn) return;
  if (!(o.shk > 0)) { o.hx = o.x; o.hz = o.z; shakers.push(o); } o.shk = o.shk0 = t;
}
function tintOf(o) { if (o.gold) return setTint(o, GOLDC); if (o.ice > G.time) return setTint(o, ICEC); const k = clamp((1 - o.hp / o.max) * 0.4 + Math.min(1, o.burn / 5) * 0.75, 0, 0.92); setTint(o, _c.copy(o.tint).lerp(CHAR, k)); }

// 황금 타깃 표시(이벤트). 부수면 보상이 10배.
export function markGold(o, on) { o.gold = on ? 1 : 0; if (!o.alive) return; if (o.kind === 'car') carTint(o); else tintOf(o); }

// ───────── 피해 ─────────
// 냉동 광선에 맞은 것: 8초 동안 얼어서 네 배로 잘 부서지고, 부수면 보상이 두 배다. 군인은 그 자리에 굳는다.
export function freeze(o) {
  if (!o.alive || o.kind === 'tower' || o.fly || o.boss) return;          // 보스는 얼지 않는다
  const fresh = !(o.ice > G.time); o.ice = G.time + 8; if (o.fire) o.fire = 0;
  if (o.army && o.army.T && !o.army.T.veh) o.army.stun = 3;
  if (fresh) { iced.push(o); if (o.kind === 'car') carTint(o); else tintOf(o); }
}
function stepIce() { for (let i = iced.length - 1; i >= 0; i--) { const o = iced[i]; if (o.alive && o.ice > G.time) continue; if (o.alive) { o.ice = 0; if (o.kind === 'car') carTint(o); else tintOf(o); } iced[i] = iced[iced.length - 1]; iced.pop(); } }
export function hurt(o, dmg, dx, dz, pow = 1) {
  if (!o.alive) return;
  if (o.ice > G.time) dmg *= 4;
  if (o.hit) return o.hit(o, dmg, dx || 0, dz || 0, pow);       // 군인: 부서지지 않고 날아간다 (army.js)
  if (o.kind === 'tower') return hurtTower(o, dmg);
  if (o.kind === 'car') return carHurt(o, dmg);
  o.hp -= dmg;
  if (o.kind === 'bld') { if (o.hp <= 0) collapse(o); else { jolt(o); tintOf(o); } }
  else if (o.hp <= 0) killProp(o, dx, dz, pow); else jolt(o, 0.12);
}

function killProp(o, dx, dz, pow) {
  const def = o.def; o.alive = false; gridRemove(o); earn(o, o.val, o.x, def.h + 0.5, o.z); if (o.sg) killSign(o);
  if (o.fl > 0) { o.fl = 0; setTint(o, o.tint); } o.sx = o.sy = o.sz = def.s;
  const v = near(o.x, o.z); snd(o, v);
  if (def.pillar && o.lob) hurtTower(o.lob, o.lob.hpPer * 0.14);
  if (def.boom) pending.push({ x: o.x, z: o.z, r: 6.5, pow: 190, t: rand(0.06, 0.22) });
  if (def.water) { fountains.push({ x: o.x, z: o.z, t: 5 }); SFX.splash(v); }
  if (PAPERY[def.name]) puff(PAPER, o.x, 1.2, o.z, 10, 0.5, 3.5, 0.5, 2.2);
  if (def.glass || def.thin) { burst(o.x, 1.4, o.z, 7, def.pal, 0.3, 5, 4); hide(o); return; }
  o.dyn = true; o.t = 0; dyn.push(o);
  if (def.heavy && pow < 2) { o.mode = 1; o.tax = dz; o.taz = -dx; o.ta = 0.02; o.tw = 0.5; o.fx = dx; o.fz = dz; }      // 넘어진다
  else { const s = (5 + rand(4)) * pow; o.mode = 0; o.vx = dx * s + rand(-2, 2); o.vz = dz * s + rand(-2, 2); o.vy = 5 + rand(3) * pow; o.wx = rand(-7, 7); o.wz = rand(-7, 7); o.bn = 0; }
}
function poof(o) {
  const def = o.def, n = clamp(Math.round((def.h + o.ex * 2) * 2.2), 4, 14);
  burst(o.x, 0.3, o.z, n, def.pal, clamp(def.h * 0.16, 0.2, 0.6), 4, 5); puff(DUST, o.x, 0.3, o.z, 3, 0.6, 1.5, 1.6, 0.8);
  SFX.crunch(near(o.x, o.z) * 0.6); hide(o);
}
function stepDyn(dt) {
  for (let i = dyn.length - 1; i >= 0; i--) {
    const o = dyn[i]; o.t += dt; let done = false;
    if (o.mode === 0) {
      o.vy -= 24 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.rx += o.wx * dt; o.rz += o.wz * dt;
      if (o.y <= 0 && o.vy < 0) { if (!o.bn && o.vy < -7) { o.bn = 1; o.y = 0; o.vy *= -0.38; o.vx *= 0.6; o.vz *= 0.6; SFX.thud(near(o.x, o.z) * 0.6); } else { o.y = 0; done = true; } }
    } else if (o.mode === 1) {
      o.tw += (1.2 + Math.sin(o.ta) * 7) * dt; o.ta += o.tw * dt;
      if (o.ta >= 1.5) { o.ta = 1.5; o.mode = 2; o.t = 0; const h = o.def.h * 0.7, x = o.x + o.fx * h, z = o.z + o.fz * h; puff(DUST, x, 0.2, z, 5, 0.8, 2, 1.6, 0.8); SFX.thud(near(x, z)); shake(near(x, z) * 0.25); }
    } else if (o.t > 0.7) done = true;
    if (done) { poof(o); dyn[i] = dyn[dyn.length - 1]; dyn.pop(); } else sync(o);
  }
}

// ───────── 건물 붕괴 ─────────
function collapse(o) {
  o.alive = false; o.fire = 0; gridRemove(o); killSign(o); earn(o, o.val, o.x, Math.min(o.h, 9), o.z);
  if (o.shk > 0) { o.x = o.hx; o.z = o.hz; o.shk = 0; } o.fl = 0; o.sx = o.sz = o.def.s;
  o.ct = 0; collapsing.push(o); BUS.emit('boom', o.x, o.z, 18);
  const v = near(o.x, o.z); SFX.rubble(v); shake(v * 1.2); hud.boom(o.x, Math.min(o.h, 9), o.z, pick(['와르르!', '우르릉!', '쿠구궁!']), true);
  if (v > 0.5 && G.time - lastSlow > 2.5) { lastSlow = G.time; G.slow = 0.26; buzz(60); }       // 가까운 붕괴는 잠깐 슬로모션
  for (let k = 0; k < 7; k++) burst(o.x + rand(-o.hw, o.hw), rand(1, o.h * 0.8), o.z + rand(-o.hd, o.hd), 5, o.def.pal, 0.75, 9, 8);
}
function stepCollapse(dt) {
  for (let i = collapsing.length - 1; i >= 0; i--) {
    const o = collapsing[i]; o.ct += dt; const k = Math.min(1, o.ct / 1.15);
    o.sy = o.def.s * lerp(1, 0.045, k * k);
    if (Math.random() < 0.7) { const a = rand(6.283); puff(DUST, o.x + Math.cos(a) * o.hw, 0.4, o.z + Math.sin(a) * o.hd, 1, 0.6, 4, 3.2, 1.5); }
    if (k >= 1) { setTint(o, _c.copy(o.tint).lerp(CHAR, 0.55 + Math.min(0.4, o.burn * 0.1))); collapsing[i] = collapsing[collapsing.length - 1]; collapsing.pop(); }
    sync(o);
  }
}

// ───────── 층층이 무너지는 건물 ─────────
function hurtTower(t, dmg) {
  if (!t.alive) return;
  t.hp -= dmg; jolt(t);
  const keep = Math.max(0, Math.ceil(t.hp / t.hpPer));
  while (t.floors.length - t.gone > keep) dropFloor(t);
}
function dropFloor(t) {
  if (t.lobby && !t.crushed) crushLobby(t);
  if (t.sg) killSign(t);
  const f = t.floors[t.gone++]; f.sq = 1; f.mesh.setColorAt(f.idx, _c.setRGB(0.42, 0.4, 0.4)); f.mesh.instanceColor.needsUpdate = true;
  earn(t, t.val, t.x, Math.min(f.y + 3, 12), t.z);
  let y = 0; for (const g of t.floors) { g.ty = y; y += g.sq ? t.fh * 0.08 : t.fh; } t.h = y;
  const v = near(t.x, t.z); SFX.rubble(v); shake(v * 1.3); t.land = 1; hud.boom(t.x, Math.min(f.y + 4, 12), t.z + t.hd, '쿠웅!', true);
  if (v > 0.5 && G.time - lastSlow > 2.5) { lastSlow = G.time; G.slow = 0.26; buzz(60); }
  for (let k = 0; k < 10; k++) { const a = rand(6.283); puff(DUST, t.x + Math.cos(a) * t.hw * 1.1, 0.5, t.z + Math.sin(a) * t.hd * 1.1, 1, 1, 5, 4, 1.8); }
  for (let k = 0; k < 4; k++) burst(t.x + rand(-t.hw, t.hw), f.y + 1, t.z + (k % 2 ? 1 : -1) * t.hd, 4, t.def.pal, 0.7, 8, 6);
  if (!t.mv) { t.mv = true; moving.push(t); }
  BUS.emit('floor', t); BUS.emit('boom', t.x, t.z, 20);
  if (t.gone === t.floors.length) { t.alive = false; t.fire = 0; gridRemove(t); hud.toast(t.def.name + ' 철거 완료', '수고하셨습니다'); BUS.emit('tower', t); }
}
function crushLobby(t) {
  t.crushed = true; t.solid = true; t.mesh.visible = true; let sum = 0, n = 0;
  for (const o of t.lobbyObjs) if (o.alive) { o.alive = false; gridRemove(o); sum += o.val; if (n++ % 3 === 0) burst(o.x, 1, o.z, 2, o.def.pal, 0.4, 9, 5); if (o.dyn) continue; hide(o); }
  if (sum) earn(t, sum, t.x, 3, t.z + t.hd);
  SFX.glass(near(t.x, t.z));
}
function stepTowers(dt) {
  for (let i = moving.length - 1; i >= 0; i--) {
    const t = moving[i]; let busy = false;
    if (t.shk > 0) { t.shk -= dt; busy = true; t.mesh.position.set(t.shk > 0 ? rand(-0.09, 0.09) : 0, 0, t.shk > 0 ? rand(-0.09, 0.09) : 0); if (t.cap) t.cap.position.copy(t.mesh.position); }
    for (const f of t.floors) {
      const th = f.sq ? t.fh * 0.08 : t.fh;
      if (Math.abs(f.sy - th) > 0.01) { f.sy = lerp(f.sy, th, Math.min(1, dt * 14)); busy = true; }
      if (f.y > f.ty) { f.vy -= 34 * dt; f.y += f.vy * dt; busy = true; if (f.y <= f.ty) { f.y = f.ty; f.vy = 0; if (t.land) { t.land = 0; const v = near(t.x, t.z); SFX.thud(v); shake(v * 0.7); } } }
      sync(f);
    }
    if (!busy) { t.mv = false; moving[i] = moving[moving.length - 1]; moving.pop(); }
  }
}

// ───────── 불 ─────────
export function ignite(o) {
  if (!o.alive || !o.def.flam || o.fire || fires.length > 150) return;
  o.fire = 1; o.burn = o.burn || 0; o.sp = rand(0.8, 1.6); o.tt = 0; fires.push(o);
}
function stepFire(dt) {
  const p = clamp((MOBILE ? 7 : 15) * G.quality / (fires.length || 1), 0.02, 0.55);
  for (let i = fires.length - 1; i >= 0; i--) {
    const o = fires[i];
    if (!o.alive || !o.fire) { o.fire = 0; fires[i] = fires[fires.length - 1]; fires.pop(); continue; }
    o.burn += dt;
    const tw = o.kind === 'tower', bd = o.kind === 'bld';
    if (Math.random() < p && near(o.x, o.z) > 0) {
      let x, y, z, s;
      if (tw || bd) { const side = Math.random() < 0.5, sg = Math.random() < 0.5 ? 1 : -1, top = Math.random() < 0.3; x = o.x + (side ? sg * o.hw : rand(-o.hw, o.hw)) * (top ? rand(0.9) : 1); z = o.z + (side ? rand(-o.hd, o.hd) : sg * o.hd) * (top ? rand(0.9) : 1); y = top ? o.h : rand(0.4, o.h); s = 2.6; }
      else { x = o.x + rand(-o.ex, o.ex) * 0.6; z = o.z + rand(-o.ex, o.ex) * 0.6; y = rand(0.2, o.def.h); s = 1.3; }
      part(FIRE, x, y, z, rand(-0.6, 0.6), rand(1.5, 3.5), rand(-0.6, 0.6), rand(0.45, 0.8), s * rand(0.7, 1.3));
      if (Math.random() < 0.4) part(SMOKE, x, y + 1, z, rand(-0.8, 0.8), rand(2, 4), rand(-0.8, 0.8), rand(1.4, 2.4), s * 1.3);
    }
    if (tw) hurtTower(o, o.hpPer / 5 * dt);
    else {
      o.hp -= o.max / (bd ? 13 : 3.5) * dt;
      if (o.hp <= 0) { if (bd) collapse(o); else { o.alive = false; gridRemove(o); earn(o, o.val, o.x, o.def.h, o.z); burst(o.x, 0.4, o.z, 5, [CHAR], 0.3, 3, 4); puff(SMOKE, o.x, 0.6, o.z, 3, 0.4, 1.5, 1.6, 1.4); if (o.def.boom) pending.push({ x: o.x, z: o.z, r: 6.5, pow: 190, t: 0.05 }); if (o.def.pillar && o.lob) hurtTower(o.lob, o.lob.hpPer * 0.14); hide(o); } continue; }
      o.tt -= dt; if (o.tt <= 0) { o.tt = 0.35; tintOf(o); }
    }
    o.sp -= dt;
    if (o.sp <= 0) {            // 옆으로 번진다
      o.sp = rand(0.9, 1.8); query(o.x, o.z, Math.max(o.ex, o.ez) + 2.6, QC);
      for (let k = 0; k < QC.length; k++) { const n = QC[k]; if (n === o || n.fire || !n.alive || !n.def.flam || Math.random() > 0.4) continue; if (Math.hypot(Math.max(0, Math.abs(n.x - o.x) - n.ex - o.ex), Math.max(0, Math.abs(n.z - o.z) - n.ez - o.ez)) < 2.2) ignite(n); }
    }
  }
  if (fires.length) SFX_fire(dt);
}
let fireSnd = 0;
function SFX_fire(dt) { fireSnd -= dt; if (fireSnd <= 0) { fireSnd = rand(0.25, 0.6); const f = fires[(Math.random() * fires.length) | 0]; SFX.whoosh(near(f.x, f.z) * 0.5); } }

// ───────── 폭발 ─────────
export function explode(x, z, r, pow, y = 0.6) {
  flash(x, y + 0.6, z, r);
  puff(FIRE, x, y, z, 14, r * 0.22, r * 1.0, r * 0.55, 0.5); puff(SMOKE, x, y + 1, z, 7, r * 0.3, 2.2, r * 0.6, 1.8); puff(SPARK, x, y, z, 16, 0.5, r * 2.4, 0.35, 0.9); puff(DUST, x, 0.3, z, 6, r * 0.4, r * 0.8, r * 0.4, 0.9);
  const v = near(x, z); SFX.boom(v, r > 8); shake(v * r * 0.16); hud.boom(x, y + 2.5, z, r > 8 ? '콰쾅!' : '펑!', r > 8); BUS.emit('boom', x, z, r + 9);
  if (v > 0.3) { hud.flash(v * 0.4); punch(0.03, 0, v * 0.9); buzz(35); }
  query(x, z, r, QA);
  for (let i = 0; i < QA.length; i++) {
    const o = QA[i]; if (!o.alive || (G.ff && o.army)) continue;       // 탱크 포탄은 자기 편을 건드리지 않는다
    const d = gap(o, x, z); if (d > r) continue;
    const k = 1 - d / r; let dx = o.x - x, dz = o.z - z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    if (o.kind === 'car') { const j = k * 13 / o.def.mass; o.vx += dx * j; o.vz += dz * j; o.w = rand(-4, 4) * k; push(o); carHurt(o, pow * k * 0.55); }
    else { hurt(o, pow * k, dx, dz, 2); if (o.alive && o.def.flam && Math.random() < k * 0.55) ignite(o); }
  }
  if (!P.car) { const d = Math.hypot(P.x - x, P.z - z); if (d < r) { const k = 1 - d / r; P.vy = Math.max(P.vy, 5 + 6 * k); P.kx = (P.x - x) / (d || 1) * 9 * k; P.kz = (P.z - z) / (d || 1) * 9 * k; } }
}
function stepLit(rdt) {
  stepIce();
  for (let i = lit.length - 1; i >= 0; i--) { const o = lit[i]; o.fl -= rdt; if (o.fl > 0 && o.alive) continue; if (o.alive) { if (o.kind === 'car') carTint(o); else tintOf(o); } o.fl = 0; lit[i] = lit[lit.length - 1]; lit.pop(); }
}
function stepPending(dt) {
  for (let i = pending.length - 1; i >= 0; i--) { const e = pending[i]; e.t -= dt; if (e.t <= 0) { pending.splice(i, 1); explode(e.x, e.z, e.r, e.pow); } }
  for (let i = fountains.length - 1; i >= 0; i--) { const f = fountains[i]; f.t -= dt; if (f.t <= 0) { fountains.splice(i, 1); continue; } for (let k = 0; k < 2; k++) part(WATER, f.x, 0.3, f.z, rand(-1.6, 1.6), rand(9, 13), rand(-1.6, 1.6), 1.5, rand(0.3, 0.5)); }
  for (let i = shakers.length - 1; i >= 0; i--) {
    const o = shakers[i]; o.shk -= dt;
    if (!o.alive || o.shk <= 0) { if (o.alive || o.kind === 'bld') { o.x = o.hx; o.z = o.hz; if (o.alive) { o.sx = o.sy = o.sz = o.def.s; sync(o); } } o.shk = 0; shakers[i] = shakers[shakers.length - 1]; shakers.pop(); continue; }
    const bd = o.kind === 'bld', a = bd ? 0.12 : 0.06, k = o.shk / o.shk0, sq = bd ? 0.05 : 0.14;
    o.x = o.hx + rand(-a, a); o.z = o.hz + rand(-a, a); o.sx = o.sz = o.def.s * (1 + sq * k); o.sy = o.def.s * (1 - sq * k); sync(o);
  }
}

// ───────── 폭탄 ─────────
const bombPool = []; let bombMat = null, hotMat = null;
// opt: g 중력, trail 꼬리(1 불, 2 연기), rk 로켓(작은 물체에도 터진다), life 수명, hot 달궈진 색, s 크기
export function throwBomb(x, y, z, vx, vy, vz, r, pow, opt) {
  const m = bombPool.find(m => !m.visible); if (!m) return;
  const o = opt || {};
  m.visible = true; m.position.set(x, y, z); m.scale.setScalar(o.s || 1); m.material = o.hot ? hotMat : bombMat;
  bombs.push({ m, x, y, z, vx, vy, vz, r, pow, g: o.g === undefined ? 22 : o.g, trail: o.trail || 0, rk: o.rk ? 1 : 0, hole: o.hole ? 1 : 0, life: o.life || 12 });
}
function stepBombs(dt) {
  for (let i = bombs.length - 1; i >= 0; i--) {
    const b = bombs[i]; b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.life -= dt; let hit = b.y <= 0.25 || b.life <= 0;
    if (b.trail && Math.random() < 0.85 * G.quality) part(b.trail === 2 ? SMOKE : FIRE, b.x, b.y, b.z, rand(-1, 1), rand(0, 2), rand(-1, 1), b.trail === 2 ? 0.7 : 0.5, b.trail === 2 ? 1.1 : 2.2);
    if (!hit) {
      query(b.x, b.z, 0.8, QC);
      for (let k = 0; k < QC.length; k++) {
        const o = QC[k]; if (!o.alive) continue;
        if (big(o)) { if (b.y < o.h && (o.solid || b.y > o.lobbyH) && Math.abs(b.x - o.x) < o.hw + 0.3 && Math.abs(b.z - o.z) < o.hd + 0.3) { hit = true; break; } }
        else if (b.rk && o !== P.car && o.solid && b.y < o.def.h + 0.3 && gap(o, b.x, b.z) < 0.55) { hit = true; break; }
        else if (b.rk && o.fly && o.army && gap(o, b.x, b.z) < 2.2) { hit = true; break; }            // 로켓과 탱크 포는 헬기에도 터진다
      }
    }
    if (hit) { b.m.visible = false; bombs.splice(i, 1); if (b.hole && G.holeAt) G.holeAt(b.x, b.z); else explode(b.x, b.z, b.r, b.pow, Math.max(0.6, b.y)); }
    else { b.m.position.set(b.x, b.y, b.z); b.m.rotation.x += dt * 9; }
  }
}

// ───────── 탈것 ─────────
export function push(c) { if (c !== P.car && !c.mov && c.alive) { c.mov = true; movers.push(c); } }
export function carHurt(c, dmg) {
  if (!c.alive) return;
  c.hp -= c === P.car ? dmg / STAT.carHp : dmg; if (!c.hot) { c.hot = true; hot.push(c); }
  carTint(c);
  if (c.hp <= 0) {
    c.alive = false; gridRemove(c); if (P.car === c) leaveCar(true);
    earn(c, c.val, c.x, 2.5, c.z); pending.push({ x: c.x, z: c.z, r: 6.5, pow: 170, t: rand(0.04, 0.16) });
    setTint(c, CHAR); c.dyn = true; c.mode = 0; c.t = 0; c.bn = 0; c.y = 0.1; c.vy = 9 + rand(3); c.vx *= 0.4; c.vz *= 0.4; c.wx = rand(-5, 5); c.wz = rand(-5, 5); dyn.push(c);
  }
}
function stepHot(dt) {
  for (let i = hot.length - 1; i >= 0; i--) {
    const c = hot[i]; if (!c.alive) { hot[i] = hot[hot.length - 1]; hot.pop(); continue; }
    const k = c.hp / c.max; if (k > 0.55) continue;
    if (Math.random() < 0.3 * G.quality) part(SMOKE, c.x, c.def.h * 0.8, c.z, rand(-0.5, 0.5), rand(2, 3.5), rand(-0.5, 0.5), 1.4, 1.5);
    if (k < 0.3) { if (Math.random() < 0.5) part(FIRE, c.x + rand(-0.5, 0.5), c.def.h * 0.7, c.z + rand(-0.5, 0.5), 0, rand(2, 3), 0, 0.5, 1.4); if (c === P.car && !c.warned) { c.warned = 1; hud.toast('차에 불 붙었다!', '곧 터진다. 내려라'); } carHurt(c, 9 * dt); }
  }
}
function moveCar(c, dt) {
  const def = c.def, rad = def.wid * 0.5 + 0.1, off = Math.max(0, def.len / 2 - rad);
  const ox = c.x, oz = c.z; gridRemove(c); c.x += c.vx * dt; c.z += c.vz * dt;
  const fx = Math.sin(c.ry), fz = Math.cos(c.ry);
  query(c.x, c.z, def.len / 2 + 1.5, QB);
  for (let i = 0; i < QB.length; i++) {
    const o = QB[i]; if (o === c) continue;
    for (let s = -1; s <= 1; s += 2) {
      if (!o.alive || !c.alive) break;
      const px = c.x + fx * off * s, pz = c.z + fz * off * s; let nx, nz, pen;
      if (big(o)) {
        if (!o.solid) break;
        const qx = clamp(px, o.x - o.hw, o.x + o.hw), qz = clamp(pz, o.z - o.hd, o.z + o.hd), dx = px - qx, dz = pz - qz, d = Math.hypot(dx, dz);
        if (d >= rad) continue;
        if (d < 1e-4) { const ax = o.hw - Math.abs(px - o.x), az = o.hd - Math.abs(pz - o.z); if (ax < az) { nx = px > o.x ? 1 : -1; nz = 0; pen = ax + rad; } else { nx = 0; nz = pz > o.z ? 1 : -1; pen = az + rad; } }
        else { nx = dx / d; nz = dz / d; pen = rad - d; }
        c.x += nx * pen; c.z += nz * pen;
        const vn = c.vx * nx + c.vz * nz;
        if (vn < 0) {
          c.vx -= 1.25 * vn * nx; c.vz -= 1.25 * vn * nz; c.vx *= 0.8; c.vz *= 0.8;
          if (vn < -3.5) { const v = near(c.x, c.z); SFX.crash(v); shake(v * Math.min(0.9, -vn * 0.035)); puff(SPARK, qx, 0.8, qz, 6, 0.3, 6, 0.3, 0.6); burst(qx, 1, qz, 6, o.def.pal, 0.4, 7, 6, -nx * 0.6, -nz * 0.6); if (c === P.car) { punch(0.05, 0, 0.8); hud.boom(qx, 2.6, qz, '쿵!'); buzz(25); } hurt(o, -vn * def.mass * 5.5 * (c === P.car ? STAT.carRam : 1), -nx, -nz, 2); carHurt(c, -vn * 0.5); }
        }
      } else {
        const rr = o.kind === 'car' ? (o.def.len + o.def.wid) * 0.25 : o.ex, dx = px - o.x, dz = pz - o.z, d = Math.hypot(dx, dz) || 0.001;
        if (d >= rad + rr) continue;
        const sp = Math.hypot(c.vx, c.vz), m = sp * def.mass;
        if (o.kind === 'prop') {
          if (o.fly) break;                 // 머리 위를 나는 드론은 차에 안 걸린다
          const od = o.def, hv = od.heavy;
          if (o.touch || (hv ? m > (od.pillar ? 16 : 9) : m > 1.5)) { const k = sp > 0.1 ? 1 / sp : 0, slow = hv ? 0.8 : 0.975; hurt(o, 1e5, c.vx * k, c.vz * k, 2); c.vx *= slow; c.vz *= slow; if (hv) { carHurt(c, 2.5); if (c === P.car) punch(0.035, 0.35, 0.5); } else if (c === P.car && G.kick < 0.2) G.kick = 0.2; break; }
          if (!o.solid) break;
          nx = dx / d; nz = dz / d; pen = rad + rr - d; c.x += nx * pen; c.z += nz * pen;
          const vn = c.vx * nx + c.vz * nz; if (vn < 0) { c.vx -= 1.2 * vn * nx; c.vz -= 1.2 * vn * nz; c.vx *= 0.7; c.vz *= 0.7; if (vn < -1.5) { hurt(o, m * 5, -nx, -nz, 1); if (o.alive) snd(o, near(o.x, o.z)); } }
        } else {
          nx = dx / d; nz = dz / d; pen = rad + rr - d; c.x += nx * pen * 0.6;  c.z += nz * pen * 0.6;
          if (o !== P.car) { gridRemove(o); o.x -= nx * pen * 0.4; o.z -= nz * pen * 0.4; gridAdd(o); sync(o); }
          const vn = (c.vx - o.vx) * nx + (c.vz - o.vz) * nz;
          if (vn < 0) { const mA = def.mass, mB = o.def.mass, j = -1.3 * vn / (1 / mA + 1 / mB); c.vx += j / mA * nx; c.vz += j / mA * nz; o.vx -= j / mB * nx; o.vz -= j / mB * nz; o.w = rand(-2.5, 2.5); push(o); if (vn < -4) { SFX.crash(near(c.x, c.z)); puff(SPARK, o.x + nx * rr, 0.8, o.z + nz * rr, 5, 0.3, 6, 0.3, 0.6); carHurt(o, -vn * 0.5 * mA); carHurt(c, -vn * 0.3); } }
        }
      }
    }
  }
  c.x = clamp(c.x, 2, WW - 2); c.z = clamp(c.z, 2, WH - 2);
  if (c === P.car && shut(districtAt(c.x, c.z).i)) { c.x = ox; c.z = oz; c.vx *= -0.4; c.vz *= -0.4; BUS.emit('wall'); }       // 아직 안 열린 나라
  if (c.alive) { gridAdd(c); sync(c); }
}
function stepMovers(dt) {
  for (let i = movers.length - 1; i >= 0; i--) {
    const c = movers[i]; if (!c.alive || c === P.car) { c.mov = false; movers[i] = movers[movers.length - 1]; movers.pop(); continue; }
    const f = Math.exp(-2.4 * dt); c.vx *= f; c.vz *= f; c.ry += (c.w || 0) * dt; c.w = (c.w || 0) * Math.exp(-3 * dt);
    moveCar(c, dt);
    if (c.vx * c.vx + c.vz * c.vz < 0.08) { c.vx = c.vz = 0; c.mov = false; movers[i] = movers[movers.length - 1]; movers.pop(); }
  }
}
function drive(c, dt) {
  const def = c.def, thr = input.my, st = input.mx;
  let fx = Math.sin(c.ry), fz = Math.cos(c.ry), vf = c.vx * fx + c.vz * fz;
  c.ry -= st * 2.5 * dt * clamp(vf / 6, -1, 1) / (1 + Math.abs(vf) / 45);
  fx = Math.sin(c.ry); fz = Math.cos(c.ry); vf = c.vx * fx + c.vz * fz;
  let lx = c.vx - fx * vf, lz = c.vz - fz * vf; const g = Math.exp(-((input.act && !def.tool) || input.space ? 1.2 : 5.5) * dt); lx *= g; lz *= g;       // 누르고 있으면 미끄러진다
  vf += thr * def.acc * dt * (thr * vf < 0 ? 2.4 : 1); vf -= vf * 0.3 * dt; if (!thr) vf -= clamp(vf, -1, 1) * 5 * dt;
  vf = clamp(vf, -def.max * 0.4, def.max * STAT.carMax);
  c.vx = fx * vf + lx; c.vz = fz * vf + lz;
  moveCar(c, dt);
  if (def.tool && G.carTool) G.carTool(c, dt, input.act);            // 탱크 포, 기관총, 중장비 (rigs.js)
  const sp = Math.hypot(c.vx, c.vz); SFX.engine(true, sp / def.max);
  if (sp > 12 && Math.hypot(lx, lz) > 5 && Math.random() < 0.5) part(DUST, c.x - fx * def.len * 0.4, 0.2, c.z - fz * def.len * 0.4, 0, 0.5, 0, 0.7, 1.2);
}
function enterCar(c) {
  P.car = c; P.y = 0; P.vy = 0; P.jumps = 0; P.dive = false; input.jumpT = 0; c.mov = false; detach(c, G.scene); SFX.door(); hud.car(true, true); P.root.visible = OPEN[c.def.name] !== undefined; play('drive'); P.shadow.visible = false;
  if (c.def.name === 'police' || c.def.name === 'ambulance' || c.def.name === 'firetruck') SFX.siren();
}
function leaveCar(eject) {
  const c = P.car; P.car = null; SFX.engine(false); SFX.door();
  const side = c.def.wid / 2 + 0.9; P.x = c.x + Math.cos(c.ry) * side; P.z = c.z - Math.sin(c.ry) * side; P.h = c.ry; P.y = 0; P.vy = 0; input.jumpT = 0; P.root.visible = true; P.shadow.visible = true;      // 드리프트하느라 누른 스페이스가 내리자마자 점프가 되지 않게
  if (eject) { P.vy = 10; P.kx = Math.cos(c.ry) * 7; P.kz = -Math.sin(c.ry) * 7; }
  push(c);
}

// 다른 곳으로 순간이동. 타고 있던 차는 그 자리에 두고 내린다.
export function warp(x, z, h, keep) {
  if (G.inside && !keep) BUS.emit('kick');          // 건물 안에 있다가 옮겨 가면 방부터 치운다
  if (P.car) leaveCar();
  P.x = x; P.z = z; P.h = h; P.y = 0; P.vy = 0; P.kx = P.kz = 0; P.dive = false; input.jumpT = 0; camYaw = refYaw = h; refSeq = -1; camK = 1;
}

// ───────── 주인공 ─────────
function play(name, once) {
  if (P.cur === name && !once) return; const a = P.acts[name]; if (!a) return;
  const prev = P.acts[P.cur]; P.cur = name; a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = !!once; a.fadeIn(0.1).play(); if (prev && prev !== a) prev.fadeOut(0.1);
}
function walk(dt) {
  const px0 = P.x, pz0 = P.z;
  // 키보드: 방향키를 누른(바꾼) 순간의 화면을 기준으로 갈 방향을 잡아 두고, 그 키를 쥐고 있는 동안은 그쪽으로 곧게 간다.
  // 그래야 시점이 곧바로 등 뒤로 돌아와도 방향이 같이 돌아 제자리를 맴돌지 않는다. 터치 스틱은 늘 지금 화면 기준이다
  if (input.kb) { if (input.kseq !== refSeq) { refSeq = input.kseq; refYaw = camYaw; } } else { refYaw = camYaw; refSeq = -1; }
  const fx = Math.sin(refYaw), fz = Math.cos(refYaw); let mx = fx * input.my - fz * input.mx, mz = fz * input.my + fx * input.mx;
  const l = Math.hypot(mx, mz), go = l > 0.1;
  if (go) { P.h += angDiff(P.h, Math.atan2(mx, mz)) * Math.min(1, 14 * dt); const sp = 8.6 * STAT.speed * Math.min(1, l); P.x += mx / l * sp * dt; P.z += mz / l * sp * dt; }
  P.x += P.kx * dt; P.z += P.kz * dt; const kf = Math.exp(-3 * dt); P.kx *= kf; P.kz *= kf;
  const air = P.y > 0;
  if (input.jumpT > 0) {                    // 점프. 누른 걸 잠깐 기억해 두어 착지 직전에 눌러도 뛴다. 이단 점프는 상점에서.
    input.jumpT -= dt;
    if (!air || (STAT.djump && P.jumps < 2)) { input.jumpT = 0; P.vy = 9.8 * STAT.jump * (air ? 0.92 : 1); P.jumps = air ? 2 : 1; P.dive = false; if (!air) P.y = 0.001; SFX.whoosh(0.5); puff(DUST, P.x, P.y + 0.1, P.z, air ? 5 : 3, 0.3, 1.2, 0.8, 0.4); }
  }
  // 제트팩: 뛴 다음에도 점프를 누르고 있으면 연료가 있는 동안 떠오른다. 땅에 닿으면 다시 찬다.
  if (STAT.jet) {
    if (air && input.space && P.fuel > 0 && P.vy < 5.5 && !P.dive) { P.vy = Math.min(6.5, P.vy + 62 * dt); P.fuel -= dt; P.jet = 0.12; if (Math.random() < 0.9) part(FIRE, P.x - Math.sin(P.h) * 0.4, P.y + 0.9, P.z - Math.cos(P.h) * 0.4, rand(-1, 1), -9, rand(-1, 1), 0.3, 0.8); }
    else if (!air) P.fuel = Math.min(STAT.jet, P.fuel + dt * 1.6);
    if (P.jet > 0) P.jet -= dt; hud.jet(P.fuel / STAT.jet, P.fuel < STAT.jet - 0.05);
  }
  if (P.y > 0 || P.vy > 0) {
    P.vy -= 28 * dt; P.y += P.vy * dt;
    if (P.y <= 0) {
      const v = P.vy; P.y = 0; P.vy = 0; P.jumps = 0;
      if (P.dive) { P.dive = false; hammer(Math.sin(P.h), Math.cos(P.h), true, 1.4, 0.7); }               // 공중 내려찍기 착지
      else if (v < -8) { puff(DUST, P.x, 0.2, P.z, 4, 0.5, 1.5, 1, 0.5); SFX.thud(0.3); }
      if (G.onLand) G.onLand(v);
    }
  }
  let nearCar = null, nd = 3.3;
  query(P.x, P.z, 3.6, QB);
  for (let i = 0; i < QB.length; i++) {
    const o = QB[i]; if (!o.alive) continue;
    if (big(o)) {
      if (!o.solid) continue;
      const qx = clamp(P.x, o.x - o.hw, o.x + o.hw), qz = clamp(P.z, o.z - o.hd, o.z + o.hd), dx = P.x - qx, dz = P.z - qz, d = Math.hypot(dx, dz);
      if (d >= 0.45) continue;
      if (d < 1e-4) { const ax = o.hw - Math.abs(P.x - o.x), az = o.hd - Math.abs(P.z - o.z); if (ax < az) P.x = o.x + (P.x > o.x ? 1 : -1) * (o.hw + 0.45); else P.z = o.z + (P.z > o.z ? 1 : -1) * (o.hd + 0.45); }
      else { P.x = qx + dx / d * 0.45; P.z = qz + dz / d * 0.45; }
    } else if (o.kind === 'car') {
      const def = o.def, fx2 = Math.sin(o.ry), fz2 = Math.cos(o.ry), hl = Math.max(0, def.len / 2 - def.wid / 2), t = clamp((P.x - o.x) * fx2 + (P.z - o.z) * fz2, -hl, hl);
      const cx = o.x + fx2 * t, cz = o.z + fz2 * t, dx = P.x - cx, dz = P.z - cz, d = Math.hypot(dx, dz) || 0.001, r = def.wid / 2 + 0.4;
      if (d < nd && !(o.army && o.army.T.boss)) { nd = d; nearCar = o; }
      if (d < r && P.y < 1) { P.x = cx + dx / d * r; P.z = cz + dz / d * r; }
    } else {
      const dx = P.x - o.x, dz = P.z - o.z, d = Math.hypot(dx, dz) || 0.001, r = o.ex + 0.4;
      if (d >= r) continue;
      if (o.touch) hurt(o, 1e5, -dx / d, -dz / d, 1); else if (o.solid && P.y < o.def.h) { P.x = o.x + dx / d * r; P.z = o.z + dz / d * r; }
    }
  }
  const room = G.inside;
  if (room) { P.x = clamp(P.x, room.x0, room.x1); P.z = clamp(P.z, room.z0, room.z1); }
  else {
    P.x = clamp(P.x, 1, WW - 1); P.z = clamp(P.z, 1, WH - 1);
    if (shut(districtAt(P.x, P.z).i)) {            // 스토리로 아직 안 열린 나라는 못 넘어간다
      if (!shut(districtAt(px0, P.z).i)) P.x = px0; else if (!shut(districtAt(P.x, pz0).i)) P.z = pz0;
      else {                                            // 직전 자리도 잠긴 땅이면(차에서 경계 너머로 내렸을 때) 가장 가까운 열린 나라 안으로 당긴다
        let bx = P.x, bz = P.z, bd = 1e9;
        for (let i = 0; i < districts.length; i++) { if (shut(i)) continue; const d = districts[i], x = clamp(P.x, d.ox + 0.1, d.ox + D - 0.1), z = clamp(P.z, d.oz + 0.1, d.oz + D - 0.1), dd = Math.hypot(x - P.x, z - P.z); if (dd < bd) { bd = dd; bx = x; bz = z; } }
        P.x = bx; P.z = bz;
      }
      P.kx = P.kz = 0; BUS.emit('wall');
    }
  }
  if (input.enter && nearCar) { enterCar(nearCar); return; }
  const door = nearCar ? 0 : room ? (G.atExit ? 2 : 0) : G.door ? 1 : 0;
  if (input.enter && door && P.y < 0.6) { input.enter = false; BUS.emit('door'); return; }
  hud.car(false, !!nearCar, door);

  // 도구
  P.cool -= dt; P.lock -= dt;
  const fhx = Math.sin(P.h), fhz = Math.cos(P.h);
  if (P.hitT > 0) { P.hitT -= dt; if (P.hitT <= 0) hammer(fhx, fhz, P.slam); }
  let flame = false, frost = false; if (P.holeCd > 0) P.holeCd -= dt;
  if (input.act) {
    if (P.tool === 0 && P.cool <= 0) {
      if (P.y > 1.1) { if (!P.dive) { P.dive = true; swat(); P.vy = Math.min(P.vy, -19); P.cool = 0.55; P.lock = 0.6; play('attack-melee-right', true); SFX.whoosh(1); } }      // 공중에서 휘두르면 내려찍기
      else {
        P.combo = G.time - P.lastSwing < 0.7 ? P.combo % 3 + 1 : 1; P.lastSwing = G.time; const slam = P.slam = P.combo === 3;
        P.cool = slam ? 0.72 : 0.3; P.hitT = slam ? 0.4 : 0.1; P.lock = slam ? 0.5 : 0.28; if (slam && P.y <= 0) P.vy = 6.2;
        play('attack-melee-right', true); SFX.whoosh(slam ? 1 : 0.8);
      }
    }
    else if (P.tool === 1 && P.cool <= 0) {
      P.cool = BUFF.rapid > 0 ? 0.14 : 0.5; P.lock = 0.28; play('attack-melee-right', true); SFX.whoosh(0.8);
      for (let k = 0, n = STAT.bombN; k < n; k++) {           // 다연발이면 부채꼴로
        const a = (k - (n - 1) / 2) * 0.26, ca = Math.cos(a), sa = Math.sin(a), dx = fhx * ca + fhz * sa, dz = fhz * ca - fhx * sa;
        throwBomb(P.x + dx * 0.6, P.y + 1.7, P.z + dz * 0.6, dx * 13.5, 7.5, dz * 13.5, 7.5 * STAT.bombRad, 300 * STAT.bombPow);
      }
    }
    else if (P.tool === 3 && P.cool <= 0) {
      P.cool = BUFF.rapid > 0 ? 0.3 : 0.85; P.lock = 0.3; play('holding-right-shoot', true); SFX.whoosh(1); SFX.thud(0.5); P.kx -= fhx * 3.5; P.kz -= fhz * 3.5; G.kick = Math.max(G.kick, 0.5);
      throwBomb(P.x + fhx * 1.1, P.y + 1.5, P.z + fhz * 1.1, fhx * 44, 0.5, fhz * 44, 9 * STAT.bombRad, 520 * STAT.bombPow, { g: 1.5, trail: 2, rk: 1, life: 2.6, s: 0.8 });
    }
    else if (P.tool === 5 && P.cool <= 0) {
      if (P.holeCd > 0) { P.cool = 0.4; hud.toast('블랙홀 충전 중', Math.ceil(P.holeCd) + '초 남았다'); SFX.tick(); }
      else { P.cool = 0.8; P.lock = 0.3; P.holeCd = 12; play('attack-melee-right', true); SFX.whoosh(1); throwBomb(P.x + fhx * 0.6, P.y + 1.7, P.z + fhz * 0.6, fhx * 15, 8, fhz * 15, 0, 0, { hole: 1, s: 1.5 }); }
    }
    else if (P.tool === 4) {
      frost = true;
      for (let k = 0; k < 3; k++) part(WATER, P.x + fhx, P.y + 1.3, P.z + fhz, fhx * rand(15, 22) + rand(-1.6, 1.6), rand(-0.4, 1.6), fhz * rand(15, 22) + rand(-1.6, 1.6), rand(0.3, 0.45), rand(0.5, 1.1));
      P.flameT -= dt;
      if (P.flameT <= 0) {
        P.flameT = 0.12; query(P.x + fhx * 6, P.z + fhz * 6, 7, QA);
        for (let i = 0; i < QA.length; i++) {
          const o = QA[i]; if (!o.alive) continue;
          const qx = big(o) ? clamp(P.x, o.x - o.hw, o.x + o.hw) : o.x, qz = big(o) ? clamp(P.z, o.z - o.hd, o.z + o.hd) : o.z, dx = qx - P.x, dz = qz - P.z, d = Math.hypot(dx, dz);
          if (d > 11 || (d > 2 && (dx * fhx + dz * fhz) / d < 0.86)) continue;
          freeze(o);
        }
      }
    }
    else if (P.tool === 2) {
      flame = true;
      const fr = STAT.flameR; for (let k = 0; k < 3; k++) part(FIRE, P.x + fhx, P.y + 1.3, P.z + fhz, fhx * rand(11, 17) * fr + rand(-2.2, 2.2), rand(-0.5, 2.2), fhz * rand(11, 17) * fr + rand(-2.2, 2.2), rand(0.35, 0.55), rand(0.6, 1.5));
      P.flameT -= dt;
      if (P.flameT <= 0) {
        P.flameT = 0.12; query(P.x + fhx * 5 * fr, P.z + fhz * 5 * fr, 6 * fr, QA);
        for (let i = 0; i < QA.length; i++) {
          const o = QA[i]; if (!o.alive) continue;
          const qx = big(o) ? clamp(P.x, o.x - o.hw, o.x + o.hw) : o.x, qz = big(o) ? clamp(P.z, o.z - o.hd, o.z + o.hd) : o.z, dx = qx - P.x, dz = qz - P.z, d = Math.hypot(dx, dz);
          if (d > 9.5 * fr || (d > 2 && (dx * fhx + dz * fhz) / d < 0.82)) continue;
          if (o.kind === 'car') carHurt(o, 7 * fr); else if (o.def.flam) ignite(o); else if (o.kind === 'prop') hurt(o, 3 * fr, fhx, fhz, 1);
        }
      }
    }
  }
  SFX.flame(flame || frost);
  if (P.lock <= 0) play(flame || frost ? 'holding-right-shoot' : P.y > 0.3 ? 'fall' : go ? 'sprint' : 'idle');
}
// 공중에서 휘두른 순간, 머리 위를 나는 것(드론)을 친다. 땅에서 휘두르는 망치는 거기까지 안 닿는다.
const QS = [];
function swat() {
  const fx = Math.sin(P.h), fz = Math.cos(P.h); query(P.x, P.z, 3.6, QS);
  for (let i = 0; i < QS.length; i++) { const o = QS[i]; if (!o.alive || !o.fly || Math.hypot(o.x - P.x, o.z - P.z) > (o.army ? 4.3 : 2.7) || o.y - P.y > (o.army ? 4.3 : 3.7)) continue; fxHit(o, o.x, o.y, o.z, fx, fz); hurt(o, 130 * STAT.hamDmg, fx, fz, 2); BUS.emit('boom', o.x, o.z, 7); }
}
function hammer(fx, fz, slam, k = 1, reach0) {
  const gi = BUFF.giant > 0 || G.rage > 0, dm = STAT.hamDmg * (gi ? 3 : 1) * k, rm = STAT.hamRad * (gi ? 1.6 : 1) * (k > 1 ? 1.15 : 1);
  const reach = reach0 === undefined ? (slam ? 2.0 : 1.3) * rm : reach0, rad = (slam ? 3.8 : 1.5) * rm, cx = P.x + fx * reach, cz = P.z + fz * reach; let hit = 0, kill = 0, hx = cx, hz = cz;
  query(cx, cz, rad + 1, QA);
  for (let i = 0; i < QA.length; i++) {
    const o = QA[i]; if (!o.alive || gap(o, cx, cz) > rad || (o.fly && P.y + 3 < o.y)) continue;       // 드론은 뛰어올라야 닿는다
    hx = big(o) ? clamp(cx, o.x - o.hw, o.x + o.hw) : o.x; hz = big(o) ? clamp(cz, o.z - o.hd, o.z + o.hd) : o.z;
    let dx = fx, dz = fz; if (slam) { dx = o.x - cx; dz = o.z - cz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
    hit++; fxHit(o, hx, 1.3, hz, dx, dz); hurt(o, (big(o) ? (slam ? 170 : 70) : (slam ? 130 : 50)) * dm, dx, dz, slam ? 2 : 1);
    if (o.alive) glow(o); else kill++;
  }
  if (slam) {                              // 내려찍기: 땅을 치며 주변을 한꺼번에
    flash(cx, 0.4, cz, 4.2 * rm, true); SFX.slam(1); buzz(45);
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; part(DUST, cx + Math.cos(a) * 1.2, 0.3, cz + Math.sin(a) * 1.2, Math.cos(a) * 9 * rm, 1.5, Math.sin(a) * 9 * rm, 0.7, 2.2); }
    punch(hit ? 0.11 : 0.05, 1.0, 1); hud.boom(cx, 2.4, cz, hit ? '콰앙!' : '쿵!', true); BUS.emit('boom', cx, cz, 12);
  } else if (hit) {
    BUS.emit('boom', cx, cz, 7); SFX.smack(1, kill > 0); buzz(15); punch(kill ? 0.075 : 0.05, kill ? 0.6 : 0.4, kill ? 0.7 : 0.45);
    hud.boom(hx, 2.3, hz, kill ? pick(['와장창!', '우지끈!', '쨍그랑!', '박살!']) : pick(['퍽!', '쾅!', '탁!', '깡!']));
  }
}

// ───────── 초기화, 한 프레임 ─────────
export function initGame(gltf) {
  const root = gltf.scene; root.scale.setScalar(2.5); G.scene.add(root); P.root = root;
  root.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; } });
  P.mixer = new THREE.AnimationMixer(root); for (const clip of gltf.animations) P.acts[clip.name] = P.mixer.clipAction(clip);
  const arm = root.getObjectByName('arm-right');
  const mk = g => { const m = new THREE.Mesh(g.build(), MAT); m.visible = false; m.castShadow = true; m.scale.setScalar(2.1); if (arm) arm.add(m); return m; };
  P.tools = [
    mk(new GB().box(0, -0.15, 0.1, 0.025, 0.025, 0.26, 0x8a5a2b).box(0, -0.19, 0.2, 0.13, 0.1, 0.085, 0x8d93a0)),
    mk(new GB().cyl(0, -0.17, 0.06, 0.045, 0.08, 0x23232b, 8)),
    mk(new GB().box(0, -0.17, 0.1, 0.05, 0.06, 0.3, 0xd23a2a).box(0, -0.15, 0.27, 0.03, 0.03, 0.08, 0x2b2b33).box(0, -0.2, -0.02, 0.07, 0.09, 0.1, 0xf2c230)),
    mk(new GB().box(0, -0.2, 0.12, 0.09, 0.09, 0.62, 0x4a5a3c).box(0, -0.21, 0.44, 0.12, 0.11, 0.06, 0x2b2b33).box(0, -0.21, -0.2, 0.12, 0.11, 0.05, 0x2b2b33).box(0, -0.27, 0.04, 0.04, 0.08, 0.05, 0x2b2b33)),      // 로켓 런처
  ];
  P.tools.push(
    mk(new GB().box(0, -0.18, 0.1, 0.07, 0.08, 0.36, 0xe8f4ff).box(0, -0.17, 0.32, 0.04, 0.04, 0.12, 0x4ad0ff).box(0, -0.12, 0.02, 0.1, 0.1, 0.12, 0x4ad0ff).box(0, -0.25, 0.02, 0.04, 0.08, 0.05, 0x2b2b33)),      // 냉동 광선
    mk(new GB().cyl(0, -0.2, 0.06, 0.075, 0.13, 0x1a0f2e, 8).cyl(0, -0.08, 0.06, 0.03, 0.03, 0xb46bff, 6)),      // 블랙홀 폭탄
  );
  P.fuel = 0; P.holeCd = 0;
  P.tools[0].visible = true;
  P.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, depthWrite: false })); G.scene.add(P.shadow);
  const bg = new THREE.IcosahedronGeometry(0.32, 0); bombMat = new THREE.MeshLambertMaterial({ color: 0x1b1b22, flatShading: true }); hotMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a });
  for (let i = 0; i < 48; i++) { const m = new THREE.Mesh(bg, bombMat); m.visible = false; G.scene.add(m); bombPool.push(m); }
  play('idle'); hud.tool(0); hud.air(0);
}
const has = i => i < 3 || (i === 3 && STAT.rocket) || (i === 4 && STAT.freeze) || (i === 5 && STAT.hole);
export function setTool(i) { if (!has(i)) return; P.tool = i; P.tools.forEach((m, k) => m.visible = k === i); hud.tool(i); SFX.tick(); }

// ───────── 재개발 ─────────
// 초토화한 동네는 플레이어가 자리를 비우면 다른 배치로 다시 선다. 세대가 오를수록 시세(보상)와 맷집이 같이 오른다.
function purge(i) { for (const a of [fires, dyn, collapsing, movers, hot, shakers, lit, moving]) for (let k = a.length - 1; k >= 0; k--) { const o = a[k]; if (o.di === i && o !== P.car && !o.free) { o.mov = o.mv = false; a.splice(k, 1); } } }
export function redevelop(i, gen, quiet) {
  purge(i); const d = rebuild(i, G.scene, P.car, gen); lastD = null;
  query(d.cx, d.cz, D * 0.75, QA);          // 구역 안에 세워 둔 다른 동네 차는 견인
  for (let k = 0; k < QA.length; k++) { const o = QA[k]; if (o.kind === 'car' && o.di !== i && o !== P.car && o.alive && o.x > d.ox && o.x < d.ox + D && o.z > d.oz && o.z < d.oz + D) { o.alive = false; gridRemove(o); hide(o); } }
  if (!quiet) { G.rebuiltN++; G.saveNow = true; hud.toast(d.c.name + ' 재개발 완료!', (d.gen + 1) + '차 · 시세 +' + d.gen * 50 + '%'); SFX.fanfare(); }
  return d;
}
let reT = 3;

const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), QD = [];
let lastD = null;
const _pp = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ZOOM = [0.72, 1, 1.42];
export function step(dt, rdt = dt) {
  if (input.tool >= 0) { setTool(input.tool); input.tool = -1; }
  if (input.cycle) { let n = P.tool; do n = (n + 1) % 6; while (!has(n)); setTool(n); input.cycle = false; }
  if (BUFF.giant > 0) BUFF.giant -= dt; if (BUFF.rapid > 0) BUFF.rapid -= dt;
  let tx, tz, heading;
  if (P.car) {
    const c = P.car;
    if (input.enter) { leaveCar(false); input.enter = false; }
    else {
      drive(c, dt);
      if (P.car) { if (input.act && !c.def.tool && Math.hypot(c.vx, c.vz) < 3) SFX.horn(); const sy = OPEN[c.def.name]; if (sy !== undefined) { P.root.position.set(c.x, sy, c.z); P.root.rotation.y = c.ry; } P.x = c.x; P.z = c.z; P.h = c.ry; }
    }
  }
  if (!P.car) { walk(dt); if (!P.car) { P.root.position.set(P.x, P.y, P.z); P.root.rotation.y = P.h; P.shadow.position.set(P.x, 0.07, P.z); } }
  input.enter = false;
  tx = P.x; tz = P.z; heading = P.h;

  if (P.air > 0) { P.air -= dt; hud.air(BUFF.air > 0 ? 0 : Math.max(0, P.air) / STAT.airCd); }
  if (input.air) {
    input.air = false;
    if (P.air <= 0 || BUFF.air > 0) {
      if (P.air > 0) BUFF.air--; else P.air = STAT.airCd;
      SFX.siren(); hud.toast('공습 요청 접수', '머리 조심'); const fx = Math.sin(heading), fz = Math.cos(heading);
      for (let i = 0; i < STAT.airN; i++) {              // 8발까지는 한 줄, 그 뒤는 옆줄로
        const k = i % 8, row = Math.floor(i / 8), side = row ? (row % 2 ? 6.5 : -6.5) : 0, al = 14 + k * 7.5 + row * 3;
        throwBomb(tx + fx * al + fz * side + rand(-2.5, 2.5), 42 + k * 9, tz + fz * al - fx * side + rand(-2.5, 2.5), 0, -16, 0, 10 * STAT.bombRad, 480 * STAT.bombPow);
      }
    }
  }

  if (G.comboT > 0) { G.comboT -= rdt; if (G.comboT <= 0) { G.combo = 0; hud.combo(0, 1); } }
  stepLit(rdt); stepBombs(dt); stepPending(dt); stepMovers(dt); stepHot(dt); stepDyn(dt); stepCollapse(dt); stepTowers(dt); stepFire(dt);
  P.mixer.update(dt);

  // 로비 안에 들어가면 윗층을 걷어내 안이 보이게 한다
  let d = G.inside ? districts[G.inside.di] : districtAt(tx, tz);
  reT -= rdt;
  if (reT <= 0 && !G.boss && !G.ta) { reT = 1.5; _pp.set(tx, 2, tz); for (const dd of districts) if (dd.razed && dd !== d && G.time - dd.razedAt > 18 && dd.box.distanceToPoint(_pp) > 10) { redevelop(dd.i); break; } }
  if (lastD && lastD !== d) for (const t of lastD.towers) if (t.cut) { t.cut = false; t.mesh.visible = true; }
  lastD = d;
  for (const t of d.towers) { const inside = t.lobby && !t.nocut && !t.crushed && Math.abs(tx - t.x) < t.hw + 0.5 && Math.abs(tz - t.z) < t.hd + 0.5; if (inside !== t.cut) { t.cut = inside; t.mesh.visible = !inside; } }

  // 카메라
  const cam = G.camera, c = P.car, sp = c ? Math.hypot(c.vx, c.vz) : 0;
  camYaw -= input.look * 0.0055; refYaw -= input.look * 0.0055; input.look = 0;          // 마우스로 돌리면 걷는 방향도 같이 돈다
  if (c) { if (sp > 2 && c.vx * Math.sin(c.ry) + c.vz * Math.cos(c.ry) > 0) camYaw += angDiff(camYaw, c.ry) * Math.min(1, 4.2 * dt); }
  else if (input.kb) camYaw += angDiff(camYaw, P.h) * Math.min(1, 6.5 * dt);          // 방향키: 가는 쪽으로 시점이 바로 따라 돈다 (뒤로 가면 돌아선다)
  else if ((input.mx || input.my) && input.my > -0.3) camYaw += angDiff(camYaw, P.h) * Math.min(1, 1.1 * dt);
  G.yaw = camYaw;
  if (input.view) { G.zoom = input.view === 1 ? (G.zoom + 1) % 3 : clamp(G.zoom + Math.sign(input.view), 0, 2); input.view = 0; }
  const zf = ZOOM[G.zoom];
  const inK = G.inside ? 0.8 : 1;            // 방 안에서는 조금 당겨 본다
  camDist = lerp(camDist, (c ? 15 + c.def.len + sp * 0.16 : 13.5) * zf * inK, Math.min(1, 4 * dt)); camH = lerp(camH, (c ? 8.6 : 7.6) * zf * (G.inside ? 0.95 : 1), Math.min(1, 4 * dt));
  const bx = -Math.sin(camYaw), bz = -Math.cos(camYaw); let kk = 1;
  // 카메라와 주인공 사이를 건물이 가리면 같은 시선 그대로 걸리는 지점 앞까지만 당긴다 (위로 솟아 내려다보지 않는다).
  // 차, 정류장 같은 작은 것들은 따지지 않는다: 지나갈 때마다 시점이 출렁이는 것보다 잠깐 가리는 편이 낫다
  const steps = Math.ceil(camDist / 0.8);
  for (let s = 1; s <= steps && kk === 1; s++) {
    const f = s / steps, px = tx + bx * camDist * f, pz = tz + bz * camDist * f, py = 1.8 + (camH - 1.8) * f; query(px, pz, 1.2, QD);
    for (let i = 0; i < QD.length; i++) {
      const o = QD[i]; if (!o.alive || !o.solid || !big(o)) continue;
      if (py < o.h && Math.abs(px - o.x) < o.hw + 0.7 && Math.abs(pz - o.z) < o.hd + 0.7) { kk = Math.max(0.05, (s - 1) / steps); break; }
    }
  }
  camK = kk < camK ? lerp(camK, kk, Math.min(1, 14 * dt)) : lerp(camK, kk, Math.min(1, 2.5 * dt));
  const sh = G.shake; G.shake *= Math.exp(-7 * dt);
  const cd = Math.max(2.8, camDist * camK), ck = cd / camDist, la = 4.5 * Math.max(camK, 0.5);          // 바짝 붙어도 머리 뒤 위에서 어깨 너머로 본다
  cam.position.set(tx + bx * cd + rand(-sh, sh) * 0.5, Math.max(3.2, 1.8 + (camH - 1.8) * ck) + rand(-sh, sh) * 0.5, tz + bz * cd + rand(-sh, sh) * 0.5);
  cam.lookAt(tx - bx * la, 2.0, tz - bz * la);
  const fov = G.baseFov + G.kick * 5 + (c ? Math.min(1, sp / c.def.max) * 9 : 0); G.kick *= Math.exp(-8 * rdt);
  if (Math.abs(fov - cam.fov) > 0.05) { cam.fov = lerp(cam.fov, fov, Math.min(1, 12 * rdt)); cam.updateProjectionMatrix(); }
  P.shadow.visible = !P.car && !G.shadowsOn;
  if (G.sun && G.shadowsOn) {            // 그림자 범위를 시선 앞쪽에 두고, 그림자 텍셀 단위로 끊어 움직여 가장자리가 떨리지 않게 한다
    const R = G.shadowRange, tex = R * 2 / G.sun.shadow.mapSize.x; _f.set(tx - bx * R * 0.5, 0, tz - bz * R * 0.5);
    _r.crossVectors(UP, SUN_DIR).normalize(); _u.crossVectors(SUN_DIR, _r);
    const a = Math.round(_f.dot(_r) / tex) * tex, b = Math.round(_f.dot(_u) / tex) * tex, cc = _f.dot(SUN_DIR);
    G.sun.target.position.set(0, 0, 0).addScaledVector(_r, a).addScaledVector(_u, b).addScaledVector(SUN_DIR, cc); G.sun.target.updateMatrixWorld();
    G.sun.position.copy(G.sun.target.position).addScaledVector(SUN_DIR, 150);
  }
  cam.updateMatrixWorld(); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
  _pp.set(tx, 2, tz); const sr = G.shadowsOn ? 42 : 0;      // 그림자를 드리울 만큼 가까운 블록은 화면 밖이어도 그린다
  // 그림자 지도는 플레이어 둘레만 덮는다. 그 밖의 블록까지 그림자 패스에 그리면 그리기 호출만 두 배가 되므로, 가까운 블록만 그림자를 드리우게 한다.
  const cr = G.shadowRange * 1.6 + 25, vr = G.far * G.view + 12;      // vr 밖은 안개에 완전히 묻힌다
  for (const dd of districts) {
    const vis = dd.group.visible = frustum.intersectsBox(dd.box) || dd.box.distanceToPoint(_pp) < sr; if (!vis) continue;
    for (const b of dd.blocks) {
      const dist = b.box.distanceToPoint(_pp); if (!(b.group.visible = dist < vr && (frustum.intersectsBox(b.box) || dist < sr))) continue;
      const cs = G.shadowsOn && dist < cr; if (cs !== b.cs) { b.cs = cs; for (const m of b.group.children) m.castShadow = cs; }
      const near = dist < 115 * G.view; if (near !== b.near) { b.near = near; for (const m of b.group.children) if (m.userData.small) m.visible = near; }      // 멀리 있는 블록의 작은 소품은 안개에 묻혀 보이지 않으니 그리지 않는다
    }
  }
  hud.step(dt, tx, tz, d);
}
