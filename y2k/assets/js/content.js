// What the Y2K home page (main.js) and the Y2K Results, Outreach and Videos pages (page.js) both show:
// the counts from data.js, each season's event record, the outreach, exchange and press lists, and the
// video cards. Text comes out in the current language (t / UI), so callers render inside onLang().
// The videos are the main site's (VIDEOS in assets/js/data.js, through its content.js): this edition
// keeps no list of its own.
import { SITE, SEASONS as ALL_SEASONS, GOALS, OUTREACH, EXCHANGES, MEDIA } from './data.js';
import { balloon } from './cad.js';
import { zh, t, UI, esc } from './i18n.js';
import { VIDEO_LIST, HAS_VIDEOS } from '../../../assets/js/content.js';

export { ALL_SEASONS, VIDEO_LIST, HAS_VIDEOS };

// Seasons marked `draft` (results not yet confirmed) stay off the page and out of every count.
export const SEASONS = ALL_SEASONS.filter((s) => !s.draft);

export const fmtDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  if (zh()) return d ? `${y}/${m}/${d}` : `${y}/${m}`;
  const mon = new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'short' });
  return d ? `${mon} ${d}, ${y}` : `${mon} ${y}`;
};

const ARROW = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8h11M9 3.5 13.5 8 9 12.5"/></svg>';
const EXT = ' target="_blank" rel="noopener"';

// ============================================================ counts from data.js

// A season's official regionals and their awards. Off-season events (`offseason`) are shown on the
// season's card but never counted.
export const eventsOf = (season) => season.events || [];
export const awardsOf = (season) => eventsOf(season).flatMap((e) => e.awards || []);
export const N = {
  awards: SEASONS.reduce((n, s) => n + awardsOf(s).length, 0),
  seasons: SEASONS.length,
  regionals: ALL_SEASONS.reduce((n, s) => n + eventsOf(s).length, 0),
  outreach: OUTREACH.length,
  exchanges: EXCHANGES.length,
};

// Where we've competed, in season order: "New Taipei City, Hawaii, Istanbul, Arizona and Shanghai".
// Attendance is a confirmed fact even for a draft season, so places and the regional count read every
// season; awards and the season cards only read confirmed ones.
export const PLACES_PLAYED = ALL_SEASONS.flatMap((s) => eventsOf(s).map((e) => e.place))
  .filter((p, i, all) => all.findIndex((q) => q.en === p.en) === i);
// Award balloons: the official awards numbered 1, 2, 3… in the order they were won (oldest season
// first, events in season order), so the headline count is itemized on the cards. Keyed by event.
const AWARD_NO = new Map();
[...SEASONS].sort((a, b) => a.year - b.year).reduce((k, s) => eventsOf(s).reduce((k2, e) => {
  AWARD_NO.set(e, (e.awards || []).map((_, i) => k2 + i + 1));
  return k2 + (e.awards || []).length;
}, k), 0);
// An award's full official name: "Excellence in Engineering Award sponsored by Littelfuse".
export const awardName = (a) => (zh() ? a.zh + (a.by ? `（${a.by.zh}）` : '') : a.en + (a.by ? ` ${a.by.en}` : ''));
export const joinList = (list, l) => {
  const names = list.map((p) => (l === 'zh' ? p.zh : p.en));
  if (names.length < 2) return names.join('');
  const last = names[names.length - 1];
  return l === 'zh' ? `${names.slice(0, -1).join('、')}與${last}` : `${names.slice(0, -1).join(', ')} and ${last}`;
};

// ============================================================ results

// Each season is a card: its photo (the newest season, until it has one: a stat panel), the year and
// game, and an event record laid out like a drawing's revision table: one row per event (EVENT · DATES ·
// TEAMS · RANK · W-L-T · ALLIANCE · RESULT), the event's awards under it with their numbered balloons
// (AWARD_NO; blue for the alliance results), then the off-season events, which are never counted.
// Narrow cards (cad.css, a container query) restack each row as a small card with the same cells.
// The newest season leads as a wide card; earlier seasons follow, newest first. Each season is plotted
// as it arrives (data-plot, keyed by year so a language switch never replays it; motion.js), row group
// by row group (--r).
// `y2k` is the path from the page to y2k/ ('' on the home page, '../' one folder down); with `videos`,
// each season's videos follow its record.
export function seasonsHTML({ y2k = '', videos = false } = {}) {
  const ordered = [...SEASONS].sort((a, b) => b.year - a.year);
  return ordered.map((s, i) => seasonHTML(s, i === 0, y2k, videos)).join('');
}

