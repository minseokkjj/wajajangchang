// 기록: 업적, 나라별 철거 수첩(도장), 칭호. 전부 저장 묶음(Save.S.fe)에 숫자와 정해진 id로만 담는다.
// 타임어택 중에는 세지 않는다 (그 판의 돈과 기록은 본편과 따로 논다). 타임어택 업적은 판이 끝난 뒤 ta()로 따로 받는다.
import { G, BUS } from './core.js';
import { districts } from './world.js';
import { Save } from './save.js';
import { hud } from './hud.js';
import { SFX } from './sfx.js';
import { BOSS } from './boss.js';

const $ = id => document.getElementById(id);
const won = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 });
const E = 1e8;
// k: 세는 값(Save.S.fe.c의 키, 또는 아래 SPECIAL), n: 목표, pay: 보상, title: 같이 풀리는 칭호
export const ACH = [
  { id: 'first', name: '첫 와장창', desc: '뭐든 하나 부수기', k: 'smash', n: 1, pay: 0.01 * E },
  { id: 'smash1', name: '동네 민폐', desc: '소품 300개 부수기', k: 'smash', n: 300, pay: 1 * E, title: '동네 민폐' },
  { id: 'smash2', name: '걸어 다니는 재난', desc: '소품 3,000개 부수기', k: 'smash', n: 3000, pay: 30 * E, title: '걸어 다니는 재난' },
  { id: 'bld1', name: '철거 알바', desc: '건물 20채 무너뜨리기', k: 'bld', n: 20, pay: 2 * E, title: '철거 알바' },
  { id: 'bld2', name: '철거 장인', desc: '건물 300채 무너뜨리기', k: 'bld', n: 300, pay: 50 * E, title: '철거 장인' },
  { id: 'tower', name: '명소 사냥꾼', desc: '명소 10개 무너뜨리기', k: 'tower', n: 10, pay: 30 * E, title: '명소 사냥꾼' },
  { id: 'car', name: '폐차장 사장', desc: '탈것 100대 부수기', k: 'car', n: 100, pay: 5 * E, title: '폐차장 사장' },
  { id: 'cave', name: '기둥 뽑기', desc: '건물 안에서 통째로 무너뜨리기 5번', k: 'cave', n: 5, pay: 5 * E, title: '기둥 뽑는 사람' },
  { id: 'combo1', name: '연쇄 50', desc: '한 번에 50연쇄', k: 'combo', n: 50, pay: 2 * E },
  { id: 'combo2', name: '연쇄 150', desc: '한 번에 150연쇄', k: 'combo', n: 150, pay: 20 * E, title: '연쇄 장인' },
  { id: 'man', name: '예비군 교관', desc: '군인 100명 날려 보내기', k: 'man', n: 100, pay: 10 * E, title: '예비군 교관' },
  { id: 'tank', name: '탱크 수집가', desc: '탱크 10대 격파', k: 'ktank', n: 10, pay: 30 * E, title: '탱크 수집가' },
  { id: 'heli', name: '인간 파리채', desc: '헬기 5대 떨구기', k: 'kheli', n: 5, pay: 30 * E, title: '인간 파리채' },
  { id: 'hijack', name: '무면허', desc: '군용차 10번 빼앗아 타기', k: 'hijack', n: 10, pay: 10 * E, title: '무면허 기갑병' },
  { id: 'wanted', name: '일급 수배범', desc: '수배 5단계까지 올리기', k: 'bw', n: 5, pay: 20 * E, title: '일급 수배범' },
  { id: 'esc', name: '도망자', desc: '군대 5번 따돌리기', k: 'esc', n: 5, pay: 5 * E, title: '도망자' },
  { id: 'down', name: '응급실 단골', desc: '10번 기절하기', k: 'down', n: 10, pay: 1 * E, title: '응급실 단골' },
  { id: 'boss1', name: '첫 보스', desc: '나라 보스 하나 잡기', k: 'bossN', n: 1, pay: 10 * E, title: '보스 사냥꾼' },
  { id: 'boss9', name: '아홉 보스', desc: '아홉 나라 보스 전부 잡기', k: 'bossN', n: 9, pay: 300 * E, title: '보스 수집가' },
  { id: 'raze9', name: '세계 철거왕', desc: '아홉 나라 전부 박살내기', k: 'razeN', n: 9, pay: 300 * E, title: '세계 철거왕' },
  { id: 'lv20', name: '레벨 20', desc: '레벨 20 달성', k: 'lv', n: 20, pay: 10 * E, title: '분노 조절 실패' },
  { id: 'lv40', name: '레벨 40', desc: '레벨 40 달성', k: 'lv', n: 40, pay: 100 * E, title: '걸어 다니는 야근' },
  { id: 'rich', name: '조 단위 민폐', desc: '누적 피해액 1조', k: 'total', n: 1e12, pay: 100 * E, title: '조 단위 민폐' },
  { id: 'ta1', name: '3분 완주', desc: '타임어택 한 판 끝내기', k: 'tan', n: 1, pay: 3 * E },
  { id: 'ta2', name: '3분 요리사', desc: '타임어택에서 철거율 30%', k: 'tap', n: 30, pay: 30 * E, title: '3분 요리사' },
  { id: 'ta3', name: '3분 재앙', desc: '타임어택에서 철거율 70%', k: 'tap', n: 70, pay: 100 * E, title: '3분 재앙' },
  { id: 'dex1', name: '수첩 한 권', desc: '한 나라 도장 6개 다 모으기', k: 'dexN', n: 1, pay: 20 * E, title: '도장 수집가' },
  { id: 'dex9', name: '수첩 전집', desc: '아홉 나라 도장 전부 모으기', k: 'dexN', n: 9, pay: 500 * E, title: '걸어 다니는 도감' },
];
const BY = {}; for (const a of ACH) BY[a.id] = a;
export const titleOf = id => (BY[id] && BY[id].title) || '';
// 나라마다 도장 여섯 개: 그 나라에서 센 수가 n을 넘으면 찍힌다
export const STAMP = [{ name: '소품', n: 120, u: '개' }, { name: '탈것', n: 12, u: '대' }, { name: '건물', n: 25, u: '채' }, { name: '명소', n: 1, u: '곳' }, { name: '박살', n: 1, u: '번' }, { name: '보스', n: 1, u: '번' }];
const UNIT = [['kman', '보병'], ['kcmd', '특수부대'], ['kjeep', '지프'], ['kapc', '장갑차'], ['ktank', '탱크'], ['kheli', '헬기']];

