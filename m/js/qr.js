// QR codes for the member cards, drawn from the vendored qrcode-generator (MIT, Kazuhiko Arase).
import { qrcode } from '../../assets/vendor/qrcode/qrcode.mjs';

// The module grid for text: { n, dark(row, col) }. Type 0 picks the smallest version that fits.
// Level M (15% recovery) keeps a short card link at version 3 (29 modules), easy to engrave and scan.
export function qrMatrix(text, ecl = 'M') {
  const q = qrcode(0, ecl);
  q.addData(String(text));
  q.make();
  const n = q.getModuleCount();
  return { n, dark: (r, c) => q.isDark(r, c) };
}

// One SVG path per code: each row's dark runs become rectangles (crisp at any size, small file).
export function qrPath(m, quiet = 0) {
  let d = '';
  for (let r = 0; r < m.n; r++) {
    for (let c = 0; c < m.n;) {
      if (!m.dark(r, c)) { c++; continue; }
      let k = 1;
      while (c + k < m.n && m.dark(r, c + k)) k++;
      d += `M${c + quiet} ${r + quiet}h${k}v1h-${k}z`;
      c += k;
    }
  }
  return d;
}

export function qrSVG(text, { ecl = 'M', quiet = 4, fg = '#000', bg = '#fff', cls = '', label = '' } = {}) {
  const m = qrMatrix(text, ecl);
  const s = m.n + quiet * 2;
  const a11y = label ? `role="img" aria-label="${label.replace(/[&<>"]/g, '')}"` : 'aria-hidden="true"';
  return `<svg xmlns="http://www.w3.org/2000/svg"${cls ? ` class="${cls}"` : ''} viewBox="0 0 ${s} ${s}" shape-rendering="crispEdges" ${a11y}>` +
    (bg ? `<rect width="${s}" height="${s}" fill="${bg}"/>` : '') +
    `<path d="${qrPath(m, quiet)}" fill="${fg}"/></svg>`;
}

// A PNG of the code (px per module), for printing services and chat apps that won't take SVG.
export function qrPNG(text, { ecl = 'M', quiet = 4, scale = 16 } = {}) {
  const m = qrMatrix(text, ecl);
  const s = (m.n + quiet * 2) * scale;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, s, s);
  g.fillStyle = '#000';
  for (let r = 0; r < m.n; r++) for (let c = 0; c < m.n; c++) if (m.dark(r, c)) g.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
  return new Promise((res) => cv.toBlob(res, 'image/png'));
}
