// 한국 동네 전용: 상가 건물, 빨간 벽돌 빌라, 아파트를 코드로 짓고, 길거리 소품과 탈것을 만든다.
// 건물은 앞면이 +Z, 원점이 바닥 한가운데다. slots는 간판 자리(건물 기준 좌표)다.
import { GB } from './geo.js';
import { rng } from './core.js';

const GLASS = 0x54728a, SHOP = 0xa6cfdd, ROOF = 0x3f9b5a, CONC = 0xb9b6ae, DARK = 0x2a2a32, WHITE = 0xf2f0ea, STEEL = 0xb8bcc6, RED = 0xd8352a, YEL = 0xf2c230;
const WALLS = [0xd9d4c8, 0xbfc4c9, 0xe6dfcf, 0xc9b79f, 0xaab2ba, 0xdcc9b0, 0xcfd6d2, 0xe9e4dc, 0xb8a894];
const AWN = [0xd8352a, 0x2f6fd8, 0x2f9e55, 0xf2a22b, 0x7a4fb8, 0x1f8f8f];
const BRICK = [0xa8503c, 0x9c5a44, 0xb86a50, 0xc8a888, 0x8f4a3a, 0xb07a5a];
const shade = (hex, k) => { const r = (hex >> 16) * k, g = (hex >> 8 & 255) * k, b = (hex & 255) * k; return (Math.min(255, r) << 16) | (Math.min(255, g) << 8) | Math.min(255, b) | 0; };

// 옥상: 초록 방수 페인트, 난간, 옥탑, 물탱크, 실외기
function roof(g, R, w, d, h, wall) {
  g.box(0, h, 0, w - 0.4, 0.07, d - 0.4, ROOF);
  g.box(0, h, d / 2 - 0.1, w, 0.75, 0.2, wall).box(0, h, -d / 2 + 0.1, w, 0.75, 0.2, wall).box(-w / 2 + 0.1, h, 0, 0.2, 0.75, d, wall).box(w / 2 - 0.1, h, 0, 0.2, 0.75, d, wall);
  const px = (R() - 0.5) * (w - 5.5), pz = -d / 2 + 2.3;
  g.box(px, h, pz, 3.2, 2.5, 3, shade(wall, 0.92)).box(px, h + 2.5, pz, 3.6, 0.14, 3.4, CONC).box(px, h + 0.9, pz + 1.51, 0.9, 1.0, 0.04, GLASS);
  const tx = px + (px > 0 ? -1 : 1) * 3.1, tc = R() < 0.7 ? YEL : 0x3b78c4;
  g.box(tx, h, pz, 1.5, 0.5, 1.5, 0x6e6a62).cyl(tx, h + 0.5, pz, 0.8, 1.5, tc, 8).cyl(tx, h + 2.0, pz, 0.8, 0.25, shade(tc, 0.85), 8, 0.2);
  for (let k = 0, n = 1 + Math.floor(R() * 3); k < n; k++) g.box((R() - 0.5) * (w - 2), h + 0.07, d / 2 - 1.2 - R() * 2, 0.9, 0.7, 0.45, WHITE);
}

