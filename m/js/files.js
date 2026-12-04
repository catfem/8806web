// Production files for one member's card, made in the browser by the card maker (m/make.html):
//   card face SVG  CR80 card (85.6 × 54 mm) with 2 mm bleed, for a card printer or print shop
//   pin face SVG   a 58 mm button badge (70 mm cut circle; the art wraps round the edge)
//   laser DXF      the same card as a laser / CNC job: outline, keyring hole, engraved QR and text,
//                  and a pocket for a 25 mm NFC sticker
//   QR SVG         the code alone, at a set size in mm
// Sizes are in millimetres. Text is live text in the member's style fonts: convert it to outlines
// (Illustrator: Type → Create Outlines) before sending a file to a printer.
import { qrMatrix, qrPath } from './qr.js';
import { pick, cardNo, esc, styleOf } from './render.js';

// Print colours per card style (RGB; the print shop converts).
const INK = {
  drawing: { bg: '#121316', fg: '#f2f2f3', sub: '#a8aab1', acc: '#6aa5ff', line: '#3a3d44', display: "'Archivo', 'Arial Black', sans-serif" },
  y2k: { bg: '#171a33', fg: '#eeedfb', sub: '#c3c2df', acc: '#ff9ccb', line: '#535a8a', display: "'Syne', 'Arial Black', sans-serif" },
  blueprint: { bg: '#163381', fg: '#ffffff', sub: '#d4defc', acc: '#ffffff', line: '#8fa3dc', display: "'Archivo', 'Arial Black', sans-serif" },
  pit: { bg: '#141417', fg: '#f4f4f1', sub: '#bdbdb6', acc: '#ffd23f', line: '#3c3c43', display: "'Archivo', 'Arial Black', sans-serif" },
  card: { bg: '#f7f3ea', fg: '#1f2c5c', sub: '#3f4a72', acc: '#2a4fbf', line: '#c8bfa9', display: "'Archivo', 'Arial Black', sans-serif" },
};
const MONO = "'JetBrains Mono', 'Courier New', monospace";
const BODY = "'Inter', 'Helvetica Neue', Arial, sans-serif";
const n2 = (v) => Math.round(v * 1000) / 1000;

// A nickname's font size so it fits a width (mm): a rough per-character width for a heavy wide face.
function fit(text, max, width) {
  const units = Array.from(text).reduce((s, ch) => s + (/[⺀-鿿가-힯＀-￯]/.test(ch) ? 1 : 0.68), 0) || 1;
  return n2(Math.min(max, width / units));
}

const nfcGlyph = (x, y, s, color) =>
  `<g transform="translate(${x} ${y}) scale(${s / 24})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round"><path d="M6.5 8.5a5 5 0 0 1 0 7M9.5 6a8.5 8.5 0 0 1 0 12M12.5 3.5a12 12 0 0 1 0 17"/></g>`;

// The QR on a white tile: x, y = top-left of the tile, size = tile size (mm); the code fills it with a
// 2-module quiet zone inside the tile.
function qrTile(url, x, y, size, round = 1.2) {
  const m = qrMatrix(url);
  const s = size / (m.n + 4);
  return `<g id="qr"><rect x="${n2(x)}" y="${n2(y)}" width="${n2(size)}" height="${n2(size)}" rx="${round}" fill="#ffffff"/>` +
    `<path transform="translate(${n2(x + 2 * s)} ${n2(y + 2 * s)}) scale(${n2(s)})" d="${qrPath(m)}" fill="#000000"/></g>`;
}

