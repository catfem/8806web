import { SITE, BUDGET, PARTS, SEASONS as ALL_SEASONS, GOALS, CALENDAR, PLACES, EXCHANGES, OUTREACH, MEDIA, SPONSORS, LEVELS, FUNDRAISING, PAYMENT } from './data.js';
import { PREVIEW, shows, levelFor, levelCards, raiseInfo, latest, SEASONS, awardsOf, COUNTS as N } from './derived.js';
import { WORLD } from './worldmap-data.js';
import { initZones, balloon, sheetRef } from './cad.js';
import { initMotion, initSmoothScroll, goTo, getLenis, REDUCED } from './motion.js';
import { initHeroGears, initTapGears } from './gears.js';
import { HAS_VIDEOS, VIDEO_LIST, videoCard } from './content.js';
import { initVideos } from './videos.js';
import { switchLang } from './i18n.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
// Pictures by their full address, so the Chinese copy of this page (zh/, one folder down) finds them too.
const IMG = new URL('../img/', import.meta.url).href;
const reducedMotion = REDUCED.matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let lang = root.getAttribute('data-lang') === 'zh-Hant' ? 'zh-Hant' : 'en';
const zh = () => lang === 'zh-Hant';
const t = (o) => (o == null ? '' : typeof o === 'string' ? o : (zh() ? o.zh : o.en) ?? o.en);
const UI = (en, zhText) => (zh() ? zhText : en);

const money = (n) => 'NT$' + Math.round(n).toLocaleString('en-US');
const moneyShort = (n) => (zh()
  ? 'NT$' + (n / 10000).toLocaleString('zh-TW', { maximumFractionDigits: 1 }) + ' 萬'
  : 'NT$' + (n >= 1e6 ? (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M' : Math.round(n / 1000) + 'K'));
// One formatter each, made once (toLocaleString builds a new one on every call, and the page formats
// dozens of dates while it starts).
const MON = new Intl.DateTimeFormat('en-US', { month: 'short' });
const MONTH = new Intl.DateTimeFormat('en-US', { month: 'long' });
const fmtDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  if (zh()) return d ? `${y}/${m}/${d}` : `${y}/${m}`;
  const mon = MON.format(new Date(y, m - 1, 1));
  return d ? `${mon} ${d}, ${y}` : `${mon} ${y}`;
};
const monthName = (m, long) => (zh() ? `${m} 月` : (long ? MONTH : MON).format(new Date(2000, m - 1, 1)));

const listeners = [];
const onLang = (fn) => { listeners.push(fn); fn(); };

// Drafts (data.js) show only with ?draft in the address, under a yellow stamp.
const DRAFT_STAMP = () => `<span class="draft-stamp">${UI('Draft · preview only', '草稿 · 僅供預覽')}</span>`;
const SHOW_LEVELS = shows(LEVELS) && LEVELS.tiers?.length > 0;

// ============================================================ counts from data.js

// Counts (awards, seasons, regionals, outreach, exchanges) are N, from derived.js.

// Where we've competed, in season order: "New Taipei City, Hawaii, Istanbul, Arizona and Shanghai".
// Attendance is a confirmed fact even for a draft season, so places and the regional count read every
// season; awards and the season cards only read confirmed ones.
const PLACES_PLAYED = ALL_SEASONS.flatMap((s) => s.places || [])
  .filter((p, i, all) => all.findIndex((q) => q.en === p.en) === i);
const ABROAD = PLACES_PLAYED.filter((p) => p.en !== 'New Taipei City');
const joinList = (list, l) => {
  const names = list.map((p) => (l === 'zh' ? p.zh : p.en));
  if (names.length < 2) return names.join('');
  const last = names[names.length - 1];
  return l === 'zh' ? `${names.slice(0, -1).join('、')}與${last}` : `${names.slice(0, -1).join(', ')} and ${last}`;
};
const yearRange = (years) => `${Math.min(...years)}–\u2060${Math.max(...years)}`;
const OUTREACH_RANGE = yearRange(OUTREACH.map((o) => +o.date.slice(0, 4)));
const SEASON_RANGE = yearRange(SEASONS.map((s) => s.year));
const zhNum = (n) => {
  const d = '零一二三四五六七八九';
  if (n < 10) return d[n];
  if (n < 20) return '十' + (n % 10 ? d[n % 10] : '');
  return d[Math.floor(n / 10)] + '十' + (n % 10 ? d[n % 10] : '');
};
// Text that quotes a count (headline, reasons) carries .js-n-<key> / .js-n-<key>-zh placeholders.
function fillCounts() {
  Object.entries(N).forEach(([k, n]) => {
    $$(`.js-n-${k}`).forEach((el) => { el.textContent = n; });
    $$(`.js-n-${k}-zh`).forEach((el) => { el.textContent = zhNum(n); });
  });
  // Place lists and the outreach year range follow the same pattern.
  // English names are kept whole ("New Taipei City" never splits); Chinese uses word-break: keep-all.
  const keepNames = (list) => esc(joinList(list, 'en'))
    .replace(new RegExp(list.map((p) => p.en).sort((x, y) => y.length - x.length).join('|'), 'g'), (n) => `<span class="nowrap">${n}</span>`);
  $$('.js-places').forEach((el) => { el.innerHTML = keepNames(PLACES_PLAYED); });
  $$('.js-places-zh').forEach((el) => { el.textContent = joinList(PLACES_PLAYED, 'zh'); });
  $$('.js-abroad').forEach((el) => { el.innerHTML = keepNames(ABROAD); });
  $$('.js-abroad-zh').forEach((el) => { el.textContent = joinList(ABROAD, 'zh'); });
  $$('.js-outreach-range').forEach((el) => { el.textContent = OUTREACH_RANGE; });
  $$('.js-season-range').forEach((el) => { el.textContent = SEASON_RANGE; });
  // Scoreboard cell for the newest season: "2026 — Regional Finalist in Shanghai, + 3 more awards".
  const latest = [...SEASONS].sort((a, b) => b.year - a.year)[0];
  const top = awardsOf(latest).find((a) => a.star) || awardsOf(latest)[0];
  const more = awardsOf(latest).length - 1;
  const year = $('#score-latest-year'), label = $('#score-latest');
  if (year && top) {
    year.textContent = latest.year;
    label.removeAttribute('data-zh'); // the static Chinese is for zh/index.html; this text is kept current here
    const where = top.at ? (zh() ? top.at.zh : top.at.en) : '';
    label.textContent = zh()
      ? `${where}${where && !where.includes('·') ? '區域賽' : ''}${top.zh}${more > 0 ? `，本季再添 ${more} 座獎項` : ''}`
      : `${top.en}${where ? ` in ${where}` : ''}${more > 0 ? `, plus ${more} more award${more > 1 ? 's' : ''} this season` : ''}`;
  }
  // Title-block revision: one letter per season (A = the rookie season), so 5 seasons read "E · 2026".
  $$('.js-rev').forEach((el) => { el.textContent = `${String.fromCharCode(64 + N.seasons)} · ${latest.year}`; });
}

// ============================================================ i18n

// The same words as the static <title> and description in index.html (the Chinese ones in data-zh, which
// tools/seo/build.mjs writes into zh/index.html), with the counts kept current from data.js. They name the
// team and school the way people search for them: FRC 8806, OLPDL, 崇光機器人隊, 崇光機器人社, 崇光高中 and 崇光女中.
const META = {
  en: {
    title: 'FRC Team 8806 · OLPDL robotics team, New Taipei, Taiwan',
    desc: `FRC Team 8806 (OLPDL) is the robotics team of Our Lady of Providence High School (崇光高中), New Taipei City, Taiwan: 45 students, 2022 Regional Winner, ${N.awards} FRC awards, ${N.regionals} regionals in ${joinList(PLACES_PLAYED, 'en')}. Partner with us.`,
  },
  'zh-Hant': {
    title: 'FRC 8806 崇光機器人隊 · 新北市崇光高中 OLPDL',
    desc: `FRC 8806 崇光機器人隊（OLPDL，也稱崇光機器人社），來自新北市天主教崇光高中（崇光女中）。45 位學生，2022 年新秀賽季奪下聯盟冠軍，${zhNum(N.seasons)}個賽季拿下 ${N.awards} 座 FRC 獎項，${N.regionals} 場區域賽足跡遍及${joinList(PLACES_PLAYED, 'zh')}。歡迎成為贊助夥伴。`,
  },
};

function applyLang() {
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
  // The name starts with the visible label (speech input), in the language it is written in.
  toggle.textContent = zh() ? 'EN' : '中文';
  toggle.lang = zh() ? 'en' : 'zh-Hant';
  toggle.setAttribute('aria-label', zh() ? 'EN – Switch to English' : '中文 – 切換為中文');
  document.title = META[lang].title;
  $('meta[name="description"]').content = META[lang].desc;
  listeners.forEach((fn) => fn());
}

// The other language is the other address (/ and /zh/): the toggle remembers the choice and opens it.
$('#lang-toggle').addEventListener('click', () => switchLang(zh() ? 'en' : 'zh-Hant'));

// ============================================================ nav + rail

// Phone / tablet menu: a button in the nav opens the list of sections.
function initMenu() {
  const btn = $('#menu-toggle');
  const menu = $('#menu');
  const set = (open) => {
    btn.setAttribute('aria-expanded', String(open));
    menu.hidden = !open;
  };
  btn.addEventListener('click', () => set(menu.hidden));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { set(false); btn.focus(); } });
  document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) set(false); });
  addEventListener('resize', () => { if (!menu.hidden && innerWidth > 1180) set(false); });
}

