// Hex, the Y2K edition's desktop helper: an original pixel character (a student engineer with a lilac
// bob, a hex-nut hair clip, the team's navy hoodie and a wrench), drawn for this site. Three frames,
// 32 × 36 pixels each, one letter per pixel ('.' is empty); hexSVG() turns a frame into crisp SVG rects.
// Shared by the main site's easter egg (egg.js) and the Y2K edition (y2k/assets/js/helper.js).

// Swap-in art: to use other pixel art for the helper, put its frames in assets/img/mascot/ (PNG or GIF,
// one size for all frames, drawn at 1x: they are scaled up crisply) and fill in ART. Every Hex on the site
// (the boot screen, the Y2K helper and its tray button) then uses those images instead of the frames below.
// `name` is what the helper calls itself (default Hex). `credit` is a line shown under the art wherever it
// appears: use it to announce fan art and its artist. Both are one string or { en, zh }. See
// assets/img/mascot/README.md.
export const ART = null; // e.g. { idle: 'idle.png', blink: 'blink.png', wave: 'wave.png', w: 32, h: 36, alt: '', name: 'Hex', credit: { en: 'Fan art by …', zh: '同人創作：…' } }
const artUrl = (f) => new URL(`../img/mascot/${f}`, import.meta.url).href;
const pick = (v, zh) => (v && typeof v === 'object' ? (zh ? v.zh || v.en : v.en || v.zh) : v) || '';
export const helperName = (zh = false) => (ART && pick(ART.name, zh)) || 'Hex';
export const artCredit = (zh = false) => (ART ? pick(ART.credit, zh) : '');

export const PALETTE = {
  'o': '#1b1430',
  'h': '#c9b6ff',
  'H': '#9884e4',
  'L': '#f1eaff',
  's': '#ffe4d8',
  'S': '#f2bba9',
  'w': '#ffffff',
  'e': '#232a6e',
  'b': '#6f8fff',
  'B': '#b5c8ff',
  'p': '#ff9ccb',
  'm': '#b8325e',
  'y': '#ffe9a8',
  'Y': '#caa54e',
  'n': '#2c3c7c',
  'N': '#1d2858',
  'k': '#2a6df4',
  'g': '#dfe1ee',
  'G': '#8a90b8',
  'l': '#2b2440',
  'T': '#fff4fa'
};