function decor(style, k, x0, y0, w, h) {
  if (style === 'y2k') {
    return `<defs><linearGradient id="bar" x1="0" x2="1"><stop offset="0" stop-color="#f7aad1"/><stop offset=".42" stop-color="#c7b9ff"/><stop offset="1" stop-color="#8fb2ff"/></linearGradient></defs>` +
      `<rect x="${x0}" y="${y0}" width="${w}" height="${n2(11 - y0)}" fill="url(#bar)"/>`;
  }
  if (style === 'pit') {
    let s = `<defs><pattern id="haz" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="6" fill="#ffd23f"/><rect x="3" width="3" height="6" fill="#111111"/></pattern></defs>`;
    s += `<rect x="${x0}" y="${y0}" width="${w}" height="${n2(4.5 - y0)}" fill="url(#haz)"/>`;
    return s;
  }
  if (style === 'blueprint') {
    let s = `<g stroke="#ffffff" stroke-opacity=".12" stroke-width=".15">`;
    for (let x = Math.ceil(x0 / 5) * 5; x <= x0 + w; x += 5) s += `<line x1="${x}" y1="${y0}" x2="${x}" y2="${n2(y0 + h)}"/>`;
    for (let y = Math.ceil(y0 / 5) * 5; y <= y0 + h; y += 5) s += `<line x1="${x0}" y1="${y}" x2="${n2(x0 + w)}" y2="${y}"/>`;
    return s + `</g><rect x="2" y="2" width="81.6" height="50" fill="none" stroke="#ffffff" stroke-width=".35"/>`;
  }
  if (style === 'card') return `<rect x="2.2" y="2.2" width="81.2" height="49.6" rx="2.2" fill="none" stroke="${k.line}" stroke-width=".3"/>`;
  // drawing: "+" ticks in the corners of the safe area
  return [[3, 3], [82.6, 3], [3, 51], [82.6, 51]].map(([x, y]) => `<path d="M${x - 1.2} ${y}h2.4M${x} ${y - 1.2}v2.4" stroke="#6e7179" stroke-width=".2"/>`).join('');
}

// CR80 card face, 85.6 × 54 mm trim, 2 mm bleed all round (the document is 89.6 × 58 mm).
export function cardFaceSVG(m, url, lang = 'en') {
  const style = styleOf(m);
  const k = INK[style];
  const B = 2;
  const nick = String(m.nickname || '');
  const top = [cardNo(m), 'FRC 8806 · OLPDL'].filter(Boolean).join('  ·  ');
  const role = pick(m.role, lang);
  const name = pick(m.name, lang);
  const ty = style === 'y2k' ? 7 : 8.2;
  const topInk = style === 'y2k' ? '#160f26' : k.sub;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${85.6 + 2 * B}mm" height="${54 + 2 * B}mm" viewBox="${-B} ${-B} ${85.6 + 2 * B} ${54 + 2 * B}">
  <title>${esc(nick)} · FRC 8806 member card (front)</title>
  <desc>CR80 card, 85.6 × 54 mm trim (corner radius 3.18 mm), 2 mm bleed on every side. Keep text 3 mm inside the trim. Outline the text before printing. Card link: ${esc(url)}</desc>
  <g id="background"><rect x="${-B}" y="${-B}" width="${85.6 + 2 * B}" height="${54 + 2 * B}" fill="${k.bg}"/>${decor(style, k, -B, -B, 85.6 + 2 * B, 54 + 2 * B)}</g>
  <g id="text">
    <text x="5" y="${ty}" font-family="${MONO}" font-size="2.4" letter-spacing=".25" fill="${topInk}">${esc(top.toUpperCase())}</text>
    ${style === 'drawing' || style === 'card' ? `<line x1="5" y1="10.6" x2="80.6" y2="10.6" stroke="${k.line}" stroke-width=".25"/>` : ''}
    <text x="5" y="25" font-family="${k.display}" font-weight="800" font-size="${fit(nick, 10, 48)}" fill="${style === 'pit' ? k.acc : k.fg}">${esc(nick)}</text>
    ${name ? `<text x="5" y="31" font-family="${BODY}" font-weight="600" font-size="3.1" fill="${k.fg}">${esc(name)}</text>` : ''}
    ${role ? `<text x="5" y="${name ? 35.6 : 31}" font-family="${BODY}" font-size="2.8" fill="${k.sub}">${esc(role)}</text>` : ''}
    ${nfcGlyph(4.2, 43.6, 5.4, k.acc)}
    <text x="10.4" y="47.6" font-family="${MONO}" font-size="2.3" letter-spacing=".2" fill="${k.acc}">${lang === 'zh' ? '嗶一下或掃描' : 'TAP OR SCAN'}</text>
  </g>
  ${qrTile(url, 57.6, 16.5, 23)}
</svg>
`;
}

// A 58 mm button badge: the art fills the 70 mm cut circle and wraps over the edge; keep it inside the
// middle 52 mm.
export function pinFaceSVG(m, url, lang = 'en') {
  const style = styleOf(m);
  const k = INK[style];
  const nick = String(m.nickname || '');
  const role = pick(m.role, lang);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="70mm" height="70mm" viewBox="-35 -35 70 70">
  <title>${esc(nick)} · FRC 8806 member pin (58 mm button)</title>
  <desc>For a 58 mm button maker: cut on the 70 mm circle; the visible face is the middle 58 mm circle. Put an NFC sticker (25 mm round, NTAG213) on the back of the badge. Card link: ${esc(url)}</desc>
  <defs><clipPath id="cut"><circle r="35"/></clipPath></defs>
  <g id="background" clip-path="url(#cut)">
    <circle r="35" fill="${k.bg}"/>
    ${style === 'pit' ? `<defs><pattern id="haz" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="6" fill="#ffd23f"/><rect x="3" width="3" height="6" fill="#111111"/></pattern></defs><path d="M-35 0a35 35 0 0 1 70 0h-11a24 24 0 0 0-48 0Z" fill="url(#haz)"/>` : ''}
    ${style === 'y2k' ? '<defs><linearGradient id="bar" x1="0" x2="1"><stop offset="0" stop-color="#f7aad1"/><stop offset=".42" stop-color="#c7b9ff"/><stop offset="1" stop-color="#8fb2ff"/></linearGradient></defs><rect x="-35" y="-35" width="70" height="13" fill="url(#bar)"/>' : ''}
    <circle r="26.6" fill="none" stroke="${k.line}" stroke-width=".3"/>
  </g>
  <g id="text" text-anchor="middle">
    <text y="-17.5" font-family="${MONO}" font-size="2.6" letter-spacing=".3" fill="${style === 'y2k' ? '#eeedfb' : k.sub}">${esc([cardNo(m), 'FRC 8806'].filter(Boolean).join(' · '))}</text>
    <text y="-6" font-family="${k.display}" font-weight="800" font-size="${fit(nick, 9, 40)}" fill="${style === 'pit' ? k.acc : k.fg}">${esc(nick)}</text>
    ${role ? `<text y="-0.6" font-family="${BODY}" font-size="2.7" fill="${k.sub}">${esc(role)}</text>` : ''}
  </g>
  ${qrTile(url, -8.5, 3, 17, 1)}
</svg>
`;
}