// Which sheet is being read: it lights its row in the rail's drawing list (the sponsor block's
// sub-sheets 07.1–07.3 under 07), the ruler tick, the title block's sheet number and the matching
// nav / menu link. The rail itself only shows on wide screens (CSS).
const RAIL_SECTIONS = ['top', 'results', 'partner', 'impact', 'team', 'robot', 'sponsor'];
function initRail() {
  // each sub-sheet right after its parent (the shop's front door, 06.1, sits inside the robot sheet)
  const ORDER = ['top', 'results', 'partner', 'impact', 'team', 'robot', 'supply', 'sponsor', 'pledge', 'budget', 'contact'];
  const PARENT = { supply: 'robot', pledge: 'sponsor', budget: 'sponsor', contact: 'sponsor' };
  const SHEET = { top: '01', results: '02', partner: '03', impact: '04', team: '05', robot: '06', supply: '06.1', sponsor: '07', pledge: '07.1', budget: '07.2', contact: '07.3' };
  const ruler = $('#ruler');
  const marker = $('#ruler-marker');
  const sections = RAIL_SECTIONS.map((id) => document.getElementById(id));
  const rows = $$('.dlist a');
  const bar = $('.dlist__bar');
  const sheetNo = $('#tb-sheet');
  const navLists = [$$('.nav__links a'), $$('.menu a')];
  let current = 'top';

  // Quiet while the hero headline is on screen (CSS); the markup starts quiet, for a load at the top.
  const rail = $('#rail');
  const headline = $('#hero-title');
  if (headline) new IntersectionObserver(([e]) => rail.classList.toggle('is-calm', e.isIntersecting)).observe(headline);
  else rail.classList.remove('is-calm');
  // Auto-hide (the head script sets html.rail-auto before first paint from the saved choice).
  const auto = $('#rail-auto');
  auto.hidden = false;
  auto.setAttribute('aria-pressed', String(root.classList.contains('rail-auto')));
  auto.addEventListener('click', () => {
    const on = !root.classList.contains('rail-auto');
    root.classList.toggle('rail-auto', on);
    auto.setAttribute('aria-pressed', String(on));
    try { on ? localStorage.setItem('rail', 'auto') : localStorage.removeItem('rail'); } catch (e) { /* not saved */ }
  });

  // One labelled tick per section, at the scroll position where that section reaches the top.
  ruler.insertAdjacentHTML('beforeend', RAIL_SECTIONS.map((id, i) => `<span class="ruler__tick" data-sec="${id}"><b>${String(i + 1).padStart(2, '0')}</b></span>`).join(''));
  const ticks = $$('.ruler__tick', ruler);
  let maxScroll = 1, rulerH = 0;
  const layout = () => {
    maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    rulerH = ruler.clientHeight;
    sections.forEach((sec, i) => {
      const y = Math.min(1, Math.max(0, (sec.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(root).scrollPaddingTop || 0)) / maxScroll));
      ticks[i].style.top = (y * 100).toFixed(2) + '%';
    });
    move();
  };
  let raf = 0;
  const move = () => {
    raf = 0;
    const p = Math.min(1, Math.max(0, scrollY / maxScroll));
    marker.style.transform = `translateY(${(p * rulerH).toFixed(1)}px)`;
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(move); }, { passive: true });
  addEventListener('resize', layout);
  addEventListener('load', layout);
  // The page grew or shrank (images, a language switch, the zone letters): Lenis re-measures too, unless
  // it is gliding (its own resize debounce catches up then).
  new ResizeObserver(() => {
    layout();
    const lenis = getLenis();
    if (lenis && !lenis.isScrolling) lenis.resize();
  }).observe($('#main'));
  layout();

  // The current-row bar only moves by transform, from row geometry cached here (relative to the
  // list, which is fixed): measured at start, once fonts load, on resize and after a language switch
  // (Chinese rows are a different height), never on scroll.
  let geo = {};
  const placeBar = () => {
    const g = geo[current];
    if (g?.h) bar.style.transform = `translateY(${g.top}px) scaleY(${g.h / 28})`;
  };
  const layoutRows = () => {
    geo = Object.fromEntries(rows.map((a) => [a.dataset.sec, { top: a.offsetTop, h: a.offsetHeight }]));
    placeBar();
  };
  const paint = () => {
    const i = ORDER.indexOf(current), parent = PARENT[current];
    rows.forEach((a) => {
      const id = a.dataset.sec;
      a.setAttribute('aria-current', String(id === current));
      a.classList.toggle('is-parent', id === parent);
      a.classList.toggle('is-before', id !== parent && ORDER.indexOf(id) < i);
    });
    ticks.forEach((tk) => tk.classList.toggle('is-active', tk.dataset.sec === (parent || current)));
    sheetNo.textContent = SHEET[current];
    // Nav and menu: the exact link if the list has one, otherwise the parent's; never two in a list.
    navLists.forEach((links) => {
      const hit = links.find((a) => a.getAttribute('href') === `#${current}`)
        || (parent && links.find((a) => a.getAttribute('href') === `#${parent}`));
      links.forEach((a) => a.setAttribute('aria-current', String(a === hit)));
    });
    placeBar();
  };
  // A sheet is current while it crosses a line 35% down the viewport. Sub-sheets sit inside 06 or 07 and
  // come after it in ORDER, so the deepest one on the line wins; off every sheet (the photo strip)
  // the last one stays. A fast jump can queue enter + leave in one batch, so apply them in order.
  const live = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) live.add(e.target.id); else live.delete(e.target.id); });
    const next = ORDER.filter((id) => live.has(id)).at(-1) ?? current;
    if (next === current) return;
    current = next;
    paint();
  }, { rootMargin: '-35% 0px -64% 0px' });
  ORDER.forEach((id) => io.observe(document.getElementById(id)));
  paint();
  addEventListener('resize', layoutRows);
  // Once the rows have their final size the bar may slide between them (motion.css); before that it
  // would slide in from the list head on load.
  document.fonts?.ready.then(() => { layoutRows(); requestAnimationFrame(() => bar.classList.add('is-placed')); });
  onLang(layoutRows);
}

// ============================================================ results

// "Regional Finalist · Istanbul": the venue is shown when a season had more than one regional.
const withVenue = (a) => esc(t(a)) + (a.at ? `<small>${esc(t(a.at))}</small>` : '');

