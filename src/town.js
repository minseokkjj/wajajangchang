// 나라별 도심 건물과 옛 동네 집을 코드로 짓는다. 앞면이 +Z, 원점이 바닥 한가운데다. slots는 간판 자리(건물 기준 좌표)다.
// 상자 수를 건물 하나에 100개 안팎으로 묶어 둔다. 좁은 집이 한 블록에 스무 채씩 서도 버틸 만큼.
import { GB } from './geo.js';
import { rng } from './core.js';

const GL = 0x54728a, GL2 = 0x6f8fa6, SHOP = 0xa6cfdd, DARK = 0x2a2a32, WHITE = 0xf2f0ea, STEEL = 0xb8bcc6, CONC = 0xb9b6ae, TILE = 0x3f444e;
const AWN = [0xd8352a, 0x2f6fd8, 0x2f9e55, 0xf2a22b, 0x7a4fb8, 0x1f8f8f, 0xe8e2d2];
const pick = (R, a) => a[Math.floor(R() * a.length)], ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
const shade = (hex, k) => { const r = Math.min(255, (hex >> 16) * k), g = Math.min(255, (hex >> 8 & 255) * k), b = Math.min(255, (hex & 255) * k); return (r << 16) | (g << 8) | b | 0; };

// ───────── 같이 쓰는 부품 ─────────
const sides = (g, w, d, y, h, c = GL2) => { for (const s of [-1, 1]) g.box(s * w / 2, y, -d * 0.1, 0.06, h, d * 0.4, c); return g.box(0, y, -d / 2, w * 0.55, h, 0.06, c); };
const acu = (g, R, w, y, d) => g.box((R() < 0.5 ? -1 : 1) * (w / 2 + 0.22), y, d * (R() * 0.5 - 0.1), 0.44, 0.6, 0.85, WHITE);
const parapet = (g, w, d, h, c, t = 0.6) => g.box(0, h, d / 2 - 0.1, w, t, 0.2, c).box(0, h, -d / 2 + 0.1, w, t, 0.2, c).box(-w / 2 + 0.1, h, 0, 0.2, t, d, c).box(w / 2 - 0.1, h, 0, 0.2, t, d, c);
function shopfront(g, R, x0, x1, Z, h, frame, awn) {
  const w = x1 - x0, cx = (x0 + x1) / 2, n = Math.max(1, Math.round(w / 2.8));
  g.box(cx, 0.15, Z, w - 0.2, h - 0.15, 0.1, SHOP).box(cx, 0, Z, w, 0.15, 0.14, CONC);
  for (let k = 0; k <= n; k++) g.box(x0 + 0.1 + k * (w - 0.2) / n, 0.15, Z + 0.03, 0.1, h - 0.15, 0.1, frame);
  g.box(cx + (R() - 0.5) * Math.max(0, w - 2.6), 0.15, Z + 0.07, 1.0, Math.min(2.1, h - 0.3), 0.05, 0x3a4652);
  if (awn !== undefined) g.box(cx, h + 0.02, Z + 0.55, w, 0.1, 1.1, awn);
}
const board = (slots, x, y, w, Z, max = 1.1) => slots.push({ x, y, w, h: Math.min(max, w / 3.8), z: Z });
const wtank = (g, x, y, z) => { for (const [a, b] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) g.box(x + a, y, z + b, 0.12, 1.5, 0.12, DARK); return g.cyl(x, y + 1.5, z, 1.2, 2.0, 0x8a5a3c, 8).cyl(x, y + 3.5, z, 1.3, 0.8, 0x6b4a34, 8, 0.1); };
const roofSign = (g, slots, w, h, Z) => { g.box(-w / 2 + 0.4, h, Z - 0.4, 0.1, 2.2, 0.1, STEEL).box(w / 2 - 0.4, h, Z - 0.4, 0.1, 2.2, 0.1, STEEL); slots.push({ x: 0, y: h + 1.4, w: w - 0.6, h: Math.min(1.9, (w - 0.6) / 3.8), z: Z - 0.34 }); };

// ───────── 한국 ─────────
// 오피스텔: 1~3층은 간판투성이 상가, 위는 유리 발코니
function officetel(R) {
  const g = new GB(), w = ri(R, 12, 14), d = 11, n = ri(R, 8, 11), fh = 3.1, h = n * fh, wall = pick(R, [0xd9d4c8, 0xbfc4c9, 0xcfd6d2, 0xaab2ba, 0xe6dfcf]), acc = pick(R, [0x3b6ea8, 0x4a8f6a, 0xb8563a, 0x55606c]), Z = d / 2, slots = [];
  g.box(0, 0, 0, w, h, d, wall); shopfront(g, R, -w / 2 + 0.3, w / 2 - 0.3, Z, 2.5, DARK);
  const nb = Math.round(w / 4.2);
  for (let f = 1; f <= 3; f++) { for (let k = 0; k < nb; k++) if (f === 1 || R() < 0.85) board(slots, -w / 2 + w * (k + 0.5) / nb, f * fh - 0.25, w / nb - 0.25, Z, 0.95); if (f < 3) g.box(0, f * fh + 0.45, Z, w - 0.5, 1.85, 0.08, GL); }
  for (let f = 3; f < n; f++) { const y = f * fh; g.box(0, y + 0.3, Z, w - 0.6, 2.1, 0.08, GL).box(0, y, Z + 0.06, w - 0.3, 0.95, 0.1, 0x9fc4d4); sides(g, w, d, y + 0.8, 1.3); }
  for (let k = 0; k <= 4; k++) g.box(-w / 2 + 0.3 + k * (w - 0.6) / 4, 3 * fh, Z + 0.05, 0.3, h - 3 * fh, 0.18, k % 4 ? wall : acc);
  slots.push({ k: 'blade', x: -w / 2 + 0.2, y: 3.6 + 2.3, h: 4.6 }, { k: 'blade', x: w / 2 - 0.2, y: 3.6 + 2.3, h: 4.6 });
  parapet(g, w, d, h, wall, 0.9); g.box(0, h, 0, w - 0.4, 0.07, d - 0.4, 0x3f9b5a).box(-w / 4, h, -d / 4, 3.4, 2.6, 3.2, shade(wall, 0.92)).cyl(w / 4, h, -d / 4, 0.9, 1.6, 0xf2c230, 8);
  roofSign(g, slots, w, h + 0.3, Z);
  return { geo: g.build(), w, d, h, slots };
}
// 한옥: 기단, 나무 기둥, 창호, 툇마루, 기와 팔작지붕
function hanok(R) {
  const g = new GB(), w = ri(R, 9, 12), d = 7, WD = 0x4a3428, PAP = 0xf4ecd8, Z = d / 2, m = Math.round(w / 2.4), bw = (w - 0.3) / m;
  g.box(0, 0, 0, w + 0.6, 0.5, d + 0.6, 0x9a968c).box(0, 0.5, -0.3, w, 2.6, d - 0.6, 0xf2ede2);
  for (let k = 0; k <= m; k++) g.box(-w / 2 + 0.15 + k * bw, 0.5, Z - 0.5, 0.26, 2.6, 0.26, WD);
  for (let k = 0; k < m; k++) { const x = -w / 2 + 0.15 + (k + 0.5) * bw; g.box(x, 0.9, Z - 0.58, bw - 0.5, 1.9, 0.06, PAP).box(x, 0.9, Z - 0.56, 0.06, 1.9, 0.06, WD).box(x, 1.8, Z - 0.56, bw - 0.5, 0.06, 0.06, WD); }
  g.box(0, 0.5, Z - 0.1, w, 0.18, 0.9, 0x8a5a3c).box(0, 3.1, -0.3, w + 0.2, 0.3, d - 0.4, WD);
  g.frust(0, 3.4, -0.3, w + 2.2, d + 2.0, 0.5, w + 1.4, d + 0.4, TILE).frust(0, 3.9, -0.3, w + 1.4, d + 0.4, 1.7, w * 0.6, 0, 0x4a505a).box(0, 5.55, -0.3, w * 0.6 + 0.3, 0.2, 0.4, 0xd9d4c8);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * (w / 2 + 1.0), 3.5, -0.3 + sz * (d / 2 + 0.9), 0.5, 0.35, 0.5, TILE);
  g.box(w / 2 - 0.8, 0, -Z + 0.2, 0.6, 4.6, 0.6, 0x8a7f72);
  return { geo: g.build(), w, d, h: 5.8, slots: [] };
}

