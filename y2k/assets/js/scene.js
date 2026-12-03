// Three.js robot showcase: one click-driven viewer with three views (build, price, logo).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildRobotAsync, poseRobot } from '../../../assets/js/robot-model.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const isMobileLayout = () => matchMedia('(max-width: 760px)').matches;

function makeRenderer(canvas, maxDpr) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new RoomEnvironment();
  scene.environment = pmrem.fromScene(env, 0.04).texture;
  scene.environmentIntensity = 0.8; // a little less fill than the default, so the key light shapes the metal
  env.dispose();
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(1.6, 4.2, 2.4);
  // Rims tuned for the charcoal page: a cool-neutral edge light and a blue kicker that echoes the page accent.
  const rim = new THREE.DirectionalLight(0xd6e0f5, 2.3);
  rim.position.set(-3, 2.5, -3.5);
  const rim2 = new THREE.DirectionalLight(0x6f9dff, 1.2);
  rim2.position.set(3.5, 1.5, -2.5);
  scene.add(key, rim, rim2);
  return { renderer, scene };
}

function contactShadow(size = 1.9) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grd.addColorStop(0, 'rgba(0,0,0,0.75)');
  grd.addColorStop(0.45, 'rgba(0,0,0,0.35)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  return m;
}

// Turntable datum ring under the robot, drawn like the page's drafting geometry (blue, like the page
// accent): an outer ring with a tick every 5° (longer every 30°), a dashed inner ring and two dash-dot
// centre lines. No text. Its opacity follows the view's `glow`.
function datumRing(maxAnisotropy = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const C = 256, R = 236;
  g.strokeStyle = 'rgba(106,165,255,0.55)';
  g.lineWidth = 2;
  g.beginPath(); g.arc(C, C, R, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 1.5;
  for (let i = 0; i < 72; i++) {
    const a = i / 72 * Math.PI * 2, len = i % 6 ? 10 : 22;
    g.beginPath();
    g.moveTo(C + Math.cos(a) * R, C + Math.sin(a) * R);
    g.lineTo(C + Math.cos(a) * (R - len), C + Math.sin(a) * (R - len));
    g.stroke();
  }
  g.setLineDash([6, 6]);
  g.beginPath(); g.arc(C, C, 200, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(106,165,255,0.35)';
  g.lineWidth = 1.5;
  g.setLineDash([32, 8, 6, 8]);
  g.beginPath(); g.moveTo(C - R, C); g.lineTo(C + R, C); g.moveTo(C, C - R); g.lineTo(C, C + R); g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = Math.min(8, maxAnisotropy); // seen at a low angle: keep the thin lines from smearing
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.001;
  return m;
}

// ------------------------------------------------------------------ custom GLB

async function loadCustomRobot(url) {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js'),
  ]);
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const s = 1.2 / Math.max(size.y, size.x * 1.1, size.z * 1.1);
  model.scale.setScalar(s);
  model.position.set(-center.x * s, -box.min.y * s, -center.z * s);
  const root = new THREE.Group();
  root.add(model);
  root.updateMatrixWorld(true);
  const pieces = [];
  const mid = new THREE.Vector3(0, 0.45, 0);
  model.traverse((o) => {
    if (!o.isMesh) return;
    const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    pieces.push({ o, base: o.position.clone(), dir: c.sub(mid).multiplyScalar(0.6 / s) });
  });
  return {
    root, anchors: {}, custom: true,
    pose(st) {
      const ex = st.explode || 0;
      root.position.y = ex * 0.2;
      pieces.forEach((p) => p.o.position.copy(p.base).addScaledVector(p.dir, ex));
    },
  };
}

// ------------------------------------------------------------------ shader warm-up