const ROLE = { captain: { en: 'captain', zh: '隊長' }, pick1: { en: '1st pick', zh: '第一指名' }, pick2: { en: '2nd pick', zh: '第二指名' } };
const monShort = (m) => new Date(2000, m - 1, 1).toLocaleString('en-US', { month: 'short' });
// "Mar 12–15" / "3/12–15" (the year is the card's).
const fmtRange = ([a, b]) => {
  const [, m1, d1] = a.split('-').map(Number), [, m2, d2] = b.split('-').map(Number);
  if (zh()) return m1 === m2 ? `${m1}/${d1}–${d2}` : `${m1}/${d1}–${m2}/${d2}`;
  return m1 === m2 ? `${monShort(m1)} ${d1}–${d2}` : `${monShort(m1)} ${d1} – ${monShort(m2)} ${d2}`;
};
const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
// A score ("463–438") never breaks at its dash.
const scores = (str) => str.replace(/(\d)–(\d)/g, '$1⁠–⁠$2');

function recordTable(s) {
  const head = [UI('Event', '賽事'), UI('Dates', '日期'), UI('Teams', '隊數'), UI('Rank', '排名'), UI('W-L-T<span class="sr-only"> (qualification matches)</span>', '勝敗和<span class="sr-only">（資格賽）</span>'), UI('Alliance', '聯盟'), UI('Result', '成績')];
  // Each cell repeats its column name for the narrow layout, where the header row is hidden.
  const k = (i) => `<span class="rec__k" aria-hidden="true">${head[i]}</span>`;
  const v = (main, sub) => `<span class="rec__v">${main}</span>${sub ? `<span class="rec__s">${sub}</span>` : ''}`;
  const none = `<span aria-hidden="true">—</span><span class="sr-only">${UI('not confirmed', '未確認')}</span>`;
  const row = (e, off) => {
    const href = off ? `https://www.thebluealliance.com/event/${e.key}` : `https://frc-events.firstinspires.org/${s.year}/${e.code}`;
    const al = e.alliance;
    return `<tr class="rec__ev" role="row">
      <th class="rec__name" scope="row" role="rowheader"><span class="rec__title">${zh() ? esc(t(e.name)) : esc(t(e.name)).replace(/[㐀-鿿]+/g, '<span lang="zh-Hant">$&</span>')}</span><span class="rec__meta"><a class="rec__code" href="${href}" target="_blank" rel="noopener">${esc(off ? e.key : e.code)}<span class="sr-only"> – ${off ? 'The Blue Alliance' : 'FRC Events'}</span></a><span class="rec__venue">${esc(t(e.venue))}</span></span></th>
      <td class="rec__dt" role="cell">${k(1)}${v(esc(fmtRange(e.dates)))}</td>
      <td class="rec__tm${e.rank ? ' is-dup' : ''}" role="cell">${k(2)}${v(e.teams)}</td>
      <td class="rec__rk${e.rank ? '' : ' is-na'}" role="cell">${k(3)}${v(e.rank ? UI(`${e.rank} of ${e.teams}`, `${e.rank}／${e.teams}`) : none)}</td>
      <td class="rec__wl" role="cell">${k(4)}${v(e.wlt)}</td>
      <td class="rec__al" role="cell">${k(5)}${v(al ? UI(`Alliance ${al.n}`, `第${al.n}聯盟`) : none, al?.role ? esc(t(ROLE[al.role])) : '')}</td>
      <td class="rec__rs" role="cell">${k(6)}${v(esc(t(e.result)), esc(scores(t(e.result.sub))))}</td>
    </tr>`;
  };
  const awards = (e) => {
    const list = e.awards || [], nos = AWARD_NO.get(e) || [];
    if (!list.length && !e.note) return '';
    return `<tr class="rec__aw" role="row"><td colspan="7" role="cell">
      ${list.length ? `<ul class="rec__awards" aria-label="${esc(UI(`Awards at the ${e.name.en}`, `${e.name.zh}獎項`))}">${list.map((a, i) => `<li class="${a.star ? 'is-star' : ''}">${balloon(nos[i])}<span>${esc(t(a))}${a.by ? ` <small>${esc(t(a.by))}</small>` : ''}</span></li>`).join('')}</ul>` : ''}
      ${e.note ? `<p class="rec__note">${esc(scores(t(e.note)))}</p>` : ''}
    </td></tr>`;
  };
  const off = s.offseason || [];
  return `<table class="rec" role="table">
    <caption class="sr-only">${UI(`${s.year} event record`, `${s.year} 賽季賽事紀錄`)}</caption>
    <colgroup><col class="rec__c-ev"><col class="rec__c-dt"><col class="rec__c-tm"><col class="rec__c-rk"><col class="rec__c-wl"><col class="rec__c-al"><col class="rec__c-rs"></colgroup>
    <thead role="rowgroup"><tr role="row">${head.map((h) => `<th scope="col" role="columnheader">${h}</th>`).join('')}</tr></thead>
    ${eventsOf(s).map((e) => `<tbody class="rec__group" role="rowgroup">${row(e)}${awards(e)}</tbody>`).join('')}
    ${off.length ? `<tbody class="rec__group rec__group--off" role="rowgroup">
      <tr class="rec__offhead" role="row"><th colspan="7" scope="colgroup" role="columnheader">${UI(`Off-season event${off.length > 1 ? 's' : ''} · not counted in the FRC awards`, '季後賽 · 不計入 FRC 獎項')}</th></tr>
      ${off.map((e) => row(e, true)).join('')}
    </tbody>` : ''}
  </table>`;
}

