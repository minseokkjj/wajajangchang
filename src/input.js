// 키보드, 마우스, 터치를 한 가지 상태로 모은다.
export const input = { mx: 0, my: 0, act: false, look: 0, enter: false, cycle: false, tool: -1, air: false, mute: false, any: false, view: 0, jumpT: 0, space: false, shop: false, dash: false, rage: false, kb: false, kseq: 0 };
const keys = new Set();
let actKey = false, actMouse = false, actBtn = false, jumpBtn = false;
let lastKc = 4, joyId = -1, joyX = 0, joyY = 0, lookId = -1, lookX = 0, jx = 0, jy = 0;

function refresh() {
  let x = 0, y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
  if (x || y) { const l = Math.hypot(x, y); input.mx = x / l; input.my = y / l; } else { input.mx = jx; input.my = jy; }
  const kc = (x + 1) * 3 + y + 1; input.kb = !!(x || y); if (kc !== lastKc) { lastKc = kc; input.kseq++; }          // 방향키 조합이 바뀔 때마다 번호를 올린다 (걷는 방향을 그때 화면 기준으로 다시 잡는다)
  input.act = actKey || actMouse || actBtn; input.space = keys.has('Space') || jumpBtn;
}
// 상점이나 창을 닫고 돌아올 때 눌려 있던 입력을 턴다
export function clearInput() { keys.clear(); actKey = actMouse = actBtn = jumpBtn = false; input.jumpT = 0; input.enter = input.cycle = input.air = input.dash = input.rage = false; input.tool = -1; refresh(); }

export function initInput(canvas) {
  addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (e.code === 'KeyB' && !e.repeat) { input.shop = true; return; }
    if (e.code === 'KeyT' && !e.repeat) { input.feats = true; return; }
    if (e.code === 'Escape') { input.esc = true; return; }
    if (document.body.classList.contains('modal-open')) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return; keys.add(e.code); input.any = true;
    if (e.code === 'Space') input.jumpT = 0.16;
    else if (e.code === 'KeyJ' || e.code === 'KeyK') actKey = true;
    else if (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Enter') input.enter = true;
    else if (e.code === 'KeyQ' || e.code === 'Tab') { input.cycle = true; e.preventDefault(); }
    else if (e.code === 'Digit1') input.tool = 0; else if (e.code === 'Digit2') input.tool = 1; else if (e.code === 'Digit3') input.tool = 2; else if (e.code === 'Digit4') input.tool = 3; else if (e.code === 'Digit5') input.tool = 4; else if (e.code === 'Digit6') input.tool = 5;
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.dash = true; else if (e.code === 'KeyG') input.rage = true;
    else if (e.code === 'KeyR') input.air = true; else if (e.code === 'KeyM') input.mute = true; else if (e.code === 'KeyV') input.view = 1;
    refresh();
  });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'KeyJ' || e.code === 'KeyK') actKey = false; refresh(); });
  addEventListener('blur', () => { keys.clear(); actKey = actMouse = actBtn = jumpBtn = false; jx = jy = 0; joyId = lookId = -1; refresh(); });

  canvas.addEventListener('pointerdown', e => {
    input.any = true;
    if (e.pointerType === 'mouse') { if (e.button === 0) actMouse = true; canvas.setPointerCapture(e.pointerId); refresh(); return; }
    const r = canvas.getBoundingClientRect();
    if (e.clientX - r.left < r.width * 0.5 && joyId < 0) { joyId = e.pointerId; joyX = e.clientX; joyY = e.clientY; showJoy(true, joyX, joyY, 0, 0); }
    else if (lookId < 0) { lookId = e.pointerId; lookX = e.clientX; }
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { if (e.buttons) input.look += e.movementX; return; }
    if (e.pointerId === joyId) {
      let dx = e.clientX - joyX, dy = e.clientY - joyY; const l = Math.hypot(dx, dy), R = 56;
      if (l > R) { dx *= R / l; dy *= R / l; } jx = dx / R; jy = -dy / R; if (Math.hypot(jx, jy) < 0.15) jx = jy = 0;
      showJoy(true, joyX, joyY, dx, dy); refresh();
    } else if (e.pointerId === lookId) { input.look += (e.clientX - lookX) * 1.6; lookX = e.clientX; }
  });
  const up = e => {
    if (e.pointerType === 'mouse') { actMouse = false; refresh(); return; }
    if (e.pointerId === joyId) { joyId = -1; jx = jy = 0; showJoy(false); refresh(); } else if (e.pointerId === lookId) lookId = -1;
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); input.view = e.deltaY > 0 ? 2 : -2; }, { passive: false });

  const hold = (id, on, off) => { const b = document.getElementById(id); if (!b) return; b.addEventListener('pointerdown', e => { e.preventDefault(); input.any = true; on(); refresh(); }); const o = () => { off && off(); refresh(); }; b.addEventListener('pointerup', o); b.addEventListener('pointercancel', o); b.addEventListener('pointerleave', o); };
  hold('btnAct', () => { actBtn = true; }, () => { actBtn = false; });
  hold('btnJump', () => { jumpBtn = true; input.jumpT = 0.16; }, () => { jumpBtn = false; });
  hold('btnEnter', () => { input.enter = true; });
  hold('btnTool', () => { input.cycle = true; });
  hold('btnAir', () => { input.air = true; });
  hold('btnDash', () => { input.dash = true; }); hold('btnRage', () => { input.rage = true; });
  hold('btnView', () => { input.view = 1; });
  document.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => { input.tool = +b.dataset.tool; input.any = true; }));
}

let joyEl = null, knobEl = null;
function showJoy(on, x = 0, y = 0, dx = 0, dy = 0) {
  if (!joyEl) { joyEl = document.getElementById('joy'); knobEl = document.getElementById('knob'); }
  if (!joyEl) return; joyEl.hidden = !on;
  if (on) { const r = joyEl.parentElement.getBoundingClientRect(); joyEl.style.transform = `translate(${x - r.left - 56}px,${y - r.top - 56}px)`; knobEl.style.transform = `translate(${dx}px,${dy}px)`; }
}