// ───────── 일본 ─────────
// 잡거빌딩: 좁고 높다. 층마다 가게, 옆에 세로 간판
function zakkyo(R) {
  const g = new GB(), w = ri(R, 5, 8), d = ri(R, 8, 10), n = ri(R, 3, 6), fh = 3.2, h = n * fh, wall = pick(R, [0xe8e2d4, 0xcfd3d6, 0xb8a58c, 0x8c96a0, 0xf0ece4, 0x9a7f6a, 0xd9c8b0]), Z = d / 2, slots = [];
  g.box(0, 0, 0, w, h, d, wall); shopfront(g, R, -w / 2 + 0.2, w / 2 - 0.2, Z, 2.5, DARK);
  g.box(-w / 4, 1.75, Z + 0.12, 1.5, 0.6, 0.03, pick(R, [0x1d3f8f, 0xf2ede2, 0x8f2f25, 0x2a2a32]));        // 노렌
  for (let f = 1; f <= n; f++) {
    const y = f * fh;
    if (f < n || R() < 0.5) board(slots, 0, y - 0.3, w - 0.5, Z);
    if (f === n) break;
    g.box(0, y + 0.5, Z, w - 0.6, 1.9, 0.08, GL);
    for (let k = 0, m = Math.max(2, Math.round(w / 1.7)); k <= m; k++) g.box(-w / 2 + 0.3 + k * (w - 0.6) / m, y + 0.5, Z + 0.02, 0.08, 1.9, 0.08, DARK);
    sides(g, w, d, y + 0.9, 1.2); if (R() < 0.6) acu(g, R, w, y + 0.2, d);
  }
  const bh = Math.min(5, h - 4.4); slots.push({ k: 'blade', x: (R() < 0.5 ? -1 : 1) * (w / 2 - 0.15), y: 3.4 + bh / 2, h: bh });
  parapet(g, w, d, h, wall); g.box(0, h, 0, w - 0.4, 0.06, d - 0.4, 0x6e7078).box((R() - 0.5) * (w - 3), h, -d / 4, 2.2, 2.2, 2.4, shade(wall, 0.9)).box(R() * 1.5 - 0.7, h + 0.06, d / 4, 0.9, 0.7, 0.45, WHITE);
  if (R() < 0.4) roofSign(g, slots, w, h, Z);
  return { geo: g.build(), w, d, h, slots };
}
// 편의점: 통유리 단층, 색 띠
function konbini(R, i) {
  const g = new GB(), w = 11, d = 9, h = 4.4, Z = d / 2, c = [0x2f9e55, 0x2f6fd8, 0xf08030][i % 3], slots = [];
  g.box(0, 0, 0, w, h, d, WHITE); shopfront(g, R, -w / 2 + 0.3, w / 2 - 0.3, Z, 2.8, STEEL);
  g.box(0, 2.9, Z + 0.06, w + 0.1, 1.1, 0.1, c).box(0, 3.3, Z + 0.09, w + 0.1, 0.22, 0.1, WHITE);
  board(slots, 0, 3.45, 4.2, Z + 0.15, 1.0);
  parapet(g, w, d, h, 0xdcdad4, 0.4); g.box(2, h, -1, 1.6, 0.9, 1.0, WHITE).box(-2.5, h, 0, 1.2, 0.8, 0.9, STEEL);
  g.box(w / 2 - 0.9, 0, Z + 0.5, 0.7, 1.1, 0.5, 0x2f6fd8).box(w / 2 - 1.8, 0, Z + 0.5, 0.7, 1.1, 0.5, 0x8a8f99);
  return { geo: g.build(), w, d, h, slots };
}
// 마치야: 격자 나무 1층, 흰 회벽 2층, 기와 맞배지붕
function machiya(R) {
  const g = new GB(), w = ri(R, 6, 9), d = 8, WD = 0x4a3428, Z = d / 2, m = Math.round(w / 0.5);
  g.box(0, 0, 0, w, 3.0, d, WD).box(0, 3.0, -0.4, w, 2.3, d - 0.8, 0xf2ede2);
  for (let k = 1; k < m; k += 2) g.box(-w / 2 + (k + 0.5) * w / m, 0.3, Z + 0.02, 0.12, 2.3, 0.06, 0x6b4a34);
  g.box(w / 4, 0.1, Z + 0.04, 1.3, 2.2, 0.06, DARK).box(w / 4, 1.7, Z + 0.1, 1.5, 0.6, 0.03, pick(R, [0x1d3f8f, 0x8f2f25, 0xf2ede2]));
  g.frust(0, 2.8, Z - 0.1, w + 0.5, 2.0, 0.55, w + 0.5, 0.2, TILE);
  for (let k = 0, q = Math.max(2, Math.round(w / 2.4)); k < q; k++) g.box(-w / 2 + (k + 0.5) * w / q, 3.7, Z - 0.78, 1.3, 0.9, 0.06, 0x3a3a44);
  g.frust(0, 5.3, 0, w + 0.6, d + 1.0, 2.2, w + 0.6, 0, TILE).box(0, 7.4, 0, w + 0.7, 0.16, 0.4, 0x2f333b);
  return { geo: g.build(), w, d, h: 7.6, slots: [] };
}

