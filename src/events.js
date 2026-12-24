// 돌발 이벤트. 일정 간격으로 하나씩 터져서 판을 흔든다. 사람은 안 다친다. 건물과 물건만.
import { THREE, G, BUFF, MAT, rand, pick, clamp } from './core.js';
import { GB } from './geo.js';
import { P, hurt, throwBomb, carHurt, push, markGold } from './game.js';
import { query, D, ROAD, STEP, NB, HZ, WW, WH } from './world.js';
import { part, puff, chunk, shake, near, DUST, SMOKE } from './fx.js';
import { SFX } from './sfx.js';
import { hud } from './hud.js';

const Q = [], beacons = [], DEBRIS = [0x8a8d96, 0x6b4a34, 0xd9d4c8, 0x3b3d45].map(h => new THREE.Color(h));
let cur = null, wait = 32, last = '', twister = null, crate = null, chute = null, buffMax = 1, buffName = '', buffDesc = '';

function beacon(color) {
  let b = beacons.find(m => !m.visible);
  if (!b) { b = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 80, 8, 1, true).translate(0, 40, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, fog: false })); b.frustumCulled = false; G.scene.add(b); beacons.push(b); }
  b.material.color.set(color); b.visible = true; return b;
}
function ahead(dist, spread) { return [clamp(P.x + Math.sin(P.h) * dist + rand(-spread, spread), 6, WW - 6), clamp(P.z + Math.cos(P.h) * dist + rand(-spread, spread), 6, WH - 6)]; }
// 가장 가까운 세로 도로 한가운데로 옮긴다. 건물 속에 떨어지지 않게.
function toRoad(x) { const ox = Math.floor(x / D) * D, lx = x - ox; let best = ROAD / 2; for (let r = 0; r <= NB; r++) { if (r > HZ && r < NB) continue;      // 전통 구역 안에서 없앤 길
    const c = r * STEP + ROAD / 2; if (Math.abs(c - lx) < Math.abs(best - lx)) best = c; } return clamp(ox + best, 4, WW - 4); }

