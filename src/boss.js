// 나라 보스. 한 나라를 박살내면(게이지 100%) 그 나라를 지키던 놈이 나타난다. 잡아야 다음 나라로 넘어간다.
// 전부 기계다. 터지면 탄 사람은 뛰어내려 도망간다. 몸은 군대 탈것 틀(army.js)을 그대로 쓰고, 여기서는 특수 동작만 얹는다.
import { THREE, G, BUS, rand, clamp, angDiff, shut } from './core.js';
import { districts, districtAt, query, WW, WH, STEP, ROAD } from './world.js';
import { VEH } from './props.js';
import { P, hurt, explode } from './game.js';
import { Army } from './army.js';
import { hud } from './hud.js';
import { SFX } from './sfx.js';
import { forceEvent } from './events.js';
import { puff, shake, near, DUST, SMOKE, SPARK } from './fx.js';

// base 바탕 탈것, k 크기 배수, hp 맷집(나라 순서대로 세진다), pats 특수 동작, shell 포탄 수 / n 총알 수
export const BOSS = {
  kr: { name: '재개발 조합장', sub: '초대형 포크레인', base: 'excavator', k: 1.8, tint: [1.9, 0.6, 0.5], hp: 2900, rad: 3.4, sp: 4.8, shell: 1, pats: ['quake', 'charge'], hint: '뛰어서 충격파를 넘어라' },
  jp: { name: '가챠 대마왕', sub: '걸어 다니는 뽑기 기계', base: 'gacha', k: 1.25, hp: 3800, rad: 3.0, sp: 4.6, shell: 2, pats: ['burst', 'quake'], hint: '캡슐 떨어질 자리를 피해라' },
  cn: { name: '훠궈 전차', sub: '끓는 솥을 실은 전차', base: 'hotpot', k: 1.15, hp: 4900, rad: 3.3, sp: 4.4, shell: 1, pats: ['burst', 'quake', 'burst'], hint: '국물은 뛰어넘어라' },
  us: { name: '도넛 몬스터 트럭', sub: '바퀴가 집채만 하다', base: 'donut', k: 1.2, hp: 5900, rad: 3.4, sp: 6.2, shell: 2, pats: ['charge', 'charge', 'quake'], hint: '돌진은 옆으로 피해라. 건물에 박으면 뻗는다' },
  vn: { name: '오토바이 대장', sub: '세상에서 제일 큰 스쿠터', base: 'scooter', k: 4.2, tint: [2.0, 1.5, 0.4], hp: 6800, rad: 2.6, sp: 7.4, n: 6, dmg: 4, pats: ['charge', 'summon', 'charge'], hint: '빠르다. 건물을 끼고 싸워라' },
  th: { name: '황금 툭툭', sub: '번쩍번쩍 삼륜 전차', base: 'tuktuk', k: 2.9, tint: [2.4, 1.8, 0.5], hp: 7900, rad: 3.0, sp: 6.6, n: 6, dmg: 4, pats: ['burst', 'charge', 'burst'], hint: '총알은 망치로 튕겨 낼 수 있다' },
  uk: { name: '이층버스 요새', sub: '장갑을 두른 빨간 버스', base: 'ukbus', k: 1.7, tint: [0.7, 0.75, 0.85], hp: 9000, rad: 4.0, sp: 4.6, shell: 3, pats: ['summon', 'quake', 'charge'], hint: '부하부터 날려라' },
  fr: { name: '파업 크레인', sub: '오늘도 일을 안 한다', base: 'crane', k: 1.5, tint: [0.7, 0.9, 2.0], hp: 10000, rad: 3.6, sp: 4.4, shell: 3, twice: 1, pats: ['quake', 'burst', 'quake'], hint: '충격파가 두 번 온다' },
  eg: { name: '기갑사단 대장', sub: '세상이 보낸 마지막 카드', base: 'tank', k: 1.5, tint: [2.1, 0.7, 0.55], hp: 11500, rad: 3.6, sp: 4.4, shell: 3, pats: ['charge', 'burst', 'quake', 'summon'], hint: '전부 다 쓴다' },
};
const _s = [0, 0, 0], Q = [];
let cur = null, curD = null, callT = 0, bannerT = 0, lane = null; const rings = [];