// 동네 상가: 층마다 창 띠와 간판 띠, 옆에 계단실
function sangga(R) {
  const g = new GB(), w = 8 + Math.floor(R() * 6), d = 8 + Math.floor(R() * 4), n = 3 + Math.floor(R() * 4), fh = 3.3, h = n * fh, wall = WALLS[Math.floor(R() * WALLS.length)], slots = [];
  g.box(0, 0, 0, w, h, d, wall);
  const st = R() < 0.7 ? (R() < 0.5 ? -1 : 1) : 0, sw = 2.3, fx0 = -w / 2 + (st < 0 ? sw : 0.25), fx1 = w / 2 - (st > 0 ? sw : 0.25), fw = fx1 - fx0, fcx = (fx0 + fx1) / 2, Z = d / 2;
  // 1층 가게
  g.box(fcx, 0, Z, fw, 0.18, 0.14, CONC).box(fcx, 0.18, Z, fw - 0.2, 2.35, 0.1, SHOP);
  const bays = Math.max(2, Math.round(fw / 2.6));
  for (let k = 0; k <= bays; k++) g.box(fx0 + 0.1 + k * (fw - 0.2) / bays, 0.18, Z + 0.03, 0.1, 2.35, 0.1, DARK);
  g.box(fcx + (R() - 0.5) * (fw - 2.4), 0.18, Z + 0.07, 1.0, 2.1, 0.05, 0x3a4652);
  if (R() < 0.65) g.box(fcx, 2.5, Z + 0.5, fw, 0.1, 1.0, AWN[Math.floor(R() * AWN.length)]);
  // 층마다 간판 띠, 위층 창
  for (let f = 1; f <= n; f++) {
    const y = f * fh, nb = Math.max(1, Math.round(fw / 4.3)), bw = fw / nb;
    if (f < n || R() < 0.5) for (let k = 0; k < nb; k++) if (f === 1 || R() < 0.86) slots.push({ x: fx0 + bw * (k + 0.5), y: y - 0.22, w: bw - 0.25, h: Math.min(1.05, (bw - 0.25) / 3.7) });
    if (f === n) break;
    g.box(fcx, y + 0.55, Z, fw - 0.5, 1.75, 0.08, GLASS);
    const m = Math.max(2, Math.round(fw / 1.9));
    for (let k = 0; k <= m; k++) g.box(fx0 + 0.25 + k * (fw - 0.5) / m, y + 0.55, Z + 0.02, 0.09, 1.75, 0.08, WHITE);
    for (const s of [-1, 1]) g.box(s * w / 2, y + 0.9, -0.5, 0.06, 1.2, d * 0.45, GLASS);
    g.box(0, y + 0.9, -d / 2, w * 0.6, 1.2, 0.06, GLASS);
    if (R() < 0.7) g.box((R() < 0.5 ? -1 : 1) * (w / 2 + 0.22), y + 0.2, d / 4 + (R() - 0.5), 0.44, 0.62, 0.85, WHITE);
  }
  // 계단실
  if (st) {
    const sx = st * (w / 2 - sw / 2); g.box(sx, 0, Z - 0.35, sw - 0.15, h + 1.4, 1.2, shade(wall, 0.9)).box(sx, 0, Z + 0.26, 1.1, 2.15, 0.04, DARK);
    for (let f = 1; f < n; f++) g.box(sx, f * fh + 1.5, Z + 0.26, 1.0, 1.1, 0.04, GLASS);
    if (h > 9) slots.push({ k: 'blade', x: sx - st * (sw / 2 + 0.1), y: 3.6 + Math.min(4.6, h - 4.6) / 2, h: Math.min(4.6, h - 4.6), z: Z + 0.25 });
  } else if (h > 9 && R() < 0.8) slots.push({ k: 'blade', x: (R() < 0.5 ? -1 : 1) * (w / 2 - 0.2), y: 3.6 + Math.min(4.6, h - 4.6) / 2, h: Math.min(4.6, h - 4.6) });
  roof(g, R, w, d, h, wall);
  const r = R();
  if (r < 0.14) g.box(0, h, 0, 1.4, 2.2, 1.4, wall).cyl(0, h + 2.2, 0, 1.0, 1.8, 0x8a8f99, 4, 0, 0.785).box(0, h + 4.0, 0, 0.16, 1.7, 0.16, 0xff2a2a).box(0, h + 5.0, 0, 1.0, 0.16, 0.16, 0xff2a2a);   // 옥상 교회
  else if (r < 0.4) { const bw = Math.min(w * 0.75, 7); g.box(-bw / 2 + 0.2, h, Z - 0.5, 0.12, 2.4, 0.12, STEEL).box(bw / 2 - 0.2, h, Z - 0.5, 0.12, 2.4, 0.12, STEEL); slots.push({ x: 0, y: h + 1.5, w: bw, h: bw / 3.8, z: Z - 0.42 }); }
  return { geo: g.build(), w, d, h, slots };
}

