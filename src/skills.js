// 레벨 스킬. 다섯 레벨마다 하나씩 열린다.
// 돌진 박치기(5), 착지 충격파(10), 총알 튕겨내기(15), 분노(20), 연속 돌진(25), 끝없는 분노(30)
import { G, BUS, STAT, rand } from './core.js';
import { query } from './world.js';
import { P, hurt, punch } from './game.js';
import { input } from './input.js';
import { puff, flash, near, DUST, SPARK } from './fx.js';
import { hud } from './hud.js';
import { SFX } from './sfx.js';
import { Army } from './army.js';

export const SKILLS = [
  { lv: 5, id: 'dash', name: '돌진 박치기', desc: 'Shift(돌진 버튼): 앞으로 튀어 나가며 길에 있는 걸 전부 들이받는다' },
  { lv: 10, id: 'quake', name: '착지 충격파', desc: '높이 뛰었다 떨어지면 둘레가 같이 무너진다 (이단 점프, 공중 내려찍기, 제트팩)' },
  { lv: 15, id: 'parry', name: '총알 튕겨내기', desc: '망치를 휘두르는 동안 총알이 쏜 쪽으로 되돌아간다. 가만있어도 셋 중 하나는 튕긴다' },
  { lv: 20, id: 'rage', name: '분노', desc: '맞을수록 게이지가 찬다. 가득 차면 G(분노 버튼): 8초 동안 안 아프고 망치가 거인이 된다' },
  { lv: 25, id: 'dash2', name: '연속 돌진', desc: '돌진 대기 시간이 절반' },
  { lv: 30, id: 'rage2', name: '끝없는 분노', desc: '분노 14초. 뭘 부숴도 게이지가 찬다' },
];
const LV = {}; for (const s of SKILLS) LV[s.id] = s.lv;
const has = id => (G.lv || 1) >= LV[id];
const Q = [];
const big = o => o.kind === 'bld' || o.kind === 'tower';
const gap = (o, x, z) => big(o) ? Math.hypot(Math.max(0, Math.abs(x - o.x) - o.hw), Math.max(0, Math.abs(z - o.z) - o.hd)) : Math.max(0, Math.hypot(x - o.x, z - o.z) - (o.kind === 'car' ? o.def.wid * 0.6 : o.ex));

let dashT = 0, dashCd = 0, dashN = 0, dfx = 0, dfz = 0, rage = 0, scale = 1, uiKey = '';

function dash() {
  dashCd = has('dash2') ? 2 : 4; dashT = 0.3; dashN++; dfx = Math.sin(P.h); dfz = Math.cos(P.h);
  P.kx += dfx * 30; P.kz += dfz * 30; Army.W.inv = Math.max(Army.W.inv, 0.45);
  SFX.whoosh(1); puff(DUST, P.x, 0.3, P.z, 6, 0.5, 2, 1.2, 0.5); hud.boom(P.x, P.y + 2.6, P.z, '박치기!');
}
function stepDash(dt) {
  dashT -= dt; const x = P.x + dfx * 1.3, z = P.z + dfz * 1.3; let n = 0; query(x, z, 3, Q);
  for (let i = 0; i < Q.length; i++) {
    const o = Q[i]; if (!o.alive || o.fly || o === P.car || o.dsh === dashN || gap(o, x, z) > 1.7) continue;
    o.dsh = dashN; n++; hurt(o, (big(o) ? 190 : 260) * STAT.hamDmg, dfx, dfz, 2);
  }
  if (n) { flash(x, 1, z, 2.4, true); puff(SPARK, x, 1, z, 6, 0.4, 6, 0.35, 0.4); SFX.slam(0.8); punch(0.05, 0.5, 0.5); }
  if (Math.random() < 0.7) puff(DUST, P.x, 0.2, P.z, 1, 0.4, 1, 1, 0.4);
}
// 높은 데서 떨어진 자리 둘레를 흔든다. 주인공은 안 밀린다.
function quake(v) {
  const k = Math.min(1.6, -v / 12), r = 5.2 * k, x = P.x, z = P.z; query(x, z, r, Q);
  for (let i = 0; i < Q.length; i++) {
    const o = Q[i]; if (!o.alive || o.fly) continue; const d = gap(o, x, z); if (d > r) continue;
    let dx = o.x - x, dz = o.z - z; const l = Math.hypot(dx, dz) || 1; hurt(o, 170 * STAT.hamDmg * k * (1 - d / r * 0.6), dx / l, dz / l, 2);
  }
  flash(x, 0.4, z, r * 0.8, true); puff(DUST, x, 0.3, z, 14, r * 0.5, r, 1.8, 0.8); SFX.slam(1); SFX.rubble(near(x, z) * 0.6); punch(0.06, 0.8, 0.7); hud.boom(x, 2.4, z, '쿠궁!', true); BUS.emit('boom', x, z, r + 8);
}