// The newest season leads as a wide card; earlier seasons follow, newest first.
function renderSeasons() {
  const ordered = [...SEASONS].sort((a, b) => b.year - a.year);
  $('#season-cards').innerHTML = ordered.map((s, i) => {
    const latest = i === 0;
    const n = awardsOf(s).length;
    const media = s.img
      ? `<img class="season__img" src="${IMG}${s.img}" alt="${esc(alt(s))}" loading="lazy" width="640" height="480">`
      : latest
        ? `<div class="season__img season__stat"><span class="season__stat-year">${UI(`${s.year} season`, `${s.year} 賽季`)}</span><span><span class="season__stat-num">${n}</span><span class="season__stat-label">${UI(n === 1 ? 'FRC award' : 'FRC awards', '座 FRC 獎項')}</span><span class="season__stat-sub">${UI(`${s.regionals || 1} regionals`, `${s.regionals || 1} 場區域賽`)}</span></span></div>`
        : `<div class="season__img season__img--empty" aria-hidden="true"><img src="${IMG}mark-white.webp" alt="" width="512" height="512" loading="lazy"></div>`;
    return renderSeason(s, media, latest);
  }).join('');
  renderGoalsAndLinks();
}

const alt = (s) => (s.img === 'g-arizona-team.webp'
  ? UI('Team 8806 at the 2025 Arizona East Regional', '第 8806 隊於 2025 亞利桑那東區域賽')
  : `${t(s.event)} ${s.year}`);

function renderSeason(s, media, latest) {
  const result = s.awards.find((a) => a.result);
  return `
    <article class="season${latest ? ' season--latest' : ''}">
      ${media}
      <div class="season__body">
        ${latest ? `<p class="badge season__badge">${UI('Latest season', '最新賽季')}</p>` : ''}
        <h3 class="season__year">${s.year}</h3>
        <p class="season__event">${esc(t(s.event))}</p>
        ${result ? `<p class="season__result">${esc(t(result))}${result.at ? ` · ${esc(t(result.at))}` : ''}</p>` : ''}
        <ul class="season__awards">${awardsOf(s).map((a) => `<li class="${a.star ? 'star' : ''}">${withVenue(a)}</li>`).join('')}</ul>
        ${(s.offseason || []).map((o) => `<p class="season__off"><span>${UI('Off-season', '季後賽')}</span>${esc(t(o))}</p>`).join('')}
        ${s.note ? `<p class="season__note">${esc(t(s.note))}</p>` : ''}
      </div>
    </article>`;
}

function renderGoalsAndLinks() {
  $('#goals').innerHTML = `
    <p class="label goals__label">${UI('Next, we\'re going for', '接下來，我們的目標')}</p>
    <ul class="cells goals__list">${GOALS.map((g) => `<li>${esc(t(g))}</li>`).join('')}</ul>
    <a class="btn btn--ghost" href="#sponsor">${ICONS.arrow}<span>${UI('Help us get there', '幫助我們達成')}</span></a>`;
  $('#verify-links').innerHTML = [
    [SITE.tba, UI('Verify on The Blue Alliance ↗', '在 The Blue Alliance 查證 ↗')],
    [SITE.frcEvents, UI('FRC Events ↗', 'FRC Events 官方紀錄 ↗')],
  ].map(([h, l]) => `<a href="${h}" target="_blank" rel="noopener">${esc(l)}</a>`).join('');
}

// ============================================================ gallery

// The strip is the page's only endless motion, so it has a Pause / Play button (the choice is remembered)
// and it rests while off screen. With reduced motion it is a manual scroller (CSS) and the button stays
// hidden. The label changes rather than aria-pressed, so the button always says what it will do.
function initMarquee() {
  const marquee = $('#marquee');
  const track = $('.marquee__track', marquee);
  const btn = $('#marquee-toggle');
  const label = $('span', btn);
  let paused = false;
  try { paused = localStorage.getItem('marquee') === 'paused'; } catch (e) { /* storage unavailable */ }
  const paint = () => {
    marquee.classList.toggle('is-paused', paused);
    label.textContent = paused ? UI('Play', '播放') : UI('Pause', '暫停');
    btn.setAttribute('aria-label', paused ? UI('Play the photo strip', '播放照片輪播') : UI('Pause the photo strip', '暫停照片輪播'));
  };
  btn.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem('marquee', paused ? 'paused' : 'playing'); } catch (e) { /* storage unavailable */ }
    paint();
  });
  onLang(paint);
  const gallery = marquee.closest('.gallery');
  new IntersectionObserver(([e]) => gallery.classList.toggle('is-off', !e.isIntersecting)).observe(gallery);
  // It only runs (.is-live, main.css) once the track is doubled for a seamless loop and the button is
  // there; reduced motion stops it, also when switched on or off while the page is open.
  let doubled = false;
  const set = (still) => {
    if (!still && !doubled) { doubled = true; track.innerHTML += track.innerHTML.replace(/<img /g, '<img aria-hidden="true" '); }
    marquee.classList.toggle('is-live', !still);
    btn.hidden = still;
  };
  set(REDUCED.matches);
  REDUCED.addEventListener?.('change', (e) => set(e.matches));
}

// ============================================================ impact

// Keep a short tail ("— Zhitan Elementary") on one line; long tails must be free to wrap.
const keepTail = (s) => { const [a, b] = s.split(' — '); return b && b.length <= 28 ? `${esc(a)} — <span class="nowrap">${esc(b)}</span>` : esc(s); };

function renderImpact() {
  $('#outreach-log').innerHTML = OUTREACH.map((o) => `<li><time datetime="${o.date}">${fmtDate(o.date)}</time><span>${keepTail(t(o.t))}${o.note ? `<small>${esc(t(o.note))}</small>` : ''}</span></li>`).join('');
  // Events the team hosted are told in the #partner callout; this list is press coverage only.
  $('#media-list').innerHTML = MEDIA.filter((m) => !m.hosted).map((m) => `
    <div class="media-item">
      <img src="${IMG}${m.img}" alt="" loading="lazy" width="112" height="84">
      <div><time datetime="${m.date}">${fmtDate(m.date)}</time><p>${esc(t(m.t))}</p>${m.note ? `<small>${esc(t(m.note))}</small>` : ''}</div>
    </div>`).join('');
  $('#exchange-log').innerHTML = EXCHANGES.map((x) => `<li><time datetime="${x.date}">${fmtDate(x.date)}</time><span><b>${esc(t(x.teams))}</b> · ${esc(t(x.where))}</span></li>`).join('');
}

// ============================================================ world map

function renderMap() {
  const svg = $('#world-map');
  const { step, lon0, lat0, data } = WORLD;
  let d = '';
  data.forEach((hex, r) => {
    [...hex].forEach((h, hi) => {
      const n = parseInt(h, 16);
      for (let b = 0; b < 4; b++) if (n & (8 >> b)) d += `M${(hi * 4 + b) * step + 1} ${r * step + 1}h0`;
    });
  });
  const proj = (p) => [((p.lon - lon0) % 360 + 360) % 360 + 1, lat0 - p.lat + 1];
  const home = PLACES.find((p) => p.home);
  const [hx, hy] = proj(home);
  const dist = (p) => { const [x, y] = proj(p); return Math.hypot(x - hx, y - hy); };
  // Flight plan: the arcs fly out nearest-first, each place's arc, pin, halo and label sharing its step
  // (--k, motion.css). Home has no step.
  const K = Object.fromEntries(PLACES.filter((p) => !p.home).sort((a, b) => dist(a) - dist(b)).map((p, k) => [p.id, k]));
  const kAttr = (p) => (p.home ? '' : ` style="--k:${K[p.id]}"`);
  let arcs = '', pins = '';
  PLACES.forEach((p) => {
    const [x, y] = proj(p);
    if (!p.home) {
      const cx = (x + hx) / 2, cy = (y + hy) / 2 - Math.max(6, dist(p) * 0.32);
      arcs += `<path class="map__arc" pathLength="1"${kAttr(p)} d="M${hx} ${hy}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}"/>`;
    }
    pins += `<circle class="map__halo"${kAttr(p)} cx="${x}" cy="${y}" r="2.2"/><circle class="map__pin${p.home ? ' map__pin--home' : ''}"${kAttr(p)} cx="${x}" cy="${y}" r="${p.home ? 1.6 : 1.2}"/>`;
  });
  svg.insertAdjacentHTML('beforeend', `
    <path class="map__dots" d="${d}"/>
    <g>${arcs}</g><g>${pins}</g>`);

  const inner = svg.parentElement;
  const wrap = inner.parentElement;
  const labels = document.createElement('div');
  inner.appendChild(labels);
  const pos = { home: 'below', istanbul: 'below', hawaii: 'below', shanghai: '', poland: '', arizona: '' };
  onLang(() => {
    labels.innerHTML = PLACES.map((p) => {
      const [x, y] = proj(p);
      const cls = (pos[p.id] ? ' map__label--' + pos[p.id] : '') + (p.home ? ' map__label--home' : '');
      return `<div class="map__label${cls}" style="left:${(x / 360 * 100).toFixed(2)}%;top:${(y / 140 * 100).toFixed(2)}%${p.home ? '' : `;--k:${K[p.id]}`}"><b>${esc(t(p.name))}</b><span>${esc(t(p.what))}</span></div>`;
    }).join('');
    // Narrow screens hide the map labels (except home) and list the places instead.
    $('#place-list').innerHTML = PLACES.map((p) => `<li><b>${esc(t(p.name))}</b><span>${esc(t(p.what))}</span></li>`).join('');
  });
  // The map also fades in (data-reveal, .is-in), which is too early for the flight: it waits for a third
  // of the map to be on screen.
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { wrap.classList.add('is-flown'); io.disconnect(); } }, { threshold: 0.3 }).observe(wrap);
}