// 빨간 벽돌 빌라: 1층 필로티 주차장
function villa(R) {
  const g = new GB(), w = 9 + Math.floor(R() * 4), d = 9 + Math.floor(R() * 3), n = 3 + Math.floor(R() * 2), fh = 2.9, h = (n + 1) * fh, br = BRICK[Math.floor(R() * BRICK.length)], Z = d / 2, slots = [];
  g.box(0, fh, 0, w, h - fh, d, br).box(0, 0, -d / 4, w - 0.5, fh, d / 2, 0x8f8f96).box(0, 0, 0.6, w - 0.8, 0.04, d - 1.4, 0x55555c);
  for (const x of [-w / 2 + 0.35, 0, w / 2 - 0.35]) g.box(x, 0, Z - 0.35, 0.55, fh, 0.55, CONC);
  g.box(-w / 4, 0, 0.02, 1.3, 2.2, 0.06, 0x3a4652).box(0, fh - 0.25, Z, w, 0.25, 0.12, WHITE);
  const nw = w > 10 ? 3 : 2;
  for (let f = 1; f <= n; f++) {
    const y = f * fh;
    for (let k = 0; k < nw; k++) { const x = -w / 2 + w * (k + 0.5) / nw; g.box(x, y + 0.85, Z, 2.0, 1.45, 0.08, WHITE).box(x, y + 0.95, Z + 0.03, 1.75, 1.25, 0.06, GLASS); if (k % 2 === 0) g.box(x, y + 0.2, Z + 0.35, 2.3, 0.75, 0.7, shade(br, 0.85)); }
    for (const s of [-1, 1]) g.box(s * w / 2, y + 1.0, 0, 0.06, 1.1, 1.5, GLASS);
    g.box(0, y + 1.0, -d / 2, 1.6, 1.1, 0.06, GLASS);
    if (R() < 0.6) g.box((R() < 0.5 ? -1 : 1) * (w / 2 + 0.22), y + 0.2, -d / 4, 0.44, 0.62, 0.85, WHITE);
  }
  slots.push({ x: w / 4, y: fh - 0.75, w: 2.6, h: 0.65, z: Z + 0.05, k: 'villa' });
  roof(g, R, w, d, h, br);
  return { geo: g.build(), w, d, h, slots };
}

// 판상형 아파트: 앞은 발코니 유리 띠, 뒤는 복도, 옆벽에 동 번호
function apt(R, no) {
  const g = new GB(), w = 26, d = 10, n = 14 + Math.floor(R() * 4), fh = 2.9, h = n * fh, body = 0xece8df, acc = [0x4a78b8, 0x5a9a6a, 0xc86a4a][no % 3], Z = d / 2, slots = [];
  g.box(0, 0, 0, w, h, d, body).box(0, 0, 0, w + 0.2, 1.2, d + 0.2, 0x9a968f);
  for (let f = 1; f < n; f++) g.box(0, f * fh + 0.75, Z, w - 1.0, 1.55, 0.08, GLASS).box(0, f * fh + 1.0, -Z, w - 0.8, 0.95, 0.06, 0x7d8a96);
  for (let k = 0; k <= 8; k++) g.box(-w / 2 + 0.5 + k * (w - 1) / 8, 1.2, Z + 0.03, 0.34, h - 1.2, 0.16, body);
  for (const s of [-1, 1]) {
    g.box(s * w / 4, 0, Z + 0.06, 1.7, h + 2.4, 0.26, acc).box(s * w / 4, 2.7, Z + 1.0, 3.2, 0.2, 2.0, CONC).box(s * w / 4, 0, Z + 0.2, 1.3, 2.3, 0.05, 0x3a4652).box(s * w / 4, h, 0, 4, 2.4, 4.5, shade(body, 0.93));
    g.box(s * (w / 2), h - 8.5, 0, 0.08, 7.5, d - 1.6, acc);
    slots.push({ x: s * (w / 2), z: 0, nx: s, nz: 0, y: h - 3.2, w: 5.6, h: 1.4, t: no ? '102동' : '101동' }, { x: s * (w / 2), z: 0, nx: s, nz: 0, y: h - 6, w: 5.6, h: 1.4, t: '영끌캐슬' });
  }
  g.box(0, h, 0, w + 0.5, 0.45, d + 0.5, CONC);
  return { geo: g.build(), w, d, h, slots };
}