// ───────── 중국 ─────────
// 주상복합 러우: 붉은 간판 띠, 방범창 발코니, 옥상 태양열 온수기
function lou(R) {
  const g = new GB(), w = ri(R, 9, 13), d = ri(R, 9, 11), n = ri(R, 5, 7), fh = 3.0, h = n * fh, wall = pick(R, [0xd9d0c0, 0xc9c0b0, 0xe6d8c0, 0xb8c4c8, 0xd8b8a0, 0xcfc8d0]), Z = d / 2, slots = [], nb = Math.round(w / 4.2), m = Math.max(3, Math.round(w / 3));
  g.box(0, 0, 0, w, h, d, wall); shopfront(g, R, -w / 2 + 0.3, w / 2 - 0.3, Z, 2.5, 0x7a1f1f);
  g.box(0, 2.5, Z + 0.05, w, 0.95, 0.12, 0xc8281e);
  for (let k = 0; k < nb; k++) board(slots, -w / 2 + w * (k + 0.5) / nb, 2.98, w / nb - 0.3, Z + 0.12, 0.85);
  for (const s of [-1, 1]) g.cyl(s * (w / 2 - 0.8), 1.7, Z + 0.5, 0.28, 0.5, 0xe0322b, 6).box(s * (w / 2 - 0.8), 2.2, Z + 0.5, 0.04, 0.35, 0.04, DARK);
  for (let f = 1; f < n; f++) {
    const y = f * fh;
    for (let k = 0; k < m; k++) {
      const x = -w / 2 + w * (k + 0.5) / m; g.box(x, y + 0.9, Z, 1.7, 1.4, 0.08, GL);
      if ((k + f) % 2) g.box(x, y + 0.55, Z + 0.3, 1.9, 1.5, 0.55, 0x8d9199).box(x, y + 0.65, Z + 0.32, 1.7, 1.2, 0.56, GL2); else if (R() < 0.5) g.box(x, y + 0.1, Z + 0.25, 0.8, 0.55, 0.4, WHITE);
    }
    sides(g, w, d, y + 0.9, 1.1);
  }
  slots.push({ k: 'blade', x: (R() < 0.5 ? -1 : 1) * (w / 2 - 0.2), y: 6.3, h: 5 });
  parapet(g, w, d, h, wall);
  for (let k = 0, q = ri(R, 1, 3); k < q; k++) { const x = (R() - 0.5) * (w - 3), z = (R() - 0.5) * (d - 3); g.box(x, h, z, 1.6, 0.5, 1.0, STEEL).box(x, h + 0.5, z + 0.1, 1.5, 0.06, 1.1, 0x2f4fa0).wheel(x, h + 0.55, z - 0.45, 0.25, 1.5, 0xd0d4dc); }
  return { geo: g.build(), w, d, h, slots };
}
// 후퉁 집: 회색 벽돌, 붉은 대문과 대련, 회색 기와
function hutong(R) {
  const g = new GB(), w = ri(R, 9, 12), d = 7, Z = d / 2;
  g.box(0, 0, 0, w, 3.4, d, 0x8d9199).box(0, 0, 0, w + 0.1, 0.6, d + 0.1, 0x7a7e86);
  g.box(0, 0.2, Z + 0.05, 1.8, 2.5, 0.12, 0xb8281e).box(0, 2.7, Z + 0.1, 2.4, 0.3, 0.3, TILE).box(-0.45, 1.3, Z + 0.12, 0.14, 0.14, 0.04, 0xe9b320).box(0.45, 1.3, Z + 0.12, 0.14, 0.14, 0.04, 0xe9b320);
  for (const s of [-1, 1]) g.box(s * 1.25, 0.6, Z + 0.03, 0.35, 1.9, 0.04, 0xc8281e).box(s * (w / 2 - 1.6), 1.4, Z, 1.6, 1.2, 0.08, 0x6b3a2a).box(s * (w / 2 - 1.6), 1.5, Z + 0.03, 1.3, 1.0, 0.06, 0xe8dcc0).cyl(s * 1.7, 2.2, Z + 0.4, 0.22, 0.4, 0xe0322b, 6);
  g.frust(0, 3.4, 0, w + 0.8, d + 1.2, 1.7, w + 0.8, 0, 0x5a5f69).box(0, 5.0, 0, w + 0.9, 0.2, 0.35, 0x4a4f59);
  for (const s of [-1, 1]) g.box(s * (w / 2 + 0.4), 5.0, 0, 0.3, 0.5, 0.35, 0x4a4f59);
  return { geo: g.build(), w, d, h: 5.4, slots: [] };
}

