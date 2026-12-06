// The content of the Results, Outreach and Videos pages (results/, outreach/, videos/), built from
// data.js. No DOM here: tools/seo/build.mjs runs the same functions in Node and writes their markup into
// each page's HTML (between <!-- content:start --> and <!-- content:end -->), so search engines read the
// whole page without running any script; assets/js/page.js runs them again in the browser, so a visitor
// always sees the current data.js even before the build is re-run.
//
// Every text is written in both languages the way the static pages are: English inside the element,
// Chinese in its data-zh attribute (i18n.js swaps them). `base` is the path from the page to the site
// root ('../' for the pages above).
import { SITE, SEASONS as ALL_SEASONS, PLACES, GOALS, OUTREACH, EXCHANGES, MEDIA, VIDEOS } from './data.js';
import { SEASONS, awardsOf, COUNTS } from './derived.js';

const x = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const en = (o) => (o == null ? '' : typeof o === 'string' ? o : o.en ?? '');
const zh = (o) => (o == null ? '' : typeof o === 'string' ? o : o.zh ?? o.en ?? '');
// An element in both languages; both arguments are markup.
const B = (tag, enHtml, zhHtml, attrs = '') => (enHtml === zhHtml
  ? `<${tag}${attrs}>${enHtml}</${tag}>`
  : `<${tag}${attrs} data-zh="${x(zhHtml)}">${enHtml}</${tag}>`);
// An element holding plain text in both languages.
const T = (tag, o, attrs = '') => B(tag, x(en(o)), x(zh(o)), attrs);
const ext = ' target="_blank" rel="noopener"';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dateText(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  if (!m) return { en: String(y), zh: String(y) };
  return d ? { en: `${MONTHS[m - 1]} ${d}, ${y}`, zh: `${y}/${m}/${d}` } : { en: `${MONTHS[m - 1]} ${y}`, zh: `${y}/${m}` };
}
const time = (iso) => T('time', dateText(iso), ` datetime="${x(iso)}"`);

// "New Taipei City, Hawaii and Istanbul" / 「新北市、夏威夷與伊斯坦堡」
function list(items) {
  const join = (names, and, sep) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(sep) + and + names.at(-1));
  return { en: join(items.map(en), ' and ', ', '), zh: join(items.map(zh), '與', '、') };
}

// A row of big numbers: [[number, { en, zh } label], …]
const stats = (rows) => `
  <dl class="pg-stats">${rows.map(([n, label]) => `
    <div><dt>${T('span', label)}</dt><dd>${x(n)}</dd></div>`).join('')}
  </dl>`;

// A numbered section heading, as on the home page's sheets: "01 / Season by season".
const head = (n, title, id) => `
  <h2 class="pg-h2" id="${id}"><span class="pg-h2__n">${n}</span>${T('span', title)}</h2>`;

