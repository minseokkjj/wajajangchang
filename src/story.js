// 스토리 모드. 야근하고 아침에 퇴근하는 길, 화가 나서 세상을 부순다.
// 나라마다 한 장(임무 넷). 장을 깨면 다음 나라가 열린다. 진행은 저장 묶음(Save.S.story)에 담는다.
import { THREE, G, BUS, MAT, RAZE, shut } from './core.js';
import { GB } from './geo.js';
import { districts, districtAt, D, COLS, ROWS } from './world.js';
import { P, warp } from './game.js';
import { Save } from './save.js';
import { hud, money } from './hud.js';
import { SFX } from './sfx.js';
import { chunk } from './fx.js';
import { BOSS } from './boss.js';

const $ = id => document.getElementById(id);
const PROLOGUE = [
  '오전 7시 40분. 보람없는병원 후문.',
  '밤을 꼬박 새웠다. 인계는 40분 늘어졌고, 퇴근 직전에 호출이 세 번 왔다.',
  '자판기에 마지막 천 원을 넣었다. 커피는 안 나왔다. 천 원도 안 나왔다.',
  '……그래. 오늘은 그냥은 집에 못 가겠다.',
  '손에 마침 망치가 있다. 왜 있는지는 묻지 마라.',
];
// 장마다 마지막 관문은 '그 나라 박살'(게이지 100%)이고, 아래 목록 끝에 자동으로 붙는다. 박살내면 남은 임무는 건너뛰고 다음 나라로 넘어간다.
// 군대 임무: ko 날려 보낸 군인, wave 전멸시킨 부대, escape 따돌리기, hijack 빼앗아 타기, heli 헬기. guard는 나라 보스(boss.js)
// t: smash 길거리 물건, scare 행인, inside 건물 안 가구, boss 이름 있는 건물, named 특정 물건, car 탈것, combo 연쇄, money 피해액, floor 층, cave 안에서 붕괴, ram 차로 들이받기, bld 건물, model 특정 모델, razed 철거율
const CH = [
  { title: '퇴근길', ms: [
    { t: 'smash', n: 12, s: '길거리 물건 12개 부수기', why: '천 원 먹은 자판기의 죗값이다' },
    { t: 'scare', n: 6, s: '행인 6명 놀래키기', why: '남들은 지금 출근한다. 구경이라도 시켜 주자' },
    { t: 'inside', n: 8, s: '건물에 들어가 가구 8개 부수기', why: '노란 화살표가 뜬 문 앞에서 E (들어가기 버튼)' },
    { t: 'ko', n: 3, s: '군인 3명 날려 보내기', why: '부수다 보면 군대가 온다. 망치로 치면 날아간다' },
    { t: 'boss', name: '보람없는병원', s: '보람없는병원 완전 철거', why: '원흉이다. 한 층도 남기지 마라' },
  ], out: ['병원이 주저앉았다. 속이 좀 뚫린다.', '집에 가는 버스를 탔다. 타자마자 잠들었다.', '……눈을 떠 보니 간판이 전부 일본어다. 종점이 왜 여기냐.'] },
  { title: '잘못 탄 버스', ms: [
    { t: 'named', names: ['vending', 'gacha', 'claw', 'slot'], n: 8, s: '자판기 · 뽑기 기계 8대 부수기', why: '여기 자판기도 돈을 먹는다' },
    { t: 'car', n: 6, s: '탈것 6대 부수기', why: '날 여기 데려온 버스 회사에 항의한다' },
    { t: 'combo', n: 25, s: '연쇄 25 찍기', why: '쉬지 말고 부숴라' },
    { t: 'escape', n: 1, s: '군대 한 번 따돌리기', why: '차를 타고 튀거나, 안 들키게 건물에 숨어라' },
    { t: 'boss', name: '천수각', s: '전통 구역의 천수각(성) 무너뜨리기', why: '높은 건 다 거슬린다' },
  ], out: ['성이 무너졌다. 구경꾼들이 박수를 쳤다. 왜 치는지는 모르겠다.', '돌아가는 배를 탔다. 방향이 반대였다.', '중국이다.'] },
  { title: '반대 방향 배', ms: [
    { t: 'money', n: 2e9, s: '피해액 {n} 내기', why: '뱃삯은 이걸로 퉁친다' },
    { t: 'floor', n: 6, s: '층 있는 건물 6층 내려앉히기', why: '아래층부터 꺼진다' },
    { t: 'cave', n: 2, s: '건물 2채를 안에서 무너뜨리기', why: '들어가서 기둥을 전부 부숴라' },
    { t: 'wave', n: 1, s: '출동한 부대 하나 전멸시키기', why: '도망만 다닐 수는 없다' },
    { t: 'boss', name: '정전', s: '붉은 담 궁의 정전 무너뜨리기', why: '황제도 야근은 안 했다' },
  ], out: ['궁이 없어졌다.', '공항에 갔더니 마일리지가 쌓여 있었다. 야근 수당 대신 받은 거다.', '제일 먼 데로 끊었다.'] },
  { title: '마일리지', ms: [
    { t: 'ram', n: 15, s: '차를 몰고 들이받아 15개 부수기', why: '가까운 차 옆에서 E' },
    { t: 'named', names: ['drone', 'robot'], n: 4, s: '드론 · 배달 로봇 4대 부수기', why: '드론은 뛰어올라 쳐야 닿는다. 폭탄도 된다' },
    { t: 'bld', n: 6, s: '건물 6채 무너뜨리기', why: '크기는 상관없다' },
    { t: 'hijack', n: 1, s: '군용차 빼앗아 타기', why: '지프 옆에서 E. 빼앗은 차는 공격 키로 쏜다' },
    { t: 'model', name: 'h/us-sign', s: '전통 구역의 WAJANGWOOD 간판 부수기', why: '글자가 너무 크다' },
  ], out: ['간판이 넘어갔다. 이제 저기는 그냥 언덕이다.', '화가 덜 풀렸다. 세계 지도를 폈다.', '오토바이가 제일 많은 나라로 간다.'] },
  { title: '오토바이 천국', ms: [
    { t: 'named', names: ['scooter'], n: 12, s: '오토바이 12대 부수기', why: '세워 둔 것도, 달리는 것도 된다. 탄 사람은 알아서 뛰어내린다' },
    { t: 'scare', n: 15, s: '행인 15명 놀래키기', why: '경적 소리에 비하면 조용한 편이다' },
    { t: 'inside', n: 20, s: '건물 안 가구 20개 부수기', why: '가게든 집이든' },
    { t: 'ko', n: 15, s: '군인 15명 날려 보내기', why: '빨간 베레도 한 명으로 친다' },
    { t: 'boss', name: '정전', s: '황성의 정전 무너뜨리기', why: '여기도 궁이 있다' },
  ], out: ['황성이 조용해졌다.', '옆 나라에 가면 툭툭이 있다고 한다.', '타 보고 싶었다. 부수고 싶기도 했다.'] },
  { title: '툭툭', ms: [
    { t: 'named', names: ['tuktuk'], n: 5, s: '툭툭 5대 부수기', why: '타 보고 부숴도 된다' },
    { t: 'money', n: 6e9, s: '피해액 {n} 내기', why: '환율은 신경 쓰지 마라' },
    { t: 'cave', n: 3, s: '건물 3채를 안에서 무너뜨리기', why: '기둥만 골라 쳐라' },
    { t: 'wave', n: 2, s: '부대 둘 연달아 전멸시키기', why: '군대 다음은 특수부대다' },
    { t: 'razed', n: 40, s: '태국 철거율 40% 넘기기', why: '화면 왼쪽 위 숫자다' },
  ], out: ['덥다. 화도 나는데 덥기까지 하다.', '시원한 데로 간다.', '비가 온다. 매일 온다고 한다.'] },
  { title: '매일 오는 비', ms: [
    { t: 'named', names: ['redbox', 'pillarbox'], n: 6, s: '빨간 전화박스 · 우체통 6개 부수기', why: '빨간 건 일단 부순다' },
    { t: 'ram', n: 25, s: '차를 몰고 들이받아 25개 부수기', why: '이층 버스면 더 좋다' },
    { t: 'combo', n: 40, s: '연쇄 40 찍기', why: '끊기면 처음부터다' },
    { t: 'hijack', n: 1, veh: 'tank', s: '탱크 빼앗아 타기', why: '탱크 부대가 올 때까지 버텨라. 옆에서 E' },
    { t: 'boss', name: 'BIG BONG', s: 'BIG BONG 시계탑 무너뜨리기', why: '저 종소리가 알람 소리 같다' },
  ], out: ['시계탑이 멈췄다. 이제 아무도 출근 시간을 모른다.', '기차를 타고 바다 밑을 건넜다.', '도착하니 전부 파업 중이다. 부럽다.'] },
  { title: '파업', ms: [
    { t: 'named', names: ['cafetable', 'kiosk', 'baguettes'], n: 10, s: '카페 테이블 · 가판대 · 바게트 10개 부수기', why: '남들 쉬는 꼴을 못 보겠다' },
    { t: 'floor', n: 10, s: '층 있는 건물 10층 내려앉히기', why: '철탑도 층으로 친다' },
    { t: 'cave', n: 4, s: '건물 4채를 안에서 무너뜨리기', why: '샤토도 들어갈 수 있다' },
    { t: 'heli', n: 1, s: '공격 헬기 떨구기', why: '기갑사단부터 뜬다. 폭탄, 로켓, 탱크 포, 뛰어올라 망치' },
    { t: 'boss', name: '그 철탑', s: '그 철탑 무너뜨리기', why: '엽서에 나오는 그거' },
  ], out: ['철탑이 누웠다.', '이제 남은 건 제일 오래 버틴 것들뿐이다.', '사막으로 간다.'] },
  { title: '마지막 환승', ms: [
    { t: 'money', n: 8e9, s: '피해액 {n} 내기', why: '4500년 치 감가상각' },
    { t: 'bld', n: 12, s: '건물 12채 무너뜨리기', why: '모래바람보다 빠르게' },
    { t: 'inside', n: 40, s: '건물 안 가구 40개 부수기', why: '마지막이니 꼼꼼하게' },
    { t: 'ko', n: 40, s: '군인 40명 날려 보내기', why: '세상이 보낼 수 있는 건 다 보냈다. 다치진 않는다' },
    { t: 'boss', name: '피라미드', s: '도심의 피라미드 무너뜨리기', why: '4500년 버틴 걸 오늘 끝낸다' },
  ], out: ['세상을 한 바퀴 부쉈다. 이제야 좀 풀린다.', '집에 왔다. 씻고 누웠다.', '……알람이 울린다. 출근 시간이다.', '스토리 끝. 이제 박살낼 때마다 다음 나라로 넘어간다. 한 바퀴 더 돈다.'] },
];
// 장마다 끝은 같다: 그 나라를 박살내면(게이지 100%) 나라 보스가 나오고, 그놈을 잡으면 다음 나라로 넘어간다
for (const c of CH) c.ms.push({ t: 'razed', n: 100, s: '{c} 박살내기', why: '왼쪽 위 게이지가 100%가 될 때까지 부숴라' }, { t: 'guard', n: 1, last: 1, s: '{b} 격파', why: '이놈만 잡으면 다음 나라다. 빨간 표시를 보고 피해라' });
const NUM = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const won = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 });

