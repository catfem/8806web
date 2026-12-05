// The gearbox: interaction you can feel, in the drawing set's own linework.
// - Behind the hero, a gearbox turns all the time: a few big gears, driven from the crest, with pinions
//   riding in front of some of them on the same shaft, like a real reduction train. It is only drawn,
//   in greys, inside the circle around the mouse ("Detail B · Gearbox", the crest is Detail A). The
//   circle follows the pointer with a little lag; moving the mouse drives the train (moving left
//   reverses it) and a click pulses the circle and kicks the gears. On touch screens a tap uncovers the
//   gears around it for a moment.
// - Every click or tap leaves a small gear that turns and fades where it landed (home and shop).
// - Reduced motion: the gears stand still and nothing pulses or spins; the aura still follows the pointer.
// - Nothing is drawn while no aura shows, so an idle page costs nothing. ?gears=all shows the whole train.
// Decorative only: aria-hidden, no pointer events, nothing to read.
import { REDUCED, EASE_CSS } from './motion.js';
import { zh } from './i18n.js';

const TAU = Math.PI * 2;
// Spur gears, and the pinions some of them carry in front on the same shaft (a compound gear).
const TEETH = [20, 24, 30, 36, 44, 52];
const PINIONS = [12, 14, 16];
// Plain greys from the palette (--muted, --tick, --dim): the gearbox is pencil work, not a highlight.
const LINE = 'rgb(168, 170, 177)', PITCH = 'rgb(110, 113, 121)', MARK = 'rgb(134, 137, 145)';
const FILL = 'rgb(18, 19, 22)'; // --bg: a gear in front hides the one behind it
const ALL = /[?&]gears=all/.test(location.search);
const BASE = 0.16; // rad/s, the driver (the gear behind the crest) at rest
// A tooth is a trapezoid, as fractions of the tooth pitch: wide at the root, narrow at the tip, so
// meshing teeth always clear each other.
const ROOT = 0.27, TIP = 0.13;

// The same "random" train on every visit (mulberry32).
const seeded = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ring = (p, r, x = 0, y = 0) => { p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); };

// One gear, centred on 0,0, tooth 0 pointing along +x: teeth, hub, bore with keyway, and spokes on the
// big gears or lightening holes on the middle ones. `path` is the linework; `fill` (even-odd) is the
// solid metal, so a gear in front hides what is behind it but not what shows through its holes.
function gearShape(z, m) {
  const p = new Path2D(), f = new Path2D();
  const rp = (z * m) / 2, ro = rp + m, rr = rp - 1.25 * m, step = TAU / z;
  for (const q of [p, f]) {
    for (let i = 0; i < z; i++) {
      const a = i * step;
      const a0 = a - ROOT * step, a1 = a - TIP * step, a2 = a + TIP * step, a3 = a + ROOT * step;
      if (i === 0) q.moveTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
      q.lineTo(Math.cos(a1) * ro, Math.sin(a1) * ro);
      q.arc(0, 0, ro, a1, a2);
      q.lineTo(Math.cos(a3) * rr, Math.sin(a3) * rr);
      q.arc(0, 0, rr, a3, a + step - ROOT * step);
    }
    q.closePath();
  }
  const rh = Math.max(2.4 * m, rp * 0.2), rb = rh * 0.46, kw = rb * 0.3;
  ring(p, rh);
  ring(p, rb);
  ring(f, rb);
  p.moveTo(rb * 0.96, -kw); p.lineTo(rb * 1.32, -kw); p.lineTo(rb * 1.32, kw); p.lineTo(rb * 0.96, kw);
  if (z >= 26) {
    const ri = rr - 1.5 * m, n = z >= 40 ? 6 : 5, w = 0.8 * m;
    ring(p, ri);
    ring(f, ri);
    ring(f, rh);
    for (let s = 0; s < n; s++) {
      const a = (s / n) * TAU + step / 2, c = Math.cos(a), sn = Math.sin(a);
      for (const o of [-w, w]) {
        p.moveTo(c * rh - sn * o, sn * rh + c * o);
        p.lineTo(c * ri - sn * o, sn * ri + c * o);
      }
      f.moveTo(c * rh + sn * w, sn * rh - c * w);
      f.lineTo(c * ri + sn * w, sn * ri - c * w);
      f.lineTo(c * ri - sn * w, sn * ri + c * w);
      f.lineTo(c * rh - sn * w, sn * rh + c * w);
      f.closePath();
    }
  } else if (z >= 18) {
    const n = z >= 22 ? 5 : 4, rc = (rh + rr) / 2, hr = (rr - rh) * 0.26;
    for (let s = 0; s < n; s++) {
      const x = Math.cos((s / n) * TAU) * rc, y = Math.sin((s / n) * TAU) * rc;
      ring(p, hr, x, y);
      ring(f, hr, x, y);
    }
  }
  return { path: p, fill: f, rp, ro, rh };
}