export const Skills = {
  has,
  get rage() { return rage; },
  init() {
    G.rage = 0;
    G.onLand = v => { if (has('quake') && v < -11) quake(v); };
    G.parry = () => has('parry') && !P.car && (G.time - P.lastSwing < 0.45 || Math.random() < 0.34);
    G.onHurt = n => { if (has('rage') && !(G.rage > 0)) rage = Math.min(1, rage + n / 55); };
    BUS.on('ko', () => { if (has('rage') && !(G.rage > 0)) rage = Math.min(1, rage + 0.04); });
    BUS.on('earn', () => { if (has('rage2') && !(G.rage > 0)) rage = Math.min(1, rage + 0.004); });
    BUS.on('level', lv => { const s = SKILLS.find(s => s.lv === lv); if (s) setTimeout(() => hud.toast('새 스킬: ' + s.name, s.desc), 2600); });
    BUS.on('down', () => { G.rage = 0; });
  },
  // 저장을 다시 불러왔을 때
  reset() { rage = 0; G.rage = 0; dashCd = 0; dashT = 0; uiKey = ''; },
  step(dt) {
    if (dashCd > 0) dashCd -= dt;
    if (input.dash) { input.dash = false; if (has('dash') && dashCd <= 0 && !P.car) dash(); }
    if (dashT > 0) stepDash(dt);
    if (input.rage) {
      input.rage = false;
      if (has('rage') && rage >= 1 && !P.car) { rage = 0; G.rage = has('rage2') ? 14 : 8; SFX.fanfare(); punch(0.1, 0.9, 0.9); flash(P.x, 1.5, P.z, 5, true); hud.toast('분노 폭발!', Math.round(G.rage) + '초 동안 안 아프다 · 망치 피해 3배'); }
      else if (has('rage') && !(G.rage > 0)) SFX.tick();
    }
    if (G.rage > 0) { G.rage -= dt; if (Math.random() < 0.5) puff(SPARK, P.x + rand(-0.6, 0.6), P.y + rand(0.5, 3), P.z + rand(-0.6, 0.6), 1, 0.2, 2, 0.3, 0.4); }
    const want = G.rage > 0 ? 1.55 : 1; if (Math.abs(scale - want) > 0.002) { scale += (want - scale) * Math.min(1, 8 * dt); P.root.scale.setScalar(2.5 * scale); }
    const key = (has('dash') ? 1 : 0) + '' + (has('rage') ? 1 : 0) + (dashCd <= 0 ? 1 : 0) + (rage >= 1 ? 1 : 0) + (G.rage > 0 ? 1 : 0);
    hud.skills(has('dash'), dashCd <= 0 ? 0 : dashCd / (has('dash2') ? 2 : 4), has('rage'), G.rage > 0 ? G.rage / (has('rage2') ? 14 : 8) : rage, G.rage > 0, key !== uiKey); uiKey = key;
  },
};