let st = { ch: 0, m: 0, p: 0, seen: 0 }, wallMesh = null, wallMat = null, pollT = 0, wallT = 0, qEl = null, lastKey = '';
const cur = () => (st.ch < CH.length && !G.ta ? CH[st.ch].ms[st.m] : null);
const here = () => (G.inside ? G.inside.di : districtAt(P.x, P.z).i);

// ───────── 대사 창 ─────────
let lines = [], li = 0, after = null, open = false;
function say(title, list, then) {
  lines = list; li = 0; after = then || null; open = true;
  $('storyCh').textContent = title; $('storyText').textContent = lines[0]; $('storyNext').textContent = lines.length > 1 ? '다음' : '시작';
  $('story').hidden = false; G.paused = true; document.body.classList.add('modal-open'); SFX.engine(false); SFX.flame(false); $('storyNext').focus();
}
function next(skip) {
  if (!open) return;
  li = skip ? lines.length : li + 1;
  if (li < lines.length) { $('storyText').textContent = lines[li]; $('storyNext').textContent = li === lines.length - 1 ? '시작' : '다음'; SFX.tick(); return; }
  open = false; $('story').hidden = true; G.paused = false; document.body.classList.remove('modal-open');
  const f = after; after = null; if (Story.onClose) Story.onClose(); if (f) f();
}