// ============================================================ season clock

function renderSeasonNow() {
  const m = new Date().getMonth() + 1;
  const order = CALENDAR.map((c) => c.m);
  const pos = order.indexOf(m);
  const cur = CALENDAR[pos];
  $('#now-month').textContent = monthName(m, true);
  if (cur) {
    // The blue month cell below marks "now", so the title stays white (one accent per screen).
    $('#now-title').innerHTML = UI(`We're in <em>${esc(t(cur.t))}</em>.`, `我們正在進行<wbr><em>${esc(t(cur.t))}</em>。`);
    $('#now-text').textContent = t(cur.d) + (zh() ? '' : ' ') + (pos <= order.indexOf(1)
      ? UI('What gets funded this month is what competes in March.', '這個月到位的資源，就是三月登上賽場的機器人。')
      : UI('The season is live — every contribution goes straight to the field.', '賽季進行中 — 每一份支持都直接送上賽場。'));
  } else {
    $('#now-title').innerHTML = UI('It\'s the <em>off-season</em>.', '現在是<em>季後期</em>。');
    $('#now-text').textContent = UI('Off-season events, outreach and planning the next robot. Recruiting starts in August.', '季後賽、教育推廣與下一台機器人的規劃，八月開始招募新生。');
  }
  $('#months').innerHTML = CALENDAR.map((c, i) => {
    const cls = pos < 0 ? '' : i < pos ? 'is-past' : i === pos ? 'is-now' : '';
    return `<li class="${cls}"><b>${monthName(c.m)}</b>${esc(t(c.t))}</li>`;
  }).join('');
}

// ============================================================ sponsor a part

const ICONS = {
  motor: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="6" width="12" height="12" rx="3"/><path d="M16 12h4M8 6V4M12 6V4M8 18v2M12 18v2"/><circle cx="10" cy="12" r="2"/></svg>',
  'motor-sm': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="8" width="9" height="8" rx="2.5"/><path d="M15 12h4"/><circle cx="10.5" cy="12" r="1.5"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6"/></svg>',
  plane: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 13.5 4 11l1.5-1.5 7 1 4-4c1-1 2.5-1.5 3-1s0 2-1 3l-4 4 1 7L14 21l-2.5-6.5L8 18v2l-1.5 1L6 18l-3-.5L4 16h2z"/></svg>',
  student: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6"/></svg>',
  materials: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h18v4H3zM5 11v8h14v-8"/><path d="M9 15h6"/></svg>',
  // 16px button icons
  arrow: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8h11M9 3.5 13.5 8 9 12.5"/></svg>',
  chat: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3h11v8H7l-3 2.5V11H2.5z"/></svg>',
  ext: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 3H3v10h10V9.5M9 3h4v4M13 3 7.5 8.5"/></svg>',
  mail: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3.5h12v9H2zM2 4l6 5 6-5"/></svg>',
  file: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10"/></svg>',
};

const MATERIALS = {
  id: 'materials', custom: true, icon: 'materials',
  name: { en: 'Materials fund — any amount', zh: '材料基金 — 任意金額' },
  blurb: { en: 'Aluminium, carbon fibre, polycarbonate and filament. Every robot starts as raw stock.', zh: '鋁材、碳纖維、聚碳酸酯與列印線材。每一台機器人都從原料開始。' },
};
const ALL_PARTS = [...PARTS, MATERIALS];
const cart = new Map(); // id -> qty (or NT$ for the custom fund)

// Most valuable first; the open materials fund always closes the list.
const PARTS_BY_PRICE = [...PARTS].sort((a, b) => b.price - a.price).concat(MATERIALS);
// Bill-of-materials item numbers, in list order (student 1 … materials 6). The same balloon marks the
// part in the cart and on its 3D price tag, so they are derived here, never typed in.
const ITEM = Object.fromEntries(PARTS_BY_PRICE.map((p, i) => [p.id, i + 1]));

function renderParts() {
  $('#parts').innerHTML = PARTS_BY_PRICE.map((p, i) => `
    <li class="part" data-id="${p.id}" style="--k:${i}">
      <div class="part__icon" aria-hidden="true">${balloon(ITEM[p.id])}${ICONS[p.icon]}</div>
      <div>
        <p class="part__name">${esc(t(p.name))}</p>
        <p class="part__blurb">${esc(t(p.blurb))}</p>
        ${p.need ? `<p class="part__meta">${UI(`Needed this season: ${p.need}`, `本季需求：${p.need}`)}</p>` : ''}
      </div>
      <div class="part__buy">
        ${p.custom
          ? `<p class="part__price">${UI('You choose', '自訂金額')}</p>
             <label class="part__custom"><span class="sr-only">${UI('Amount in NT$', '金額（新台幣）')}</span><input type="number" inputmode="numeric" min="0" step="1000" placeholder="NT$" value="${cart.get(p.id) || ''}"></label>`
          : `<p class="part__price">${money(p.price)}</p>
             <div class="stepper" role="group" aria-label="${esc(t(p.name))}">
               <button type="button" data-step="-1" aria-label="${UI('Remove one', '減少一個')}">−</button>
               <output aria-live="polite">${cart.get(p.id) || 0}</output>
               <button type="button" data-step="1" aria-label="${UI('Add one', '增加一個')}">+</button>
             </div>`}
      </div>
    </li>`).join('');
  syncParts();
}

function syncParts() {
  $$('#parts .part').forEach((li) => {
    const p = ALL_PARTS.find((x) => x.id === li.dataset.id);
    const q = cart.get(p.id) || 0;
    li.classList.toggle('is-picked', q > 0);
    const out = li.querySelector('output');
    if (out) {
      out.textContent = q;
      li.querySelector('[data-step="-1"]').disabled = q === 0;
      li.querySelector('[data-step="1"]').disabled = q >= p.need;
    }
  });
  renderCart();
}

function pledgeLines() {
  // In bill-of-materials order, so the cart and the message read balloon 1, 2, 3…
  return PARTS_BY_PRICE.filter((p) => cart.get(p.id) > 0).map((p) => {
    const q = cart.get(p.id);
    const amount = p.custom ? q : q * p.price;
    return { p, q, amount, text: p.custom ? t(p.name).split(' — ')[0] : `${q} × ${t(p.name)}` };
  });
}

let shownTotal = null;
function renderCart() {
  const lines = pledgeLines();
  const total = lines.reduce((s, l) => s + l.amount, 0);
  $('#cart-total').textContent = money(total);
  $('#cart-lines').innerHTML = lines.map((l) => `<li><span class="cart__item">${balloon(ITEM[l.p.id], true)}<span>${esc(l.text)}</span></span><b>${money(l.amount)}</b></li>`).join('');
  $('#cart-empty').hidden = lines.length > 0;
  renderCartLevel(total);
  $('#cart-send').disabled = !lines.length;
  $('#cart-clear').hidden = !lines.length;
  const mail = $('#cart-mail');
  mail.hidden = !SITE.email || !lines.length;
  if (SITE.email) mail.href = `mailto:${SITE.email}?subject=${encodeURIComponent(UI('Sponsorship pledge for FRC 8806', 'FRC 8806 贊助認養'))}&body=${encodeURIComponent(pledgeMessage())}`;
  renderDock(total);
  // The totals tick when they change: the new value is written first, so it is never shown wrong.
  if (shownTotal !== null && total !== shownTotal && root.classList.contains('mo')) {
    ['#cart-total', '#dock-total'].forEach((sel) => $(sel).animate?.(
      [{ transform: 'translateY(-6px)', opacity: 0.4 }, { transform: 'none', opacity: 1 }],
      { duration: 240, easing: 'cubic-bezier(.22,1,.36,1)' }));
  }
  shownTotal = total;
}

