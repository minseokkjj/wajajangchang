// 전통 구역에 쓰는 모양들: 전각·탑·성의 층 모듈(HF), 소품(HP), 담장과 큰 덩어리(buildHeritage).
// 건축만 만든다. 불상이나 신상 같은 숭배 대상, 국기는 넣지 않는다.
import { GB } from './geo.js';

const TILE = 0x3f444e, TILE2 = 0x4a505a, KRED = 0x9c3b2e, DAN = 0x2f7f6a, GOLD = 0xe9b320, STONE = 0x9a968c, STONE2 = 0x8a867c, WD = 0x4a3428, WHITE = 0xf2f0ea, DARK = 0x2a2a32;
const CRED = 0xb8281e, CYEL = 0xe0a81e, SAND = 0xd9b97a, SAND2 = 0xe8cc92, CREAM = 0xece2d0, SLATE = 0x4a5a6e, MARBLE = 0xeeece6, GLASS = 0x6f8fa6, VRED = 0xd8352a, BRICK = 0x9a5a3c, GREY = 0x8d9199;
const shade = (hex, k) => { const r = Math.min(255, (hex >> 16) * k), g = Math.min(255, (hex >> 8 & 255) * k), b = Math.min(255, (hex & 255) * k); return (r << 16) | (g << 8) | b | 0; };