// ───────── 나라 잠금 벽 ─────────
function buildWalls() {
  const sc = G.scene; if (wallMesh) { sc.remove(wallMesh); wallMesh.geometry.dispose(); wallMesh = null; }
  if (G.lock >= districts.length && !(G.only >= 0)) return;
  const g = new GB(), open2 = i => !shut(i), pos = [];
  const edge = (xa, za, xb, zb) => {               // 열린 나라와 닫힌 나라 사이 경계선
    const n = Math.round(Math.hypot(xb - xa, zb - za) / 4), dx = (xb - xa) / n, dz = (zb - za) / n;
    for (let k = 0; k < n; k++) g.box(xa + dx * (k + 0.5), 0.9, za + dz * (k + 0.5), dx ? 4 : 0.5, 0.45, dz ? 4 : 0.5, k % 2 ? 0x1b1b22 : 0xffd23f);
    for (let k = 0; k <= n; k += 3) g.box(xa + dx * k, 0, za + dz * k, 0.3, 1.35, 0.3, 0xe0322b);
    pos.push(xa, 0, za, xb, 0, zb, xb, 9, zb, xa, 0, za, xb, 9, zb, xa, 9, za);
  };
  for (let i = 0; i < districts.length; i++) {
    if (!open2(i)) continue; const c = i % COLS, r = Math.floor(i / COLS), x0 = c * D, z0 = r * D;
    if (c + 1 < COLS && !open2(i + 1)) edge(x0 + D, z0, x0 + D, z0 + D);
    if (c > 0 && !open2(i - 1)) edge(x0, z0, x0, z0 + D);
    if (r + 1 < ROWS && !open2(i + COLS)) edge(x0, z0 + D, x0 + D, z0 + D);
    if (r > 0 && !open2(i - COLS)) edge(x0, z0, x0 + D, z0);
  }
  if (!pos.length) return;
  wallMesh = new THREE.Mesh(g.build(), MAT); wallMesh.frustumCulled = false;
  if (!wallMat) wallMat = new THREE.MeshBasicMaterial({ color: 0xff4b3e, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
  const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const veil = new THREE.Mesh(vg, wallMat); veil.frustumCulled = false; wallMesh.add(veil);
  sc.add(wallMesh);
}

// ───────── 임무 ─────────
function label(m, C) { return m.s.replace('{n}', money(m.n, C)).replace('{c}', C.name).replace('{b}', BOSS[C.id] ? BOSS[C.id].name : '보스'); }
// 받침에 따라 조사를 고른다
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b); };
function show() {
  if (!qEl) qEl = $('quest'); if (!qEl) return;
  const m = cur();
  if (!m) { const key = 'done'; if (key !== lastKey) { lastKey = key; $('qCh').textContent = '스토리 완료'; $('qText').textContent = '자유 철거: 박살내면 다음 나라로'; $('qNum').textContent = ''; $('qFill').style.transform = 'scaleX(1)'; qEl.classList.add('done'); } return; }
  const C = districts[st.ch].c, n = ONE[m.t] ? 1 : m.n, p = Math.min(n, st.p);
  const num = m.t === 'money' ? money(p, C) + ' / ' + money(n, C) : m.t === 'razed' ? Math.floor(p) + '% / ' + n + '%' : n > 1 ? Math.floor(p) + ' / ' + n : '';
  const key = st.ch + ':' + st.m + ':' + num + ':' + (here() === st.ch);
  if (key === lastKey) return; lastKey = key; qEl.classList.remove('done');
  $('qCh').textContent = NUM[st.ch] + '장 ' + CH[st.ch].title + ' · ' + (st.m + 1) + '/' + CH[st.ch].ms.length;
  $('qText').textContent = (here() === st.ch ? '' : C.name + '에서: ') + label(m, C); $('qNum').textContent = num; $('qFill').style.transform = `scaleX(${n ? p / n : 0})`;
}
const ONE = { boss: 1, model: 1, guard: 1 };
function persist(now) { Save.S.story = { ch: st.ch, m: st.m, p: Math.floor(st.p), seen: st.seen }; G.dirty = true; if (now) G.saveNow = true; }
function clear(skipped) {
  const reward = 1e8 * (st.ch + 1) * (st.m + 1); G.money += reward; SFX.fanfare(); if (!skipped) BUS.emit('mission', st.ch);
  const ch = CH[st.ch], last = st.m === ch.ms.length - 1;
  if (!last) hud.toast(skipped ? '남은 게 없어서 넘어간다' : '임무 완료!', '보상 ₩' + won.format(reward));
  st.m++; st.p = 0;
  if (!last) { persist(true); show(); announce(); return; }
  // 장 끝: 그 나라는 박살났다. 다음 나라가 열리고, 만세 → 대사 → 순간이동 → 다음 나라 구호
  const bonus = 1e9 * (st.ch + 1), was = st.ch; G.money += bonus; st.ch++; st.m = 0; persist(true);
  G.lock = Math.min(districts.length, st.ch + 1); buildWalls(); show();
  move(districts[was], districts[st.ch < CH.length ? st.ch : 0], { title: NUM[was] + '장 ' + ch.title + ' 끝', lines: ch.out, bonus, end: st.ch >= CH.length });          // 마지막 장을 깨면 한국으로 돌아가 한 바퀴 더
}

