// 상점. 철거로 번 돈(지갑)으로 장비를 강화한다. 실제 결제는 없다.
import { G, STAT } from './core.js';
import { Save } from './save.js';
import { SFX } from './sfx.js';

const EOK = 1e8, $ = id => document.getElementById(id);
const won = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 });
const pct = (l, k) => '+' + Math.round(l * k) + '%';

// cost는 억 단위. eff(l)은 l단계일 때의 효과 설명.
// 값은 한 나라(기본 값 220억~600억)를 박살내도 기본 장비 두세 단계쯤 오르게 잡았다. 재개발 프리미엄을 빼고 다 올리면 약 1조 8천억
export const ITEMS = [
  { id: 'hammer', icon: '🔨', name: '티타늄 해머', cost: [15, 45, 130, 350, 900], eff: l => `망치 피해 ${pct(l, 35)} · 범위 ${pct(l, 6)}` },
  { id: 'bomb', icon: '💣', name: '고성능 폭탄', cost: [25, 70, 200, 520, 1300], eff: l => `폭발 위력 ${pct(l, 25)} · 반경 ${pct(l, 8)} (공습, 로켓 포함)` },
  { id: 'multi', icon: '🧨', name: '다연발 투척', cost: [600, 2400], eff: l => `폭탄을 한 번에 ${l + 1}개` },
  { id: 'flame', icon: '🔥', name: '장거리 화염방사기', cost: [30, 120, 400], eff: l => `화염 사거리 ${pct(l, 18)}` },
  { id: 'air', icon: '✈️', name: '공습 계약 확대', cost: [50, 150, 450, 1200], eff: l => `대기 ${16 - l * 2}초 · 폭탄 ${8 + l * 2}발` },
  { id: 'boots', icon: '👟', name: '철거반 운동화', cost: [12, 40, 120, 320], eff: l => `이동 속도 ${pct(l, 8)} · 점프 높이 ${pct(l, 12)}` },
  { id: 'djump', icon: '🦘', name: '이단 점프', cost: [80], eff: l => (l ? '공중에서 한 번 더 뛴다' : '공중 점프 없음') },
  { id: 'combo', icon: '⚡', name: '연쇄 유지 장치', cost: [30, 100, 300, 850], eff: l => `연쇄 유지 ${(2.8 + l * 0.6).toFixed(1)}초 · 최대 배율 ×${(3 + l * 0.5).toFixed(1)}` },
  { id: 'car', icon: '🚗', name: '차량 튜닝', cost: [25, 80, 240, 700], eff: l => `차 맷집 ${pct(l, 35)} · 들이받는 힘 ${pct(l, 25)} · 최고 속도 ${pct(l, 4)}` },
  { id: 'rocket', icon: '🚀', name: '로켓 런처', cost: [1000], eff: l => (l ? '네 번째 도구 (4번 키). 곧게 날아가 크게 터진다' : '아직 없음') },
  { id: 'jet', icon: '🎒', name: '제트팩', cost: [400, 1400], eff: l => (l ? `뛴 다음 점프를 누르고 있으면 ${1.5 + l}초 난다` : '아직 없음') },
  { id: 'freeze', icon: '🧊', name: '냉동 광선', cost: [700], eff: l => (l ? '다섯 번째 도구 (5번 키). 얼린 건 네 배로 잘 부서지고 보상은 두 배' : '아직 없음') },
  { id: 'hole', icon: '🕳️', name: '블랙홀 폭탄', cost: [3000], eff: l => (l ? '여섯 번째 도구 (6번 키). 둘레를 빨아들였다가 터진다 · 12초마다' : '아직 없음') },
  { id: 'gain', icon: '📈', name: '재개발 프리미엄', cost: [120, 204, 347, 590, 1003, 1705, 2898, 4927, 8376, 14239], eff: l => `모든 철거 수익 ${pct(l, 10)}` },
];
let KIT = null;          // 타임어택처럼 정해진 장비로 할 때
export function setKit(k) { KIT = k; applyUpgrades(); }
const lv = id => (KIT ? KIT[id] | 0 : Save.S.up[id] | 0);