// The code alone: size mm square including a 4-module quiet zone.
export function qrFileSVG(url, size = 25) {
  const m = qrMatrix(url);
  const s = m.n + 8;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}mm" height="${size}mm" viewBox="0 0 ${s} ${s}" shape-rendering="crispEdges">
  <title>QR code: ${esc(url)}</title>
  <rect width="${s}" height="${s}" fill="#ffffff"/><path d="${qrPath(m, 4)}" fill="#000000"/>
</svg>
`;
}

// ------------------------------------------------------------------ DXF (R12, millimetres)

// Text in an R12 file is single-byte; anything else goes in as \U+XXXX, which CAD and laser software read.
const ASCII = { '·': '-', '•': '-', '–': '-', '—': '-', '‘': "'", '’': "'", '“': '"', '”': '"', '…': '...', '×': 'x' };
const dxfText = (s) => Array.from(String(s)).map((ch) => ASCII[ch] ?? ch).map((ch) => {
  const c = ch.codePointAt(0);
  return c < 128 ? ch : c <= 0xffff ? `\\U+${c.toString(16).toUpperCase().padStart(4, '0')}` : '?';
}).join('');

class Dxf {
  constructor() { this.layers = []; this.ents = []; }
  layer(name, color) { this.layers.push([name, color]); return this; }
  poly(layer, pts, closed = true) { // pts: [x, y, bulge?]
    const e = ['0', 'POLYLINE', '8', layer, '66', '1', '70', closed ? '1' : '0', '10', '0', '20', '0', '30', '0'];
    for (const [x, y, b] of pts) {
      e.push('0', 'VERTEX', '8', layer, '10', n2(x), '20', n2(y), '30', '0');
      if (b) e.push('42', n2(b));
    }
    e.push('0', 'SEQEND', '8', layer);
    this.ents.push(...e);
  }
  rect(layer, x, y, w, h) { this.poly(layer, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]); }
  rrect(layer, x, y, w, h, r) {
    const b = Math.tan(Math.PI / 8); // a 90° arc
    this.poly(layer, [[x + r, y], [x + w - r, y, b], [x + w, y + r], [x + w, y + h - r, b], [x + w - r, y + h], [x + r, y + h, b], [x, y + h - r], [x, y + r, b]]);
  }
  circle(layer, x, y, r) { this.ents.push('0', 'CIRCLE', '8', layer, '10', n2(x), '20', n2(y), '30', '0', '40', n2(r)); }
  text(layer, x, y, h, s) { this.ents.push('0', 'TEXT', '8', layer, '10', n2(x), '20', n2(y), '30', '0', '40', n2(h), '1', dxfText(s)); }
  toString() {
    const out = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '9', '$MEASUREMENT', '70', '1', '0', 'ENDSEC',
      '0', 'SECTION', '2', 'TABLES',
      '0', 'TABLE', '2', 'LTYPE', '70', '1', '0', 'LTYPE', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0', '0', 'ENDTAB',
      '0', 'TABLE', '2', 'LAYER', '70', String(this.layers.length)];
    for (const [name, color] of this.layers) out.push('0', 'LAYER', '2', name, '70', '0', '62', String(color), '6', 'CONTINUOUS');
    out.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES', ...this.ents, '0', 'ENDSEC', '0', 'EOF');
    return out.join('\r\n') + '\r\n';
  }
}

// QR modules as rectangles (one per run in a row), top-left at (x, top), module size s, y up.
function dxfQR(d, layer, m, x, top, s, inverse) {
  if (inverse) d.rect(layer, x - 2 * s, top - (m.n + 2) * s, (m.n + 4) * s, (m.n + 4) * s); // with the modules inside: even-odd fill engraves round them
  for (let r = 0; r < m.n; r++) {
    for (let c = 0; c < m.n;) {
      if (!m.dark(r, c)) { c++; continue; }
      let k = 1;
      while (c + k < m.n && m.dark(r, c + k)) k++;
      d.rect(layer, x + c * s, top - (r + 1) * s, k * s, s);
      c += k;
    }
  }
}

// The card as a laser / CNC job, drawn from the front, origin at the bottom-left corner.
export function laserDXF(m, url, lang = 'en') {
  const W = 85.6, H = 54, R = 3.18;
  const d = new Dxf()
    .layer('CUT', 1)                 // red: cut through
    .layer('CUT_KEYRING_HOLE', 6)    // magenta: optional 5 mm hole
    .layer('ENGRAVE_QR', 5)          // blue: fill-engrave on light stock (modules come out dark)
    .layer('ENGRAVE_QR_INVERSE', 4)  // cyan: fill-engrave on dark stock (even-odd: engraves round the modules)
    .layer('ENGRAVE_TEXT', 3)        // green
    .layer('NFC_POCKET', 30)         // orange: 25.5 mm pocket, 0.6 mm deep, on the back
    .layer('NOTES', 8);              // grey: notes beside the part (do not cut)
  d.rrect('CUT', 0, 0, W, H, R);
  d.circle('CUT_KEYRING_HOLE', W - 5.5, H - 5.5, 2.5);
  const qm = qrMatrix(url);
  const size = 21; // the code, without quiet zone
  const s = size / qm.n;
  const qx = W - 5 - size - 2 * s, qtop = H - 13;
  dxfQR(d, 'ENGRAVE_QR', qm, qx, qtop, s, false);
  dxfQR(d, 'ENGRAVE_QR_INVERSE', qm, qx, qtop, s, true);
  const nick = String(m.nickname || '');
  d.text('ENGRAVE_TEXT', 5, H - 8, 2.4, [cardNo(m), 'FRC 8806'].filter(Boolean).join(' / '));
  d.text('ENGRAVE_TEXT', 5, H - 22, fit(nick, 8, 44) * 0.72, nick); // CAD text height is cap height
  const role = pick(m.role, lang);
  if (role) d.text('ENGRAVE_TEXT', 5, H - 28.5, 2.6, role);
  d.text('ENGRAVE_TEXT', 5, 5, 2.2, lang === 'zh' ? '嗶一下或掃描' : 'TAP OR SCAN');
  d.circle('NFC_POCKET', 22, 21, 12.75);
  const notes = [
    `FRC 8806 member card: ${nick}`,
    'CR80 85.6 x 54 mm, R3.18 corners, units mm. Stock: 3 mm birch ply or 3 mm acrylic.',
    'CUT: cut through. CUT_KEYRING_HOLE: optional.',
    'ENGRAVE_QR on light stock; ENGRAVE_QR_INVERSE (even-odd fill) on dark stock. Test-scan first.',
    'NFC_POCKET: 25.5 mm, 0.6 mm deep, from the BACK (mirror it when you flip the card).',
    'Sticker: NTAG213 or NTAG215, 25 mm round. Write the link: ' + url,
    'Text is DXF text: check the font in your laser software (or engrave the outlined text from the card face SVG).',
  ];
  notes.forEach((t, i) => d.text('NOTES', 0, -8 - i * 4, 2.2, t));
  return d.toString();
}
