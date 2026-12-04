// After make.py: PDFs of the heat-transfer sheets (print these at 100%) and PNG previews of every file,
// plus merch/previews/overview.png. Needs Playwright with Chromium.
//   node tools/merch/production/export.cjs
const path = require('path');
const fs = require('fs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.PW_PATH || 'playwright')); }

const OUT = path.resolve(__dirname, '../../../merch');
const manifest = JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json'), 'utf8'));
const PX = 5; // preview pixels per mm (capped below)

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  fs.mkdirSync(path.join(OUT, 'previews'), { recursive: true });
  const shots = [];
  for (const f of manifest.filter((m) => m.file.endsWith('.svg'))) {
    const src = fs.readFileSync(path.join(OUT, f.file), 'utf8').replace(/<\?xml[^>]*>/, '');
    // PDF: the transfer sheets, at their real size
    if (f.file.startsWith('heat-transfer/')) {
      await p.setContent(`<style>@page{size:${f.w}mm ${f.h}mm;margin:0}html,body{margin:0}svg{display:block}</style>${src}`);
      await p.pdf({ path: path.join(OUT, f.file.replace(/\.svg$/, '.pdf')), width: `${f.w}mm`, height: `${f.h}mm`, printBackground: true });
    }
    // preview: a light grid behind cut files, the sheet as it is otherwise
    const k = Math.min(PX, 900 / Math.max(f.w, f.h));
    const sized = src.replace(/width="[\d.]+mm" height="[\d.]+mm"/, `width="${(f.w * k).toFixed(0)}" height="${(f.h * k).toFixed(0)}"`);
    await p.setViewportSize({ width: Math.ceil(f.w * k), height: Math.ceil(f.h * k) });
    await p.setContent(`<style>html,body{margin:0;background:#fff}svg{display:block}</style>${sized}`);
    const png = path.join(OUT, 'previews', f.file.replace(/\//g, '__').replace(/\.svg$/, '.png'));
    await p.locator('svg').screenshot({ path: png });
    shots.push({ png, title: f.title, file: f.file });
  }
  // overview: the proofs, the transfer sheets and the laser / CNC drawings
  const pick = shots.filter((s) => /proof|A4|laser\/|cnc\//.test(s.file) && !/blanks-600/.test(s.file));
  const cells = pick.map((s) => `<figure><img src="data:image/png;base64,${fs.readFileSync(s.png).toString('base64')}"><figcaption>${s.file}</figcaption></figure>`).join('');
  await p.setViewportSize({ width: 1600, height: 900 });
  await p.setContent(`<style>body{margin:0;padding:16px;background:#e9e9ec;font:12px/1.3 ui-monospace,monospace;display:grid;grid-template-columns:repeat(6,1fr);gap:12px}
    figure{margin:0;background:#fff;padding:8px;display:flex;flex-direction:column;gap:6px}img{width:100%;height:180px;object-fit:contain}</style>${cells}`, { waitUntil: 'load' });
  await p.screenshot({ path: path.join(OUT, 'previews', 'overview.png'), fullPage: true });
  await b.close();
  console.log(`${shots.length} previews, PDFs for the transfer sheets, overview.png`);
})();