function pledgeMessage() {
  const lines = pledgeLines();
  const total = lines.reduce((s, l) => s + l.amount, 0);
  const name = $('#namer-input')?.value.trim();
  return [
    UI('Hi FRC 8806! I\'d like to sponsor:', '嗨 FRC 8806！我想認養：'),
    ...lines.map((l) => `• ${l.text} — ${money(l.amount)}`),
    UI(`Total: ${money(total)}`, `合計：${money(total)}`),
    name ? UI(`Name on the robot: ${name}`, `機器人上的名稱：${name}`) : '',
  ].filter(Boolean).join('\n');
}

async function copyText(text) {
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

function addPart(id, n = 1) {
  const p = ALL_PARTS.find((x) => x.id === id);
  if (!p) return;
  if (p.custom) { cart.set(id, Math.max(0, n)); }
  else cart.set(id, Math.min(p.need, Math.max(0, (cart.get(id) || 0) + n)));
  syncParts();
}

function initPledge() {
  const list = $('#parts');
  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b) return;
    addPart(b.closest('.part').dataset.id, +b.dataset.step);
  });
  list.addEventListener('input', (e) => {
    if (!e.target.matches('.part__custom input')) return;
    const v = Math.max(0, Math.floor(+e.target.value || 0));
    cart.set('materials', v);
    syncParts();
  });
  $('#cart-clear').addEventListener('click', () => { cart.clear(); renderParts(); });
  $('#cart-send').addEventListener('click', sendPledge);
  $('#dock-send').addEventListener('click', sendPledge);
  onLang(renderParts);
}

// Copy the pledge, then open an Instagram DM to the team (used by the cart and the dock).
async function sendPledge() {
  const ok = await copyText(pledgeMessage());
  const note = $('#cart-note');
  note.textContent = ok
    ? UI('Copied! Paste it into the Instagram chat that just opened.', '已複製！請貼到剛開啟的 Instagram 對話中。')
    : UI('Open the chat and tell us what you\'d like to sponsor.', '請在對話中告訴我們你想認養的項目。');
  note.classList.add('is-done');
  window.open(`https://ig.me/m/${SITE.instagram}`, '_blank', 'noopener');
}

// The row is centred under the nav. A price tag activated from the keyboard also takes focus to the row's
// own control; a tap never does, so a phone never opens its keyboard on the amount field.
function flashPart(id, { keyboard } = {}) {
  const li = $(`#parts .part[data-id="${id}"]`);
  if (!li) return;
  goTo(li, { block: 'center', focus: keyboard ? li.querySelector('[data-step="1"]:not(:disabled), .part__custom input') : null });
  li.classList.remove('is-flash');
  void li.offsetWidth;
  li.classList.add('is-flash');
}

// ============================================================ mobile dock

function renderDock(total) {
  $('#dock-cta').hidden = total > 0;
  $('#dock-cart').hidden = !(total > 0);
  $('#dock-total').textContent = money(total);
}

// The dock is a phone shortcut to the pledge. It stays out of the way on the hero, near the
// inline cart and contact block, and whenever the parts list sits under it.
function initDock() {
  const dock = $('#dock');
  const blockers = new Set();
  const update = () => dock.classList.toggle('is-hidden', blockers.size > 0);
  // A fast jump can queue enter + leave in one batch, so apply the entries in order.
  const track = (entries) => {
    entries.forEach((e) => { if (e.isIntersecting) blockers.add(e.target); else blockers.delete(e.target); });
    update();
  };
  const io = new IntersectionObserver(track);
  ['#top', '#cart', '#contact'].forEach((sel) => io.observe($(sel)));
  // Only the bottom 88px of the viewport, where the dock sits.
  let partsIO;
  const watchParts = () => {
    partsIO?.disconnect();
    blockers.delete($('#parts'));
    partsIO = new IntersectionObserver(track, { rootMargin: `-${Math.max(0, innerHeight - 88)}px 0px 0px 0px` });
    partsIO.observe($('#parts'));
  };
  watchParts();
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(watchParts, 200); });
}

// ============================================================ budget chart

const sum = (rows) => rows.reduce((s, r) => s + r.amount, 0);
const pct = (part, whole) => {
  const p = Math.round(part / whole * 100);
  return p < 1 ? '<1%' : p + '%';
};

// Full-season split: build & compete vs team travel, computed from BUDGET. The bar is a dimensioned
// part: the season total is its overall dimension, and a chain dimension under it measures each
// group (the legend takes over at ≤640px, cad.css). The dimension geometry is aria-hidden.
function renderStack() {
  const total = sum(BUDGET);
  const groups = [
    { id: 'build', amount: sum(BUDGET.filter((b) => b.group === 'build')), label: UI('Build & compete', '打造與參賽') },
    { id: 'travel', amount: sum(BUDGET.filter((b) => b.group === 'travel')), label: UI('Team travel', '團隊差旅') },
  ];
  const basis = (g) => (g.amount / total * 100).toFixed(2);
  $('#budget-stack').innerHTML = `
    <div class="dim dim--total">
      <i class="dim__ln dim__ln--l" aria-hidden="true"></i>
      <p class="dim__txt"><span class="dim__lbl">${UI('Full season', '完整賽季')}</span> <b class="dim__val">${moneyShort(total)}</b></p>
      <i class="dim__ln dim__ln--r" aria-hidden="true"></i>
    </div>
    <div class="stack__bar" role="img" aria-label="${esc(groups.map((g) => `${g.label} ${moneyShort(g.amount)} ${pct(g.amount, total)}`).join(', '))}">
      ${groups.map((g, i) => `<div class="stack__seg${g.id === 'travel' ? ' stack__seg--travel' : ''}" style="flex-basis:${basis(g)}%;--k:${i}">${pct(g.amount, total)}</div>`).join('')}
    </div>
    <ol class="dim-chain">
      ${groups.map((g, i) => `<li class="dim dim--chain" style="flex-basis:${basis(g)}%;--k:${i}"><i class="dim__ln" aria-hidden="true"></i><span class="dim__lbl">${esc(g.label)}</span> <b class="dim__val">${moneyShort(g.amount)} · ${pct(g.amount, total)}</b></li>`).join('')}
    </ol>
    <ul class="stack__legend">
      ${groups.map((g) => `<li class="${g.id === 'travel' ? 'is-travel' : ''}">${esc(g.label)} <b>${moneyShort(g.amount)} · ${pct(g.amount, total)}</b></li>`).join('')}
    </ul>`;
}

