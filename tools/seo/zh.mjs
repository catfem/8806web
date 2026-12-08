// The Chinese copy of a page, for tools/seo/build.mjs. Search engines read a page's language from the text
// in its HTML, so each public page gets a twin under zh/ (zh/index.html, zh/results/index.html, …) with the
// Chinese already in the markup: every element's data-zh replaces its English content, data-zh-alt,
// data-zh-aria, data-zh-placeholder and data-zh-content replace alt, aria-label, placeholder and content,
// and <html lang> becomes zh-Hant. The scripts then run as they always did, in Chinese.
//
// zh/ mirrors the site one folder down, so a relative link to another page that has a Chinese copy stays
// as it is (results/ from zh/ is zh/results/), and every other relative address (assets, the Y2K edition)
// gets one more ../ in front. Addresses inside inline scripts are changed only where they are quoted paths
// to assets/ (the import map, inline module imports).
//
// No dependencies: a small tag scanner that understands quoted attributes (data-zh values hold markup),
// comments, and raw-text elements (script, style, textarea, title).

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);

// Start and end tags with their positions. Raw-text elements are not looked into; their text range is kept.
function scan(html) {
  const lower = html.toLowerCase();
  const out = [];
  const space = (c) => c === ' ' || c === '\n' || c === '\t' || c === '\r' || c === '\f';
  let i = 0;
  for (;;) {
    const lt = html.indexOf('<', i);
    if (lt < 0) break;
    if (html.startsWith('<!--', lt)) { const e = html.indexOf('-->', lt + 4); i = e < 0 ? html.length : e + 3; continue; }
    if (html[lt + 1] === '!' || html[lt + 1] === '?') { const e = html.indexOf('>', lt); i = e < 0 ? html.length : e + 1; continue; }
    if (html[lt + 1] === '/') {
      const m = /^<\/([a-zA-Z][\w:-]*)\s*>/.exec(html.slice(lt, lt + 80));
      if (m) out.push({ end: true, name: m[1].toLowerCase(), start: lt, stop: lt + m[0].length });
      i = lt + (m ? m[0].length : 2);
      continue;
    }
    const nm = /^<([a-zA-Z][\w:-]*)/.exec(html.slice(lt, lt + 80));
    if (!nm) { i = lt + 1; continue; }
    let j = lt + nm[0].length;
    const attrs = [];
    let selfClosing = false;
    while (j < html.length) {
      while (space(html[j])) j++;
      if (html[j] === '>') { j++; break; }
      if (html[j] === '/' && html[j + 1] === '>') { selfClosing = true; j += 2; break; }
      const an = /^[^\s"'>/=]+/.exec(html.slice(j, j + 200));
      if (!an) { j++; continue; }
      const name = an[0];
      j += name.length;
      let k = j;
      while (space(html[k])) k++;
      if (html[k] !== '=') { attrs.push({ name, value: null }); continue; }
      k++;
      while (space(html[k])) k++;
      const q = html[k];
      if (q === '"' || q === "'") {
        const e = html.indexOf(q, k + 1);
        attrs.push({ name, value: html.slice(k + 1, e), q });
        j = e + 1;
      } else {
        const uv = /^[^\s>]+/.exec(html.slice(k, k + 2000))[0];
        attrs.push({ name, value: uv, q: '"' });
        j = k + uv.length;
      }
    }
    const tag = { name: nm[1].toLowerCase(), tagName: nm[1], attrs, selfClosing, start: lt, stop: j };
    out.push(tag);
    if (RAW.has(tag.name) && !selfClosing) {
      let e = lower.indexOf(`</${tag.name}`, j);
      if (e < 0) e = html.length;
      tag.raw = [j, e];
      i = e;
    } else i = j;
  }
  return out;
}

const attr = (t, n) => t.attrs.find((a) => a.name.toLowerCase() === n);
// An attribute value as the browser reads it (getAttribute), which is the HTML that data-zh puts in place.
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|quot|amp|lt|gt|apos);/gi, (m, e) => {
  const k = e.toLowerCase();
  if (k[0] === '#') return String.fromCodePoint(k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
  return { quot: '"', amp: '&', lt: '<', gt: '>', apos: "'" }[k];
});
const serialize = (t) => `<${t.tagName}${t.attrs.map((a) => (a.value == null ? ` ${a.name}` : ` ${a.name}=${a.q}${a.value}${a.q}`)).join('')}${t.selfClosing ? ' />' : '>'}`;

