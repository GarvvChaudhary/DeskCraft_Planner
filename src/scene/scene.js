import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildRoom, ANCHORS, HOME_VIEW, TOUR, shelfSlots, isNight } from './rooms.js';
import { buildCar, carPart, tickGhost } from './cars.js';
import { DECOR } from './decor.js';
import { state, on, dayStats, plannerStreak, tasksOn, emit } from '../store.js';
import { today, fmtDate } from '../utils.js';
import { modelById, PARTS } from '../data.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function createScene(container, { onCaption } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0d10);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studioEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = studioEnv;
  scene.environmentIntensity = 0.35;
  let roomEnv = null;

  const camera = new THREE.PerspectiveCamera(50, 1, 0.01, 200);
  camera.position.copy(HOME_VIEW.pos);
  /* ---------- post: MSAA render target -> bloom on emissives -> tone map ---------- */
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  // Soft, tight halo on light sources only: a high threshold keeps lit surfaces out of it.
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.32, 2.8);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.copy(HOME_VIEW.target);

  /* ---------- live monitor screen ---------- */
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 1024; screenCanvas.height = 440;
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
  screenMat.userData.keep = true;
  const SERIF = "'Fraunces Variable', Georgia, serif", MONO = "'IBM Plex Mono', ui-monospace, monospace", SANS = "'IBM Plex Sans', system-ui, sans-serif";
  function drawScreen() {
    const g = screenCanvas.getContext('2d'), W = 1024, H = 440;
    const gaming = state.settings.room === 'gaming', zen = state.settings.room === 'zen';
    const bg = gaming ? '#0d0b16' : zen ? '#efe9dd' : '#151412';
    const ink = zen ? '#1a1814' : '#f2eee6', ink2 = zen ? '#6b6457' : '#8d877b', rule = zen ? '#d8d0c1' : '#2d2a26';
    const accent = gaming ? '#ff3df2' : '#e2492f', done = zen ? '#2f5d50' : '#6fb39c';
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const d = today(), s = dayStats(d);
    g.fillStyle = ink2; g.font = `500 20px ${MONO}`; g.fillText(fmtDate(d, { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase(), 48, 58);
    g.fillStyle = ink; g.font = `400 54px ${SERIF}`;
    const hr = new Date().getHours(), part = hr < 12 ? 'morning' : hr < 18 ? 'afternoon' : 'evening';
    g.fillText(`Good ${part}${state.settings.name ? ', ' + state.settings.name : ''}.`, 48, 122);
    g.fillStyle = rule; g.fillRect(48, 146, 560, 2);
    // big ratio numeral
    g.textAlign = 'right'; g.fillStyle = ink; g.font = `300 150px ${SERIF}`;
    g.fillText(`${Math.round(s.ratio * 100)}`, W - 120, 230);
    g.font = `400 46px ${SERIF}`; g.fillText('%', W - 70, 230);
    g.font = `500 18px ${MONO}`; g.fillStyle = ink2; g.fillText(`${s.done} OF ${s.total} DONE`, W - 70, 266);
    g.textAlign = 'left';
    // threshold track
    const tx = 680, tw = W - 70 - tx, ty = 300;
    g.fillStyle = rule; g.fillRect(tx, ty, tw, 4);
    g.fillStyle = s.ratio >= state.settings.threshold ? done : accent; g.fillRect(tx, ty, tw * Math.min(1, s.ratio), 4);
    const fx = tx + tw * state.settings.threshold; g.fillStyle = ink; g.fillRect(fx - 1, ty - 14, 2, 30);
    g.font = `500 14px ${MONO}`; g.fillStyle = ink2; g.fillText('BUILD', fx - 22, ty + 36);
    // tasks
    const ts = tasksOn(d).slice().sort((a, b) => (a.done - b.done) || (a.start || '99').localeCompare(b.start || '99')).slice(0, 5);
    ts.forEach((t, i) => {
      const y = 196 + i * 44;
      g.strokeStyle = t.done ? done : ink2; g.lineWidth = 2; g.strokeRect(50, y - 20, 22, 22);
      if (t.done) { g.beginPath(); g.moveTo(54, y - 9); g.lineTo(60, y - 3); g.lineTo(69, y - 16); g.stroke(); }
      g.fillStyle = t.done ? ink2 : ink; g.font = `400 27px ${SANS}`;
      const title = t.title.length > 30 ? t.title.slice(0, 29) + '…' : t.title;
      g.fillText(title, 92, y);
      if (t.done) { const w = g.measureText(title).width; g.fillStyle = ink2; g.fillRect(92, y - 9, w, 2); }
    });
    g.fillStyle = rule; g.fillRect(48, H - 64, W - 96, 2);
    g.fillStyle = ink2; g.font = `500 18px ${MONO}`;
    g.fillText(`CREDITS ${state.credits}`, 48, H - 30);
    g.fillText(`STREAK ${plannerStreak()}D`, 260, H - 30);
    g.fillStyle = accent; g.fillText('DESKCRAFT', W - 160, H - 30);
    screenTex.needsUpdate = true;
  }
  document.fonts?.ready.then(() => drawScreen());

  /* ---------- room / decor / cars ---------- */
  let room = null;
  const world = new THREE.Group(); scene.add(world);
  const decorGroup = new THREE.Group(); world.add(decorGroup);
  const shelfGroup = new THREE.Group(); world.add(shelfGroup);
  const turntable = new THREE.Group(); turntable.position.copy(ANCHORS.buildPad); world.add(turntable);
  let car = null;
  const anims = [];

  function loadRoom() {
    if (room) { world.remove(room.group); disposeTree(room.group); }
    const night = isNight(state.settings.light);
    room = buildRoom(state.settings.room, screenMat, { night });
    world.add(room.group);
    const gaming = state.settings.room === 'gaming';
    renderer.toneMappingExposure = gaming ? 1.05 : night ? 0.9 : 1.0;
    bloom.strength = gaming ? 0.42 : night ? 0.26 : 0.12;
    drawScreen();
    captureReflections();
  }
  // Render the room itself into an environment map so glossy paint, glass
  // and chrome reflect the actual room rather than a generic studio.
  function captureReflections() {
    const prevEnv = scene.environment, cars = [turntable.visible, shelfGroup.visible];
    turntable.visible = shelfGroup.visible = false;
    scene.environment = studioEnv; scene.environmentIntensity = 0.25;
    const target = pmrem.fromScene(scene, 0.02, 0.05, 20, { size: 256, position: new THREE.Vector3(0.2, 1.2, -1.3) });
    turntable.visible = cars[0]; shelfGroup.visible = cars[1];
    roomEnv?.dispose(); roomEnv = target;
    scene.environment = target.texture; scene.environmentIntensity = 0.85;
    void prevEnv;
  }
  function loadDecor() {
    decorGroup.clear();
    for (const d of DECOR) {
      if (!state.decor.placed.includes(d.id)) continue;
      const o = d.build(); o.position.set(...d.pos); o.userData.decor = d; decorGroup.add(o);
    }
  }
  function loadShelf() {
    shelfGroup.clear();
    const slots = shelfSlots();
    const list = state.garage.completed.slice(-slots.length);
    list.forEach((c, i) => {
      const m = buildCar(c.modelId, PARTS.map((p) => p.id), c.color, { ghost: false });
      m.position.copy(slots[i]); m.rotation.y = -0.35;
      m.userData.info = `${modelById(c.modelId).name} · finished ${fmtDate(c.doneAt, { month: 'short', day: 'numeric', year: 'numeric' })}`;
      shelfGroup.add(m);
    });
  }
  function loadCar(animatePart) {
    if (car) { turntable.remove(car); }
    const cur = state.garage.current;
    car = buildCar(cur.modelId, cur.parts, cur.color);
    car.userData.info = `${modelById(cur.modelId).name} — ${cur.parts.length}/${PARTS.length} parts built`;
    turntable.add(car);
    if (animatePart) {
      const p = carPart(car, animatePart);
      if (p) {
        const end = p.position.clone();
        p.position.y += 6; p.scale.setScalar(0.3);
        anims.push({ t: 0, dur: 1.1, step: (k) => { const e = ease(k); p.position.y = end.y + (1 - e) * 6; p.scale.setScalar(0.3 + 0.7 * e); } });
        sparkle();
      }
    }
  }
  function sparkle() {
    const n = 80, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { vel.push(new THREE.Vector3((Math.random() - 0.5) * 0.6, Math.random() * 0.7 + 0.2, (Math.random() - 0.5) * 0.6)); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0x9fd8ff, size: 0.012, transparent: true, depthWrite: false });
    const pts = new THREE.Points(geo, mat); pts.position.copy(ANCHORS.buildPad); pts.position.y += 0.05; world.add(pts);
    anims.push({ t: 0, dur: 1.4, step: (k) => {
      for (let i = 0; i < n; i++) { pos[i * 3] = vel[i].x * k * 0.5; pos[i * 3 + 1] = vel[i].y * k * 0.5 - 0.4 * k * k; pos[i * 3 + 2] = vel[i].z * k * 0.5; }
      geo.attributes.position.needsUpdate = true; mat.opacity = 1 - k;
      if (k >= 1) { world.remove(pts); geo.dispose(); mat.dispose(); }
    } });
  }

  /* ---------- 360° panorama ---------- */
  let pano = null;
  function setPanorama(url) {
    if (pano) { scene.remove(pano); pano.geometry.dispose(); pano.material.map?.dispose(); pano.material.dispose(); pano = null; }
    world.visible = true;
    if (!url) return;
    new THREE.TextureLoader().load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      const geo = new THREE.SphereGeometry(50, 64, 40); geo.scale(-1, 1, 1);
      pano = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
      pano.position.copy(camera.position);
      scene.add(pano); world.visible = false;
    });
  }

  /* ---------- camera modes ---------- */
  let mode = 'orbit';
  let fly = null;
  let tour = null;
  function flyTo(pos, target, dur = 1.3, done) {
    fly = { t: 0, dur, p0: camera.position.clone(), t0: controls.target.clone(), p1: pos.clone(), t1: target.clone(), done };
  }
  function applyOrbitLimits() {
    Object.assign(controls, { enableZoom: true, enablePan: true, rotateSpeed: 0.8, minDistance: 0.25, maxDistance: 3.6, autoRotate: false, enabled: true });
    controls.maxPolarAngle = Math.PI * 0.62;
  }
  applyOrbitLimits();
  function setMode(m) {
    tour = null; onCaption?.('');
    if (m !== '360') setPanorama(null);
    mode = m;
    if (m === 'orbit') { applyOrbitLimits(); flyTo(HOME_VIEW.pos, HOME_VIEW.target); }
    if (m === 'car') { applyOrbitLimits(); flyTo(new THREE.Vector3(1.0, 1.02, -1.45), ANCHORS.buildPad.clone().add(new THREE.Vector3(0, 0.05, 0))); }
    if (m === 'shelf') { applyOrbitLimits(); flyTo(new THREE.Vector3(0.15, 1.78, -0.75), new THREE.Vector3(0, 1.66, -2.4)); }
    if (m === '360') {
      const c = ANCHORS.center;
      flyTo(c, c.clone().add(new THREE.Vector3(0, -0.001, -0.01)), 1.2, () => {
        Object.assign(controls, { enableZoom: false, enablePan: false, rotateSpeed: -0.35, minDistance: 0.0001, maxDistance: 0.02 });
        controls.maxPolarAngle = Math.PI * 0.95;
      });
    }
    if (m === 'tour') {
      controls.enabled = false;
      tour = { i: 0 };
      const next = () => {
        if (!tour) return;
        const wp = TOUR[tour.i++];
        if (!wp) { tour = null; mode = 'orbit'; applyOrbitLimits(); onCaption?.(''); emit('tour-end'); return; }
        onCaption?.(wp.caption);
        flyTo(wp.pos, wp.target, 2.6, () => setTimeout(next, wp.caption ? 1400 : 0));
      };
      next();
    }
  }
  function setAutoRotate(v) { controls.autoRotate = v; controls.autoRotateSpeed = mode === '360' ? -0.6 : 0.8; }

  /* ---------- picking ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let downAt = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects([turntable, shelfGroup, decorGroup, room.group], true)[0];
    if (!hit) return;
    let o = hit.object;
    while (o && !o.userData.info && !o.userData.decor && o.name !== 'screen') o = o.parent;
    if (!o) return;
    if (o.name === 'screen') emit('nav', 'today');
    else if (o.userData.decor) emit('toast', { text: o.userData.decor.name });
    else if (o.parent === turntable) emit('nav', 'garage');
    else emit('toast', { text: o.userData.info });
  });

  /* ---------- loop ---------- */
  const clock = new THREE.Clock();
  let lastW = 0, lastH = 0;
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h || (w === lastW && h === lastH)) return;
    lastW = w; lastH = h;
    // portrait screens need a wider lens to keep the desk and build pad in frame
    camera.fov = w / h < 0.8 ? 72 : w / h < 1.2 ? 60 : 50;
    renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container); resize();

  const loop = () => {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (fly) {
      fly.t += dt / fly.dur; const k = ease(Math.min(fly.t, 1));
      camera.position.lerpVectors(fly.p0, fly.p1, k); controls.target.lerpVectors(fly.t0, fly.t1, k);
      if (fly.t >= 1) { const d = fly.done; fly = null; d?.(); }
    }
    for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; a.t += dt / a.dur; a.step(Math.min(a.t, 1)); if (a.t >= 1) anims.splice(i, 1); }
    turntable.rotation.y += dt * 0.35;
    room?.update(t);
    tickGhost(t);
    decorGroup.traverse((o) => { o.userData.tick?.(t); if (o.name === 'spin') o.rotation.y += dt * 0.4; });
    if (pano) pano.position.copy(camera.position);
    controls.update();
    // keep the camera inside the room walls
    if (!fly && mode !== '360') {
      const c = camera.position;
      c.x = Math.max(-2.85, Math.min(2.85, c.x)); c.y = Math.max(0.25, Math.min(2.8, c.y)); c.z = Math.max(-2.2, Math.min(2.35, c.z));
    }
    composer.render(dt);
  };
  renderer.setAnimationLoop(loop);
  let active = true;
  function setActive(v) { if (v === active) return; active = v; clock.getDelta(); renderer.setAnimationLoop(v ? loop : null); if (v) resize(); }

  /* ---------- wiring ---------- */
  loadRoom(); loadDecor(); loadShelf(); loadCar();
  on('change', drawScreen);
  on('room', loadRoom);
  // swap day/night lighting when the clock crosses 6:00 or 18:00
  setInterval(() => { if (room && state.settings.light === 'auto' && isNight('auto') !== room.night) loadRoom(); }, 60000);
  on('decor', loadDecor);
  on('car-reset', () => loadCar());
  on('part-built', ({ partId }) => { loadCar(partId); if (mode === 'orbit') setMode('car'); });
  on('car-complete', () => { loadShelf(); loadCar(); setMode('shelf'); });
  on('reload', () => { loadRoom(); loadDecor(); loadShelf(); loadCar(); });

  return { setMode, setAutoRotate, setPanorama, setActive, getMode: () => mode, isNight: () => room?.night };
}

function disposeTree(obj) {
  obj.traverse((o) => {
    o.geometry?.dispose();
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    ms.forEach((m) => { if (m.userData.keep) return; m.map?.dispose(); m.dispose(); });
  });
}
