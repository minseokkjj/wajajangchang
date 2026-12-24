// 나라 고르기. 시작 화면에서만 고른다: 열린 나라 하나와, 도심이냐 전통 구역이냐.
// 놀다가 나라를 옮기는 길은 하나뿐이다. 그 나라를 박살내면 다음 나라로 넘어간다 (story.js).
import { G, RAZE } from './core.js';
import { districts } from './world.js';
import { warp } from './game.js';

const $ = id => document.getElementById(id);
// 전통 구역 버튼에 적는 이름
const SITE = { kr: '궁 · 절', jp: '신사 · 성', cn: '궁 · 장성', us: '의사당 · 서부', vn: '황성 · 사당', th: '사원 · 수로', uk: '성 · 선돌', fr: '샤토 · 풍차', eg: '신전 · 강가' };
const cards = [];
export const Travel = {
  open: false, sel: 0, old: false, touched: false, onPick: null,
  init() {
    const ul = $('landList');
    districts.forEach((d, i) => {
      const li = document.createElement('li'), b = document.createElement('button'), nm = document.createElement('b'), pg = document.createElement('span');
      b.type = 'button'; b.dataset.i = i; nm.textContent = d.c.name; b.append(nm, pg); li.append(b); ul.append(li); cards.push({ b, pg });
    });
    ul.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b && !b.disabled) { this.sel = +b.dataset.i; this.touched = true; this.refresh(); } });
    $('landWay').addEventListener('click', e => { const b = e.target.closest('button[data-h]'); if (b) { this.old = b.dataset.h === '1'; this.refresh(); } });
    this.refresh();
  },
  // 잠금과 철거율을 다시 그린다. 직접 고른 적이 없으면 이야기가 진행 중인 나라(가장 나중에 열린 나라)를 골라 둔다.
  refresh() {
    if (!cards.length) return;
    if (!this.touched || this.sel >= G.lock) this.sel = Math.max(0, Math.min(districts.length, G.lock) - 1);
    districts.forEach((d, i) => {
      const c = cards[i], locked = i >= G.lock, k = Math.min(100, Math.round(d.done / (d.total * RAZE) * 100));
      c.b.disabled = locked; c.b.setAttribute('aria-pressed', String(i === this.sel));
      c.pg.textContent = locked ? '잠김' : d.gen ? (d.gen + 1) + '차 재개발' : k ? '철거 ' + k + '%' : d.c.hood;
      c.b.setAttribute('aria-label', d.c.name + (locked ? ' (앞 나라를 박살내면 열린다)' : ''));
    });
    const d = districts[this.sel];
    for (const b of $('landWay').querySelectorAll('button')) { b.setAttribute('aria-pressed', String((b.dataset.h === '1') === this.old)); if (b.dataset.h === '1') b.textContent = '전통 구역 (' + (SITE[d.c.id] || '옛 동네') + ')'; }
    $('landMsg').textContent = G.lock > 1 ? d.c.name + '에서 시작한다. 박살내면 다음 나라로 넘어간다.' : '한국을 박살내면 일본이 열린다. 그렇게 아홉 나라.';
  },
  // 시작 화면에서 고른 곳으로
  go() { this.pick(this.sel, this.old, true); },
  pick(i, old, first = false) {
    if (i >= G.lock) return;
    const d = districts[i], s = old ? d.hspawn : d.spawn;
    warp(s[0], s[1], s[2]);
    if (this.onPick) this.onPick(d, old, first);
  },
};
