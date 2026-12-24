import { THREE, G, RAZE } from './core.js';

const $ = id => document.getElementById(id);
const compact = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 });
export const money = (val, C) => C.cur + compact.format(Math.max(1, Math.round(val / C.rate)));

const pops = []; let popEls = [], lastMoney = -1, lastPct = -1, lastD = null, toastT = 0, acc = 0, accT = 0, accC = null;
const v = new THREE.Vector3();
const bams = []; let bamEls = [], comboN = 0, comboPop = 0;
let lastTotal = -1, evName = null, evEl = null, evFill = null;
let wKey = '', wEl = null, hurtEl = null, hurtBase = 0, lvLast = -1;

export const hud = {
  init() {
    popEls = [...document.querySelectorAll('.pop')]; bamEls = [...document.querySelectorAll('.bam')];
  },
  // 돈 표시. 자잘한 건 모아서 한 번에 띄운다.
  pop(x, y, z, val, C) {
    if (val < 2e6) { acc += val; accC = C; return; }
    this._pop(x, y, z, '+' + money(val, C), val >= 1e9);
  },
  _pop(x, y, z, text, big) {
    const el = popEls.find(e => !e._on) || popEls[0]; el._on = true; el.textContent = text; el.classList.toggle('big', !!big);
    const i = pops.findIndex(p => p.el === el); if (i >= 0) pops.splice(i, 1);
    pops.push({ el, x, y, z, t: 0 });
  },
  // 만화식 효과음 글자
  boom(x, y, z, text, big) {
    const el = bamEls.find(e => !e._on) || bamEls[0]; if (!el) return; el._on = true; el.textContent = text; el.classList.toggle('big', !!big);
    const i = bams.findIndex(b => b.el === el); if (i >= 0) bams.splice(i, 1);
    bams.push({ el, x, y, z, t: 0, rot: (Math.random() - 0.5) * 24 });
  },
  flash(a) { const f = $('flash'); if (!f || a < 0.05) return; f.style.transition = 'none'; f.style.opacity = Math.min(0.55, a); void f.offsetWidth; f.style.transition = 'opacity .28s'; f.style.opacity = 0; },
  combo(n, mult) {
    if (n === comboN) return; const el = $('combo'); comboN = n;
    if (n < 3) { el.classList.remove('on'); return; }
    $('comboN').textContent = n; $('comboX').textContent = '×' + mult.toFixed(1); el.classList.add('on'); comboPop = 0.14;
  },
  // 돌발 이벤트나 임시 강화 표시. name이 없으면 끈다. k는 남은 비율.
  event(name, desc, k) {
    if (!evEl) { evEl = $('event'); evFill = $('evFill'); }
    if (!name) { if (evName !== null) { evName = null; evEl.classList.remove('on'); } return; }
    if (name !== evName) { evName = name; $('evName').textContent = name; $('evDesc').textContent = desc || ''; evEl.classList.add('on'); }
    evFill.style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`;
  },
  // 레벨과 다음 레벨까지 찬 정도
  level(lv, k) { if (lv !== lvLast) { lvLast = lv; $('lv').textContent = lv; } $('xpFill').style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`; },
  // 수배와 체력. lvl 0이면 k는 수배 게이지, 1 이상이면 따돌린 정도. 평소에는 감춰 둔다.
  wanted(lvl, name, k, seen, hpK, showHp) {
    if (!wEl) { wEl = $('wanted'); hurtEl = $('hurt'); }
    const heat = !lvl && k > 0.02, hp = showHp || lvl > 0, on = lvl > 0 || heat || hp;
    const key = lvl + '|' + (seen ? 1 : 0) + (heat ? 1 : 0) + (hp ? 1 : 0);
    if (key !== wKey) {
      wKey = key; wEl.hidden = !on; wEl.parentNode.classList.toggle('alert', on); wEl.classList.toggle('hot', lvl > 0); wEl.classList.toggle('lost', lvl > 0 && !seen);
      $('wRow').hidden = !(lvl > 0 || heat); $('hpRow').hidden = !hp;
      $('wStars').textContent = lvl > 5 ? '★×' + lvl : '★'.repeat(lvl); $('wName').textContent = lvl ? name + (seen ? ' · 쫓기는 중' : ' · 따돌리는 중') : '수배';
    }
    if (on) { $('wFill').style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`; $('hpFill').style.transform = `scaleX(${Math.max(0, Math.min(1, hpK))})`; $('hpRow').classList.toggle('low', hpK < 0.3); }
    const base = hpK < 0.3 ? (0.3 - hpK) * 2 : 0; if (Math.abs(base - hurtBase) > 0.02 || (!base && hurtBase)) { hurtBase = base; hurtEl.style.transition = 'opacity .3s'; hurtEl.style.opacity = base; }
  },
  // 나라 보스 체력. name이 없으면 끈다.
  boss(name, k, mad) {
    const el = $('bossRow'); if (!el) return;
    if (!name) { if (!el.hidden) { el.hidden = true; el.parentNode.classList.remove('bossing'); this._boss = null; } return; }
    if (name !== this._boss) { this._boss = name; $('bossName').textContent = name; el.hidden = false; el.parentNode.classList.add('bossing'); }
    $('bossFill').style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`; el.classList.toggle('mad', !!mad);
  },
  // 화면 밖에서 다가오는 군대 쪽을 가리키는 화살표. a는 화면 위쪽 기준 시계 방향 각도, 없으면 끈다.
  foe(a) { const el = $('foe'); if (!el) return; if (a === null) { if (!el.hidden) el.hidden = true; return; } el.hidden = false; el.style.transform = `translate(-50%, -50%) rotate(${a.toFixed(2)}rad) translateY(-${Math.round(Math.min(innerWidth, innerHeight) * 0.36)}px)`; },
  // 맞았다: 화면 가장자리가 붉게 번쩍
  hit() { if (!hurtEl) hurtEl = $('hurt'); hurtEl.style.transition = 'none'; hurtEl.style.opacity = 0.75; void hurtEl.offsetWidth; hurtEl.style.transition = 'opacity .5s'; hurtEl.style.opacity = hurtBase; },
  fade() { const f = $('fade'); if (!f) return; f.style.transition = 'none'; f.style.opacity = 1; void f.offsetWidth; f.style.transition = 'opacity .9s'; f.style.opacity = 0; },
  // 나라를 넘어갈 때 화면 한가운데에 크게 띄우는 두 줄. a가 없으면 끈다.
  stage(a, b, cls) { const el = $('stage'); if (!el) return; document.body.classList.toggle('staging', !!a); if (!a) { el.hidden = true; return; } $('stA').textContent = a; $('stB').textContent = b || ''; el.className = 'stage ' + (cls || ''); el.hidden = false; $('toast').classList.remove('on'); void el.offsetWidth; el.classList.add('on'); },
  toast(title, sub) { $('toastTitle').textContent = title; $('toastSub').textContent = sub || ''; $('toast').classList.add('on'); toastT = 2.6; },
  tool(i) { document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.tool === i))); const t = $('btnAct'); if (t) t.dataset.t = i; },
  // door: 1 들어갈 문 앞, 2 나가는 발판 위
  car(inCar, near, door = 0) {
    const key = (inCar ? 2 : 0) + (near ? 1 : 0) + door * 4; if (key === this._car) return; this._car = key;
    const on = inCar || near || door > 0, word = inCar ? '내리기' : near ? '타기' : door === 2 ? '나가기' : '들어가기';
    const b = $('btnEnter'); if (b) { b.hidden = !on; b.textContent = word; } const k = $('keyEnter'); if (k) { k.hidden = !on; k.textContent = 'E ' + word; } document.body.classList.toggle('driving', inCar);
  },
  // 제트팩 연료
  jet(k, show) { const el = $('jet'); if (!el) return; if (el.hidden === show) el.hidden = !show; if (show) $('jetFill').style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`; },
  // 스킬 칸: 돌진(남은 대기 0~1), 분노(게이지 0~1)
  skills(dash, dashK, rage, rageK, raging, changed) {
    if (changed) {
      for (const id of ['skDash', 'btnDash']) { const b = $(id); if (b) { b.hidden = !dash; b.classList.toggle('ready', dashK <= 0); } }
      for (const id of ['skRage', 'btnRage']) { const b = $(id); if (b) { b.hidden = !rage; b.classList.toggle('ready', rageK >= 1 && !raging); b.classList.toggle('on', raging); } }
      document.body.classList.toggle('raging', raging);
    }
    if (dash) $('dashFill').style.transform = `scaleX(${1 - dashK})`; if (rage) { const v = `scaleX(${Math.max(0, Math.min(1, rageK))})`; $('rageFill').style.transform = v; const m = $('rageFill2'); if (m) m.style.transform = v; }
  },
  air(k) { const a = $('airFill'); if (a) a.style.transform = `scaleX(${1 - k})`; for (const id of ['btnAir', 'airKey']) { const b = $(id); if (b) b.classList.toggle('ready', k <= 0); } },
  step(dt, px, pz, d) {
    if (G.money !== lastMoney) { lastMoney = G.money; $('money').textContent = '₩' + compact.format(G.money); }
    if (G.total !== lastTotal) { lastTotal = G.total; $('total').textContent = '₩' + compact.format(G.total); }
    if (d !== lastD) { lastD = d; $('hoodName').textContent = d.c.name; $('hoodSub').textContent = d.c.hood; lastPct = -1; }
    const pct = Math.min(100, Math.floor(d.done / (d.total * RAZE) * 100));
    if (pct !== lastPct) { lastPct = pct; $('pct').textContent = pct + '%'; $('pctFill').style.transform = `scaleX(${pct / 100})`; }
    accT += dt; if (accT > 0.45 && acc > 0) { this._pop(px, 2.6, pz, '+' + money(acc, accC), false); acc = 0; accT = 0; }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
    const cam = G.camera, w = innerWidth, h = innerHeight;
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i]; p.t += dt;
      if (p.t > 1.1) { p.el._on = false; p.el.style.opacity = 0; pops.splice(i, 1); continue; }
      v.set(p.x, p.y + p.t * 2.2, p.z).project(cam);
      if (v.z > 1) { p.el.style.opacity = 0; continue; }
      p.el.style.opacity = p.t > 0.8 ? (1.1 - p.t) / 0.3 : 1;
      p.el.style.transform = `translate(-50%,-50%) translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px) scale(${Math.min(1, 0.5 + p.t * 5)})`;
    }
    for (let i = bams.length - 1; i >= 0; i--) {
      const p = bams[i]; p.t += dt;
      if (p.t > 0.5) { p.el._on = false; p.el.style.opacity = 0; bams.splice(i, 1); continue; }
      v.set(p.x, p.y + p.t * 1.2, p.z).project(cam);
      if (v.z > 1) { p.el.style.opacity = 0; continue; }
      const k = p.t / 0.5, sc = k < 0.2 ? 0.4 + k * 5 : 1.4 - (k - 0.2) * 0.5;
      p.el.style.opacity = k > 0.7 ? (1 - k) / 0.3 : 1;
      p.el.style.transform = `translate(-50%,-50%) translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px) rotate(${p.rot}deg) scale(${sc})`;
    }
    if (comboPop > 0) { comboPop -= dt; $('combo').style.transform = `scale(${1 + Math.max(0, comboPop) * 2.2})`; }
  },
};