// ───────── 미국 ─────────
// 브라운스톤: 현관 계단, 처마 돌림띠, 철제 비상계단
function brownstone(R) {
  const g = new GB(), w = ri(R, 6, 8), d = 11, n = ri(R, 3, 4), fh = 3.4, h = n * fh + 1.2, wall = pick(R, [0x7a4a3a, 0x8f5a48, 0x9c3f32, 0x6e5a50, 0xb08a70, 0xa8503c]), trim = shade(wall, 1.3), Z = d / 2, m = w > 6.5 ? 3 : 2;
  g.box(0, 0, 0, w, h, d, wall);
  const dx = (R() < 0.5 ? -1 : 1) * (w / 2 - 1.3);
  for (let k = 0; k < 4; k++) g.box(dx, 0, Z + 0.2 + (3 - k) * 0.36, 1.6, 0.3 * (k + 1), 0.37, 0x8a8478);
  g.box(dx, 1.2, Z + 0.03, 1.1, 2.3, 0.08, 0x2f3b2f).box(dx, 3.5, Z + 0.1, 1.6, 0.25, 0.3, trim).box(-dx, 0.25, Z, 1.2, 0.7, 0.06, GL);
  for (let f = 0; f < n; f++) {
    const y = 1.2 + f * fh;
    for (let k = 0; k < m; k++) { const x = -w / 2 + w * (k + 0.5) / m; if (f === 0 && Math.abs(x - dx) < 1.2) continue; g.box(x, y + 0.9, Z, 1.1, 1.8, 0.08, GL).box(x, y + 2.7, Z + 0.03, 1.4, 0.22, 0.1, trim).box(x, y + 0.78, Z + 0.05, 1.4, 0.12, 0.16, trim); }
    sides(g, w, d, y + 0.9, 1.5);
    if (f > 0) g.box(-dx * 0.3, y + 0.55, Z + 0.55, w * 0.62, 0.07, 1.0, DARK).box(-dx * 0.3, y + 1.4, Z + 1.03, w * 0.62, 0.06, 0.05, DARK).beam(-dx * 0.3 - w * 0.25, y + 0.6, Z + 0.9, -dx * 0.3 + w * 0.2, y - fh + 0.6, Z + 0.9, 0.08, DARK);
  }
  g.box(0, h - 0.5, Z + 0.15, w + 0.3, 0.5, 0.5, shade(wall, 0.7)).box(0, h, 0, w - 0.3, 0.06, d - 0.3, 0x3a3a40);
  if (R() < 0.4) wtank(g, (R() - 0.5) * 2, h, -d / 4);
  return { geo: g.build(), w, d, h, slots: [] };
}
// 벽돌 상가: 줄무늬 차양, 굵은 처마, 옥상 물탱크나 광고판
function brickshop(R) {
  const g = new GB(), w = ri(R, 10, 14), d = 10, n = ri(R, 2, 4), fh = 3.6, h = n * fh, wall = pick(R, [0x9c4a38, 0xa8503c, 0xd8c8a8, 0x7a5a4a, 0xb86a50, 0x8a9aa8]), Z = d / 2, slots = [], aw = pick(R, [0xc9302c, 0x1f7a4d, 0x1d3f8f, 0xf2c230, 0x222230]), m = Math.round(w / 2.6);
  g.box(0, 0, 0, w, h, d, wall); shopfront(g, R, -w / 2 + 0.4, w / 2 - 0.4, Z, 2.7, DARK, aw);
  for (let k = 0; k < 5; k++) g.box(-w / 2 + 0.4 + (k + 0.5) * (w - 0.8) / 5, 2.73, Z + 0.56, (w - 0.8) / 10, 0.1, 1.1, WHITE);
  board(slots, 0, 3.15, Math.min(w - 1.5, 7), Z + 0.08, 1.15);
  for (let f = 1; f < n; f++) { const y = f * fh; for (let k = 0; k < m; k++) { const x = -w / 2 + w * (k + 0.5) / m; g.box(x, y + 0.9, Z, 1.3, 2.0, 0.08, GL).box(x, y + 2.9, Z + 0.03, 1.6, 0.25, 0.1, shade(wall, 1.3)); } sides(g, w, d, y + 0.9, 1.6); }
  g.box(0, h - 0.6, Z + 0.2, w + 0.4, 0.6, 0.6, shade(wall, 0.72)).box(0, h - 0.9, Z + 0.1, w + 0.2, 0.2, 0.3, shade(wall, 1.2)).box(0, h, 0, w - 0.3, 0.06, d - 0.3, 0x3a3a40).box(-w / 4, h, 0, 1.4, 0.9, 1.0, STEEL);
  const r = R(); if (r < 0.35) wtank(g, w / 4, h, -d / 4); else if (r < 0.6) roofSign(g, slots, w, h, Z);
  return { geo: g.build(), w, d, h, slots };
}
// 서부 술집: 판자 가짜 정면, 포치와 보드워크
function saloon(R) {
  const g = new GB(), w = ri(R, 8, 10), d = 9, WD = pick(R, [0xb08a5a, 0x9a7048, 0xc8a070, 0x8a5a3c]), Z = d / 2;
  g.box(0, 0.4, 0, w, 4.6, d, WD).frust(0, 5.0, 0, w, d, 1.6, 0, d, 0x6b4a34);
  g.box(0, 0.4, Z + 0.1, w + 0.4, 7.2, 0.25, shade(WD, 1.12)).box(0, 7.6, Z + 0.1, w + 0.8, 0.3, 0.45, shade(WD, 0.75));
  g.box(0, 0, Z + 1.3, w + 0.4, 0.4, 2.6, 0x8a6a48).box(0, 3.3, Z + 1.4, w + 0.4, 0.14, 2.6, 0x6b4a34);
  for (const x of [-w / 2 + 0.1, -w / 6, w / 6, w / 2 - 0.1]) g.box(x, 0.4, Z + 2.5, 0.16, 2.9, 0.16, 0x6b4a34);
  g.box(0, 0.4, Z + 0.24, 1.6, 2.3, 0.05, 0x2a2018).box(-0.42, 1.0, Z + 0.3, 0.75, 1.0, 0.05, shade(WD, 0.8)).box(0.42, 1.0, Z + 0.3, 0.75, 1.0, 0.05, shade(WD, 0.8));
  for (const s of [-1, 1]) g.box(s * (w / 2 - 1.6), 1.3, Z + 0.24, 1.5, 1.5, 0.05, GL).box(s * (w / 2 - 1.8), 4.4, Z + 0.24, 1.1, 1.2, 0.05, GL);
  return { geo: g.build(), w, d, h: 7.9, slots: [{ x: 0, y: 6.4, w: Math.min(6, w - 1.6), h: 1.4, z: Z + 0.24 }] };
}