// The gearbox: a driver at (x, y) (behind the crest), then gears hung off gears already placed, at
// random angles, at most two off each, each meshing with its driver only and well clear of the rest.
// Some big gears carry a pinion in front on the same shaft, and that pinion drives the next stage, which
// sits in front too and may cross the big gear, as in a real reduction train. A gear's angle is
// k * phi + c for the driver angle phi: meshing gears turn the other way, at the ratio of their teeth,
// and a tooth of one always faces a gap of the other. Drawn back to front (plane).
function layoutTrain(W, H, m, x, y) {
  const rand = seeded(8806);
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const out = (z) => (z * m) / 2 + m;
  const gears = [{ x, y, z: 44, k: 1, c: 0, plane: 0 }];
  const queue = [gears[0]];
  const most = clamp(Math.round((W * H) / 65000), 8, 15); // shafts: a few big gears, never a crowd
  let shafts = 1, compounds = 0;
  while (queue.length && shafts < most) {
    const p = queue.shift();
    let drive = p, skip = [p];
    // up to three compound gears, two stages deep at most
    if (p.z >= 30 && p !== gears[0] && p.plane < 2 && compounds < 3 && rand() < 0.75) {
      compounds++;
      drive = { x: p.x, y: p.y, z: pick(PINIONS), k: p.k, c: p.c + rand() * TAU, plane: p.plane + 1 };
      gears.push(drive);
      skip = [p, drive];
    }
    for (let t = 0, placed = 0; t < 24 && placed < 2; t++) {
      const z = pick(TEETH);
      const th = rand() * TAU, d = ((drive.z + z) * m) / 2;
      const gx = p.x + Math.cos(th) * d, gy = p.y + Math.sin(th) * d;
      const margin = out(z) * 0.5;
      if (gx < -margin || gy < -margin || gx > W + margin || gy > H + margin) continue;
      if (!gears.every((g) => skip.includes(g) || Math.hypot(g.x - gx, g.y - gy) >= out(g.z) + out(z) + 2 * m)) continue;
      const q = drive.z / z;
      const g = { x: gx, y: gy, z, k: -q * drive.k, c: -q * drive.c + th * (1 + q) + Math.PI + Math.PI / z, plane: drive.plane };
      gears.push(g);
      queue.push(g);
      placed++;
      if (++shafts >= most) break;
    }
  }
  return gears.sort((a, b) => a.plane - b.plane);
}

