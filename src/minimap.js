/* 오른쪽 위 미니맵. 주인공이 가운데, 보는 방향이 위쪽이다. 한 장의 2D 캔버스에 1초에 서른 번쯤 다시 그린다.
   길, 서 있는 건물(무너지면 사라진다), 명소(노랑), 군대(빨강), 보스(큰 빨강), 이벤트 표시, 아직 못 가는 나라(어둡게)를 보여 준다.
   테두리에는 동서남북 대신 붙어 있는 나라 이름이 그 나라가 있는 쪽에 뜬다 (아직 못 가는 나라는 흐리게). */
import { G, shut } from './core.js';
import { districts, districtAt, D, ROAD, STEP, BLOCK, NB, HZ, HS, COLS, ROWS } from './world.js';
import { P } from './game.js';

const NEAR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const RANGE = 78;          // 가운데에서 가장자리까지 몇 m를 보여 주나
let cv = null, cx = null, px = 0, acc = 1, size = 0;

function fit() {
  const css = cv.clientWidth || 150, dpr = Math.min(2, window.devicePixelRatio || 1), s = Math.round(css * dpr);
  if (s !== size) { size = s; cv.width = cv.height = s; }
  px = size / 2 / RANGE;
}
function draw() {
  fit(); const c = cx, h = size / 2, car = P.car, x0 = car ? car.x : P.x, z0 = car ? car.z : P.z, yaw = G.yaw || 0, fx = Math.sin(yaw), fz = Math.cos(yaw);
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, size, size);
  c.save(); c.beginPath(); c.arc(h, h, h - 1, 0, 6.2832); c.clip();
  c.fillStyle = '#0d0f14'; c.fillRect(0, 0, size, size);
  // 세상 좌표(x, z)를 그대로 그리면 되도록 변환을 건다: 가운데가 주인공, 화면 위가 보는 방향
  c.setTransform(-fz * px, -fx * px, fx * px, -fz * px, h, h); c.translate(-x0, -z0);
  const reach = RANGE * 1.42;
  for (const d of districts) {
    if (x0 < d.ox - reach || x0 > d.ox + D + reach || z0 < d.oz - reach || z0 > d.oz + D + reach) continue;
    c.fillStyle = '#4a5160'; c.fillRect(d.ox, d.oz, D, D);          // 길
    c.fillStyle = '#262b35';
    for (let bx = 0; bx < NB; bx++) for (let bz = 0; bz < NB; bz++) { if (bx >= HZ && bz >= HZ) continue; c.fillRect(d.ox + ROAD + bx * STEP, d.oz + ROAD + bz * STEP, BLOCK, BLOCK); }
    c.fillStyle = '#2c3a30'; c.fillRect(d.ox + ROAD + HZ * STEP, d.oz + ROAD + HZ * STEP, HS, HS);          // 전통 구역
    c.fillStyle = '#aeb4c2';
    for (const o of d.objs) { if (o.kind !== 'bld' || !o.alive) continue; if (Math.abs(o.x - x0) > reach || Math.abs(o.z - z0) > reach) continue; c.fillRect(o.x - o.hw, o.z - o.hd, o.hw * 2, o.hd * 2); }
    c.fillStyle = '#ffd23f';
    for (const t of d.towers) if (t.alive) c.fillRect(t.x - t.hw, t.z - t.hd, t.hw * 2, t.hd * 2);
    if (shut(d.i)) { c.fillStyle = 'rgba(8, 9, 12, .72)'; c.fillRect(d.ox, d.oz, D, D); }
  }
  // 점들은 화면 좌표로 찍는다 (크기가 축척과 상관없게)
  c.setTransform(1, 0, 0, 1, 0, 0);
  const u = size / 150, at = (x, z) => { const dx = x - x0, dz = z - z0; return [h + (-fz * dx + fx * dz) * px, h + (-fx * dx - fz * dz) * px]; };
  // 가장자리 밖에 있는 것은 테두리에 붙여 방향만 알려 준다
  const edge = p => { const dx = p[0] - h, dy = p[1] - h, l = Math.hypot(dx, dy), m = h - 7 * u; if (l > m) { p[0] = h + dx / l * m; p[1] = h + dy / l * m; return true; } return false; };
  const M = G.marks; for (let i = 0; i + 2 < M.length; i += 3) { const p = at(M[i], M[i + 1]); edge(p); c.strokeStyle = M[i + 2]; c.lineWidth = 2.2 * u; c.beginPath(); c.arc(p[0], p[1], 4.5 * u, 0, 6.2832); c.stroke(); }
  const foes = G.foes || [], blink = 0.6 + 0.4 * Math.sin(performance.now() / 110);
  for (const f of foes) {
    const o = f.o; if (!o || !o.alive) continue; const p = at(o.x, o.z), boss = f.T && f.T.boss, out = edge(p);
    if (!boss && out) continue;
    c.fillStyle = boss ? `rgba(255, 70, 60, ${blink})` : '#ff5a4d'; c.beginPath(); c.arc(p[0], p[1], (boss ? 6 : f.T && f.T.veh ? 3.2 : 2.2) * u, 0, 6.2832); c.fill();
    if (boss) { c.strokeStyle = '#fff'; c.lineWidth = 1.4 * u; c.stroke(); }
  }
  // 주인공: 가는 방향을 가리키는 화살
  const a = (car ? car.ry : P.h) - yaw; c.translate(h, h); c.rotate(-a);
  c.fillStyle = '#fff'; c.strokeStyle = '#11141a'; c.lineWidth = 1.6 * u; c.beginPath(); c.moveTo(0, -7.5 * u); c.lineTo(5.2 * u, 6 * u); c.lineTo(0, 3 * u); c.lineTo(-5.2 * u, 6 * u); c.closePath(); c.fill(); c.stroke();
  c.setTransform(1, 0, 0, 1, 0, 0); c.restore();
  // 붙어 있는 나라: 그 나라 한가운데가 있는 쪽 테두리에 이름을 적는다. 지도가 시점 따라 도니 이름도 같이 돈다
  const here = districtAt(x0, z0), dpr = size / (cv.clientWidth || 150), fs = Math.max((size / dpr < 90 ? 8.5 : 9.5) * dpr, 10 * u), rad = h - fs * 1.55;
  c.font = `800 ${fs}px system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  for (const [dc, dr] of NEAR) {
    const col = here.col + dc, row = here.row + dr; if (col < 0 || row < 0 || col >= COLS || row >= ROWS) continue;
    const n = districts[row * COLS + col], p = at(n.cx, n.cz), dx = p[0] - h, dy = p[1] - h, l = Math.hypot(dx, dy) || 1, tx = h + dx / l * rad, ty = h + dy / l * rad, off = shut(n.i);
    c.lineWidth = fs * 0.42; c.strokeStyle = 'rgba(10, 12, 16, .92)'; c.strokeText(n.c.name, tx, ty); c.fillStyle = off ? '#8a90a0' : '#fff'; c.fillText(n.c.name, tx, ty);
  }
}

export const Minimap = {
  init() { cv = document.getElementById('mini'); cx = cv && cv.getContext('2d'); },
  step(dt) {
    if (!cx) return; const hide = !!G.inside; if (cv.hidden !== hide) cv.hidden = hide; if (hide) return;
    acc += dt; if (acc < 1 / 30) return; acc = 0; draw();
  },
};
