// 탈것에 달린 도구. 주인공이 몰 때 공격 키로 쓴다.
// shell 탱크 포, mg 기관총(지프·장갑차), doze 불도저 날(밀기만 하면 된다), arm 포크레인 팔, ball 크레인 쇠공
import { THREE, G, STAT, rand, clamp } from './core.js';
import { query } from './world.js';
import { P, hurt, throwBomb, punch } from './game.js';
import { part, puff, flash, near, SPARK, DUST, SMOKE } from './fx.js';
import { hud } from './hud.js';
import { SFX } from './sfx.js';

const Q = [];
const big = o => o.kind === 'bld' || o.kind === 'tower';
// 점 (x, z)에서 물체 겉까지 거리
const gap = (o, x, z) => big(o) ? Math.hypot(Math.max(0, Math.abs(x - o.x) - o.hw), Math.max(0, Math.abs(z - o.z) - o.hd)) : Math.max(0, Math.hypot(x - o.x, z - o.z) - (o.kind === 'car' ? o.def.wid * 0.6 : o.ex));
// (x, z) 둘레 r 안의 모든 것을 때린다. 맞은 개수를 돌려준다.
function smash(c, x, z, r, dmgBig, dmgSmall, dx, dz, pow = 2) {
  let n = 0; query(x, z, r + 1, Q);
  for (let i = 0; i < Q.length; i++) { const o = Q[i]; if (!o.alive || o === c || o.fly || gap(o, x, z) > r) continue; n++; hurt(o, big(o) ? dmgBig : dmgSmall, dx, dz, pow); }
  return n;
}

let rigOn = false, bar = null, nameEl = null, doEl = null, fill = null, lastK = -1;
// 무기 이름, 하는 일, 다시 쓸 수 있을 때까지 걸리는 시간(초)
const RIG = { shell: ['탱크 포', '발사', 1.5], mg: ['기관총', '누르고 있으면 연사', 0], arm: ['포크레인 팔', '내려찍기', 0.85], ball: ['쇠공', '휘두르기 (연타하면 세진다)', 0.5] };
let ball = null, chain = null, rig = null, ba = 0, bw = 0, bt = 0, prevAct = false;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

const TOOLS = {
  // 탱크 포: 로켓처럼 곧게 나가서 터진다
  shell(c, dt, act, fx, fz) {
    if (!act || c.cd > 0) return; c.cd = 1.5; const m = c.def.s || 1;
    throwBomb(c.x + fx * 4.8 * m, 2.3 * m, c.z + fz * 4.8 * m, fx * 46 + c.vx, 0.8, fz * 46 + c.vz, 8.5 * STAT.bombRad, 600 * STAT.bombPow, { g: 1.5, trail: 2, rk: 1, life: 2.6, s: 0.8 });
    SFX.cannon(1); puff(SMOKE, c.x + fx * 4.8 * m, 2.3 * m, c.z + fz * 4.8 * m, 5, 0.4, 2.5, 1.5, 0.7); c.vx -= fx * 2.5; c.vz -= fz * 2.5; punch(0.03, 0.7, 0.8); hud.boom(c.x + fx * 5, 3.4, c.z + fz * 5, '쾅!');
  },
  // 기관총: 앞으로 곧게, 처음 닿는 것 하나를 때린다
  mg(c, dt, act, fx, fz) {
    if (!act || c.cd > 0) return; c.cd = 0.09; const y = c.def.name === 'apc' ? 2.3 : 1.9;
    let hit = null, hd = 34;
    for (let d = 3; d < 34 && !hit; d += 3) {
      const x = c.x + fx * d, z = c.z + fz * d; query(x, z, 2.4, Q);
      for (let i = 0; i < Q.length; i++) { const o = Q[i]; if (!o.alive || o === c) continue; const al = (o.x - c.x) * fx + (o.z - c.z) * fz; if (al < 1.5) continue; if (gap(o, c.x + fx * al, c.z + fz * al) < 1.1 && al < hd) { hd = Math.max(2, al - (big(o) ? Math.min(o.hw, o.hd) : 0)); hit = o; } }
    }
    part(SPARK, c.x + fx * 1.6, y, c.z + fz * 1.6, fx * 70 + rand(-2, 2), rand(-0.5, 0.5), fz * 70 + rand(-2, 2), Math.min(0.45, hd / 70), 0.5); SFX.shot(0.9);
    if (hit) { hurt(hit, 26 * STAT.carRam, fx, fz, 1); puff(SPARK, c.x + fx * hd, y * 0.7, c.z + fz * hd, 3, 0.3, 4, 0.3, 0.3); }
  },
  // 불도저: 앞으로 가는 동안 날 앞의 것을 계속 민다
  doze(c, dt, act, fx, fz) {
    const vf = c.vx * fx + c.vz * fz; if (vf < 0.8 || c.cd > 0) return; c.cd = 0.14;
    const x = c.x + fx * 3.3, z = c.z + fz * 3.3, n = smash(c, x, z, 2.1, 95 * STAT.carRam, 1e5, fx, fz);
    if (n) { puff(DUST, x, 0.5, z, 3, 1.2, 2, 1.6, 0.6); if (c.cd2 <= 0) { c.cd2 = 0.3; SFX.crunch(0.8); punch(0, 0.3, 0.3); } }
  },
  // 포크레인: 팔로 내려찍는다
  arm(c, dt, act, fx, fz) {
    if (!act || c.cd > 0) return; c.cd = 0.85; c.rx = 0.16;
    const x = c.x + fx * 5.2, z = c.z + fz * 5.2, n = smash(c, x, z, 3.3, 340 * STAT.carRam, 420 * STAT.carRam, fx, fz);
    flash(x, 0.5, z, 4, true); puff(DUST, x, 0.3, z, 8, 1.6, 4, 2, 0.7); SFX.slam(1); punch(n ? 0.09 : 0.04, 0.9, 0.9); hud.boom(x, 2.6, z, n ? '콰직!' : '쿵!', true);
  },
  // 크레인: 쇠공을 앞뒤로 휘두른다. 누를 때마다 힘이 실린다.
  ball(c, dt, act, fx, fz) {
    if (act && !prevAct && c.cd <= 0) { c.cd = 0.5; bw += bw >= 0 ? 2.6 : -2.6; if (Math.abs(bw) < 2.6) bw = 2.6; SFX.whoosh(1); }
  },
};