const EV = {
  meteor: {
    name: '운석우', desc: '하늘에서 떨어진다. 수익은 내 것', dur: 14,
    start() { this.k = 0.3; SFX.siren(); },
    step(dt) {
      this.k -= dt; if (this.k > 0) return; this.k = 0.5;
      const a = rand(6.283), r = rand(10, 38), x = clamp(P.x + Math.sin(P.h) * 8 + Math.cos(a) * r, 4, WW - 4), z = clamp(P.z + Math.cos(P.h) * 8 + Math.sin(a) * r, 4, WH - 4);
      throwBomb(x - 14, 62, z - 9, 14 / 1.1, -62 / 1.1, 9 / 1.1, 7.5, 340, { g: 0, trail: 1, hot: 1, s: 2.4, life: 3 });
    },
  },
  fever: {
    name: '피버 타임', desc: '모든 철거 수익 2배', dur: 20,
    start() { G.fever = 2; document.body.classList.add('fever'); SFX.fanfare(); },
    end() { G.fever = 1; document.body.classList.remove('fever'); },
  },
  gold: {
    name: '황금 타깃', desc: '금빛 기둥이 선 것을 부수면 10배', dur: 35,
    start() {
      query(P.x, P.z, 75, Q); const c = [];
      for (const o of Q) { if (!o.alive || o.gold || o.lob || o === P.car) continue; const d = Math.hypot(o.x - P.x, o.z - P.z); if (d < 12 || d > 75) continue; if (o.kind === 'bld' || o.kind === 'car' || (o.kind === 'prop' && o.solid && o.val >= 1e6)) c.push(o); }
      // 바라보는 쪽, 가까운 것부터 고른다. 등 뒤 건물 너머에만 생기면 찾을 수가 없다.
      const fx = Math.sin(P.h), fz = Math.cos(P.h), score = o => { const dx = o.x - P.x, dz = o.z - P.z, d = Math.hypot(dx, dz); return (dx * fx + dz * fz) / d * 40 - d * 0.5 + Math.random() * 25; };
      c.sort((a, b) => score(b) - score(a));
      this.tg = []; for (let n = 0; n < 4 && c.length; n++) { const o = c.shift(); markGold(o, 1); const b = beacon(0xffd23f); b.position.set(o.x, 0, o.z); this.tg.push({ o, b }); }
      if (!this.tg.length) return false; SFX.fanfare();
    },
    step() {
      G.marks.length = 0; let left = 0;
      const pulse = 0.4 + Math.sin(this.t * 7) * 0.15;
      for (const t of this.tg) { if (t.o.alive && t.o.gold) { left++; t.b.position.set(t.o.x, 0, t.o.z); t.b.material.opacity = pulse; G.marks.push(t.o.x, t.o.z, '#ffd23f'); } else t.b.visible = false; }
      if (!left) { hud.toast('황금 타깃 싹쓸이!', '손맛 좋았다'); return false; }
    },
    end() { for (const t of this.tg) { t.b.visible = false; if (t.o.gold) markGold(t.o, 0); } },
  },
  tornado: {
    name: '돌개바람', desc: '지나가는 길에 있는 건 다 뜯긴다', dur: 18,
    start() {
      if (!twister) {                       // 깔때기: 위로 갈수록 넓어지는 고리를 쌓고, 고리마다 따로 흔든다
        twister = new THREE.Group(); const mat = new THREE.MeshBasicMaterial({ color: 0x5f5d66, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
        for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.6 + i * 1.05, 0.7 + i * 1.05, 5.2, 9, 1, true).translate(0, 2.6 + i * 5, 0), mat); m.frustumCulled = false; twister.add(m); }
        G.scene.add(twister);
      }
      [this.x, this.z] = ahead(28, 6); this.k = 0; this.s = 0; twister.visible = true;
    },
    step(dt) {
      const gx = P.x + Math.cos(this.t * 0.5) * 15, gz = P.z + Math.sin(this.t * 0.37) * 15, dx = gx - this.x, dz = gz - this.z, l = Math.hypot(dx, dz) || 1, sp = Math.min(7.5, l * 2);
      this.x = clamp(this.x + dx / l * sp * dt, 4, WW - 4); this.z = clamp(this.z + dz / l * sp * dt, 4, WH - 4);
      const x = this.x, z = this.z; twister.position.set(x, 0, z); twister.children.forEach((m, i) => { m.position.x = Math.sin(this.t * 3.2 + i * 0.9) * i * 0.32; m.position.z = Math.cos(this.t * 2.7 + i * 0.9) * i * 0.32; m.rotation.y += dt * (9 - i); });
      if (Math.random() < 0.5 * G.quality) { const a = rand(6.283), r = rand(2, 6); chunk(x + Math.cos(a) * r, rand(1, 14), z + Math.sin(a) * r, -Math.sin(a) * 15, rand(3, 9), Math.cos(a) * 15, rand(0.3, 0.7), pick(DEBRIS)); }
      G.marks.length = 0; G.marks.push(x, z, '#cfd3dc');
      for (let k = 0; k < 3; k++) { const a = rand(6.283), r = rand(1, 6.5); part(k ? DUST : SMOKE, x + Math.cos(a) * r, rand(0.3, 18), z + Math.sin(a) * r, -Math.sin(a) * 14, rand(2, 7), Math.cos(a) * 14, 0.6, 2.6); }
      this.s -= dt; if (this.s <= 0) { this.s = 0.45; SFX.whoosh(near(x, z)); shake(near(x, z) * 0.25); }
      this.k -= dt; if (this.k > 0) return; this.k = 0.14;
      query(x, z, 7.5, Q);
      for (const o of Q) {
        if (!o.alive) continue; const ox = o.x - x, oz = o.z - z, d = Math.hypot(ox, oz) || 1, tx = -oz / d, tz = ox / d;
        if (o.kind === 'car') { if (o === P.car) continue; o.vx += tx * 5 - ox / d * 2; o.vz += tz * 5 - oz / d * 2; o.w = 4; push(o); carHurt(o, 9); }
        else hurt(o, o.kind === 'prop' ? 45 : 28, tx, tz, 2);
      }
      if (!P.car) { const ox = P.x - x, oz = P.z - z, d = Math.hypot(ox, oz) || 1; if (d < 5.5) { P.vy = Math.max(P.vy, 10); P.kx = -oz / d * 8; P.kz = ox / d * 8; } }      // 휘말리면 붕 뜬다
    },
    end() { twister.visible = false; },
  },
  quake: {
    name: '지진', desc: '동네가 통째로 흔들린다', dur: 9,
    start() { this.k = 0; SFX.rubble(0.8); },
    step(dt) {
      shake(0.5); this.k -= dt; if (this.k > 0) return; this.k = 0.22;
      for (let n = 0; n < 3; n++) {
        const a = rand(6.283), r = rand(4, 46), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r; query(x, z, 7, Q);
        for (const o of Q) if (o.alive && o !== P.car) hurt(o, o.kind === 'tower' ? 40 : rand(25, 60), Math.cos(a), Math.sin(a), 1);
        puff(DUST, x, 0.3, z, 3, 2, 2, 2, 1);
      }
      SFX.rubble(0.3);
    },
  },
  supply: {
    name: '보급 상자', desc: '초록 기둥 아래로 가서 줍는다', dur: 45,
    start() {
      if (!crate) {
        const g = new GB().box(0, 0, 0, 1.5, 1.4, 1.5, 0x8a5a3c).box(0, 0.5, 0, 1.56, 0.2, 1.56, 0x3f8f4a).box(0, 0, 0, 0.3, 1.42, 1.56, 0x3f8f4a).box(0, 1.4, 0, 0.5, 0.06, 0.5, 0xf2c230);
        crate = new THREE.Mesh(g.build(), MAT); crate.castShadow = true; crate.frustumCulled = false; G.scene.add(crate);
        const c = new GB().cyl(0, 3.6, 0, 2.3, 1.3, 0xd8352a, 8, 0.4); for (const s of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) c.beam(s[0] * 0.7, 1.4, s[1] * 0.7, s[0] * 1.6, 3.6, s[1] * 1.6, 0.05, 0xf2f0ea);
        chute = new THREE.Mesh(c.build(), MAT); chute.frustumCulled = false; crate.add(chute);
      }
      const [x, z] = ahead(22, 8); this.x = toRoad(x); this.z = z; this.y = 46; this.b = beacon(0x4de38a); this.b.position.set(this.x, 0, this.z);
      crate.visible = chute.visible = true; crate.position.set(this.x, this.y, this.z);
    },
    step(dt) {
      G.marks.length = 0; G.marks.push(this.x, this.z, '#4de38a');
      if (this.y > 0) { this.y = Math.max(0, this.y - 8 * dt); crate.position.y = this.y; crate.rotation.y += dt * 0.6; if (this.y === 0) { chute.visible = false; puff(DUST, this.x, 0.3, this.z, 6, 1, 2, 1.6, 0.8); SFX.thud(near(this.x, this.z)); } }
      if (this.y < 2.5 && Math.hypot(P.x - this.x, P.z - this.z) < 3) { grant(); return false; }
    },
    end() { crate.visible = false; this.b.visible = false; },
  },
};

