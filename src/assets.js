import { THREE } from './core.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const MODELS = {};   // 'com/building-a' → { geo, sx, sy, sz, pal }

const LUT = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LUT[i] = c < 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }

// 정점색에서 파편 색으로 쓸 대표색 몇 개를 뽑는다.
export function palette(geo) {
  const c = geo.attributes.color, n = c.count, out = [];
  for (let k = 0; k < 6; k++) { const i = Math.floor((k + 0.5) / 6 * n); out.push(new THREE.Color(c.getX(i), c.getY(i), c.getZ(i))); }
  return out;
}

export async function loadModels(url) {
  const buf = await (await fetch(url)).arrayBuffer();
  const dv = new DataView(buf), jl = dv.getUint32(4, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, jl)));
  const base = 8 + jl;
  for (const m of json.models) {
    const q = new Uint16Array(buf, base + m.o, m.v * 3);
    const cOff = base + m.o + m.v * 6;
    const cb = new Uint8Array(buf, cOff, m.v * 3);
    const idx = new Uint16Array(buf, cOff + Math.ceil(m.v * 3 / 4) * 4, m.i);
    const pos = new Float32Array(m.v * 3), colr = new Float32Array(m.v * 3);
    for (let i = 0; i < m.v; i++) for (let a = 0; a < 3; a++) {
      pos[i * 3 + a] = m.c[a] + q[i * 3 + a] / 65535 * m.s[a];
      colr[i * 3 + a] = LUT[cb[i * 3 + a]];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
    MODELS[m.n] = { geo, sx: m.s[0], sy: m.s[1], sz: m.s[2], pal: palette(geo) };
  }
}

export function loadPlayer(url) {
  return new Promise((res, rej) => new GLTFLoader().load(url, g => {
    g.scene.traverse(o => { if (o.isMesh) { const map = o.material.map; o.material = new THREE.MeshLambertMaterial({ map, flatShading: true }); } });
    res(g);
  }, undefined, rej));
}