function stepBall(c, dt, fx, fz) {
  const L = 7, tipX = c.x + fx * 3.4, tipZ = c.z + fz * 3.4, tipY = 9.3;
  bw += -4.6 * Math.sin(ba) * dt; bw *= Math.exp(-0.35 * dt); bw = clamp(bw, -3.4, 3.4); ba = clamp(ba + bw * dt, -1.45, 1.45); if (Math.abs(ba) >= 1.45) bw *= -0.4;
  const x = tipX + fx * Math.sin(ba) * L, z = tipZ + fz * Math.sin(ba) * L, y = tipY - Math.cos(ba) * L;
  ball.position.set(x, y, z); _a.set(tipX, tipY, tipZ); _b.set(x, y + 1.1, z); chain.position.copy(_a).add(_b).multiplyScalar(0.5); chain.scale.set(1, _a.distanceTo(_b), 1); chain.quaternion.setFromUnitVectors(UP, _b.sub(_a).normalize());
  const sp = Math.abs(bw) * L; bt -= dt;
  if (sp > 5 && y < 6 && bt <= 0) {
    const s = Math.sign(bw), n = smash(c, x, z, 2.3, sp * 26 * STAT.carRam, 1e5, fx * s, fz * s);
    if (n) { bt = 0.12; bw *= 0.86; flash(x, y, z, 3, true); puff(DUST, x, y, z, 5, 1.2, 4, 1.8, 0.6); SFX.crash(1); punch(0.05, 0.7, 0.6); hud.boom(x, y + 2, z, '쿠웅!', true); }
  }
}

export const Rigs = {
  init(scene) {
    bar = document.getElementById('rigBar'); nameEl = document.getElementById('rigName'); doEl = document.getElementById('rigDo'); fill = document.getElementById('rigFill');
    ball = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 0), new THREE.MeshLambertMaterial({ color: 0x3a3a42, flatShading: true })); ball.castShadow = true; ball.visible = false; scene.add(ball);
    chain = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1, 0.12), new THREE.MeshLambertMaterial({ color: 0x1f1f25 })); chain.visible = false; scene.add(chain);
    G.carTool = (c, dt, act) => {
      const f = TOOLS[c.def.tool]; if (!f) return;
      if (rig !== c) { rig = c; c.cd = 0; c.cd2 = 0; ba = bw = 0; }
      c.cd -= dt; c.cd2 -= dt; if (c.rx) { c.rx *= Math.exp(-9 * dt); if (Math.abs(c.rx) < 0.004) c.rx = 0; }
      const fx = Math.sin(c.ry), fz = Math.cos(c.ry); f(c, dt, act, fx, fz);
      if (c.def.tool === 'ball') stepBall(c, dt, fx, fz);
      prevAct = act;
    };
  },
  // 크레인에서 내리면 쇠공을 치운다
  step() {
    const on = !!(P.car && P.car.def.tool === 'ball'); if (ball.visible !== on) { ball.visible = chain.visible = on; if (!on) rig = null; }
    const c = P.car, t = !!(c && c.def.tool && c.def.tool !== 'doze');
    if (t !== rigOn) { rigOn = t; document.body.classList.toggle('rig', t); if (bar) { bar.hidden = !t; if (t) { const w = RIG[c.def.tool]; nameEl.textContent = w[0]; doEl.textContent = w[1]; lastK = -1; } } }
    // 무기 달린 탈것에 타면 아래에 무슨 무기인지, 어느 키로 쓰는지, 다음 발까지 얼마나 남았는지 보여 준다
    if (t && fill) { const w = RIG[c.def.tool], k = w[2] ? clamp(1 - (c.cd || 0) / w[2], 0, 1) : 1; if (k !== lastK) { lastK = k; fill.style.transform = `scaleX(${k.toFixed(3)})`; bar.classList.toggle('ready', k >= 1); } }
  },
};
