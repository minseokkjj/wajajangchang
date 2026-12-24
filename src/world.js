import { THREE, G, MAT, cloneMat, rng, clamp, MOBILE } from './core.js';
import { GB } from './geo.js';
import { MODELS } from './assets.js';
import { DEF, VEH, FLOOR, KRB } from './props.js';
import { SITES } from './sites.js';
import { COUNTRIES, weighted } from './data.js';

// 동네 하나는 블록 NB×NB칸. 그중 남동쪽 (HZ..NB-1)칸은 안쪽 길을 없애고 한 덩어리 전통 구역(HS×HS)으로 쓴다.
export const ROAD = 9, BLOCK = 38, STEP = 47, NB = 4, HZ = 2, D = NB * STEP + ROAD, HS = (NB - HZ) * STEP - ROAD, COLS = 3, ROWS = 3, WW = D * COLS, WH = D * ROWS;
const BS = 10;                      // 건물 모델 배율
export const districts = [];
export const towers = [];

// ───────── 충돌용 격자 ─────────
// 건물 안(실내)은 지도 남쪽 바깥 먼 곳에 따로 차린다. 충돌 격자를 거기까지 늘려 둔다.
export const ROOM = [WW / 2, WH + 300];
const CELL = 8, GW = Math.ceil(WW / CELL), GH = Math.ceil((WH + 360) / CELL);
const grid = Array.from({ length: GW * GH }, () => []);
export function gridAdd(o) {
  const x0 = clamp(Math.floor((o.x - o.ex) / CELL), 0, GW - 1), x1 = clamp(Math.floor((o.x + o.ex) / CELL), 0, GW - 1);
  const z0 = clamp(Math.floor((o.z - o.ez) / CELL), 0, GH - 1), z1 = clamp(Math.floor((o.z + o.ez) / CELL), 0, GH - 1);
  o.cells = [];
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const i = z * GW + x; grid[i].push(o); o.cells.push(i); }
}
export function gridRemove(o) {
  if (!o.cells) return;
  for (const i of o.cells) { const a = grid[i], k = a.indexOf(o); if (k >= 0) { a[k] = a[a.length - 1]; a.pop(); } }
  o.cells = null;
}
let stamp = 0;
export function query(x, z, r, out) {
  out.length = 0; stamp++;
  const x0 = clamp(Math.floor((x - r) / CELL), 0, GW - 1), x1 = clamp(Math.floor((x + r) / CELL), 0, GW - 1);
  const z0 = clamp(Math.floor((z - r) / CELL), 0, GH - 1), z1 = clamp(Math.floor((z + r) / CELL), 0, GH - 1);
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
    const a = grid[cz * GW + cx];
    for (let i = 0; i < a.length; i++) { const o = a[i]; if (o.stamp !== stamp) { o.stamp = stamp; out.push(o); } }
  }
  return out;
}

// ───────── 인스턴스 행렬 ─────────
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _ax = new THREE.Vector3(), _q2 = new THREE.Quaternion();
export function sync(o) {
  if (o.ta) { _q.setFromAxisAngle(_ax.set(o.tax, 0, o.taz), o.ta); _e.set(0, o.ry + o.rot, 0, 'YXZ'); _q.multiply(_q2.setFromEuler(_e)); }   // 쓰러지는 중
  else { _e.set(o.rx, o.ry + o.rot, o.rz, 'YXZ'); _q.setFromEuler(_e); }
  _p.set(o.x, o.y, o.z); _s.set(o.sx, o.sy, o.sz);
  if (o.solo) { o.solo.position.copy(_p); o.solo.quaternion.copy(_q); o.solo.scale.copy(_s); return; }
  _m.compose(_p, _q, _s); o.mesh.setMatrixAt(o.idx, _m); o.mesh.instanceMatrix.needsUpdate = true;
}
export function setTint(o, c) { if (o.solo) { o.solo.material.color.copy(c); return; } o.mesh.setColorAt(o.idx, c); o.mesh.instanceColor.needsUpdate = true; }
// 플레이어가 탄 차는 블록 묶음에서 떼어 낸다. 멀리 몰고 가도 원래 블록이 화면 밖이라고 같이 사라지지 않게.
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
export function detach(o, scene) {
  if (o.solo) return;
  o.mesh.setMatrixAt(o.idx, ZERO); o.mesh.instanceMatrix.needsUpdate = true;
  const c = new THREE.Color(); o.mesh.getColorAt(o.idx, c);
  o.solo = new THREE.Mesh(o.def.geo, cloneMat()); o.solo.castShadow = o.solo.receiveShadow = true; o.solo.material.color.copy(c); scene.add(o.solo); sync(o);
}
// 물체가 속한 블록 번호. 전통 구역은 네 칸을 한 묶음으로 그려서, 같은 모양이 칸마다 따로 그려지지 않게 한다.
const blockOf = (d, x, z) => { const bz = clamp(Math.floor((z - d.oz - ROAD / 2) / STEP), 0, NB - 1), bx = clamp(Math.floor((x - d.ox - ROAD / 2) / STEP), 0, NB - 1); return bx >= HZ && bz >= HZ ? HZ * NB + HZ : bz * NB + bx; };

// ───────── 간판 아틀라스 ─────────
// [글자, 바탕색, 글자색(없으면 자동), 테두리 없음]
const NAMED = [['BIG BONG', '#1d2a44', '#f2c230'], ['보람없는병원', '#1f9d55'], ['야근타워', '#222230'], ['응급실', '#d21f1f'], ['DINER 24H', '#c9302c'], ['CHỢ', '#f2c230'], ['火锅城', '#d21f1f'], ['五重塔', '#222230'],
  ['영끌캐슬', '#ece8df', '#3a4a6a', 1], ['101동', '#4a78b8', '#ffffff', 1], ['102동', '#5a9a6a', '#ffffff', 1],
  // 전통 구역 현판
  ['와장문', '#1b1b22', '#f2f0ea'], ['철거전', '#1b1b22', '#f2f0ea'], ['대웅전', '#2a2018', '#e9b320'], ['神社', '#4a3428', '#e9b320'], ['城', '#1b1b22', '#e9b320'], ['皇宮', '#1d3f8f', '#e9b320'],
  ['CAPITOL-ISH', '#eeece6', '#3a3a44', 1], ['WAJANGWOOD', '#f6f4ee', '#22222a', 1], ['HOÀNG THÀNH', '#7a2f25', '#e9b320'], ['วัด', '#9c1f1f', '#e9b320'], ['CASTLE', '#4a4f5a', '#f2f0ea'], ['CHÂTEAU', '#ece2d0', '#3a4a6a'], ['MOULIN ROSE', '#9c1f2f', '#f2c230']];