// 1. Every element with data-zh gets its Chinese content (what i18n.js does in the browser).
function swapText(html) {
  const T = scan(html);
  let out = '';
  let pos = 0;
  for (let k = 0; k < T.length; k++) {
    const t = T[k];
    if (t.end || t.start < pos) continue;
    const zh = attr(t, 'data-zh');
    if (!zh || zh.value == null || VOID.has(t.name) || t.selfClosing) continue;
    let to;
    if (t.raw) to = t.raw[1];
    else {
      let depth = 1;
      let m = k + 1;
      for (; m < T.length; m++) {
        const u = T[m];
        if (u.name !== t.name) continue;
        if (u.end) { if (--depth === 0) break; } else if (!u.selfClosing) depth++;
      }
      if (m >= T.length) throw new Error(`no </${t.name}> for the data-zh element at character ${t.start}`);
      to = T[m].start;
    }
    out += html.slice(pos, t.stop) + decode(zh.value);
    pos = to;
  }
  return out + html.slice(pos);
}

// 2. Attributes (language, Chinese alt / aria-label / placeholder / content) and addresses one folder down.
function fixAttributes(html, url) {
  const T = scan(html);
  const script = (s) => s.replace(/(["'])((?:\.\.?\/)*assets\/[^"'\s]*)\1/g, (m, q, u) => q + url(u) + q);
  const style = (s) => s.replace(/url\((['"]?)([^'")]+)\1\)/g, (m, q, u) => `url(${q}${url(u)}${q})`);
  let out = '';
  let pos = 0;
  for (const t of T) {
    if (t.end) continue;
    let changed = false;
    const set = (n, v, q = '"') => {
      const a = attr(t, n);
      if (a) { if (a.value === v) return; a.value = v; a.q = q; } else t.attrs.push({ name: n, value: v, q });
      changed = true;
    };
    if (t.name === 'html') set('lang', 'zh-Hant');
    for (const [from, to] of [['data-zh-alt', 'alt'], ['data-zh-aria', 'aria-label'], ['data-zh-placeholder', 'placeholder'], ['data-zh-content', 'content']]) {
      const a = attr(t, from);
      if (a && a.value != null) set(to, a.value, a.q);
    }
    for (const n of ['src', 'href', 'poster']) {
      const a = attr(t, n);
      if (a && a.value != null) set(n, url(a.value), a.q);
    }
    const ss = attr(t, 'srcset');
    if (ss && ss.value) set('srcset', ss.value.split(',').map((part) => { const [u, ...d] = part.trim().split(/\s+/); return [url(u), ...d].join(' '); }).join(', '), ss.q);
    let raw = null;
    if (t.raw && (t.name === 'script' || t.name === 'style')) {
      const body = html.slice(t.raw[0], t.raw[1]);
      const nb = t.name === 'script' ? script(body) : style(body);
      if (nb !== body) raw = nb;
    }
    if (changed) { out += html.slice(pos, t.start) + serialize(t); pos = t.stop; }
    if (raw != null) { out += html.slice(pos, t.raw[0]) + raw; pos = t.raw[1]; }
  }
  return out + html.slice(pos);
}

// `file` is the English page's path from the site root (results/index.html); `mirrored` lists the paths of
// every page that has a Chinese copy ('', 'results/', 'shop/product.html', …).
export function toZh(html, file, mirrored) {
  const dir = file.replace(/[^/]*$/, '');
  const up = '../'.repeat(dir.split('/').length); // from zh/<dir> back to the site root
  const has = (p) => { const q = p.replace(/index\.html$/, ''); return mirrored.has(q) || mirrored.has(q + '.html'); };
  const url = (u) => {
    if (u === '' || /^(?:[a-z][a-z0-9+.-]*:|\/|#|\?|\$\{|\{)/i.test(u)) return u;
    const t = new URL(u, `http://site/${dir}`);
    const target = t.pathname.slice(1);
    return has(decodeURI(target)) ? u : up + target + t.search + t.hash;
  };
  return fixAttributes(swapText(html), url);
}
