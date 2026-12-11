// Member card markup, shared by the card page (m/index.html) and the card maker (m/make.html).
// One markup for every style: the look is in css/card.css, picked by data-style on .mcp.
//
// Everything a member typed is escaped before it goes into the page, and links are rebuilt from a checked
// handle (or, for websites, a parsed http/https address), so a card can never inject markup or a
// javascript: link.
import { catSVG } from '../../assets/js/cat.js';

export const TEAM = { en: 'FRC 8806 · OLPDL', zh: 'FRC 8806 · 崇光 OLPDL' };

// The styles a member can pick. fonts: the Google Fonts families the style needs (loaded by the page).
export const STYLES = {
  drawing: {
    en: 'Drawing set', zh: '工程圖', theme: '#121316',
    note: { en: 'The main site: dark sheet, blue accent.', zh: '主網站風格：深色圖紙、藍色重點。' },
    fonts: 'Archivo:wdth,wght@100..125,700..900&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;700',
  },
  y2k: {
    en: 'Y2K desktop', zh: 'Y2K 桌面', theme: '#0f1127',
    note: { en: 'A window from a computer in 2000.', zh: '2000 年電腦上的一個視窗。' },
    fonts: 'Press+Start+2P&family=VT323&family=Syne:wght@700..800&family=Inter:wght@400;500;600',
  },
  blueprint: {
    en: 'Blueprint', zh: '藍圖', theme: '#163381',
    note: { en: 'White lines on cobalt, with a title block.', zh: '鈷藍底白線，附圖框標題欄。' },
    fonts: 'Archivo:wdth,wght@100..125,700..900&family=JetBrains+Mono:wght@400;500;700',
  },
  pit: {
    en: 'Pit crew', zh: 'Pit 維修區', theme: '#0c0c0e',
    note: { en: 'Hazard tape and big type, like the pit.', zh: '警示膠帶與大字，像比賽的維修區。' },
    fonts: 'Archivo:wdth,wght@100..125,700..900&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;700',
  },
  card: {
    en: 'Trading card', zh: '交換卡', theme: '#e7e0d0',
    note: { en: 'A cream collectible card in team navy.', zh: '米白色收藏卡，隊伍深藍。' },
    fonts: 'Archivo:wdth,wght@100..125,700..900&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;700',
  },
};
export const DEFAULT_STYLE = 'drawing';
export const styleOf = (m) => (m && Object.hasOwn(STYLES, m.style) ? m.style : DEFAULT_STYLE);

// ------------------------------------------------------------------ text

const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ENT[c]);

// A text field is a string or { en, zh }; lang is 'en' or 'zh'.
export function pick(v, lang) {
  if (v == null) return '';
  if (typeof v === 'object') return String((lang === 'zh' ? v.zh || v.en : v.en || v.zh) || '');
  return String(v);
}
const T = (lang, en, zh) => (lang === 'zh' ? zh : en);

// The address on the tag: base (CARD_BASE in members.js) or the folder of the page that asks, + ?u=id.
export function cardUrl(id, base = '') {
  const u = new URL(base || './', location.href);
  u.search = `?u=${encodeURIComponent(id)}`;
  u.hash = '';
  return u.href;
}

export const ID_RE = /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/;
export const cardNo = (m) => (Number.isInteger(m?.no) && m.no > 0 && m.no < 100000 ? `M-${String(m.no).padStart(3, '0')}` : '');

// ------------------------------------------------------------------ links