function seasonHTML(s, latest, y2k, videos) {
  const n = awardsOf(s).length, r = eventsOf(s).length;
  const regionals = UI(`${r} regional${r === 1 ? '' : 's'}`, `${r} 場區域賽`);
  const media = s.img
    ? `<img class="season__img" src="${y2k}../assets/img/${s.img}" alt="${esc(t(s.imgAlt) || `${s.year}`)}" loading="lazy" width="640" height="480">`
    : latest
      ? `<div class="season__img season__stat"><span class="season__stat-year">${UI(`${s.year} season`, `${s.year} 賽季`)}</span><span><span class="season__stat-num" data-count="${n}">${n}</span><span class="season__stat-label">${UI(n === 1 ? 'FRC award' : 'FRC awards', '座 FRC 獎項')}</span><span class="season__stat-sub">${regionals}</span>${s.record ? `<span class="season__stat-sub">${UI(`Record ${s.record} incl. playoffs`, `戰績 ${s.record}（含淘汰賽）`)}</span>` : ''}</span></div>`
      : `<div class="season__img season__img--empty" aria-hidden="true"><img src="${y2k}../assets/img/mark-white.webp" alt="" width="512" height="512" loading="lazy"></div>`;
  const sum = [s.note && t(s.note), regionals, UI(`${n} FRC award${n === 1 ? '' : 's'}`, `${n} 座 FRC 獎項`)].filter(Boolean).join(' · ');
  const vids = videos ? VIDEO_LIST.filter((v) => v.season === s.year) : [];
  return `
    <article class="season${latest ? ' season--latest' : ''}" aria-labelledby="season-${s.year}" data-plot data-key="${s.year}">
      <div class="win__bar season__bar${latest ? '' : ' win__bar--idle'}" aria-hidden="true">
        <svg class="px"><use href="${y2k}assets/img/pixel-icons.svg#px-${latest ? 'trophy' : 'disk'}"/></svg>
        <p class="win__title">SEASON_${s.year}.LOG</p>
        <span class="win__ctl"><i>_</i><i>□</i><i>×</i></span>
      </div>
      <div class="season__media">${media}</div>
      <div class="season__head">
        ${latest ? `<p class="badge season__badge">${UI('Latest season', '最新賽季')}</p>` : ''}
        <div class="season__title"><h3 class="season__year" id="season-${s.year}">${s.year}</h3><p class="season__game"><span>${UI('Game', '賽題')}</span> ${esc(s.game)}</p></div>
        ${latest ? '' : `<p class="season__sum">${esc(sum)}</p>`}
      </div>
      <div class="season__rec">${recordTable(s)}</div>${vids.length ? `
      <div class="season__vids">
        <p class="label">${UI(`${s.year} videos`, `${s.year} 賽季影片`)}</p>
        ${videoGrid(vids, 'h4')}
      </div>` : ''}
    </article>`;
}

// The results footnote: the best confirmed qualification run (the best rank for the field size), and
// when the results were checked.
export function resultsNoteHTML() {
  const best = SEASONS.flatMap((s) => eventsOf(s).filter((e) => e.rank).map((e) => ({ e, year: s.year })))
    .sort((a, b) => a.e.rank / a.e.teams - b.e.rank / b.e.teams)[0];
  const checked = UI(`W-L-T and rank are from qualification matches. Results checked against FRC Events / The Blue Alliance data, ${fmtDate(SITE.checked)}.`, `勝敗和與排名為資格賽成績。戰績已依 FRC Events／The Blue Alliance 資料核對（${fmtDate(SITE.checked)}）。`);
  return (best
    ? `<span class="cite__best">${esc(UI(`Best qualification run: ${best.e.wlt}, ranked ${ord(best.e.rank)} of ${best.e.teams} at the ${best.year} ${best.e.name.en}.`, `最佳資格賽表現：${best.year} ${best.e.name.zh}，${best.e.teams} 隊中排名第 ${best.e.rank}（${best.e.wlt}）。`))}</span>${UI(' ', '')}`
    : '') + `<span>${esc(checked)}</span>`;
}

