import { THREE } from './core.js';
import { GB } from './geo.js';
import { MODELS, palette } from './assets.js';
import { KP, KV, KSLOTS, buildKoreaBuildings } from './korea.js';
import { buildTown } from './town.js';
import { HP, HF, HREG, buildHeritage } from './heritage.js';
import { XP, XREG, XV } from './extra.js';

// ───────── 직접 만든 소품: 상자와 원기둥만으로 조립한다 ─────────
const RED = 0xd8352a, GOLD = 0xe9b320, WOOD = 0x8a5a3c, STONE = 0x9a9aa2, WHITE = 0xf2f0ea, DARK = 0x2a2a32, STEEL = 0xb8bcc6, GLASS = 0x8fd0e8;

const P = {
  // ── 한국
  pojangmacha: g => g.box(0, 0.35, 0, 2.8, 0.6, 1.5, 0x6b4a34).box(0, 0.95, 0, 3.2, 1.5, 1.9, 0xf2742b).box(0, 2.45, 0, 3.3, 0.12, 2.0, 0xd95a18)
    .box(0, 0.95, 0.96, 2.6, 1.1, 0.04, 0xffe3b0).wheel(-1.1, 0, 0.6, 0.35, 0.15).wheel(1.1, 0, 0.6, 0.35, 0.15).wheel(-1.1, 0, -0.6, 0.35, 0.15).wheel(1.1, 0, -0.6, 0.35, 0.15),
  plastictable: g => g.cyl(0, 0, 0, 0.08, 0.7, WHITE).cyl(0, 0.7, 0, 0.55, 0.06, 0x2f6fd8, 10).cyl(-0.8, 0, 0.2, 0.2, 0.42, 0x2f6fd8, 6, 0.16).cyl(0.75, 0, -0.3, 0.2, 0.42, RED, 6, 0.16).cyl(0.1, 0, 0.85, 0.2, 0.42, 0x2f6fd8, 6, 0.16)
    .cyl(0.15, 0.76, 0.1, 0.05, 0.26, 0x3fae6a, 6).cyl(-0.12, 0.76, -0.1, 0.05, 0.26, 0x3fae6a, 6),
  sojucrates: g => g.box(0, 0, 0, 0.6, 0.32, 0.45, 0x2f9e55).box(0.03, 0.32, 0, 0.6, 0.32, 0.45, 0x35b060).box(-0.02, 0.64, 0.02, 0.6, 0.32, 0.45, 0x2f9e55).box(0.7, 0, 0.05, 0.6, 0.32, 0.45, 0xe9b320).box(0.7, 0.32, 0, 0.6, 0.32, 0.45, 0x2f9e55),
  phonebooth: g => g.box(0, 0, 0, 0.95, 0.1, 0.95, DARK).box(0, 0.1, 0, 0.9, 2.1, 0.9, GLASS).box(0, 2.2, 0, 1.0, 0.25, 1.0, 0x2f6fd8).box(0, 1.0, -0.2, 0.3, 0.5, 0.2, DARK),
  // ── 일본
  torii: g => g.cyl(-1.5, 0, 0, 0.18, 3.6, RED).cyl(1.5, 0, 0, 0.18, 3.6, RED).box(0, 2.75, 0, 3.6, 0.22, 0.24, RED).box(0, 3.5, 0, 4.4, 0.28, 0.34, RED).box(0, 3.78, 0, 4.8, 0.14, 0.42, DARK)
    .box(-1.5, 0, 0, 0.5, 0.3, 0.5, DARK).box(1.5, 0, 0, 0.5, 0.3, 0.5, DARK).box(0, 3.0, 0, 0.3, 0.5, 0.1, GOLD),
  stonelantern: g => g.box(0, 0, 0, 0.7, 0.2, 0.7, STONE).cyl(0, 0.2, 0, 0.16, 0.9, STONE, 6).box(0, 1.1, 0, 0.6, 0.12, 0.6, STONE).box(0, 1.22, 0, 0.42, 0.4, 0.42, 0xffe9a8).cyl(0, 1.62, 0, 0.55, 0.3, 0x6e6e78, 4, 0.08, 0.785),
  sakura: g => g.cyl(0, 0, 0, 0.22, 2.2, 0x5a4034, 6, 0.14).box(0, 2.0, 0, 2.6, 1.3, 2.4, 0xf7b6cf).box(0.5, 3.0, 0.2, 1.8, 1.0, 1.7, 0xfbcadb).box(-0.7, 2.7, -0.4, 1.5, 0.9, 1.4, 0xf29dbd),
  // ── 중국
  lanternpole: g => g.cyl(0, 0, 0, 0.1, 4.2, DARK, 6).box(0, 4.0, 0, 2.2, 0.1, 0.1, DARK).cyl(-0.9, 3.2, 0, 0.3, 0.6, RED, 8).cyl(0.9, 3.2, 0, 0.3, 0.6, RED, 8).cyl(-0.9, 3.1, 0, 0.12, 0.1, GOLD, 6).cyl(0.9, 3.1, 0, 0.12, 0.1, GOLD, 6)
    .cyl(-0.9, 3.8, 0, 0.12, 0.2, GOLD, 6).cyl(0.9, 3.8, 0, 0.12, 0.2, GOLD, 6),
  stonelion: g => g.box(0, 0, 0, 1.0, 0.5, 1.4, 0x7d7d86).box(0, 0.5, 0.1, 0.7, 0.8, 1.0, STONE).box(0, 1.1, -0.35, 0.75, 0.75, 0.7, 0xa8a8b0).box(0, 1.2, -0.75, 0.4, 0.3, 0.2, STONE).box(-0.22, 0.5, -0.45, 0.2, 0.7, 0.2, STONE).box(0.22, 0.5, -0.45, 0.2, 0.7, 0.2, STONE),
  baocart: g => g.box(0, 0.4, 0, 1.8, 0.6, 1.0, 0xb8452f).cyl(-0.4, 1.0, 0, 0.36, 0.2, 0xd9b77a, 10).cyl(-0.4, 1.2, 0, 0.36, 0.2, 0xcaa565, 10).cyl(-0.4, 1.4, 0, 0.36, 0.2, 0xd9b77a, 10).cyl(0.5, 1.0, 0, 0.3, 0.2, 0xd9b77a, 10)
    .cyl(0.9, 0.4, 0.4, 0.04, 2.0, DARK, 5).cyl(0.9, 2.3, 0.4, 1.2, 0.4, RED, 8, 0.05).wheel(-0.7, 0, 0.5, 0.3, 0.1).wheel(0.7, 0, 0.5, 0.3, 0.1),
  paifang: g => { for (const x of [-4.2, -1.6, 1.6, 4.2]) g.cyl(x, 0, 0, 0.3, x * x > 8 ? 4.4 : 5.6, RED, 8).box(x, 0, 0, 0.9, 0.5, 0.9, STONE);
    return g.box(0, 5.2, 0, 3.6, 0.5, 0.4, 0x2f6fd8).box(0, 5.7, 0, 4.6, 0.25, 1.0, 0x1f7a4d).box(0, 5.95, 0, 5.2, 0.16, 1.3, GOLD).box(-2.9, 4.0, 0, 2.9, 0.45, 0.4, 0x2f6fd8).box(2.9, 4.0, 0, 2.9, 0.45, 0.4, 0x2f6fd8)
      .box(-2.9, 4.45, 0, 3.6, 0.22, 0.9, 0x1f7a4d).box(2.9, 4.45, 0, 3.6, 0.22, 0.9, 0x1f7a4d).box(-2.9, 4.67, 0, 4.0, 0.14, 1.2, GOLD).box(2.9, 4.67, 0, 4.0, 0.14, 1.2, GOLD).box(0, 4.3, 0, 1.6, 0.7, 0.2, GOLD); },
  // ── 미국
  hydrant: g => g.cyl(0, 0, 0, 0.2, 0.1, 0xb02a20, 8).cyl(0, 0.1, 0, 0.15, 0.6, RED, 8).cyl(0, 0.7, 0, 0.17, 0.08, 0xb02a20, 8).cyl(0, 0.78, 0, 0.12, 0.14, RED, 8, 0.04).box(0.2, 0.4, 0, 0.14, 0.14, 0.14, 0xb02a20).box(-0.2, 0.4, 0, 0.14, 0.14, 0.14, 0xb02a20),
  mailbox: g => g.box(-0.2, 0, -0.18, 0.08, 0.35, 0.08, DARK).box(0.2, 0, 0.18, 0.08, 0.35, 0.08, DARK).box(0.2, 0, -0.18, 0.08, 0.35, 0.08, DARK).box(-0.2, 0, 0.18, 0.08, 0.35, 0.08, DARK).box(0, 0.35, 0, 0.6, 0.7, 0.55, 0x2456b8).cyl(0, 1.0, 0, 0.3, 0.12, 0x2f6fd8, 8, 0.2),
  hotdogcart: g => g.box(0, 0.45, 0, 1.6, 0.6, 0.9, STEEL).box(0, 1.05, 0, 1.7, 0.06, 1.0, RED).cyl(0.6, 1.1, 0, 0.04, 1.3, DARK, 5).cyl(0.6, 2.3, 0, 1.1, 0.35, 0xf2c230, 8, 0.05).box(-0.4, 1.11, 0, 0.5, 0.12, 0.3, 0xd98a4a).wheel(-0.6, 0, 0.45, 0.28, 0.1).wheel(0.6, 0, 0.45, 0.28, 0.1),
  newsbox: g => g.box(0, 0, 0, 0.12, 0.35, 0.12, DARK).box(0, 0.35, 0, 0.5, 0.7, 0.42, 0xf2c230).box(0, 0.6, 0.215, 0.36, 0.34, 0.02, GLASS),
  hoop: g => g.cyl(0, 0, 0, 0.09, 3.2, DARK, 6).box(0, 3.0, 0.3, 0.1, 0.1, 0.6, DARK).box(0, 2.9, 0.62, 1.3, 0.9, 0.06, WHITE).box(0, 3.05, 0.66, 0.45, 0.35, 0.02, RED).cyl(0, 2.95, 0.95, 0.24, 0.04, 0xe8642a, 8),
  // ── 베트남
  phocart: g => g.box(0, 0.4, 0, 1.6, 0.55, 0.9, 0x3f8fbf).box(0, 0.95, 0, 1.7, 0.06, 1.0, STEEL).cyl(-0.35, 1.0, 0, 0.32, 0.4, STEEL, 10).box(0.4, 1.0, 0, 0.5, 0.3, 0.5, GLASS).box(0, 1.9, 0, 1.8, 0.08, 1.1, 0xf2c230)
    .cyl(-0.8, 1.0, 0.45, 0.03, 0.9, DARK, 4).cyl(0.8, 1.0, 0.45, 0.03, 0.9, DARK, 4).wheel(-0.6, 0, 0.45, 0.26, 0.08).wheel(0.6, 0, 0.45, 0.26, 0.08),
  stools: g => { const c = [RED, 0x2f6fd8, RED, 0x2f9e55, 0x2f6fd8]; [[0, 0], [0.55, 0.25], [-0.5, 0.35], [0.2, -0.55], [-0.35, -0.4]].forEach(([x, z], i) => g.cyl(x, 0, z, 0.18, 0.3, c[i], 6, 0.14)); return g.box(0.05, 0, 0, 0.5, 0.36, 0.5, STEEL); },
  wirepole: g => g.cyl(0, 0, 0, 0.18, 8, 0x8e8474, 6, 0.13).box(0, 7.0, 0, 1.8, 0.12, 0.12, DARK).box(0, 6.2, 0, 1.4, 0.12, 0.12, DARK).box(0.25, 5.2, 0.1, 0.5, 0.7, 0.4, STEEL).box(-0.1, 6.4, 0.15, 0.9, 0.55, 0.5, 0x18181c).box(0.3, 6.9, -0.15, 0.7, 0.4, 0.4, 0x18181c)
    .box(-0.3, 5.7, -0.1, 0.5, 0.35, 0.35, 0x18181c).box(0, 3.4, 0.2, 0.5, 0.7, 0.05, 0xf2c230),
  // ── 태국
  spirithouse: g => g.cyl(0, 0, 0, 0.3, 0.15, WHITE, 8).cyl(0, 0.15, 0, 0.12, 1.2, WHITE, 6).box(0, 1.35, 0, 0.9, 0.1, 0.9, GOLD).box(0, 1.45, 0, 0.6, 0.5, 0.6, WHITE).cyl(0, 1.95, 0, 0.6, 0.35, RED, 4, 0.2, 0.785).cyl(0, 2.3, 0, 0.3, 0.5, GOLD, 4, 0.02, 0.785),
  elephant: g => g.box(0, 0, 0, 1.5, 0.3, 2.4, GOLD).box(0, 0.9, 0.2, 1.0, 1.0, 1.6, 0xb9b4c4).box(0, 1.3, -0.85, 0.85, 0.85, 0.7, 0xc6c1d0).box(0, 0.5, -1.3, 0.24, 0.9, 0.24, 0xb9b4c4).box(-0.55, 1.4, -0.75, 0.1, 0.7, 0.55, 0xa9a4b6).box(0.55, 1.4, -0.75, 0.1, 0.7, 0.55, 0xa9a4b6)
    .box(-0.33, 0.3, -0.35, 0.3, 0.6, 0.3, 0xa9a4b6).box(0.33, 0.3, -0.35, 0.3, 0.6, 0.3, 0xa9a4b6).box(-0.33, 0.3, 0.75, 0.3, 0.6, 0.3, 0xa9a4b6).box(0.33, 0.3, 0.75, 0.3, 0.6, 0.3, 0xa9a4b6).box(0, 1.9, 0.2, 0.8, 0.08, 1.0, RED),
  // ── 병원
  ct: g => g.box(0, 0, 0, 2.3, 0.35, 0.9, 0xdfe3ea).box(-0.95, 0.35, 0, 0.4, 1.9, 0.9, WHITE).box(0.95, 0.35, 0, 0.4, 1.9, 0.9, WHITE).box(0, 1.85, 0, 2.3, 0.4, 0.9, WHITE).box(0, 0.35, 0, 1.5, 0.12, 0.9, 0x4fb8d8)
    .box(0, 0.55, 1.4, 0.7, 0.2, 2.2, 0x3a4a6a).box(0, 0, 1.6, 0.5, 0.55, 1.2, STEEL).box(1.0, 1.2, 0.46, 0.2, 0.3, 0.02, 0x3ecf6e),
  mri: g => g.box(0, 0, 0, 2.6, 0.3, 2.2, 0xdfe3ea).box(-1.05, 0.3, 0, 0.5, 2.1, 2.2, 0xeef1f5).box(1.05, 0.3, 0, 0.5, 2.1, 2.2, 0xeef1f5).box(0, 1.9, 0, 2.6, 0.5, 2.2, 0xeef1f5).box(0, 0.3, 0, 1.6, 0.25, 2.2, 0x5a7fd0)
    .box(0, 0.75, 2.2, 0.75, 0.18, 2.4, 0x3a4a6a).box(0, 0, 2.5, 0.5, 0.75, 1.4, STEEL).box(0, 2.0, 1.11, 1.2, 0.3, 0.02, 0x5a7fd0),
  bed: g => g.box(0, 0.45, 0, 1.0, 0.12, 2.1, STEEL).box(0, 0.57, 0, 0.95, 0.2, 2.0, WHITE).box(0, 0.77, -0.75, 0.7, 0.12, 0.4, 0xcfe6f5).box(0, 0.45, -1.05, 1.0, 0.7, 0.06, STEEL).box(0, 0.45, 1.05, 1.0, 0.45, 0.06, STEEL)
    .box(0, 0.77, 0.3, 0.95, 0.06, 1.2, 0x7fc7e8).cyl(-0.42, 0, -0.9, 0.06, 0.45, DARK, 5).cyl(0.42, 0, -0.9, 0.06, 0.45, DARK, 5).cyl(-0.42, 0, 0.9, 0.06, 0.45, DARK, 5).cyl(0.42, 0, 0.9, 0.06, 0.45, DARK, 5),
  ivpole: g => g.box(0, 0, 0, 0.5, 0.06, 0.06, DARK).box(0, 0, 0, 0.06, 0.06, 0.5, DARK).cyl(0, 0, 0, 0.03, 1.9, STEEL, 5).box(0, 1.85, 0, 0.4, 0.04, 0.04, STEEL).box(0.16, 1.45, 0, 0.14, 0.36, 0.06, 0xcfe6f5),
  xray: g => g.box(0, 0, 0, 0.7, 0.12, 0.7, DARK).cyl(0, 0.12, 0, 0.07, 2.1, STEEL, 6).box(0, 1.9, 0.5, 0.14, 0.14, 1.0, STEEL).box(0, 1.55, 1.0, 0.5, 0.4, 0.5, 0xe8a23a).box(1.6, 0, 1.0, 0.7, 1.9, 0.12, WHITE).box(1.6, 0.9, 0.93, 0.5, 0.6, 0.04, DARK),
  reception: g => g.box(0, 0, 0, 3.6, 1.05, 0.7, 0x4a8fb0).box(0, 1.05, 0, 3.8, 0.08, 0.85, WHITE).box(-1.0, 1.13, -0.1, 0.5, 0.36, 0.06, DARK).box(0.9, 1.13, -0.1, 0.5, 0.36, 0.06, DARK).box(0, 1.13, 0.2, 0.3, 0.3, 0.2, 0x3ecf6e),
  chairs: g => { for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.62; g.box(x, 0.38, 0, 0.55, 0.08, 0.5, 0x4a8fb0).box(x, 0.46, -0.22, 0.55, 0.5, 0.06, 0x4a8fb0); } return g.box(0, 0.3, 0, 2.5, 0.06, 0.06, STEEL).cyl(-1.1, 0, 0, 0.04, 0.3, STEEL, 4).cyl(1.1, 0, 0, 0.04, 0.3, STEEL, 4); },
  monitorcart: g => g.box(0, 0, 0, 0.5, 0.06, 0.5, DARK).cyl(0, 0.06, 0, 0.04, 1.1, STEEL, 5).box(0, 1.1, 0, 0.55, 0.4, 0.3, 0xeef1f5).box(0, 1.16, 0.151, 0.44, 0.28, 0.01, 0x1c3a2a).box(0, 0.6, 0, 0.4, 0.05, 0.35, STEEL),
  pillar: g => g.box(0, 0, 0, 1.1, 0.25, 1.1, 0x9a9aa2).box(0, 0.25, 0, 0.9, 3.9, 0.9, 0xd9d6cf).box(0, 4.15, 0, 1.1, 0.35, 1.1, 0x9a9aa2),
  glasswall: g => g.box(0, 0, 0, 3.0, 0.2, 0.12, STEEL).box(0, 0.2, 0, 3.0, 3.6, 0.06, 0xa8dcee).box(0, 3.8, 0, 3.0, 0.2, 0.12, STEEL).box(-1.47, 0, 0, 0.08, 4.0, 0.12, STEEL).box(1.47, 0, 0, 0.08, 4.0, 0.12, STEEL),
  // ── 사무실
  desk: g => g.box(0, 0.7, 0, 1.5, 0.06, 0.75, 0xd9b77a).box(-0.7, 0, 0, 0.05, 0.7, 0.7, STEEL).box(0.7, 0, 0, 0.05, 0.7, 0.7, STEEL).box(0, 0.76, -0.15, 0.1, 0.12, 0.1, DARK).box(0, 0.88, -0.15, 0.62, 0.4, 0.04, DARK).box(0, 0.91, -0.128, 0.56, 0.34, 0.01, 0x7fd4ff)
    .box(0, 0.76, 0.2, 0.45, 0.03, 0.15, WHITE).box(0.5, 0.76, 0.1, 0.25, 0.28, 0.3, WHITE),
  officechair: g => g.cyl(0, 0, 0, 0.3, 0.06, DARK, 5).cyl(0, 0.06, 0, 0.04, 0.4, STEEL, 5).box(0, 0.46, 0, 0.5, 0.1, 0.5, 0x3a4a6a).box(0, 0.56, -0.22, 0.48, 0.6, 0.08, 0x3a4a6a),
  printer: g => g.box(0, 0, 0, 0.7, 0.7, 0.6, 0x9a9aa2).box(0, 0.7, 0, 0.9, 0.45, 0.7, 0xeef1f5).box(0, 1.15, 0, 0.7, 0.06, 0.5, 0xd0d4dc).box(0, 0.85, 0.351, 0.6, 0.08, 0.01, DARK).box(0.25, 1.21, 0.1, 0.25, 0.02, 0.3, WHITE),
  watercooler: g => g.box(0, 0, 0, 0.4, 1.0, 0.4, WHITE).cyl(0, 1.0, 0, 0.17, 0.45, 0x8fd3ff, 8).cyl(0, 1.45, 0, 0.17, 0.08, 0x6fbcf0, 8, 0.06).box(0, 0.6, 0.201, 0.2, 0.12, 0.01, 0x3a4a6a),
  partition: g => g.box(0, 0, 0, 2.2, 1.4, 0.08, 0xa9b4c9).box(0, 1.4, 0, 2.2, 0.05, 0.1, STEEL),
};