export function buildKoreaBuildings() {
  const R = rng(20261223), out = {};
  for (let i = 0; i < 12; i++) out['kr/sangga-' + i] = sangga(R);
  for (let i = 0; i < 6; i++) out['kr/villa-' + i] = villa(R);
  for (let i = 0; i < 2; i++) out['kr/apt-' + i] = apt(R, i);
  return out;
}

// ───────── 길거리 소품 ─────────
export const KP = {
  // 전봇대: 변압기와 길 방향(X)으로 늘어진 전선
  kpole: g => { g.cyl(0, 0, 0, 0.2, 7.8, 0x9a968c, 6, 0.14).box(0, 7.0, 0, 0.12, 0.12, 2.3, 0x6e6a62).box(0, 6.3, 0, 0.1, 0.1, 1.6, 0x6e6a62).cyl(0, 5.0, 0.42, 0.3, 0.95, 0x8d9199, 6).box(0, 5.5, 0.2, 0.08, 0.08, 0.5, 0x6e6a62);
    for (const [y, z, t] of [[7.12, -1.0, 0.03], [7.12, 0, 0.03], [7.12, 1.0, 0.03], [6.4, -0.7, 0.03], [6.4, 0.7, 0.03], [4.7, 0.16, 0.045], [4.4, -0.12, 0.035]]) g.box(0, y, z, 9.4, t, t, 0x1c1c20);
    return g.box(0.01, 2.2, 0.2, 0.3, 0.9, 0.03, WHITE); },
  busstop: g => g.box(0, 2.5, 0, 4.4, 0.12, 1.7, 0x3b78c4).cyl(-2.0, 0, -0.65, 0.06, 2.5, STEEL, 5).cyl(2.0, 0, -0.65, 0.06, 2.5, STEEL, 5).box(0, 0.5, -0.72, 3.9, 1.8, 0.05, SHOP).box(0, 0.42, -0.3, 2.8, 0.08, 0.45, 0x8a5a3c)
    .box(-1.2, 0, -0.3, 0.08, 0.42, 0.4, STEEL).box(1.2, 0, -0.3, 0.08, 0.42, 0.4, STEEL).box(2.6, 0, 0.3, 0.4, 2.7, 0.14, 0x2f6fd8).box(2.6, 1.5, 0.38, 0.32, 0.8, 0.02, 0x1c1c22),
  subway: g => { g.box(-1.6, 0, 0, 0.25, 1.1, 5, CONC).box(1.6, 0, 0, 0.25, 1.1, 5, CONC).box(0, 0, -2.4, 3.45, 1.1, 0.25, CONC).box(0, 0.02, 0.2, 2.95, 0.04, 4.4, 0x17171c);
    for (let k = 0; k < 4; k++) g.box(0, 0.04, 1.8 - k * 0.9, 2.95, 0.02, 0.12, 0x44444c);
    for (const x of [-1.6, 1.6]) for (const z of [-2.3, 2.3]) g.cyl(x, 1.1, z, 0.06, 1.7, STEEL, 5);
    return g.box(0, 2.8, 0, 3.9, 0.14, 5.4, SHOP).box(2.3, 0, 2.7, 0.6, 3.4, 0.26, 0x2f9e55).box(2.3, 3.4, 2.7, 0.75, 0.55, 0.32, YEL).cyl(2.3, 2.2, 2.84, 0.24, 0.5, WHITE, 8); },
  shade: g => g.box(0, 0, 0, 0.5, 0.12, 0.5, 0x6e6a62).cyl(0, 0, 0, 0.07, 3.1, STEEL, 6).cyl(0, 2.65, 0, 1.9, 0.6, 0x2f9e55, 8, 0.1),
  ginkgo: g => g.box(0, 0, 0, 1.2, 0.06, 1.2, 0x5b4a3c).cyl(0, 0, 0, 0.2, 2.8, 0x6b5340, 6, 0.13).cyl(0, 2.2, 0, 1.55, 1.7, 0xf2c230, 7, 1.15).cyl(0, 3.9, 0, 1.15, 1.5, 0xf7d54a, 7, 0.55).cyl(0, 5.4, 0, 0.55, 0.9, 0xf2c230, 6, 0.1),
  ktree: g => g.box(0, 0, 0, 1.2, 0.06, 1.2, 0x5b4a3c).cyl(0, 0, 0, 0.22, 2.6, 0x5a4034, 6, 0.14).cyl(0, 2.1, 0, 1.7, 1.6, 0x4f9d55, 7, 1.5).cyl(0, 3.7, 0, 1.5, 1.3, 0x5fb565, 7, 0.6),
  kmailbox: g => g.box(0, 0, 0, 0.5, 0.45, 0.45, DARK).box(0, 0.45, 0, 0.62, 0.85, 0.52, RED).box(0, 1.3, 0, 0.66, 0.08, 0.56, 0xb02a22).box(0, 1.0, 0.261, 0.42, 0.06, 0.01, DARK),
  trashbags: g => g.box(-0.3, 0, 0, 0.6, 0.5, 0.55, WHITE, 0.3).box(0.32, 0, 0.2, 0.55, 0.45, 0.5, 0xe8d26a, -0.4).box(0, 0.42, 0.1, 0.5, 0.4, 0.5, WHITE, 0.8).box(0.8, 0, -0.2, 0.55, 0.6, 0.45, 0xb08a5a, 0.2).box(-0.85, 0, 0.1, 0.4, 0.7, 0.4, 0x4f8fd0, 0.1),
  bollard: g => { for (const x of [-0.9, 0, 0.9]) g.cyl(x, 0, 0, 0.11, 0.85, YEL, 6).cyl(x, 0.45, 0, 0.115, 0.12, DARK, 6); return g; },
  banner: g => g.cyl(-2.15, 0, 0, 0.05, 3.0, STEEL, 5).cyl(2.15, 0, 0, 0.05, 3.0, STEEL, 5).box(0, 1.9, 0, 4.3, 0.95, 0.03, WHITE),
  bike: g => { for (const z of [-0.5, 0.5]) g.wheel(-0.55, 0, z, 0.33, 0.05, DARK, Math.PI / 2).wheel(0.55, 0, z, 0.33, 0.05, DARK, Math.PI / 2).box(0, 0.5, z, 1.0, 0.07, 0.07, 0x2fae6a).box(-0.25, 0.5, z, 0.07, 0.45, 0.07, 0x2fae6a).box(0.5, 0.5, z, 0.07, 0.5, 0.07, 0x2fae6a).box(-0.25, 0.95, z, 0.3, 0.07, 0.16, DARK).box(0.5, 1.0, z, 0.07, 0.07, 0.5, DARK);
    return g.box(0, 0, 0, 0.1, 0.9, 1.6, STEEL); },
  playground: g => g.box(0, 0, 0, 1.5, 0.1, 1.5, 0xd98a4a).cyl(-0.65, 0, -0.65, 0.07, 2.9, YEL, 5).cyl(0.65, 0, -0.65, 0.07, 2.9, YEL, 5).cyl(-0.65, 0, 0.65, 0.07, 2.9, YEL, 5).cyl(0.65, 0, 0.65, 0.07, 2.9, YEL, 5).box(0, 1.6, 0, 1.5, 0.12, 1.5, 0x3b78c4)
    .cyl(0, 2.9, 0, 1.25, 0.9, RED, 4, 0, 0.785).box(0, 1.15, 1.35, 0.9, 0.1, 1.2, YEL).box(0, 0.6, 2.4, 0.9, 0.1, 1.2, YEL).box(0, 0.12, 3.4, 0.9, 0.1, 1.0, YEL).box(-2.6, 2.3, 0, 2.6, 0.1, 0.1, 0x3b78c4).cyl(-3.8, 0, 0, 0.06, 2.3, 0x3b78c4, 5).cyl(-1.4, 0, 0, 0.06, 2.3, 0x3b78c4, 5)
    .box(-3.0, 0.5, 0, 0.5, 0.06, 0.3, RED).box(-2.2, 0.5, 0, 0.5, 0.06, 0.3, RED).box(-3.0, 0.5, 0, 0.03, 1.8, 0.03, DARK).box(-2.2, 0.5, 0, 0.03, 1.8, 0.03, DARK),
  guardbox: g => g.box(0, 0, 0, 2.2, 2.4, 2.2, 0xe8e2d2).box(0, 1.0, 1.11, 1.5, 0.9, 0.03, GLASS).box(1.11, 1.0, 0, 0.03, 0.9, 1.3, GLASS).box(0, 2.4, 0, 2.7, 0.16, 2.7, 0x4a78b8).box(-0.7, 0, 1.11, 0.7, 1.9, 0.03, 0x3a4652),
  aptgate: g => g.box(-5.2, 0, 0, 1.3, 5.2, 1.3, 0xd9d4c8).box(5.2, 0, 0, 1.3, 5.2, 1.3, 0xd9d4c8).box(0, 4.3, 0, 11.7, 1.5, 1.0, 0xece8df).box(0, 5.8, 0, 12.2, 0.25, 1.4, 0x4a78b8).box(-5.2, 0, 0, 1.5, 0.5, 1.5, 0x9a968f).box(5.2, 0, 0, 1.5, 0.5, 1.5, 0x9a968f),
};
export const KSLOTS = {
  banner: [{ x: 0, y: 2.375, w: 4.2, h: 0.9, z: 0.03, k: 'banner' }, { x: 0, y: 2.375, w: 4.2, h: 0.9, z: -0.03, nz: -1, k: 'banner' }],
  aptgate: [{ x: 0, y: 5.05, w: 5, h: 1.25, z: 0.52, t: '영끌캐슬' }, { x: 0, y: 5.05, w: 5, h: 1.25, z: -0.52, nz: -1, t: '영끌캐슬' }],
};