const BANNERS = [['경축 재개발 확정', '#d21f1f'], ['철거 예정 조합원 일동', '#1d3f8f'], ['임대 문의 환영', '#d21f1f'], ['분양 완판 기원', '#1d3f8f'], ['주차 금지 견인 조치', '#d21f1f'], ['개업 축하 떡 돌립니다', '#1f7a4d']];
const VILLAS = ['무지개빌라', '은하빌라', '청솔빌라', '우정빌라', '장미빌라', '샛별빌라'];
export const SIGN = { mat: null, named: {}, banners: [], villas: [] };
function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.3 * (n >> 16) + 0.59 * (n >> 8 & 255) + 0.11 * (n & 255)) / 255; }
function buildSignAtlas() {
  // 2048×4096 기준으로 그린다. 왼쪽 절반은 가로 간판(256×64) 256칸, 오른쪽 절반은 세로 간판(64×256) 256칸.
  const S = MOBILE ? 1024 : 2048, cv = document.createElement('canvas'); cv.width = S; cv.height = S * 2;
  const c = cv.getContext('2d'); c.scale(S / 2048, S / 2048);
  const FONT = '"Black Han Sans","Noto Sans KR","Noto Sans CJK KR","Noto Sans JP","Noto Sans SC","Noto Sans Thai","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  let bi = 0, li = 0;
  const ink = bg => lum(bg) < 0.55 ? (bg === '#222230' ? '#f2c230' : '#fffdf6') : (bg === '#f2c230' ? '#b01818' : '#1b1626');
  const board = (text, bg, fg, plain) => {
    const x = (bi % 4) * 256, y = Math.floor(bi / 4) * 64; bi++;
    c.fillStyle = bg; c.fillRect(x, y, 256, 64);
    if (!plain) { c.strokeStyle = lum(bg) < 0.55 ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.4)'; c.lineWidth = 4; c.strokeRect(x + 4, y + 4, 248, 56); }
    let fs = 42; c.font = `900 ${fs}px ${FONT}`; const w = c.measureText(text).width; if (w > 226) { fs = Math.floor(fs * 226 / w); c.font = `900 ${fs}px ${FONT}`; }
    c.fillStyle = fg || ink(bg); c.fillText(text, x + 128, y + 34);
    return [x / 2048, 1 - (y + 64) / 4096, (x + 256) / 2048, 1 - y / 4096];
  };
  const blade = (text, bg, fg) => {
    const x = 1024 + (li % 16) * 64, y = Math.floor(li / 16) * 256; li++;
    c.fillStyle = bg; c.fillRect(x, y, 64, 256);
    c.strokeStyle = lum(bg) < 0.55 ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.4)'; c.lineWidth = 4; c.strokeRect(x + 3, y + 3, 58, 250);
    const ch = [...text.replace(/ /g, '')], step = 236 / ch.length, fs = Math.min(50, step * 0.92); c.font = `900 ${fs}px ${FONT}`;
    c.fillStyle = fg || ink(bg);
    ch.forEach((t, i) => c.fillText(t, x + 32, y + 12 + (i + 0.5) * step));
    return [x / 2048, 1 - (y + 256) / 4096, (x + 64) / 2048, 1 - y / 4096];
  };
  const HOT = ['#e0322b', '#1f5fd0', '#1f9d55', '#f08030', '#7a2fb0', '#1b1626'];
  for (const C of COUNTRIES) {
    C._boards = []; C._blades = [];
    const nb = C.nBoards || 19, nl = C.blade ? (C.nBlades || 40) : 0;
    for (let i = 0; i < nb; i++) { const bg = C.signBg[(i * 5 + 1) % C.signBg.length]; C._boards.push(board(C.signs[i % C.signs.length], bg, C.kr && bg === '#fffdf6' ? HOT[i % HOT.length] : null)); }
    for (let i = 0; i < nl; i++) { const bg = C.signBg[(i * 7 + 2) % C.signBg.length]; C._blades.push(blade(C.signs[(i * 3 + 5) % C.signs.length], bg, C.kr && bg === '#fffdf6' ? HOT[(i + 2) % HOT.length] : null)); }
  }
  for (const [t, bg, fg, plain] of NAMED) SIGN.named[t] = board(t, bg, fg, plain);
  for (const [t, fg] of BANNERS) SIGN.banners.push(board(t, '#fffdf6', fg, 1));
  for (const t of VILLAS) SIGN.villas.push(board(t, '#3a3a44', '#fffdf6', 1));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  SIGN.mat = new THREE.MeshBasicMaterial({ map: tex });
}

// 간판 사각형 하나. n은 간판이 바라보는 방향(x,z).
function signQuad(sg, cx, cy, cz, nx, nz, w, h, uv) {
  const rx = nz, rz = -nx, b = sg.p.length / 3, hw = w / 2, hh = h / 2;
  sg.p.push(cx - rx * hw, cy - hh, cz - rz * hw, cx + rx * hw, cy - hh, cz + rz * hw, cx + rx * hw, cy + hh, cz + rz * hw, cx - rx * hw, cy + hh, cz - rz * hw);
  sg.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
  sg.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
}

