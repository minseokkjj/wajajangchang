// 건물 안. 문 앞에서 E를 누르면 들어가고, 초록 발판에서 E를 누르면 나온다.
// 방은 지도 밖 먼 곳에 그때그때 차린다. 벽은 안쪽 면만 그려서 카메라가 벽 너머로 들여다본다.
// 기둥을 전부 부수면 건물이 통째로 무너진다(주인공은 밖으로 튕겨 나온다). 부순 가구는 그 건물이 다시 설 때까지 기억한다.
import { THREE, G, BUS, MAT, rng, rand } from './core.js';
import { GB } from './geo.js';
import { districts, query, spawnFree, dropFree, ROOM } from './world.js';
import { DEF } from './props.js';
import { P, warp, hurt } from './game.js';
import { puff, shake, DUST } from './fx.js';
import { hud } from './hud.js';
import { SFX } from './sfx.js';

const PI = Math.PI, H = PI / 2;
// 층층 건물은 종류로, 코드로 지은 동네 건물은 모델 이름으로 방 틀을 고른다. 문·누각·탑·종교 건물은 들어가지 않는다.
const TOWER_T = { hosp: 'hospital', office: 'office', diner: 'bar', hall: 'market', krtier: 'hall', cntier: 'hall', jptier: 'hall', vntier: 'hall', uktier: 'hall', chateau: 'hall', capblock: 'hall' };
const BLD_T = {
  'kr/sangga': 'shop', 'kr/villa': 'home', 'kr/apt': 'home', 'kr/officetel': 'home', 'kr/hanok': 'home', 'jp/zakkyo': 'bar', 'jp/konbini': 'shop', 'jp/machiya': 'home', 'cn/lou': 'shop', 'cn/hutong': 'home',
  'us/brown': 'home', 'us/brick': 'shop', 'us/saloon': 'bar', 'vn/tube': 'shop', 'vn/nhaco': 'home', 'th/shop': 'shop', 'th/stilt': 'home', 'uk/terrace': 'home', 'uk/tudor': 'bar', 'fr/hauss': 'home', 'fr/maison': 'bar', 'eg/block': 'home', 'eg/mud': 'home',
};
const LABEL = { hospital: '병동', office: '사무실', shop: '가게', home: '가정집', bar: '술집', market: '식당가', hall: '대전' };
export function kindOf(o) {
  if (o.kind === 'tower') return o.lobby && o.nocut ? null : TOWER_T[o.type] || null;
  if (o.kind === 'bld' && o.def.own) { const d = o.def; if (d.inT === undefined) d.inT = BLD_T[d.model.replace(/-\d+$/, '')] || null; return d.inT; }
  return null;
}
const EAST = { kr: 1, jp: 1, cn: 1, vn: 1, th: 1 };