const REACH = { charge: [9, 34], quake: [0, 40], burst: [0, 36], summon: [0, 60] };
// 플레이어에게서 min보다는 멀면서 가장 가까운 교차로
function nearRoad(out, min) {
  const d = districtAt(P.x, P.z); let best = 1e9; out[0] = d.ox + ROAD / 2; out[1] = d.oz + ROAD / 2;
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
    if (i === 3 && j === 3) continue;                     // 전통 구역 한가운데는 길이 없다
    const x = d.ox + i * STEP + ROAD / 2, z = d.oz + j * STEP + ROAD / 2, far = Math.hypot(x - P.x, z - P.z);
    if (far >= min && far < best) { best = far; out[0] = x; out[1] = z; }
  }
  out[2] = Math.atan2(P.x - out[0], P.z - out[1]); return out;
}
function startPat(u, dist) {
  const B = u.b, C = u.T.cfg; let m = null;
  for (let k = 0; k < C.pats.length && !m; k++) {           // 거리가 맞는 다음 동작을 고른다
    const c = C.pats[B.i++ % C.pats.length], r = REACH[c]; if (dist < r[0] || dist > r[1]) continue;
    if (c === 'summon') { let n = 0; for (const v of Army.units) if (v.st === 'chase' && !v.T.guard) n++; if (n >= 4) continue; }
    m = c;
  }
  if (!m) { B.cd = 0.6; return; }
  B.mode = m; B.t = 0; B.ph = m === 'quake' && dist > 11 ? -1 : 0;          // 멀면 먼저 달려든다
}
function endPat(u) { const B = u.b; B.mode = null; B.cd = rand(2.0, 3.3) * (B.mad ? 0.62 : 1); if (lane) lane.visible = false; u.o.y = 0; }
function wave(x, z, r0, delay) { const w = rings.find(w => !w.on); if (!w) return; w.on = true; w.x = x; w.z = z; w.r = r0; w.t = -delay; w.hit = false; }