// ───────── 물체 만들기 ─────────
const WHITE = new THREE.Color(1, 1, 1), _tc = new THREE.Color();
function mk(d, kind, def, x, z, ry, o) {
  const ob = {
    kind, def, di: d.i, x, y: 0, z, ry, rx: 0, rz: 0, rot: def.rot || 0, sx: def.s, sy: def.s, sz: def.s,
    hp: def.hp * d.hpm, max: def.hp * d.hpm, val: Math.round(def.val * d.mul), alive: true, solid: true, dyn: false, fire: 0, burn: 0, tint: def.tint ? (def.tintC || (def.tintC = new THREE.Color(def.tint))) : WHITE,
    mesh: null, idx: 0, ex: 0, ez: 0, r: def.r || 0, cells: null, stamp: 0,
  };
  if (o) Object.assign(ob, o);
  d.objs.push(ob);
  const by = d.blocks[blockOf(d, x, z)].byGeo; let list = by.get(def.geo); if (!list) by.set(def.geo, list = []); list.push(ob);
  d.total += ob.val;
  return ob;
}
function prop(d, name, x, z, ry = 0, o) {
  const def = DEF[name]; if (!def) return null;
  const ob = mk(d, 'prop', def, x, z, ry, o);
  const e = def.tr || (def.thin ? Math.max(def.w, def.d) / 2 : Math.max(def.r, 0.3)); ob.ex = ob.ez = e; ob.touch = !!def.thin;
  if (def.thin || def.ghost) ob.solid = false;
  gridAdd(ob); if (def.slots) slotSigns(d, d.R, ob); return ob;
}
function car(d, name, x, z, h) {
  const def = VEH[name]; if (!def) return null;
  const ob = mk(d, 'car', def, x, z, h, { vx: 0, vz: 0, spd: 0 });
  ob.ex = ob.ez = def.len / 2; gridAdd(ob); return ob;
}
// 동네 묶음에 속하지 않는 물체(지나다니는 차, 배달 로봇, 드론, 실내 가구). 인스턴스가 아니라 메시 하나로 그리고, 부서지면 스스로 장면에서 빠진다.
export function spawnFree(scene, di, kind, def, x, z, ry = 0, o) {
  const d = districts[di];
  const ob = {
    kind, def, di, x, y: 0, z, ry, rx: 0, rz: 0, rot: def.rot || 0, sx: def.s, sy: def.s, sz: def.s,
    hp: def.hp * d.hpm, max: def.hp * d.hpm, val: Math.round(def.val * d.mul), alive: true, solid: true, dyn: false, fire: 0, burn: 0, tint: def.tint ? (def.tintC || (def.tintC = new THREE.Color(def.tint))) : WHITE,
    mesh: null, idx: 0, ex: 0, ez: 0, r: def.r || 0, cells: null, stamp: 0, free: true, done: false,
  };
  if (kind === 'car') { ob.vx = ob.vz = 0; ob.spd = 0; ob.ex = ob.ez = def.len / 2; }
  else { const e = def.tr || (def.thin ? Math.max(def.w, def.d) / 2 : Math.max(def.r, 0.3)); ob.ex = ob.ez = e; ob.touch = !!def.thin; if (def.thin || def.ghost) ob.solid = false; }
  if (o) Object.assign(ob, o);
  ob.solo = new THREE.Mesh(def.geo, cloneMat()); ob.solo.castShadow = ob.solo.receiveShadow = true; ob.solo.material.color.copy(ob.tint); scene.add(ob.solo);
  sync(ob); gridAdd(ob); return ob;
}
export function dropFree(o, scene) {
  if (o.cells) gridRemove(o); o.alive = false; o.fire = 0;
  if (o.solo && !o.done) { scene.remove(o.solo); o.solo.material.dispose(); } o.done = true;
}
const BLD = {};
function bldDef(model) {
  const k = KRB[model];
  if (k && !BLD[model]) BLD[model] = { model, geo: k.geo, pal: k.pal, s: 1, w: k.w, d: k.d, h: k.h, hp: 110 + k.w * k.d * k.h * 0.1, val: Math.round(k.w * k.d * k.h * 150000), flam: 1, slots: k.slots, own: 1 };
  if (!BLD[model]) { const m = MODELS[model]; const w = m.sx * BS, dd = m.sz * BS, h = m.sy * BS; BLD[model] = { model, geo: m.geo, pal: m.pal, s: BS, w, d: dd, h, hp: 110 + w * dd * h * 0.1, val: Math.round(w * dd * h * 150000), flam: 1 }; }
  return BLD[model];
}
function bld(d, model, x, z, ry, tint) {
  const def = bldDef(model), side = Math.abs(Math.sin(ry)) > 0.5;
  const ob = mk(d, 'bld', def, x, z, ry, { tint, hw: side ? def.d / 2 : def.w / 2, hd: side ? def.w / 2 : def.d / 2, h: def.h });
  ob.ex = ob.hw; ob.ez = ob.hd; gridAdd(ob); return ob;
}

// 층층이 쌓인 건물. 맞을 때마다 맨 아래층이 꺼지고 윗층이 내려앉는다.
function tower(d, type, cx, cz, w, dep, floors, fh, o = {}) {
  const F = FLOOR[type];
  const t = {
    kind: 'tower', type, di: d.i, x: cx, z: cz, y: 0, hw: w / 2, hd: dep / 2, ex: w / 2, ez: dep / 2, floors: [], fh, alive: true,
    solid: !o.lobby, lobby: !!o.lobby, lobbyH: o.lobby ? (o.lobbyH || 4.5) : 0, nocut: !!o.nocut, crushed: false, lobbyObjs: [], gone: 0, fire: 0, burn: 0,
    def: { pal: F.pal, flam: o.flam ? 1 : 0, name: o.label || o.name || type }, hpPer: (o.hpPer || 260) * d.hpm, val: Math.round((o.val || w * dep * fh * 200000) * d.mul), cells: null, stamp: 0, cut: false, sg: null,
  };
  t.max = t.hp = floors * t.hpPer; t.h = t.lobbyH + floors * fh;
  // 맨 위층만 다른 모양(시계, 첨탑, 금빛 꼭지)을 쓰는 탑은 그 층을 따로 그린다
  const CF = o.cap && floors > 1 ? FLOOR[o.cap] : null, grp = d.blocks[blockOf(d, cx, cz)].group;
  const mesh = new THREE.InstancedMesh(F.geo, MAT, CF ? floors - 1 : floors); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if (CF) { const cm = new THREE.InstancedMesh(CF.geo, MAT, 1); cm.frustumCulled = false; cm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); cm.castShadow = cm.receiveShadow = true; t.cap = cm; grp.add(cm); }
  for (let i = 0; i < floors; i++) {
    const k = 1 - i * (o.taper || 0), top = CF && i === floors - 1;
    const f = { kind: 'floor', t, x: cx, z: cz, y: t.lobbyH + i * fh, ty: t.lobbyH + i * fh, vy: 0, sx: w * k, sy: fh, sz: dep * k, ry: 0, rx: 0, rz: 0, rot: 0, mesh: top ? t.cap : mesh, idx: top ? 0 : i, alive: true, sq: 0 };
    t.floors.push(f); sync(f); f.mesh.setColorAt(f.idx, i === 0 && o.baseTint ? _tc.set(o.baseTint) : o.tint ? _tc.set(o.tint) : WHITE);
  }
  mesh.castShadow = mesh.receiveShadow = true; t.mesh = mesh; grp.add(mesh); d.total += t.val * floors; d.towers.push(t); towers.push(t); gridAdd(t);
  if (o.name && SIGN.named[o.name]) {   // 옥상 간판
    t.sg = [d.sg.p.length / 3, 4];
    signQuad(d.sg, cx, t.h + 1.6, cz + dep / 2 * (1 - (floors - 1) * (o.taper || 0)) - 0.4, 0, 1, Math.min(w * 0.8, 14), Math.min(w * 0.2, 3.5), SIGN.named[o.name]);
  } else if (o.plaque && SIGN.named[o.plaque]) {   // 처마 밑 현판
    const pw = o.pw || 4.4; t.sg = [d.sg.p.length / 3, 4];
    signQuad(d.sg, cx, t.lobbyH + fh * (o.py || 0.8), cz + dep / 2 * (o.pz || 1) + 0.1, 0, 1, pw, pw / 4, SIGN.named[o.plaque]);
  }
  return t;
}

