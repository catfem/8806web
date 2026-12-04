// The cat: the easter egg's mascot, a black cat in the team's cobalt collar with a hex-nut tag, drawn for
// this site as original pixel art. Three frames, 32 × 36 pixels each, one letter per pixel ('.' is empty):
// idle, blink and wave (a happy meow). catSVG() turns a frame into crisp SVG rects.
// Shared by the main site's easter egg (egg.js), the Y2K edition's helper (y2k/assets/js/helper.js), the
// `cat` avatar on member cards (m/js/render.js) and the Y2K tee in the merch files.

// Swap-in art: to use other pixel art, put its frames in assets/img/mascot/ (PNG or GIF, one size for all
// frames, drawn at 1x: they are scaled up crisply) and fill in ART. Every cat on the site then uses those
// images instead of the frames below. `name` is what the helper calls itself (by default it is just "the
// cat"). `credit` is a line shown under the art wherever it appears: use it to announce fan art and its
// artist. Both are one string or { en, zh }. See assets/img/mascot/README.md.
export const ART = null; // e.g. { idle: 'idle.png', blink: 'blink.png', wave: 'wave.png', w: 32, h: 36, alt: '', name: 'Mochi', credit: { en: 'Art by …', zh: '繪：…' } }
const artUrl = (f) => new URL(`../img/mascot/${f}`, import.meta.url).href;
const pick = (v, zh) => (v && typeof v === 'object' ? (zh ? v.zh || v.en : v.en || v.zh) : v) || '';
export const artName = (zh = false) => (ART ? pick(ART.name, zh) : '');
export const artCredit = (zh = false) => (ART ? pick(ART.credit, zh) : '');

export const PALETTE = {
  'o': '#0e0b18',
  'f': '#2b2540',
  'F': '#1b1728',
  'r': '#575082',
  'R': '#8f86cc',
  'y': '#e3f56b',
  'Y': '#a9cf3c',
  'w': '#ffffff',
  'n': '#ff9ccb',
  'i': '#8a4475',
  'h': '#b9b2e6',
  'c': '#2a6df4',
  'C': '#1c48b0',
  't': '#f2c94c',
  'T': '#9c7518',
  'm': '#4a1630',
  'M': '#ff8fbf'
};