// ───────── 직접 만든 탈것 (모델의 앞이 -Z라서 rot으로 반 바퀴 돌려 쓴다) ─────────
// ── 영국, 프랑스, 이집트
const SAND = 0xd9b97a, SAND2 = 0xe8cc92, IRON = 0x6e5a48, UKRED = 0xc8201c;
Object.assign(P, {
  redbox: g => g.box(0, 0, 0, 1.0, 0.12, 1.0, 0x8f1d1d).box(0, 0.12, 0, 0.92, 2.2, 0.92, UKRED).box(0, 0.5, 0.47, 0.6, 1.5, 0.02, GLASS).box(-0.47, 0.5, 0, 0.02, 1.5, 0.6, GLASS).box(0.47, 0.5, 0, 0.02, 1.5, 0.6, GLASS).box(0, 2.32, 0, 1.0, 0.22, 1.0, UKRED).box(0, 2.08, 0.48, 0.7, 0.16, 0.02, 0xf4efe6),
  pillarbox: g => g.cyl(0, 0, 0, 0.34, 0.14, 0x1b1b22, 10).cyl(0, 0.14, 0, 0.3, 1.15, UKRED, 10).cyl(0, 1.29, 0, 0.36, 0.12, UKRED, 10).cyl(0, 1.41, 0, 0.3, 0.1, 0xa81a16, 10, 0.12).box(0, 1.0, 0.3, 0.3, 0.05, 0.03, 0x1b1b22),
  eye: g => {                    // 큰 관람차. 맞으면 통째로 넘어간다.
    const cy = 9.6, R = 7.8, N = 18; g.box(0, 0, 0, 12.5, 0.3, 3.2, 0x8d93a0);
    for (const z of [-1, 1]) g.beam(-5.2, 0.3, z, 0, cy, z * 0.45, 0.34, WHITE).beam(5.2, 0.3, z, 0, cy, z * 0.45, 0.34, WHITE);
    g.wheel(0, cy - 0.55, 0, 0.55, 1.3, 0xd8352a, Math.PI / 2);
    for (let k = 0; k < N; k++) {
      const a = k / N * 6.2832, b = (k + 1) / N * 6.2832, x0 = Math.cos(a) * R, y0 = cy + Math.sin(a) * R, x1 = Math.cos(b) * R, y1 = cy + Math.sin(b) * R;
      g.beam(x0, y0, 0, x1, y1, 0, 0.26, WHITE); if (k % 2 === 0) g.beam(0, cy, 0, x0, y0, 0, 0.09, STEEL);
      if (k % 2) g.box(Math.cos(a) * (R + 0.2), y0 - 0.95, 0, 0.95, 0.95, 0.85, k % 4 === 1 ? 0x2f6fd8 : 0xf4efe6);
    }
    return g; },
  fountain: g => g.cyl(0, 0, 0, 2.6, 0.5, STONE, 12).cyl(0, 0.5, 0, 2.3, 0.08, 0x6fb8d8, 12).cyl(0, 0.5, 0, 0.4, 1.4, STONE, 8).cyl(0, 1.9, 0, 1.1, 0.2, STONE, 10).cyl(0, 2.1, 0, 0.2, 0.7, STONE, 6),
  kiosk: g => g.cyl(0, 0, 0, 1.0, 2.3, 0x1f4d3a, 8).cyl(0, 2.3, 0, 1.25, 0.15, 0x173a2c, 8).cyl(0, 2.45, 0, 1.0, 0.7, 0x1f4d3a, 8, 0.15).box(0, 0.9, 0.93, 1.1, 1.0, 0.1, 0xf4efe6).box(0, 1.1, 0.99, 0.9, 0.25, 0.02, 0xc9302c),
  cafetable: g => g.cyl(0, 0, 0, 0.06, 0.72, DARK, 6).cyl(0, 0.72, 0, 0.42, 0.05, WHITE, 10).box(-0.75, 0, 0, 0.4, 0.45, 0.4, WOOD).box(-0.93, 0.45, 0, 0.05, 0.45, 0.4, WOOD).box(0.75, 0, 0.1, 0.4, 0.45, 0.4, WOOD).box(0.93, 0.45, 0.1, 0.05, 0.45, 0.4, WOOD).cyl(0.1, 0.77, 0.05, 0.07, 0.12, 0xf4efe6, 6),
  sphinx: g => g.box(0, 0, 0.4, 3.2, 0.3, 8.2, 0xc4a260).box(0, 0.3, -0.6, 2.2, 1.5, 5.2, SAND).box(-0.72, 0.3, 3.0, 0.62, 0.6, 2.2, SAND).box(0.72, 0.3, 3.0, 0.62, 0.6, 2.2, SAND).box(0, 1.8, 1.5, 1.5, 1.7, 1.4, SAND2)
    .box(0, 1.9, 1.15, 2.3, 1.8, 0.9, 0xd9a441).box(-0.95, 1.9, 1.2, 0.2, 1.8, 0.95, 0x2f6fd8).box(0.95, 1.9, 1.2, 0.2, 1.8, 0.95, 0x2f6fd8).box(0, 1.8, 2.22, 0.3, 0.5, 0.1, 0xd9a441),
  bazaar: g => { g.box(0, 0, 0, 2.4, 0.9, 1.2, WOOD).box(0, 0.9, 0, 2.2, 0.25, 1.0, 0xd98a2b).box(0, 2.2, 0, 2.7, 0.1, 1.7, 0xb8452f);
    for (const x of [-1.1, 1.1]) for (const z of [-0.55, 0.55]) g.cyl(x, 0, z, 0.05, 2.2, WOOD, 4);
    for (const x of [-0.9, 0, 0.9]) g.box(x, 2.3, 0, 0.45, 0.02, 1.7, 0xf2ead8); return g; },
});

