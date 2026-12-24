import { THREE, G, MOBILE, STAT } from './core.js';
import { loadModels, loadPlayer } from './assets.js';
import { buildDefs } from './props.js';
import { buildWorld } from './world.js';
import { initFx, stepFx } from './fx.js';
import { initGame, step, redevelop, setTool, warp, P } from './game.js';
import { initInput, input, clearInput } from './input.js';
import { Save, cleanNick } from './save.js';
import { Shop, applyUpgrades } from './shop.js';
import { Travel } from './travel.js';
import { Rigs } from './rigs.js';
import { Gear } from './gear.js';
import { Skills } from './skills.js';
import { Weather } from './weather.js';
import { stepEvents, forceEvent } from './events.js';
import { Life } from './life.js';
import { Inside } from './inside.js';
import { Story } from './story.js';
import { Army } from './army.js';
import { Boss } from './boss.js';
import { Feats, titleOf } from './feats.js';
import { TA, board } from './ta.js';
import { Level } from './level.js';
import { districts, districtAt, spawnFree } from './world.js';
import { VEH } from './props.js';
import { hud } from './hud.js';
import { SFX } from './sfx.js';
import { Music } from './music.js';
import { Minimap } from './minimap.js';
import { initSky, HORIZON, SUN_DIR } from './sky.js';

const $ = id => document.getElementById(id);