// 보급 상자 내용물
function grant() {
  const k = pick(['giant', 'rapid', 'air', 'cash']); SFX.fanfare(); puff(DUST, P.x, 1, P.z, 8, 1, 3, 1.4, 0.7);
  if (k === 'giant') { BUFF.giant = buffMax = 25; buffName = '거인의 망치'; buffDesc = '망치 피해 3배 · 범위 1.6배'; hud.toast('거인의 망치!', '25초 동안 망치가 세 배'); }
  else if (k === 'rapid') { BUFF.rapid = buffMax = 20; buffName = '폭탄 난사'; buffDesc = '폭탄과 로켓을 쉬지 않고'; hud.toast('폭탄 난사!', '20초 동안 연사'); }
  else if (k === 'air') { BUFF.air = 2; hud.toast('공습 쿠폰 2장!', '대기 시간 없이 바로 부른다'); }
  else { const amt = clamp(Math.round(G.total * 0.03), 5e8, 5e10); G.money += amt; G.total += amt; G.dirty = true; hud.toast('현금 다발!', '지갑에 ₩' + new Intl.NumberFormat('ko-KR', { notation: 'compact' }).format(amt)); }
}

function begin(id) {
  const e = EV[id]; if (!e) return false; e.t = 0;
  if (e.start && e.start() === false) return false;
  cur = e; last = id; hud.toast('돌발! ' + e.name, e.desc); return true;
}
function finish() { if (!cur) return; if (cur.end) cur.end(); cur = null; G.marks.length = 0; wait = rand(40, 65); hud.event(null); }

export function stepEvents(dt) {
  if (cur) {
    cur.t += dt; const more = cur.step ? cur.step(dt) : undefined;
    if (more === false || cur.t >= cur.dur) finish(); else hud.event(cur.name, cur.desc, 1 - cur.t / cur.dur);
    return;
  }
  const b = Math.max(BUFF.giant, BUFF.rapid);
  if (b > 0) hud.event(buffName, buffDesc, b / buffMax); else if (BUFF.air > 0) hud.event('공습 쿠폰 ' + BUFF.air + '장', 'R을 누르면 대기 없이 바로', 1); else hud.event(null);
  wait -= dt;
  if (wait <= 0) { const ids = Object.keys(EV).filter(k => k !== last); if (!begin(pick(ids))) wait = 5; }
}
// 점검용: 이벤트를 바로 일으키거나 끝낸다.
export function forceEvent(id) { finish(); return id ? begin(id) : true; }