const TBA = (team) => `https://www.thebluealliance.com/team/${team}`;
const teamLinks = (teams) => (typeof teams === 'string'
  ? teams.split(/\s+/).filter(Boolean).map((tm) => (/^#\d+$/.test(tm) ? `<a href="${TBA(tm.slice(1))}"${ext}>${x(tm)}</a>` : x(tm))).join(' ')
  : T('span', teams));

// ------------------------------------------------------------------ videos

// Videos with a valid YouTube ID, newest first. A date is optional (a wrong one is dropped); an undated
// video sorts by its season, after that season's dated ones.
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const sortKey = (v) => (v.date ? v.date : v.season ? `${v.season}-00-00` : '0000');
export const VIDEO_LIST = (VIDEOS || [])
  .filter((v) => /^[A-Za-z0-9_-]{11}$/.test(v?.youtube || '') && v.t)
  .map((v) => (v.date && !DAY.test(v.date) ? { ...v, date: '' } : v))
  .sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
export const HAS_VIDEOS = VIDEO_LIST.length > 0;

// A video as a picture with a play button. Without JavaScript it is a link to YouTube; page.js and
// main.js swap in the player (youtube-nocookie.com) only when it is pressed. With `embed: false` it stays a
// link to YouTube (for videos YouTube won't play inside other sites).
export function videoCard(v, level = 'h3') {
  const id = v.youtube;
  const inPage = v.embed !== false;
  const label = inPage ? { en: `Play: ${en(v.t)}`, zh: `播放：${zh(v.t)}` } : { en: `Watch on YouTube: ${en(v.t)}`, zh: `在 YouTube 觀看：${zh(v.t)}` };
  return `
    <li class="vid">
      <a class="vid__play" href="https://www.youtube.com/watch?v=${id}"${inPage ? ` data-yt="${id}"` : ''}${ext}
        aria-label="${x(label.en)}" data-zh-aria="${x(label.zh)}">
        <img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" width="480" height="360" loading="lazy">
        <span class="vid__icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>
      </a>
      ${T(level, v.t, ' class="vid__title"')}
      <p class="vid__meta">${[v.date ? time(v.date) : '', v.season ? T('span', { en: `${v.season} season`, zh: `${v.season} 賽季` }) : '', inPage ? '' : T('span', { en: 'On YouTube ↗', zh: '在 YouTube 觀看 ↗' })].filter(Boolean).join(' · ')}</p>
      ${v.about ? T('p', v.about, ' class="vid__about"') : ''}
    </li>`;
}
const videoGrid = (videos, level) => `<ul class="vids">${videos.map((v) => videoCard(v, level)).join('')}</ul>`;

// ------------------------------------------------------------------ results

const PLAYED = ALL_SEASONS.flatMap((s) => s.places || []).filter((p, i, all) => all.findIndex((q) => q.en === p.en) === i);
const ROOKIE = Math.min(...ALL_SEASONS.map((s) => s.year));

export function resultsHTML(base = '../') {
  const seasons = [...SEASONS].sort((a, b) => b.year - a.year);
  const where = list(PLAYED);
  const lede = {
    en: `Since our rookie season in ${ROOKIE} we've played ${COUNTS.regionals} FRC regionals in ${where.en} and won ${COUNTS.awards} awards. Here is every season: the events, the awards, and where to check them.`,
    zh: `從 ${ROOKIE} 年的新秀賽季至今，我們參加了 ${COUNTS.regionals} 場 FRC 區域賽，足跡遍及${where.zh}，共獲得 ${COUNTS.awards} 座獎項。以下是每一季的賽事、獎項與官方紀錄。`,
  };
  const season = (s) => {
    const y = s.year;
    const vids = VIDEO_LIST.filter((v) => v.season === y);
    const awards = s.awards.map((a) => `
          <li class="${a.star ? 'is-star' : ''}${a.result ? ' is-result' : ''}">${T('b', a)}${a.at ? T('span', a.at, ' class="yr__at"') : ''}${a.result ? T('span', { en: 'Placing', zh: '名次' }, ' class="yr__tag"') : ''}</li>`).join('');
    const img = s.img ? `
      <figure class="yr__img"><img src="${base}assets/img/${x(s.img)}" alt="${x(`${en(s.event)} ${y}`)}" data-zh-alt="${x(`${zh(s.event)} ${y}`)}" width="640" height="480" loading="lazy"></figure>` : '';
    return `
    <article class="yr${s.img ? '' : ' yr--noimg'}" id="season-${y}">
      <div class="yr__head">
        <h3 class="yr__year">${y}</h3>
        ${T('p', s.event, ' class="yr__event"')}
        ${s.note ? T('p', s.note, ' class="yr__note"') : ''}
      </div>
      <div class="yr__body">
        ${T('p', { en: `${awardsOf(s).length} ${awardsOf(s).length === 1 ? 'award' : 'awards'} · ${s.regionals || 1} ${(s.regionals || 1) === 1 ? 'regional' : 'regionals'}`, zh: `${awardsOf(s).length} 座獎項 · ${s.regionals || 1} 場區域賽` }, ' class="yr__count"')}
        <ul class="yr__awards">${awards}
        </ul>
        ${s.offseason ? `<p class="yr__off">${T('b', { en: 'Off-season', zh: '季後賽' })} ${s.offseason.map((o) => T('span', o)).join(' · ')}</p>` : ''}
        <p class="yr__links">
          <a href="https://frc-events.firstinspires.org/${y}/team/${SITE.team}"${ext}>${T('span', { en: `${y} matches on FRC Events`, zh: `${y} 賽事紀錄（FRC Events）` })} ↗</a>
          <a href="${TBA(SITE.team)}/${y}"${ext}>The Blue Alliance ↗</a>
        </p>
        ${vids.length ? videoGrid(vids, 'h4') : ''}
      </div>${img}
    </article>`;
  };
  return `
  ${T('p', lede, ' class="pg__lede"')}
  ${stats([
    [COUNTS.awards, { en: 'FRC awards', zh: '座 FRC 獎項' }],
    [COUNTS.seasons, { en: 'seasons', zh: '個賽季' }],
    [COUNTS.regionals, { en: 'regionals', zh: '場區域賽' }],
    [PLAYED.length, { en: 'places played', zh: '個比賽地點' }],
  ])}
  <section class="pg-sec" aria-labelledby="by-season">
    ${head('01', { en: 'Season by season', zh: '逐季成績' }, 'by-season')}
    ${seasons.map(season).join('')}
  </section>
  <section class="pg-sec" aria-labelledby="places">
    ${head('02', { en: 'Where we have been', zh: '我們去過的地方' }, 'places')}
    <ul class="pg-places">${PLACES.map((p) => `
      <li>${T('b', p.name)}${T('span', p.what)}</li>`).join('')}
    </ul>
  </section>
  <section class="pg-sec" aria-labelledby="next">
    ${head('03', { en: 'What we are going for next', zh: '接下來的目標' }, 'next')}
    <ul class="pg-goals">${GOALS.map((g) => T('li', g)).join('')}</ul>
    ${T('p', { en: 'The awards above are FIRST® Robotics Competition awards, as listed by FIRST on FRC Events and by The Blue Alliance.', zh: '以上獎項皆為 FIRST® 機器人競賽（FRC）獎項，可在 FIRST 官方的 FRC Events 與 The Blue Alliance 查證。' }, ' class="pg-note"')}
  </section>`;
}

// ------------------------------------------------------------------ outreach

export function outreachHTML(base = '../') {
  const press = MEDIA.filter((m) => !m.hosted);
  const hosted = MEDIA.filter((m) => m.hosted);
  const years = OUTREACH.map((o) => +o.date.slice(0, 4));
  const first = Math.min(...years);
  const lede = {
    en: `Since ${first} we've run ${COUNTS.outreach} STEAM outreach events for younger students, held ${COUNTS.exchanges} exchanges with other FRC teams at home, abroad and online, and been featured in the press ${press.length} times.`,
    zh: `從 ${first} 年起，我們為中小學生舉辦了 ${COUNTS.outreach} 場 STEAM 推廣活動，與其他 FRC 隊伍進行了 ${COUNTS.exchanges} 次交流（國內、海外與線上），並 ${press.length} 次登上媒體。`,
  };
  const item = (m) => `
      <li class="pg-media">
        <img src="${base}assets/img/${x(m.img)}" alt="" width="224" height="168" loading="lazy">
        <div>${time(m.date)}${T('p', m.t)}${m.note ? T('small', m.note) : ''}</div>
      </li>`;
  return `
  ${T('p', lede, ' class="pg__lede"')}
  ${stats([
    [COUNTS.outreach, { en: 'outreach events', zh: '場推廣活動' }],
    [COUNTS.exchanges, { en: 'team exchanges', zh: '次隊伍交流' }],
    [press.length, { en: 'press features', zh: '次媒體報導' }],
    [`${first}–${Math.max(...years)}`, { en: 'years', zh: '年份' }],
  ])}
  <section class="pg-sec" aria-labelledby="outreach">
    ${head('01', { en: 'STEAM outreach', zh: 'STEAM 推廣' }, 'outreach')}
    <ul class="pg-log">${OUTREACH.map((o) => `
      <li>${time(o.date)}<div>${T('p', o.t)}${o.note ? T('small', o.note) : ''}</div></li>`).join('')}
    </ul>
  </section>
  <section class="pg-sec" aria-labelledby="exchanges">
    ${head('02', { en: 'Team exchanges', zh: '隊伍交流' }, 'exchanges')}
    ${T('p', { en: 'Meetings with other FRC teams to share designs, code and how we run the team. Team numbers link to The Blue Alliance.', zh: '與其他 FRC 隊伍交流設計、程式與團隊經營。隊號連結至 The Blue Alliance。' }, ' class="pg-note"')}
    <ul class="pg-log">${EXCHANGES.map((e) => `
      <li>${time(e.date)}<div><p><b>${teamLinks(e.teams)}</b> · ${T('span', e.where)}</p></div></li>`).join('')}
    </ul>
  </section>
  <section class="pg-sec" aria-labelledby="press">
    ${head('03', { en: 'In the media', zh: '媒體報導' }, 'press')}
    <ul class="pg-medias">${press.map(item).join('')}
    </ul>
  </section>${hosted.length ? `
  <section class="pg-sec" aria-labelledby="hosted">
    ${head('04', { en: 'Events we ran', zh: '我們主辦的活動' }, 'hosted')}
    <ul class="pg-medias">${hosted.map(item).join('')}
    </ul>
  </section>` : ''}`;
}

// ------------------------------------------------------------------ videos

export function videosHTML() {
  if (!HAS_VIDEOS) {
    return T('p', { en: 'No videos yet. Match clips and season recaps are on our Instagram, @frc_team_8806, in the meantime.', zh: '目前還沒有影片。比賽片段與賽季紀錄請先到我們的 Instagram：@frc_team_8806。' }, ' class="pg__lede"');
  }
  return `
  ${B('p', `Robot reveals, build seasons, regional recaps and award videos from our YouTube channel, <a href="${x(SITE.youtube)}"${ext}>@OLPDL</a>. A video starts playing when you press it.`, `機器人發表、五週打造紀錄、區域賽回顧與獎項影片，來自我們的 YouTube 頻道 <a href="${x(SITE.youtube)}"${ext}>@OLPDL</a>。按下影片才會開始播放。`, ' class="pg__lede"')}
  <section class="pg-sec" aria-label="Videos" data-zh-aria="影片">
    ${videoGrid(VIDEO_LIST, 'h2')}
  </section>`;
}

export const CONTENT = { results: resultsHTML, outreach: outreachHTML, videos: videosHTML };