export const FRAMES = {
  idle: [
    '................................',
    '........o..............o........',
    '.......oRo............oRo.......',
    '......oRFo............orRo......',
    '......orfRo..........oRfFo......',
    '.....oRfifRo........oRfifRo.....',
    '.....orfiifRooooooooRfiifFo.....',
    '....oRffiiffRRRRRRRRffiiffRo....',
    '....orffffffffffffffffffffFo....',
    '...oRffffffffffffffffffffffRo...',
    '..orfffffyyffffffffffyyfffffro..',
    '..orffffywoyffffffffwoyyffffFo..',
    '..orffffyyoyffffffffyoyyffffFo..',
    'hhhrfffffYYffffffffffYYfffffFhhh',
    '..orfffffffffffnnfffffffffffFo..',
    '.hhrfffffffffofoofofffffffffFhh.',
    '...orfffffffffoffofffffffffFo...',
    '....orFffffffffffffffffffFFo....',
    '.....ooccccccccccccccccccoo.....',
    '......oCCCCCCCCttCCCCCCCCo......',
    '......orFFFFFFtTTtFFFFFFFo......',
    '......orfffffffttfffffffFo......',
    '......orffffffffffffffffFo...o..',
    '.....orffffffffffffffffffro.oro.',
    '.....orffffffffffffffffffFo.orro',
    '.....orFffffffffffffffffFFo.orFo',
    '....orffFffffffFFffffffFffrorFo.',
    '....orfffFfffffFFfffffFfffForFo.',
    '....orffffFffffFFffffFffffForFo.',
    '....orffffFffffooffffFffffForFo.',
    '....orffffFffffooffffFffffForFo.',
    '....orffffFfFffooffFfFffffForFo.',
    '....orFFFFFFFFFooFFFFFFFFFForFo.',
    '.....oooooooooooooooooooooo.oo..',
    '................................',
    '................................',
  ],
  blink: [
    '................................',
    '........o..............o........',
    '.......oRo............oRo.......',
    '......oRFo............orRo......',
    '......orfRo..........oRfFo......',
    '.....oRfifRo........oRfifRo.....',
    '.....orfiifRooooooooRfiifFo.....',
    '....oRffiiffRRRRRRRRffiiffRo....',
    '....orffffffffffffffffffffFo....',
    '...oRffffffffffffffffffffffRo...',
    '..orffffffffffffffffffffffffro..',
    '..orffffFffFffffffffFffFffffFo..',
    '..orffffooooffffffffooooffffFo..',
    'hhhrffffffffffffffffffffffffFhhh',
    '..orfffffffffffnnfffffffffffFo..',
    '.hhrfffffffffofoofofffffffffFhh.',
    '...orfffffffffoffofffffffffFo...',
    '....orFffffffffffffffffffFFo....',
    '.....ooccccccccccccccccccoo.....',
    '......oCCCCCCCCttCCCCCCCCo......',
    '......orFFFFFFtTTtFFFFFFFo......',
    '......orfffffffttfffffffFo......',
    '......orffffffffffffffffFo...o..',
    '.....orffffffffffffffffffro.oro.',
    '.....orffffffffffffffffffFo.orro',
    '.....orFffffffffffffffffFFo.orFo',
    '....orffFffffffFFffffffFffrorFo.',
    '....orfffFfffffFFfffffFfffForFo.',
    '....orffffFffffFFffffFffffForFo.',
    '....orffffFffffooffffFffffForFo.',
    '....orffffFffffooffffFffffForFo.',
    '....orffffFfFffooffFfFffffForFo.',
    '....orFFFFFFFFFooFFFFFFFFFForFo.',
    '.....oooooooooooooooooooooo.oo..',
    '................................',
    '................................',
  ],
  wave: [
    '........o..............o........',
    '.......oRo............oRo.......',
    '.......oro............oro.......',
    '......oRFo............orRo......',
    '......orfRo..........oRfFo......',
    '.....oRfifRo........oRfifRo.....',
    '.....orfiifRooooooooRfiifFo.....',
    '....oRffiiffRRRRRRRRffiiffRo....',
    '....orffffffffffffffffffffFo....',
    '...oRffffffffffffffffffffffRo...',
    '..orffffffffffffffffffffffffro..',
    '..orfffffooffffffffffoofffffFo..',
    '..orffffoffoffffffffoffoffffFo..',
    'hhhrffffffffffffffffffffffffFhhh',
    '..orfffffffffffnnfffffffffffFo..',
    '.hhrfffffffffffmmfffffffffffFhh.',
    '...orfffffffffoMMofffffffffFo...',
    '....orFffffffffooffffffffFFo....',
    '.....ooccccccccccccccccccoo.....',
    '......oCCCCCCCCttCCCCCCCCo....o.',
    '......orFFFFFFtTTtFFFFFFFo...oro',
    '......orfffffffttfffffffFo..orFo',
    '......orffffffffffffffffFo..orFo',
    '.....orffffffffffffffffffroorFo.',
    '.....orffffffffffffffffffFoorFo.',
    '.....orFffffffffffffffffFFoorFo.',
    '....orffFffffffFFffffffFffrorFo.',
    '....orfffFfffffFFfffffFfffForFo.',
    '....orffffFffffFFffffFffffForFo.',
    '....orffffFffffooffffFffffForFo.',
    '....orffffFffffooffffFffffForFo.',
    '....orffffFfFffooffFfFffffForFo.',
    '....orFFFFFFFFFooFFFFFFFFFForFo.',
    '.....oooooooooooooooooooooo.oo..',
    '................................',
    '................................',
  ],
};

// One <rect> per run of a colour in a row; `cls` goes on the <svg>, `label` names it (otherwise decorative).
export function catSVG(frame = 'idle', { cls = 'cat', label = '' } = {}) {
  if (ART) {
    const src = artUrl(ART[frame] || ART.idle);
    return `<img class="${cls}" src="${src}" width="${ART.w * 4}" height="${ART.h * 4}" alt="${label || ART.alt || ''}" style="image-rendering: pixelated" draggable="false">`;
  }
  const rows = FRAMES[frame] || FRAMES.idle;
  const w = rows[0].length, h = rows.length;
  let rects = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < w;) {
      const c = row[x];
      let n = 1;
      while (x + n < w && row[x + n] === c) n++;
      if (c !== '.') rects += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${PALETTE[c]}"/>`;
      x += n;
    }
  });
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" width="${w * 4}" height="${h * 4}" shape-rendering="crispEdges" ${a11y} focusable="false">${rects}</svg>`;
}

// Brings a mounted cat to life: blinks every few seconds, meows (the wave frame) when `wave()` is called.
// Stays still with reduced motion. Returns { wave, stop }.
export function animateCat(box, { reduced = matchMedia('(prefers-reduced-motion: reduce)') } = {}) {
  let timer = 0, frame = 'idle';
  const show = (f) => { if (f !== frame) { frame = f; box.innerHTML = catSVG(f); } };
  const loop = () => {
    timer = setTimeout(() => {
      if (!reduced.matches && document.visibilityState === 'visible') { show('blink'); setTimeout(() => show('idle'), 160); }
      loop();
    }, 2600 + Math.random() * 2600);
  };
  box.innerHTML = catSVG('idle');
  loop();
  return {
    wave() { if (reduced.matches) return; show('wave'); setTimeout(() => show('idle'), 900); },
    stop() { clearTimeout(timer); },
  };
}