const V = {
  ukbus: g => { g.box(0, 0.45, 0, 2.5, 3.9, 8.4, UKRED).box(0, 2.25, 0, 2.54, 0.22, 8.44, 0xf4efe6).box(0, 4.35, 0, 2.3, 0.1, 8.0, 0xa81a16).box(0, 1.2, -4.21, 2.2, 0.95, 0.02, GLASS).box(0, 2.8, -4.21, 2.2, 0.9, 0.02, GLASS).box(0, 0.55, -4.22, 2.2, 0.3, 0.03, DARK)
      .box(0, 2.3, -4.215, 1.3, 0.22, 0.02, DARK);
    for (let i = 0; i < 6; i++) for (const y of [1.25, 2.85]) g.box(-1.26, y, -3.1 + i * 1.25, 0.02, 0.8, 1.0, GLASS).box(1.26, y, -3.1 + i * 1.25, 0.02, 0.8, 1.0, GLASS);
    for (const z of [-2.9, 2.7]) g.wheel(-1.2, 0, z, 0.5, 0.3).wheel(1.2, 0, z, 0.5, 0.3); return g; },
  cab: g => g.box(0, 0.3, 0, 1.8, 0.75, 4.3, 0x1b1b22).box(0, 1.05, 0.25, 1.7, 0.78, 2.7, 0x25252d).box(0, 1.15, -1.11, 1.5, 0.55, 0.02, GLASS).box(-0.86, 1.15, 0.25, 0.02, 0.5, 2.2, GLASS).box(0.86, 1.15, 0.25, 0.02, 0.5, 2.2, GLASS).box(0, 1.83, -0.4, 0.6, 0.18, 0.3, 0xf2c230)
    .box(0, 0.5, -2.16, 1.3, 0.3, 0.03, STEEL).wheel(-0.82, 0, -1.4, 0.34, 0.2).wheel(0.82, 0, -1.4, 0.34, 0.2).wheel(-0.82, 0, 1.4, 0.34, 0.2).wheel(0.82, 0, 1.4, 0.34, 0.2),
  scooter: g => g.wheel(0, 0, -0.62, 0.26, 0.12).wheel(0, 0, 0.62, 0.26, 0.12).box(0, 0.3, 0.1, 0.34, 0.3, 1.0, 0xd8352a).box(0, 0.6, 0.3, 0.36, 0.14, 0.7, DARK).box(0, 0.3, -0.5, 0.3, 0.75, 0.16, 0xd8352a).box(0, 1.0, -0.52, 0.6, 0.06, 0.06, DARK).box(0, 0.74, 0.75, 0.46, 0.44, 0.46, 0x3ecf6e),
  tuktuk: g => g.wheel(0, 0, -1.0, 0.28, 0.14).wheel(-0.6, 0, 0.8, 0.28, 0.14).wheel(0.6, 0, 0.8, 0.28, 0.14).box(0, 0.3, 0.3, 1.4, 0.55, 1.8, 0x2456b8).box(0, 0.3, -0.85, 0.7, 0.7, 0.6, 0x2456b8).box(0, 0.85, 0.55, 1.3, 0.35, 0.5, 0xd8352a)
    .cyl(-0.62, 0.85, -0.5, 0.03, 0.95, STEEL, 4).cyl(0.62, 0.85, -0.5, 0.03, 0.95, STEEL, 4).cyl(-0.62, 0.85, 1.1, 0.03, 0.95, STEEL, 4).cyl(0.62, 0.85, 1.1, 0.03, 0.95, STEEL, 4).box(0, 1.8, 0.3, 1.5, 0.1, 2.0, GOLD).box(0, 1.0, -0.6, 1.2, 0.5, 0.04, GLASS),
  schoolbus: g => { g.box(0, 0.5, 0.4, 2.5, 2.2, 7.4, 0xf2b90f).box(0, 0.5, -3.9, 2.4, 1.2, 1.4, 0xf2b90f).box(0, 2.7, 0.4, 2.3, 0.12, 7.0, 0xf7cf3f).box(0, 1.0, 0.4, 2.54, 0.1, 7.44, DARK).box(0, 1.35, 0.4, 2.54, 0.06, 7.44, DARK)
      .box(0, 1.7, -3.31, 2.2, 0.8, 0.02, GLASS).box(0, 0.6, -4.62, 2.2, 0.3, 0.04, DARK);
    for (let i = 0; i < 6; i++) g.box(-1.26, 1.7, -2.3 + i * 1.1, 0.02, 0.7, 0.8, GLASS).box(1.26, 1.7, -2.3 + i * 1.1, 0.02, 0.7, 0.8, GLASS);
    for (const z of [-3.2, 2.9]) g.wheel(-1.2, 0, z, 0.5, 0.3).wheel(1.2, 0, z, 0.5, 0.3); return g; },
  keitruck: g => g.box(0, 0.3, -0.9, 1.4, 1.35, 1.2, WHITE).box(0, 0.3, 0.6, 1.4, 0.15, 1.9, 0x9a9aa2).box(0, 0.45, 0.6, 1.4, 0.35, 0.05, WHITE).box(-0.68, 0.45, 0.6, 0.05, 0.35, 1.9, WHITE).box(0.68, 0.45, 0.6, 0.05, 0.35, 1.9, WHITE).box(0, 0.45, 1.53, 1.4, 0.35, 0.05, WHITE)
    .box(0, 1.05, -1.51, 1.2, 0.45, 0.02, GLASS).box(0, 0.45, 0.5, 0.9, 0.5, 0.9, 0xd9b77a).wheel(-0.62, 0, -0.9, 0.27, 0.16).wheel(0.62, 0, -0.9, 0.27, 0.16).wheel(-0.62, 0, 1.0, 0.27, 0.16).wheel(0.62, 0, 1.0, 0.27, 0.16),
};

