// 경험치와 레벨. 뭐든 부수면 조금씩 오르고, 군대를 상대하면 크게 오른다.
// 레벨마다 체력 +8, 망치·폭탄 피해 +2%. 경험치 총량은 저장 묶음(Save.S.xp)에 담는다.
import { G, BUS } from './core.js';
import { Save } from './save.js';
import { applyUpgrades } from './shop.js';
import { hud } from './hud.js';
import { SFX } from './sfx.js';
import { P } from './game.js';

export const MAX_LV = 60;
const need = lv => Math.round(60 * Math.pow(lv, 1.6));          // lv → lv+1에 드는 경험치
const GAIN = { prop: 1, car: 3, bld: 8 };
let xp = 0, base = 0, acc = 0, accT = 0;

function calc() { let lv = 1, left = xp; while (lv < MAX_LV && left >= need(lv)) { left -= need(lv); lv++; } base = left; return lv; }

export const Level = {
  get xp() { return xp; },
  get lv() { return G.lv; },
  hpMax() { return 100 + (G.lv - 1) * 8; },
  // 저장 묶음에서 읽는다
  load() { xp = Math.max(0, Save.S.xp || 0); G.lv = calc(); applyUpgrades(); this.show(); },
  show() { hud.level(G.lv, G.lv >= MAX_LV ? 1 : base / need(G.lv)); },
  // 경험치를 준다. x, z를 주면 그 자리에 숫자를 띄운다.
  add(n, x, z) {
    n = Math.round(n); if (n <= 0 || G.ta) return;          // 타임어택은 정해진 레벨로 한다
    xp += n; Save.S.xp = xp; G.dirty = true;
    if (x !== undefined) hud._pop(x, 3.2, z, '+' + n + ' EXP', n >= 100); else acc += n;
    const lv = calc();
    if (lv > G.lv) { G.lv = lv; applyUpgrades(); G.saveNow = true; SFX.fanfare(); hud.toast('레벨 ' + lv + '!', '체력 ' + this.hpMax() + ' · 망치·폭탄 피해 +' + (lv - 1) * 2 + '%'); BUS.emit('level', lv); }
    this.show();
  },
  init() {
    BUS.on('earn', o => { if (!o.army) this.add(GAIN[o.kind] || 1); });
    BUS.on('floor', () => this.add(5));
    BUS.on('tower', () => this.add(40));
    BUS.on('cave', () => this.add(20));
    BUS.on('mission', ch => this.add(120 + ch * 40, P.x, P.z));
  },
  // 자잘하게 번 경험치는 모아서 한 번에 띄운다
  step(dt) { accT += dt; if (accT > 1.2 && acc > 0) { if (acc >= 5) hud._pop(P.x, 3.4, P.z, '+' + acc + ' EXP', false); acc = 0; accT = 0; } },
};
