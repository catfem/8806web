// The Results, Outreach and Videos pages. Their content is already in the HTML (tools/seo/build.mjs);
// this redraws it from the current data.js, sets the language, and plays a video when it is pressed.
import { initLang, applyLang } from './i18n.js';
import { CONTENT, HAS_VIDEOS } from './content.js';
import { COUNTS } from './derived.js';
import { initVideos } from './videos.js';

const page = document.body.dataset.page;
const box = document.getElementById('content');
// The site root by its full address, so the Chinese copy (zh/results/ and so on) finds the pictures too.
if (CONTENT[page] && box) box.innerHTML = CONTENT[page](new URL('../../', import.meta.url).href);

const META = {
  results: {
    en: { title: 'Results & awards · FRC Team 8806 OLPDL', desc: `Every season of FRC Team 8806 (OLPDL), Our Lady of Providence High School, New Taipei City: ${COUNTS.awards} FRC awards in ${COUNTS.seasons} seasons and ${COUNTS.regionals} regionals, with links to the official records.` },
    'zh-Hant': { title: '比賽成績與獎項 · FRC 8806 崇光機器人隊', desc: `FRC 8806 崇光機器人隊（新北市崇光高中）歷年成績：${COUNTS.seasons} 個賽季、${COUNTS.regionals} 場區域賽、${COUNTS.awards} 座 FRC 獎項，附官方紀錄連結。` },
  },
  outreach: {
    en: { title: 'Outreach & exchanges · FRC Team 8806 OLPDL', desc: `FRC Team 8806's ${COUNTS.outreach} STEAM outreach events, ${COUNTS.exchanges} exchanges with other FRC teams, and press coverage.` },
    'zh-Hant': { title: '推廣與交流 · FRC 8806 崇光機器人隊', desc: `FRC 8806 崇光機器人隊的 ${COUNTS.outreach} 場 STEAM 推廣活動、${COUNTS.exchanges} 次隊伍交流與媒體報導。` },
  },
  videos: {
    en: { title: 'Videos · FRC Team 8806 OLPDL', desc: 'Match videos, robot reveals and season recaps from FRC Team 8806 (OLPDL), New Taipei City.' },
    'zh-Hant': { title: '影片 · FRC 8806 崇光機器人隊', desc: 'FRC 8806 崇光機器人隊（新北市崇光高中）的比賽影片、機器人發表與賽季紀錄。' },
  },
};
initLang(META[page]);

// The Videos link stays hidden until data.js has a video. (On the Chinese copy the same relative links
// lead to the Chinese pages.)
document.querySelectorAll('[data-page-link]').forEach((a) => { a.hidden = a.dataset.pageLink === 'videos' && !HAS_VIDEOS; });
initVideos(document);
applyLang();