// ───────── 층층이 쌓는 건물의 한 층 (밑면 1×1, 높이 1짜리 단위) ─────────
const F = {
  office: g => g.box(0, 0, 0, 1, 1, 1, 0x5f9fc4).box(0, 0, 0, 1.02, 0.14, 1.02, 0xe6e8ee).box(0, 0.86, 0, 1.02, 0.14, 1.02, 0xe6e8ee).box(-0.25, 0.14, 0, 0.03, 0.72, 1.01, 0xe6e8ee).box(0.25, 0.14, 0, 0.03, 0.72, 1.01, 0xe6e8ee).box(0, 0.14, -0.25, 1.01, 0.72, 0.03, 0xe6e8ee).box(0, 0.14, 0.25, 1.01, 0.72, 0.03, 0xe6e8ee),
  hosp: g => g.box(0, 0, 0, 1, 1, 1, 0xefe9dc).box(0, 0.3, 0, 1.01, 0.42, 1.01, 0x6fb8d8).box(0, 0, 0, 1.02, 0.08, 1.02, 0xc9c2b2).box(-0.33, 0.3, 0, 0.04, 0.42, 1.02, 0xefe9dc).box(0, 0.3, 0, 0.04, 0.42, 1.02, 0xefe9dc).box(0.33, 0.3, 0, 0.04, 0.42, 1.02, 0xefe9dc)
    .box(0, 0.3, -0.33, 1.02, 0.42, 0.04, 0xefe9dc).box(0, 0.3, 0.33, 1.02, 0.42, 0.04, 0xefe9dc),
  pagoda: g => g.box(0, 0, 0, 0.72, 0.7, 0.72, 0xf2ead8).box(0, 0.2, 0, 0.74, 0.3, 0.74, 0x6b3a2a).cyl(0, 0.7, 0, 0.85, 0.3, 0x3a3a44, 4, 0.5, 0.785).box(0, 0.66, 0, 1.2, 0.05, 1.2, 0xd8352a),
  stupa: g => g.cyl(0, 0, 0, 0.5, 1, 0xe9b320, 12, 0.42).cyl(0, 0, 0, 0.53, 0.1, 0xf7d25a, 12),
  hall: g => g.box(0, 0, 0, 1, 0.82, 1, 0xf2d27a).box(0, 0.82, 0, 1.04, 0.18, 1.04, 0xb8452f).box(-0.3, 0.1, 0, 0.14, 0.55, 1.01, 0x3a2a22).box(0.3, 0.1, 0, 0.14, 0.55, 1.01, 0x3a2a22).box(0, 0.1, 0, 0.14, 0.55, 1.01, 0x3a2a22),
  clock: g => { g.box(0, 0, 0, 1, 1, 1, 0xc9b48a).box(0, 0.94, 0, 1.04, 0.06, 1.04, 0x8a7a5a);
    for (const x of [-0.46, 0.46]) for (const z of [-0.46, 0.46]) g.box(x, 0, z, 0.12, 1, 0.12, 0xb09a70);
    for (const u of [-0.2, 0.2]) g.box(u, 0.15, 0, 0.1, 0.68, 1.01, 0x3a3226).box(0, 0.15, u, 1.01, 0.68, 0.1, 0x3a3226); return g; },
  clockcap: g => { const D = 0x1b1b22, F = 0xf6f0e0; g.box(0, 0, 0, 1.12, 0.95, 1.12, 0xc9b48a).box(0, 0, 0, 1.16, 0.07, 1.16, 0x8a7a5a).box(0, 0.88, 0, 1.16, 0.07, 1.16, 0x8a7a5a)
      .box(0, 0.12, 0.565, 0.4, 0.72, 0.012, F).box(0, 0.12, -0.565, 0.4, 0.72, 0.012, F).box(0.565, 0.12, 0, 0.012, 0.72, 0.4, F).box(-0.565, 0.12, 0, 0.012, 0.72, 0.4, F)
      .box(0, 0.47, 0.574, 0.014, 0.3, 0.006, D).box(0.06, 0.46, 0.574, 0.13, 0.024, 0.006, D).box(0, 0.47, -0.574, 0.014, 0.3, 0.006, D).box(-0.06, 0.46, -0.574, 0.13, 0.024, 0.006, D)
      .box(0.574, 0.47, 0, 0.006, 0.3, 0.014, D).box(0.574, 0.46, -0.06, 0.006, 0.024, 0.13, D).box(-0.574, 0.47, 0, 0.006, 0.3, 0.014, D).box(-0.574, 0.46, 0.06, 0.006, 0.024, 0.13, D);
    return g.cyl(0, 0.95, 0, 0.8, 0.85, 0x44524c, 4, 0, 0.7854).cyl(0, 1.75, 0, 0.03, 0.35, GOLD, 4); },
  eiffel: g => { const T = 0.44;
    for (const x of [-T, T]) for (const z of [-T, T]) g.box(x, 0, z, 0.12, 1, 0.12, IRON);
    for (const s of [-T, T]) g.beam(-T, 0.04, s, T, 0.9, s, 0.05, 0x8a7460).beam(T, 0.04, s, -T, 0.9, s, 0.05, 0x8a7460).beam(s, 0.04, -T, s, 0.9, T, 0.05, 0x8a7460).beam(s, 0.04, T, s, 0.9, -T, 0.05, 0x8a7460);
    return g.box(0, 0.9, 0, 1.0, 0.1, 1.0, IRON); },
  eiffelcap: g => g.box(0, 0, 0, 1.0, 0.45, 1.0, IRON).box(0, 0.45, 0, 1.25, 0.08, 1.25, 0x8a7460).cyl(0, 0.53, 0, 0.5, 1.5, IRON, 4, 0.06, 0.7854).cyl(0, 2.0, 0, 0.035, 1.2, STEEL, 4),
  pyramid: g => g.box(0, 0, 0, 1, 1, 1, SAND).box(0, 0.84, 0, 1.012, 0.16, 1.012, SAND2).box(0, 0, 0, 1.012, 0.1, 1.012, 0xc4a260),
  pyramidcap: g => g.cyl(0, 0, 0, 0.7071, 1.5, GOLD, 4, 0, 0.7854),
  diner: g => g.box(0, 0, 0, 1, 1, 1, 0xe9eef2).box(0, 0.25, 0, 1.01, 0.4, 1.01, 0x8fd0e8).box(0, 0.72, 0, 1.03, 0.14, 1.03, 0xd8352a).box(0, 0, 0, 1.02, 0.12, 1.02, 0xb8bcc6),
};