// 방 틀: 크기(w×d), 바닥·벽 색, 가구 배치. 좌표는 방 한가운데가 원점, 북쪽이 -z, 출입구는 남쪽 가운데.
const ROOMS = {
  hospital: {
    w: 30, d: 20, floor: 0xdfe6ea, tile: 0xd2dce2, wall: 0xcfe0e4, trim: 0x4a8fb0,
    fill(A, C, R) {
      for (const x of [-9, 9]) for (const z of [-3.5, 3.5]) A('pillar', x, z);
      A('reception', 0, 4.6, 0); A('chairs', -6, 7.6, PI); A('chairs', 6, 7.6, PI); A('chairs', -10.5, 7.6, PI);
      for (let i = 0; i < 5; i++) { A('bed', -13 + i * 3.1, -7.6, 0); A('ivpole', -11.8 + i * 3.1, -8.4); if (i % 2 === 0) A('monitorcart', -14.1 + i * 3.1, -6.6, 0.4); }
      A('ct', 6.5, -7, 0); A('mri', 11.5, -6.6, 0); A('xray', 3, -8, 0); A('lockers', -14.3, 1.5, H); A('lockers', -14.3, 4, H);
      A('wheelchair', -4, 1, 0.6); A('wheelchair', 4.5, 0.5, -1); A('wheelchair', 12, 2, 2.2); A('defib', 14.3, -1, -H); A('defib', -14.3, -2.5, H);
      A('vending', 14.1, 6.5, -H); A('watercooler', 14.2, 4.4, -H); A('plant', -13.8, 8.8); A('plant', 13.8, 8.8); A('bed', 12, 0.5, H); A('ivpole', 12.9, -0.6); A('monitorcart', 9, 3, R() * 3);
    },
  },
  office: {
    w: 26, d: 18, floor: 0x8f98a8, tile: 0x858e9e, wall: 0xdcdfe6, trim: 0x3a4a6a,
    fill(A, C, R) {
      for (const x of [-8, 8]) for (const z of [-3, 4]) A('pillar', x, z);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { const x = -3.5 + k * 4.2, z = -6.6 + r * 3.8; A('desk', x, z, 0); A('officechair', x, z + 1.0, PI + (R() - 0.5)); if (k < 3) A('partition', x + 2.1, z, H); }
      A('meeting', -9, -5, H); A('whiteboard', -12.2, -5, H); A('server', -12.2, 2, H); A('server', -12.2, 3.1, H); A('server', -12.2, 4.2, H);
      A('printer', 11.6, 7.4, PI); A('printer', -5, 7.6, PI); A('watercooler', 12, -8, 0); A('lockers', 12.2, 2, -H); A('plant', 12, 7.8); A('plant', -12, 7.8); A('plant', -12, -8); A('reception', 1.5, 6.2, 0); A('vending', 12.1, -5, -H);
    },
  },
  shop: {
    w: 16, d: 12, floor: 0xe8e4da, tile: 0xdcd6c8, wall: 0xf2efe6, trim: 0x2f9e55,
    fill(A, C, R) {
      A('pillar', -4, 0.5); A('pillar', 4, 0.5);
      for (const z of [-2, 1.2]) for (const x of [-2, 1.2]) A('shelf', x - 0.4 + (x > 0 ? 1.6 : -1.6) * 0.5, z, 0);
      for (let k = 0; k < 4; k++) A('cooler', -5.6 + k * 1.35, -5.3, 0);
      A('counter', 5.4, 2.6, -H); A('display', 5.6, -0.6, -H); A('crates', 6.5, -4.8, 0.3); A('crates', -6.8, 3.8, 1.2); A('crates', 3.2, -5, 0); A('vending', -7.2, -1, H);
      if (R() < 0.6) A('crates', -6.6, 1.2, 2); if (C.id === 'kr') A('sojucrates', 1.2, -5.2); if (R() < 0.5) A('plant', 7, 5);
    },
  },
  home: {
    w: 14, d: 11, floor: 0xc9a274, tile: 0xbf9868, wall: 0xf0e6d2, trim: 0x8a5a3c,
    fill(A, C, R) {
      A('pillar', -1.2, 0.4); A('pillar', 2.2, -1.5);
      A('tv', -4.2, -4.9, 0); A('lowtable', -4.2, -2.8, H); A('sofa', -4.2, -0.6, PI); A('bookcase', -0.8, -5.1, 0); A('plant', -6.4, -4.8);
      A('kitchen', 4.4, -5, 0); A('fridge', 6.4, -3.6, -H); A('table4', 4.6, -1.6, R() < 0.5 ? 0 : H);
      A('bedhome', 5, 3.4, PI); A('wardrobe', 6.6, 0.8, -H); A('wardrobe', -6.6, 2.4, H); A('plant', 2.4, 4.8);
      if (R() < 0.6) A('bookcase', -6.7, -1.5, H); if (R() < 0.5) A('crates', -5.5, 4.6, 0.8); if (EAST[C.id]) A('vase', -2.4, 4.6); else A('piano', -3.4, 4.9, PI);
    },
  },
  bar: {
    w: 16, d: 12, floor: 0x7a5238, tile: 0x6f4a32, wall: 0xa8785a, trim: 0x4a3122,
    fill(A, C, R) {
      A('pillar', -5, 1); A('pillar', 5, 1);
      A('barcounter', -1.5, -4.4, 0); A('wok', 5.6, -5.2, 0); A('jukebox', 7.2, 4.6, -H); A('piano', -7.2, -1.5, H);
      for (const [x, z] of [[-3.2, 0.2], [0.4, 0.4], [-3, 3.6], [2.8, 3.4]]) A('table4', x, z, R() < 0.5 ? 0 : H);
      A('drum', -7, -5); A('drum', -6.1, -5.2); A('crates', 7, -2.2, 0.5); A('crates', -7, 4.8, 1.1); A('cooler', 2.6, -5.3, 0); if (R() < 0.6) A('plant', 7, 1.6);
    },
  },
  market: {
    w: 24, d: 16, floor: 0xb9b2a4, tile: 0xaaa394, wall: 0xd8c8a8, trim: 0xa83a2a,
    fill(A, C, R) {
      for (const x of [-7, 7]) for (const z of [-3, 3.5]) A('pillar', x, z);
      for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) A('table4', -8.5 + k * 5.6 + (r ? 1.2 : 0), -1.2 + r * 4.2, R() < 0.5 ? 0 : H);
      A('wok', -8, -7.2, 0); A('wok', -4.5, -7.2, 0); A('wok', 4.5, -7.2, 0); A('cooler', 8, -7.3, 0); A('cooler', 9.4, -7.3, 0); A('counter', 0, -6.6, 0);
      A('fruit', -11, 5.5, H); A('fruit', 11, 5.5, -H); A('crates', -11, -2, 1); A('crates', 11, -2, 2); A('crates', 10.6, -5, 0.4); A('stools', -3, 6.4); A('stools', 4, 6.6); A('drum', -11.2, -7); A('drum', 11.2, 2.2);
    },
  },
  hall: {
    w: 28, d: 20, floor: 0x9a6a44, tile: 0x8f6040, wall: 0xa83a2a, trim: 0xe9b320,
    west: { floor: 0xd9cfbc, tile: 0x8f8a84, wall: 0xe8e0d0, trim: 0x8a6a3c },
    fill(A, C, R) {
      for (const x of [-7.5, 7.5]) for (const z of [-6, 0, 6]) A('pillar', x, z);
      A('throne', 0, -7.6, 0);
      if (EAST[C.id]) {
        A('screen', -4.2, -8.6, 0.2); A('screen', 4.2, -8.6, -0.2); for (const s of [-1, 1]) { A('vase', s * 3, -5.2); A('vase', s * 12.6, -8.4); A('vase', s * 12.6, 0); A('chest', s * 12.4, -4, s > 0 ? -H : H); A('chest', s * 12.4, 4, s > 0 ? -H : H); A('lowtable', s * 3.6, 0, H); A('lowtable', s * 3.6, 4, H); }
        A('screen', -12.6, 7.4, H); A('screen', 12.6, 7.4, -H); A('drum', 11, 8.6); A('vase', -11, 8.6);
      } else {
        A('bigtable', 0, 1.5, 0); A('bigtable', 0, 5, 0); for (const s of [-1, 1]) { A('armor', s * 4.6, -8.2, 0); A('armor', s * 12.8, -4, s > 0 ? -H : H); A('armor', s * 12.8, 3, s > 0 ? -H : H); A('vase', s * 3, -5.2); A('chest', s * 12.4, -8, s > 0 ? -H : H); A('bookcase', s * 13, 7, s > 0 ? -H : H); }
        A('piano', -10.8, -8.6, 0); A('display', 10.6, -8.6, 0); A('plant', -12.6, 0); A('plant', 12.6, 0);
      }
    },
  },
};