// A handle typed as "@name", or pasted as the profile address on one of the hosts, becomes "name".
function handle(v, re, hosts = []) {
  let s = String(v ?? '').trim();
  const m = /^(?:https?:\/\/)?(?:www\.|m\.)?([a-z0-9.-]+)\/@?([^/?#\s]+)/i.exec(s);
  if (m && hosts.includes(m[1].toLowerCase())) s = m[2];
  s = s.replace(/^@/, '');
  return re.test(s) ? s : null;
}

function webUrl(v) {
  let s = String(v ?? '').trim();
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
  try {
    const u = new URL(s);
    if ((u.protocol !== 'https:' && u.protocol !== 'http:') || !u.hostname.includes('.') || u.username || u.password) return null;
    return u.href;
  } catch (e) { return null; }
}
const shortUrl = (href) => href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

// type: { en, zh: the label, icon, ph: an example for the maker, parse(value) -> { show, url?, copy } | null }
// url null: the value is shown with a Copy button only (Discord names have no public profile address).
export const LINKS = {
  instagram: {
    en: 'Instagram', zh: 'Instagram', icon: 'camera', ph: 'your.handle',
    parse: (v) => { const h = handle(v, /^[A-Za-z0-9._]{1,30}$/, ['instagram.com', 'instagr.am']); return h && { show: '@' + h, url: `https://www.instagram.com/${h}/`, copy: '@' + h }; },
  },
  threads: {
    en: 'Threads', zh: 'Threads', icon: 'at', ph: 'your.handle',
    parse: (v) => { const h = handle(v, /^[A-Za-z0-9._]{1,30}$/, ['threads.net', 'threads.com']); return h && { show: '@' + h, url: `https://www.threads.net/@${h}`, copy: '@' + h }; },
  },
  line: {
    en: 'LINE', zh: 'LINE', icon: 'bubble', ph: { en: 'LINE ID, or your add-friend link', zh: 'LINE ID，或加好友連結' },
    parse: (v) => {
      const s = String(v ?? '').trim();
      const link = /^https:\/\/line\.me\/(?:R\/)?ti\/p\/[A-Za-z0-9@~%._-]{2,60}$/.exec(s); // the QR / invite link from the LINE app
      if (link) return { show: 'LINE', url: s, copy: s };
      const id = s.replace(/^@/, '');
      // a LINE ID opens the add-friend screen if the member allows "Add by ID" in LINE's privacy settings
      return /^[A-Za-z0-9._-]{4,20}$/.test(id) ? { show: id, url: `https://line.me/ti/p/~${encodeURIComponent(id)}`, copy: id } : null;
    },
  },
  discord: {
    en: 'Discord', zh: 'Discord', icon: 'pad', ph: 'username',
    parse: (v) => {
      const s = String(v ?? '').trim().replace(/^@/, '');
      if (/^\d{17,20}$/.test(s)) return { show: s, url: `https://discord.com/users/${s}`, copy: s }; // a user ID
      return /^[A-Za-z0-9._]{2,32}(?:#\d{4})?$/.test(s) ? { show: s, url: null, copy: s } : null;
    },
  },
  github: {
    en: 'GitHub', zh: 'GitHub', icon: 'code', ph: 'username',
    parse: (v) => { const h = handle(v, /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/, ['github.com']); return h && { show: h, url: `https://github.com/${h}`, copy: h }; },
  },
  x: {
    en: 'X', zh: 'X', icon: 'post', ph: 'handle',
    parse: (v) => { const h = handle(v, /^[A-Za-z0-9_]{1,15}$/, ['x.com', 'twitter.com']); return h && { show: '@' + h, url: `https://x.com/${h}`, copy: '@' + h }; },
  },
  facebook: {
    en: 'Facebook', zh: 'Facebook', icon: 'people', ph: 'profile.name',
    parse: (v) => { const h = handle(v, /^[A-Za-z0-9.]{5,50}$/, ['facebook.com', 'fb.com']); return h && { show: h, url: `https://www.facebook.com/${h}`, copy: h }; },
  },
  youtube: {
    en: 'YouTube', zh: 'YouTube', icon: 'play', ph: 'channel',
    parse: (v) => { const h = handle(v, /^[A-Za-z0-9._-]{3,30}$/, ['youtube.com']); return h && { show: '@' + h, url: `https://www.youtube.com/@${h}`, copy: '@' + h }; },
  },
  tiktok: {
    en: 'TikTok', zh: 'TikTok', icon: 'note', ph: 'handle',
    parse: (v) => { const h = handle(v, /^[A-Za-z0-9._]{2,24}$/, ['tiktok.com']); return h && { show: '@' + h, url: `https://www.tiktok.com/@${h}`, copy: '@' + h }; },
  },
  email: {
    en: 'Email', zh: 'Email', icon: 'mail', ph: 'name@example.com',
    parse: (v) => { const s = String(v ?? '').trim(); return /^[^\s@<>"(),;:]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(s) ? { show: s, url: `mailto:${s}`, copy: s } : null; },
  },
  phone: {
    en: 'Phone', zh: '電話', icon: 'phone', ph: '+886 912 345 678',
    parse: (v) => { const s = String(v ?? '').trim(); return /^\+?[0-9][0-9 ()-]{5,19}$/.test(s) ? { show: s, url: `tel:${s.replace(/[^\d+]/g, '')}`, copy: s } : null; },
  },
  web: {
    en: 'Website', zh: '網站', icon: 'globe', ph: 'https://example.com',
    parse: (v) => { const u = webUrl(v); return u && { show: shortUrl(u), url: u, copy: u }; },
  },
};

// A link from the data, checked: { type, def, label, show, url, copy } or null (unknown type, bad value).
export function parseLink(l, lang = 'en') {
  if (!l || !Object.hasOwn(LINKS, l.type)) return null;
  const def = LINKS[l.type];
  const p = def.parse(l.value);
  if (!p) return null;
  return { type: l.type, def, label: pick(l.label, lang) || pick(def, lang), ...p };
}

// Plain line icons (not brand marks), 24 × 24, drawn in the current colour.
const ICON = {
  camera: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/>',
  at: '<circle cx="12" cy="12" r="3.6"/><path d="M15.6 12v1.4a2.6 2.6 0 0 0 5.2 0V12a8.8 8.8 0 1 0-3.4 6.9"/>',
  bubble: '<path d="M12 4c-4.7 0-8.5 3-8.5 6.8 0 3.4 3 6.2 7.1 6.7l-.4 2.8 3.4-2.9c3.8-.6 6.9-3.3 6.9-6.6C20.5 7 16.7 4 12 4Z"/>',
  pad: '<path d="M7.5 7h9a4 4 0 0 1 4 4.3l-.4 4.3a2.4 2.4 0 0 1-4.2 1.4L14.4 15H9.6L8.1 17a2.4 2.4 0 0 1-4.2-1.4l-.4-4.3A4 4 0 0 1 7.5 7Z"/><path d="M8 10v3M6.5 11.5h3"/><circle cx="15.5" cy="11" r=".6" fill="currentColor"/><circle cx="17" cy="12.6" r=".6" fill="currentColor"/>',
  code: '<path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5M13.4 5l-2.8 14"/>',
  post: '<path d="M5 5l14 14M19 5 5 19"/>',
  people: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5"/><circle cx="16.6" cy="9.4" r="2.5"/><path d="M15.6 14.2c2.5-.4 4.5 1.1 5 4.3"/>',
  play: '<rect x="3" y="5.5" width="18" height="13" rx="3.5"/><path d="m10.2 9.3 4.6 2.7-4.6 2.7Z"/>',
  note: '<path d="M10 17.5V5.5l8-1.5v11.5"/><circle cx="7.6" cy="17.6" r="2.4"/><circle cx="15.6" cy="15.6" r="2.4"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="1.5"/><path d="m3.5 6.5 8.5 7 8.5-7"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M10.5 18h3"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.4 3.4 5.3 3.4 8.5s-1 6.1-3.4 8.5c-2.4-2.4-3.4-5.3-3.4-8.5s1-6.1 3.4-8.5Z"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="1.5"/><path d="M15.5 8.5V5.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/>',
  out: '<path d="M14 4.5h5.5V10M19.5 4.5 11 13M17 14v5.5H4.5V7H10"/>',
  save: '<circle cx="9.5" cy="8.5" r="3.5"/><path d="M3.5 19.5c.6-3.6 3-5.5 6-5.5 1.4 0 2.6.4 3.6 1.1M17.5 13v7M14 16.5h7"/>',
  share: '<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12v8h14v-8"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z"/>',
  nfc: '<path d="M6.5 8.5a5 5 0 0 1 0 7M9.5 6a8.5 8.5 0 0 1 0 12M12.5 3.5a12 12 0 0 1 0 17"/>',
};
export const icon = (name, cls = 'ico') =>
  `<svg class="${cls}" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICON[name] || ''}</svg>`;

// ------------------------------------------------------------------ avatar

const AVATAR_RE = /^avatars\/[a-z0-9][a-z0-9._-]{0,60}\.(?:webp|png|jpe?g)$/;
const asset = (p) => new URL(p, import.meta.url).href;

// A card made in the maker while signed in keeps its photo on the hub (worker/hub.js), by hash.
export const PHOTO_HASH = /^[0-9a-f]{16,64}$/;
export const photoUrl = (hash) => (PHOTO_HASH.test(hash || '') ? new URL(`/api/card/photo?h=${hash}`, location.href).href : '');

// photo: the address of the member's own photo (an uploaded card's, or the maker's preview), or ''.
function avatar(m, lang, photo = '') {
  const a = m.avatar === 'hex' ? 'cat' : m.avatar || 'monogram'; // 'hex' was the old pixel helper
  if (a === 'photo' && photo) {
    return `<div class="mc__avatar mc__avatar--photo"><img src="${esc(photo)}" alt="${esc(T(lang, `Photo of ${m.nickname}`, `${m.nickname} 的照片`))}" loading="lazy"></div>`;
  }
  if (a === 'cat') return `<div class="mc__avatar mc__avatar--cat">${catSVG('idle', { cls: 'mc__cat' })}</div>`;
  if (a === 'crest') return '<div class="mc__avatar mc__avatar--crest" aria-hidden="true"><span class="mc__crest"></span></div>'; // the image is set per style in card.css
  if (typeof a === 'string' && AVATAR_RE.test(a)) {
    return `<div class="mc__avatar mc__avatar--photo"><img src="${esc(asset('../' + a))}" alt="${esc(T(lang, `Photo of ${m.nickname}`, `${m.nickname} 的照片`))}" loading="lazy"></div>`;
  }
  const letter = Array.from(String(m.nickname || '?').trim())[0] || '?';
  return `<div class="mc__avatar mc__avatar--mono" aria-hidden="true"><span>${esc(letter.toUpperCase())}</span></div>`;
}

// ------------------------------------------------------------------ status

// The workshop check-in record (js/status.js): null until that system is connected.
function fmtTime(iso, lang) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const loc = lang === 'zh' ? 'zh-TW' : 'en-GB';
  const today = new Date().toDateString() === d.toDateString();
  return new Intl.DateTimeFormat(loc, today ? { hour: '2-digit', minute: '2-digit' } : { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d);
}

function statusBlock(s, lang) {
  const live = s && (s.state === 'in' || s.state === 'out');
  const state = live ? s.state : 'soon';
  const when = live ? fmtTime(s.since, lang) : '';
  const head = {
    soon: T(lang, 'Workshop status', '工作室狀態'),
    in: T(lang, 'In the workshop', '在工作室'),
    out: T(lang, 'Not in the workshop', '不在工作室'),
  }[state];
  const sub = {
    soon: T(lang, 'Not shown right now.', '目前不顯示。'),
    in: when && T(lang, `Since ${when}`, `${when} 起`),
    out: when && T(lang, `Last seen ${when}`, `上次在 ${when}`),
  }[state];
  const hours = live && Number.isFinite(s.hours) && s.hours >= 0 ? `${Math.round(s.hours)} h` : '—';
  const task = live && s.task ? esc(String(s.task).slice(0, 80)) : '—';
  // the last check-in: the start of this visit while in, else lastIn if the system sends it
  const last = live ? (s.state === 'in' ? when : s.lastIn ? fmtTime(s.lastIn, lang) : '') : '';
  return `
    <section class="mc__status" data-state="${state}" aria-label="${esc(T(lang, 'Workshop status', '工作室狀態'))}">
      <p class="mc__state"><i class="mc__dot" aria-hidden="true"></i><span class="mc__state-t">${esc(head)}</span>${sub ? `<span class="mc__state-s">${esc(sub)}</span>` : ''}</p>
      <dl class="mc__stats">
        <div><dt>${T(lang, 'Checked in', '打卡時間')}</dt><dd>${esc(last || '—')}</dd></div>
        <div><dt>${T(lang, 'This season', '本季時數')}</dt><dd>${esc(hours)}</dd></div>
        <div><dt>${T(lang, 'Working on', '正在做')}</dt><dd>${task}</dd></div>
      </dl>
    </section>`;
}

// ------------------------------------------------------------------ the card

// m: a member entry. opts: lang ('en' | 'zh'), status (null or the check-in record), preview (the maker:
// no IDs that could clash with the page), photo (the address of an uploaded photo, for avatar 'photo').
export function renderCard(m, { lang = 'en', status = null, preview = false, photo = '' } = {}) {
  const no = cardNo(m);
  const name = pick(m.name, lang);
  const role = pick(m.role, lang);
  const bio = pick(m.bio, lang);
  const since = Number.isInteger(m.since) && m.since > 1990 && m.since < 2100 ? m.since : null;
  const links = (Array.isArray(m.links) ? m.links : []).slice(0, 16).map((l) => parseLink(l, lang)).filter(Boolean);
  const more = (Array.isArray(m.more) ? m.more : []).slice(0, 8)
    .map((r) => ({ k: pick(r?.label, lang).trim(), v: pick(r?.value, lang).trim() })).filter((r) => r.k && r.v);
  const hid = preview ? '' : ' id="mc-name"';

  const linkRows = links.map((l) => {
    const body = `${icon(l.def.icon, 'mc__ico')}<span class="mc__lt"><span class="mc__lk">${esc(l.label)}</span><span class="mc__lv">${esc(l.show)}</span></span>`;
    const main = l.url
      ? `<a class="mc__lrow" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${body}${icon('out', 'mc__lgo')}</a>`
      : `<button class="mc__lrow" type="button" data-copy="${esc(l.copy)}" data-what="${esc(l.label)}">${body}<span class="mc__lgo mc__lgo--t">${T(lang, 'Copy', '複製')}</span></button>`;
    const copy = l.url
      ? `<button class="mc__lcopy" type="button" data-copy="${esc(l.copy)}" data-what="${esc(l.label)}" aria-label="${esc(T(lang, `Copy ${l.label}`, `複製 ${l.label}`))}">${icon('copy')}</button>`
      : '';
    return `<li class="mc__link" data-type="${l.type}">${main}${copy}</li>`;
  }).join('');

  return `
  <article class="mc" ${preview ? '' : 'aria-labelledby="mc-name"'}>
    <header class="mc__bar">
      <span class="mc__bar-t">${no ? `<span class="mc__no">${esc(no)}</span>` : ''}<span class="mc__team">${esc(pick(TEAM, lang))}</span></span>
      <span class="mc__bar-k">${T(lang, 'Member card', '成員卡')}</span>
      <span class="mc__ctl" aria-hidden="true"><i>_</i><i>□</i><i>×</i></span>
    </header>
    <div class="mc__body">
      <div class="mc__id">
        ${avatar(m, lang, photo)}
        <div class="mc__who">
          <h1 class="mc__nick"${hid}>${esc(m.nickname || '')}</h1>
          ${name ? `<p class="mc__name">${esc(name)}${m.pronouns ? ` <span class="mc__pron">${esc(m.pronouns)}</span>` : ''}</p>` : ''}
          ${role ? `<p class="mc__role">${esc(role)}</p>` : ''}
        </div>
      </div>
      <dl class="mc__facts">
        <div><dt>${T(lang, 'Card', '卡號')}</dt><dd>${esc(no || '—')}</dd></div>
        <div><dt>${T(lang, 'Since', '加入')}</dt><dd>${since ?? '—'}</dd></div>
        <div><dt>${T(lang, 'Team', '隊伍')}</dt><dd>8806</dd></div>
      </dl>
      ${bio ? `<p class="mc__bio">${esc(bio)}</p>` : ''}
      ${statusBlock(status, lang)}
      ${links.length ? `<section class="mc__links"><h2 class="mc__label">${T(lang, 'Find me on', '找到我')}</h2><ul>${linkRows}</ul></section>` : ''}
      ${more.length ? `<section class="mc__more"><h2 class="mc__label">${T(lang, 'More', '更多')}</h2><dl>${more.map((r) => `<div><dt>${esc(r.k)}</dt><dd>${esc(r.v)}</dd></div>`).join('')}</dl></section>` : ''}
      <div class="mc__actions">
        <button class="mc__act mc__act--main" type="button" data-act="vcard">${icon('save')}<span>${T(lang, 'Save contact', '存成聯絡人')}</span></button>
        <button class="mc__act" type="button" data-act="share">${icon('share')}<span>${T(lang, 'Share', '分享')}</span></button>
        <button class="mc__act" type="button" data-act="qr">${icon('qr')}<span>${T(lang, 'QR code', 'QR 碼')}</span></button>
      </div>
    </div>
    ${m.demo ? `<p class="mc__demo">${T(lang, 'Demo card: the links go to the team’s own accounts.', '示範卡：連結都指向隊伍自己的帳號。')}</p>` : ''}
  </article>`;
}

// ------------------------------------------------------------------ copy

// The clipboard API, then the old execCommand route (in-app browsers often block the first).
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* try the old way */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { /* not allowed */ }
  ta.remove();
  return ok;
}

// ------------------------------------------------------------------ vCard

// A vCard 3.0 for "Save contact" (opens the phone's contacts app).
export function vcard(m, lang, url) {
  const e = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const name = pick(m.name, lang) || m.nickname || '';
  const out = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${e(name)}`, `N:;${e(name)};;;`];
  if (m.nickname) out.push(`NICKNAME:${e(m.nickname)}`);
  out.push(`ORG:${e('FRC Team 8806 OLPDL')}`);
  const role = pick(m.role, lang);
  if (role) out.push(`TITLE:${e(role)}`);
  const notes = [];
  const bio = pick(m.bio, lang);
  if (bio) notes.push(bio);
  for (const raw of Array.isArray(m.links) ? m.links : []) {
    const l = parseLink(raw, lang);
    if (!l) continue;
    if (l.type === 'email') out.push(`EMAIL;TYPE=INTERNET:${e(l.copy)}`);
    else if (l.type === 'phone') out.push(`TEL;TYPE=CELL:${e(l.copy)}`);
    else if (l.url) out.push(`X-SOCIALPROFILE;TYPE=${l.type}:${e(l.url)}`, `URL;TYPE=${l.type}:${e(l.url)}`);
    else notes.push(`${l.label}: ${l.copy}`);
  }
  if (url) out.push(`URL:${e(url)}`);
  if (notes.length) out.push(`NOTE:${e(notes.join('\n'))}`);
  out.push('END:VCARD');
  return out.join('\r\n') + '\r\n';
}