// `sponsor` is the address of the home page's Sponsor section from this page.
export const goalsHTML = (sponsor = '#sponsor') => `
    <p class="label goals__label">${UI('Next, we\'re going for', '接下來，我們的目標')}</p>
    <ul class="cells goals__list">${GOALS.map((g) => `<li>${esc(t(g))}</li>`).join('')}</ul>
    <a class="btn btn--ghost" href="${sponsor}">${ARROW}<span>${UI('Help us get there', '幫助我們達成')}</span></a>`;

export const verifyHTML = () => [
  [SITE.tba, UI('Verify on The Blue Alliance ↗', '在 The Blue Alliance 查證 ↗')],
  [SITE.frcEvents, UI('FRC Events ↗', 'FRC Events 官方紀錄 ↗')],
].map(([h, l]) => `<a href="${h}"${EXT}>${esc(l)}</a>`).join('');

// ============================================================ outreach, exchanges, press

// Keep a short tail ("— Zhitan Elementary") on one line; long tails must be free to wrap.
const keepTail = (s) => { const [a, b] = s.split(' — '); return b && b.length <= 28 ? `${esc(a)} — <span class="nowrap">${esc(b)}</span>` : esc(s); };
// "#4270 #6413" → each team number links to its page on The Blue Alliance.
const teamLinks = (s) => s.split(/\s+/).filter(Boolean)
  .map((tm) => (/^#\d+$/.test(tm) ? `<a href="https://www.thebluealliance.com/team/${tm.slice(1)}"${EXT}>${esc(tm)}</a>` : esc(tm))).join(' ');

export const outreachItems = () => OUTREACH.map((o) => `<li><time datetime="${o.date}">${fmtDate(o.date)}</time><span>${keepTail(t(o.t))}${o.note ? `<small>${esc(t(o.note))}</small>` : ''}</span></li>`).join('');
export const exchangeItems = ({ links = false } = {}) => EXCHANGES.map((x) => {
  const teams = t(x.teams);
  return `<li><time datetime="${x.date}">${fmtDate(x.date)}</time><span><b>${links ? teamLinks(teams) : esc(teams)}</b> · ${esc(t(x.where))}</span></li>`;
}).join('');
// Press coverage (`hosted: false`) or the events the team ran (`hosted: true`). `site` is the path from
// the page to the site root.
export const mediaItems = ({ hosted = false, site = '../' } = {}) => MEDIA.filter((m) => !m.hosted === !hosted).map((m) => `
    <div class="media-item">
      <img src="${site}assets/img/${m.img}" alt="" loading="lazy" width="112" height="84">
      <div><time datetime="${m.date}">${fmtDate(m.date)}</time><p>${esc(t(m.t))}</p>${m.note ? `<small>${esc(t(m.note))}</small>` : ''}</div>
    </div>`).join('');

// ============================================================ videos

// A video as its YouTube picture with a play button. Pressing it swaps in YouTube's privacy-enhanced
// player (initVideos, assets/js/videos.js); without JavaScript, or with `embed: false` (a video YouTube
// won't play inside other sites), it opens the video on YouTube.
export function videoCard(v, level = 'h3') {
  const id = v.youtube;
  const inPage = v.embed !== false;
  const label = inPage ? UI(`Play: ${v.t.en}`, `播放：${v.t.zh}`) : UI(`Watch on YouTube: ${v.t.en}`, `在 YouTube 觀看：${v.t.zh}`);
  const meta = [
    v.date ? `<time datetime="${esc(v.date)}">${fmtDate(v.date)}</time>` : '',
    v.season ? UI(`${v.season} season`, `${v.season} 賽季`) : '',
    inPage ? '' : UI('On YouTube ↗', '在 YouTube 觀看 ↗'),
  ].filter(Boolean).join(' · ');
  return `
    <li class="vid">
      <a class="vid__play" href="https://www.youtube.com/watch?v=${id}"${inPage ? ` data-yt="${id}"` : ''}${EXT} aria-label="${esc(label)}">
        <img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" width="480" height="360" loading="lazy">
        <span class="vid__icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>
      </a>
      <${level} class="vid__title">${esc(t(v.t))}</${level}>
      ${meta ? `<p class="vid__meta">${meta}</p>` : ''}
      ${v.about ? `<p class="vid__about">${esc(t(v.about))}</p>` : ''}
    </li>`;
}
export const videoGrid = (videos, level) => `<ul class="vids">${videos.map((v) => videoCard(v, level)).join('')}</ul>`;
