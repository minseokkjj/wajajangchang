// 하늘, 해, 구름, 먼 산. 전부 카메라를 따라다니는 배경이라 깊이를 쓰지 않고 맨 먼저 그린다.
import { THREE, rng } from './core.js';

export const HORIZON = 0xd6e6ee, SUN_DIR = new THREE.Vector3(0.52, 0.62, 0.36).normalize();

export function initSky(scene, far) {
  const R = far * 0.93, grp = new THREE.Group(); grp.renderOrder = -10; scene.add(grp);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3f8fe0) }, hor: { value: new THREE.Color(HORIZON) }, sun: { value: SUN_DIR }, gk: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 sun; uniform float gk; varying vec3 vD; void main(){ vec3 d = normalize(vD); float h = clamp(d.y, 0.0, 1.0); vec3 c = mix(hor, top, pow(h, 0.5)); float s = max(dot(d, sun), 0.0); c += vec3(1.0, 0.9, 0.7) * pow(s, 350.0) * 1.5 + vec3(1.0, 0.82, 0.6) * pow(s, 10.0) * 0.22 * gk; gl_FragColor = vec4(c, 1.0); }',
  }));
  dome.renderOrder = -10; dome.frustumCulled = false; grp.add(dome);

  // 먼 산: 아래는 안개색, 꼭대기는 산색으로 물들여 겹겹이 멀어 보이게 한다
  const rnd = rng(77), pos = [], col = [], hz = new THREE.Color(HORIZON), k = far / 240;
  const cone = (a, rad, base, h, c) => {
    const cx = Math.cos(a) * rad, cz = Math.sin(a) * rad, seg = 6, top = new THREE.Color(c), mid = top.clone().lerp(hz, 0.55);
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * 6.283 + a, a1 = (i + 1) / seg * 6.283 + a;
      pos.push(cx + Math.cos(a0) * base, -2, cz + Math.sin(a0) * base, cx, h, cz, cx + Math.cos(a1) * base, -2, cz + Math.sin(a1) * base);
      const sh = 0.86 + 0.14 * Math.cos(a0 - 0.6); col.push(hz.r, hz.g, hz.b, top.r * sh, top.g * sh, top.b * sh, hz.r, hz.g, hz.b);
      void mid;
    }
  };
  for (let i = 0; i < 26; i++) cone(i / 26 * 6.283 + rnd() * 0.2, R * 0.97, (38 + rnd() * 30) * k, (26 + rnd() * 34) * k, [0x8fa9c2, 0x9ab4c8, 0x86a2bd][i % 3]);
  for (let i = 0; i < 20; i++) cone(i / 20 * 6.283 + rnd() * 0.3, R * 0.9, (30 + rnd() * 26) * k, (16 + rnd() * 26) * k, [0x6f9a8e, 0x7ba596, 0x67928a][i % 3]);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mts = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, side: THREE.DoubleSide })); mts.renderOrder = -9; mts.frustumCulled = false; grp.add(mts);
  // 산 위 송신탑
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.5 * k, 1.1 * k, 26 * k, 5), new THREE.MeshBasicMaterial({ color: 0xc9d6de, fog: false, depthWrite: false })); tower.position.set(Math.cos(-1.9) * R * 0.9, 44 * k, Math.sin(-1.9) * R * 0.9); tower.renderOrder = -8; grp.add(tower);
  const pod = new THREE.Mesh(new THREE.CylinderGeometry(2.2 * k, 1.4 * k, 3 * k, 8), tower.material); pod.position.copy(tower.position).y += 5 * k; pod.renderOrder = -8; grp.add(pod);
  const hill = new THREE.Mesh(new THREE.ConeGeometry(46 * k, 34 * k, 7), new THREE.MeshBasicMaterial({ color: 0x6f9a8e, fog: false, depthWrite: false })); hill.position.set(tower.position.x, 15 * k, tower.position.z); hill.renderOrder = -9; grp.add(hill);

  // 구름: 납작한 덩어리 몇 개를 묶은 인스턴스 하나
  const N = 44, cm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, fog: false, depthWrite: false, emissive: 0x9fb4c8, emissiveIntensity: 0.55 }), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(); let n = 0;
  for (let c = 0; c < 11; c++) {
    const a = rnd() * 6.283, rad = R * (0.45 + rnd() * 0.4), y = R * (0.3 + rnd() * 0.16), sz = (9 + rnd() * 9) * k;
    for (let j = 0; j < 4; j++) { p.set(Math.cos(a) * rad + (j - 1.5) * sz * 0.9, y + (j % 2) * sz * 0.25, Math.sin(a) * rad + (rnd() - 0.5) * sz); s.set(sz * (1 + rnd() * 0.5), sz * 0.45, sz * (0.8 + rnd() * 0.4)); q.setFromEuler(new THREE.Euler(0, rnd() * 3, 0)); cm.setMatrixAt(n++, m.compose(p, q, s)); }
  }
  cm.renderOrder = -7; cm.frustumCulled = false; const clouds = new THREE.Group(); clouds.add(cm); grp.add(clouds);
  // 별: 밤에만 보인다 (weather.js가 투명도를 올린다)
  const sp = []; for (let i = 0; i < 260; i++) { const a = rnd() * 6.283, e = 0.12 + rnd() * 1.3, r = R * 0.98; sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); stars.renderOrder = -9.5; stars.frustumCulled = false; stars.visible = false; grp.add(stars);
  return { grp, dome, stars, flat: [mts.material, tower.material, hill.material], cloud: cm.material, update(cam, dt) { grp.position.set(cam.position.x, 0, cam.position.z); clouds.rotation.y += dt * 0.004; } };
}