let scope = 'build';
function renderBudget() {
  renderStack();
  const rows = BUDGET.filter((b) => scope === 'all' || b.group === 'build').sort((a, b) => b.amount - a.amount);
  const total = sum(rows);
  const max = rows[0].amount;
  $('#budget-scope').textContent = scope === 'all' ? UI('Full season:', '完整賽季：') : UI('Build & compete:', '打造與參賽：');
  $('#budget-total').textContent = moneyShort(total);
  $('#budget-total-label').textContent = scope === 'all'
    ? UI('Full season, including international team travel', '完整賽季，含國際賽事團費')
    : UI('To build, register and ship one season\'s robots', '一季打造、報名與運送機器人的費用');
  $('#bars').innerHTML = rows.map((r, i) => `
    <div class="bar${r.group === 'travel' ? ' bar--travel' : ''}" tabindex="0" data-id="${r.id}" style="--k:${i}">
      <div class="bar__label">${esc(t(r.label))}</div>
      <div class="bar__track"><div class="bar__fill" style="width:${(r.amount / max * 100).toFixed(2)}%"></div></div>
      <div class="bar__value">${moneyShort(r.amount)}<small>${pct(r.amount, total)}</small></div>
    </div>`).join('');
  $('#budget-table').innerHTML = `
    <thead><tr><th>${UI('Item', '項目')}</th><th>${UI('Amount', '金額')}</th></tr></thead>
    <tbody>${rows.map((r) => `<tr><td>${esc(t(r.label))}<small>${esc(t(r.detail))}</small></td><td>${money(r.amount)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>${UI('Total', '合計')}</td><td>${money(total)}</td></tr></tfoot>`;
}

function initBudget() {
  const toggles = $$('[data-scope]');
  const bars = $('#bars');
  toggles.forEach((b) => b.addEventListener('click', () => {
    scope = b.dataset.scope;
    toggles.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    // A new scope replots the line items (quickly, motion.css .is-replot): the new bars are born under
    // their covers, then uncovered. A language switch re-renders in place and replots nothing.
    const replot = root.classList.contains('mo') && bars.classList.contains('is-in');
    if (replot) bars.classList.remove('is-in', 'is-replot');
    renderBudget();
    if (replot) requestAnimationFrame(() => requestAnimationFrame(() => bars.classList.add('is-in', 'is-replot')));
  }));
  const tip = $('#bars-tip');
  const box = $('#budget');
  let tipBy = ''; // 'pointer' or 'focus'
  const show = (bar, x, y, by) => {
    tipBy = by;
    const r = BUDGET.find((b) => b.id === bar.dataset.id);
    tip.innerHTML = `<b>${esc(t(r.label))} · ${money(r.amount)}</b>${esc(t(r.detail))}`;
    tip.hidden = false;
    const bb = box.getBoundingClientRect();
    const tw = tip.offsetWidth;
    tip.style.left = Math.min(bb.width - tw - 12, Math.max(12, x - bb.left + 16)) + 'px';
    tip.style.top = (y - bb.top + 18) + 'px';
  };
  bars.addEventListener('pointermove', (e) => {
    const bar = e.target.closest('.bar');
    if (bar) show(bar, e.clientX, e.clientY, 'pointer'); else tip.hidden = true;
  });
  bars.addEventListener('pointerleave', () => { tip.hidden = true; });
  bars.addEventListener('focusin', (e) => {
    const bar = e.target.closest('.bar');
    const r = bar.getBoundingClientRect();
    show(bar, r.left + 200, r.bottom - 8, 'focus');
  });
  bars.addEventListener('focusout', () => { tip.hidden = true; });
  // A smooth wheel glide moves the page under a still pointer (no pointermove): a tip the pointer opened
  // goes with the first scroll. One opened by keyboard focus stays with its bar.
  addEventListener('scroll', () => { if (!tip.hidden && tipBy === 'pointer') tip.hidden = true; }, { passive: true });
  onLang(renderBudget);
}

// ============================================================ contact + footer

function renderContact() {
  const ig = `https://www.instagram.com/${SITE.instagram}/`;
  const btns = [
    `<a class="btn btn--primary" href="https://ig.me/m/${SITE.instagram}" target="_blank" rel="noopener">${ICONS.chat}<span>${UI('Message us on Instagram', '在 Instagram 私訊我們')}</span></a>`,
    `<a class="btn btn--ghost" href="${SITE.facebook}" target="_blank" rel="noopener">${ICONS.ext}<span>Facebook</span></a>`,
    SITE.email ? `<a class="btn btn--ghost" href="mailto:${SITE.email}">${ICONS.mail}<span>${UI('E-mail the team', '寄信給我們')}</span></a>` : '',
    SITE.proposalUrl ? `<a class="btn btn--ghost" href="${esc(SITE.proposalUrl)}" target="_blank" rel="noopener" download>${ICONS.file}<span>${UI('Download our sponsorship proposal (PDF)', '下載贊助企劃書（PDF）')}</span></a>` : '',
    `<a class="btn btn--ghost" href="sponsor/${PREVIEW ? '?draft' : ''}">${ICONS.file}<span>${UI('One-page sponsor sheet', '一頁式贊助簡介')}</span></a>`,
  ];
  $('#contact-buttons').innerHTML = btns.join('');
  const names = SPONSORS.map((s) => t(s));
  $('#hero-sponsors').innerHTML = `<li class="cells__label">${UI('Partners', '合作夥伴')}</li>` + names.map((n) => `<li>${esc(n)}</li>`).join('');
  // Chinese names have no spaces to break at, so each one is kept whole.
  const nw = (n) => `<span class="nowrap">${esc(n)}</span>`;
  $('#contact-sponsors').innerHTML = zh()
    ? `與 ${names.slice(0, -1).map(nw).join('、')}及${nw(names.at(-1))}一起支持我們。`
    : esc(`Join ${names.slice(0, -1).join(', ')} and ${names.at(-1)}.`);
  $('#footer-links').innerHTML = [
    [ig, `Instagram @${SITE.instagram}`],
    [SITE.facebook, 'Facebook'],
    [SITE.youtube, 'YouTube'],
    [SITE.tba, 'The Blue Alliance'],
    [SITE.frcEvents, 'FRC Events'],
    [SITE.github, 'GitHub'],
  ].map(([h, l]) => `<li><a href="${h}" target="_blank" rel="noopener">${esc(l)}</a></li>`).join('');
}

// ============================================================ sponsor levels, progress, latest

function renderLevels() {
  const box = $('#levels');
  box.hidden = !SHOW_LEVELS;
  if (!SHOW_LEVELS) return;
  $('#levels-grid').innerHTML = levelCards(zh(), esc);
  const head = $('#levels .subhead');
  head.querySelector('.draft-stamp')?.remove();
  if (LEVELS.draft) head.insertAdjacentHTML('afterbegin', DRAFT_STAMP());
}

// Under the pledge total: the level it reaches, and how far the next one is.
function renderCartLevel(total) {
  const el = $('#cart-level');
  if (!SHOW_LEVELS || !total) { el.hidden = true; return; }
  const { cur, next } = levelFor(total);
  const name = (x) => `<b>${esc(t(x.name))}</b>`;
  const parts = [];
  if (cur) parts.push(UI(`This pledge reaches the ${name(cur)} level.`, `這份認養已達到${name(cur)}。`));
  if (next) parts.push(UI(`${money(next.from - total)} more for ${name(next)}.`, `再 ${money(next.from - total)} 即可成為${name(next)}。`));
  el.innerHTML = parts.join(zh() ? '' : ' ');
  el.hidden = false;
}

function renderRaise() {
  const box = $('#raise');
  box.hidden = !shows(FUNDRAISING);
  if (box.hidden) return;
  const r = raiseInfo();
  const pct = r.pct < 10 && r.pct > 0 ? r.pct.toFixed(1) : Math.round(r.pct);
  box.innerHTML = `
    ${FUNDRAISING.draft ? DRAFT_STAMP() : ''}
    <p class="raise__label">${UI(`${r.season} season · raised so far`, `${r.season} 賽季 · 目前募得`)}</p>
    <p class="raise__nums"><b>${money(r.raised)}</b> <span>${UI(`of ${money(r.goal)}`, `／目標 ${money(r.goal)}`)}</span> <i>${pct}%</i></p>
    <div class="raise__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(r.pct)}"
      aria-label="${esc(UI(`Raised ${money(r.raised)} of ${money(r.goal)}`, `已募得 ${money(r.raised)}，目標 ${money(r.goal)}`))}">
      <span class="raise__fill" style="width:${r.pct.toFixed(2)}%"></span>
      ${[25, 50, 75].map((q) => `<i class="raise__tick" style="left:${q}%"></i>`).join('')}
    </div>
    <p class="raise__note">${r.updated ? UI(`Updated ${fmtDate(r.updated)}.`, `更新於 ${fmtDate(r.updated)}。`) : ''}
      <a href="#pledge">${UI('Help close the gap', '一起補上缺口')}</a></p>`;
}

// ============================================================ paying directly

// PAYMENT (data.js): a payment link and bank details under the pledge builder. While it is a draft, the
// ?draft preview marks every empty field "To confirm"; once published, an empty field hides its part.
const SHOW_PAY = shows(PAYMENT);

function renderPay() {
  const box = $('#pay');
  box.hidden = $('#cart-pay').hidden = !SHOW_PAY;
  if (!SHOW_PAY) return;
  const draft = !!PAYMENT.draft;
  const online = PAYMENT.online || {};
  const bank = PAYMENT.bank || {};
  const tbc = `<span class="pay__tbc">${UI('To confirm', '待確認')}</span>`;
  const label = (n, text) => `<p class="pay__label"><span class="pay__n">${n}</span>${text}</p>`;
  const cells = [];

  if (online.url || draft) {
    const by = online.by ? esc(online.by) : '';
    cells.push(`
      ${label('A', UI('Pay online', '線上付款'))}
      <p class="pay__text">${by
        ? UI(`By card and other methods, on ${by}'s secure payment page. Your card details never reach this site.`, `在 ${by} 的安全付款頁面，用信用卡或其他方式付款。卡號不會經過本站。`)
        : UI('By card and other methods, on the payment service\'s secure page. Your card details never reach this site.', '在金流服務的安全付款頁面，用信用卡或其他方式付款。卡號不會經過本站。')}</p>
      ${online.url
        ? `<a class="btn btn--primary" href="${esc(online.url)}" target="_blank" rel="noopener">${ICONS.ext}<span>${UI('Pay online', '前往付款')}</span></a>`
        : `<p class="pay__text">${UI('Payment link', '付款連結')} ${tbc}</p>`}`);
  }

  if (bank.account || draft) {
    const rows = [
      [UI('Bank', '銀行'), t(bank.name)],
      [UI('Bank code', '銀行代碼'), bank.code, true],
      [UI('Branch', '分行'), t(bank.branch)],
      [UI('Account name', '戶名'), t(bank.holder)],
      [UI('Account no.', '帳號'), bank.account, true, true],
    ].filter(([, v]) => v || draft);
    cells.push(`
      ${label('B', UI('Bank transfer', '銀行轉帳'))}
      <dl class="pay__bank">${rows.map(([k, v, mono, copy]) => `
        <div><dt>${k}</dt><dd>${!v ? tbc : mono ? `<code>${esc(v)}</code>` : esc(v)}${v && copy
          ? `<button class="pay__copy" type="button" data-copy="${esc(v)}">${UI('Copy', '複製')}</button>` : ''}</dd></div>`).join('')}
      </dl>`);
  }

  const receipt = t(PAYMENT.receipt);
  cells.push(`
    ${label(String.fromCharCode(65 + cells.length), UI('After you pay', '付款之後'))}
    <p class="pay__text">${UI('Send us your pledge, or just your name, on Instagram, so we know the payment is yours and can thank you.', '請在 Instagram 傳給我們你的認養清單，或只留下名字，讓我們知道是誰付的款，好向你道謝。')}</p>
    ${receipt ? `<p class="pay__text">${esc(receipt)}</p>` : draft ? `<p class="pay__text">${UI('Receipts and tax deduction', '收據與抵稅')} ${tbc}</p>` : ''}
    <a class="btn btn--ghost" href="https://ig.me/m/${SITE.instagram}" target="_blank" rel="noopener">${ICONS.chat}<span>${UI('Message us on Instagram', '在 Instagram 私訊我們')}</span></a>`);

  box.innerHTML = `
    <div class="pay__head">
      ${draft ? DRAFT_STAMP() : ''}
      <h4 class="pay__title">${UI('Pay directly', '直接付款')}</h4>
      <p>${UI('Know what you\'d like to give? Pay online or by bank transfer.', '已經決定要支持多少？可以線上付款或銀行轉帳。')}</p>
    </div>
    <div class="pay__grid" style="--n:${cells.length}">${cells.map((c) => `<div class="pay__cell">${c}</div>`).join('')}</div>`;
}

function initPay() {
  if (!SHOW_PAY) return;
  $('#pay').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    const ok = await copyText(b.dataset.copy);
    b.textContent = ok ? UI('Copied', '已複製') : UI('Select it to copy', '請手動選取複製');
    setTimeout(() => { if (b.isConnected) b.textContent = UI('Copy', '複製'); }, 2000);
  });
  onLang(renderPay);
}

function renderLatest() {
  const items = latest(3);
  $('#latest').hidden = !items.length;
  $('#latest-list').innerHTML = items.map((x) => {
    const ext = /^https?:/.test(x.link);
    const body = `<time datetime="${esc(x.date)}">${esc(fmtDate(x.date))}</time><span>${esc(t(x.t))}${x.draft ? ` ${DRAFT_STAMP()}` : ''}</span>`;
    return `<li>${x.link ? `<a href="${esc(x.link)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${body}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8h11M9 3.5 13.5 8 9 12.5"/></svg></a>` : `<div>${body}</div>`}</li>`;
  }).join('');
}

// ============================================================ robot showcase

// `ref` is the tag's balloon: the part's bill-of-materials item number, or the budget sheet it points to.
const HOTSPOTS = [
  { id: 'x60', anchor: 'x60', part: 'x60', ref: ITEM.x60, label: { en: 'Kraken X60', zh: '海妖 X60 馬達' }, tag: { en: 'NT$9,500 · Sponsor one', zh: 'NT$9,500 · 認養一顆' } },
  { id: 'x44', anchor: 'x44', part: 'x44', ref: ITEM.x44, label: { en: 'Kraken X44', zh: '海妖 X44 馬達' }, tag: { en: 'NT$5,500 · Sponsor one', zh: 'NT$5,500 · 認養一顆' }, left: true },
  { id: 'camera', anchor: 'camera', budget: true, ref: '07.2', label: { en: 'Vision camera', zh: '視覺辨識鏡頭' }, tag: { en: 'Electronics · see the budget', zh: '電控 · 查看預算' } },
  { id: 'rio', anchor: 'rio', budget: true, ref: '07.2', desktopOnly: true, label: { en: 'roboRIO controller', zh: 'roboRIO 主控' }, tag: { en: 'Electronics · see the budget', zh: '電控 · 查看預算' }, left: true },
  { id: 'elevator', anchor: 'elevator', part: 'materials', ref: ITEM.materials, desktopOnly: true, label: { en: 'Aluminium & carbon fibre', zh: '鋁材與碳纖維' }, tag: { en: 'Materials fund · any amount', zh: '材料基金 · 任意金額' }, left: true },
];

// Probe once, and give the context back straight away (the real renderer makes its own).
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'));
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch (e) { return false; }
}

const idle = (fn, timeout) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout }) : setTimeout(fn, 1));
// info.keyboard: the tag was activated from the keyboard (see flashPart).
const onHotspot = (h, info = {}) => {
  if (h.part) { if (h.part !== 'materials') addPart(h.part, 1); flashPart(h.part, info); }
  else goTo($('#budget'));
};

// Without the procedural 3D model (no WebGL, or a custom GLB) the price tags become a plain list of
// buttons and the sponsor panel is drawn on a 2D card, so both tabs still do what their text says.
async function initFlatShowcase(view3d, input) {
  const tags = document.createElement('div');
  tags.className = 'flat-tags';
  tags.innerHTML = HOTSPOTS.map((h) => `<button class="hotspot__tag" type="button" data-id="${h.id}"${h.desktopOnly ? ' data-desktop-only' : ''}>${typeof h.ref === 'number' ? balloon(h.ref) : sheetRef(h.ref)}<span class="hotspot__text"><b></b><span></span></span></button>`).join('');
  tags.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) onHotspot(HOTSPOTS.find((h) => h.id === b.dataset.id), { keyboard: e.detail === 0 });
  });
  const card = document.createElement('div');
  card.className = 'flat-card';
  const c = document.createElement('canvas');
  c.width = 768; c.height = 1024;
  c.setAttribute('role', 'img');
  card.appendChild(c);
  view3d.append(tags, card);
  const { drawSponsorPanel } = await import('./sponsor-panel.js');
  const sponsors = SPONSORS.map((x) => x.en.replace(' Technologies', ''));
  const draw = () => {
    drawSponsorPanel(c.getContext('2d'), c.width, c.height, input.value.trim(), sponsors);
    c.setAttribute('aria-label', UI('Sponsor panel preview: ', '贊助面板預覽：') + [input.value.trim(), ...sponsors].filter(Boolean).join(', '));
  };
  input.addEventListener('input', draw);
  document.fonts?.ready.then(draw);
  onLang(() => {
    $$('button', tags).forEach((b) => {
      const h = HOTSPOTS.find((x) => x.id === b.dataset.id);
      b.querySelector('b').textContent = t(h.label);
      b.querySelector('.hotspot__text > span').textContent = t(h.tag);
    });
    draw();
  });
  view3d.classList.add('is-flat');
}

// The view is a CAD viewport. Its top-right label names the drawing view of each tab (they match the
// A/B/C tabs). Its bottom-left status line follows the model's real build stages while it regenerates
// (robot-model.js yields, then scene.js), then reads the live camera angles (phones: the
// "illustrative model" note). All of it is aria-hidden: the canvas label says the same.
const VIEW_LABELS = {
  build: { en: 'View A · Assembly', zh: '視圖 A · 組立圖' },
  price: { en: 'View B · Exploded', zh: '視圖 B · 爆炸圖' },
  logo: { en: 'View C · Detail', zh: '視圖 C · 局部詳圖' },
};
const STAGES = {
  frame: { en: 'Frame', zh: '車架' },
  drive: { en: 'Swerve drive & bumpers', zh: 'Swerve 底盤與防撞框' },
  electronics: { en: 'Electronics', zh: '電控系統' },
  elevator: { en: 'Elevator', zh: '升降機構' },
  effector: { en: 'End effector', zh: '末端執行器' },
  intake: { en: 'Intake', zh: '夾取機構' },
  shading: { en: 'Shading', zh: '材質著色' },
  model: { en: 'Model', zh: '模型' },
};
// The built-in robot's stages in build order; a custom model (SITE.robotModelUrl) is a single one.
const BUILD_STAGES = ['frame', 'drive', 'electronics', 'elevator', 'effector', 'intake', 'shading'];

// Tabs work on their own (text only); the 3D engine is loaded when #robot comes near the viewport.
function initShowcase() {
  const section = $('#robot');
  const tabs = $$('#robot-tabs [role="tab"]');
  const panels = $$('#robot .tabpanel');
  const view3d = $('#robot-view');
  const viewLabel = $('#view-label b');
  const status = $('#view-status');
  const regenText = $('.vs-txt', status);
  const regenBar = $('.vs-bar', status);
  const [azOut, elOut] = $$('.vs-readout b', status);
  let view = 'build';
  let engine = null;

  // Status line: idle → working ("Regenerating · 3/7 · Electronics": the stage in progress) → done
  // ("Regenerated", 1.2s) → rest. Each finished stage writes the text and the bar once.
  let order = SITE.robotModelUrl ? ['model'] : BUILD_STAGES, built = 0, state = 'idle';
  const paintStatus = () => {
    if (status.dataset.state !== state) status.dataset.state = state;
    if (state === 'working') {
      const n = Math.min(built, order.length - 1);
      regenText.textContent = `${UI('Regenerating', '重新生成中')} · ${n + 1}/${order.length} · ${t(STAGES[order[n]])}`;
    } else if (state === 'done') regenText.textContent = UI('Regenerated', '已重新生成');
  };
  const onStage = (id) => {
    if (id === 'done') {
      state = 'done';
      paintStatus();
      setTimeout(() => { state = 'rest'; paintStatus(); }, 1200);
      return;
    }
    if (!order.includes(id)) order = BUILD_STAGES; // a custom model that failed to load: the built-in robot
    built = order.indexOf(id) + 1;
    regenBar.style.setProperty('--p', (built / order.length).toFixed(3));
    paintStatus();
  };
  // Whole degrees from scene.js, only when one changes: text only, no layout read.
  const deg = (n) => (n < 0 ? '-' : '') + String(Math.abs(n)).padStart(3, '0');
  const onCamera = (az, el) => { azOut.textContent = deg(az); elOut.textContent = deg(el); };

  const select = (btn, focus) => {
    view = btn.dataset.view;
    tabs.forEach((b) => {
      const on = b === btn;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    panels.forEach((p) => p.classList.toggle('is-active', p.dataset.view === view));
    view3d.dataset.view = view;
    viewLabel.textContent = t(VIEW_LABELS[view]);
    if (focus) btn.focus();
    engine?.setView(view);
  };
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => select(b));
    b.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (step) { e.preventDefault(); select(tabs[(i + step + tabs.length) % tabs.length], true); }
      else if (e.key === 'Home') { e.preventDefault(); select(tabs[0], true); }
      else if (e.key === 'End') { e.preventDefault(); select(tabs[tabs.length - 1], true); }
    });
  });
  view3d.dataset.view = view;
  onLang(() => { viewLabel.textContent = t(VIEW_LABELS[view]); paintStatus(); });

  const input = $('#namer-input');
  view3d.addEventListener('pointerdown', () => view3d.classList.add('is-dragged'), { once: true });

  const flat = () => { root.classList.add('no-webgl'); initFlatShowcase(view3d, input); };
  const start = async () => {
    if (!hasWebGL()) { flat(); return; }
    state = 'working';
    paintStatus(); // "1/7 · Frame" from the moment the engine starts loading
    try {
      const { initShowcase: boot } = await import('./scene.js');
      engine = await boot({
        canvas: $('#robot-canvas'),
        wrap: view3d,
        section,
        hotspotLayer: $('#hotspots'),
        hotspots: HOTSPOTS,
        sponsors: SPONSORS.map((s) => s.en.replace(' Technologies', '')),
        modelUrl: SITE.robotModelUrl,
        reducedMotion,
        lang,
        view,
        onHotspot,
        onStage,
        onCamera,
      });
      engine.setView(view); // in case a tab was picked while the engine was loading
      REDUCED.addEventListener?.('change', (e) => engine.setReducedMotion?.(e.matches));
      if (engine.custom) initFlatShowcase(view3d, input);
      engine.setName(input.value.trim());
      input.addEventListener('input', () => engine.setName(input.value.trim()));
      // onLang runs once now too: the language may have changed while the engine was loading.
      onLang(() => { engine.setLang(lang); engine.redrawText(); });
      document.fonts?.ready.then(() => engine.redrawText());
    } catch (e) {
      console.error(e);
      flat();
    }
  };
  // About one viewport ahead, and only once the main thread has a quiet moment.
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    idle(start, 1500);
  }, { rootMargin: '100% 0px' }).observe(section);
}

// ============================================================ content pages + videos

// The Videos links stay hidden until VIDEOS in data.js has a video. (The links need no language: on the
// Chinese copy, zh/, the same relative links lead to the Chinese pages.)
function renderPageLinks() {
  $$('[data-page-link]').forEach((a) => {
    a.hidden = a.dataset.pageLink === 'videos' && !HAS_VIDEOS;
    if (a.parentElement.tagName === 'LI') a.parentElement.hidden = a.hidden;
  });
}

// The three newest season videos (recaps, reveals, award videos) under the results, when there are any. Drawn once, before the language is
// applied: the cards carry both languages (data-zh), like the static markup.
function renderHomeVideos() {
  const box = $('#home-videos');
  if (!box || !HAS_VIDEOS) return;
  box.hidden = false;
  box.innerHTML = `<p class="label" data-zh="影片">Videos</p>
    <ul class="vids">${VIDEO_LIST.filter((v) => v.season).slice(0, 3).map((v) => videoCard(v, 'h3')).join('')}</ul>
    <p class="results__more"><a class="more" href="videos/" data-page-link="videos"><span data-zh="所有影片">All videos</span> <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8h11M9 3.5 13.5 8 9 12.5"/></svg></a></p>`;
}

// ============================================================ boot

// Counts that come straight from data.js.
$$('.js-outreach-count').forEach((el) => { el.dataset.count = el.textContent = N.outreach; });
$('#kpi-exchanges').dataset.count = $('#kpi-exchanges').textContent = N.exchanges;
$('#score-awards').dataset.count = $('#score-awards').textContent = N.awards;
$('#score-regionals').dataset.count = $('#score-regionals').textContent = N.regionals;

onLang(fillCounts);
onLang(renderSeasons);
onLang(renderImpact);
renderMap();
onLang(renderSeasonNow);
initPledge();
initBudget();
onLang(renderContact);
onLang(renderLevels);
onLang(renderRaise);
initPay();
onLang(renderLatest);
renderHomeVideos();
onLang(renderPageLinks);
initVideos(document);
applyLang();
initZones();
initMenu();
initRail();
initMotion();
initMarquee();
initDock();
initShowcase();
initSmoothScroll();
initHeroGears(document.querySelector('.hero__body'));
initTapGears();
