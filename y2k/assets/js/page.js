// The Y2K edition's Results, Outreach and Videos pages (y2k/results/, y2k/outreach/, y2k/videos/): the
// main site's content pages as windows on the desktop. The season record, the lists and the video cards
// are content.js, the same ones the Y2K home page shows. Like the rest of this edition they are noindex
// and out of the sitemap; the main site's pages are the ones search engines read.
import { SITE, OUTREACH, MEDIA } from './data.js';
import {
  SEASONS, N, PLACES_PLAYED, joinList, seasonsHTML, resultsNoteHTML, goalsHTML, verifyHTML,
  outreachItems, exchangeItems, mediaItems, VIDEO_LIST, HAS_VIDEOS, videoGrid,
} from './content.js';
import { UI, esc, onLang, initLang, applyLang } from './i18n.js';
import { initMenu, initProgress } from './nav.js';
import { initMotion, initSmoothScroll } from './motion.js';
import { initVideos } from '../../../assets/js/videos.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const PAGE = document.body.dataset.page;
const fill = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
// "2023–2026". In running text a word joiner keeps it on one line; a stat cell (join = false) may break
// it after the dash, so it fits half a 320 px phone.
const range = (years, join = true) => `${Math.min(...years)}–${join ? '⁠' : ''}${Math.max(...years)}`;
const press = MEDIA.filter((m) => !m.hosted);
const hosted = MEDIA.filter((m) => m.hosted);
const OUTREACH_YEARS = OUTREACH.map((o) => +o.date.slice(0, 4));
const SEASONS_YEARS = SEASONS.map((s) => s.year);

// A row of big LCD numbers: [[number, label], …]
const stats = (rows) => rows.map(([n, label]) => `<div class="cell"><dt>${esc(n)}</dt><dd>${esc(label)}</dd></div>`).join('');

const META = {
  results: () => ({
    en: { title: 'Results & awards · FRC Team 8806', desc: `Every season of FRC Team 8806 (OLPDL), Our Lady of Providence High School, New Taipei City: ${N.awards} FRC awards in ${N.seasons} seasons and ${N.regionals} regionals, with every event's record.` },
    'zh-Hant': { title: '比賽成績與獎項 · FRC 8806', desc: `FRC 8806（崇光高中機器人隊）歷年成績：${N.seasons} 個賽季、${N.regionals} 場區域賽、${N.awards} 座 FRC 獎項，每場賽事都有紀錄。` },
  }),
  outreach: () => ({
    en: { title: 'Outreach & exchanges · FRC Team 8806', desc: `FRC Team 8806's ${N.outreach} STEAM outreach events, ${N.exchanges} exchanges with other FRC teams, and press coverage.` },
    'zh-Hant': { title: '推廣與交流 · FRC 8806', desc: `FRC 8806 的 ${N.outreach} 場 STEAM 推廣活動、${N.exchanges} 次隊伍交流與媒體報導。` },
  }),
  videos: () => ({
    en: { title: 'Videos · FRC Team 8806', desc: 'Match videos, robot reveals and season recaps from FRC Team 8806 (OLPDL), New Taipei City.' },
    'zh-Hant': { title: '影片 · FRC 8806', desc: 'FRC 8806（崇光高中機器人隊）的比賽影片、機器人發表與賽季紀錄。' },
  }),
};

function renderResults() {
  const rookie = Math.min(...SEASONS_YEARS);
  fill('pg-lede', esc(UI(
    `Since our rookie season in ${rookie} we've played ${N.regionals} FRC regionals in ${joinList(PLACES_PLAYED, 'en')} and won ${N.awards} awards. Every event is logged below with its qualification record, its awards and the season's videos.`,
    `從 ${rookie} 年的新秀賽季至今，我們參加了 ${N.regionals} 場 FRC 區域賽，足跡遍及${joinList(PLACES_PLAYED, 'zh')}，共獲得 ${N.awards} 座獎項。以下是每一場賽事的資格賽戰績、獎項，以及每一季的影片。`,
  )));
  fill('pg-stats', stats([
    [N.awards, UI('FRC awards', '座 FRC 獎項')],
    [N.seasons, UI('seasons', '個賽季')],
    [N.regionals, UI('regionals', '場區域賽')],
    [PLACES_PLAYED.length, UI('places played', '個比賽地點')],
  ]));
  fill('season-cards', seasonsHTML({ y2k: '../', videos: true }));
  fill('goals', goalsHTML('../#sponsor'));
  fill('results-note', resultsNoteHTML());
  fill('verify-links', verifyHTML());
}