let marker = null, markT = 0, fadeEl = null;
const Q = [], _d = [0, 0, 0];
function doorOf(o, out) {
  if (o.kind === 'tower') { out[0] = o.x; out[1] = o.z + o.hd + 0.9; out[2] = 0; }
  else { const s = Math.sin(o.ry), c = Math.cos(o.ry), r = o.def.d / 2 + 0.9; out[0] = o.x + s * r; out[1] = o.z + c * r; out[2] = o.ry; }
  return out;
}
function fade() { if (!fadeEl) fadeEl = document.getElementById('fade'); if (!fadeEl) return; fadeEl.style.transition = 'none'; fadeEl.style.opacity = 1; void fadeEl.offsetWidth; fadeEl.style.transition = 'opacity .45s'; fadeEl.style.opacity = 0; }

function shell(T, w, d, cx, cz) {
  const g = new GB(), x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, HT = 4.6, e = 0.03;
  g.quad(cx - 90, cz - 90, cx + 90, cz + 90, -0.04, 0x14121c).quad(x0, z0, x1, z1, 0, T.floor);
  for (let i = 0; i < w / 2; i++) for (let j = 0; j < d / 2; j++) if ((i + j) % 2) g.quad(x0 + i * 2, z0 + j * 2, Math.min(x1, x0 + i * 2 + 2), Math.min(z1, z0 + j * 2 + 2), 0.012, T.tile);
  // 벽 네 면(안쪽만), 굽도리, 윗선
  const sides = [[x0, z0, x1, z0, 0, 1], [x1, z1, x0, z1, 0, -1], [x0, z1, x0, z0, 1, 0], [x1, z0, x1, z1, -1, 0]];
  for (const [xa, za, xb, zb, nx, nz] of sides) {
    g.wall(xa, za, xb, zb, 0, HT, T.wall).wall(xa + nx * e, za + nz * e, xb + nx * e, zb + nz * e, 0, 0.3, T.trim).wall(xa + nx * e, za + nz * e, xb + nx * e, zb + nz * e, HT - 0.25, HT, T.trim);
  }
  // 북쪽 벽 창문, 양옆 벽 액자
  const nw = Math.max(2, Math.floor(w / 6));
  for (let k = 0; k < nw; k++) { const x = x0 + (k + 0.5) * w / nw; g.wall(x - 1.25, z0 + e, x + 1.25, z0 + e, 1.5, 3.5, 0xf2f0ea).wall(x - 1.1, z0 + e * 2, x + 1.1, z0 + e * 2, 1.65, 3.35, 0x9fd4ee).wall(x - 0.04, z0 + e * 3, x + 0.04, z0 + e * 3, 1.65, 3.35, 0xf2f0ea); }
  for (let k = 0; k < Math.floor(d / 6); k++) { const z = z0 + (k + 0.5) * d / Math.floor(d / 6); g.wall(x0 + e, z + 0.9, x0 + e, z - 0.9, 1.7, 3.0, T.trim).wall(x0 + e * 2, z + 0.75, x0 + e * 2, z - 0.75, 1.85, 2.85, 0xe8dcc4).wall(x1 - e, z - 0.9, x1 - e, z + 0.9, 1.7, 3.0, T.trim).wall(x1 - e * 2, z - 0.75, x1 - e * 2, z + 0.75, 1.85, 2.85, 0xcfe0e4); }
  // 출입구: 남쪽 벽 문과 초록 발판
  g.wall(cx + 1.3, z1 - e, cx - 1.3, z1 - e, 0, 3.0, 0x3a3a44).wall(cx + 1.1, z1 - e * 2, cx - 1.1, z1 - e * 2, 0, 2.8, 0x2f9e55).wall(cx + 0.5, z1 - e * 3, cx - 0.5, z1 - e * 3, 2.3, 2.65, 0xf2f0ea);
  g.quad(cx - 1.4, z1 - 2.2, cx + 1.4, z1 - 0.1, 0.02, 0x2f9e55).quad(cx - 1.1, z1 - 1.9, cx + 1.1, z1 - 0.4, 0.03, 0x4ad06a);
  const m = new THREE.Mesh(g.build(), MAT); m.receiveShadow = true; m.frustumCulled = false; return m;
}