async function warmUp(renderer, scene, camera, idle) {
  camera.position.set(3, 1.6, 3);
  camera.lookAt(0, 0.6, 0);
  camera.updateMatrixWorld();
  if (renderer.extensions.has('KHR_parallel_shader_compile')) {
    try { await renderer.compileAsync(scene, camera); return; } catch (e) { /* fall back to batches */ }
  }
  const meshes = [];
  scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const was = meshes.map((m) => m.visible);
  const mats = [...new Set(meshes.map((m) => m.material))];
  // a tiny viewport: the programs are what we are after, not the pixels
  const vp = renderer.getViewport(new THREE.Vector4());
  renderer.setViewport(0, 0, 8, 8);
  for (let i = 0; i < mats.length; i += 4) {
    const allowed = new Set(mats.slice(0, i + 4));
    meshes.forEach((m, k) => { m.visible = was[k] && allowed.has(m.material); });
    renderer.render(scene, camera);
    await idle();
  }
  meshes.forEach((m, k) => { m.visible = was[k]; });
  renderer.setViewport(vp);
}

// ------------------------------------------------------------------ showcase

// One entry per tab. Every field is numeric so views can be blended.
//   az/el/dist: camera orbit (dist on desktop, md on phones); tx/ty/tz: look-at target
//   elevator/cycle/intake/explode/xray/lift: mechanism pose; hot: price-tag opacity
//   glow: datum ring opacity; sway: idle camera sway (rad); spin: roller speed
//   cycle: amplitude of the slow elevator cycle (elevator travel = elevator .. elevator + 2 * cycle)
const VIEWS = {
  build: { az: 0.85, el: 0.2, dist: 4.1, md: 4.6, tx: 0, ty: 0.68, tz: 0, elevator: 0.15, cycle: 0.16, intake: 1, explode: 0, xray: 0, lift: 0, hot: 0, glow: 0.45, sway: 0.25, spin: 1 },
  price: { az: 0.78, el: 0.32, dist: 5.2, md: 6.6, tx: 0, ty: 0.95, tz: 0, elevator: 0, cycle: 0, intake: 1, explode: 1, xray: 0, lift: 0, hot: 1, glow: 0, sway: 0.1, spin: 0 },
  // the elevator is raised so the end effector clears the sponsor panel
  logo: { az: -1.4, el: 0.08, dist: 1.6, md: 1.2, tx: -0.2, ty: 0.55, tz: -0.18, elevator: 0.62, cycle: 0, intake: 0, explode: 0, xray: 0, lift: 0, hot: 0, glow: 0, sway: 0.18, spin: 0 },
};
// Aspect ratio of the view each distance was tuned for; narrower views pull the camera back.
const REF_ASPECT = { desktop: 1.05, mobile: 0.76 };
const FOV = 30;
const TWEEN_MS = 900;
const GAP = 18, PAD = 8; // GAP = .hotspot__tag margin in main.css
// Top and bottom insets for the price tags, so they clear the view's corner labels (cad.css). On phones the
// bottom-left note can take two lines beside the "drag to rotate" hint, so the bottom inset is larger there.
const PAD_T = { desktop: 44, mobile: 40 }, PAD_B = { desktop: 44, mobile: 48 };
// The one-shot assembly intro: how far apart the parts start (in `explode` units) and how long they take.
const INTRO_EXPLODE = 0.35, INTRO_MS = 1100;
// The entry scrub: as the viewport rises into view the parts converge with the scroll and the camera
// swings this far (about 20°) into its datum view; once the whole viewport is on screen it latches.
const ENTER_SWING = 0.35; // rad
// The idle motion (camera sway, elevator cycle, spinning rollers) starts easing out this long after the
// last interaction (a drag, a tab, the section coming into view) and is at rest by about 5 s, so nothing
// moves on its own for longer (WCAG 2.2.2). The next interaction wakes it.
const IDLE_MS = 3500;