// ───────── 동네 하나 ─────────
const inH = (bx, bz) => bx >= HZ && bz >= HZ;
function ground(d) {
  const C = d.c, g = d.gb, ox = d.ox, oz = d.oz, ASPH = C.asph || 0x3b3d45;
  g.quad(ox, oz, ox + D, oz + D, 0, ASPH);
  for (let bz = 0; bz < NB; bz++) for (let bx = 0; bx < NB; bx++) {
    if (inH(bx, bz)) continue;
    const x0 = ox + ROAD + bx * STEP, z0 = oz + ROAD + bz * STEP;
    g.quad(x0, z0, x0 + BLOCK, z0 + BLOCK, 0.03, C.pave);
    g.quad(x0 + 3, z0 + 3, x0 + BLOCK - 3, z0 + BLOCK - 3, 0.05, C.yard);
    if (C.kr) {      // 보도 위 노란 점자블록
      const a = 1.7, b = BLOCK - 1.7, Y = 0xe3b93a;
      g.quad(x0 + a, z0 + a, x0 + b, z0 + a + 0.3, 0.06, Y).quad(x0 + a, z0 + b - 0.3, x0 + b, z0 + b, 0.06, Y).quad(x0 + a, z0 + a, x0 + a + 0.3, z0 + b, 0.06, Y).quad(x0 + b - 0.3, z0 + a, x0 + b, z0 + b, 0.06, Y);
    }
  }
  { const x0 = ox + ROAD + HZ * STEP, z0 = oz + ROAD + HZ * STEP; g.quad(x0, z0, x0 + HS, z0 + HS, 0.03, C.pave); g.quad(x0 + 1.6, z0 + 1.6, x0 + HS - 1.6, z0 + HS - 1.6, 0.05, C.hg || C.yard); }      // 전통 구역 바닥
  if (C.kr) { g.quad(ox + ROAD + 4, oz + 2 * STEP, ox + ROAD + BLOCK - 4, oz + 2 * STEP + ROAD, 0.012, 0xa8483c); g.quad(ox + ROAD + 4, oz + STEP + 6.1, ox + D - 4, oz + STEP + 6.3, 0.02, 0x3b78c4); }   // 어린이보호구역, 버스차로
  const gone = (r, k) => r > HZ && r < NB && k >= HZ;       // 전통 구역 안에서 없앤 길
  for (let r = 0; r <= NB; r++) {
    const c = r * STEP + ROAD / 2;
    if (C.kr) for (let k = 0; k < NB; k++) for (const o of [-0.22, 0.1]) {       // 노란 실선 두 줄
      if (gone(r, k)) continue;
      const u0 = ROAD + k * STEP + 3.4, u1 = ROAD + k * STEP + BLOCK - 3.4;
      g.quad(ox + c + o, oz + u0, ox + c + o + 0.12, oz + u1, 0.02, C.line); g.quad(ox + u0, oz + c + o, ox + u1, oz + c + o + 0.12, 0.02, C.line);
    }
    else for (let u = 0; u < D; u += 6) {
      if (u % STEP < ROAD + 1 || (u + 3) % STEP < ROAD || gone(r, Math.floor(u / STEP))) continue;
      g.quad(ox + c - 0.12, oz + u, ox + c + 0.12, oz + u + 3, 0.02, C.line);
      g.quad(ox + u, oz + c - 0.12, ox + u + 3, oz + c + 0.12, 0.02, C.line);
    }
    for (let r2 = 0; r2 <= NB; r2++) {            // 횡단보도
      const X = ox + r * STEP, Z = oz + r2 * STEP;
      for (let k = 0; k < 6; k++) {
        const a = 0.9 + k * 1.3;
        if (r2 < NB && !gone(r, r2)) g.quad(X + a, Z + ROAD + 0.6, X + a + 0.6, Z + ROAD + 3, 0.02, 0xe8e8e8);
        if (r < NB && !gone(r2, r)) g.quad(X + ROAD + 0.6, Z + a, X + ROAD + 3, Z + a + 0.6, 0.02, 0xe8e8e8);
      }
    }
  }
}

function fillRow(R, L, a, b, place) {
  const picks = []; let u = a, maxD = 0;
  for (let n = 0; n < 12; n++) {
    let def = bldDef(L[Math.floor(R() * L.length)]), t = 0;
    while (u + def.w > b && t++ < 6) def = bldDef(L[Math.floor(R() * L.length)]);
    if (u + def.w > b) break;
    picks.push(def); u += def.w + 0.4;
  }
  if (!picks.length) return 0;
  u = a + (b - (u - 0.4)) / 2;
  for (const def of picks) { place(def, u + def.w / 2); u += def.w + 0.4; if (def.d > maxD) maxD = def.d; }
  return maxD;
}

// 건물·소품이 가진 간판 자리마다 간판을 단다. 자리는 물체 기준 좌표라 방향에 맞춰 돌린다.
function slotSigns(d, R, ob) {
  const C = d.c, def = ob.def, cs = Math.cos(ob.ry), sn = Math.sin(ob.ry), start = d.sg.p.length / 3, off = 0.09;
  for (const s of def.slots) {
    const lnx = s.nx || 0, lnz = s.nz === undefined ? (lnx ? 0 : 1) : s.nz, lx = s.x + lnx * off, lz = (s.z === undefined ? def.d / 2 : s.z) + lnz * off;
    const wx = ob.x + lx * cs + lz * sn, wz = ob.z - lx * sn + lz * cs, nx = lnx * cs + lnz * sn, nz = -lnx * sn + lnz * cs;
    if (s.k === 'blade') { const uv = C._blades[Math.floor(R() * C._blades.length)], px = wx + nx * 0.7, pz = wz + nz * 0.7; signQuad(d.sg, px, s.y, pz, nz, -nx, 1.15, s.h, uv); signQuad(d.sg, px, s.y, pz, -nz, nx, 1.15, s.h, uv); continue; }
    const uv = s.t ? SIGN.named[s.t] : s.k === 'banner' ? SIGN.banners[(ob.pick === undefined ? (ob.pick = Math.floor(R() * SIGN.banners.length)) : ob.pick)] : s.k === 'villa' ? SIGN.villas[Math.floor(R() * SIGN.villas.length)] : C._boards[Math.floor(R() * C._boards.length)];
    signQuad(d.sg, wx, s.y, wz, nx, nz, s.w, s.h, uv);
  }
  ob.sg = [start, d.sg.p.length / 3 - start];
}