// ───────── 층 모듈 (1×1×1. 탑이 층마다 가로·높이·세로로 늘려 쓴다) ─────────
// 동아시아 전각의 몸통: 벽, 앞뒤 기둥, 공포 띠, 가운데 문
function eaBody(g, body, band, col) {
  g.box(0, 0, 0, 0.88, 0.62, 0.88, body).box(0, 0.5, 0, 0.92, 0.12, 0.92, band).box(0, 0, 0, 0.94, 0.05, 0.94, STONE);
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) g.box(-0.4 + k * 0.16, 0.05, s * 0.44, 0.035, 0.45, 0.03, col);
  return g.box(0, 0.05, 0.445, 0.14, 0.36, 0.012, shade(col, 0.6));
}
const upturn = (g, y, r, roof) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * r, y, sz * r, 0.07, 0.11, 0.07, roof); return g; };
// 처마 지붕이 위로 좁아지며 다음 층을 받는다
const eaTier = (body, band, roof, col = shade(body, 0.7)) => g => upturn(eaBody(g, body, band, col).frust(0, 0.62, 0, 1.3, 1.3, 0.08, 1.27, 1.27, shade(roof, 0.75)).frust(0, 0.7, 0, 1.27, 1.27, 0.3, 0.9, 0.9, roof), 0.64, 0.64, roof);
// 맨 위층: 팔작지붕과 용마루, 양 끝 장식
const eaCap = (body, band, roof, ridge, fin, col = shade(body, 0.7)) => g => {
  upturn(eaBody(g, body, band, col).frust(0, 0.62, 0, 1.34, 1.34, 0.08, 1.3, 1.3, shade(roof, 0.75)).frust(0, 0.7, 0, 1.3, 1.3, 0.22, 1.0, 0.92, roof).frust(0, 0.92, 0, 1.0, 0.92, 0.5, 0.6, 0, shade(roof, 1.12)), 0.64, 0.66, roof);
  g.box(0, 1.4, 0, 0.64, 0.06, 0.05, ridge); for (const s of [-1, 1]) g.box(s * 0.32, 1.4, 0, 0.04, 0.15, 0.07, fin);
  return g;
};
const stoneBox = (c, c2) => g => { g.box(0, 0, 0, 1, 1, 1, c).box(0, 0.9, 0, 1.03, 0.1, 1.03, c2); for (const x of [-0.22, 0.22]) g.box(x, 0.3, 0.501, 0.04, 0.38, 0.01, DARK).box(x, 0.3, -0.501, 0.04, 0.38, 0.01, DARK).box(0.501, 0.3, x, 0.01, 0.38, 0.04, DARK).box(-0.501, 0.3, x, 0.01, 0.38, 0.04, DARK); return g; };
const crenel = (c, c2, extra) => g => {
  g.box(0, 0, 0, 1, 0.72, 1, c).box(0, 0.62, 0, 1.05, 0.1, 1.05, c2);
  for (let k = 0; k < 5; k++) { const u = -0.44 + k * 0.22; g.box(u, 0.72, 0.48, 0.12, 0.2, 0.08, c).box(u, 0.72, -0.48, 0.12, 0.2, 0.08, c).box(0.48, 0.72, u, 0.08, 0.2, 0.12, c).box(-0.48, 0.72, u, 0.08, 0.2, 0.12, c); }
  return extra ? extra(g) : g;
};
export const HF = {
  krtier: eaTier(KRED, DAN, TILE), krcap: eaCap(KRED, DAN, TILE, 0xd9d4c8, 0xd9d4c8),
  cntier: eaTier(CRED, 0x2f5fa8, CYEL), cncap: eaCap(CRED, 0x2f5fa8, CYEL, 0xc8901a, GOLD),
  jptier: eaTier(0xf2ede2, 0x3a3a44, TILE2, 0x3a3a44), jpcap: eaCap(0xf2ede2, 0x3a3a44, TILE2, 0x3a3a44, GOLD, 0x3a3a44),
  vntier: eaTier(0x7a2f25, CYEL, 0x8a4a34), vncap: eaCap(0x7a2f25, CYEL, 0x8a4a34, 0xd9d4c8, 0x2f7f6a),
  shrine: eaCap(0x5a3a28, 0xf2ede2, 0x5f8f7a, 0x4f7f6a, GOLD, 0x3a2a20),
  // 둥근 삼층 전각 (파란 유리기와)
  heaven: g => g.cyl(0, 0, 0, 0.4, 0.6, CRED, 12).cyl(0, 0.48, 0, 0.42, 0.12, 0x2f5fa8, 12).cyl(0, 0.6, 0, 0.66, 0.08, 0x23408a, 12, 0.64).cyl(0, 0.68, 0, 0.64, 0.32, 0x2f4fa0, 12, 0.42),
  heavencap: g => g.cyl(0, 0, 0, 0.4, 0.6, CRED, 12).cyl(0, 0.48, 0, 0.42, 0.12, 0x2f5fa8, 12).cyl(0, 0.6, 0, 0.66, 0.08, 0x23408a, 12, 0.64).cyl(0, 0.68, 0, 0.64, 0.7, 0x2f4fa0, 12, 0.06).cyl(0, 1.38, 0, 0.07, 0.2, GOLD, 6).cyl(0, 1.58, 0, 0.1, 0.14, GOLD, 6, 0.02),
  // 옥수수 모양 탑(프랑)
  prang: g => { g.cyl(0, 0, 0, 0.5, 1, 0xf2efe6, 8, 0.47).cyl(0, 0, 0, 0.53, 0.14, 0xd8c8a0, 8).cyl(0, 0.46, 0, 0.5, 0.08, 0x5f9fc4, 8, 0.495); for (let k = 0; k < 4; k++) g.box(Math.cos(k * 1.5708) * 0.46, 0.18, Math.sin(k * 1.5708) * 0.46, 0.16, 0.5, 0.16, 0xc86a40); return g; },
  prangcap: g => g.cyl(0, 0, 0, 0.5, 0.8, 0xf2efe6, 8, 0.3).cyl(0, 0.8, 0, 0.3, 1.0, 0xf2efe6, 8, 0.08).cyl(0, 1.8, 0, 0.04, 0.5, GOLD, 5, 0),
  // 태국 법당: 용마루가 앞뒤로 달리고, 가파른 주황 지붕에 초록 테두리가 세 겹. 박공은 금빛
  thhall: g => {
    const GR = 0x2f7f4a, OR = 0xe07a2e;
    g.box(0, 0, 0, 0.86, 0.5, 0.9, 0xf7f2e6).box(0, 0, 0, 0.92, 0.06, 0.96, 0xd8c8a0).box(0, 0.06, 0.452, 0.16, 0.3, 0.012, 0x9c1f1f).box(0, 0.36, 0.452, 0.22, 0.04, 0.014, GOLD);
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) g.box(s * 0.432, 0.14, -0.36 + k * 0.18, 0.01, 0.24, 0.07, 0x9c1f1f);
    for (const [y, w, d, h, oy, ow, oh] of [[0.5, 1.16, 1.04, 0.62, 0.573, 1.06, 0.567], [0.68, 0.84, 0.8, 0.64, 0.761, 0.76, 0.579], [0.92, 0.54, 0.5, 0.58, 1.015, 0.47, 0.505]]) {
      g.frust(0, y, 0, w, d, h, 0, d, GR).frust(0, oy, 0, ow, d - 0.04, oh, 0, d - 0.04, OR);
      for (const s of [-1, 1]) g.frust(0, y + 0.05, s * (d / 2 + 0.002), w * 0.84, 0.008, h * 0.84, 0, 0.008, GOLD).frust(0, y + 0.08, s * (d / 2 + 0.006), w * 0.5, 0.008, h * 0.5, 0, 0.008, 0x9c1f1f).beam(0, y + h - 0.02, s * d / 2, 0, y + h + 0.13, s * (d / 2 + 0.05), 0.022, GOLD);
    }
    return g;
  },
  uktier: stoneBox(STONE, STONE2),
  ukcap: crenel(STONE, STONE2, g => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.cyl(sx * 0.5, 0.3, sz * 0.5, 0.1, 0.85, STONE, 8).cyl(sx * 0.5, 1.15, sz * 0.5, 0.12, 0.08, STONE2, 8); return g.box(0, 0.72, 0, 0.012, 0.7, 0.012, DARK).box(0.08, 1.28, 0, 0.16, 0.1, 0.006, 0x9c1f2f); }),
  ukround: g => g.cyl(0, 0, 0, 0.5, 1, STONE, 10).cyl(0, 0.9, 0, 0.54, 0.1, STONE2, 10).box(0, 0.3, 0.5, 0.05, 0.38, 0.02, DARK),
  ukroundcap: g => { g.cyl(0, 0, 0, 0.5, 0.7, STONE, 10).cyl(0, 0.66, 0, 0.58, 0.12, STONE2, 10); for (let k = 0; k < 8; k++) g.box(Math.cos(k * 0.7854) * 0.5, 0.78, Math.sin(k * 0.7854) * 0.5, 0.15, 0.18, 0.15, STONE, -k * 0.7854); return g; },
  cnwatch: stoneBox(GREY, 0x7a7e86), cnwatchcap: crenel(GREY, 0x7a7e86),
  vnbrick: stoneBox(BRICK, 0xe0c070), vnbrickcap: crenel(BRICK, 0xe0c070, g => g.box(0, 0.72, 0, 0.02, 1.2, 0.02, WD).cyl(0, 1.7, 0, 0.06, 0.22, VRED, 6).cyl(0, 1.92, 0, 0.07, 0.04, GOLD, 6)),
  // 샤토: 크림색 돌, 긴 창, 슬레이트 망사르드
  chateau: g => { g.box(0, 0, 0, 1, 1, 1, CREAM).box(0, 0.92, 0, 1.02, 0.08, 1.03, 0xd8ccb8); for (let k = 0; k < 7; k++) for (const s of [-1, 1]) g.box(-0.42 + k * 0.14, 0.18, s * 0.501, 0.07, 0.6, 0.01, GLASS); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * 0.48, 0, sz * 0.47, 0.05, 1, 0.07, 0xd8ccb8); return g; },
  chateaucap: g => { g.frust(0, 0, 0, 1.03, 1.06, 0.7, 0.9, 0.66, SLATE).box(0, 0.7, 0, 0.9, 0.04, 0.66, 0x3f4c5e); for (let k = 0; k < 5; k++) g.box(-0.36 + k * 0.18, 0.12, 0.47, 0.06, 0.36, 0.12, CREAM).box(-0.36 + k * 0.18, 0.18, 0.531, 0.04, 0.24, 0.006, GLASS); for (const s of [-1, 1]) g.box(s * 0.38, 0.4, 0, 0.05, 0.75, 0.16, 0xb8866a); return g; },
  turret: g => g.cyl(0, 0, 0, 0.5, 1, CREAM, 10).cyl(0, 0.92, 0, 0.53, 0.08, 0xd8ccb8, 10).box(0, 0.25, 0.495, 0.14, 0.45, 0.02, GLASS),
  turretcap: g => g.cyl(0, 0, 0, 0.58, 0.12, 0xd8ccb8, 10).cyl(0, 0.12, 0, 0.56, 1.7, SLATE, 10, 0.02).cyl(0, 1.82, 0, 0.02, 0.3, GOLD, 4),
  arch: g => { g.box(0, 0, 0, 1, 1, 1, 0xe6dcc6).box(0, 0.86, 0, 1.04, 0.14, 1.06, 0xd8ccb4).box(0, 0, 0, 1.02, 0.08, 1.03, 0xd8ccb4); for (const s of [-1, 1]) for (const x of [-0.3, 0, 0.3]) g.box(x, 0.2, s * 0.501, 0.22, 0.52, 0.01, 0xcfc2a6); return g; },
  // 의사당: 기둥 현관이 달린 본채, 그 위에 기둥 두른 원통과 둥근 지붕
  capblock: g => { g.box(0, 0, 0, 1, 1, 1, MARBLE).box(0, 0.92, 0, 1.03, 0.08, 1.03, 0xe2e0da).box(0, 0, 0.56, 0.78, 0.1, 0.14, 0xdcdad4).box(0, 0.8, 0.53, 0.76, 0.12, 0.1, 0xe2e0da).frust(0, 0.92, 0.53, 0.78, 0.1, 0.2, 0, 0.1, 0xe2e0da);
    for (let k = 0; k < 6; k++) g.cyl(-0.33 + k * 0.132, 0.1, 0.55, 0.024, 0.7, MARBLE, 8);
    for (let k = 0; k < 4; k++) for (const y of [0.2, 0.55]) g.box(0.501, y, -0.36 + k * 0.24, 0.01, 0.22, 0.09, 0x8a9aa8).box(-0.501, y, -0.36 + k * 0.24, 0.01, 0.22, 0.09, 0x8a9aa8);
    return g.box(0, 0.1, 0.502, 0.1, 0.42, 0.01, 0x5a4a3a); },
  capdome: g => { g.cyl(0, 0, 0, 0.38, 0.08, 0xe2e0da, 12).cyl(0, 0.08, 0, 0.29, 0.42, 0x8a9aa8, 12).cyl(0, 0.5, 0, 0.36, 0.07, MARBLE, 12);
    for (let k = 0; k < 12; k++) g.box(Math.cos(k * 0.5236) * 0.325, 0.08, Math.sin(k * 0.5236) * 0.325, 0.032, 0.42, 0.032, MARBLE);
    return g.cyl(0, 0.57, 0, 0.33, 0.24, MARBLE, 12, 0.29).cyl(0, 0.81, 0, 0.29, 0.22, 0xe2e0da, 12, 0.19).cyl(0, 1.03, 0, 0.19, 0.12, MARBLE, 12, 0.07).cyl(0, 1.15, 0, 0.06, 0.2, MARBLE, 8).cyl(0, 1.35, 0, 0.075, 0.04, MARBLE, 8).cyl(0, 1.39, 0, 0.02, 0.2, 0x8a7a4a, 5, 0.004); },
  obel: g => g.box(0, 0, 0, 1, 1, 1, MARBLE), obelcap: g => g.cyl(0, 0, 0, 0.7071, 1.2, MARBLE, 4, 0, 0.7854),
  // 이집트 탑문: 채색 부조, 깃대 홈
  pylon: g => { g.box(0, 0, 0, 1, 1, 1, SAND).box(0, 0.86, 0, 1.03, 0.14, 1.05, SAND2); for (let k = 0; k < 6; k++) g.box(-0.35 + k * 0.14, 0.3, 0.501, 0.06, 0.35, 0.01, [0x2f7fb8, 0xc8281e, GOLD][k % 3]); for (const s of [-1, 1]) g.box(s * 0.45, 0, 0.5, 0.03, 1, 0.02, 0x8a6a48); return g; },
};

