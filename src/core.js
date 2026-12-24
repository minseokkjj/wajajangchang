import * as THREE from 'three';
export { THREE };

export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[(Math.random() * a.length) | 0];
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;
export const RAZE = 0.75;          // 나라 값의 이만큼을 부수면 '박살'로 친다 (게이지 100%)
export const MOBILE = matchMedia('(pointer: coarse)').matches;
export const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// 월드는 씨앗 고정 난수로 만든다. 새로 열어도 같은 도시가 나온다.
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

const GLOW = `if (uNight > 0.0) { vec3 gc = min(diffuseColor.rgb, vec3(1.0)); float gmx = max(gc.r, max(gc.g, gc.b));
  // 유리창(벽에 난 푸르스름한 면): 칸마다 불이 켜져 있거나 꺼져 있다
  vec3 wn = normalize(cross(dFdx(vWp), dFdy(vWp)));
  float glass = step(gc.r * 1.12, gc.b) * step(gc.g * 0.97, gc.b + 0.02) * smoothstep(2.0, 2.5, vWp.y) * step(0.05, gmx) * step(abs(wn.y), 0.3);
  vec2 cell = floor(vec2(vWp.x + vWp.z, vWp.y) / vec2(1.7, 3.1)); float gh = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  outgoingLight = mix(outgoingLight, vec3(1.0, 0.72, 0.32) * (0.3 + 0.5 * gh), glass * step(0.6, gh) * uNight); }
`;
// 게임 안의 거의 모든 것이 이 재질 하나를 쓴다: 텍스처 없이 정점색 + 플랫 셰이딩.
export const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
// 우리 모델에는 법선이 없다(면 단위 음영은 셰이더가 계산). three.js의 그림자 좌표 계산은 법선을 정규화하다 NaN이 되므로,
// 법선을 쓰지 않는 계산으로 바꿔 끼운다. MAT를 복제한 재질에도 flatFix를 달아야 그림자를 받는다.
// 밤(0~1). 밤이면 밝고 쨍한 색(간판, 네온, 전등)과 유리창이 스스로 빛난다. weather.js가 값을 바꾼다.
export const NIGHT = { value: 0 };
export function flatFix(sh) {
  sh.uniforms.uNight = NIGHT;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\n\tvec4 wpN = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\n\twpN = instanceMatrix * wpN;\n#endif\n\tvWp = ( modelMatrix * wpN ).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;\nvarying vec3 vWp;').replace('#include <opaque_fragment>', GLOW + '#include <opaque_fragment>');
  sh.vertexShader = sh.vertexShader.replace('#include <shadowmap_vertex>', '#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0\n\tvDirectionalShadowCoord[ 0 ] = directionalShadowMatrix[ 0 ] * worldPosition;\n#endif');
}
MAT.onBeforeCompile = flatFix;
export function cloneMat() { const m = MAT.clone(); m.onBeforeCompile = flatFix; return m; }

export const col = hex => new THREE.Color(hex);
export function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }

// 상점 강화로 바뀌는 수치. shop.js가 단계에 맞춰 채운다.
export const STAT = { hamDmg: 1, hamRad: 1, bombPow: 1, bombRad: 1, bombN: 1, flameR: 1, airCd: 16, airN: 8, speed: 1, jump: 1, djump: 0, comboT: 2.8, comboMax: 2, carHp: 1, carRam: 1, carMax: 1, rocket: 0, gain: 1, jet: 0, freeze: 0, hole: 0 };
// 보급 상자로 잠깐 얻는 힘(남은 초). air는 남은 무료 공습 횟수.
export const BUFF = { giant: 0, rapid: 0, air: 0 };

// 모듈 사이 알림. game.js는 스토리·행인·실내 모듈을 모른 채 일어난 일만 알린다.
const LISTEN = {};
export const BUS = {
  on(t, f) { (LISTEN[t] || (LISTEN[t] = [])).push(f); },
  emit(t, a, b, c) { const l = LISTEN[t]; if (l) for (let i = 0; i < l.length; i++) l[i](a, b, c); },
};

// 그 나라가 지금 닫혀 있는가
export const shut = i => (G.only >= 0 ? i !== G.only : i >= G.lock);
// 전역 상태
export const G = {
  scene: null, camera: null, renderer: null,
  time: 0, dt: 0,
  money: 0, total: 0, quality: 1,          // money는 쓸 수 있는 지갑, total은 지금까지 낸 피해액 누계
  fever: 1, paused: false, dirty: false, saveNow: false, razedN: 0, rebuiltN: 0, marks: [],
  shake: 0, hitStop: 0, slow: 0, kick: 0, zoom: 1, baseFov: 70, combo: 0, comboT: 0,
  sun: null, shadowsOn: false, shadowRange: 85, far: 240, view: 1,
  only: -1, ta: null, hold: false, boss: null, bossDue: -1,      // only: 이 나라 밖은 전부 닫는다(타임어택), ta: 타임어택 한 판, hold: 나라 넘어가는 중, boss: 지금 싸우는 나라 보스
  lock: 99, inside: null, door: null, atExit: false, sea: null,      // lock: 열린 나라 수(스토리), inside: 들어가 있는 건물 안, door: 코앞의 들어갈 수 있는 문
};