function renderOutreach() {
  fill('pg-lede', esc(UI(
    `Since ${Math.min(...OUTREACH_YEARS)} we've run ${N.outreach} STEAM outreach events for younger students, held ${N.exchanges} exchanges with other FRC teams at home, abroad and online, and been featured in the press ${press.length} times.`,
    `從 ${Math.min(...OUTREACH_YEARS)} 年起，我們為中小學生舉辦了 ${N.outreach} 場 STEAM 推廣活動，與其他 FRC 隊伍進行了 ${N.exchanges} 次交流（國內、海外與線上），並 ${press.length} 次登上媒體。`,
  )));
  fill('pg-stats', stats([
    [N.outreach, UI('outreach events', '場推廣活動')],
    [N.exchanges, UI('team exchanges', '次隊伍交流')],
    [press.length, UI('press features', '次媒體報導')],
    [range(OUTREACH_YEARS, false), UI('years', '年份')],
  ]));
  fill('outreach-log', outreachItems());
  fill('media-list', mediaItems({ site: '../../' }));
  fill('exchange-log', exchangeItems({ links: true }));
  $('#hosted-win').hidden = !hosted.length;
  fill('hosted-list', mediaItems({ hosted: true, site: '../../' }));
}

function renderVideos() {
  const channel = `<a href="${esc(SITE.youtube)}" target="_blank" rel="noopener">@OLPDL</a>`;
  fill('pg-lede', HAS_VIDEOS
    ? UI(`Robot reveals, build seasons, regional recaps and award videos from our YouTube channel, ${channel}. A video starts playing when you press it.`,
      `機器人發表、五週打造紀錄、區域賽回顧與獎項影片，來自我們的 YouTube 頻道 ${channel}。按下影片才會開始播放。`)
    : esc(UI('No videos yet. Match clips and season recaps are on our Instagram, @frc_team_8806, in the meantime.', '目前還沒有影片。比賽片段與賽季紀錄請先到我們的 Instagram：@frc_team_8806。')));
  fill('vid-count', esc(UI(`${VIDEO_LIST.length} videos`, `${VIDEO_LIST.length} 部影片`)));
  fill('video-list', HAS_VIDEOS ? videoGrid(VIDEO_LIST, 'h3') : '');
}

function renderFooter() {
  fill('footer-links', [
    [`https://www.instagram.com/${SITE.instagram}/`, `Instagram @${SITE.instagram}`],
    [SITE.facebook, 'Facebook'],
    [SITE.youtube, 'YouTube'],
    [SITE.tba, 'The Blue Alliance'],
    [SITE.frcEvents, 'FRC Events'],
    [SITE.github, 'GitHub'],
  ].filter(([h]) => h).map(([h, l]) => `<li><a href="${h}" target="_blank" rel="noopener">${esc(l)}</a></li>`).join(''));
  // The Videos page and its links stay hidden until the main data.js has a video.
  $$('[data-page-link="videos"]').forEach((a) => {
    a.hidden = !HAS_VIDEOS;
    if (a.parentElement.tagName === 'LI') a.parentElement.hidden = !HAS_VIDEOS;
  });
  $$('.js-season-range').forEach((el) => { el.textContent = range(SEASONS_YEARS); });
  $$('.js-outreach-range').forEach((el) => { el.textContent = range(OUTREACH_YEARS); });
}

const RENDER = { results: renderResults, outreach: renderOutreach, videos: renderVideos };
initLang(META[PAGE]);
if (RENDER[PAGE]) onLang(RENDER[PAGE]);
onLang(renderFooter);
initVideos(document);
applyLang();
initMenu();
initProgress();
initMotion();
initSmoothScroll();