// 특수 동작 한 프레임. 동작 중이면 true를 돌려준다 (그동안 보통 이동과 사격은 쉰다).
function bossStep(u, dt, dist, dx, dz) {
  const B = u.b, o = u.o, T = u.T, W = Army.W; if (!B) return false;
  if (B.reloc > 0) { B.reloc -= dt; if (B.reloc <= 0) { nearRoad(_s, 18); o.x = _s[0]; o.z = _s[1]; u.hd = _s[2]; endPat(u); B.cd = 4; } return true; }
  if (!B.mad && o.hp < o.max * 0.5) { B.mad = 1; hud.toast(T.title + ' 화났다!', '이제부터 더 빨리 덤빈다'); SFX.siren(); puff(SMOKE, o.x, T.rad, o.z, 12, 2, 4, 2, 1); }
  if (G.inside || W.inv > 0) { if (B.mode) endPat(u); return false; }
  // 멀리서 끼어 못 오고 있으면 가까운 길로 뛰어 넘어온다
  B.st += dt; if (B.st > 4.5) { if (!B.mode && dist > 26 && dist > B.sd - 4) { puff(DUST, o.x, 1, o.z, 10, 2, 4, 2, 0.8); B.reloc = 0.01; hud.toast(T.title + ' 뛰어온다!', '멀어지면 길을 건너뛰어 쫓아온다'); } B.st = 0; B.sd = dist; }
  if (!B.mode) { B.cd -= dt; if (B.cd <= 0) startPat(u, dist); if (!B.mode) return false; }
  B.t += dt; const k = B.mad ? 0.72 : 1;
  if (B.mode === 'charge') {
    if (B.ph === 0) {                                     // 겨눈다: 바닥에 빨간 길이 깔린다
      u.hd += angDiff(u.hd, Math.atan2(dx, dz)) * Math.min(1, 5 * dt); o.rz = Math.sin(B.t * 40) * 0.03;
      lane.visible = true; lane.position.set(o.x + Math.sin(u.hd) * 15, 0.14, o.z + Math.cos(u.hd) * 15); lane.rotation.y = u.hd; lane.scale.set(T.rad * 1.7, 1, 30); lane.material.opacity = 0.2 + 0.3 * Math.min(1, B.t / (0.9 * k));
      if (B.t > 0.9 * k) { B.ph = 1; B.t = 0; B.hit = false; lane.visible = false; o.rz = 0; SFX.whoosh(near(o.x, o.z)); }
    } else if (B.ph === 1) {                              // 달린다. 건물에 박으면 건물도 부서지고 자기도 뻗는다
      const fx = Math.sin(u.hd), fz = Math.cos(u.hd), v = 27 * dt, nx = o.x + fx * v, nz = o.z + fz * v; let crash = false;
      if (nx < 6 || nz < 6 || nx > WW - 6 || nz > WH - 6 || shut(districtAt(nx, nz).i)) crash = true;
      else {
        query(nx + fx * T.rad, nz + fz * T.rad, T.rad + 1, Q); G.ff = true;
        for (let i = 0; i < Q.length; i++) {
          const q = Q[i]; if (!q.alive || q === o || q.army || q.fly) continue;
          if (q.kind === 'bld' || q.kind === 'tower') { if (q.solid && Math.abs(nx + fx * T.rad - q.x) < q.hw + 0.6 && Math.abs(nz + fz * T.rad - q.z) < q.hd + 0.6) { crash = true; hurt(q, 900, fx, fz, 2); } }
          else if (q !== P.car && Math.hypot(q.x - nx, q.z - nz) < T.rad + 1) hurt(q, 1e5, fx, fz, 2);
        }
        G.ff = false;
      }
      // 박으면 자기도 다친다
      if (crash) { B.ph = 2; B.t = 0; B.stun = 1.7; o.hp = Math.max(1, o.hp - o.max * 0.07); puff(SPARK, o.x, T.rad, o.z, 10, T.rad, 6, 0.5, 0.5); shake(near(o.x, o.z) * 1.2); SFX.crash(near(o.x, o.z)); hud.boom(o.x, 4, o.z, '쾅!', true); puff(DUST, o.x + fx * T.rad, 1.5, o.z + fz * T.rad, 14, 2, 5, 2, 1); }
      else { o.x = nx; o.z = nz; if (Math.random() < 0.5) puff(DUST, o.x - fx * T.rad, 0.4, o.z - fz * T.rad, 2, 1, 2, 1.6, 0.6); }
      if (!B.hit && !G.inside && Math.hypot(P.x - o.x, P.z - o.z) < T.rad + 1.1 && P.y < 2.4) { B.hit = true; Army.damage(34, fx, fz); if (!P.car) { P.kx += fx * 15; P.kz += fz * 15; P.vy = Math.max(P.vy, 9); hud.boom(P.x, 2.6, P.z, '퍽!', true); } }
      if (B.t > 1.15) { B.ph = 2; B.t = 0; B.stun = 0.5; }
    } else { o.rz = B.stun > 1 ? Math.sin(B.t * 9) * 0.05 : 0; if (B.t > B.stun) { o.rz = 0; endPat(u); } }
    return true;
  }
  if (B.mode === 'quake') {
    if (B.ph === -1) {                                    // 달려든다
      u.hd += angDiff(u.hd, Math.atan2(dx, dz)) * Math.min(1, 6 * dt);
      const v = 15 * dt, nx = o.x + Math.sin(u.hd) * v, nz = o.z + Math.cos(u.hd) * v, stop = dist < 9 || B.t > 1.7 || shut(districtAt(nx, nz).i) || Army.blocked(nx, nz, T.rad * 0.55, u);
      if (stop && dist > 21) { endPat(u); B.cd = 0.8; return true; }          // 건물에 막혀 못 다가갔으면 그만둔다
      if (stop) { B.ph = 0; B.t = 0; } else { o.x = nx; o.z = nz; if (Math.random() < 0.4) puff(DUST, o.x, 0.4, o.z, 2, 1, 2, 1.4, 0.5); }
    } else if (B.ph === 0) {                                     // 몸을 들었다가
      o.y = Math.min(2.6, B.t / (0.8 * k) * 2.6); u.hd += angDiff(u.hd, Math.atan2(dx, dz)) * Math.min(1, 2 * dt);
      if (B.t > 0.8 * k) { B.ph = 1; B.t = 0; }
    } else if (B.ph === 1) {                              // 내려찍는다: 바닥을 따라 충격파가 퍼진다. 뛰면 넘는다.
      o.y = Math.max(0, 2.6 - B.t * 22);
      if (o.y <= 0) {
        B.ph = 2; B.t = 0; const v = near(o.x, o.z); shake(v * 1.6); SFX.slam(v); SFX.boom(v, true); puff(DUST, o.x, 0.5, o.z, 18, T.rad, 5, 2.4, 1);
        G.ff = true; explode(o.x, o.z, T.rad + 2.5, 160); G.ff = false; wave(o.x, o.z, T.rad, 0); if (B.mad || T.cfg.twice) wave(o.x, o.z, T.rad, 0.55);
      }
    } else if (B.t > 0.9) endPat(u);
    return true;
  }
  if (B.mode === 'burst') {                               // 사방으로 쏜다. 뛰어넘거나 망치로 튕긴다.
    u.hd += dt * 5; const n = B.mad ? 18 : 13, vol = B.mad ? 3 : 2;
    if (B.ph < vol && B.t > 0.55 * k + B.ph * 0.5) {
      const off = B.ph * Math.PI / n + rand(0.2); for (let i = 0; i < n; i++) { const a = off + i / n * Math.PI * 2; Army.fire(o.x + Math.sin(a) * T.rad, 1.15, o.z + Math.cos(a) * T.rad, a, 10); }
      B.ph++; SFX.shot(near(o.x, o.z)); puff(SPARK, o.x, 2, o.z, 8, T.rad, 5, 0.4, 0.4);
    }
    if (B.t > 0.55 * k + vol * 0.5 + 0.4) endPat(u);
    return true;
  }
  if (B.mode === 'summon') {                              // 부하를 부른다
    if (B.ph === 0 && B.t > 0.5) {
      B.ph = 1; const type = T.cfg.hp > 8500 ? 'cmd' : 'man'; hud.boom(o.x, 5, o.z, '부하 호출!', true); SFX.horn();
      for (let i = 0; i < 3; i++) { const a = u.hd + 1.2 + i * 1.9, x = clamp(o.x + Math.sin(a) * (T.rad + 2.5), 4, WW - 4), z = clamp(o.z + Math.cos(a) * (T.rad + 2.5), 4, WH - 4); if (!Army.blocked(x, z, 0.6, u)) { Army.add(type, x, z, a); puff(DUST, x, 0.5, z, 4, 0.5, 2, 1.2, 0.6); } }
    }
    if (B.t > 1.1) endPat(u);
    return true;
  }
  endPat(u); return false;
}

