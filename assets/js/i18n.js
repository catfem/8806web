// Language for every page: English inline, Traditional Chinese in data-zh / data-zh-aria / data-zh-alt /
// data-zh-placeholder attributes and UI('en', 'zh') in scripts. Each language has its own address: English
// at /, Chinese at /zh/ (tools/seo/build.mjs writes the zh/ copies with the Chinese already in the HTML,
// for search engines). The head script sets the page's language from its address, and sends a ?lang= link,
// the visitor's saved choice or (on an English page) a Chinese browser to the other address. The toggle
// remembers the choice and opens the other address. Shared by the shop, the content pages, the privacy
// page, the sponsor sheet and the 404 page (the home page, main.js, has its own copy of applyLang).
const root = document.documentElement;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

let lang = root.getAttribute('data-lang') === 'zh-Hant' ? 'zh-Hant' : 'en';
let meta = null;
const listeners = [];

export const getLang = () => lang;
// The same page in the other language: /zh/… for Chinese, the address without zh/ for English. The query
// (product, colour, ?draft) and the section come along; an old ?lang= is dropped.
export function langUrl(to) {
  const u = new URL(location.href);
  u.searchParams.delete('lang');
  const path = u.pathname.replace(/^\/zh(?=\/|$)/, '') || '/';
  u.pathname = to === 'zh-Hant' ? '/zh' + path : path;
  return u.href;
}
// The toggle: remember the choice, then open the page in that language.
export function switchLang(to) {
  try { localStorage.setItem('lang', to); } catch (e) { /* storage unavailable */ }
  location.href = langUrl(to);
}
export const zh = () => lang === 'zh-Hant';
export const t = (o) => (o == null ? '' : typeof o === 'string' ? o : (zh() ? o.zh : o.en) ?? o.en);
export const UI = (en, zhText) => (zh() ? zhText : en);
// Runs now and after every language switch.
export const onLang = (fn) => { listeners.push(fn); fn(); };

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = (n) => 'NT$' + Math.round(n).toLocaleString('en-US');

// `pageMeta` is { en: { title, desc }, 'zh-Hant': { title, desc } } or a function returning it.
// `inPlace` switches the text on the spot instead of opening the other address: only the 404 page, one
// file that answers every missing address, has no Chinese twin.
export function initLang(pageMeta, { inPlace = false } = {}) {
  meta = pageMeta;
  $('#lang-toggle')?.addEventListener('click', () => {
    const to = zh() ? 'en' : 'zh-Hant';
    if (!inPlace) { switchLang(to); return; }
    lang = to;
    try { localStorage.setItem('lang', lang); } catch (e) { /* storage unavailable */ }
    applyLang();
  });
}

export function applyLang() {
  root.setAttribute('data-lang', lang);
  if (zh()) window.loadCJKFont?.();
  root.lang = zh() ? 'zh-Hant' : 'en';
  $$('[data-zh]').forEach((el) => {
    if (el._en == null) el._en = el.innerHTML;
    el.innerHTML = zh() ? el.getAttribute('data-zh') : el._en;
  });
  $$('[data-zh-placeholder]').forEach((el) => {
    if (el._enPh == null) el._enPh = el.placeholder;
    el.placeholder = zh() ? el.getAttribute('data-zh-placeholder') : el._enPh;
  });
  // The English originals are kept as attributes, so copies made with innerHTML (the marquee) still swap.
  $$('[data-zh-aria]').forEach((el) => {
    if (el.dataset.enAria == null) el.dataset.enAria = el.getAttribute('aria-label') || '';
    el.setAttribute('aria-label', zh() ? el.dataset.zhAria : el.dataset.enAria);
  });
  $$('[data-zh-alt]').forEach((el) => {
    if (el.dataset.enAlt == null) el.dataset.enAlt = el.alt;
    el.alt = zh() ? el.dataset.zhAlt : el.dataset.enAlt;
  });
  const toggle = $('#lang-toggle');
  if (toggle) {
    // The name starts with the visible label (speech input), in the language it is written in.
    toggle.textContent = zh() ? 'EN' : '中文';
    toggle.lang = zh() ? 'en' : 'zh-Hant';
    toggle.setAttribute('aria-label', zh() ? 'EN – Switch to English' : '中文 – 切換為中文');
  }
  const m = (typeof meta === 'function' ? meta() : meta)?.[lang];
  if (m) {
    document.title = m.title;
    const d = $('meta[name="description"]');
    if (d) d.content = m.desc;
  }
  listeners.forEach((fn) => fn());
}

// Copy text to the clipboard; falls back to a hidden textarea where the async API is refused.
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    ta.remove();
    return ok;
  }
}
