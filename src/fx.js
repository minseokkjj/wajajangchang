import { THREE, G, MOBILE, CALM, rand, clamp } from './core.js';

// ───────── 파편: 상자 인스턴스 하나로 전부 그린다 ─────────
const NC = MOBILE ? 420 : 1000;
const cp = new Float32Array(NC * 3), cv = new Float32Array(NC * 3), cr = new Float32Array(NC * 3), cw = new Float32Array(NC * 3), cs = new Float32Array(NC), cst = new Uint8Array(NC), cage = new Float32Array(NC);
let cMesh, cHead = 0, cDirty = false;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export function chunk(x, y, z, vx, vy, vz, size, color) {
  const i = cHead; cHead = (cHead + 1) % NC;
  cp[i * 3] = x; cp[i * 3 + 1] = y; cp[i * 3 + 2] = z; cv[i * 3] = vx; cv[i * 3 + 1] = vy; cv[i * 3 + 2] = vz;
  cr[i * 3] = rand(6); cr[i * 3 + 1] = rand(6); cr[i * 3 + 2] = rand(6); cw[i * 3] = rand(-9, 9); cw[i * 3 + 1] = rand(-9, 9); cw[i * 3 + 2] = rand(-9, 9);
  cs[i] = size; cst[i] = 1; cage[i] = 0; cMesh.setColorAt(i, color); cMesh.instanceColor.needsUpdate = true;
}
// 물체가 부서질 때 그 물체 색으로 파편을 뿌린다.
export function burst(x, y, z, n, pal, size = 0.4, speed = 7, up = 6, dx = 0, dz = 0) {
  n = Math.ceil(n * G.quality);
  for (let k = 0; k < n; k++) {
    const a = rand(6.283), s = rand(0.3, 1) * speed;
    chunk(x + rand(-0.5, 0.5), y + rand(0.2, 1), z + rand(-0.5, 0.5), Math.cos(a) * s + dx * speed, rand(0.4, 1) * up, Math.sin(a) * s + dz * speed, size * rand(0.5, 1.3), pal[(Math.random() * pal.length) | 0]);
  }
}
function stepChunks(dt) {
  for (let i = 0; i < NC; i++) {
    if (cst[i] !== 1) continue;
    const a = i * 3; cage[i] += dt;
    cv[a + 1] -= 24 * dt; cp[a] += cv[a] * dt; cp[a + 1] += cv[a + 1] * dt; cp[a + 2] += cv[a + 2] * dt;
    cr[a] += cw[a] * dt; cr[a + 1] += cw[a + 1] * dt; cr[a + 2] += cw[a + 2] * dt;
    const fl = cs[i] * 0.4;
    if (cp[a + 1] < fl) {
      cp[a + 1] = fl;
      if (cv[a + 1] > -4 || cage[i] > 5) { cst[i] = 2; } else { cv[a + 1] *= -0.35; cv[a] *= 0.6; cv[a + 2] *= 0.6; cw[a] *= 0.5; cw[a + 1] *= 0.5; cw[a + 2] *= 0.5; }
    }
    _e.set(cr[a], cr[a + 1], cr[a + 2]); _q.setFromEuler(_e); _p.set(cp[a], cp[a + 1], cp[a + 2]); _s.setScalar(cs[i]);
    cMesh.setMatrixAt(i, _m.compose(_p, _q, _s)); cDirty = true;
  }
  if (cDirty) { cMesh.instanceMatrix.needsUpdate = true; cDirty = false; }
}