// ───────── 베트남 ─────────
// 튜브 하우스: 폭 4~5m, 층마다 발코니와 덧문, 옥상 스테인리스 물탱크
const PASTEL = [0xf7e3a0, 0xf2c48a, 0xbfe0d0, 0xf4b8a8, 0xc8dcf0, 0xe8e0c8, 0xd8f0c0, 0xf0d0e0];
function tube(R) {
  const g = new GB(), w = 4.2 + Math.floor(R() * 3) * 0.5, d = ri(R, 11, 13), n = ri(R, 3, 5), fh = 3.3, h = n * fh, wall = pick(R, PASTEL), dk = pick(R, [0x2f5f4a, 0x4a3428, 0x2f4f7a, 0x6b3a2a]), Z = d / 2, slots = [];
  g.box(0, 0, 0, w, h, d, wall);
  g.box(0, 0.1, Z, w - 0.6, 2.5, 0.1, 0x33333a).box(-w / 4, 0.1, Z + 0.06, w / 3, 1.0, 0.5, pick(R, [0xd8352a, 0x2f6fd8, 0x8a8f99]));
  board(slots, 0, 2.95, w - 0.3, Z + 0.05, 0.9);
  for (let f = 1; f < n; f++) {
    const y = f * fh;
    g.box(0, y, Z + 0.4, w, 0.14, 0.9, shade(wall, 0.85)).box(0, y + 0.14, Z + 0.8, w, 0.9, 0.08, f % 2 ? dk : shade(wall, 0.92));
    g.box(0, y + 0.2, Z, 1.5, 2.3, 0.08, GL).box(-1.0, y + 0.2, Z + 0.03, 0.5, 2.3, 0.06, dk).box(1.0, y + 0.2, Z + 0.03, 0.5, 2.3, 0.06, dk);
    if (R() < 0.7) g.box((R() - 0.5) * (w - 1.2), y + 1.04, Z + 0.78, 0.9, 0.45, 0.4, 0x4f9d55);
    if (R() < 0.5) g.box((R() < 0.5 ? -1 : 1) * (w / 2 - 0.5), y + 2.3, Z + 0.3, 0.8, 0.5, 0.45, WHITE);
  }
  if (R() < 0.5) g.frust(0, h, Z - 1.2, w, 2.4, 1.3, 0, 2.4, 0x9c4a2a); else g.box(0, h, Z - 0.15, w, 1.0, 0.3, wall).frust(0, h + 1.0, Z - 0.15, w * 0.6, 0.3, 0.7, 0, 0.3, wall);
  g.box(0, h, -d / 4, 1.4, 0.9, 1.0, STEEL).wheel(0, h + 0.9, -d / 4, 0.55, 1.7, 0xd0d4dc);
  return { geo: g.build(), w, d, h, slots };
}
// 옛 상점가 집: 노란 벽, 짙은 나무 덧문, 이끼 낀 기와, 등불
function nhaco(R) {
  const g = new GB(), w = ri(R, 6, 8), d = 9, Y = pick(R, [0xe8b84a, 0xf0c860, 0xd9a83a, 0xe8d0a0]), WD = 0x4a3428, Z = d / 2;
  g.box(0, 0, 0, w, 6.0, d, Y).box(0, 0.1, Z, w - 1.0, 2.5, 0.1, WD).box(0, 0.1, Z + 0.03, 1.4, 2.3, 0.08, 0x2a2018);
  g.frust(0, 2.9, Z + 0.3, w + 0.3, 1.8, 0.5, w + 0.3, 0.2, 0x8a4a34).box(0, 3.5, Z + 0.3, w - 0.6, 0.9, 0.6, WD);
  for (const s of [-1, 1]) g.box(s * w / 4, 4.5, Z, 1.2, 1.2, 0.08, WD).box(s * w / 4, 4.6, Z + 0.03, 0.9, 1.0, 0.06, 0x6b8f7a);
  for (let k = 0; k < 3; k++) g.cyl(-w / 3 + k * w / 3, 2.1, Z + 1.3, 0.22, 0.42, pick(R, [0xe0322b, 0xf2c230, 0x2f9e55, 0xe86aa0, 0x2f6fd8]), 6).box(-w / 3 + k * w / 3, 2.52, Z + 1.3, 0.03, 0.45, 0.03, DARK);
  g.frust(0, 6.0, 0, w + 0.5, d + 0.9, 1.8, w + 0.5, 0, 0x7a4a3a).box(0, 7.7, 0, w + 0.6, 0.16, 0.36, 0x5a3a2c);
  return { geo: g.build(), w, d, h: 7.9, slots: [] };
}