function nameOf(o) { return o.kind === 'tower' ? o.def.name : districts[o.di].c.name + ' ' + LABEL[kindOf(o)]; }

function enter(o) {
  const kind = kindOf(o); if (!kind || G.inside || P.car || !o.alive) return;
  doorOf(o, _d); const C = districts[o.di].c; let T = ROOMS[kind]; if (T.west && !EAST[C.id]) T = { ...T, ...T.west };
  const cx = ROOM[0], cz = ROOM[1], w = T.w, d = T.d;
  const room = { host: o, di: o.di, kind, name: nameOf(o), ox: _d[0], oz: _d[1], oh: _d[2], x0: cx - w / 2 + 0.6, x1: cx + w / 2 - 0.6, z0: cz - d / 2 + 0.6, z1: cz + d / 2 - 0.6, ex: cx, ez: cz + d / 2 - 1.2, objs: [], pillars: 0, fall: -1, t: 0, mesh: shell(T, w, d, cx, cz) };
  G.scene.add(room.mesh);
  const gone = o.inGone || (o.inGone = new Set()), R = rng(Math.round(o.x * 13 + o.z * 7) + 5);
  let n = 0;
  const A = (name, x, z, ry = 0) => { const i = n++; if (gone.has(i) || !DEF[name]) return; const f = spawnFree(G.scene, o.di, 'prop', DEF[name], cx + x, cz + z, ry, { ii: i }); room.objs.push(f); if (name === 'pillar') room.pillars++; };
  ROOMS[kind].fill(A, C, R);
  G.inside = room; G.door = null; G.atExit = false; if (Inside.onEnv) Inside.onEnv(true);
  warp(cx, room.ez - 0.6, PI, true); fade(); SFX.door();
  hud.toast(room.name + ' 안', room.pillars ? '기둥 ' + room.pillars + '개를 다 부수면 건물이 무너진다' : '기둥은 이미 다 나갔다'); BUS.emit('enter', o);
}

