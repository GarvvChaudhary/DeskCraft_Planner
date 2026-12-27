import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildRoom, ANCHORS, HOME_VIEW, TOUR, shelfSlots } from './rooms.js';
import { buildCar, carPart } from './cars.js';
import { DECOR } from './decor.js';
import { state, on, dayStats, plannerStreak, tasksOn, emit } from '../store.js';
import { today, fmtDate } from '../utils.js';
import { modelById, PARTS } from '../data.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function createScene(container, { onCaption } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0d10);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;

  const camera = new THREE.PerspectiveCamera(50, 1, 0.01, 200);
  camera.position.copy(HOME_VIEW.pos);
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
  function drawScreen() {
    const g = screenCanvas.getContext('2d'), W = 1024, H = 440;
    const gaming = state.settings.room === 'gaming';
    g.fillStyle = gaming ? '#0b0a14' : '#11141a'; g.fillRect(0, 0, W, H);
    const d = today(), s = dayStats(d);
    g.fillStyle = '#8b93a3'; g.font = '600 26px system-ui'; g.fillText(fmtDate(d).toUpperCase(), 40, 56);
    g.fillStyle = '#fff'; g.font = '700 44px system-ui'; g.fillText(`Hi${state.settings.name ? ', ' + state.settings.name : ''} 👋`, 40, 112);
    // progress ring
    const cx = 860, cy = 220, r = 120;
    g.lineWidth = 26; g.strokeStyle = '#262b36'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = s.ratio >= state.settings.threshold ? '#0aac23' : '#338ced'; g.lineCap = 'round';
    g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.ratio); g.stroke();
    g.fillStyle = '#fff'; g.font = '800 64px system-ui'; g.textAlign = 'center'; g.fillText(`${Math.round(s.ratio * 100)}%`, cx, cy + 22);
    g.font = '500 22px system-ui'; g.fillStyle = '#8b93a3'; g.fillText(`${s.done}/${s.total} tasks`, cx, cy + 58); g.textAlign = 'left';
    // tasks
    const ts = tasksOn(d).slice().sort((a, b) => (a.done - b.done) || (a.start || '99').localeCompare(b.start || '99')).slice(0, 5);
    g.font = '500 28px system-ui';
    ts.forEach((t, i) => {
      const y = 175 + i * 46;
      g.fillStyle = t.done ? '#0aac23' : '#3a4150'; g.fillRect(40, y - 22, 26, 26);
      g.fillStyle = t.done ? '#6b7280' : '#e5e7eb';
      g.fillText((t.title.length > 34 ? t.title.slice(0, 33) + '…' : t.title), 84, y);
    });
    g.fillStyle = '#d28e05'; g.font = '700 26px system-ui';
    g.fillText(`🪙 ${state.credits}   🔥 ${plannerStreak()} day streak`, 40, H - 26);
    screenTex.needsUpdate = true;
  }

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
    room = buildRoom(state.settings.room, screenMat);
    world.add(room.group);
    drawScreen();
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
    else if (o.userData.decor) emit('toast', { text: `${o.userData.decor.icon} ${o.userData.decor.name}` });
    else if (o.parent === turntable) emit('nav', 'garage');
    else emit('toast', { text: `🏁 ${o.userData.info}` });
  });

  /* ---------- loop ---------- */
  const clock = new THREE.Clock();
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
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
    decorGroup.traverse((o) => { o.userData.tick?.(t); if (o.name === 'spin') o.rotation.y += dt * 0.4; });
    if (pano) pano.position.copy(camera.position);
    controls.update();
    renderer.render(scene, camera);
  };
  renderer.setAnimationLoop(loop);
  let active = true;
  function setActive(v) { if (v === active) return; active = v; clock.getDelta(); renderer.setAnimationLoop(v ? loop : null); if (v) resize(); }

  /* ---------- wiring ---------- */
  loadRoom(); loadDecor(); loadShelf(); loadCar();
  on('change', drawScreen);
  on('room', loadRoom);
  on('decor', loadDecor);
  on('car-reset', () => loadCar());
  on('part-built', ({ partId }) => { loadCar(partId); if (mode === 'orbit') setMode('car'); });
  on('car-complete', () => { loadShelf(); loadCar(); setMode('shelf'); });
  on('reload', () => { loadRoom(); loadDecor(); loadShelf(); loadCar(); });

  return { setMode, setAutoRotate, setPanorama, setActive, getMode: () => mode };
}

function disposeTree(obj) {
  obj.traverse((o) => {
    o.geometry?.dispose();
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    ms.forEach((m) => { if (m.userData.keep) return; m.map?.dispose(); m.dispose(); });
  });
}