// ───────── 태국 ─────────
// 상가 주택: 4m 칸이 나란히, 칸마다 차양과 방범창, 옥상 물통과 안테나
function thshop(R) {
  const g = new GB(), bays = ri(R, 2, 3), w = bays * 4, d = 10, n = ri(R, 3, 4), fh = 3.3, h = n * fh, wall = pick(R, [0xf2ead8, 0xe8dcc4, 0xd8e8e0, 0xf0d8c0, 0xcfe0f0, 0xf7e0a8]), Z = d / 2, slots = [];
  g.box(0, 0, 0, w, h, d, wall);
  for (let b = 0; b < bays; b++) {
    const x = -w / 2 + 2 + b * 4;
    if (R() < 0.35) { g.box(x, 0.1, Z, 3.4, 2.6, 0.08, 0x9aa0a8); for (let k = 0; k < 4; k++) g.box(x, 0.5 + k * 0.6, Z + 0.02, 3.4, 0.06, 0.08, 0x7d838c); }
    else g.box(x, 0.1, Z, 3.4, 2.6, 0.08, SHOP).box(x, 0.1, Z + 0.03, 0.1, 2.6, 0.08, DARK).box(x + 0.9, 0.1, Z + 0.05, 0.9, 2.1, 0.05, 0x3a4652);
    g.box(x, 2.75, Z + 0.6, 3.7, 0.08, 1.2, pick(R, AWN)); board(slots, x, 3.25, 3.3, Z + 0.05, 0.8);
    for (let f = 1; f < n; f++) {
      const y = f * fh; g.box(x, y + 0.9, Z, 2.6, 1.5, 0.08, GL).box(x, y + 0.85, Z + 0.25, 2.8, 0.06, 0.5, DARK).box(x, y + 2.4, Z + 0.25, 2.8, 0.06, 0.5, DARK).box(x - 1.37, y + 0.85, Z + 0.47, 0.06, 1.6, 0.06, DARK).box(x + 1.37, y + 0.85, Z + 0.47, 0.06, 1.6, 0.06, DARK);
      if (R() < 0.5) g.box(x + 0.8, y + 0.2, Z + 0.25, 0.8, 0.5, 0.45, WHITE);
    }
    if (b) g.box(x - 2, 0, Z + 0.05, 0.3, h, 0.2, shade(wall, 0.9));
    if (R() < 0.7) { const c = pick(R, [0x2f6fd8, 0x8a8f99, 0xe8e2d2]), z = -d / 4 + R(); g.cyl(x, h, z, 0.6, 1.3, c, 8).cyl(x, h + 1.3, z, 0.6, 0.25, shade(c, 0.85), 8, 0.15); }
  }
  for (let f = 1; f < n; f++) sides(g, w, d, f * fh + 0.9, 1.2);
  parapet(g, w, d, h, wall);
  g.box(w / 2 - 1, h, d / 4, 0.05, 2.6, 0.05, DARK).box(w / 2 - 1, h + 2.3, d / 4, 1.0, 0.04, 0.04, DARK).box(w / 2 - 1, h + 2.0, d / 4, 0.7, 0.04, 0.04, DARK);
  return { geo: g.build(), w, d, h, slots };
}
// 티크 수상 가옥: 기둥 위에 올린 집, 가파른 박공과 끝 장식
function stilt(R) {
  const g = new GB(), w = ri(R, 7, 9), d = 7, TK = pick(R, [0x8a5a3c, 0x7a4a30, 0x9a6a44]), Z = d / 2;
  for (const x of [-w / 2 + 0.3, 0, w / 2 - 0.3]) for (const z of [-Z + 0.3, Z - 0.3]) g.box(x, 0, z, 0.3, 2.2, 0.3, 0x5a3a28);
  g.box(0, 2.2, 0, w, 0.2, d, 0x6b4a34).box(0, 2.4, -0.6, w - 0.4, 2.6, d - 1.6, TK).box(0, 2.4, Z - 0.1, w, 0.8, 0.08, 0x6b4a34);
  for (let k = 0; k < 4; k++) g.box(w / 2 - 1.0, 0, Z + 0.2 + (3 - k) * 0.4, 1.2, 0.55 * (k + 1), 0.41, 0x6b4a34);
  for (const s of [-1, 1]) g.box(s * w / 4, 3.0, Z - 1.38, 1.2, 1.4, 0.06, 0x3a2a22);
  g.frust(0, 5.0, -0.2, w + 0.8, d + 0.6, 2.8, w + 0.8, 0, 0x9c4a2a).box(0, 7.7, -0.2, w + 0.9, 0.14, 0.3, 0x7a3a22);
  for (const s of [-1, 1]) g.beam(s * (w / 2 + 0.4), 7.6, -0.2, s * (w / 2 + 0.8), 8.5, -0.2, 0.12, 0xe9b320);
  g.box(-w / 4, 0, 0, 0.7, 0.8, 0.7, 0x9c5a44).box(-w / 4 + 0.9, 0, 0.3, 0.6, 0.6, 0.6, 0xb86a50);
  return { geo: g.build(), w, d, h: 8.2, slots: [] };
}

// ───────── 영국 ─────────
// 테라스 하우스: 칠한 나무 가게 앞, 흰 내리닫이 창, 슬레이트 지붕과 굴뚝
function terrace(R) {
  const g = new GB(), w = ri(R, 6, 8), d = 10, n = 3, fh = 3.3, h = n * fh, br = pick(R, [0xb8a07a, 0x9c5a44, 0x8a6a58, 0xc9b79f, 0x6e5a50, 0xa8503c]), pt = pick(R, [0x1f4d3a, 0x1d2a44, 0x7a1f1f, 0x222230, 0x3a5a7a, 0x5a3a6a]), Z = d / 2, slots = [], gw = w - 2.6;
  g.box(0, 0, 0, w, h, d, br).box(0, 0, Z + 0.06, w, 3.1, 0.14, pt).box(-0.7, 0.5, Z + 0.1, gw, 1.7, 0.1, SHOP).box(w / 2 - 1.0, 0.1, Z + 0.1, 1.0, 2.1, 0.08, shade(pt, 0.7));
  for (let k = 0; k < 3; k++) g.box(-0.7 - gw / 2 + k * gw / 2, 0.5, Z + 0.13, 0.07, 1.7, 0.08, pt);
  board(slots, 0, 2.65, w - 0.6, Z + 0.14, 0.75);
  for (let f = 1; f < n; f++) {
    const y = f * fh;
    for (const s of [-1, 1]) { const x = s * w / 4; g.box(x, y + 0.7, Z, 1.25, 1.95, 0.08, WHITE).box(x, y + 0.8, Z + 0.03, 1.05, 0.82, 0.06, GL).box(x, y + 1.72, Z + 0.03, 1.05, 0.82, 0.06, GL).box(x, y + 2.65, Z + 0.02, 1.5, 0.25, 0.1, 0xe8e2d2); }
    sides(g, w, d, y + 0.9, 1.4);
  }
  g.box(0, h - 0.3, Z + 0.08, w, 0.3, 0.2, 0xe8e2d2).frust(0, h, 0, w, d, 2.2, w, 0, 0x4a4f5a);
  const cx = (R() < 0.5 ? -1 : 1) * (w / 2 - 0.5); g.box(cx, h, 0, 0.9, 3.2, 1.6, shade(br, 0.9)); for (const z of [-0.45, 0, 0.45]) g.cyl(cx, h + 3.2, z, 0.16, 0.5, 0xb86a50, 6);
  return { geo: g.build(), w, d, h: h + 2.4, slots };
}
// 튜더 펍: 흰 회벽에 검은 나무 뼈대, 튀어나온 위층, 가파른 지붕
function tudor(R) {
  const g = new GB(), w = ri(R, 8, 10), d = 8, PL = 0xf2ece0, BM = 0x2f2620, Z = d / 2, Z2 = Z + 0.3, m = Math.round(w / 1.6);
  g.box(0, 0, 0, w, 2.9, d, pick(R, [0xa8503c, 0xc9b79f, PL])).box(0, 2.9, 0, w + 0.6, 2.8, d + 0.6, PL);
  for (let k = 0; k <= m; k++) g.box(-w / 2 - 0.3 + k * (w + 0.6) / m, 2.9, Z2 + 0.01, 0.16, 2.8, 0.06, BM);
  g.box(0, 2.9, Z2 + 0.01, w + 0.6, 0.2, 0.08, BM).box(0, 5.5, Z2 + 0.01, w + 0.6, 0.2, 0.08, BM).box(0, 0, Z + 0.03, 1.1, 2.2, 0.08, 0x4a3428);
  for (const s of [-1, 1]) g.beam(s * 0.6, 3.1, Z2 + 0.03, s * (w / 2), 5.5, Z2 + 0.03, 0.14, BM).box(s * w / 4, 3.8, Z2 + 0.02, 1.1, 1.1, 0.06, GL).box(s * (w / 2 - 1.4), 1.0, Z + 0.02, 1.3, 1.2, 0.06, GL);
  g.frust(0, 5.7, 0, w + 1.0, d + 1.2, 3.2, w + 1.0, 0, pick(R, [0x6e4a34, 0x5a4a3a, 0x7a5a3a])).box(w / 2 - 1.2, 5.7, -1, 1.0, 4.2, 1.0, 0x9c5a44);
  return { geo: g.build(), w, d, h: 9.2, slots: [{ x: -w / 4 - 0.2, y: 2.5, w: 2.8, h: 0.7, z: Z + 0.05 }] };
}