// ───────── 입자: 점 스프라이트 한 번의 드로우콜 ─────────
const NP = MOBILE ? 650 : 1500;
const pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 3), ps = new Float32Array(NP), pa = new Float32Array(NP);
const pv = new Float32Array(NP * 3), pl = new Float32Array(NP), pm = new Float32Array(NP), pk = new Uint8Array(NP), p0 = new Float32Array(NP);
let pGeo, pMat, pHead = 0;
export const FIRE = 0, SMOKE = 1, DUST = 2, SPARK = 3, WATER = 4, PAPER = 5;
export function part(kind, x, y, z, vx, vy, vz, life, size) {
  const i = pHead; pHead = (pHead + 1) % NP; const a = i * 3;
  pp[a] = x; pp[a + 1] = y; pp[a + 2] = z; pv[a] = vx; pv[a + 1] = vy; pv[a + 2] = vz; pl[i] = 0; pm[i] = life; pk[i] = kind; p0[i] = size;
}
export function puff(kind, x, y, z, n, spread = 1, speed = 2, size = 1.2, life = 1) {
  n = Math.ceil(n * G.quality);
  for (let k = 0; k < n; k++) part(kind, x + rand(-spread, spread), y + rand(0, spread), z + rand(-spread, spread), rand(-speed, speed), rand(0, speed), rand(-speed, speed), life * rand(0.6, 1.2), size * rand(0.6, 1.3));
}
function stepParts(dt) {
  for (let i = 0; i < NP; i++) {
    if (pm[i] <= 0) continue;
    pl[i] += dt; const k = pl[i] / pm[i], a = i * 3;
    if (k >= 1) { pm[i] = 0; pa[i] = 0; ps[i] = 0; continue; }
    const kind = pk[i];
    if (kind === FIRE) { pv[a + 1] += 5 * dt; ps[i] = p0[i] * (1 - k * 0.7); pa[i] = 1 - k * k; pc[a] = 1; pc[a + 1] = 0.85 - k * 0.7; pc[a + 2] = 0.25 * (1 - k); }
    else if (kind === SMOKE) { pv[a + 1] += 1.5 * dt; pv[a] *= 1 - dt; pv[a + 2] *= 1 - dt; ps[i] = p0[i] * (1 + k * 1.6); pa[i] = 0.55 * (1 - k); pc[a] = pc[a + 1] = pc[a + 2] = 0.16 + k * 0.2; }
    else if (kind === DUST) { pv[a] *= 1 - 2 * dt; pv[a + 1] *= 1 - 2 * dt; pv[a + 2] *= 1 - 2 * dt; ps[i] = p0[i] * (1 + k * 2.2); pa[i] = 0.6 * (1 - k); pc[a] = 0.78; pc[a + 1] = 0.74; pc[a + 2] = 0.66; }
    else if (kind === SPARK) { pv[a + 1] -= 20 * dt; ps[i] = p0[i]; pa[i] = 1 - k; pc[a] = 1; pc[a + 1] = 0.9; pc[a + 2] = 0.4; }
    else if (kind === WATER) { pv[a + 1] -= 16 * dt; ps[i] = p0[i]; pa[i] = 0.8 * (1 - k); pc[a] = 0.6; pc[a + 1] = 0.85; pc[a + 2] = 1; }
    else { pv[a + 1] -= 3 * dt; pv[a] += Math.sin(pl[i] * 9 + i) * 6 * dt; ps[i] = p0[i]; pa[i] = 1 - k * k; pc[a] = pc[a + 1] = pc[a + 2] = 0.97; }
    pp[a] += pv[a] * dt; pp[a + 1] += pv[a + 1] * dt; pp[a + 2] += pv[a + 2] * dt;
    if (pp[a + 1] < 0.05 && kind >= SPARK) { pp[a + 1] = 0.05; pv[a + 1] = 0; pv[a] *= 0.5; pv[a + 2] *= 0.5; }
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.aColor.needsUpdate = true; pGeo.attributes.aSize.needsUpdate = true; pGeo.attributes.aAlpha.needsUpdate = true;
}

// ───────── 폭발 섬광, 충격파, 그을음 ─────────
const flashes = [], rings = []; let scorch, sHead = 0;
export function flash(x, y, z, r, clean) {
  const f = flashes.find(f => !f.visible) || flashes[0]; f.position.set(x, y, z); f.userData.r = r; f.userData.t = 0; f.visible = true;
  const g = rings.find(g => !g.visible) || rings[0]; g.position.set(x, 0.12, z); g.userData.r = r * 1.5; g.userData.t = 0; g.visible = true;
  if (clean) return;
  _m.compose(_p.set(x, 0.07 + sHead * 0.0004, z), _q.setFromEuler(_e.set(-Math.PI / 2, 0, rand(6))), _s.setScalar(r * rand(0.3, 0.42))); scorch.setMatrixAt(sHead, _m); scorch.instanceMatrix.needsUpdate = true; sHead = (sHead + 1) % scorch.count;
}
function stepFlash(dt) {
  for (const f of flashes) if (f.visible) { f.userData.t += dt; const k = f.userData.t / 0.22; if (k >= 1) f.visible = false; else { f.scale.setScalar(f.userData.r * (0.25 + k * 0.6)); f.material.opacity = 1 - k; } }
  for (const g of rings) if (g.visible) { g.userData.t += dt; const k = g.userData.t / 0.4; if (k >= 1) g.visible = false; else { g.scale.setScalar(g.userData.r * (0.2 + k)); g.material.opacity = 0.7 * (1 - k); } }
}

export function shake(a) { if (!CALM && a > G.shake) G.shake = Math.min(a, 2.2); }
// 카메라까지 거리로 음량과 흔들림을 줄인다.
export function near(x, z) { const dx = x - G.camera.position.x, dz = z - G.camera.position.z; return clamp(1 - Math.sqrt(dx * dx + dz * dz) / 110, 0, 1); }

export function initFx(scene) {
  cMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ flatShading: true }), NC);
  cMesh.frustumCulled = false; cMesh.castShadow = true; cMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < NC; i++) { cMesh.setMatrixAt(i, ZERO); cMesh.setColorAt(i, _c.set(0xffffff)); }
  scene.add(cMesh);

  pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pp, 3).setUsage(THREE.DynamicDrawUsage)); pGeo.setAttribute('aColor', new THREE.BufferAttribute(pc, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(ps, 1).setUsage(THREE.DynamicDrawUsage)); pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pa, 1).setUsage(THREE.DynamicDrawUsage));
  pMat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 500 } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec3 aColor; attribute float aSize; attribute float aAlpha; uniform float uScale; varying vec3 vC; varying float vA; void main(){ vC=aColor; vA=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=aSize*uScale/max(0.1,-mv.z); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float d=length(gl_PointCoord-0.5); if(d>0.5||vA<=0.0) discard; gl_FragColor=vec4(vC, vA*smoothstep(0.5,0.3,d)); }',
  });
  const pts = new THREE.Points(pGeo, pMat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);

  for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, depthWrite: false })); f.visible = false; f.userData = { t: 0, r: 1 }; scene.add(f); flashes.push(f); }
  for (let i = 0; i < 6; i++) { const g = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); g.visible = false; g.userData = { t: 0, r: 1 }; scene.add(g); rings.push(g); }
  scorch = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14), new THREE.MeshBasicMaterial({ color: 0x15131a, transparent: true, opacity: 0.4, depthWrite: false }), MOBILE ? 24 : 48);
  scorch.frustumCulled = false; for (let i = 0; i < scorch.count; i++) scorch.setMatrixAt(i, ZERO); scene.add(scorch);
}
export function stepFx(dt, pixelH, fov) {
  pMat.uniforms.uScale.value = pixelH * 0.5 / Math.tan(fov * Math.PI / 360);
  stepChunks(dt); stepParts(dt); stepFlash(dt);
}
