// 진행 저장. 브라우저 저장소에 바로 쓰고, 계정 저장소(아티팩트 db)가 열리면 거기에도 쓴다.
// 비밀번호 같은 건 없다. "회원"은 페이지를 연 Claude 계정이고, 계정 저장소가 없으면 이 브라우저에만 남는다.
import { G } from './core.js';
import { districts } from './world.js';

const KEY = 'wajangchang.save.v1';
// fe: 기록(c 센 값, a 깬 업적 id, t 고른 칭호 id, d 나라별 도장 여섯 칸). ta: 타임어택(w 주 번호, s 그 주 최고, best 역대 최고, n 판 수, p 가장 높았던 철거율)
const fresh = nick => ({ v: 1, nick, wallet: 0, total: 0, up: {}, gens: [], razed: 0, rebuilt: 0, sec: 0, t: 0, xp: 0, bw: 0, lv: 1, story: { ch: 0, m: 0, p: 0, seen: 0 }, fe: { c: {}, a: [], t: '', d: {} }, ta: { w: 0, s: 0, best: 0, n: 0, p: 0 } });
// 타임어택 주 번호: 한국 시간 월요일 0시에 바뀐다
export const weekNo = (ms = Date.now()) => Math.floor((ms + 9 * 3600e3 + 3 * 864e5) / 6048e5);
const ID = /^[a-z][a-z0-9]{0,11}$/;
const num = (v, max = 1e18) => (typeof v === 'number' && isFinite(v) && v > 0 ? Math.min(v, max) : 0);
export const cleanNick = v => (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim().slice(0, 10);

// 저장된 값은 그대로 믿지 않는다. 모양이 다르면 버리고, 숫자는 범위를 자른다.
function clean(d) {
  if (!d || typeof d !== 'object') return null;
  const s = fresh(cleanNick(d.nick)); if (!s.nick) return null;
  s.wallet = Math.floor(num(d.wallet)); s.total = Math.floor(num(d.total)); s.razed = Math.floor(num(d.razed, 1e6)); s.rebuilt = Math.floor(num(d.rebuilt, 1e6)); s.sec = Math.floor(num(d.sec, 1e9)); s.t = num(d.t); s.xp = Math.floor(num(d.xp, 1e9)); s.bw = Math.floor(num(d.bw, 999)); s.lv = Math.max(1, Math.floor(num(d.lv, 60)));
  if (d.up && typeof d.up === 'object') for (const k of Object.keys(d.up).slice(0, 40)) if (/^[a-z]{1,12}$/.test(k)) s.up[k] = Math.floor(num(d.up[k], 50));
  if (Array.isArray(d.gens)) s.gens = d.gens.slice(0, 16).map(g => Math.floor(num(g, 99)));
  if (d.story && typeof d.story === 'object') s.story = { ch: Math.floor(num(d.story.ch, 9)), m: Math.floor(num(d.story.m, 9)), p: Math.floor(num(d.story.p)), seen: d.story.seen ? 1 : 0 };      // 스토리 진행: 장, 임무, 임무 진척
  if (d.fe && typeof d.fe === 'object') {
    const f = d.fe;
    if (f.c && typeof f.c === 'object') for (const k of Object.keys(f.c).slice(0, 40)) if (ID.test(k)) s.fe.c[k] = Math.floor(num(f.c[k], 1e9));
    if (Array.isArray(f.a)) for (const id of f.a.slice(0, 80)) if (typeof id === 'string' && ID.test(id) && !s.fe.a.includes(id)) s.fe.a.push(id);
    if (typeof f.t === 'string' && ID.test(f.t) && s.fe.a.includes(f.t)) s.fe.t = f.t;          // 칭호는 깬 업적의 id로만 고른다. 글자는 저장하지 않는다.
    if (f.d && typeof f.d === 'object') for (const k of Object.keys(f.d).slice(0, 16)) if (ID.test(k) && Array.isArray(f.d[k])) s.fe.d[k] = [0, 1, 2, 3, 4, 5].map(i => Math.floor(num(f.d[k][i], 1e7)));
  }
  if (d.ta && typeof d.ta === 'object') s.ta = { w: Math.floor(num(d.ta.w, 1e6)), s: Math.floor(num(d.ta.s)), best: Math.floor(num(d.ta.best)), n: Math.floor(num(d.ta.n, 1e6)), p: Math.floor(num(d.ta.p, 100)) };
  return s;
}

let localOK = true, db = null, ref = null, rankRef = null, cloudOK = false, canWrite = true, writing = false, cloudDirty = false, forceLocal = false, rankSent = -1, localT = 0, cloudT = 0;
const statusCbs = [], rankCbs = [], weekCbs = [];
const TERMINAL = { invalid_argument: 1, not_granted: 1, revoked: 1, capability_disabled: 1, capability_removed: 1, transform_error: 1 };

function readLocal() { try { const t = localStorage.getItem(KEY); return t ? clean(JSON.parse(t)) : null; } catch (e) { localOK = false; return null; } }
function writeLocal() { try { localStorage.setItem(KEY, JSON.stringify(Save.S)); localOK = true; } catch (e) { localOK = false; } }
function setStatus(s) { Save.status = s === 'local' && !localOK ? 'none' : s; for (const cb of statusCbs) cb(Save.status); }

const rankKey = b => [b.total, b.lv, b.bw, b.fe.t, b.ta.w, b.ta.s].join('|');
async function flushCloud() {
  if (!cloudOK || !canWrite || writing || !cloudDirty || !Save.S.nick) return;
  writing = true; cloudDirty = false;
  const body = JSON.parse(JSON.stringify(Save.S));
  try {
    await ref.set(body);
    const rk = rankKey(body);          // 순위표: 누적 피해액, 레벨, 가장 높이 올라간 수배 단계, 칭호(id), 타임어택 주 번호와 그 주 최고 점수
    if (rk !== rankSent) { await rankRef.set({ nick: body.nick, total: body.total, t: body.t, lv: body.lv, bw: body.bw, tt: body.fe.t, tw: body.ta.w, ts: body.ta.s }); rankSent = rk; if (Save.onSent) Save.onSent(); }
    setStatus('cloud');
  } catch (e) {
    if (e && TERMINAL[e.code]) { canWrite = false; setStatus('readonly'); }      // 쓰기 권한이 없는 보기 전용 방문자. 다시 시도해도 안 된다.
    else cloudDirty = true;                                                       // 잠깐 끊긴 것. 다음 저장 때 다시 보낸다.
  }
  writing = false;
}

async function loadRanks() {
  if (!db) return;
  try {
    const q = await db.collection('ranks').orderBy('total', 'desc').limit(5).get();
    Save.ranks = q.docs.map(row).filter(r => r.total > 0);
    for (const cb of rankCbs) cb(Save.ranks);
  } catch (e) { /* 순위표는 없어도 게임에 지장 없다 */ }
  loadWeek();
}
const row = d => { const v = d.data() || {}; return { nick: cleanNick(v.nick) || '이름 없음', total: Math.floor(num(v.total)), lv: Math.floor(num(v.lv, 60)), bw: Math.floor(num(v.bw, 999)), tt: typeof v.tt === 'string' && ID.test(v.tt) ? v.tt : '', tw: Math.floor(num(v.tw, 1e6)), ts: Math.floor(num(v.ts)) }; };
// 이번 주 타임어택 순위. 점수 높은 순으로 넉넉히 읽어서 이번 주 것만 남긴다.
async function loadWeek() {
  if (!db) return;
  try {
    const q = await db.collection('ranks').orderBy('ts', 'desc').limit(50).get(), w = weekNo();
    Save.weekly = q.docs.map(row).filter(r => r.tw === w && r.ts > 0).sort((a, b) => b.ts - a.ts).slice(0, 10);
    for (const cb of weekCbs) cb(Save.weekly);
  } catch (e) { /* 없어도 된다 */ }
}

export const Save = {
  S: fresh(''), status: 'local', ranks: [], weekly: [], onSent: null,
  onWeek(cb) { weekCbs.push(cb); }, loadWeek,
  onStatus(cb) { statusCbs.push(cb); cb(this.status); },
  onRanks(cb) { rankCbs.push(cb); },
  // 브라우저에 남은 진행을 읽는다. 프로필이 있으면 true.
  init() { const s = readLocal(); if (s) this.S = s; setStatus('local'); return !!s; },
  create(nick) { this.S = fresh(cleanNick(nick)); this.commit(true); },
  // 처음부터: 닉네임만 남기고 지운다. 계정 저장소의 옛 진행이 뒤늦게 덮어쓰지 않게 표시해 둔다.
  reset() { this.S = fresh(this.S.nick); forceLocal = true; },
  // 게임 상태를 저장 묶음에 옮겨 담고 쓴다.
  commit(now) {
    const s = this.S; if (!s.nick) return;
    if (!G.ta) { s.lv = G.lv || 1; s.wallet = Math.floor(G.money); s.total = Math.floor(G.total); s.razed = G.razedN; s.rebuilt = G.rebuiltN; s.gens = districts.map(d => d.gen); }          // 타임어택 중의 돈과 레벨은 본편 것이 아니다
    s.sec = Math.floor(s.sec); s.t = Date.now();
    G.dirty = false; writeLocal(); cloudDirty = true; if (now) flushCloud();
  },
  // 바뀐 게 있을 때만 주기적으로 저장한다.
  tick(dt) {
    this.S.sec += dt; localT += dt; cloudT += dt;
    if (G.saveNow) { G.saveNow = false; localT = cloudT = 0; this.commit(true); return; }
    if (localT > 8 && G.dirty) { localT = 0; this.commit(false); }
    if (cloudT > 30) { cloudT = 0; flushCloud(); }
  },
  // 계정 저장소 연결. 확정된 첫 응답이 오기 전에는 아무것도 쓰지 않는다. 더 많이 진행한 쪽을 살린다.
  async connect(onAdopt) {
    const use = window.claude && window.claude.use; if (typeof use !== 'function') return setStatus('local');
    setStatus('connecting');
    let user = null, uid = null;
    try { [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); } catch (e) { db = null; }
    if (!db || !user) return setStatus('local');
    try { uid = await user.id(); } catch (e) { uid = null; }
    if (!uid) return setStatus('local');
    try { ref = db.doc('data/users/' + uid + '/save'); rankRef = db.doc('ranks/' + uid); } catch (e) { return setStatus('local'); }
    loadRanks();
    const timer = setTimeout(() => { if (!cloudOK) setStatus('slow'); }, 10000);
    let unsub = null, done = false;
    const stop = () => { done = true; clearTimeout(timer); if (unsub) unsub(); };
    unsub = ref.onSnapshot(snap => {
      if (done || snap.metadata.fromCache) return;                 // 확정되지 않은 사본은 믿지 않는다
      stop(); cloudOK = true;
      const remote = snap.exists ? clean(snap.data()) : null;
      if (remote && !forceLocal && (!this.S.nick || remote.total > this.S.total)) { this.S = remote; rankSent = rankKey(remote); writeLocal(); setStatus('cloud'); onAdopt(); }
      else { setStatus('cloud'); if (this.S.nick) { cloudDirty = true; flushCloud(); } }
    }, () => { stop(); setStatus('local'); });
    if (done && unsub) unsub();
  },
};