// ───────── 프랑스 ─────────
// 오스만 양식: 크림색 돌, 연철 발코니, 아연 망사르드 지붕과 지붕창, 굴뚝 화분
function hauss(R) {
  const g = new GB(), w = ri(R, 9, 13), d = 11, n = ri(R, 4, 5), fh = 3.3, h = n * fh, st = pick(R, [0xe8dcc8, 0xf0e6d4, 0xe0d2b8, 0xd8ccb8, 0xece2d0]), Z = d / 2, slots = [], aw = pick(R, [0x9c1f2f, 0x1f4d3a, 0x1d2a44, 0xb8452f, 0x2a2a32]), m = Math.round(w / 2.7);
  g.box(0, 0, 0, w, h, d, st); shopfront(g, R, -w / 2 + 0.5, w / 2 - 0.5, Z, 2.6, shade(aw, 0.8), aw); board(slots, 0, 2.95, Math.min(w - 2, 5.2), Z + 0.08, 0.6);
  for (let f = 1; f < n; f++) {
    const y = f * fh, bal = f === 1 || f === n - 1;
    for (let k = 0; k < m; k++) { const x = -w / 2 + w * (k + 0.5) / m; g.box(x, y + 0.35, Z, 1.2, 2.3, 0.08, GL).box(x, y + 2.75, Z + 0.03, 1.5, 0.18, 0.1, shade(st, 0.85)); if (!bal) g.box(x, y + 0.35, Z + 0.12, 1.4, 0.8, 0.06, DARK); }
    if (bal) g.box(0, y + 0.2, Z + 0.3, w - 0.3, 0.12, 0.7, shade(st, 0.85)).box(0, y + 0.32, Z + 0.62, w - 0.3, 0.85, 0.05, DARK);
    sides(g, w, d, y + 0.5, 1.8);
  }
  g.box(0, h - 0.25, Z + 0.1, w + 0.3, 0.25, 0.4, shade(st, 0.9)).frust(0, h, 0, w, d, 2.6, w - 1.8, d - 3.2, 0x6a7684).box(0, h + 2.6, 0, w - 1.8, 0.1, d - 3.2, 0x55606c);
  for (let k = 0; k < m; k++) { const x = -w / 2 + w * (k + 0.5) / m; g.box(x, h + 0.3, Z - 0.75, 1.1, 1.5, 0.9, shade(st, 1.02)).box(x, h + 0.5, Z - 0.29, 0.8, 1.0, 0.04, GL); }
  for (const s of [-1, 1]) { g.box(s * (w / 2 - 0.5), h, 0, 0.8, 3.6, 2.6, shade(st, 0.92)); for (let k = 0; k < 4; k++) g.cyl(s * (w / 2 - 0.5), h + 3.6, -0.9 + k * 0.6, 0.14, 0.45, 0xc86a40, 5); }
  return { geo: g.build(), w, d, h: h + 3.4, slots };
}
// 시골 목골조 집: 알록달록한 벽, 덧문과 꽃 상자, 붉은 기와
function maison(R) {
  const g = new GB(), w = ri(R, 6, 8), d = 8, col = pick(R, [0xe8b06a, 0xd98a8a, 0xa8c8a0, 0x9ab8d8, 0xf0e0a0, 0xe8dcc8]), BM = 0x5a3a28, SH = pick(R, [0x3a6f9a, 0x5f8f6a, 0x9c3f32]), Z = d / 2, m = Math.round(w / 1.8);
  g.box(0, 0, 0, w, 6.2, d, col);
  for (let k = 0; k <= m; k++) g.box(-w / 2 + k * w / m, 0, Z + 0.01, 0.15, 6.2, 0.06, BM);
  g.box(0, 3.0, Z + 0.01, w, 0.18, 0.08, BM).box(0, 6.0, Z + 0.01, w, 0.2, 0.08, BM).box(0, 0, Z + 0.04, 1.0, 2.1, 0.08, SH);
  for (const s of [-1, 1]) for (const y of [1.0, 3.8]) g.box(s * w / 4, y, Z + 0.03, 0.9, 1.3, 0.06, GL).box(s * w / 4 - 0.65, y, Z + 0.05, 0.36, 1.3, 0.05, SH).box(s * w / 4 + 0.65, y, Z + 0.05, 0.36, 1.3, 0.05, SH).box(s * w / 4, y - 0.25, Z + 0.2, 1.1, 0.25, 0.3, y > 2 ? 0xd8352a : 0xe86aa0);
  g.frust(0, 6.2, 0, w + 0.8, d + 1.0, 3.4, w + 0.8, 0, pick(R, [0x9c4a2a, 0x8a4a34, 0x7a4030])).box(-w / 4, 6.2, -1, 0.8, 4.2, 0.8, 0x9c5a44);
  return { geo: g.build(), w, d, h: 9.8, slots: [] };
}