// ───────── 탈것 (앞이 -Z) ─────────
const bus = col => g => { g.box(0, 0.45, 0, 2.5, 2.65, 10.4, col).box(0, 3.1, 0.4, 2.1, 0.25, 4.5, WHITE).box(0, 1.25, 0, 2.54, 0.2, 10.44, WHITE).box(0, 1.75, -5.21, 2.2, 1.1, 0.02, SHOP).box(0, 0.6, -5.22, 2.3, 0.35, 0.03, DARK).box(0, 2.9, -5.21, 1.5, 0.3, 0.02, DARK).box(0, 1.9, 5.21, 2.0, 0.8, 0.02, SHOP);
  for (let i = 0; i < 6; i++) g.box(-1.26, 1.75, -4 + i * 1.6, 0.02, 0.9, 1.35, SHOP).box(1.26, 1.75, -4 + i * 1.6, 0.02, 0.9, 1.35, SHOP);
  for (const z of [-3.4, 3.2]) g.wheel(-1.15, 0, z, 0.5, 0.32).wheel(1.15, 0, z, 0.5, 0.32); return g; };
export const KV = {
  kbus: bus(0x2f6fd8), kbusg: bus(0x3aa35a),
  porter: g => g.box(0, 0.42, -1.85, 1.72, 1.5, 1.5, 0x2a5caa).box(0, 1.15, -2.61, 1.5, 0.6, 0.02, SHOP).box(0, 0.5, -2.62, 1.6, 0.3, 0.03, DARK).box(0, 0.75, 0.65, 1.74, 0.12, 3.5, 0x8d9199).box(-0.84, 0.87, 0.65, 0.05, 0.4, 3.5, 0x2a5caa).box(0.84, 0.87, 0.65, 0.05, 0.4, 3.5, 0x2a5caa).box(0, 0.87, 2.38, 1.74, 0.4, 0.05, 0x2a5caa)
    .box(-0.35, 0.87, 0.2, 0.8, 0.6, 1.2, 0xd9b77a).box(0.4, 0.87, 0.9, 0.7, 0.45, 1.0, 0x2f9e55).box(-0.3, 0.87, 1.6, 0.9, 0.5, 0.8, 0xe9a23a).wheel(-0.75, 0, -1.8, 0.33, 0.2).wheel(0.75, 0, -1.8, 0.33, 0.2).wheel(-0.75, 0, 1.6, 0.33, 0.2).wheel(0.75, 0, 1.6, 0.33, 0.2),
};