function addSign(d, R, ob, nx, nz) {
  if (ob.def.slots) return slotSigns(d, R, ob);
  const C = d.c, def = ob.def, fx = ob.x + nx * (nx ? ob.hw : 0), fz = ob.z + nz * (nz ? ob.hd : 0), wAlong = nz ? ob.hw * 2 : ob.hd * 2;
  const start = d.sg.p.length / 3;
  if (C.blade && R() < 0.75 && def.h > 7) {
    const uv = C._blades[Math.floor(R() * C._blades.length)], side = R() < 0.5 ? -1 : 1, hgt = Math.min(4.4, def.h - 3.5), off = (wAlong / 2 - 0.6) * side;
    const px = fx + nx * 0.75 + nz * off, pz = fz + nz * 0.75 - nx * off;
    signQuad(d.sg, px, 3 + hgt / 2, pz, nz, -nx, 1.1, hgt, uv); signQuad(d.sg, px, 3 + hgt / 2, pz, -nz, nx, 1.1, hgt, uv);
  } else {
    const uv = C._boards[Math.floor(R() * C._boards.length)], w = Math.min(wAlong * 0.72, 6.4);
    signQuad(d.sg, fx + nx * 0.18, Math.min(def.h - 0.9, 3.9), fz + nz * 0.18, nx, nz, w, w / 4, uv);
  }
  ob.sg = [start, d.sg.p.length / 3 - start];
}

function block(d, R, bx, bz, special, trad) {
  const C = d.c, x0 = d.ox + ROAD + bx * STEP, z0 = d.oz + ROAD + bz * STEP, x1 = x0 + BLOCK, z1 = z0 + BLOCK;
  const tint = () => new THREE.Color(C.tints[Math.floor(R() * C.tints.length)]);
  if (special) special(d, R, x0, z0);
  else {
    const L = trad && C.trad ? C.trad : C.blds;
    const dS = fillRow(R, L, x0 + 3, x1 - 3, (def, u) => addSign(d, R, bld(d, modelOf(def), u, z1 - 3 - def.d / 2, 0, tint()), 0, 1));
    const dN = fillRow(R, L, x0 + 3, x1 - 3, (def, u) => addSign(d, R, bld(d, modelOf(def), u, z0 + 3 + def.d / 2, Math.PI, tint()), 0, -1));
    const zA = z0 + 3 + dN + 0.6, zB = z1 - 3 - dS - 0.6;
    fillRow(R, L, zA, zB, (def, u) => addSign(d, R, bld(d, modelOf(def), x0 + 3 + def.d / 2, u, -Math.PI / 2, tint()), -1, 0));
    fillRow(R, L, zA, zB, (def, u) => addSign(d, R, bld(d, modelOf(def), x1 - 3 - def.d / 2, u, Math.PI / 2, tint()), 1, 0));
  }
  const taken = [];
  if (C.kr) {
    for (let k = 0; k < 5; k++) { prop(d, 'kpole', x0 + 0.5 + k * 9.25, z0 + 0.6, 0); taken.push(x0 + 0.5 + k * 9.25, z0 + 0.6); }
    for (const x of [x0 + 1.3, x1 - 1.3]) if (R() < 0.6) { prop(d, 'shade', x, z1 - 1.3); taken.push(x, z1 - 1.3); }
    prop(d, 'tlight', x1 - 0.7, z0 + 0.7, 0); taken.push(x1 - 0.7, z0 + 0.7);
    if (R() < 0.5) { const x = x0 + 13 + R() * 12; prop(d, 'busstop', x, z1 - 1.25, 0); taken.push(x, z1 - 1.25, x - 2, z1 - 1.25, x + 2, z1 - 1.25); }
  }
  // 길거리 소품: 보도 위에 띄엄띄엄
  for (let s = 0; s < 4; s++) for (let k = 0; k < 5; k++) {
    if (R() > 0.72) continue;
    const u = 4 + k * 7.5 + (R() - 0.5) * 3, name = weighted(trad && !special && C.tprops ? C.tprops : C.props, R());
    const px = s === 0 ? x0 + u : s === 1 ? x0 + u : s === 2 ? x0 + 1.1 : x1 - 1.1;
    const pz = s === 0 ? z1 - 1.1 : s === 1 ? z0 + 1.1 : z0 + u; const ry = s === 0 ? 0 : s === 1 ? Math.PI : s === 2 ? -Math.PI / 2 : Math.PI / 2;
    let clash = false; for (let t = 0; t < taken.length; t += 2) if (Math.abs(taken[t] - px) < 1.7 && Math.abs(taken[t + 1] - pz) < 1.7) clash = true;
    if (clash) continue;
    prop(d, name, px, pz, ry + (DEF[name] && DEF[name].r < 0.5 && DEF[name].r > 0 ? R() * 6.28 : 0));
  }
  // 길가에 세워 둔 탈것. 가끔 중장비가 섞인다.
  for (let s = 0; s < 4; s++) for (let k = 0; k < 4; k++) {
    if (R() > C.carRate) continue;
    const u = 6 + k * 8.6, hv = R(), name = hv < 0.07 ? HEAVY[Math.floor(hv / 0.07 * 3)] : weighted(C.cars, R()), small = VEH[name].len < 2.5, off = small ? 0.9 : 1.5;
    const flip = R() < 0.5 ? Math.PI : 0;
    if (s === 0) car(d, name, x0 + u, z1 + off, Math.PI / 2 + flip); else if (s === 1) car(d, name, x0 + u, z0 - off, Math.PI / 2 + flip);
    else if (s === 2) car(d, name, x0 - off, z0 + u, flip); else car(d, name, x1 + off, z0 + u, flip);
  }
}
const modelOf = def => def.model;