export function initHeroGears(body) {
  if (!body || !window.Path2D) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'hero__gears';
  canvas.setAttribute('aria-hidden', 'true');
  body.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const crest = body.querySelector('.hero__icon');
  const blockers = [...body.querySelectorAll('.hero__mark, .hero__brand, .hero__title, .hero__sub, .hero__actions, .hero__press, .hero__body > .more, .hero__partners')];
  const CORNERS = [[1, -1], [-1, -1], [1, 1], [-1, 1]];
  let corner = null;
  const still = () => REDUCED.matches;

  let W = 0, H = 0, dpr = 1, gears = [], shapes = new Map();
  const build = () => {
    const r = body.getBoundingClientRect();
    if (!r.width || !r.height) return;
    W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const m = clamp(W / 105, 5, 10.5);
    const c = crest?.getBoundingClientRect();
    gears = layoutTrain(W, H, m, c ? c.left + c.width / 2 - r.left : W / 2, c ? c.top + c.height / 2 - r.top : H * 0.15);
    shapes = new Map([...TEETH, ...PINIONS].map((z) => [z, gearShape(z, m)]));
    gears.forEach((g) => Object.assign(g, shapes.get(g.z)));
    kick();
  };

  // ---------------------------------------------------------------- state
  let px = -1, py = -1, hover = false, moveT = 0;   // the mouse, in viewport px
  let ax = 0, ay = 0, alpha = 0;                     // the aura: smoothed centre (hero px), strength 0..1
  let phi = 0, spin = 0, push = 0;                   // driver angle, extra speed, speed the mouse asks for
  let pulse = 1;                                     // click pulse, 0..1 (1: none)
  let tapAt = -1, tapX = 0, tapY = 0;                // touch reveal: start time, centre (hero px)
  let raf = 0, last = 0, drawn = false;
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const inHero = (x, y) => {
    const r = body.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const now = performance.now(), dt = Math.max(8, now - moveT);
    if (hover && moveT) push = clamp(((e.clientX - px) / dt) * 1.6, -3, 3);
    px = e.clientX; py = e.clientY; moveT = now; hover = true;
    kick();
  }, { passive: true });
  addEventListener('mouseout', (e) => { if (!e.relatedTarget) { hover = false; kick(); } });
  addEventListener('blur', () => { hover = false; kick(); });
  // The hero can scroll under a resting mouse.
  addEventListener('scroll', () => { if (hover) kick(); }, { passive: true });

  let downX = 0, downY = 0, downT = 0;
  addEventListener('pointerdown', (e) => {
    downX = e.clientX; downY = e.clientY; downT = performance.now();
    if (e.pointerType === 'mouse' && e.button === 0 && inHero(e.clientX, e.clientY) && !still()) {
      pulse = 0;
      push = clamp(push + 3.5 * (Math.sign(BASE + spin) || 1), -5, 5);
      kick();
    }
  }, { passive: true });
  // A tap, not a scroll: the browser cancels the pointer when a swipe scrolls, so no pointerup comes.
  addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse' || Math.hypot(e.clientX - downX, e.clientY - downY) > 12 || performance.now() - downT > 700) return;
    if (!inHero(e.clientX, e.clientY)) return;
    const r = body.getBoundingClientRect();
    tapAt = performance.now(); tapX = e.clientX - r.left; tapY = e.clientY - r.top;
    if (!still()) push = clamp(push + 3, -5, 5);
    kick();
  }, { passive: true });

  // ---------------------------------------------------------------- frame
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!W) return;
    const r = body.getBoundingClientRect();
    const mx = px - r.left, my = py - r.top;
    const inside = hover && mx >= 0 && my >= 0 && mx <= r.width && my <= r.height;
    const R0 = Math.min(300, Math.max(150, W * 0.27));

    if (!still()) {
      spin += (push - spin) * (1 - Math.exp(-dt * 5));
      push *= Math.exp(-dt * 2.2);
      phi += (BASE + spin) * dt;
      if (pulse < 1) pulse = Math.min(1, pulse + dt / 0.6);
    } else pulse = 1;

    // The mouse aura eases towards the pointer and in or out; a tap's aura has its own short life.
    let cx, cy, A, R = R0 * (1 + 0.28 * Math.sin(Math.PI * pulse));
    if (inside) {
      if (alpha < 0.02) { ax = mx; ay = my; }
      const k = still() ? 1 : 1 - Math.exp(-dt * 14);
      ax += (mx - ax) * k; ay += (my - ay) * k;
    }
    alpha += ((inside ? 1 : 0) - alpha) * (1 - Math.exp(-dt * (inside ? 9 : 6)));
    if (alpha < 0.003 && !inside) alpha = 0;
    if (alpha > 0.997 && inside) alpha = 1;
    cx = ax; cy = ay; A = alpha;
    let tapping = false;
    if (tapAt >= 0 && !inside) {
      const e = (now - tapAt) / 1000;
      if (e > 1.8) tapAt = -1;
      else {
        tapping = true;
        cx = tapX; cy = tapY;
        A = e < 0.22 ? e / 0.22 : e < 0.95 ? 1 : Math.max(0, 1 - (e - 0.95) / 0.85);
        R = Math.min(190, W * 0.46) * (still() ? 1 : 0.55 + 0.45 * (1 - (1 - Math.min(1, e / 0.35)) ** 3));
      }
    }

    if (ALL) draw(W / 2, H / 2, Math.hypot(W, H), 1);
    else if (A > 0) draw(cx, cy, R, A);
    else if (drawn) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); drawn = false; }

    const moving = !still() && (Math.abs(spin) > 0.01 || Math.abs(push) > 0.01);
    // Gears that turn need every frame; still ones (reduced motion) only until the aura settles, and the
    // next pointer move wakes them.
    const settled = still() && !tapping && alpha === (inside ? 1 : 0);
    if (!settled && (ALL || inside || A > 0 || tapping || pulse < 1 || (moving && alpha > 0))) kick();
  }

  function draw(cx, cy, R, A) {
    drawn = true;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!ALL) { ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip(); }
    else ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.fillStyle = FILL;
    // back to front: each gear turned to its angle, its metal, its outline and its pitch circle (a centre
    // line, so its dashes turn with it), then its centre mark square to the page
    for (const g of gears) {
      if (!ALL && Math.hypot(g.x - cx, g.y - cy) > R + g.ro) continue;
      const a = g.k * phi + g.c, c = Math.cos(a) * dpr, s = Math.sin(a) * dpr;
      ctx.setTransform(c, s, -s, c, g.x * dpr, g.y * dpr);
      ctx.fill(g.fill, 'evenodd');
      ctx.strokeStyle = LINE;
      ctx.stroke(g.path);
      ctx.strokeStyle = PITCH;
      ctx.setLineDash([14, 4, 3, 4]);
      ctx.beginPath(); ctx.arc(0, 0, g.rp, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const l = g.rh * 1.25;
      ctx.strokeStyle = MARK;
      ctx.beginPath();
      ctx.moveTo(g.x - l, g.y); ctx.lineTo(g.x + l, g.y);
      ctx.moveTo(g.x, g.y - l); ctx.lineTo(g.x, g.y + l);
      ctx.stroke();
    }
    if (!ALL) {
      // fade the linework towards the edge of the aura (the circle itself has no colour of its own)
      ctx.globalCompositeOperation = 'destination-in';
      const fade = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      fade.addColorStop(0, `rgba(0,0,0,${0.58 * A})`);
      fade.addColorStop(0.55, `rgba(0,0,0,${0.4 * A})`);
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fade;
      ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    }
    ctx.restore();
    if (!ALL) callout(cx, cy, R, A);
  }

  // The detail circle and its callout, like Detail A on the crest.
  function callout(cx, cy, R, A) {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(134, 137, 145, ${0.45 * A})`;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    // The label goes to a corner of the circle where it is inside the hero and clear of the crest, the
    // headline, the buttons and the partners; it keeps its corner while that stays clear, and is left out
    // when no corner is.
    ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace';
    if ('letterSpacing' in ctx) ctx.letterSpacing = zh() ? '1px' : '1.5px';
    const text = zh() ? '詳圖 B · 齒輪箱' : 'DETAIL B · GEARBOX';
    const tw = ctx.measureText(text).width;
    const br = body.getBoundingClientRect();
    const boxes = blockers.map((el) => {
      const r = el.getBoundingClientRect();
      return [r.left - br.left - 6, r.top - br.top - 6, r.right - br.left + 6, r.bottom - br.top + 6];
    });
    const fits = ([sx, sy]) => {
      const y = cy + sy * (R * Math.SQRT1_2 + 14), x = cx + sx * (R * Math.SQRT1_2 + 40);
      const b = sx > 0 ? [x, y - 8, x + tw, y + 8] : [x - tw, y - 8, x, y + 8];
      return b[0] >= 4 && b[2] <= W - 4 && b[1] >= 4 && b[3] <= H - 4
        && !boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    };
    if (!corner || !fits(corner)) corner = CORNERS.find(fits);
    if (corner) {
      const [sx, sy] = corner;
      const x0 = cx + sx * R * Math.SQRT1_2, y0 = cy + sy * R * Math.SQRT1_2;
      const x1 = x0 + sx * 14, y1 = y0 + sy * 14, x2 = x1 + sx * 20;
      ctx.strokeStyle = `rgba(110, 113, 121, ${0.9 * A})`;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y1); ctx.stroke();
      ctx.fillStyle = `rgba(134, 137, 145, ${A})`;
      ctx.textAlign = sx > 0 ? 'left' : 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x2 + sx * 6, y1);
    }
    ctx.restore();
  }

  let pending = 0;
  new ResizeObserver(() => { if (!pending) pending = requestAnimationFrame(() => { pending = 0; build(); }); }).observe(body);
  build();
}

// ---------------------------------------------------------------- click and tap gears

// A small gear as an SVG path (straight segments are enough at this size).
function svgGear(z, m) {
  const rp = (z * m) / 2, ro = rp + m, rr = rp - 1.25 * m, step = TAU / z, P = [];
  for (let i = 0; i < z; i++) {
    for (const [f, r] of [[-ROOT, rr], [-TIP, ro], [TIP, ro], [ROOT, rr]]) {
      const a = (i + f) * step;
      P.push(`${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`);
    }
  }
  return `M${P.join('L')}Z`;
}

// Mouse: on press, so it answers at once. Touch and pen: on the click that follows a tap, so a swipe
// that scrolls leaves nothing. Not on the 3D viewer (you drag it) or in form fields.
export function initTapGears() {
  const d = svgGear(12, 2.6);
  let lastType = 'mouse';
  const skip = (t) => t?.closest?.('canvas, input, textarea, select, [contenteditable="true"]');
  const spawn = (x, y) => {
    if (REDUCED.matches) return;
    const el = document.createElement('span');
    if (!el.animate) return;
    el.className = 'tapgear';
    el.setAttribute('aria-hidden', 'true');
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.innerHTML = `<svg viewBox="-20 -20 40 40"><path d="${d}"/><circle r="4.2"/></svg>`;
    document.body.append(el);
    const run = el.animate(
      [{ transform: 'scale(.45) rotate(0deg)', opacity: 1 }, { transform: 'scale(1.2) rotate(40deg)', opacity: 0 }],
      { duration: 560, easing: EASE_CSS },
    );
    run.onfinish = run.oncancel = () => el.remove();
  };
  addEventListener('pointerdown', (e) => {
    lastType = e.pointerType;
    if (e.pointerType === 'mouse' && e.button === 0 && !skip(e.target)) spawn(e.clientX, e.clientY);
  }, { capture: true, passive: true });
  addEventListener('click', (e) => {
    if (lastType !== 'mouse' && e.detail && !skip(e.target)) spawn(e.clientX, e.clientY);
  }, { capture: true, passive: true });
}
