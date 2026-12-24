// 3분 타임어택. 누구나 같은 장비, 같은 레벨로, 그 주의 나라 하나를 새것으로 받아 3분 동안 부순다.
// 이 판에서 번 돈과 레벨은 본편과 따로 논다. 끝나면 본편 상태로 되돌리고, 그 주 최고 점수만 저장한다.
import { G, BUS, RAZE } from './core.js';
import { districts } from './world.js';
import { P, redevelop, setTool, warp } from './game.js';
import { Save, weekNo } from './save.js';
import { setKit, applyUpgrades } from './shop.js';
import { Level } from './level.js';
import { Army } from './army.js';
import { Skills } from './skills.js';
import { Story } from './story.js';
import { Feats, titleOf } from './feats.js';
import { forceEvent } from './events.js';
import { hud } from './hud.js';
import { SFX } from './sfx.js';

const $ = id => document.getElementById(id);
const won = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 });
export const TA_LEN = 180, TA_LV = 20;
const KIT = { hammer: 3, bomb: 3, multi: 1, flame: 2, air: 2, boots: 2, djump: 1, combo: 2, car: 2, rocket: 1, jet: 1, freeze: 1, hole: 1 };
let lastSec = -1, lastScore = -1, result = null;
const land = () => districts[weekNo() % districts.length];
const clock = t => { const s = Math.max(0, Math.ceil(t)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function finish(why) {
  const ta = G.ta; if (!ta || ta.over) return; ta.over = true;
  const s = Save.S, bonus = why === 'razed' ? Math.round(ta.score * ta.t / TA_LEN) : 0, score = Math.round(ta.score + bonus);
  if (s.ta.w !== ta.w) { s.ta.w = ta.w; s.ta.s = 0; }
  const d = districts[ta.di], pct = Math.min(100, Math.floor(d.done / (d.total * RAZE) * 100));
  const week = score > s.ta.s, best = score > s.ta.best; if (week) s.ta.s = score; if (best) s.ta.best = score; s.ta.n++; if (pct > s.ta.p) s.ta.p = pct;
  result = { score, bonus, week, best, why, name: districts[ta.di].c.name };
  restore(); Feats.ta(); Save.commit(true); Save.loadWeek();
  SFX.engine(false); SFX.flame(false); SFX.fanfare(); G.paused = true; document.body.classList.add('modal-open');
  $('taTitle').textContent = why === 'razed' ? '완전 박살!' : '3분 끝!';
  $('taScore').textContent = '₩' + won.format(score);
  $('taNote').textContent = '철거율 ' + pct + '% · ' + (bonus ? '남은 시간 보너스 +₩' + won.format(bonus) + ' · ' : '') + (best ? '역대 최고 기록!' : week ? '이번 주 내 최고 기록!' : '이번 주 내 최고 ₩' + won.format(s.ta.s)) + ' · 역대 최고 ₩' + won.format(s.ta.best);
  board($('taList'), Save.weekly); $('taRank').hidden = !Save.weekly.length; $('taEnd').hidden = false; $('taAgain').focus();          // 순위가 없으면(계정 저장소가 없는 곳) 빈 칸을 보이지 않는다
}
// 본편으로 되돌린다: 장비, 레벨, 돈, 그 나라, 잠금
function restore() {
  const ta = G.ta; if (!ta) return;
  if (G.inside) BUS.emit('kick');          // 건물 안이었으면 방부터 치운다 (그 나라를 다시 짓기 전에)
  G.ta = null; G.only = -1; setKit(null);
  redevelop(ta.di, Save.S.gens[ta.di] | 0, true); document.body.classList.remove('ta'); $('taBar').hidden = true; hud.event(null);
  if (TA.onRestore) TA.onRestore();
}
// 순위표 한 벌을 그린다. 닉네임과 점수만. 칭호는 정해진 표에서 찾아 쓴다.
export function board(ol, list, me) {
  ol.textContent = '';
  for (const r of list) { const li = document.createElement('li'), b = document.createElement('b'), sp = document.createElement('span'), t = titleOf(r.tt); b.textContent = r.nick + (t ? ' 「' + t + '」' : ''); sp.textContent = '₩' + won.format(r.ts); li.append(b, sp); ol.append(li); }
  if (!list.length) { const li = document.createElement('li'); li.className = 'none'; li.textContent = '아직 아무도 없다. 첫 줄을 차지해라.'; ol.append(li); }
}

export const TA = {
  onRestore: null, onExit: null, onStart: null,
  get land() { return land(); },
  get result() { return result; },
  // 시작 화면의 안내 한 줄
  label() { const s = Save.S, d = land(); return '이번 주: ' + d.c.name + (s.ta.w === weekNo() && s.ta.s ? ' · 내 기록 ₩' + won.format(s.ta.s) : ''); },
  start() {
    if (!Save.S.nick || G.ta) return; const d = land(), w = weekNo();
    forceEvent(null); Army.clear(); if (G.inside) BUS.emit('kick');
    G.ta = { t: TA_LEN, score: 0, di: d.i, w, over: false }; G.only = d.i; G.paused = false; G.hold = false; result = null;
    setKit(KIT); G.lv = TA_LV; applyUpgrades(); Level.show(); Army.clear(); Skills.reset(); setTool(0);
    const nd = redevelop(d.i, 0, true); G.money = 0; G.total = 0; G.combo = 0; Story.walls();
    warp(nd.spawn[0], nd.spawn[1], nd.spawn[2]);
    document.body.classList.add('ta'); document.body.classList.remove('modal-open'); $('taEnd').hidden = true; $('taBar').hidden = false; lastSec = lastScore = -1;
    if (this.onStart) this.onStart();
    hud.stage('3분 타임어택', nd.c.name + '에서 최대한 부숴라!', 'nx'); setTimeout(() => hud.stage(null), 1600); SFX.siren();
  },
  // 결과 창에서 나간다
  exit() { $('taEnd').hidden = true; G.paused = false; document.body.classList.remove('modal-open'); result = null; if (this.onExit) this.onExit(); },
  // 판 도중에 그만둔다 (기록 없음)
  quit() { if (!G.ta || G.ta.over) return; restore(); this.exit(); },
  init() {
    $('taAgain').addEventListener('click', () => { $('taEnd').hidden = true; this.start(); });
    $('taOut').addEventListener('click', () => this.exit());
    $('taQuit').addEventListener('click', () => this.quit());
    BUS.on('earn', (o, got) => { const ta = G.ta; if (ta && !ta.over) ta.score += got; });
    BUS.on('razed', d => { if (G.ta && d.i === G.ta.di) finish('razed'); });
    BUS.on('down', () => { const ta = G.ta; if (ta && !ta.over) { ta.t -= 15; hud.toast('기절! −15초', '시간만 깎인다'); } });
    Save.onWeek(list => { if (!$('taEnd').hidden) { board($('taList'), list); $('taRank').hidden = !list.length; } });
  },
  step(dt) {
    const ta = G.ta; if (!ta || ta.over) return;
    ta.t -= dt; const sec = Math.ceil(ta.t);
    if (sec !== lastSec) { lastSec = sec; $('taClock').textContent = clock(ta.t); $('taBar').classList.toggle('low', sec <= 10); if (sec <= 10 && sec > 0) SFX.tick(); }
    const sc = Math.round(ta.score); if (sc !== lastScore) { lastScore = sc; $('taNow').textContent = '₩' + won.format(sc); }
    if (ta.t <= 0) finish('time');
  },
};