export const FRAMES = {
  idle: [
    '..............oo................',
    '.............ohLo...............',
    '.............ohho...............',
    '..........ooooHhooo.............',
    '........oohhhhhhhhhoo...........',
    '.......ohhLLhhhhhhhhhho.........',
    '......ohhLhhhhhhhhhhhhhho.ooo...',
    '.....ohhhhhhhhhhhhhhhhhhhooyyYo.',
    '.....ohhhhhhHhhhhhhHhhhhhhoyoYo.',
    '....ohhhhhhHhhhhhhhhHhhhhhoYYYo.',
    '....ohhhhhHsHhhhhhhHsHhhhhhooo..',
    '....ohhhhHssshhhhhhsssHhhhho....',
    '....ohhhHsssssHhhHsssssHhhho....',
    '....ohhhsooossssssssooossHhho...',
    '....ohhHsobBossssssobBoshhho....',
    '....ohhhsoewossssssoewoshhho....',
    '....ohhhsoeeossssssoeeoShhho....',
    '....ohhhspoossssssssoopShhho....',
    '.....ohhhsppsssmmsssppsShho.....',
    '.....ohhhSsssssssssssssSho......',
    '......oohhSSssssssssssShoo......',
    '........oooSSSSSSSSSooo.........',
    '.......ookknoooooooonkkoo.......',
    '......onnnnnknnnnnknnnnnno......',
    '.....onnnnnnknwwwnknnnnnnno.....',
    '....onnnnnnnknwkwnknnnnnnnno....',
    '....onnnonnnnnwwwnnnnnnonnno....',
    '....onnno.nnnnnnnnnnnn.onnno....',
    '....ossso.nnnnnnnnnnnn.osssso...',
    '....osSso.NNNNNNNNNNNN.osSSso...',
    '.....ooo..onnnnoonnnnno..ogo....',
    '..........onnnno.onnnno..oGo....',
    '...........olllo.ollo...ogggo...',
    '...........olllo.ollo...og.go...',
    '..........oTppTo.oTppo..oo.oo...',
    '..........oooooo.ooooo..........',
  ],
  blink: [
    '..............oo................',
    '.............ohLo...............',
    '.............ohho...............',
    '..........ooooHhooo.............',
    '........oohhhhhhhhhoo...........',
    '.......ohhLLhhhhhhhhhho.........',
    '......ohhLhhhhhhhhhhhhhho.ooo...',
    '.....ohhhhhhhhhhhhhhhhhhhooyyYo.',
    '.....ohhhhhhHhhhhhhHhhhhhhoyoYo.',
    '....ohhhhhhHhhhhhhhhHhhhhhoYYYo.',
    '....ohhhhhHsHhhhhhhHsHhhhhhooo..',
    '....ohhhhHssshhhhhhsssHhhhho....',
    '....ohhhHsssssHhhHsssssHhhho....',
    '....ohhhsssssssssssssssssHhho...',
    '....ohhHsssssssssssssssshhho....',
    '....ohhhsooooossssooooosHhho....',
    '....ohhhosssssossossssoShhho....',
    '....ohhhspppssssssssspppShhho...',
    '.....ohhhsppsssmmsssppsShho.....',
    '.....ohhhSsssssssssssssSho......',
    '......oohhSSssssssssssShoo......',
    '........oooSSSSSSSSSooo.........',
    '.......ookknoooooooonkkoo.......',
    '......onnnnnknnnnnknnnnnno......',
    '.....onnnnnnknwwwnknnnnnnno.....',
    '....onnnnnnnknwkwnknnnnnnnno....',
    '....onnnonnnnnwwwnnnnnnonnno....',
    '....onnno.nnnnnnnnnnnn.onnno....',
    '....ossso.nnnnnnnnnnnn.osssso...',
    '....osSso.NNNNNNNNNNNN.osSSso...',
    '.....ooo..onnnnoonnnnno..ogo....',
    '..........onnnno.onnnno..oGo....',
    '...........olllo.ollo...ogggo...',
    '...........olllo.ollo...og.go...',
    '..........oTppTo.oTppo..oo.oo...',
    '..........oooooo.ooooo..........',
  ],
  wave: [
    '..............oo................',
    '.............ohLo...............',
    '.............ohho...............',
    '..........ooooHhooo.............',
    '........oohhhhhhhhhoo...........',
    '.......ohhLLhhhhhhhhhho.........',
    '......ohhLhhhhhhhhhhhhhho.ooo...',
    '.....ohhhhhhhhhhhhhhhhhhhooyyYo.',
    '.....ohhhhhhHhhhhhhHhhhhhhoyoYo.',
    '....ohhhhhhHhhhhhhhhHhhhhhoYYYo.',
    '....ohhhhhHsHhhhhhhHsHhhhhhooo..',
    '....ohhhhHssshhhhhhsssHhhhho....',
    '....ohhhHsssssHhhHsssssHhhho....',
    '....ohhhsooossssssssooossHhho...',
    '....ohhHsobBossssssobBoshhho....',
    '....ohhhsoewossssssoewoshhho....',
    '....ohhhsoeeossssssoeeoShhho....',
    '....ohhhspoossssssssoopShhho....',
    '.....ohhhsppsssmmsssppsShho.....',
    '.....ohhhSsssssssssssssSho......',
    '......oohhSSssssssssssShoo......',
    '........oooSSSSSSSSSooo.........',
    '.......ookknoooooooonkkoo..oo.oo',
    '......onnnnnknnnnnknnnnnno.og.go',
    '.....onnnnnnknwwwnknnnnnnnoogggo',
    '....onnnnnnnknwkwnknnnnnnnnoGo..',
    '....onnnonnnnnwwwnnnnnnnnnnssgo.',
    '....onnno.nnnnnnnnnnnn.onnsSSo..',
    '....ossso.nnnnnnnnnnnn.onnoo....',
    '....osSso.NNNNNNNNNNNN.ooo......',
    '.....ooo..onnnnoonnnnno.........',
    '..........onnnno.onnnno.........',
    '...........olllo.ollo...........',
    '...........olllo.ollo...........',
    '..........oTppTo.oTppo..........',
    '..........oooooo.ooooo..........',
  ],
};

// One <rect> per run of a colour in a row; `cls` goes on the <svg>, `label` names it (otherwise decorative).
export function hexSVG(frame = 'idle', { cls = 'hex', label = '' } = {}) {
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

// Brings a mounted Hex to life: blinks every few seconds, waves when `wave()` is called. Stays still with
// reduced motion. Returns { wave, stop }.
export function animateHex(box, { reduced = matchMedia('(prefers-reduced-motion: reduce)') } = {}) {
  let timer = 0, frame = 'idle';
  const show = (f) => { if (f !== frame) { frame = f; box.innerHTML = hexSVG(f); } };
  const loop = () => {
    timer = setTimeout(() => {
      if (!reduced.matches && document.visibilityState === 'visible') { show('blink'); setTimeout(() => show('idle'), 140); }
      loop();
    }, 2600 + Math.random() * 2600);
  };
  box.innerHTML = hexSVG('idle');
  loop();
  return {
    wave() { if (reduced.matches) return; show('wave'); setTimeout(() => show('idle'), 900); },
    stop() { clearTimeout(timer); },
  };
}