// 저장된 단계를 실제 수치로 옮긴다.
export function applyUpgrades() {
  const h = lv('hammer'), b = lv('bomb'), a = lv('air'), s = lv('boots'), c = lv('combo'), k = lv('car');
  const L = 1 + ((G.lv || 1) - 1) * 0.02;          // 레벨 보너스: 레벨마다 망치·폭탄 피해 +2%
  STAT.hamDmg = (1 + h * 0.35) * L; STAT.hamRad = 1 + h * 0.06;
  STAT.bombPow = (1 + b * 0.25) * L; STAT.bombRad = 1 + b * 0.08; STAT.bombN = 1 + lv('multi');
  STAT.flameR = 1 + lv('flame') * 0.18; STAT.airCd = 16 - a * 2; STAT.airN = 8 + a * 2;
  STAT.speed = 1 + s * 0.08; STAT.jump = 1 + s * 0.06; STAT.djump = lv('djump');
  STAT.comboT = 2.8 + c * 0.6; STAT.comboMax = 2 + c * 0.5;
  STAT.carHp = 1 + k * 0.35; STAT.carRam = 1 + k * 0.25; STAT.carMax = 1 + k * 0.04;
  STAT.rocket = lv('rocket'); STAT.gain = 1 + lv('gain') * 0.1; STAT.jet = lv('jet') ? 1.5 + lv('jet') : 0; STAT.freeze = lv('freeze'); STAT.hole = lv('hole');
  for (const [id, on] of [['toolRocket', STAT.rocket], ['toolFreeze', STAT.freeze], ['toolHole', STAT.hole]]) { const b = $(id); if (b) b.hidden = !on; }
}

const rows = [];
function build() {
  const list = $('shopList'); list.textContent = '';
  for (const it of ITEMS) {
    const li = document.createElement('li'), ic = document.createElement('span'), body = document.createElement('div'), nm = document.createElement('b'), pips = document.createElement('i'), now = document.createElement('p'), nx = document.createElement('p'), btn = document.createElement('button');
    li.className = 'item'; ic.className = 'ic'; ic.textContent = it.icon; ic.setAttribute('aria-hidden', 'true'); body.className = 'ib'; nm.textContent = it.name; pips.className = 'pips'; now.className = 'now'; nx.className = 'next'; btn.type = 'button'; btn.className = 'buy';
    const head = document.createElement('div'); head.className = 'ih'; head.append(nm, pips); body.append(head, now, nx); li.append(ic, body, btn); list.append(li);
    btn.addEventListener('click', () => buy(it));
    rows.push({ it, li, pips, now, nx, btn });
  }
}
function render() {
  $('shopWallet').textContent = '₩' + won.format(G.money);
  for (const r of rows) {
    const l = lv(r.it.id), max = r.it.cost.length, full = l >= max, price = full ? 0 : r.it.cost[l] * EOK;
    r.pips.textContent = '●'.repeat(l) + '○'.repeat(max - l); r.pips.setAttribute('aria-label', `${l} / ${max} 단계`);
    r.now.textContent = '지금: ' + r.it.eff(l); r.nx.textContent = full ? '끝까지 올렸다' : '다음: ' + r.it.eff(l + 1); r.nx.classList.toggle('done', full);
    r.btn.textContent = full ? '최고 단계' : '₩' + won.format(price); r.btn.disabled = full || G.money < price; r.li.classList.toggle('can', !full && G.money >= price);
  }
}
function buy(it) {
  const l = lv(it.id); if (l >= it.cost.length) return; const price = it.cost[l] * EOK; if (G.money < price) return;
  G.money -= price; Save.S.up[it.id] = l + 1; applyUpgrades(); SFX.fanfare(); Save.commit(true); render();
  $('shopMsg').textContent = `${it.name} ${l + 1}단계 구입. ${it.eff(l + 1)}`;
}

export const Shop = {
  open: false, onToggle: null,
  init() { build(); $('btnShop').addEventListener('click', () => this.toggle()); $('shopClose').addEventListener('click', () => this.show(false)); },
  toggle() { this.show(!this.open); },
  show(on) {
    if (on === this.open) return; this.open = on; $('shop').hidden = !on; G.paused = on; document.body.classList.toggle('modal-open', on);
    if (on) { SFX.engine(false); SFX.flame(false); $('shopMsg').textContent = '철거로 번 돈으로만 산다. 진짜 돈은 안 든다.'; render(); $('shopClose').focus(); }
    if (this.onToggle) this.onToggle(on);
  },
  // 살 수 있는 물건이 생기면 상점 버튼에 표시한다.
  hint() { let can = false; for (const it of ITEMS) { const l = lv(it.id); if (l < it.cost.length && G.money >= it.cost[l] * EOK) { can = true; break; } } const b = $('btnShop'); if (b) b.classList.toggle('can', can); },
};