// ───────── 소품 (원점은 바닥 한가운데, 앞이 +Z) ─────────
const pier = (w, h, c, c2) => g => g.box(0, 0, 0, w + 0.3, 0.4, w + 0.3, c2).box(0, 0.4, 0, w, h - 0.7, w, c).box(0, h - 0.3, 0, w + 0.2, 0.3, w + 0.2, c2);
const hip = (g, y, w, d, roof, ridge) => g.frust(0, y, 0, w + 1.2, d + 1.2, 0.3, w + 0.8, d + 0.6, shade(roof, 0.8)).frust(0, y + 0.3, 0, w + 0.8, d + 0.6, 1.2, w * 0.5, 0, roof).box(0, y + 1.5, 0, w * 0.5 + 0.2, 0.14, 0.25, ridge);
export const HP = {
  pier_stone: pier(2.0, 4.6, 0xa8a49a, STONE2), pier_red: pier(2.6, 4.6, 0xa8281e, MARBLE), pier_brick: pier(2.8, 4.6, BRICK, 0xe0c070), pier_arch: pier(3.6, 5.4, 0xe6dcc6, 0xd8ccb4), pier_keep: pier(2.2, 4.6, STONE, STONE2),
  // 한국
  pavilion: g => { g.box(0, 0, 0, 6.6, 0.5, 5.2, STONE).box(0, 2.0, 0, 6.2, 0.16, 4.8, 0x8a5a3c); for (const x of [-2.9, -1, 1, 2.9]) for (const z of [-2.2, 2.2]) g.cyl(x, 0.5, z, 0.18, 3.2, KRED, 6); g.box(0, 3.5, 0, 6.3, 0.25, 4.9, DAN); return hip(g, 3.75, 6.4, 5, TILE, 0xd9d4c8); },
  stupa3: g => { g.box(0, 0, 0, 2.2, 0.5, 2.2, STONE2).box(0, 0.5, 0, 1.7, 0.4, 1.7, STONE); for (let k = 0; k < 3; k++) { const s = 1.2 - k * 0.25, y = 0.9 + k * 1.25; g.box(0, y, 0, s, 0.8, s, 0xa8a49a).frust(0, y + 0.8, 0, s + 0.9, s + 0.9, 0.45, s * 0.7, s * 0.7, STONE); } return g.cyl(0, 4.65, 0, 0.16, 0.9, STONE2, 6, 0.03); },
  bellhouse: g => { g.box(0, 0, 0, 3.6, 0.4, 3.6, STONE); for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) g.cyl(x, 0.4, z, 0.16, 2.9, KRED, 6); g.box(0, 3.1, 0, 3.5, 0.22, 3.5, DAN).cyl(0, 1.3, 0, 0.75, 1.4, 0x5f6f58, 10, 0.6).cyl(0, 2.7, 0, 0.12, 0.4, DARK, 5); return hip(g, 3.3, 3.4, 3.4, TILE, 0xd9d4c8); },
  chorong: g => g.cyl(0, 0, 0, 0.07, 2.7, WD, 5).box(0.3, 2.6, 0, 0.7, 0.07, 0.07, WD).box(0.6, 1.85, 0, 0.36, 0.34, 0.36, 0x2f5fa8).box(0.6, 2.19, 0, 0.36, 0.34, 0.36, VRED).box(0.6, 1.78, 0, 0.3, 0.07, 0.3, GOLD),
  jangdok: g => { g.box(0, 0, 0, 2.4, 0.25, 1.8, STONE); for (const [x, z, r, h] of [[-0.7, -0.3, 0.42, 0.9], [0.1, -0.4, 0.34, 0.7], [0.8, -0.2, 0.4, 0.85], [-0.3, 0.45, 0.28, 0.5], [0.5, 0.45, 0.3, 0.55]]) g.cyl(x, 0.25, z, r * 0.7, h * 0.5, 0x6b3a2a, 8, r).cyl(x, 0.25 + h * 0.5, z, r, h * 0.5, 0x5a3024, 8, r * 0.6).cyl(x, 0.25 + h, z, r * 0.7, 0.08, 0x4a2a20, 8); return g; },
  iljumun: g => { for (const s of [-1, 1]) g.cyl(s * 2.6, 0, 0, 0.32, 4.2, KRED, 8).box(s * 2.6, 0, 0, 0.9, 0.3, 0.9, STONE); g.box(0, 3.6, 0, 6.4, 0.6, 0.7, DAN); return hip(g, 4.2, 6.2, 1.6, TILE, 0xd9d4c8); },
  yeondeung: g => { g.cyl(-2.4, 0, 0, 0.05, 2.9, WD, 5).cyl(2.4, 0, 0, 0.05, 2.9, WD, 5).box(0, 2.8, 0, 4.8, 0.03, 0.03, DARK); for (let k = 0; k < 7; k++) g.cyl(-2.1 + k * 0.7, 2.3, 0, 0.2, 0.42, [0xe86aa0, 0xf2c230, 0x4fb07a, 0xe0322b, 0x5f9fe0][k % 5], 6); return g; },
  // 일본
  otorii: g => { for (const s of [-1, 1]) g.cyl(s * 4, 0, 0, 0.45, 8, VRED, 8, 0.38).box(s * 4, 0, 0, 1.2, 0.5, 1.2, DARK); return g.box(0, 6.2, 0, 9.4, 0.5, 0.5, VRED).box(0, 7.6, 0, 11, 0.5, 0.7, VRED).box(0, 8.1, 0, 11.6, 0.3, 0.9, DARK).box(0, 6.7, 0, 0.7, 0.9, 0.3, VRED); },
  hokora: g => g.box(0, 0, 0, 1.6, 0.6, 1.6, STONE).box(0, 0.6, 0, 1.1, 1.0, 1.0, 0x5a3a28).box(0, 0.7, 0.51, 0.6, 0.7, 0.02, 0xf2ede2).frust(0, 1.6, 0, 1.8, 1.7, 0.7, 1.8, 0, 0x5f8f7a).box(0, 2.3, 0, 1.9, 0.08, 0.14, GOLD),
  emarack: g => { g.cyl(-1.4, 0, 0, 0.07, 2.1, WD, 5).cyl(1.4, 0, 0, 0.07, 2.1, WD, 5).frust(0, 2.1, 0, 3.3, 0.8, 0.3, 3.3, 0, 0x5a3a28); for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) g.box(-1.1 + k * 0.44, 0.7 + r * 0.42, 0, 0.3, 0.26, 0.04, (k + r) % 3 ? 0xd9b77a : 0xe8cc92); return g; },
  chozuya: g => { for (const x of [-1.3, 1.3]) for (const z of [-0.9, 0.9]) g.cyl(x, 0, z, 0.1, 2.4, WD, 5); return g.box(0, 0, 0, 1.8, 0.7, 1.0, STONE).box(0, 0.7, 0, 1.5, 0.06, 0.7, 0x6fb8d8).frust(0, 2.4, 0, 3.4, 2.6, 0.9, 3.4, 0, 0x5f8f7a); },
  komodaru: g => { for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) g.cyl(-0.95 + k * 0.95, r * 0.8, 0, 0.45, 0.78, 0xf2ede2, 8).cyl(-0.95 + k * 0.95, r * 0.8 + 0.25, 0, 0.46, 0.25, [VRED, 0x1d3f8f, 0x2f7f4a][(k + r) % 3], 8); return g; },
  rocks: g => g.box(0, 0, 0, 1.1, 0.9, 0.9, 0x7d7d86, 0.4).box(0.8, 0, 0.3, 0.7, 0.5, 0.6, 0x8a8a92, -0.3).box(-0.6, 0, 0.5, 0.5, 0.35, 0.5, 0x6e6e78, 0.9),
  // 중국
  ding: g => { for (let k = 0; k < 3; k++) g.cyl(Math.cos(k * 2.094) * 0.55, 0, Math.sin(k * 2.094) * 0.55, 0.12, 0.7, 0x5f6f58, 5); return g.cyl(0, 0.6, 0, 0.6, 0.9, 0x6a7a5a, 10, 0.85).cyl(0, 1.5, 0, 0.9, 0.12, 0x5f6f58, 10).cyl(0, 1.62, 0, 0.7, 0.5, 0x6a7a5a, 10, 0.2).box(-0.95, 1.4, 0, 0.12, 0.6, 0.3, 0x5f6f58).box(0.95, 1.4, 0, 0.12, 0.6, 0.3, 0x5f6f58); },
  // 미국
  torchlady: g => { g.box(0, 0, 0, 5, 0.8, 5, STONE).box(0, 0, 0, 5, 0.8, 5, STONE2, 0.7854).box(0, 0.8, 0, 2.8, 3.6, 2.8, 0xb8b0a0).box(0, 4.4, 0, 3.2, 0.3, 3.2, STONE);
    const T = 0x5fae9a, T2 = 0x4f9e8a; g.cyl(0, 4.7, 0, 1.0, 4.2, T, 8, 0.62).box(0, 8.9, 0, 0.85, 0.9, 0.8, T2).box(-0.75, 6.6, 0.45, 0.5, 1.1, 0.2, T2);
    for (let k = 0; k < 5; k++) g.beam(0, 9.75, 0, Math.sin((k - 2) * 0.5) * 0.8, 10.45, 0.1, 0.1, T2);
    return g.beam(0.6, 8.3, 0, 1.25, 10.9, 0, 0.36, T).cyl(1.3, 10.9, 0, 0.22, 0.4, T2, 6).cyl(1.3, 11.3, 0, 0.2, 0.55, GOLD, 6, 0.02); },
  cactus: g => g.cyl(0, 0, 0, 0.3, 3.2, 0x4f8f4a, 7, 0.26).box(-0.55, 1.4, 0, 0.6, 0.3, 0.3, 0x4f8f4a).cyl(-0.8, 1.4, 0, 0.17, 1.2, 0x5a9a54, 6).box(0.5, 1.9, 0, 0.5, 0.28, 0.28, 0x4f8f4a).cyl(0.72, 1.9, 0, 0.16, 0.9, 0x5a9a54, 6),
  wagon: g => { g.box(0, 0.75, 0, 1.6, 0.6, 3.4, 0x8a5a3c).frust(0, 1.35, 0, 1.7, 3.3, 1.3, 1.0, 3.3, 0xf2ede2).box(0, 0.9, 2.2, 0.1, 0.1, 1.2, WD); for (const z of [-1.1, 1.1]) for (const s of [-1, 1]) g.wheel(s * 0.9, 0, z, 0.6, 0.12, WD); return g; },
  windpump: g => { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.beam(a * 1.1, 0, b * 1.1, a * 0.2, 7, b * 0.2, 0.14, 0x8a6a48); g.box(0, 3.4, 0, 1.5, 0.1, 1.5, 0x8a6a48).box(0, 7, 0, 0.5, 0.3, 0.5, DARK); return g.wheel(0, 5.5, 0.5, 1.5, 0.08, 0xb8bcc6, Math.PI / 2).box(0, 7.3, -1.2, 0.06, 0.8, 1.6, 0xc8302c); },
  // 베트남
  onepillar: g => { g.cyl(0, 0, 0, 0.55, 3.0, STONE, 8); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.beam(0, 1.6, 0, a * 1.4, 3.0, b * 1.4, 0.2, WD); g.box(0, 3.0, 0, 3.4, 0.25, 3.4, WD).box(0, 3.25, 0, 2.6, 1.7, 2.6, 0x7a2f25).box(0, 3.4, 1.31, 1.0, 1.3, 0.02, CYEL); return hip(g, 4.95, 3.0, 3.0, 0x8a4a34, 0x5a3a2c); },
  stele: g => g.box(0, 0, 0.1, 1.2, 0.45, 1.9, STONE2).box(0, 0.2, 1.15, 0.5, 0.4, 0.5, STONE).box(0, 0.45, 0, 0.9, 1.9, 0.3, 0xa8a49a).frust(0, 2.35, 0, 0.9, 0.3, 0.35, 0.5, 0.3, 0xa8a49a),
  haystack: g => g.cyl(0, 0, 0, 1.1, 1.3, 0xd9b85a, 8, 1.2).cyl(0, 1.3, 0, 1.2, 1.3, 0xcfa848, 8, 0.15).cyl(0, 2.4, 0, 0.05, 0.9, WD, 4),
  lanterns: g => { g.cyl(-1.3, 0, 0, 0.06, 2.6, WD, 5).cyl(1.3, 0, 0, 0.06, 2.6, WD, 5).box(0, 2.5, 0, 2.8, 0.06, 0.06, WD); for (let k = 0; k < 5; k++) g.cyl(-1.0 + k * 0.5, 1.75 - (k % 2) * 0.3, 0, 0.14, 0.2, DARK, 6, 0.24).cyl(-1.0 + k * 0.5, 1.95 - (k % 2) * 0.3, 0, 0.24, 0.3, [0xe0322b, 0xf2c230, 0x4fb07a, 0xe86aa0, 0x5f9fe0][k], 6, 0.14); return g; },
  sampan: g => g.frust(0, 0, 0, 0.7, 5.2, 0.5, 1.4, 6.2, 0x7a4a30).box(0, 0.45, 0, 1.2, 0.08, 4.6, 0x9a6a44).box(0, 0.5, 1.0, 0.9, 0.35, 0.9, 0xf2a22b).box(0, 0.5, -0.2, 0.9, 0.3, 0.8, 0x4fb07a).box(0, 0.5, -1.3, 0.8, 0.3, 0.8, 0xd8352a).cyl(0, 0.5, 2.2, 0.03, 1.5, WD, 4).cyl(0, 1.9, 2.2, 0.9, 0.35, 0xe8cc92, 8, 0.05),
  // 태국
  minichedi: g => g.box(0, 0, 0, 1.8, 0.3, 1.8, WHITE).cyl(0, 0.3, 0, 0.8, 0.5, GOLD, 8, 0.7).cyl(0, 0.8, 0, 0.7, 0.9, 0xf2c94a, 10, 0.35).cyl(0, 1.7, 0, 0.3, 0.25, GOLD, 8).cyl(0, 1.95, 0, 0.22, 1.3, 0xf2c94a, 8, 0.02),
  sala: g => { g.box(0, 0, 0, 4.4, 0.6, 3.6, WHITE); for (const x of [-1.9, 1.9]) for (const z of [-1.5, 1.5]) g.box(x, 0.6, z, 0.26, 2.6, 0.26, WHITE).box(x, 3.0, z, 0.36, 0.2, 0.36, GOLD); g.frust(0, 3.2, 0, 5.4, 4.6, 1.4, 5.4, 0, 0x2f7f4a).frust(0, 3.3, 0, 4.8, 4.2, 1.5, 4.8, 0, 0xe07a2e).frust(0, 3.9, 0, 3.4, 2.6, 1.5, 3.4, 0, 0xe8842e); for (const s of [-1, 1]) g.beam(s * 1.7, 5.35, 0, s * 2.1, 6.2, 0, 0.1, GOLD); return g; },
  thgate: g => { for (const s of [-1, 1]) g.box(s * 2.4, 0, 0, 1.0, 4.0, 1.0, WHITE).box(s * 2.4, 4.0, 0, 1.2, 0.25, 1.2, GOLD).cyl(s * 2.4, 4.25, 0, 0.5, 1.3, GOLD, 6, 0.03); return g.box(0, 3.3, 0, 4.0, 0.6, 0.7, WHITE).frust(0, 3.9, 0, 4.4, 1.2, 1.1, 0, 1.2, 0xe07a2e).cyl(0, 5.0, 0, 0.3, 1.4, GOLD, 6, 0.02); },
  // 영국
  trilithon: g => g.box(-1.3, 0, 0, 1.0, 4.0, 0.8, 0x8a8a86, 0.08).box(1.3, 0, 0, 1.0, 4.0, 0.85, 0x7d7d7a, -0.06).box(0, 4.0, 0, 3.8, 0.85, 0.95, 0x92928e),
  menhir: g => g.box(0, 0, 0, 1.2, 2.6, 0.8, 0x8a8a86, 0.2).frust(0, 2.6, 0, 1.2, 0.8, 0.8, 0.6, 0.5, 0x92928e, 0.2),
  sentrybox: g => g.box(0, 0, 0, 1.2, 2.3, 1.2, 0x1b1b22).box(0, 0.1, 0.56, 0.8, 1.9, 0.1, 0x33333a).frust(0, 2.3, 0, 1.4, 1.4, 0.7, 0, 0, 0x1b1b22).box(0, 1.6, 0.62, 0.3, 0.3, 0.02, 0xc8201c),
  cannon: g => g.wheel(-0.6, 0, 0, 0.5, 0.12, WD).wheel(0.6, 0, 0, 0.5, 0.12, WD).box(0, 0.4, 0.5, 0.7, 0.25, 1.9, 0x6b4a34).wheel(0, 0.55, -0.4, 0.22, 2.4, 0x26262e, Math.PI / 2).wheel(0, 0.52, -1.6, 0.26, 0.2, 0x1b1b22, Math.PI / 2),
  // 프랑스
  moulin: g => { g.box(0, 0, 0, 6.5, 3.4, 5, 0xc8302c).box(0, 3.4, 0, 6.9, 0.3, 5.4, 0x9c1f2f).box(0, 0.1, 2.51, 1.4, 2.4, 0.04, DARK).cyl(0, 3.7, -0.4, 1.9, 4.2, 0xd8352a, 8, 1.4).cyl(0, 7.9, -0.4, 1.6, 1.3, 0x9c1f2f, 8, 0.2).box(0, 7.4, 1.2, 0.3, 0.3, 0.8, DARK);
    for (let k = 0; k < 4; k++) { const a = k * 1.5708 + 0.5, c = Math.cos(a), s = Math.sin(a); g.beam(0, 7.55, 1.7, c * 4.4, 7.55 + s * 4.4, 1.7, 0.14, WD).beam(c * 1.2 - s * 0.45, 7.55 + s * 1.2 + c * 0.45, 1.72, c * 4.2 - s * 0.45, 7.55 + s * 4.2 + c * 0.45, 1.72, 0.7, 0xf2ede2); } return g; },
  glasspyr: g => { g.cyl(0, 0, 0, 4.2, 4.2, 0xa8dcee, 4, 0, 0.7854); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.beam(a * 2.97, 0, b * 2.97, 0, 4.22, 0, 0.12, 0x8a9aa8); return g.box(0, 0, 0, 6.2, 0.1, 6.2, 0x8a9aa8); },
  topiary: g => g.cyl(0, 0, 0, 0.4, 0.5, 0xb86a50, 8, 0.48).cyl(0, 0.5, 0, 0.75, 1.0, 0x4f8f4a, 8, 0.55).cyl(0, 1.5, 0, 0.55, 1.3, 0x5a9a54, 8, 0.03),
  urn: g => g.box(0, 0, 0, 0.9, 1.0, 0.9, 0xd8ccb4).cyl(0, 1.0, 0, 0.2, 0.25, STONE, 8, 0.3).cyl(0, 1.25, 0, 0.3, 0.5, 0xb8b0a0, 8, 0.45).cyl(0, 1.75, 0, 0.5, 0.1, STONE, 8).cyl(0, 1.85, 0, 0.35, 0.5, 0x5a9a54, 6, 0.1),
  vine: g => g.cyl(-1.1, 0, 0, 0.06, 1.6, WD, 4).cyl(1.1, 0, 0, 0.06, 1.6, WD, 4).box(0, 0.7, 0, 2.4, 0.9, 0.5, 0x4f8f4a).box(-0.5, 0.75, 0.26, 0.3, 0.35, 0.1, 0x6a3a7a).box(0.4, 0.9, 0.26, 0.3, 0.35, 0.1, 0x6a3a7a).box(0.1, 0.8, -0.26, 0.3, 0.35, 0.1, 0x6a3a7a),
  // 이집트
  lotuscol: g => g.cyl(0, 0, 0, 1.15, 0.5, SAND2, 10).cyl(0, 0.5, 0, 0.9, 5.6, SAND, 10, 0.8).cyl(0, 1.6, 0, 0.91, 0.3, 0x2f7fb8, 10, 0.9).cyl(0, 4.6, 0, 0.84, 0.3, 0xc8281e, 10, 0.83).cyl(0, 6.1, 0, 0.8, 1.1, SAND2, 10, 1.3).box(0, 7.2, 0, 2.0, 0.4, 2.0, SAND),
  colossus: g => g.box(0, 0, -0.3, 3.2, 0.6, 4.0, SAND2).box(0, 0.6, -0.9, 2.6, 3.0, 2.2, SAND).box(0, 0.6, 0.6, 2.2, 2.0, 1.6, SAND).box(0, 2.6, 0.2, 2.2, 0.5, 1.8, SAND2).box(0, 3.6, -0.7, 2.3, 2.6, 1.3, SAND).box(0, 6.2, -0.6, 1.25, 1.3, 1.2, SAND2).box(0, 6.0, -0.75, 1.9, 1.6, 1.0, SAND).box(0, 7.5, -0.6, 1.0, 0.9, 1.0, SAND2).box(0, 5.9, 0.0, 0.3, 0.7, 0.25, SAND2),
  tent: g => { g.frust(0, 0, 0, 4.2, 3.6, 2.4, 4.2, 0, 0xf2ede2); for (let k = 0; k < 4; k++) g.frust(-1.6 + k * 1.07, 0.01, 0, 0.5, 3.64, 2.42, 0.5, 0, 0xc8302c); return g.box(0, 0, 1.81, 1.2, 1.6, 0.02, 0x4a3428); },
  felucca: g => g.frust(0, 0, 0, 0.8, 6.0, 0.6, 1.7, 7.2, 0x8a5a3c).box(0, 0.55, 0, 1.5, 0.08, 6.0, 0xb08a5a).cyl(0, 0.6, 0.6, 0.07, 6.2, WD, 5).frust(0.04, 1.2, -0.9, 0.05, 4.4, 5.4, 0.05, 0, 0xf2ede2).box(0, 0.6, -2.2, 0.9, 0.5, 0.9, 0xd9b77a),
};
// [이름, 반지름, 체력, 값(만 원), 옵션]
export const HREG = [
  ['pier_stone', 1.1, 150, 3000, { heavy: 1, pillar: 1 }], ['pier_red', 1.4, 170, 3000, { heavy: 1, pillar: 1 }], ['pier_brick', 1.5, 170, 3000, { heavy: 1, pillar: 1 }], ['pier_arch', 1.9, 220, 6000, { heavy: 1, pillar: 1 }], ['pier_keep', 1.2, 170, 3000, { heavy: 1, pillar: 1 }],
  ['pavilion', 3.0, 200, 12000, { heavy: 1, flam: 1 }], ['stupa3', 1.1, 110, 6000, { heavy: 1 }], ['bellhouse', 1.9, 130, 5000, { heavy: 1, flam: 1 }], ['chorong', 0.25, 10, 60, { flam: 1 }], ['jangdok', 1.1, 20, 200], ['iljumun', 3.2, 160, 5000, { ghost: 1, flam: 1 }], ['yeondeung', 0, 5, 80, { thin: 1, flam: 1, tr: 1.3 }],
  ['otorii', 4.6, 260, 9000, { ghost: 1, flam: 1 }], ['hokora', 0.9, 60, 1500, { heavy: 1, flam: 1 }], ['emarack', 1.2, 20, 300, { flam: 1 }], ['chozuya', 1.6, 90, 1800, { heavy: 1, water: 1 }], ['komodaru', 1.4, 24, 600, { flam: 1 }], ['rocks', 0.8, 60, 200, { heavy: 1 }],
  ['ding', 1.0, 140, 8000, { heavy: 1 }],
  ['torchlady', 2.2, 420, 40000, { heavy: 1 }], ['cactus', 0.4, 16, 40, { flam: 1 }], ['wagon', 1.4, 40, 700, { flam: 1, heavy: 1 }], ['windpump', 1.0, 90, 1500, { heavy: 1 }],
  ['onepillar', 1.7, 180, 15000, { heavy: 1, flam: 1 }], ['stele', 0.7, 70, 1200, { heavy: 1 }], ['haystack', 1.1, 10, 30, { flam: 1 }], ['lanterns', 0.5, 10, 150, { flam: 1 }], ['sampan', 1.2, 30, 500, { flam: 1 }],
  ['minichedi', 0.9, 80, 2500, { heavy: 1 }], ['sala', 2.3, 150, 6000, { heavy: 1, flam: 1 }], ['thgate', 2.9, 180, 6000, { ghost: 1 }],
  ['trilithon', 1.7, 200, 9000, { heavy: 1 }], ['menhir', 0.7, 90, 2000, { heavy: 1 }], ['sentrybox', 0.7, 40, 400, { heavy: 1 }], ['cannon', 1.0, 80, 2500, { heavy: 1 }],
  ['moulin', 3.0, 300, 25000, { heavy: 1, flam: 1, slots: [{ x: 0, y: 2.95, w: 4.6, h: 1.0, z: 2.56, t: 'MOULIN ROSE' }] }], ['glasspyr', 3.0, 60, 20000, { glass: 1, heavy: 1 }], ['topiary', 0.5, 12, 80, { flam: 1 }], ['urn', 0.5, 30, 500, { heavy: 1 }], ['vine', 0.6, 8, 60, { flam: 1 }],
  ['lotuscol', 1.1, 180, 6000, { heavy: 1 }], ['colossus', 1.9, 400, 30000, { heavy: 1 }], ['tent', 1.8, 20, 300, { flam: 1 }], ['felucca', 1.3, 40, 900, { flam: 1 }],
];