// ───────── 이집트 ─────────
// 카이로식 아파트: 짓다 만 붉은 벽돌 뼈대(옥상에 철근)이거나, 모래색 회벽에 나무 격자 창
function egblock(R) {
  const g = new GB(), w = ri(R, 9, 12), d = 10, n = ri(R, 4, 7), fh = 3.0, h = n * fh, raw = R() < 0.55, wall = raw ? 0xb0624a : pick(R, [0xe6cf9c, 0xdcc48e, 0xf0dcae, 0xd8b880, 0xe8d8b8]), fr = raw ? CONC : shade(wall, 0.88), Z = d / 2, slots = [], m = Math.round(w / 3.2), bw = w / m;
  g.box(0, 0, 0, w, h, d, wall);
  for (let k = 0; k <= m; k++) g.box(-w / 2 + k * bw, 0, Z + 0.02, 0.4, h, 0.12, fr);
  for (let f = 1; f <= n; f++) g.box(0, f * fh - 0.3, Z + 0.02, w, 0.3, 0.12, fr);
  for (let k = 0; k < m; k++) {
    const x = -w / 2 + (k + 0.5) * bw; g.box(x, 0.1, Z, bw - 0.7, 2.3, 0.1, 0x33333a);
    if (R() < 0.6) g.box(x, 2.45, Z + 0.6, bw - 0.4, 0.08, 1.1, pick(R, AWN)); if (R() < 0.6) board(slots, x, 2.95, bw - 0.6, Z + 0.1, 0.65);
    for (let f = 1; f < n; f++) {
      const y = f * fh;
      if (raw && R() < 0.25) g.box(x, y + 0.8, Z, 1.3, 1.3, 0.1, DARK);
      else if (!raw && (k + f) % 3 === 0) g.box(x, y + 0.6, Z + 0.3, 1.7, 1.7, 0.6, 0x6b4a34).box(x, y + 0.75, Z + 0.32, 1.4, 1.4, 0.6, 0x8a6a48);
      else g.box(x, y + 0.8, Z, 1.3, 1.3, 0.08, GL).box(x - 0.5, y + 0.8, Z + 0.03, 0.4, 1.3, 0.05, 0x3f7f5a);
    }
  }
  for (let f = 1; f < n; f++) sides(g, w, d, f * fh + 0.9, 1.1, 0x4a5a66);
  if (raw) for (let k = 0; k <= m; k++) for (const z of [Z - 0.3, -Z + 0.3]) g.box(-w / 2 + 0.2 + k * (w - 0.4) / m, h, z, 0.4, 1.4, 0.4, CONC).box(-w / 2 + 0.2 + k * (w - 0.4) / m, h + 1.4, z, 0.06, 0.9, 0.06, 0x5a3a28);
  else parapet(g, w, d, h, wall);
  for (let k = 0, q = ri(R, 2, 4); k < q; k++) { const x = (R() - 0.5) * (w - 2), z = (R() - 0.5) * (d - 3); g.box(x, h, z, 0.08, 1.0, 0.08, DARK).cyl(x, h + 0.9, z + 0.15, 0.55, 0.08, 0xe8e6e0, 8, 0.45); }
  g.cyl(w / 4, h, -d / 4, 0.7, 1.4, 0x8a8f99, 8);
  return { geo: g.build(), w, d, h: h + (raw ? 2.3 : 0.6), slots };
}
// 흙벽돌 집: 돔 지붕, 파란 문, 채색 띠
function mudhouse(R) {
  const g = new GB(), w = ri(R, 7, 10), d = 8, M = pick(R, [0xd9b97a, 0xcfa868, 0xe0c48a]), B = pick(R, [0x2f7fb8, 0x3f9f8f, 0x4a78b8]), Z = d / 2, m = Math.round(w / 1.2);
  g.box(0, 0, 0, w, 3.8, d, M).box(0, 3.8, Z - 0.15, w, 0.5, 0.3, M);
  for (let k = 0; k < m; k += 2) g.frust(-w / 2 + (k + 0.5) * w / m, 4.3, Z - 0.15, w / m, 0.3, 0.5, 0, 0.3, M);
  g.box(0, 0, Z + 0.03, 1.2, 2.3, 0.08, B).box(0, 2.3, Z + 0.03, 1.6, 0.25, 0.08, 0xf2e6c0);
  for (const s of [-1, 1]) g.box(s * (w / 2 - 1.5), 1.3, Z + 0.02, 0.9, 1.0, 0.06, B).box(s * (w / 2 - 1.5), 1.4, Z + 0.04, 0.6, 0.8, 0.06, DARK);
  for (let k = 0; k < 6; k++) g.box(-w / 2 + 0.6 + k * (w - 1.2) / 5, 3.0, Z + 0.02, 0.5, 0.25, 0.04, [0xc8281e, B, 0xf2c230][k % 3]);
  const dx = (R() - 0.5) * (w - 4.2); g.cyl(dx, 3.8, -0.5, 1.9, 0.6, M, 10, 1.7).cyl(dx, 4.4, -0.5, 1.7, 0.7, M, 10, 1.15).cyl(dx, 5.1, -0.5, 1.15, 0.5, M, 10, 0.3);
  return { geo: g.build(), w, d, h: 5.6, slots: [] };
}

export function buildTown() {
  const R = rng(7741), out = {}, add = (name, n, fn) => { for (let i = 0; i < n; i++) out[name + '-' + i] = fn(R, i); };
  add('kr/officetel', 4, officetel); add('kr/hanok', 4, hanok);
  add('jp/zakkyo', 6, zakkyo); add('jp/konbini', 3, konbini); add('jp/machiya', 4, machiya);
  add('cn/lou', 6, lou); add('cn/hutong', 4, hutong);
  add('us/brown', 5, brownstone); add('us/brick', 5, brickshop); add('us/saloon', 4, saloon);
  add('vn/tube', 6, tube); add('vn/nhaco', 4, nhaco);
  add('th/shop', 6, thshop); add('th/stilt', 4, stilt);
  add('uk/terrace', 6, terrace); add('uk/tudor', 4, tudor);
  add('fr/hauss', 6, hauss); add('fr/maison', 4, maison);
  add('eg/block', 6, egblock); add('eg/mud', 4, mudhouse);
  return out;
}