// ───────── 나라별 명소 블록 ─────────
function lobbyTower(d, type, cx, cz, w, dep, floors, fh, name, val) {
  const t = tower(d, type, cx, cz, w, dep, floors, fh, { lobby: true, name, val, hpPer: 300, flam: 1 });
  const add = o => { if (o) { o.lob = t; t.lobbyObjs.push(o); } return o; };
  const nx = Math.round(w / 7.2), nz = Math.round(dep / 10);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) add(prop(d, 'pillar', cx - w / 2 + 0.8 + i * (w - 1.6) / nx, cz - dep / 2 + 0.8 + j * (dep - 1.6) / nz));
  for (let x = -w / 2 + 1.5; x < w / 2; x += 3) { if (Math.abs(x) > 3.1) add(prop(d, 'glasswall', cx + x, cz + dep / 2, 0)); add(prop(d, 'glasswall', cx + x, cz - dep / 2, 0)); }
  for (let z = -dep / 2 + 1.5; z < dep / 2; z += 3) { add(prop(d, 'glasswall', cx - w / 2, cz + z, Math.PI / 2)); add(prop(d, 'glasswall', cx + w / 2, cz + z, Math.PI / 2)); }
  return { t, add };
}
const SPECIAL = {
  kr_hospital(d, R, x0, z0) {
    const cx = x0 + 19, cz = z0 + 16, { add } = lobbyTower(d, 'hosp', cx, cz, 30, 22, 7, 3.4, '보람없는병원', 1.2e9);
    const P = (n, x, z, ry = 0) => add(prop(d, n, cx + x, cz + z, ry));
    P('reception', 0, 7.5, 0); P('chairs', -7, 8, Math.PI); P('chairs', 7, 8, Math.PI); P('chairs', -7, 6, Math.PI); P('chairs', 7, 6, Math.PI);
    P('ct', -10, -6.5, 0); P('ct', -4.5, -6.5, 0); P('mri', 9.5, -7, 0); P('xray', 2.5, -8, 0); P('monitorcart', -12.5, -3, 0.5); P('monitorcart', 6.5, -3.5, -0.6); P('monitorcart', -1, -4, 0);
    for (let i = 0; i < 4; i++) { P('bed', -12 + i * 3, 1.5, 0); P('ivpole', -10.9 + i * 3, 0.8, 0); }
    P('bed', 9, 2, 0.2); P('bed', 12, 1.6, -0.1); P('ivpole', 10.4, 1.2); P('wheelchair', 3, 4, 2); P('wheelchair', 5, 2.5, 0.7); P('wheelchair', -3.5, 3.5, -1); P('defib', 13.6, 6, 0); P('defib', -13.6, 6, 0); P('vending', 13, 9, Math.PI); P('watercooler', -13, 9, Math.PI);
    prop(d, 'wheelchair', cx - 9, z0 + 31, 0.4); prop(d, 'wheelchair', cx + 10, z0 + 33, 2.1); prop(d, 'bench', cx - 12, z0 + 30, 0); prop(d, 'bench', cx + 8, z0 + 30, 0); prop(d, 'ginkgo', x0 + 3, z0 + 35); prop(d, 'subway', x0 + 33.6, z0 + 32.6, 0);
    car(d, 'ambulance', cx - 5, z0 + 33.5, Math.PI / 2); car(d, 'ambulance', cx + 5, z0 + 33.5, -Math.PI / 2);
    const s = d.sg.p.length / 3; signQuad(d.sg, cx, 3.9, cz + 11.2, 0, 1, 5, 1.25, SIGN.named['응급실']); d.towers[d.towers.length - 1].sg[1] += d.sg.p.length / 3 - s;
  },
  kr_apt(d, R, x0, z0) {
    const cx = x0 + 19;
    slotSigns(d, R, bld(d, 'kr/apt-0', cx, z0 + 8.2, 0, WHITE)); slotSigns(d, R, bld(d, 'kr/apt-1', cx, z0 + 23.5, 0, WHITE));
    prop(d, 'aptgate', cx, z0 + 36.6, 0); prop(d, 'guardbox', cx + 8.5, z0 + 34.2, 0); prop(d, 'playground', x0 + 8, z0 + 32.5, 0); prop(d, 'bench', x0 + 13.5, z0 + 31, 0); prop(d, 'bike', x0 + 33, z0 + 33, 1.57); prop(d, 'trashbags', x0 + 35, z0 + 30.5); prop(d, 'trashbags', x0 + 35.4, z0 + 31.9, 1);
    for (const x of [3.6, 12, 26, 34.4]) { prop(d, 'ginkgo', x0 + x, z0 + 36.2); prop(d, 'ktree', x0 + x, z0 + 15.8); }
    for (let k = 0; k < 7; k++) if (R() < 0.75) car(d, ['sedan', 'suv', 'hatchback-sports', 'sedan', 'van', 'porter', 'hagwon'][Math.floor(R() * 7)], x0 + 5.5 + k * 4.6, z0 + 16.6, R() < 0.5 ? 0 : Math.PI);
  },
  kr_office(d, R, x0, z0) {
    const cx = x0 + 19, cz = z0 + 17, { add } = lobbyTower(d, 'office', cx, cz, 26, 20, 12, 3.2, '야근타워', 1.5e9);
    const P = (n, x, z, ry = 0) => add(prop(d, n, cx + x, cz + z, ry));
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { const x = -9 + k * 6, z = -6.5 + r * 4.6; P('desk', x, z, 0); P('officechair', x, z + 1.0, Math.PI + (R() - 0.5)); if (k < 3) P('partition', x + 3, z, Math.PI / 2); }
    P('printer', -11.5, 7.5, 0); P('printer', 11.5, -8.5, 0); P('watercooler', 11.6, 7.8, Math.PI); P('watercooler', -11.6, -8.6, 0); P('reception', 0, 8.2, 0);
    prop(d, 'bench', cx - 9, z0 + 33, 0); prop(d, 'vending', cx + 10, z0 + 31, Math.PI); prop(d, 'plastictable', cx + 13, z0 + 34); prop(d, 'ginkgo', x0 + 3, z0 + 35); prop(d, 'ginkgo', x0 + 35, z0 + 35); prop(d, 'sojucrates', cx - 14, z0 + 34);
  },
  jp(d, R, x0, z0) {
    const cx = x0 + 19, cz = z0 + 15;
    tower(d, 'pagoda', cx, cz, 13, 13, 5, 4.2, { taper: 0.11, hpPer: 190, val: 6e8, flam: 1, name: '五重塔' });
    prop(d, 'torii', cx, z0 + 27, 0); prop(d, 'torii', cx, z0 + 33, 0);
    for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) prop(d, 'stonelantern', cx + s * 3.6, z0 + 25 + k * 4); prop(d, 'sakura', cx + s * 9, z0 + 27); prop(d, 'sakura', cx + s * 14, z0 + 33); prop(d, 'sakura', cx + s * 13, z0 + 12); prop(d, 'bamboo', cx + s * 11, z0 + 4); prop(d, 'vending', cx + s * 16, z0 + 22, s > 0 ? -1.57 : 1.57); }
  },
  cn(d, R, x0, z0) {
    const cx = x0 + 19, cz = z0 + 13;
    tower(d, 'hall', cx, cz, 22, 14, 3, 4.6, { hpPer: 260, val: 5e8, flam: 1, name: '火锅城' });
    prop(d, 'paifang', cx, z0 + 31, 0); prop(d, 'stonelion', cx - 6.5, z0 + 27, 0); prop(d, 'stonelion', cx + 6.5, z0 + 27, 0);
    for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) prop(d, 'lanternpole', cx + s * (9 + k * 3.5), z0 + 24 + (k % 2) * 6, 1.57); prop(d, 'baocart', cx + s * 13, z0 + 34, 0); prop(d, 'bamboo', cx + s * 15, z0 + 4); prop(d, 'drum', cx + s * 16, z0 + 18); }
  },
  us(d, R, x0, z0) {
    tower(d, 'diner', x0 + 13, z0 + 9, 18, 9, 1, 4.4, { hpPer: 320, val: 4e8, flam: 1, name: 'DINER 24H' });
    addSign(d, R, bld(d, 'ind/water-tower', x0 + 31, z0 + 8, 0, WHITE), 0, 1);
    prop(d, 'billboard', x0 + 31, z0 + 20, 0); prop(d, 'hoop', x0 + 6, z0 + 22, Math.PI); prop(d, 'hoop', x0 + 6, z0 + 34, 0); prop(d, 'dumpster', x0 + 24, z0 + 4, 0); prop(d, 'dumpster', x0 + 27, z0 + 15, 1.57);
    prop(d, 'hotdogcart', x0 + 15, z0 + 17, 0); prop(d, 'mailbox', x0 + 3, z0 + 16); prop(d, 'hydrant', x0 + 35, z0 + 35); prop(d, 'newsbox', x0 + 4.5, z0 + 16); prop(d, 'drum', x0 + 22, z0 + 4); prop(d, 'drum', x0 + 23, z0 + 5.2);
    car(d, 'schoolbus', x0 + 16, z0 + 26, Math.PI / 2); car(d, 'schoolbus', x0 + 18, z0 + 31, Math.PI / 2); car(d, 'police', x0 + 30, z0 + 29, 0.3); car(d, 'truck', x0 + 33, z0 + 33, -0.2);
  },
  vn(d, R, x0, z0) {
    const cx = x0 + 19;
    tower(d, 'hall', cx, z0 + 11, 28, 16, 2, 4.4, { hpPer: 260, val: 3e8, flam: 1, name: 'CHỢ' });
    for (let k = 0; k < 11; k++) { car(d, 'scooter', x0 + 4 + k * 1.5, z0 + 24, (R() - 0.5) * 0.3); if (k % 2) car(d, 'scooter', x0 + 21 + k * 1.3, z0 + 34, Math.PI + (R() - 0.5) * 0.3); }
    for (let k = 0; k < 3; k++) { prop(d, 'phocart', x0 + 24 + k * 4.4, z0 + 23, 0); prop(d, 'stools', x0 + 24 + k * 4.4, z0 + 25.5, R() * 6); prop(d, 'fruit', x0 + 6 + k * 3.2, z0 + 30, 0); prop(d, 'parasol', x0 + 6 + k * 3.2, z0 + 31.2); }
    prop(d, 'wirepole', x0 + 3, z0 + 35); prop(d, 'wirepole', x0 + 35, z0 + 22); prop(d, 'palm2', x0 + 35, z0 + 35); prop(d, 'palm2', x0 + 3, z0 + 22);
  },
  th(d, R, x0, z0) {
    const cx = x0 + 19, cz = z0 + 17;
    tower(d, 'stupa', cx, cz, 15, 15, 7, 2.7, { taper: 0.125, hpPer: 220, val: 4e8, label: '황금 탑' });
    for (const s of [-1, 1]) { prop(d, 'elephant', cx + s * 5, z0 + 30, 0); prop(d, 'spirithouse', cx + s * 11, z0 + 28); prop(d, 'spirithouse', cx + s * 12, z0 + 8); for (let k = 0; k < 4; k++) prop(d, 'palm', cx + s * 15.5, z0 + 4 + k * 9.5); prop(d, 'fruit', cx + s * 10, z0 + 34.5, 0); prop(d, 'parasol', cx + s * 10, z0 + 35.6); }
    car(d, 'tuktuk', cx - 2.5, z0 + 34.5, Math.PI / 2); car(d, 'tuktuk', cx + 2.5, z0 + 34.5, Math.PI / 2); car(d, 'tuktuk', x0 + 4, z0 + 20, 0.2); car(d, 'tuktuk', x0 + 34, z0 + 18, -0.3);
  },
  uk(d, R, x0, z0) {
    tower(d, 'clock', x0 + 10, z0 + 11, 9, 9, 7, 5, { hpPer: 240, val: 5e8, name: 'BIG BONG', cap: 'clockcap' });
    prop(d, 'eye', x0 + 27, z0 + 12, 0);
    for (let k = 0; k < 3; k++) { prop(d, 'redbox', x0 + 4 + k * 1.6, z0 + 24, 0); prop(d, 'lamp', x0 + 6 + k * 12, z0 + 35.5); }
    prop(d, 'pillarbox', x0 + 12, z0 + 24.5); prop(d, 'pillarbox', x0 + 34, z0 + 26); prop(d, 'bench', x0 + 20, z0 + 24, 0); prop(d, 'bench', x0 + 25, z0 + 24, 0); prop(d, 'treepark', x0 + 4, z0 + 33); prop(d, 'treepark', x0 + 34.5, z0 + 33.5);
    car(d, 'ukbus', x0 + 14, z0 + 30, Math.PI / 2); car(d, 'ukbus', x0 + 26, z0 + 33.5, -Math.PI / 2); car(d, 'cab', x0 + 20, z0 + 27, 0.2);
  },
  fr(d, R, x0, z0) {
    const cx = x0 + 19, cz = z0 + 16;
    tower(d, 'eiffel', cx, cz, 17, 17, 10, 4.2, { taper: 0.085, hpPer: 200, val: 4e8, label: '그 철탑', cap: 'eiffelcap' });
    prop(d, 'fountain', cx, z0 + 31.5); prop(d, 'kiosk', x0 + 5, z0 + 30); prop(d, 'kiosk', x0 + 33, z0 + 30);
    for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) prop(d, 'cafetable', cx + s * (6 + k * 3.4), z0 + 34.5, R() * 6); prop(d, 'baguettes', cx + s * 15, z0 + 27); prop(d, 'treepark', cx + s * 15.5, z0 + 5); prop(d, 'treepark', cx + s * 15.5, z0 + 20); prop(d, 'lamp', cx + s * 10, z0 + 27.5); }
  },
  eg(d, R, x0, z0) {
    const cx = x0 + 19, cz = z0 + 15;
    tower(d, 'pyramid', cx, cz, 28, 28, 8, 3.1, { taper: 0.118, hpPer: 300, val: 6e8, label: '피라미드', cap: 'pyramidcap' });
    prop(d, 'sphinx', cx, z0 + 33.2, 0);
    for (const s of [-1, 1]) { prop(d, 'obelisk', cx + s * 6, z0 + 32); prop(d, 'palm', cx + s * 12, z0 + 34.5); prop(d, 'palm', cx + s * 17, z0 + 31); prop(d, 'pottery', cx + s * 9, z0 + 35.5); prop(d, 'column', cx + s * 16.5, z0 + 3); prop(d, 'bazaar', cx + s * 14.5, z0 + 35.5, 0); }
  },
};

