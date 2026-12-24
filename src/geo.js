import { THREE } from './core.js';

const C = new THREE.Color();

// 상자·원기둥을 쌓아 정점색 지오메트리 하나를 만든다. 법선은 셰이더가 면마다 계산하므로 넣지 않는다.
export class GB {
  constructor() { this.p = []; this.c = []; this.i = []; }
  _v(x, y, z) { this.p.push(x, y, z); this.c.push(C.r, C.g, C.b); return this.p.length / 3 - 1; }
  // 바닥 중심 (x,z), 바닥 높이 y
  box(x, y, z, w, h, d, hex, ry = 0) {
    C.set(hex); const cs = Math.cos(ry), sn = Math.sin(ry), b = this.p.length / 3;
    for (let k = 0; k < 8; k++) {
      const lx = (k & 1 ? 0.5 : -0.5) * w, ly = (k & 2 ? h : 0), lz = (k & 4 ? 0.5 : -0.5) * d;
      this._v(x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs);
    }
    for (const t of [1, 3, 7, 1, 7, 5, 0, 4, 6, 0, 6, 2, 2, 6, 7, 2, 7, 3, 0, 1, 5, 0, 5, 4, 4, 5, 7, 4, 7, 6, 0, 2, 3, 0, 3, 1]) this.i.push(b + t);
    return this;
  }
  // 세로 원기둥. rTop을 0으로 주면 원뿔.
  cyl(x, y, z, r, h, hex, seg = 8, rTop = r, rot = 0) {
    C.set(hex); const b = this.p.length / 3;
    for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2 + rot; this._v(x + Math.cos(a) * r, y, z + Math.sin(a) * r); }
    for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2 + rot; this._v(x + Math.cos(a) * rTop, y + h, z + Math.sin(a) * rTop); }
    const bc = this._v(x, y, z), tc = this._v(x, y + h, z);
    for (let k = 0; k < seg; k++) {
      const n = (k + 1) % seg, b0 = b + k, b1 = b + n, t0 = b + seg + k, t1 = b + seg + n;
      this.i.push(b0, t0, t1, b0, t1, b1, tc, t1, t0, bc, b0, b1);
    }
    return this;
  }
  // 두 점을 잇는 각목(굵기 t). 비스듬한 뼈대나 살에 쓴다.
  beam(x0, y0, z0, x1, y1, z1, t, hex) {
    C.set(hex); let dx = x1 - x0, dy = y1 - y0, dz = z1 - z0; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    let ux, uy, uz; if (Math.abs(dy) < 0.9) { ux = dz; uy = 0; uz = -dx; } else { ux = 0; uy = -dz; uz = dy; }
    const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux, h = t / 2, b = this.p.length / 3;
    for (let k = 0; k < 8; k++) {
      const su = k & 1 ? h : -h, sv = k & 2 ? h : -h, e = k & 4 ? 1 : 0;
      this._v((e ? x1 : x0) + ux * su + vx * sv, (e ? y1 : y0) + uy * su + vy * sv, (e ? z1 : z0) + uz * su + vz * sv);
    }
    for (const i of [1, 3, 7, 1, 7, 5, 0, 4, 6, 0, 6, 2, 2, 6, 7, 2, 7, 3, 0, 1, 5, 0, 5, 4, 4, 5, 7, 4, 7, 6, 0, 2, 3, 0, 3, 1]) this.i.push(b + i);
    return this;
  }
  // 사각뿔대. 밑면 w×d, 윗면 wt×dt. 맞배지붕(dt=0), 우진각지붕(wt<w, dt=0), 모임지붕(wt=dt=0), 망사르드 지붕에 쓴다.
  frust(x, y, z, w, d, h, wt, dt, hex, ry = 0) {
    C.set(hex); const cs = Math.cos(ry), sn = Math.sin(ry), b = this.p.length / 3;
    for (let k = 0; k < 8; k++) {
      const top = k & 2, lx = (k & 1 ? 0.5 : -0.5) * (top ? wt : w), lz = (k & 4 ? 0.5 : -0.5) * (top ? dt : d);
      this._v(x + lx * cs + lz * sn, y + (top ? h : 0), z - lx * sn + lz * cs);
    }
    for (const t of [1, 3, 7, 1, 7, 5, 0, 4, 6, 0, 6, 2, 2, 6, 7, 2, 7, 3, 0, 1, 5, 0, 5, 4, 4, 5, 7, 4, 7, 6, 0, 2, 3, 0, 3, 1]) this.i.push(b + t);
    return this;
  }
  // 가로로 누운 원기둥(바퀴). 축이 X방향이고 ry로 돌린다.
  wheel(x, y, z, r, w, hex = 0x22222a, ry = 0) {
    C.set(hex); const b = this.p.length / 3, seg = 8, cs = Math.cos(ry), sn = Math.sin(ry);
    for (let s = 0; s < 2; s++) for (let k = 0; k < seg; k++) {
      const a = k / seg * Math.PI * 2, lx = (s ? 0.5 : -0.5) * w, ly = Math.sin(a) * r, lz = Math.cos(a) * r;
      this._v(x + lx * cs + lz * sn, y + r + ly, z - lx * sn + lz * cs);
    }
    const c0 = this._v(x - 0.5 * w * cs, y + r, z + 0.5 * w * sn), c1 = this._v(x + 0.5 * w * cs, y + r, z - 0.5 * w * sn);
    for (let k = 0; k < seg; k++) {
      const n = (k + 1) % seg, a0 = b + k, a1 = b + n, d0 = b + seg + k, d1 = b + seg + n;
      this.i.push(a0, d0, d1, a0, d1, a1, a0, a1, d1, a0, d1, d0, c0, a0, a1, c0, a1, a0, c1, d1, d0, c1, d0, d1);
    }
    return this;
  }
  // 한쪽에서만 보이는 세로 벽. A에서 B가 왼쪽→오른쪽으로 보이는 쪽이 앞면이다. 방 안쪽만 그려서, 밖에 있는 카메라가 벽 너머를 들여다볼 수 있다.
  wall(xa, za, xb, zb, y0, y1, hex) {
    C.set(hex);
    const a = this._v(xa, y0, za), b = this._v(xb, y0, zb), c = this._v(xb, y1, zb), d = this._v(xa, y1, za);
    this.i.push(a, b, c, a, c, d); return this;
  }
  // 위를 보는 바닥 사각형
  quad(x0, z0, x1, z1, y, hex) {
    C.set(hex);
    const a = this._v(x0, y, z0), b = this._v(x1, y, z0), c = this._v(x1, y, z1), d = this._v(x0, y, z1);
    this.i.push(a, d, c, a, c, b); return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    const n = this.p.length / 3;
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    return g;
  }
}