function leave(cave, kicked) {
  const r = G.inside; if (!r) return; const o = r.host;
  for (const f of r.objs) { if (!f.alive) o.inGone.add(f.ii); dropFree(f, G.scene); }
  G.scene.remove(r.mesh); r.mesh.geometry.dispose();
  G.inside = null; G.atExit = false; if (Inside.onEnv) Inside.onEnv(false);
  if (!kicked) { const s = Math.sin(r.oh), c = Math.cos(r.oh), k = cave ? 6 : 0.5; warp(r.ox + s * k, r.oz + c * k, r.oh, true); fade(); SFX.door(); }
  if (cave && o.alive) { BUS.emit('cave', o); hurt(o, 1e9, 0, 0, 2); hud.toast(r.name + ' 붕괴!', '안에서 기둥을 다 뽑았다'); }
}

function scan() {
  G.door = null; let best = null, bd = 9;
  if (!P.car) {
    query(P.x, P.z, 9, Q);
    for (let i = 0; i < Q.length; i++) { const o = Q[i]; if (!o.alive || !kindOf(o)) continue; doorOf(o, _d); const d = Math.hypot(_d[0] - P.x, _d[1] - P.z); if (d < bd) { bd = d; best = o; } }
  }
  if (best) { doorOf(best, _d); marker.position.set(_d[0], 2.9 + Math.sin(markT * 4) * 0.25, _d[1]); if (bd < 2.4) G.door = best; }
  marker.visible = !!best;
}

export const Inside = {
  onEnv: null,
  init(scene) {
    marker = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.0, 4).rotateX(PI), new THREE.MeshBasicMaterial({ color: 0xffd23f, fog: false })); marker.visible = false; marker.frustumCulled = false; scene.add(marker);
    BUS.on('door', () => { if (G.inside) leave(false); else if (G.door) enter(G.door); });
    BUS.on('kick', () => leave(false, true));
  },
  enter, leave,
  step(dt) {
    markT += dt; marker.rotation.y += dt * 2.4;
    const r = G.inside; if (!r) return scan();
    r.t += dt; G.atExit = Math.hypot(P.x - r.ex, P.z - r.ez) < 2.3;
    marker.visible = true; marker.position.set(r.ex, 2.9 + Math.sin(markT * 4) * 0.25, r.ez);
    if (r.fall < 0) {
      let p = 0; for (const f of r.objs) if (f.alive && f.def.pillar) p++;
      if (r.pillars && !p) { r.fall = 2.8; hud.toast('기둥이 다 나갔다!', '무너진다. 밖으로 튕겨 나간다'); SFX.siren(); }
    } else {
      r.fall -= dt; shake(0.3);
      for (let k = 0; k < 2; k++) puff(DUST, rand(r.x0, r.x1), rand(3, 5), rand(r.z0, r.z1), 1, 0.4, 2, 2.2, 1.2);
      if (r.fall <= 0) leave(true);
    }
  },
};
