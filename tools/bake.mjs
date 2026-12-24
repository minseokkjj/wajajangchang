// Kenney GLB 여러 개를 정점색 하나짜리 묶음 파일로 굽는다. 텍스처 없음, 법선 없음(플랫 셰이딩), 정점 용접.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
import fs from 'fs'; import path from 'path';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const A = process.argv[3]; // 내려받은 Kenney 팩을 풀어 둔 폴더
const OUT = process.argv[2];
const G = p => `${A}/${p}/Models/GLB format`;
const L = 'abcdefghijklmnopqrstuvwxyz';
const sets = [
  ['com', G('city-kit-commercial'), [...L.slice(0, 14)].map(c => `building-${c}`).concat([...L.slice(0, 5)].map(c => `building-skyscraper-${c}`), ['detail-parasol-a', 'detail-parasol-b'])],
  ['sub', G('city-kit-suburban'), [...L.slice(0, 21)].map(c => `building-type-${c}`).concat(['tree-large', 'tree-small', 'planter', 'fence'])],
  ['ind', G('city-kit-industrial'), [...L.slice(0, 8)].map(c => `building-${c}`).concat(['chimney-large', 'water-tower', 'detail-tank', 'shipping-container-a', 'shipping-container-b', 'shipping-container-c'])],
  ['road', G('city-kit-roads'), ['light-square', 'light-curved', 'traffic-light', 'road-sign-stop', 'road-sign-warning', 'road-sign-street', 'sign-highway', 'construction-cone', 'construction-barrier', 'dumpster', 'electricity-pole']],
  ['urb', G('retro-urban-kit'), ['detail-bench', 'pallet', 'detail-dumpster-closed', 'tree-park-large', 'tree-pine-large', 'detail-barrier-type-a']],
  ['sur', G('survival-kit'), ['barrel', 'box', 'box-large']],
  ['mkt', G('mini-market'), ['shopping-cart', 'freezers-standing', 'gacha-machine', 'display-fruit', 'display-bread', 'cash-register', 'shelf-boxes', 'mannequin']],
  ['arc', G('mini-arcade'), ['arcade-machine', 'claw-machine', 'vending-machine', 'dance-machine', 'pinball', 'gambling-machine']],
  ['nat', `${A}/nature-kit/Models/GLTF format`, ['tree_palm', 'tree_palmTall', 'tree_oak', 'tree_pineRoundA', 'crops_bambooStageB', 'statue_obelisk', 'statue_column', 'pot_large', 'plant_bushLarge', 'rock_largeA', 'cactus_tall']],
  ['chr', G('mini-characters'), ['wheelchair', 'wheelchair-power', 'aid-crutch', 'aid-defibrillator-red', 'item-luggage']],
  ['car', G('car-kit'), ['sedan', 'sedan-sports', 'taxi', 'police', 'ambulance', 'van', 'truck', 'suv', 'hatchback-sports', 'delivery', 'firetruck', 'garbage-truck', 'debris-tire', 'debris-door', 'debris-bumper']],
];
const texCache = new Map();
async function pixels(buf) {
  const key = buf.length + ':' + buf[20] + buf[100] + buf[buf.length - 30];
  if (!texCache.has(key)) { const { data, info } = await sharp(Buffer.from(buf)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); texCache.set(key, { data, w: info.width, h: info.height }); }
  return texCache.get(key);
}
function mul(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
const models = []; const chunks = []; let offset = 0, totTris = 0, totVerts = 0;
for (const [pre, dir, names] of sets) for (const name of names) {
  const f = path.join(dir, name + '.glb'); if (!fs.existsSync(f)) { console.error('MISSING', f); continue; }
  const doc = await io.read(f); const root = doc.getRoot();
  const P = [], C = [], I = []; const map = new Map();
  for (const node of root.listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue; const M = node.getWorldMatrix();
    const flip = (M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5])) < 0;
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION'), uv = prim.getAttribute('TEXCOORD_0'), idx = prim.getIndices(), mat = prim.getMaterial();
      const bc = mat ? mat.getBaseColorFactor() : [1, 1, 1, 1]; const tex = mat && mat.getBaseColorTexture(); const px = tex ? await pixels(tex.getImage()) : null;
      const n = idx ? idx.getCount() : pos.getCount(); const tri = [];
      for (let k = 0; k < n; k++) {
        const vi = idx ? idx.getScalar(k) : k; const p = pos.getElement(vi, []); const w = mul(M, p[0], p[1], p[2]);
        let r = 255, g = 255, b = 255;
        if (px && uv) { const t = uv.getElement(vi, []); let u = t[0] - Math.floor(t[0]), v = t[1] - Math.floor(t[1]); const X = Math.min(px.w - 1, Math.floor(u * px.w)), Y = Math.min(px.h - 1, Math.floor(v * px.h)), o = (Y * px.w + X) * 4; r = px.data[o]; g = px.data[o + 1]; b = px.data[o + 2]; }
        r = Math.round(r * bc[0]); g = Math.round(g * bc[1]); b = Math.round(b * bc[2]);
        const key = Math.round(w[0] * 2000) + ',' + Math.round(w[1] * 2000) + ',' + Math.round(w[2] * 2000) + ',' + r + ',' + g + ',' + b;
        let id = map.get(key); if (id === undefined) { id = P.length / 3; map.set(key, id); P.push(w[0], w[1], w[2]); C.push(r, g, b); }
        tri.push(id);
        if (tri.length === 3) { if (tri[0] !== tri[1] && tri[1] !== tri[2] && tri[0] !== tri[2]) { if (flip) I.push(tri[0], tri[2], tri[1]); else I.push(tri[0], tri[1], tri[2]); } tri.length = 0; }
      }
    }
  }
  const nv = P.length / 3; if (nv > 65535) { console.error('TOO BIG', name, nv); continue; }
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < nv; i++) for (let a = 0; a < 3; a++) { const v = P[i * 3 + a]; if (v < mn[a]) mn[a] = v; if (v > mx[a]) mx[a] = v; }
  // 원점을 바닥 한가운데로
  const cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2, by = mn[1];
  const size = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]];
  const q = new Uint16Array(nv * 3);
  for (let i = 0; i < nv; i++) { q[i * 3] = Math.round((P[i * 3] - mn[0]) / (size[0] || 1) * 65535); q[i * 3 + 1] = Math.round((P[i * 3 + 1] - mn[1]) / (size[1] || 1) * 65535); q[i * 3 + 2] = Math.round((P[i * 3 + 2] - mn[2]) / (size[2] || 1) * 65535); }
  const col = new Uint8Array(Math.ceil(nv * 3 / 4) * 4); col.set(C);
  const ind = new Uint16Array(I.length + (I.length % 2)); ind.set(I);
  const bufs = [Buffer.from(q.buffer), Buffer.from(col.buffer), Buffer.from(ind.buffer)]; const len = bufs.reduce((s, b) => s + b.length, 0); const pad = (4 - len % 4) % 4; if (pad) bufs.push(Buffer.alloc(pad));
  models.push({ n: pre + '/' + name, v: nv, i: I.length, o: offset, s: size.map(v => +v.toFixed(5)), c: [+(mn[0] - cx).toFixed(5), 0, +(mn[2] - cz).toFixed(5)] });
  chunks.push(...bufs); offset += len + pad; totTris += I.length / 3; totVerts += nv;
}
const json = Buffer.from(JSON.stringify({ models })); const jpad = (4 - json.length % 4) % 4;
const head = Buffer.alloc(8); head.writeUInt32LE(0x4d534a57, 0); head.writeUInt32LE(json.length + jpad, 4);
fs.writeFileSync(OUT, Buffer.concat([head, json, Buffer.alloc(jpad, 0x20), ...chunks]));
console.log('models', models.length, 'verts', totVerts, 'tris', totTris, 'bytes', fs.statSync(OUT).size);