// ───────── 나라 넘어가기 ─────────
// from을 박살냈다. '만세!'를 띄우고, (장 끝이면) 대사를 보여 주고, to로 옮긴 뒤 구호를 띄운다. to가 없으면 그 자리에 남는다.
let mv = null;
const PARTY = [0xffd23f, 0xff4b3e, 0x6fe3a1, 0x4ad0ff, 0xfffdf6, 0xf08030].map(h => new THREE.Color(h));
function confetti() { for (let i = 0; i < 26; i++) chunk(P.x + (Math.random() - 0.5) * 3, P.y + 1.5, P.z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 9, 7 + Math.random() * 8, (Math.random() - 0.5) * 9, 0.22, PARTY[i % PARTY.length]); }
function move(from, to, out) {
  if (mv) return; mv = { from, to, out, t: 0, ph: 0 }; G.hold = true;
  BUS.emit('stage'); hud.stage('만세!', josa(from.c.name, '은', '는') + ' 박살났다!'); SFX.fanfare(); confetti(); P.vy = Math.max(P.vy, 9);
}
function arrive() {
  const m = mv, to = m.to;
  if (to) { warp(to.spawn[0], to.spawn[1], to.spawn[2]); hud.fade(); SFX.door(); hud.stage(to.i > m.from.i ? '이번엔' : '한 바퀴 더!', josa(to.c.name, '을', '를') + ' 박살내자!', 'nx'); m.ph = 3; m.t = 0; if (Story.onUnlock) Story.onUnlock(to.i); }
  else { hud.stage(null); mv = null; G.hold = false; hud.toast('세계 철거왕', '아홉 나라를 전부 박살냈다' + (m.out ? ' · 보상 ₩' + won.format(m.out.bonus) : '')); }
  if (m.out) G.saveNow = true;
}
function stepMove(dt) {
  const m = mv; m.t += dt;
  if (m.ph === 0 && m.t > 1.1) { m.ph = 1; confetti(); }
  else if (m.ph === 1 && m.t > 2.6) {
    m.ph = 2; hud.stage(null);
    if (m.out) say(m.out.title, m.out.lines, arrive); else arrive();
  }
  else if (m.ph === 3 && m.t > 2.4) { hud.stage(null); mv = null; G.hold = false; if (m.out) hud.toast(m.out.end ? '세계 철거왕' : m.to.c.name + ' 해금!', (m.out.end ? '아홉 나라를 전부 박살냈다 · ' : '') + '보상 ₩' + won.format(m.out.bonus)); announce(); }
}
function announce() { const m = cur(); if (m) setTimeout(() => { if (cur() === m && !open) hud.toast(label(m, districts[st.ch].c), m.why || ''); }, 2700); }
function add(n) { const m = cur(); if (!m) return; st.p += n; G.dirty = true; const need = ONE[m.t] ? 1 : m.n; if (st.p >= need) clear(false); else show(); }
// 이름으로 찾는 목표가 그 나라에 아직 서 있는가
function standing(m, d) {
  if (m.t === 'boss') return d.towers.some(t => t.alive && t.def.name === m.name);
  if (m.t === 'model') return d.objs.some(o => o.alive && o.kind === 'bld' && o.def.model === m.name);
  return true;
}