const fe = () => Save.S.fe;
let dirty = true, chkT = 0, open = false, tab = 0; const queue = []; let qT = 0;
const inc = (k, n = 1) => { const c = fe().c; c[k] = (c[k] || 0) + n; dirty = true; G.dirty = true; };
const top = (k, v) => { const c = fe().c; if (v > (c[k] || 0)) { c[k] = v; dirty = true; G.dirty = true; } };
const row = id => { const d = fe().d; return d[id] || (d[id] = [0, 0, 0, 0, 0, 0]); };
const stamp = (di, i, n = 1) => { const d = districts[di]; if (!d) return; row(d.c.id)[i] += n; dirty = true; };
const full = id => { const r = fe().d[id]; return !!r && STAMP.every((s, i) => r[i] >= s.n); };
function val(k) {
  const c = fe().c;
  if (k === 'lv') return G.lv || 1; if (k === 'total') return Math.max(G.ta ? 0 : G.total, Save.S.total); if (k === 'bw') return Save.S.bw | 0; if (k === 'tap') return Save.S.ta.p; if (k === 'tan') return Save.S.ta.n;
  if (k === 'bossN') return districts.filter(d => (fe().d[d.c.id] || [])[5] > 0).length; if (k === 'razeN') return districts.filter(d => (fe().d[d.c.id] || [])[4] > 0).length; if (k === 'dexN') return districts.filter(d => full(d.c.id)).length;
  return c[k] || 0;
}
function check() {
  dirty = false; const f = fe();
  for (const a of ACH) {
    if (f.a.includes(a.id) || val(a.k) < a.n) continue;
    f.a.push(a.id); G.money += a.pay; G.saveNow = true; queue.push(['업적: ' + a.name, '보상 ₩' + won.format(a.pay) + (a.title ? ' · 칭호 「' + a.title + '」' : '')]);
    dirty = true;          // 보상으로 다른 업적이 풀릴 수 있다
  }
  if (open) render();
}