// 전통 구역 배치(sites.js)가 쓰는 도구
const API = {
  prop, bld, tower, car, HS,
  house(d, R, model, x, z, ry, tint) { const o = bld(d, model, x, z, ry, tint || WHITE); if (o.def.slots && o.def.slots.length) slotSigns(d, R, o); return o; },
  // 기둥 위에 누각을 얹은 문. 기둥을 부수면 주저앉는다. piers는 [dx, dz] 목록.
  gate(d, type, cx, cz, w, dep, floors, fh, pier, piers, o = {}) {
    const t = tower(d, type, cx, cz, w, dep, floors, fh, { lobby: true, lobbyH: DEF[pier].h, nocut: true, hpPer: 220, flam: 1, ...o });
    for (const [dx, dz] of piers) { const p = prop(d, pier, cx + dx, cz + dz); p.lob = t; t.lobbyObjs.push(p); }
    return t;
  },
};
function district(i, C, col, row, gen = 0) {
  const d = { i, c: C, ox: col * D, oz: row * D, cx: col * D + D / 2, cz: row * D + D / 2, group: new THREE.Group(), objs: [], blocks: [], towers: [], total: 0, done: 0, razed: false, sg: { p: [], u: [], i: [] }, meshes: [], col, row, gen, mul: 1 + gen * 0.5, hpm: 1 + gen * 0.3, gb: new GB() };
  const R = d.R = rng(1009 * (i + 1) + 7 + gen * 7919), hx = d.ox + ROAD + HZ * STEP, hz = d.oz + ROAD + HZ * STEP;
  const hbox = new THREE.Box3(new THREE.Vector3(hx - 14, -1, hz - 14), new THREE.Vector3(hx + HS + 14, 75, hz + HS + 14));
  for (let k = 0; k < NB * NB; k++) {
    const bx = k % NB, bz = Math.floor(k / NB), x = col * D + ROAD / 2 + bx * STEP, z = row * D + ROAD / 2 + bz * STEP, g = new THREE.Group(); d.group.add(g);
    d.blocks.push({ group: g, byGeo: new Map(), box: inH(bx, bz) ? hbox : new THREE.Box3(new THREE.Vector3(x - 12, -1, z - 12), new THREE.Vector3(x + STEP + 12, 75, z + STEP + 12)) });
  }
  d.box = new THREE.Box3(new THREE.Vector3(d.ox - 12, -1, d.oz - 12), new THREE.Vector3(d.ox + D + 12, 75, d.oz + D + 12));
  d.spawn = [d.ox + STEP + ROAD / 2, d.oz + 106, Math.PI]; d.hspawn = [hx + HS / 2, hz + HS + ROAD / 2, Math.PI];      // 도심, 전통 구역 정문 앞
  ground(d);
  for (let bz = 0; bz < NB; bz++) for (let bx = 0; bx < NB; bx++) {
    if (inH(bx, bz)) continue;
    let sp = null;
    if (C.id === 'kr') { if (bx === 1 && bz === 1) sp = SPECIAL.kr_hospital; else if (bx === 1 && bz === 0) sp = SPECIAL.kr_office; else if (bx === 0 && bz === 1) sp = SPECIAL.kr_apt; }
    else if (bx === 1 && bz === 1) sp = SPECIAL[C.id];
    block(d, R, bx, bz, sp, (bx === NB - 1 && bz === HZ - 1) || (bx === HZ - 1 && bz === NB - 1));       // 전통 구역 옆 두 블록은 옛 동네
  }
  if (SITES[C.id]) SITES[C.id](API, d, R, hx, hz, d.gb);
  { const mesh = new THREE.Mesh(d.gb.build(), MAT); mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; d.group.add(mesh); d.groundGeo = mesh.geometry; d.gb = null; }
  for (const b of d.blocks) {
    for (const [geo, list] of b.byGeo) {
      const mesh = new THREE.InstancedMesh(geo, MAT, list.length); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      list.forEach((o, k) => { o.mesh = mesh; o.idx = k; sync(o); mesh.setColorAt(k, o.tint); });
      mesh.castShadow = mesh.receiveShadow = true; mesh.userData.small = list[0].kind === 'prop' && list[0].def.h <= 3.2;      // 작은 소품은 멀면 안 그린다
      b.group.add(mesh);
    }
    b.byGeo = null;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(d.sg.p), 3)); sg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(d.sg.u), 2)); sg.setIndex(d.sg.i);
  d.signGeo = sg; d.sg = null; const sm = new THREE.Mesh(sg, SIGN.mat); sm.frustumCulled = false; d.group.add(sm);
  return d;
}