async function boot() {
  const canvas = $('view'), wrap = $('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !MOBILE, powerPreference: 'high-performance' });
  const maxPR = Math.min(devicePixelRatio || 1, MOBILE ? 1.5 : 2); let pr = maxPR;
  renderer.setPixelRatio(pr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;       // 영화식 톤 매핑
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const FAR = MOBILE ? 175 : 240;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(HORIZON); scene.fog = new THREE.Fog(HORIZON, FAR * 0.32, FAR * 0.98);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.5, FAR);
  G.far = FAR; G.fogK = 1; const setView = v => { G.view = v; if (G.inside) return; scene.fog.near = FAR * 0.32 * v * G.fogK; scene.fog.far = FAR * 0.98 * v * (0.35 + 0.65 * G.fogK); };
  const hemi = new THREE.HemisphereLight(0xcfe6ff, 0xa89c8c, 2.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.9); sun.position.copy(SUN_DIR).multiplyScalar(150); scene.add(sun, sun.target);
  G.shadowRange = MOBILE ? 60 : 85; G.shadowsOn = true; G.sun = sun;
  sun.castShadow = true; sun.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048); sun.shadow.bias = -0.0006;
  Object.assign(sun.shadow.camera, { left: -G.shadowRange, right: G.shadowRange, top: G.shadowRange, bottom: -G.shadowRange, near: 1, far: 330 }); sun.shadow.camera.updateProjectionMatrix();
  const sky = initSky(scene, FAR);
  Object.assign(G, { scene, camera, renderer });
  const resize = () => { const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; G.baseFov = camera.fov = w < h ? 86 : 70; camera.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(wrap); resize();

  $('loadMsg').textContent = '도시 까는 중…';
  const [, gltf] = await Promise.all([loadModels('./assets/models.bin'), loadPlayer('./assets/player.glb')]);
  const hadSave = Save.init();                 // 이 브라우저에 남은 진행(동기). 재개발 차수는 도시를 깔 때 바로 반영한다.
  buildDefs(); buildWorld(scene, Save.S.gens); initFx(scene); hud.init(); initGame(gltf); initInput(canvas); Shop.init(); Life.init(scene); Inside.init(scene); Story.init(); Level.init(); Army.init(scene); Boss.init(scene); Rigs.init(scene); Gear.init(scene); Skills.init(); Feats.init(); TA.init(); Minimap.init(); Music.init(); Music.prepare(); Weather.init(scene, sky, hemi, sun, setView);
  // 건물 안에서는 하늘과 바다를 끄고, 방 밖을 어둠에 묻는다
  Inside.onEnv = on => { sky.grp.visible = !on; if (G.sea) G.sea.visible = !on; if (on) { scene.background.set(0x14121c); scene.fog.color.set(0x14121c); scene.fog.near = 34; scene.fog.far = 88; } else Weather.step(0, camera); };
  // 저장 묶음을 게임 상태로 옮긴다. 계정 저장소에서 더 진행된 기록이 오면 다시 불린다.
  const won = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 });
  const applySave = () => {
    const s = Save.S; G.money = s.wallet; G.total = s.total; G.razedN = s.razed; G.rebuiltN = s.rebuilt; applyUpgrades();
    if ((P.tool === 3 && !s.up.rocket) || (P.tool === 4 && !s.up.freeze) || (P.tool === 5 && !s.up.hole)) setTool(0);
    districts.forEach((d, i) => { const g = s.gens[i] | 0; if (d.gen !== g) redevelop(i, g, true); });
    Feats.load(); Story.load(); Travel.refresh(); Level.load(); Army.clear(); Skills.reset();
  };
  applySave();
  renderer.compile(scene, camera);

  let running = false, last = 0, acc = 0, frames = 0, slow = 0, fast = 0, hintT = 0;
  let cycleSound = () => {};
  const loop = now => {
    requestAnimationFrame(loop);
    const raw = (now - last) / 1000; last = now; const dt = Math.min(0.05, raw);
    let gdt = dt;                                   // 히트스톱과 슬로모션은 게임 시간만 늦춘다
    if (G.hitStop > 0) { G.hitStop -= raw; gdt = dt * 0.03; } else if (G.slow > 0) { G.slow -= raw; gdt = dt * 0.32; }
    const free = running && $('confirm').hidden && !Story.open && !G.ta && $('taEnd').hidden;          // 창을 열어도 되는 때
    if (input.shop) { input.shop = false; if (free && !Feats.open) Shop.toggle(); }
    if (input.feats) { input.feats = false; if (free && !Shop.open) Feats.toggle(); }
    if (input.mute) { input.mute = false; cycleSound(); }
    if (input.esc) { input.esc = false; Shop.show(false); Feats.show(false); }
    if (running && !G.paused) {
      G.time += gdt; step(gdt, dt); Inside.step(gdt); Life.step(gdt); Story.step(dt); Army.step(gdt); Boss.step(gdt); Rigs.step(); Gear.step(gdt); Skills.step(gdt); Level.step(dt); Weather.step(gdt, camera); Feats.step(dt); TA.step(gdt); if (!G.inside && !G.ta && !G.boss) stepEvents(gdt); stepFx(gdt, renderer.domElement.height, camera.fov); sky.update(camera, dt); Save.tick(dt);
      hintT -= dt; if (hintT <= 0) { hintT = 1; Shop.hint(); }
    }
    Music.step(!running ? 0 : G.boss || (G.ta && G.ta.t < 30) ? 3 : G.ta ? 2 : G.foes && G.foes.length ? 1 : 0, !running || G.paused || Story.open);
    if (running) Minimap.step(dt);
    const ov = window.__game.over; if (ov) { camera.position.set(ov[0], ov[1], ov[2]); camera.lookAt(ov[3], ov[4], ov[5]); scene.traverse(o => { if (o.isGroup) o.visible = true; }); }   // 점검용 시점
    renderer.render(scene, camera);
    // 프레임이 밀리면 해상도와 입자 수를 낮추고, 여유가 있으면 되돌린다
    acc += raw; frames++;
    if (acc >= 1) {
      const ms = acc / frames * 1000; acc = 0; frames = 0;
      if (ms > 21) { slow++; fast = 0; } else if (ms < 17.2) { fast++; slow = 0; } else slow = fast = 0;
      if (slow >= 2 && G.shadowsOn && !window.__keepShadows) { G.shadowsOn = false; sun.castShadow = false; slow = 0; }      // 버거우면 그림자부터 끈다
      else if (slow >= 2 && (pr > 0.6 || G.quality > 0.4)) { pr = Math.max(0.6, pr - 0.2); G.quality = Math.max(0.4, G.quality - 0.2); renderer.setPixelRatio(pr); resize(); slow = 0; }
      else if (slow >= 2 && G.view > 0.6) { setView(Math.max(0.6, G.view - 0.2)); slow = 0; }       // 그래도 버거우면 안개를 당겨 먼 블록을 덜 그린다 (그리기 호출이 줄어든다)
      else if (fast >= 6 && G.view < 1) { setView(Math.min(1, G.view + 0.1)); fast = 0; }
      else if (fast >= 6 && (pr < maxPR || G.quality < 1)) { pr = Math.min(maxPR, pr + 0.1); G.quality = Math.min(1, G.quality + 0.1); renderer.setPixelRatio(pr); resize(); fast = 0; }
      G.fpsMs = ms; G.calls = renderer.info.render.calls; G.tris = renderer.info.render.triangles;
    }
  };
  const dbg = { car: (name, x, z, ry = 0) => spawnFree(scene, districtAt(x, z).i, 'car', VEH[name], x, z, ry) };          // 점검용
  window.__game = { dbg, G, P, input, Save, Shop, districts, event: forceEvent, redevelop, setView, renderer, Travel, Life, Inside, Story, Army, Boss, Level, Weather, Skills, STAT, Feats, TA, Music, SFX };
  step(0.016); sky.update(camera, 0); requestAnimationFrame(t => { last = t; loop(t); });

  // ── 시작 카드: 처음이면 이름을 받고, 기록이 있으면 이어서 한다. 나라도 여기서 고른다.
  // 처음이면 프롤로그부터 보여 주고, 고른 곳 앞에 내려 준다.
  const begin = () => {
    SFX.init(); $('start').hidden = true;
    Story.intro(() => {
      Travel.go();
      if (Travel.sel === 0 && !Travel.old) { const t = districts[0].towers.find(t => t.alive && t.def.name === '보람없는병원'); if (t) warp(t.x, t.z + t.hd + 5.5, Math.PI, true); }          // 한국은 병원을 올려다보며 시작
    });
  };
  Story.onClose = () => { clearInput(); canvas.focus(); };
  Travel.init();
  Travel.onPick = (d, old, first) => { if (first) { $('hud').hidden = false; running = true; clearInput(); canvas.focus(); setTimeout(() => { if (!G.paused) Story.remind(); }, 3000); } hud.toast(d.c.name + (old ? ' 전통 구역' : ' ' + d.c.hood), old ? '문화재처럼 생겼지만 전부 세트장이다' : '도심 한복판'); };
  let weekOn = false;          // 주간 순위를 한 번이라도 읽었는가 (계정 저장소가 있을 때만)
  const card = () => {
    const s = Save.S, has = !!s.nick; $('signup').hidden = has; $('resume').hidden = !has;
    $('landPick').hidden = false; Travel.refresh();
    $('taInfo').textContent = TA.label(); $('week').hidden = !(has && weekOn);
    if (has) { $('whoNick').textContent = s.nick + (titleOf(s.fe.t) ? ' 「' + titleOf(s.fe.t) + '」' : ''); $('whoStat').textContent = `지갑 ₩${won.format(s.wallet)} · 누적 ₩${won.format(s.total)} · Lv ${G.lv || 1}${s.bw ? ' · 최고 수배 ' + s.bw + '단계' : ''}`; }
  };
  const STATE = {
    none: '이 환경에서는 저장이 안 된다. 창을 닫으면 진행이 사라진다.', local: '진행은 이 브라우저에 저장된다.', connecting: '계정 저장소 연결 중…',
    slow: '계정 저장소가 아직 답이 없다. 일단 이 브라우저에 저장한다.', cloud: '진행은 지금 로그인한 Claude 계정에 저장된다. 다른 기기에서 열어도 이어진다.',
    readonly: '보기 권한이라 계정에는 저장할 수 없다. 이 브라우저에만 저장한다.',
  };
  // 순위표는 계정 저장소가 붙은 곳에서만 있다. 없는 곳에서는 이름이 밖으로 나가지 않는다고 적는다.
  const ONLINE = { connecting: 1, slow: 1, cloud: 1, readonly: 1 };
  Save.onStatus(st => { $('saveState').textContent = STATE[st] || ''; $('joinNote').textContent = ONLINE[st] ? '비밀번호는 없다. 이름과 누적 피해액은 이 게임을 여는 사람들의 순위표에 보일 수 있다.' : '비밀번호는 없다. 이름과 진행은 이 브라우저에만 저장된다.'; });
  Save.onRanks(list => {
    const ol = $('rankList'); ol.textContent = '';
    for (const r of list) { const li = document.createElement('li'), b = document.createElement('b'), sp = document.createElement('span'); b.textContent = r.nick + (titleOf(r.tt) ? ' 「' + titleOf(r.tt) + '」' : ''); sp.textContent = '₩' + won.format(r.total) + (r.lv ? ' · Lv ' + r.lv : '') + (r.bw ? ' · 수배 ' + r.bw + '단계' : ''); li.append(b, sp); ol.append(li); }
    $('rank').hidden = !list.length;
  });
  Save.onWeek(list => { weekOn = true; board($('weekList'), list); $('week').hidden = !Save.S.nick; });
  Save.onSent = () => Save.loadWeek();
  // 3분 타임어택: 시작 화면에서 들어가고, 끝나면 시작 화면으로 돌아온다
  TA.onRestore = applySave;
  TA.onExit = () => { running = false; $('hud').hidden = true; $('start').hidden = false; card(); $('btnStart').focus(); };
  $('btnTA').addEventListener('click', () => { SFX.init(); $('start').hidden = true; $('hud').hidden = false; running = true; TA.start(); clearInput(); canvas.focus(); });
  Feats.onToggle = on => { if (!on) { clearInput(); canvas.focus(); } };
  $('loadMsg').hidden = true; card();
  if (hadSave) $('btnStart').focus();
  $('btnStart').addEventListener('click', begin);
  $('signup').addEventListener('submit', e => {
    e.preventDefault(); const nick = cleanNick($('nick').value);
    if (!nick) { $('nickErr').hidden = false; $('nick').focus(); return; }
    $('nickErr').hidden = true; Save.create(nick); applySave(); card(); begin();
  });
  const confirmBox = on => { $('confirm').hidden = !on; if (on) $('cfNo').focus(); else $('btnStart').focus(); };
  $('btnReset').addEventListener('click', () => confirmBox(true));
  $('cfNo').addEventListener('click', () => confirmBox(false));
  $('cfYes').addEventListener('click', () => { Save.reset(); applySave(); Save.commit(true); card(); confirmBox(false); });
  Save.connect(() => { if (G.ta) return;          // 타임어택 중이면 판이 끝날 때 되돌리면서 읽는다
    applySave(); card(); if (running) hud.toast('저장된 진행을 불러왔다', Save.S.nick + ' · 계정 저장소'); });
  addEventListener('pagehide', () => { if (Save.S.nick && running) Save.commit(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && Save.S.nick && running) Save.commit(true); });
  Shop.onToggle = on => { if (!on) { clearInput(); canvas.focus(); } };
  // 소리 단추는 세 단계로 돈다: 전부 켬 → 음악만 끔 → 전부 끔
  const soundChip = () => { const b = $('btnMute'); b.setAttribute('aria-pressed', String(SFX.muted)); b.textContent = !SFX.muted && !Music.on ? '음악 끔' : '소리'; b.setAttribute('aria-label', SFX.muted ? '소리 전부 꺼짐' : Music.on ? '소리 전부 켜짐' : '효과음만 켜짐'); };
  cycleSound = () => { SFX.init(); if (SFX.muted) { SFX.mute(false); Music.set(true); } else if (Music.on) Music.set(false); else SFX.mute(true); soundChip(); };
  $('btnMute').addEventListener('click', cycleSound); soundChip();
  document.addEventListener('visibilitychange', () => SFX.hush(document.hidden));
  $('btnHelp').addEventListener('click', () => { $('help').hidden = !$('help').hidden; });
}
const fail = e => { console.error(e); const m = $('loadMsg'); if (m) { m.hidden = false; m.textContent = '불러오기 실패: ' + (e && e.message || e); } };
const start = () => boot().catch(fail);
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start();
