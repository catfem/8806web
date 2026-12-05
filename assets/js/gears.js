// The gearbox: interaction you can feel, in the drawing set's own linework.
// - Behind the hero, a gearbox turns all the time: a few big gears, driven from the crest, with pinions
//   riding in front of some of them on the same shaft, like a real reduction train. It is only drawn,
//   in greys, inside the circle around the mouse ("Detail B · Gearbox", the crest is Detail A). The
//   circle follows the pointer with a little lag; moving the mouse drives the train (moving left
//   reverses it) and a click pulses the circle and kicks the gears. On touch screens a tap uncovers the
//   gears around it for a moment.
// - Every click or tap leaves a small gear that turns and fades where it landed (home and shop).
// - Reduced motion: the gears stand still and nothing pulses or spins; the aura still follows the pointer.
// - Scrolling turns the gears; on touch screens it also uncovers them, under the finger, while the page moves.
// - Each gear size is drawn once into a sprite; a frame only turns and stamps them, and only while a circle
//   shows, so an idle page costs nothing. ?gears=all shows the whole train.
// Decorative only: aria-hidden, no pointer events, nothing to read.
import { REDUCED, EASE_CSS } from './motion.js';
import { zh, onLang } from './i18n.js';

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
  // The callout's label is a line of text beside the canvas, so the canvas only has to cover the circle.
  const tag = document.createElement('span');
  tag.className = 'hero__gears-tag';
  tag.setAttribute('aria-hidden', 'true');
  // Two arrowheads pointing the way to the crest (see hint() below).
  const arrows = document.createElement('span');
  arrows.className = 'hero__gears-hint';
  arrows.setAttribute('aria-hidden', 'true');
  arrows.innerHTML = '<svg viewBox="0 0 28 10"><path d="M12 5 1 1v8z" fill-opacity=".55"/><path d="M27 5 16 1v8z"/></svg>';
  body.prepend(canvas, tag, arrows);
  const ctx = canvas.getContext('2d');
  const crest = body.querySelector('.hero__icon');
  const blockers = [...body.querySelectorAll('.hero__mark, .hero__brand, .hero__title, .hero__sub, .hero__actions, .hero__press, .hero__body > .more, .hero__partners')];
  const CORNERS = [[1, -1], [-1, -1], [1, 1], [-1, 1]];
  const touch = matchMedia('(hover: none)');
  const still = () => REDUCED.matches;

  // ---------------------------------------------------------------- layout and sprites
  // Phones keep up because a frame touches few pixels: each gear size is drawn once, at screen
  // resolution, into its own small canvas (its metal, outline and pitch circle), and a frame only turns
  // and stamps those into a canvas just big enough for the circle, which moves with it (a transform).
  let W = 0, H = 0, dpr = 1, S = 0, R0 = 0, RT = 0, gears = [], shapes = new Map(), sprites = new Map();
  let boxes = [], corner = null, tw = 0, shown = false, ox = 0, oy = 0;
  let kx = 0, ky = 0, hintAt = 0; // the crest's centre (hero px), and when the circle last appeared
  const sprite = (z) => {
    let s = sprites.get(z);
    if (s) return s;
    const sh = shapes.get(z), half = Math.ceil((sh.ro + 2) * dpr);
    const c = document.createElement('canvas');
    c.width = c.height = half * 2;
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, half, half);
    x.lineWidth = 1;
    x.fillStyle = FILL;
    x.fill(sh.fill, 'evenodd');
    x.strokeStyle = LINE;
    x.stroke(sh.path);
    x.strokeStyle = PITCH;
    x.setLineDash([14, 4, 3, 4]);
    x.beginPath(); x.arc(0, 0, sh.rp, 0, TAU); x.stroke();
    sprites.set(z, (s = { img: c, half }));
    return s;
  };
  // Where the hero's own content sits (hero px), for the callout to keep clear of.
  const measure = () => {
    const br = body.getBoundingClientRect();
    boxes = blockers.map((el) => {
      const r = el.getBoundingClientRect();
      return [r.left - br.left - 6, r.top - br.top - 6, r.right - br.left + 6, r.bottom - br.top + 6];
    });
  };
  const build = () => {
    const r = body.getBoundingClientRect();
    if (!r.width || !r.height) return;
    // 1.5 x is plenty for faint grey lines on a phone, and a phone has the fewest pixels to spare
    W = r.width; H = r.height; dpr = Math.min(touch.matches ? 1.5 : 2, devicePixelRatio || 1);
    R0 = Math.min(300, Math.max(150, W * 0.27)); // the mouse's circle (a click pulses it up to 1.28 x)
    RT = Math.min(180, W * 0.44);                  // a tap's or a scroll's
    S = ALL ? 0 : Math.ceil((touch.matches ? RT : Math.max(R0 * 1.28, RT)) + 2) * 2;
    canvas.style.width = `${ALL ? W : S}px`;
    canvas.style.height = `${ALL ? H : S}px`;
    canvas.width = Math.round((ALL ? W : S) * dpr);
    canvas.height = Math.round((ALL ? H : S) * dpr);
    show(false);
    const m = clamp(W / 105, 5, 10.5);
    const c = crest?.getBoundingClientRect();
    kx = c ? c.left + c.width / 2 - r.left : W / 2;
    ky = c ? c.top + c.height / 2 - r.top : H * 0.15;
    gears = layoutTrain(W, H, m, kx, ky);
    shapes = new Map([...TEETH, ...PINIONS].map((z) => [z, gearShape(z, m)]));
    sprites = new Map();
    gears.forEach((g) => Object.assign(g, shapes.get(g.z)));
    measure();
    kick();
  };

  // ---------------------------------------------------------------- state
  let px = -1, py = -1, hover = false, moveT = 0;   // the mouse, in viewport px
  let ax = 0, ay = 0, alpha = 0;                     // the mouse's circle: smoothed centre (hero px), strength 0..1
  let phi = 0, spin = 0, push = 0;                   // driver angle, extra speed, speed asked for
  let pulse = 1;                                     // click pulse, 0..1 (1: none)
  let tapAt = -1, tapX = 0, tapY = 0;                // touch: a tap's circle, start time and centre (hero px)
  let fx = -1, fy = -1;                              // touch: the last finger, viewport px
  let sA = 0, sx = 0, sy = 0, scrollAt = -1e9;       // touch: the scroll's circle, strength, centre, last scroll
  let lastY = scrollY, lastST = 0, visible = true;
  let raf = 0, last = 0;
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const inHero = (x, y) => {
    const r = body.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(body);

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const now = performance.now(), dt = Math.max(8, now - moveT);
    if (hover && moveT) push = clamp(((e.clientX - px) / dt) * 1.6, -3, 3);
    px = e.clientX; py = e.clientY; moveT = now; hover = true;
    kick();
  }, { passive: true });
  addEventListener('mouseout', (e) => { if (!e.relatedTarget) { hover = false; kick(); } });
  addEventListener('blur', () => { hover = false; kick(); });

  // Scrolling turns the gears (down: forward). On touch screens, where most people scroll past without
  // tapping, it also uncovers them: a circle under the finger while the page moves, fading once it rests.
  const finger = (e) => { const t = e.touches[0]; if (t) { fx = t.clientX; fy = t.clientY; } };
  addEventListener('touchstart', finger, { passive: true });
  addEventListener('touchmove', finger, { passive: true });
  addEventListener('scroll', () => {
    const now = performance.now(), y = scrollY, dy = y - lastY, dt = Math.max(8, now - lastST);
    lastY = y; lastST = now;
    if (!visible || !dy) return;
    if (!still()) push = clamp((dy / dt) * 1.2, -4, 4);
    if (touch.matches && !hover) scrollAt = now;
    kick();
  }, { passive: true });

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

    if (!still()) {
      spin += (push - spin) * (1 - Math.exp(-dt * 5));
      push *= Math.exp(-dt * 2.2);
      phi += (BASE + spin) * dt;
      if (pulse < 1) pulse = Math.min(1, pulse + dt / 0.6);
    } else pulse = 1;

    // The mouse's circle eases towards the pointer and in or out.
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

    // Touch: the scroll's circle sits under the finger (or mid-screen) while the page moves; a scroll
    // takes over from a tap's circle where it is.
    const scrolling = now - scrollAt < 240 && visible;
    if (scrolling && tapAt >= 0) {
      const e = (now - tapAt) / 1000;
      sA = Math.max(sA, e < 0.22 ? e / 0.22 : e < 0.95 ? 1 : Math.max(0, 1 - (e - 0.95) / 0.85));
      sx = tapX; sy = tapY; tapAt = -1;
    }
    if (scrolling || sA > 0) {
      const tx = (fx >= 0 ? fx : innerWidth / 2) - r.left, ty = (fy >= 0 ? fy : innerHeight * 0.5) - r.top;
      if (sA < 0.02) { sx = tx; sy = ty; }
      const k = still() ? 1 : 1 - Math.exp(-dt * 10);
      sx += (tx - sx) * k; sy += (ty - sy) * k;
      sA += ((scrolling ? 1 : 0) - sA) * (1 - Math.exp(-dt * (scrolling ? 8 : 5)));
      if (sA < 0.003 && !scrolling) sA = 0;
    }
    let tapping = false;
    if (!inside && tapAt >= 0) {
      const e = (now - tapAt) / 1000;
      if (e > 1.8) tapAt = -1;
      else {
        tapping = true;
        cx = tapX; cy = tapY;
        A = e < 0.22 ? e / 0.22 : e < 0.95 ? 1 : Math.max(0, 1 - (e - 0.95) / 0.85);
        R = RT * (still() ? 1 : 0.55 + 0.45 * (1 - (1 - Math.min(1, e / 0.35)) ** 3));
      }
    } else if (!inside && sA > 0) {
      cx = sx; cy = sy; A = sA; R = RT;
    }

    if (ALL) draw(W / 2, H / 2, Math.hypot(W, H), 1);
    else if (A > 0 && cx > -R && cy > -R && cx < W + R && cy < H + R) draw(cx, cy, R, A);
    else show(false);

    const moving = !still() && (Math.abs(spin) > 0.01 || Math.abs(push) > 0.01);
    // Gears that turn need every frame; still ones (reduced motion) only until the circle settles, and
    // the next pointer move or scroll wakes them.
    const settled = still() && !tapping && !scrolling && sA === 0 && alpha === (inside ? 1 : 0);
    if (!settled && (ALL || inside || A > 0 || tapping || scrolling || sA > 0 || pulse < 1 || (moving && alpha > 0))) kick();
  }

  function show(on) {
    if (on === shown) return;
    shown = on;
    if (on) hintAt = performance.now();
    canvas.style.visibility = on ? 'visible' : 'hidden';
    if (!on) tag.style.opacity = arrows.style.opacity = '0';
  }

  // Hero px to canvas px: the canvas's corner sits at (ox, oy), on a whole device pixel.
  const toCanvas = () => ctx.setTransform(dpr, 0, 0, dpr, -ox * dpr, -oy * dpr);

  function draw(cx, cy, R, A) {
    if (!ALL) {
      ox = Math.round((cx - S / 2) * dpr) / dpr;
      oy = Math.round((cy - S / 2) * dpr) / dpr;
      canvas.style.transform = `translate(${ox}px, ${oy}px)`;
    }
    show(true);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    toCanvas();
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); // never past the hero
    if (!ALL) { ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip(); }
    else ctx.globalAlpha = 0.5;
    // back to front: each gear's sprite turned to its angle, then its centre mark square to the page
    ctx.lineWidth = 1;
    ctx.strokeStyle = MARK;
    for (const g of gears) {
      if (!ALL && Math.hypot(g.x - cx, g.y - cy) > R + g.ro) continue;
      const sp = sprite(g.z), a = g.k * phi + g.c, c = Math.cos(a), s = Math.sin(a);
      ctx.setTransform(c, s, -s, c, (g.x - ox) * dpr, (g.y - oy) * dpr);
      ctx.drawImage(sp.img, -sp.half, -sp.half);
      toCanvas();
      const l = g.rh * 1.25;
      ctx.beginPath();
      ctx.moveTo(g.x - l, g.y); ctx.lineTo(g.x + l, g.y);
      ctx.moveTo(g.x, g.y - l); ctx.lineTo(g.x, g.y + l);
      ctx.stroke();
    }
    if (!ALL) {
      // fade the linework towards the edge of the circle (the circle itself has no colour of its own)
      ctx.globalCompositeOperation = 'destination-in';
      const fade = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      fade.addColorStop(0, `rgba(0,0,0,${0.58 * A})`);
      fade.addColorStop(0.55, `rgba(0,0,0,${0.4 * A})`);
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fade;
      ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      ctx.globalCompositeOperation = 'source-over';
      callout(cx, cy, R, A);
    }
    ctx.restore();
  }

  // The detail circle and its callout, like Detail A on the crest (drawn inside draw's clip to the hero,
  // after the circle's own clip is lifted).
  function callout(cx, cy, R, A) {
    ctx.restore();
    ctx.save();
    toCanvas();
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(134, 137, 145, ${0.45 * A})`;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    hint(cx, cy, R, A);
    // The label goes to a corner of the circle where it is inside the hero and clear of the crest, the
    // headline, the copy, the buttons and the partners; it keeps its corner while that stays clear, and
    // is left out when no corner is.
    const fits = ([sx, sy]) => {
      const y = cy + sy * (R * Math.SQRT1_2 + 14), x = cx + sx * (R * Math.SQRT1_2 + 40);
      const b = sx > 0 ? [x, y - 8, x + tw, y + 8] : [x - tw, y - 8, x, y + 8];
      return b[0] >= 4 && b[2] <= W - 4 && b[1] >= 4 && b[3] <= H - 4
        && !boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    };
    if (!corner || !fits(corner)) corner = tw ? CORNERS.find(fits) : null;
    if (corner) {
      const [sx, sy] = corner;
      const x0 = cx + sx * R * Math.SQRT1_2, y0 = cy + sy * R * Math.SQRT1_2;
      const x1 = x0 + sx * 14, y1 = y0 + sy * 14, x2 = x1 + sx * 20;
      ctx.strokeStyle = `rgba(110, 113, 121, ${0.9 * A})`;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y1); ctx.stroke();
      tag.style.transform = `translate(${(x2 + sx * 6).toFixed(1)}px, ${y1.toFixed(1)}px) translate(${sx > 0 ? 0 : -100}%, -50%)`;
      tag.style.opacity = A.toFixed(3);
    } else tag.style.opacity = '0';
  }

  // Two small arrowheads just inside the ring, on the side that faces the crest, point the way to it:
  // the crest (Detail A) opens the site's easter egg (egg.js). Drafting arrowheads in the circle's grey,
  // the front one stronger, as an element above the hero's text (that side of the circle is usually
  // over the headline). Each time the circle appears they nudge towards the crest a few times, then
  // rest; they fade out as the circle reaches the crest, and stay out of sight outside the hero.
  function hint(cx, cy, R, A) {
    const dx = kx - cx, dy = ky - cy, d = Math.hypot(dx, dy);
    let h = A * clamp((d - R) / 48, 0, 1);
    const e = (performance.now() - hintAt) / 1000;
    const nudge = still() || e > 4.8 ? 0 : 4 * Math.sin(Math.PI * ((e % 1.2) / 1.2)) ** 2;
    const at = R - 4 + nudge, tx = cx + (dx / d) * at, ty = cy + (dy / d) * at;
    if (tx < 12 || ty < 12 || tx > W - 12 || ty > H - 12) h = 0;
    if (h < 0.01) { arrows.style.opacity = '0'; return; }
    arrows.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) rotate(${Math.atan2(dy, dx).toFixed(4)}rad) translate(-27px, -5px)`;
    arrows.style.opacity = h.toFixed(3);
  }

  let pending = 0;
  new ResizeObserver(() => { if (!pending) pending = requestAnimationFrame(() => { pending = 0; build(); }); }).observe(body);
  const label = () => {
    tag.textContent = zh() ? '詳圖 B · 齒輪箱' : 'Detail B · Gearbox';
    tw = tag.offsetWidth;
    measure();
  };
  document.fonts?.ready.then(label);
  onLang(() => requestAnimationFrame(label));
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