function finish(g) { const geo = g.build(); geo.computeBoundingBox(); const b = geo.boundingBox; return { geo, sx: b.max.x - b.min.x, sy: b.max.y - b.min.y, sz: b.max.z - b.min.z, pal: palette(geo) }; }

// name → { geo, s(배율), r, hp, val, heavy, flam, boom, h(실제 높이) }
export const DEF = {};
export const VEH = {};
export const FLOOR = {};
export const KRB = {};    // 코드로 지은 한국 건물: 'kr/sangga-0' → { geo, pal, w, d, h, slots }

const W = 10000; // 값은 만 원 단위로 적는다
function K(name, model, h, r, hp, val, o = {}) { const m = MODELS[model]; if (!m) { console.warn('모델 없음', model); return; } const s = h / m.sy; DEF[name] = { name, geo: m.geo, pal: m.pal, s, h, r, hp, val: val * W, w: m.sx * s, d: m.sz * s, ...o }; }
function Q(name, r, hp, val, o = {}) { const m = finish((P[name] || KP[name] || HP[name] || XP[name])(new GB())); DEF[name] = { name, geo: m.geo, pal: m.pal, s: 1, h: m.sy, r, hp, val: val * W, w: m.sx, d: m.sz, slots: KSLOTS[name], ...o }; }

