// 블랙홀 폭탄. 떨어진 자리에 3초 동안 구멍이 열려 둘레를 빨아들이다가 크게 터진다.
// 군인은 빨려 들어가다 날아가고(다치지 않는다), 차는 끌려오고, 건물과 물건은 그 자리에서 부서져 조각이 빨려 든다.
import { THREE, G, STAT, rand } from './core.js';
import { query } from './world.js';
import { P, hurt, explode, push, punch } from './game.js';
import { part, puff, near, shake, SPARK, SMOKE } from './fx.js';
import { hud } from './hud.js';
import { SFX } from './sfx.js';

const Q = [], R = 15, LIFE = 3.2;
let core = null, ring = null, hole = null;
const big = o => o.kind === 'bld' || o.kind === 'tower';

export const Gear = {
  init(scene) {
    core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x07030f, fog: false })); core.visible = false; scene.add(core);
    ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.14, 5, 20), new THREE.MeshBasicMaterial({ color: 0xb46bff, fog: false })); ring.visible = false; scene.add(ring);
    G.holeAt = (x, z) => {
      if (hole) return explode(x, z, 6, 200);
      hole = { x, z, t: 0, tick: 0 }; core.visible = ring.visible = true; core.position.set(x, 2.2, z); ring.position.set(x, 2.2, z);
      SFX.cannon(near(x, z)); hud.boom(x, 5, z, '블랙홀!', true); punch(0.06, 0.6, 0.6);
    };
  },
  step(dt) {
    const h = hole; if (!h) return;
    h.t += dt; const k = h.t / LIFE, s = 0.6 + k * 1.9 + Math.sin(h.t * 30) * 0.06;
    core.scale.setScalar(s); ring.scale.setScalar(0.8 + k * 1.3); ring.rotation.x = 1.2 + Math.sin(h.t * 3) * 0.3; ring.rotation.z += dt * 7;
    for (let i = 0; i < 3; i++) { const a = rand(6.28), d = rand(5, R), x = h.x + Math.sin(a) * d, z = h.z + Math.cos(a) * d; part(SPARK, x, rand(0.3, 5), z, (h.x - x) * 1.6, rand(-1, 2), (h.z - z) * 1.6, 0.55, 0.5); }
    shake(near(h.x, h.z) * 0.25);
    // 주인공도 살짝 끌려간다
    if (!P.car && !G.inside) { const dx = h.x - P.x, dz = h.z - P.z, d = Math.hypot(dx, dz); if (d < R && d > 1.5) { P.kx += dx / d * 9 * dt; P.kz += dz / d * 9 * dt; } }
    h.tick -= dt;
    if (h.tick <= 0) {
      h.tick = 0.22; query(h.x, h.z, R, Q);
      for (let i = 0; i < Q.length; i++) {
        const o = Q[i]; if (!o.alive || o === P.car) continue;
        let dx = h.x - o.x, dz = h.z - o.z; const d = Math.hypot(dx, dz) || 1; if (d > R + (big(o) ? Math.max(o.hw, o.hd) : 0)) continue; dx /= d; dz /= d;
        const f = (1 - Math.min(1, d / R) * 0.6) * STAT.bombPow;
        if (o.kind === 'car') { o.vx += dx * 9 / Math.sqrt(o.def.mass); o.vz += dz * 9 / Math.sqrt(o.def.mass); o.w = rand(-3, 3); push(o); hurt(o, 26 * f, dx, dz, 2); }
        else hurt(o, (big(o) ? 62 : 48) * f, dx, dz, 2);
      }
    }
    if (h.t >= LIFE) {
      hole = null; core.visible = ring.visible = false;
      puff(SMOKE, h.x, 2, h.z, 10, 3, 4, 3, 1.5); explode(h.x, h.z, 12 * STAT.bombRad, 700 * STAT.bombPow, 2);
    }
  },
};