// ───────── 담장과 큰 덩어리 (건물처럼 네모난 충돌 상자를 쓴다) ─────────
const WL = 8;
function wall(h, t, body, o = {}) {
  const g = new GB(); g.box(0, 0, 0, WL, h, t, body);
  if (o.base) g.box(0, 0, 0, WL, 0.6, t + 0.2, o.base);
  if (o.band) g.box(0, h * 0.55, 0, WL, 0.3, t + 0.06, o.band);
  if (o.cren) { g.box(0, h, 0, WL, 0.2, t + 0.3, shade(body, 0.9)); for (let k = 0; k < 5; k++) for (const s of [-1, 1]) g.box(-3.2 + k * 1.6, h + 0.2, s * (t / 2 + 0.02), 0.9, 0.8, 0.25, body); }
  else if (o.point) for (let k = 0; k < 8; k++) g.frust(-3.5 + k, h, 0, 0.7, t, 0.6, 0, t, o.point);
  else if (o.cap) g.frust(0, h, 0, WL, t + 0.8, 0.5, WL, 0.12, o.cap);
  return { geo: g.build(), w: WL, d: t, h: h + (o.cren ? 1.0 : 0.5), slots: [] };
}
export function buildHeritage() {
  const out = {
    'h/kr-wall': wall(2.6, 0.9, 0xb8b0a0, { base: STONE2, cap: TILE }), 'h/jp-wall': wall(2.2, 0.6, 0xf2ede2, { base: WD, cap: TILE2 }), 'h/cn-wall': wall(3.2, 0.9, 0xa8281e, { base: 0x8a867c, cap: CYEL }),
    'h/gw': wall(4.2, 2.6, GREY, { cren: 1 }), 'h/vn-wall': wall(2.8, 0.9, BRICK, { band: 0xe0c070, cap: 0x8a4a34 }), 'h/th-wall': wall(2.2, 0.7, WHITE, { base: 0xd8c8a0, point: GOLD }),
    'h/uk-wall': wall(5.5, 1.6, STONE, { cren: 1 }), 'h/fr-hedge': wall(1.6, 1.2, 0x4f8f4a, { band: 0x5a9a54 }), 'h/eg-wall': wall(3.4, 1.2, SAND, { band: SAND2, cap: SAND2 }),
  };
  { // 가림벽: 유리기와 무늬판
    const g = new GB(); g.box(0, 0, 0, 7.4, 0.6, 1.2, MARBLE).box(0, 0.6, 0, 7, 3.0, 0.8, 0xa8281e).frust(0, 3.6, 0, 7.6, 1.6, 0.6, 7.6, 0.1, CYEL);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 5; k++) for (const s of [-1, 1]) g.box(-2.4 + k * 1.2, 1.1 + r * 1.1, s * 0.41, 0.95, 0.85, 0.02, [0x2f5fa8, CYEL, 0x2f7f6a][(k + r) % 3]);
    out['h/cn-screen'] = { geo: g.build(), w: 7.4, d: 1.2, h: 4.2, slots: [] };
  }
  { // 의사당 날개: 기둥 줄, 박공, 계단
    const g = new GB(), w = 16, d = 12, Z = d / 2; g.box(0, 0, 0, w, 7.4, d, MARBLE).box(0, 0, Z + 1.0, w - 2, 0.5, 2.2, 0xdcdad4).box(0, 0.5, Z + 0.6, w - 3, 0.5, 1.2, 0xdcdad4).box(0, 7.4, 0, w + 0.4, 0.5, d + 0.4, 0xe2e0da);
    for (let k = 0; k < 6; k++) g.cyl(-w / 2 + 1.6 + k * (w - 3.2) / 5, 1.0, Z + 0.7, 0.4, 6.4, MARBLE, 8);
    for (let k = 0; k < 5; k++) for (const y of [1.6, 4.4]) g.box(-w / 2 + 2.9 + k * (w - 3.2) / 5, y, Z + 0.01, 1.2, 1.9, 0.04, 0x8a9aa8);
    g.frust(0, 7.9, Z - 0.4, w, 2.4, 2.2, 0, 2.4, 0xe2e0da);
    out['h/us-wing'] = { geo: g.build(), w, d, h: 10, slots: [] };
  }
  { // 언덕 글자판
    const g = new GB(); for (const x of [-6, -2, 2, 6]) g.box(x, 0, -0.3, 0.3, 5.4, 0.3, 0x8a8f99).beam(x, 0, -2, x, 4, -0.3, 0.2, 0x8a8f99); g.box(0, 2.6, 0, 14.4, 3.7, 0.2, WHITE);
    out['h/us-sign'] = { geo: g.build(), w: 14.4, d: 1.0, h: 6.3, slots: [{ x: 0, y: 4.45, w: 14, h: 3.5, z: 0.11, t: 'WAJANGWOOD' }] };
  }
  { // 암벽 신전: 사암 절벽에 판 정면
    const g = new GB(), w = 44, d = 9, h = 11; g.box(0, 0, 0, w, h, d, SAND).box(0, 0, 0.3, w - 4, h - 1.5, d, SAND2).box(0, h - 1.6, 0.5, w - 4, 0.7, d, 0xc4a260).box(0, 0, d / 2 + 0.31, 3.2, 5.2, 0.04, 0x33271e).box(0, 5.2, d / 2 + 0.32, 4.2, 0.6, 0.06, 0xc4a260);
    for (let k = 0; k < 9; k++) g.box(-16 + k * 4, h - 0.9, d / 2 + 0.52, 1.2, 0.55, 0.04, [0x2f7fb8, 0xc8281e, GOLD][k % 3]);
    out['h/eg-cliff'] = { geo: g.build(), w, d, h, slots: [] };
  }
  return out;
}