// 간판 지우기: 무너진 건물의 간판 정점을 한 점으로 모은다.
export function killSign(o) {
  if (!o.sg) return; const d = districts[o.di], p = d.signGeo.attributes.position;
  for (let k = 0; k < o.sg[1]; k++) p.setXYZ(o.sg[0] + k, 0, -50, 0);
  p.needsUpdate = true; o.sg = null;
}

// 재개발: 동네를 통째로 걷어내고 다른 배치로 다시 짓는다. 시세가 오른다. keep은 플레이어가 탄 차.
export function rebuild(i, scene, keep, gen) {
  const old = districts[i];
  for (const o of old.objs) {
    if (o === keep) continue;
    if (o.cells) gridRemove(o); o.alive = false; o.fire = 0;
    if (o.solo) { scene.remove(o.solo); o.solo.material.dispose(); }
  }
  for (const t of old.towers) { gridRemove(t); t.alive = false; t.fire = 0; const k = towers.indexOf(t); if (k >= 0) towers.splice(k, 1); }
  scene.remove(old.group); old.group.traverse(m => { if (m.isInstancedMesh) m.dispose(); }); old.signGeo.dispose(); old.groundGeo.dispose();
  const d = district(i, old.c, old.col, old.row, gen === undefined ? old.gen + 1 : gen); districts[i] = d; scene.add(d.group);
  return d;
}

export function buildWorld(scene, gens = []) {
  buildSignAtlas();
  COUNTRIES.forEach((C, i) => { const d = district(i, C, i % COLS, Math.floor(i / COLS), gens[i] | 0); districts.push(d); scene.add(d.group); });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2f7fb8 })); sea.position.set(WW / 2, -0.6, WH / 2); scene.add(sea); G.sea = sea;
  const base = new GB().box(WW / 2, -3, WH / 2, WW + 8, 2.98, WH + 8, 0x6b6e78).build(); scene.add(new THREE.Mesh(base, MAT));
}
const HEAVY = ['dozer', 'excavator', 'crane'];
export function districtAt(x, z) { const c = clamp(Math.floor(x / D), 0, COLS - 1), r = clamp(Math.floor(z / D), 0, ROWS - 1); return districts[r * COLS + c]; }