// Where the sponsor panel is and how big it is, if the model exposes it.
function panelInfo(robot) {
  const a = robot.anchors?.panel;
  if (!a) return null;
  robot.root.updateMatrixWorld(true);
  const center = a.getWorldPosition(new THREE.Vector3());
  const mesh = a.isMesh ? a : a.parent?.isMesh ? a.parent : null;
  let h = 0.44, w = 0.33;
  if (mesh) {
    const size = new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3());
    if (size.y > 0.1 && size.y < 1) { h = size.y; w = Math.max(size.x, size.z); }
  }
  return { center, w, h };
}

export async function initShowcase(opts) {
  const { canvas, wrap, hotspotLayer, hotspots, onHotspot, sponsors, modelUrl } = opts;
  let reducedMotion = !!opts.reducedMotion; // can change while the page is open (setReducedMotion)
  let wokeAt = performance.now(), idleAmp = 1, last0 = 0; // idle motion: last wake-up, strength (0..1), last frame
  const wake = () => { wokeAt = performance.now(); };
  const section = opts.section || wrap;
  const mobile = () => isMobileLayout();
  // Spread the set-up over idle slices of the main thread, so scrolling nearby stays smooth.
  const idle = () => new Promise((res) => (window.requestIdleCallback ? requestIdleCallback(() => res(), { timeout: 300 }) : setTimeout(res, 16)));
  // Each finished build stage is reported (opts.onStage: the page's "regenerating" status line).
  const stage = (id) => opts.onStage?.(id);
  const step = (id) => { if (id) stage(id); return idle(); };
  const { renderer, scene } = makeRenderer(canvas, mobile() ? 1.5 : 2);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 50);
  await idle();

  let robot = null, pose = null;
  if (modelUrl) {
    try {
      robot = await loadCustomRobot(modelUrl);
      pose = (st) => robot.pose(st);
      stage('model');
    } catch (e) {
      console.warn('Custom robot model failed to load, using the built-in one.', e);
    }
  }
  if (!robot) {
    robot = await buildRobotAsync({ sponsors, detail: mobile() ? 'low' : 'high', maxAnisotropy: renderer.capabilities.getMaxAnisotropy() }, step);
    pose = (st, dt) => poseRobot(robot, st, dt);
    stage('intake'); // the last sub-assembly, built after the final pause
  }
  scene.add(robot.root);
  const shadow = contactShadow();
  const ring = datumRing(renderer.capabilities.getMaxAnisotropy());
  scene.add(shadow, ring);

  // Frame the sponsor panel from the model itself when it says where the panel is:
  // about half the view height on desktop; on phones as large as fits, so the names stay legible.
  const views = Object.fromEntries(Object.entries(VIEWS).map(([k, v]) => [k, { ...v }]));
  // A custom model has no sponsor panel: the logo tab shows the whole robot (the page draws the panel in 2D).
  if (robot.custom) Object.assign(views.logo, { ...views.build, xray: 0, lift: 0, cycle: 0, glow: 0, spin: 0 });
  else {
    pose({ ...views.logo }, 0);
    const info = panelInfo(robot);
    if (info) {
      const span = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      Object.assign(views.logo, {
        tx: info.center.x, ty: info.center.y, tz: info.center.z,
        dist: info.h / (0.52 * span),
        md: Math.max(info.h / (0.7 * span), info.w / (0.8 * span * REF_ASPECT.mobile)),
      });
    }
  }

  // Price-tag DOM. A tag click scrolls the page away, so rendering pauses briefly to keep that scroll smooth.
  // Each tag carries its bill-of-materials balloon (`ref`: an item number, or a sheet like "07.2") and a
  // leader from the part's dot to the tag's near edge.
  let holdUntil = 0;
  // Labels are { en, zh }; the page language is 'en' or 'zh-Hant'.
  const langKey = (l) => (/^zh/i.test(l || '') ? 'zh' : 'en');
  let lang = langKey(opts.lang);
  const spots = (robot.custom ? [] : hotspots).map((h) => {
    const el = document.createElement('div');
    el.className = 'hotspot';
    el.innerHTML = '<i class="hotspot__lead" aria-hidden="true"></i><i class="hotspot__dot"></i><button class="hotspot__tag" type="button" tabindex="-1"><span class="balloon" aria-hidden="true"></span><span class="hotspot__text"><b></b><span></span></span></button>';
    // detail 0: activated from the keyboard, so the page may move focus along with the scroll
    el.querySelector('button').addEventListener('click', (e) => { holdUntil = performance.now() + 1200; onHotspot(h, { keyboard: e.detail === 0 }); });
    hotspotLayer.appendChild(el);
    return { h, el, anchor: robot.anchors[h.anchor], b: el.querySelector('b'), s: el.querySelector('.hotspot__text > span'), ref: el.querySelector('.balloon'), ln: el.querySelector('.hotspot__lead'), btn: el.querySelector('button') };
  });
  const renderLabels = () => spots.forEach((sp) => {
    sp.b.textContent = sp.h.label[lang] ?? sp.h.label.en;
    sp.s.textContent = sp.h.tag[lang] ?? sp.h.tag.en;
    sp.ref.textContent = sp.h.ref ?? '';
    sp.ref.classList.toggle('balloon--sheet', typeof sp.h.ref !== 'number');
  });
  renderLabels();
  // Each tag's size, for placing it beside its part: reported by a ResizeObserver (a new language, the
  // fonts, a narrower view), so frame() never reads layout.
  const tagSize = new ResizeObserver((entries) => entries.forEach((e) => {
    const sp = spots.find((x) => x.btn === e.target), box = e.borderBoxSize?.[0];
    if (sp && box?.inlineSize) { sp.w = box.inlineSize; sp.th = box.blockSize; }
  }));
  spots.forEach((sp) => tagSize.observe(sp.btn));

  // Where the viewport sits on the page, for the entry scrub: cached here (at start, on resize, on load
  // and whenever #main changes size, since anything above can), never read in frame().
  let wrapTop = 0, wrapH = 1, navH = 0;
  const measure = () => {
    wrapTop = wrap.getBoundingClientRect().top + scrollY;
    wrapH = Math.max(1, wrap.offsetHeight);
    navH = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  };
  addEventListener('load', measure);
  const main = document.getElementById('main');
  if (main) new ResizeObserver(measure).observe(main);

  let W = 1, H = 1;
  const resize = () => {
    measure();
    W = Math.max(1, wrap.clientWidth); H = Math.max(1, wrap.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile() ? 1.5 : 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  };
  resize();
  new ResizeObserver(resize).observe(wrap);

  // View state: `cur` is blended from `from` to `to`.
  const startView = views[opts.view] ? opts.view : 'build';
  const cur = { ...views[startView] };
  let from = { ...cur }, to = views[startView], k = 1, t0 = 0;

  // Drag to rotate (horizontal only; vertical swipes scroll the page).
  let drag = 0, vel = 0, dragging = false, settle = false, lastX = 0, pid = null;
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; settle = false; vel = 0; lastX = e.clientX; pid = e.pointerId;
    wake();
    canvas.setPointerCapture(pid);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== pid) return;
    const dx = (e.clientX - lastX) / Math.max(W, 1);
    lastX = e.clientX;
    drag -= dx * 4;
    vel = -dx * 4;
  });
  const up = () => { dragging = false; pid = null; };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', up);

  let time = 0, running = false, last = 0, raf = 0;
  const v = new THREE.Vector3();
  const look = new THREE.Vector3();
  let name = '';
  // Assembly intro: 0 = not started, -1 = played or skipped, 'scroll' = the entry scrub (the view is still
  // rising into the screen on the first frame), otherwise the start time of the timed intro (the view was
  // already in place: a deep link, or a model that finished loading late).
  let intro = reducedMotion ? -1 : 0;
  let scrubAz = 0, scrubEx = 0; // the scrub's last offsets, folded into a tab change's tween
  let camAz = null, camEl = null; // the last angles reported to opts.onCamera

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now < holdUntil) { last = now; return; }
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    // Idle motion eases out IDLE_MS after the last wake-up (and in again on the next one).
    const idleTo = !reducedMotion && (dragging || now - wokeAt < IDLE_MS) ? 1 : 0;
    idleAmp += (idleTo - idleAmp) * (1 - Math.exp(-Math.min(0.25, (now - (last0 || now)) / 1000) * 3));
    last0 = now;
    if (Math.abs(idleTo - idleAmp) < 1e-3) idleAmp = idleTo;
    if (idleAmp > 0) time += dt;

    if (k < 1) {
      // wall-clock, so a slow device still lands on the new view in time
      k = reducedMotion ? 1 : Math.min(1, (now - t0) / TWEEN_MS);
      const e = k * k * (3 - 2 * k);
      for (const key in cur) cur[key] = lerp(from[key], to[key], e);
    }
    if (!dragging) {
      drag += vel;
      vel *= Math.pow(0.9, dt * 60);
      if (Math.abs(vel) < 1e-4) vel = 0;
      if (settle) {
        drag = reducedMotion ? 0 : drag * Math.exp(-dt * 4);
        if (Math.abs(drag) < 1e-3) { drag = 0; settle = false; }
      }
    }

    // The one-shot assembly (the "regenerated" payoff), in the build view only. While the viewport rises
    // into the screen the parts converge and the camera swings in with the scroll (quart-out of how far
    // it has entered; scrollY and innerHeight only, no layout read); fully in view, it latches assembled.
    // If the view is already in place on the first frame, the parts converge over INTRO_MS instead.
    const enter = reducedMotion ? 1 : clamp((scrollY + innerHeight - wrapTop) / Math.max(1, Math.min(wrapH, innerHeight - navH)));
    if (intro === 0) intro = to !== views.build ? -1 : enter < 0.98 ? 'scroll' : now;
    let explode = cur.explode, azOff = 0;
    if (intro === 'scroll') {
      if (to !== views.build) intro = -1; // a tab change ends the scrub
      else {
        const e = 1 - (1 - enter) ** 4;
        scrubEx = (1 - e) * INTRO_EXPLODE;
        scrubAz = (1 - e) * ENTER_SWING;
        explode += scrubEx;
        azOff = scrubAz;
        if (enter >= 1) intro = -1;
      }
    } else if (intro > 0) {
      const a = Math.min(1, (now - intro) / INTRO_MS);
      explode += (1 - a) ** 4 * INTRO_EXPLODE;
      if (a >= 1) intro = -1;
    }

    // Pose first: the camera target follows the robot's lift in the exploded view.
    const drive = clamp(cur.xray / 0.6); // the drivetrain animates while the bumpers are see-through
    const a = reducedMotion ? 0 : idleAmp;
    pose({
      yaw: 0,
      xray: cur.xray,
      lift: cur.lift,
      explode,
      elevator: cur.elevator + a * cur.cycle * (1 - Math.cos(time * 1.05)),
      intake: cur.intake,
      steer: a * drive * Math.sin(time * 0.9) * 0.9,
      wheelSpeed: a * drive * 14,
      intakeSpeed: a * cur.spin * 3,
      eeSpeed: a * cur.spin * 2,
      ball: 0,
    }, dt);
    shadow.material.opacity = 1 - explode * 0.6;
    ring.material.opacity = cur.glow;

    const m = mobile();
    const aspect = W / H;
    const ref = m ? REF_ASPECT.mobile : REF_ASPECT.desktop;
    let dist = m ? cur.md : cur.dist;
    if (aspect < ref) dist *= Math.pow(ref / aspect, 0.85);
    const sway = reducedMotion ? 0 : idleAmp * Math.sin(time * 0.35) * cur.sway;
    const az = cur.az + sway + drag + azOff;
    const el = cur.el;
    look.set(cur.tx, cur.ty + (robot.root.position.y || 0) * 0.6, cur.tz);
    camera.position.set(
      look.x + dist * Math.cos(el) * Math.sin(az),
      look.y + dist * Math.sin(el),
      look.z + dist * Math.cos(el) * Math.cos(az),
    );
    camera.lookAt(look);
    camera.updateMatrixWorld(); // tags below project with this frame's camera, not last frame's
    // The view's AZ / EL readout, in whole degrees; reported only when one of them changes.
    const azDeg = Math.round(((az * 180 / Math.PI) % 360 + 360) % 360) % 360, elDeg = Math.round(el * 180 / Math.PI);
    if (azDeg !== camAz || elDeg !== camEl) { camAz = azDeg; camEl = elDeg; opts.onCamera?.(azDeg, elDeg); }

    // price tags: place each next to its anchor, then push apart any that overlap
    if (spots.length) robot.root.updateMatrixWorld();
    const shown = [];
    const padT = m ? PAD_T.mobile : PAD_T.desktop, padB = m ? PAD_B.mobile : PAD_B.desktop;
    spots.forEach((sp, j) => {
      const vis = m && sp.h.desktopOnly ? 0 : cur.hot;
      if (vis < 0.02 || !sp.anchor) {
        if (sp.op !== '0') { sp.op = '0'; sp.on = false; sp.el.style.opacity = 0; sp.el.classList.remove('is-on'); sp.btn.tabIndex = -1; }
        return;
      }
      sp.anchor.getWorldPosition(v);
      v.project(camera);
      const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
      if (!sp.w) { sp.w = 160; sp.th = 44; } // until the ResizeObserver reports
      // Put the tag on the preferred side if it fits, else the roomier side, then nudge it inside the view.
      const fitsRight = x + GAP + sp.w <= W - PAD, fitsLeft = x - GAP - sp.w >= PAD;
      const wantLeft = sp.h.left || x > W * 0.66;
      let left = wantLeft ? fitsLeft : !fitsRight;
      if (!fitsLeft && !fitsRight) left = x > W / 2;
      const shift = left ? Math.max(0, PAD - (x - GAP - sp.w)) : Math.min(0, (W - PAD) - (x + GAP + sp.w));
      const x0 = (left ? x - GAP - sp.w : x + GAP) + shift;
      // keep the tag inside the view vertically too, clear of the corner labels
      const cy = clamp(y, padT + sp.th / 2, H - padB - sp.th / 2);
      shown.push({ sp, j, vis, x, y, left, shift, x0, x1: x0 + sp.w, cy });
    });
    // Greedy de-overlap: walk the tags top to bottom and push each below any earlier tag (or another
    // part's dot) it would cover, then walk back up from the bottom edge if that pushed one out of the view.
    shown.sort((p, q) => p.cy - q.cy);
    const hits = (t, x0, x1, y0, y1) => t.x0 < x1 + 6 && x0 < t.x1 + 6 && t.cy - t.sp.th / 2 < y1 + 6 && y0 < t.cy + t.sp.th / 2 + 6;
    for (let i = 0; i < shown.length; i++) {
      const t = shown[i];
      for (let pass = 0; pass < 3; pass++) {
        let moved = false;
        shown.forEach((o, k) => {
          if (o === t) return;
          const push = (y) => { if (y > t.cy) { t.cy = y; moved = true; } };
          if (k < i && hits(t, o.x0, o.x1, o.cy - o.sp.th / 2, o.cy + o.sp.th / 2)) push(o.cy + (o.sp.th + t.sp.th) / 2 + 6);
          if (hits(t, o.x - 8, o.x + 8, o.y - 8, o.y + 8)) push(o.y + 8 + t.sp.th / 2 + 6);
        });
        if (!moved) break;
      }
    }
    for (let i = shown.length - 1; i >= 0; i--) {
      const t = shown[i];
      t.cy = Math.min(t.cy, H - padB - t.sp.th / 2);
      for (let k = i + 1; k < shown.length; k++) {
        const o = shown[k];
        if (t.x0 < o.x1 + 6 && o.x0 < t.x1 + 6) t.cy = Math.min(t.cy, o.cy - (o.sp.th + t.sp.th) / 2 - 6);
      }
    }
    shown.forEach(({ sp, j, vis, x, y, left, shift, cy }) => {
      const dy = cy - y;
      // Touch the DOM only when something changed.
      const tf = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(${left ? '-100%' : '0'}, -50%)`;
      const nudged = shift || Math.abs(dy) > 0.5;
      const nudge = nudged ? `${shift.toFixed(1)}px ${dy.toFixed(1)}px` : '';
      // Leader from the dot to the middle of the tag's near edge, wherever the nudge put the tag. It is a
      // 1px line scaled to length from the dot end (the right end for a tag on the left, so mirrored).
      const lx = left ? GAP - +shift.toFixed(1) : GAP + +shift.toFixed(1), ly = nudged ? +dy.toFixed(1) : 0;
      const lead = `rotate(${Math.atan2(left ? -ly : ly, lx).toFixed(4)}rad) scaleX(${Math.hypot(lx, ly).toFixed(1)})`;
      const op = smooth(0.4 + j * 0.06, 0.8 + j * 0.04, vis).toFixed(2);
      const on = vis > 0.6;
      if (sp.left !== left) { sp.left = left; sp.el.classList.toggle('hotspot--left', left); }
      if (sp.tf !== tf) { sp.tf = tf; sp.el.style.transform = tf; }
      if (sp.nudge !== nudge) { sp.nudge = nudge; sp.btn.style.translate = nudge; }
      if (sp.lead !== lead) { sp.lead = lead; sp.ln.style.transform = lead; }
      if (sp.op !== op) { sp.op = op; sp.el.style.opacity = op; }
      if (sp.on !== on) { sp.on = on; sp.el.classList.toggle('is-on', on); sp.btn.tabIndex = on ? 0 : -1; }
    });

    renderer.render(scene, camera);
  }

  // Render only while the section is on screen and the tab is visible.
  let inView = false;
  const sync = () => {
    const want = inView && document.visibilityState === 'visible';
    if (want && !running) { running = true; last = 0; raf = requestAnimationFrame(frame); }
    else if (!want && running) { running = false; cancelAnimationFrame(raf); }
  };
  // Compile the shaders before the first visible frame: in parallel where the GPU driver supports it,
  // otherwise a few materials per idle slice (each render links only the programs it has not seen yet).
  await warmUp(renderer, scene, camera, idle);
  if (!robot.custom) stage('shading');
  new IntersectionObserver((entries) => { inView = entries.at(-1).isIntersecting; if (inView) wake(); sync(); }).observe(section);
  document.addEventListener('visibilitychange', sync);
  requestAnimationFrame(() => { canvas.classList.add('is-ready'); stage('done'); });

  return {
    custom: !!robot.custom,
    setView(id) {
      if (!views[id]) return;
      from = { ...cur };
      // A tab picked during the entry scrub tweens on from where the scrub left the robot, and the scrub
      // ends for good (the robot never re-explodes).
      if (intro === 'scroll' && views[id] !== views.build) { from.az += scrubAz; from.explode += scrubEx; intro = -1; }
      to = views[id];
      k = 0;
      t0 = performance.now();
      settle = true;
      wake();
      if (reducedMotion) { Object.assign(cur, to); k = 1; drag = 0; vel = 0; }
    },
    // Reduced motion switched on or off while the page is open: the robot stops (or may move) at once.
    setReducedMotion(on) {
      reducedMotion = !!on;
      if (reducedMotion) { intro = -1; k = 1; Object.assign(cur, to); drag = 0; vel = 0; } else wake();
    },
    setName(str) { name = str || ''; robot.parts?.setSponsorName?.(name); },
    setLang(l) { lang = langKey(l); renderLabels(); },
    redrawText() { robot.parts?.redrawNumbers?.(); robot.parts?.setSponsorName?.(name); },
  };
}