// ───────── 창 ─────────
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const num = new Intl.NumberFormat('ko-KR');
function render() {
  const f = fe(), box = $('featBody'); box.textContent = '';
  document.querySelectorAll('#featTabs button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === tab)));
  $('featSum').textContent = '업적 ' + f.a.length + ' / ' + ACH.length + ' · 도장 ' + districts.reduce((n, d) => n + STAMP.filter((s, i) => (f.d[d.c.id] || [])[i] >= s.n).length, 0) + ' / ' + districts.length * STAMP.length;
  if (tab === 0) {
    const ul = el('ul', 'feats');
    for (const a of ACH) {
      const done = f.a.includes(a.id), v = Math.min(a.n, val(a.k)), li = el('li', done ? 'done' : '');
      li.append(el('b', '', a.name), el('span', '', a.desc), el('em', '', done ? '완료' : a.n >= 1e8 ? '₩' + won.format(v) + ' / ₩' + won.format(a.n) : num.format(v) + ' / ' + num.format(a.n)));
      const bar = el('i'); const u = el('u'); u.style.transform = `scaleX(${done ? 1 : v / a.n})`; bar.append(u); li.append(bar, el('small', '', '₩' + won.format(a.pay) + (a.title ? ' · 「' + a.title + '」' : ''))); ul.append(li);
    }
    box.append(ul);
  } else if (tab === 1) {
    const ul = el('ul', 'dex');
    for (const d of districts) {
      const r = f.d[d.c.id] || [0, 0, 0, 0, 0, 0], li = el('li', full(d.c.id) ? 'done' : ''), hd = el('div', 'dh'); hd.append(el('b', '', d.c.name), el('span', '', BOSS[d.c.id] ? '보스: ' + (r[5] ? BOSS[d.c.id].name : '???') : ''));
      const st = el('div', 'stamps');
      STAMP.forEach((s, i) => { const on = r[i] >= s.n, c = el('span', on ? 'on' : ''); c.append(el('b', '', s.name), el('small', '', on ? num.format(r[i]) + s.u : num.format(r[i]) + ' / ' + s.n)); st.append(c); });
      li.append(hd, st); ul.append(li);
    }
    box.append(ul);
    const army = el('div', 'armydex'); army.append(el('h3', '', '날려 보낸 군대'));
    const st = el('div', 'stamps'); for (const [k, name] of UNIT) { const n = f.c[k] || 0, c = el('span', n ? 'on' : ''); c.append(el('b', '', n ? name : '???'), el('small', '', num.format(n))); st.append(c); } army.append(st); box.append(army);
  } else {
    const wrap = el('div', 'titles'); wrap.append(el('p', 'note', '고른 칭호는 이름 옆과 순위표에 보인다. 업적을 깨면 늘어난다.'));
    const mk = (id, text, on) => { const b = el('button', 'chip', text); b.type = 'button'; b.dataset.t = id; b.disabled = !on; b.setAttribute('aria-pressed', String(f.t === id)); return b; };
    wrap.append(mk('', '칭호 없음', true));
    for (const a of ACH) if (a.title) wrap.append(mk(a.id, f.a.includes(a.id) ? a.title : '??? (' + a.name + ')', f.a.includes(a.id)));
    box.append(wrap);
  }
}
function who() { const s = Save.S, t = titleOf(s.fe.t), w = $('who'), e = $('whoTitle'); if (w) w.textContent = s.nick ? '· ' + s.nick : ''; if (e) { e.hidden = !t; e.textContent = t ? '「' + t + '」' : ''; } }

export const Feats = {
  onToggle: null,
  get open() { return open; },
  who,
  toggle() { this.show(!open); },
  show(on) {
    if (on === open) return; open = on; $('feats').hidden = !on; G.paused = on; document.body.classList.toggle('modal-open', on);
    if (on) { SFX.engine(false); SFX.flame(false); render(); $('featClose').focus(); }
    if (this.onToggle) this.onToggle(on);
  },
  // 저장을 다시 불렀을 때
  load() { const f = fe(); f.a = f.a.filter(id => BY[id]); if (!titleOf(f.t) || !f.a.includes(f.t)) f.t = ''; dirty = true; who(); },          // 모르는 id는 버린다
  // 타임어택 한 판이 끝났다 (저장은 ta.js가 이미 고쳤다)
  ta() { dirty = true; },
  init() {
    $('btnFeats').addEventListener('click', () => this.toggle()); $('featClose').addEventListener('click', () => this.show(false));
    $('featTabs').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) { tab = +b.dataset.tab; render(); SFX.tick(); } });
    $('featBody').addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (!b || b.disabled) return; fe().t = b.dataset.t; G.saveNow = true; who(); render(); SFX.tick(); });
    const on = (ev, f) => BUS.on(ev, (...a) => { if (!G.ta) f(...a); });
    on('earn', o => {
      if (o.army) return;
      if (o.kind === 'prop') { inc('smash'); stamp(o.di, 0); } else if (o.kind === 'car') { inc('car'); stamp(o.di, 1); } else if (o.kind === 'bld') { inc('bld'); stamp(o.di, 2); }
    });
    on('tower', t => { inc('tower'); stamp(t.di, 3); });
    on('cave', () => inc('cave'));
    on('razed', d => stamp(d.i, 4));
    on('boss', (id, d) => { if (d) stamp(d.i, 5); });
    on('ko', type => { if (type === 'man' || type === 'cmd') inc('man'); if (UNIT.some(u => u[0] === 'k' + type)) inc('k' + type); });
    on('escape', () => inc('esc')); on('hijack', () => inc('hijack')); on('down', () => inc('down'));
    on('wave', () => { dirty = true; }); on('level', () => { dirty = true; });
    who();
  },
  step(dt) {
    if (G.hold || G.boss) qT = 3.2;          // 보스전과 나라 넘어가는 동안은 미뤘다가, 끝나고 한숨 돌린 뒤에 띄운다
    else if (qT > 0) qT -= dt; else if (queue.length) { const q = queue.shift(); hud.toast(q[0], q[1]); SFX.fanfare(); qT = 2.9; }
    chkT -= dt; if (chkT > 0) return; chkT = 0.5;
    if (G.ta) return;
    top('combo', G.combo | 0);
    if (dirty || G.total >= 1e12) check();
  },
};