function stepWaves(dt) {
  for (const w of rings) {
    if (!w.on) continue; w.t += dt; if (w.t < 0) { w.mesh.visible = false; continue; }
    w.r += 17 * dt; const m = w.mesh; m.visible = true; m.position.set(w.x, 0.16, w.z); m.scale.set(w.r, 1, w.r); m.material.opacity = 0.75 * (1 - w.r / 30);
    if (!w.hit && !G.inside && Math.abs(Math.hypot(P.x - w.x, P.z - w.z) - w.r) < 1.3 && (P.car || P.y < 0.5)) { w.hit = true; Army.damage(26, P.x - w.x, P.z - w.z); if (!P.car) { P.vy = Math.max(P.vy, 7); hud.boom(P.x, 2.4, P.z, '으악!'); } }
    if (w.r > 30) { w.on = false; m.visible = false; }
  }
}

function spawn(d) {
  // 맷집은 재개발 차수와 주인공 레벨을 따라 같이 오른다
  const C = BOSS[d.c.id]; if (!C) { d.bossDone = true; return; }
  forceEvent(null); Army.standDown(true); nearRoad(_s, 28);          // 돌발 이벤트는 접는다
  const u = Army.add('b_' + d.c.id, _s[0], _s[1], _s[2]); u.o.hp = u.o.max = C.hp * (1 + 0.3 * d.gen) * Army.lvK(); u.b = { i: 0, cd: 3.5, mode: null, t: 0, ph: 0, mad: 0, reloc: 0, stun: 0, st: 0, sd: 1e9 };
  cur = u; curD = d; bannerT = 2.6; hud.stage('보스 등장!', C.name, 'boss'); SFX.siren(); G.saveNow = true;
}