export function buildDefs() {
  K('lamp', 'road/light-square', 6, 0.3, 40, 80, { heavy: 1 });
  K('lamp2', 'road/light-curved', 6.5, 0.3, 40, 90, { heavy: 1 });
  K('tlight', 'road/traffic-light', 5.5, 0.3, 40, 300, { heavy: 1 });
  K('stop', 'road/road-sign-stop', 3, 0.2, 12, 20);
  K('warn', 'road/road-sign-warning', 3, 0.2, 12, 20);
  K('streetsign', 'road/road-sign-street', 3.2, 0.2, 12, 20);
  K('billboard', 'road/sign-highway', 8, 0.6, 120, 900, { heavy: 1 });
  K('cone', 'road/construction-cone', 0.8, 0.3, 4, 2);
  K('barrier', 'road/construction-barrier', 1.1, 0.7, 14, 10);
  K('dumpster', 'road/dumpster', 1.7, 1.1, 60, 60, { heavy: 1, flam: 1 });
  K('epole', 'road/electricity-pole', 9, 0.35, 60, 200, { heavy: 1 });
  K('bench', 'urb/detail-bench', 1, 0.8, 18, 30, { flam: 1 });
  K('pallet', 'urb/pallet', 0.25, 0.6, 6, 3, { flam: 1 });
  K('tree', 'sub/tree-small', 4.6, 0.4, 30, 50, { flam: 1 });
  K('tree2', 'sub/tree-large', 6.5, 0.45, 40, 70, { flam: 1 });
  K('treepark', 'urb/tree-park-large', 7, 0.5, 45, 90, { flam: 1 });
  K('pine', 'urb/tree-pine-large', 7, 0.45, 40, 80, { flam: 1 });
  K('palm', 'nat/tree_palmTall', 8, 0.35, 35, 120, { flam: 1 });
  K('palm2', 'nat/tree_palm', 6, 0.35, 30, 100, { flam: 1 });
  K('bamboo', 'nat/crops_bambooStageB', 4, 0.4, 10, 20, { flam: 1 });
  K('planter', 'sub/planter', 0.9, 0.8, 14, 15);
  K('parasol', 'com/detail-parasol-a', 2.6, 0.5, 8, 12, { flam: 1 });
  K('drum', 'sur/barrel', 1.15, 0.45, 10, 30, { flam: 1, boom: 1 });
  K('box', 'sur/box', 0.8, 0.5, 5, 3, { flam: 1 });
  K('boxL', 'sur/box-large', 1.2, 0.7, 8, 6, { flam: 1 });
  K('cart', 'mkt/shopping-cart', 1.1, 0.5, 8, 15);
  K('freezer', 'mkt/freezers-standing', 2, 0.9, 40, 250, { heavy: 1 });
  K('gacha', 'mkt/gacha-machine', 1.5, 0.45, 14, 120);
  K('fruit', 'mkt/display-fruit', 1.2, 0.8, 10, 40, { flam: 1 });
  K('bread', 'mkt/display-bread', 1.2, 0.8, 10, 40, { flam: 1 });
  K('mannequin', 'mkt/mannequin', 1.8, 0.3, 6, 30);
  K('arcade', 'arc/arcade-machine', 1.9, 0.55, 28, 300);
  K('claw', 'arc/claw-machine', 2, 0.6, 28, 350);
  K('vending', 'arc/vending-machine', 2, 0.6, 34, 400);
  K('slot', 'arc/gambling-machine', 1.8, 0.5, 28, 500);
  K('obelisk', 'nat/statue_obelisk', 5, 0.6, 90, 500, { heavy: 1 });
  K('column', 'nat/statue_column', 3.2, 0.5, 60, 300, { heavy: 1 });
  K('pot', 'nat/pot_large', 1, 0.5, 6, 20);
  K('bush', 'nat/plant_bushLarge', 1.2, 0.6, 6, 5, { flam: 1 });
  K('wheelchair', 'chr/wheelchair', 1.05, 0.45, 8, 60);
  K('defib', 'chr/aid-defibrillator-red', 0.7, 0.25, 4, 300);
  K('luggage', 'chr/item-luggage', 0.7, 0.3, 4, 20);
  K('container', 'ind/shipping-container-a', 2.6, 1.6, 150, 400, { heavy: 1 });

  Q('pojangmacha', 1.5, 30, 200, { flam: 1, heavy: 1 }); Q('plastictable', 0.8, 6, 8); Q('sojucrates', 0.6, 6, 15); Q('phonebooth', 0.6, 25, 150);
  Q('torii', 1.7, 90, 800, { heavy: 1, flam: 1 }); Q('stonelantern', 0.4, 30, 150, { heavy: 1 }); Q('sakura', 0.4, 35, 120, { flam: 1 });
  Q('lanternpole', 0.25, 25, 100, { flam: 1 }); Q('stonelion', 0.7, 70, 600, { heavy: 1 }); Q('baocart', 1.0, 20, 90, { flam: 1 }); Q('paifang', 4.6, 260, 5000, { heavy: 1, flam: 1 });
  Q('hydrant', 0.25, 14, 40, { water: 1 }); Q('mailbox', 0.4, 16, 50); Q('hotdogcart', 0.9, 18, 120, { flam: 1 }); Q('newsbox', 0.3, 8, 25); Q('hoop', 0.3, 25, 80, { heavy: 1 });
  Q('phocart', 0.9, 18, 80, { flam: 1 }); Q('stools', 0.6, 5, 5); Q('wirepole', 0.3, 55, 250, { heavy: 1, flam: 1 });
  Q('spirithouse', 0.45, 20, 180); Q('elephant', 1.2, 110, 1500, { heavy: 1 });
  Q('ct', 1.4, 90, 150000, { heavy: 1 }); Q('mri', 1.7, 120, 300000, { heavy: 1 }); Q('bed', 0.9, 16, 300); Q('ivpole', 0.25, 4, 20); Q('xray', 0.9, 40, 20000, { heavy: 1 });
  Q('reception', 1.6, 40, 500, { heavy: 1, flam: 1 }); Q('chairs', 1.1, 12, 60); Q('monitorcart', 0.35, 8, 1500);
  Q('pillar', 0.65, 110, 2000, { heavy: 1, pillar: 1 }); Q('glasswall', 0, 6, 120, { glass: 1, thin: 1 });
  Q('desk', 0.8, 12, 180, { flam: 1 }); Q('officechair', 0.35, 5, 25); Q('printer', 0.5, 14, 350); Q('watercooler', 0.3, 8, 40, { water: 1 }); Q('partition', 0, 8, 30, { thin: 1, flam: 1 });

  // 영국, 프랑스, 이집트
  Q('redbox', 0.6, 25, 150); Q('pillarbox', 0.4, 18, 60, { heavy: 1 }); Q('eye', 3.2, 420, 30000, { heavy: 1 }); Q('fountain', 2.6, 130, 1500, { heavy: 1, water: 1 }); Q('kiosk', 1.0, 40, 300, { heavy: 1, flam: 1 });
  Q('cafetable', 0.8, 6, 15); Q('sphinx', 2.6, 320, 20000, { heavy: 1 }); Q('bazaar', 1.3, 20, 90, { flam: 1 });
  K('baguettes', 'mkt/display-bread', 1.2, 0.8, 10, 40, { flam: 1 }); K('pottery', 'nat/pot_large', 1.0, 0.5, 6, 25);

  // 탈것. 길이는 Z방향.
  const KC = 1.5;
  const car = (name, o) => { const m = MODELS['car/' + name]; VEH[name] = { name, geo: m.geo, pal: m.pal, s: KC, len: m.sz * KC, wid: m.sx * KC, h: m.sy * KC, max: 27, acc: 15, hp: 110, val: 3000 * W, mass: 1, rot: 0, ...o }; };
  car('sedan', {}); car('sedan-sports', { max: 33, acc: 19, val: 9000 * W }); car('taxi', {}); car('police', { max: 32, acc: 18, val: 5000 * W }); car('ambulance', { mass: 1.6, hp: 150, val: 15000 * W });
  car('van', { mass: 1.3 }); car('truck', { mass: 1.5, hp: 140 }); car('suv', { mass: 1.3, val: 5000 * W }); car('hatchback-sports', { max: 31, acc: 18, val: 6000 * W }); car('delivery', { mass: 1.5, hp: 140 });
  car('firetruck', { mass: 2.4, hp: 220, max: 24, val: 30000 * W }); car('garbage-truck', { mass: 2.4, hp: 220, max: 22, val: 12000 * W });
  const pv = (name, o) => { const m = finish((V[name] || KV[name] || XV[name])(new GB())); VEH[name] = { name, geo: m.geo, pal: m.pal, s: 1, len: m.sz, wid: m.sx, h: m.sy, max: 22, acc: 14, hp: 60, val: 200 * W, mass: 0.4, rot: Math.PI, ...o }; };
  pv('scooter', { max: 24, acc: 17 }); pv('tuktuk', { max: 20, val: 400 * W, mass: 0.7, hp: 80 }); pv('schoolbus', { max: 21, acc: 10, mass: 3.2, hp: 300, val: 12000 * W }); pv('keitruck', { max: 22, mass: 0.8, hp: 90, val: 1200 * W });

  // 군용 (army.js가 몰고 온다. 빼앗아 탈 수도 있다)
  pv('jeep', { max: 25, acc: 16, mass: 1.5, hp: 240, val: 8000 * W, tool: 'mg' }); pv('apc', { max: 19, acc: 11, mass: 4.5, hp: 700, val: 60000 * W, tool: 'mg' }); pv('tank', { max: 13, acc: 8, mass: 14, hp: 1800, tool: 'shell', val: 400000 * W });
  pv('gacha', { hp: 2000, mass: 40, max: 10 }); pv('hotpot', { hp: 2400, mass: 40, max: 10 }); pv('donut', { hp: 2800, mass: 40, max: 12 });          // 나라 보스 (boss.js에서 마저 다듬는다)
  // 중장비 (rigs.js): 불도저는 밀고, 포크레인은 찍고, 크레인은 쇠공을 휘두른다
  pv('dozer', { max: 8, acc: 9, mass: 9, hp: 900, val: 20000 * W, tool: 'doze' }); pv('excavator', { max: 9, acc: 9, mass: 7, hp: 700, val: 25000 * W, tool: 'arm' }); pv('crane', { max: 11, acc: 8, mass: 8, hp: 800, val: 40000 * W, tool: 'ball' });
  pv('ukbus', { max: 20, acc: 9, mass: 3.4, hp: 320, val: 22000 * W }); pv('cab', { max: 26, acc: 15, mass: 1.1, hp: 110, val: 4000 * W });

  // 한국 동네
  Q('kpole', 0.3, 60, 250, { heavy: 1 }); Q('busstop', 1.7, 70, 900, { heavy: 1 }); Q('subway', 2.7, 220, 8000, { heavy: 1 }); Q('shade', 0.3, 18, 150, { heavy: 1 }); Q('ginkgo', 0.4, 35, 120, { flam: 1, heavy: 1 }); Q('ktree', 0.4, 35, 100, { flam: 1, heavy: 1 });
  Q('kmailbox', 0.4, 16, 60); Q('trashbags', 0.8, 5, 2, { flam: 1 }); Q('bollard', 0.9, 14, 30); Q('banner', 0, 5, 15, { thin: 1, flam: 1, tr: 1.1 }); Q('bike', 0.8, 8, 60); Q('playground', 2.2, 80, 1500, { heavy: 1 }); Q('guardbox', 1.4, 60, 700, { heavy: 1 }); Q('aptgate', 5.8, 320, 20000, { ghost: 1 });
  pv('kbus', { max: 21, acc: 9, mass: 3.4, hp: 320, val: 20000 * W }); pv('kbusg', { max: 21, acc: 9, mass: 3.4, hp: 320, val: 20000 * W }); pv('porter', { max: 23, mass: 1.2, hp: 120, val: 2500 * W });
  VEH.hagwon = { ...VEH.van, name: 'hagwon', tint: 0xffcf2e };
  for (const [n, r, hp, val, o] of HREG) Q(n, r, hp, val, o);
  for (const [n, r, hp, val, o] of XREG) Q(n, r, hp, val, o);
  DEF.sphinxs = { ...DEF.sphinx, name: 'sphinxs', s: 0.42, h: DEF.sphinx.h * 0.42, r: 1.1, hp: 90, val: 2500 * W };      // 참배길에 줄 세우는 작은 것
  const kb = { ...buildKoreaBuildings(), ...buildTown(), ...buildHeritage() }; for (const k in kb) { const b = kb[k]; KRB[k] = { ...b, pal: palette(b.geo) }; }

  for (const k in F) FLOOR[k] = finish(F[k](new GB()));
  for (const k in HF) FLOOR[k] = finish(HF[k](new GB()));
}