export const Story = {
  onClose: null, onUnlock: null, say,
  get open() { return open; },
  get fresh() { return st.ch === 0 && st.m === 0 && st.p === 0 && !st.seen; },
  chapters: CH.length,
  // 저장 묶음에서 진행을 읽어 잠금과 표시를 맞춘다
  load() {
    const s = Save.S.story || {}; st = { ch: Math.min(CH.length, s.ch | 0), m: s.m | 0, p: +s.p || 0, seen: s.seen | 0 };
    if (st.ch < CH.length && st.m >= CH[st.ch].ms.length) st.m = 0;
    G.lock = Math.min(districts.length, st.ch + 1); lastKey = ''; buildWalls(); show();
  },
  // 처음 시작할 때 프롤로그를 보여 주고 then을 부른다
  intro(then) { if (!this.fresh) return then(); say('프롤로그', PROLOGUE, () => { st.seen = 1; persist(true); then(); announce(); }); },
  walls: () => buildWalls(),
  remind() { const m = cur(); if (m) hud.toast(label(m, districts[st.ch].c), m.why || ''); },
  init() {
    $('storyNext').addEventListener('click', () => next(false)); $('storySkip').addEventListener('click', () => next(true));
    addEventListener('keydown', e => { if (!open || e.repeat) return; if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') { e.preventDefault(); next(false); } else if (e.code === 'Escape') next(true); });
    const q = $('quest'); if (q) q.addEventListener('click', () => this.remind());
    BUS.on('earn', (o, got) => {
      const m = cur(); if (!m || o.di !== st.ch) return;
      if (m.t === 'money') add(got);
      else if (m.t === 'smash') { if (o.kind === 'prop' && !G.inside) add(1); }
      else if (m.t === 'inside') { if (o.kind === 'prop' && G.inside) add(1); }
      else if (m.t === 'bld') { if (o.kind === 'bld') add(1); }
      else if (m.t === 'car') { if (o.kind === 'car' && !o.army) add(1); }
      else if (m.t === 'named') { if (m.names.includes(o.def.name)) add(1); }
      else if (m.t === 'ram') { if (P.car && o !== P.car && o.kind !== 'tower') add(1); }
      else if (m.t === 'model') { if (o.kind === 'bld' && o.def.model === m.name) add(1); }
    });
    // 군대 임무
    const army = (t, f) => { const m = cur(); if (m && m.t === t && here() === st.ch && (!f || f(m))) add(1); };
    BUS.on('ko', type => { if (type === 'man' || type === 'cmd') army('ko'); else if (type === 'heli') army('heli'); });
    BUS.on('waveclear', () => army('wave')); BUS.on('escape', () => army('escape'));
    BUS.on('down', () => { const m = cur(); if (m && m.t === 'wave' && st.p > 0) { st.p = 0; show(); } });          // 기절하면 연달아 세던 건 처음부터
    BUS.on('hijack', type => army('hijack', m => !m.veh || m.veh === type));
    // 나라 보스를 잡았다. 이야기가 진행 중인 나라면 장이 끝나고, 아니면 (아직 깰 장이 있으면 그 나라로, 다 깼으면 다음 나라로) 넘어간다
    BUS.on('boss', (id, d) => {
      if (!d || G.ta) return;
      if (d.i === st.ch && st.ch < CH.length) { st.m = CH[st.ch].ms.length - 1; st.p = 0; return add(1); }
      const to = st.ch < CH.length ? districts[st.ch] : districts[(d.i + 1) % districts.length]; if (to !== d) move(d, to, null);
    });
    BUS.on('floor', t => { const m = cur(); if (m && m.t === 'floor' && t.di === st.ch) add(1); });
    BUS.on('tower', t => { const m = cur(); if (m && m.t === 'boss' && t.di === st.ch && t.def.name === m.name) add(1); });
    BUS.on('cave', o => { const m = cur(); if (m && m.t === 'cave' && o.di === st.ch) add(1); });
    BUS.on('scare', n => { const m = cur(); if (m && m.t === 'scare' && here() === st.ch) add(n); });
    BUS.on('wall', () => { if (wallT > 0) return; wallT = 2.5; if (G.ta) { hud.toast('구역 밖이다', '타임어택은 이 나라 안에서만'); SFX.tick(); return; } const d = districtAt(P.x + Math.sin(P.h) * 6, P.z + Math.cos(P.h) * 6); hud.toast('아직 못 가는 나라다', (d.i >= G.lock ? d.c.name + ': ' : '') + '앞 나라를 박살내면 열린다'); SFX.tick(); });
  },
  step(dt) {
    if (wallT > 0) wallT -= dt; if (wallMat) wallMat.opacity = 0.13 + Math.sin(G.time * 2) * 0.04;
    if (mv) { if (!open) stepMove(dt); return; }
    if (G.ta) return;
    pollT -= dt; if (pollT > 0) return; pollT = 0.5;
    const m = cur(); G.bossDue = -1; if (!m) return show();
    const d = districts[st.ch];
    if (m.t === 'combo') { if (here() === st.ch && G.combo > st.p) { st.p = G.combo; if (st.p >= m.n) return clear(false); } }
    else if (m.t === 'razed') { st.p = Math.min(100, d.done / (d.total * RAZE) * 100); if (st.p >= m.n) return clear(false); }
    else if ((m.t === 'boss' || m.t === 'model') && !standing(m, d)) return clear(true);            // 이미 부쉈으면 넘어간다
    else if (m.t === 'guard') { if (d.bossDone) return clear(true); G.bossDue = st.ch; }          // 다시 들어왔을 때도 보스는 기다리고 있다
    else if (d.razed) { st.m = CH[st.ch].ms.length - 1; st.p = 0; persist(true); lastKey = ''; show(); announce(); return; }            // 박살났으면 남은 임무는 건너뛰고 보스로 간다
    show();
  },
  get moving() { return !!mv; },
  get mission() { return cur(); },
  state() { return st; },
};