export const Boss = {
  get on() { return !!cur; },
  get unit() { return cur; },
  // 지금 선 나라의 보스 이름 (스토리 임무 표시)
  nameOf(d) { const C = BOSS[d.c.id]; return C ? C.name : '보스'; },
  init(scene) {
    for (const id of Object.keys(BOSS)) {
      const C = BOSS[id], v = VEH[C.base], name = 'b_' + id;
      VEH[name] = { ...v, name, s: v.s * C.k, len: v.len * C.k, wid: v.wid * C.k, h: v.h * C.k, hp: C.hp, mass: 40, max: 10, tool: null, val: 5e8 * (1 + Object.keys(BOSS).indexOf(id)) };
      if (C.tint) { VEH[name].tint = 1; VEH[name].tintC = new THREE.Color(C.tint[0], C.tint[1], C.tint[2]); }
      Army.TYPE[name] = { veh: name, boss: 1, guard: 1, title: C.name, cfg: C, sp: C.sp, rad: C.rad, keep: [13, 19], range: 52, cd: [3.4, 4.4], shell: C.shell || 0, n: C.n || 0, dmg: C.dmg || 0, xp: 800 + C.hp * 0.5, turn: 1.1, crush: 1, gunY: C.rad * 0.7 };
    }
    Army.bossStep = bossStep;
    const mk = (g, c) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; m.frustumCulled = false; scene.add(m); return m; };
    lane = mk(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 0xff3b2e);
    for (let i = 0; i < 3; i++) rings.push({ on: false, mesh: mk(new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), 0xff8a3e) });
    BUS.on('ko', type => {
      if (!cur || type !== cur.type) return; const d = curD, C = cur.T.cfg, bonus = cur.o.val * 2;
      cur = null; curD = null; G.boss = null; hud.boss(null); if (lane) lane.visible = false;
      if (d) d.bossDone = true; G.money += bonus; G.dirty = true; hud.toast(C.name + ' 격파!', '보상 ₩' + new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 }).format(bonus)); SFX.fanfare();
      Army.standDown(true); BUS.emit('boss', d ? d.c.id : '', d);
    });
    BUS.on('down', () => { if (cur && cur.b) cur.b.reloc = 0.4; });          // 기절해도 보스는 기다린다. 멀리서 다시 온다.
  },
  step(dt) {
    stepWaves(dt);
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) { hud.stage(null); if (cur) hud.toast(cur.T.title, cur.T.cfg.sub + ' · ' + cur.T.cfg.hint); } }
    if (cur && !(cur.o.alive && cur.st === 'chase' && Army.units.includes(cur))) { cur = null; curD = null; G.boss = null; hud.boss(null); if (lane) lane.visible = false; }       // 저장을 다시 불렀을 때처럼 밖에서 치워진 경우
    if (cur) { Army.W.cool = Math.max(Army.W.cool, 1.5); G.boss = cur; hud.boss(cur.T.title, cur.o.hp / cur.o.max, cur.b.mad); return; }
    if (G.ta || G.hold || G.inside || G.paused) { callT = 0; return; }
    const d = districtAt(P.x, P.z);
    if ((d.razed || G.bossDue === d.i) && !d.bossDone) { callT += dt; if (callT > 2.4) { callT = 0; spawn(d); } } else callT = 0;
  },
  // 점검용: 지금 선 나라의 보스를 바로 부른다
  call() { const d = districtAt(P.x, P.z); if (!cur) spawn(d); return cur; },
};
