// The one-page sponsor sheet: everything comes from assets/js/data.js (through derived.js), so it is
// always as current as the website. Print it, or save it as a PDF, from the bar above the page.
import { SITE, SPONSORS, BUDGET, LEVELS, FUNDRAISING, SEASONS as ALL_SEASONS } from '../assets/js/data.js';
import { shows, SEASONS, awardsOf, COUNTS, TIERS, raiseInfo, BUILD_TOTAL, money } from '../assets/js/derived.js';
import { zh, t, UI, esc, onLang, initLang, applyLang } from '../assets/js/i18n.js';
import { initAnalytics } from '../assets/js/analytics.js';
import { qrSVG } from '../m/js/qr.js';

const $ = (s) => document.querySelector(s);
const SHOW_LEVELS = shows(LEVELS) && TIERS.length > 0;
const SHOW_RAISE = shows(FUNDRAISING);
const HAS_DRAFT = (SHOW_LEVELS && LEVELS.draft) || (SHOW_RAISE && FUNDRAISING.draft);
const latestYear = Math.max(...SEASONS.map((s) => s.year));
const season = FUNDRAISING?.season || latestYear + 1;
const today = new Date();
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fmtDate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return zh() ? `${y}/${m}/${d}` : `${new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'short' })} ${d}, ${y}`;
};
// Short amounts for the budget lines: NT$1.27M / NT$800K, or NT$127 萬 in Chinese.
const trim = (x, d) => String(+x.toFixed(d)); // 1.270 -> 1.27, 800 -> 800
const short = (n) => (zh()
  ? (n >= 1e4 ? `NT$${trim(n / 1e4, 1)} 萬` : money(n))
  : n >= 1e6 ? `NT$${trim(n / 1e6, 2)}M` : n >= 1e4 ? `NT$${trim(n / 1e3, 0)}K` : money(n));
const places = ALL_SEASONS.flatMap((s) => s.places || []).filter((p, i, all) => all.findIndex((q) => q.en === p.en) === i);

function render() {
  $('#sheet-season').textContent = UI(`${season} season`, `${season} 賽季`);
  $('#draft-stamp').hidden = !HAS_DRAFT;
  $('#rev').textContent = `${String.fromCharCode(64 + COUNTS.seasons)} · ${latestYear}`;
  $('#date').textContent = iso(today);

  const n = COUNTS;
  $('#title').innerHTML = UI(
    `${n.awards} awards. ${n.seasons} seasons. <em>Built by ${SITE.students} students.</em>`,
    `${n.seasons} 個賽季、${n.awards} 座獎項，<em>由 ${SITE.students} 位學生親手打造。</em>`);

  const stats = [
    [n.regionals, UI('FRC regionals played', '場 FRC 區域賽')],
    [places.length, UI(`cities: ${places.map((p) => p.en).join(', ')}`, `座城市：${places.map((p) => p.zh).join('、')}`)],
    [n.outreach, UI('STEAM outreach events', '場 STEAM 推廣活動')],
    [n.exchanges, UI('exchanges with other teams', '次跨隊交流')],
  ];
  $('#stats').innerHTML = stats.map(([num, label]) => `<li><b>${num}</b><span>${esc(label)}</span></li>`).join('');

  // Results, newest first: the headline award in bold, then the rest.
  $('#results').innerHTML = [...SEASONS].sort((a, b) => b.year - a.year).map((s) => {
    const aw = awardsOf(s);
    const names = aw.map((a) => {
      const where = a.at && aw.filter((x) => x.en === a.en).length > 1 ? UI(` (${t(a.at)})`, `（${t(a.at)}）`) : '';
      return a.star ? `<b>${esc(t(a))}</b>${esc(where)}` : esc(t(a) + where);
    });
    return `<li><span class="results__y">${s.year}</span><div><p class="results__ev">${esc(t(s.event))}</p><p>${names.join(UI(', ', '、'))}</p></div></li>`;
  }).join('');

  // Levels: one column per level, one row per benefit (a dot, or the size the level gets).
  $('#levels-block').hidden = !SHOW_LEVELS;
  if (SHOW_LEVELS) {
    const rank = (id) => TIERS.findIndex((x) => x.id === id);
    $('#levels').innerHTML = `
      <thead><tr><th></th>${TIERS.map((x) => `<th><b>${esc(t(x.name))}</b><span>${UI(`${money(x.from)}+`, `${money(x.from)} 起`)}</span></th>`).join('')}</tr></thead>
      <tbody>${(LEVELS.benefits || []).map((b) => `<tr><th>${b.ref ? `<span>${esc(b.ref)}</span>` : ''}${esc(t(b.t))}</th>${TIERS.map((x, i) => {
        if (i < rank(b.from)) return '<td class="no">–</td>';
        const size = b.size?.[x.id];
        return `<td>${size ? esc(t(size)) : '●'}</td>`;
      }).join('')}</tr>`).join('')}</tbody>`;
  }
  $('#sheet').classList.toggle('has-levels', SHOW_LEVELS);
  $('#budget-n').textContent = SHOW_LEVELS ? '02' : '03';

  // Budget: what one season of building and competing costs (the travel line is a note).
  const build = BUDGET.filter((b) => b.group === 'build').sort((a, b) => b.amount - a.amount);
  const travel = BUDGET.filter((b) => b.group === 'travel').reduce((s, b) => s + b.amount, 0);
  $('#budget-total').textContent = UI(`One season: ${money(BUILD_TOTAL)}`, `一個賽季：${money(BUILD_TOTAL)}`);
  $('#bars').innerHTML = build.map((b) => `
    <li><span class="bars__l">${esc(t(b.label))}</span><span class="bars__t"><i style="width:${(b.amount / build[0].amount * 100).toFixed(1)}%"></i></span><b>${short(b.amount)}</b></li>`).join('') +
    (travel ? `<li class="bars__note">${UI(`Plus ${short(travel)} of student travel to international events: ${short(BUILD_TOTAL + travel)} for the full season.`, `另有 ${short(travel)} 學生出國參賽團費，完整賽季共 ${short(BUILD_TOTAL + travel)}。`)}</li>` : '');

  const box = $('#raise');
  box.hidden = !SHOW_RAISE;
  if (SHOW_RAISE) {
    const r = raiseInfo();
    box.innerHTML = `
      <p class="raise__l">${UI(`${r.season} season · raised so far`, `${r.season} 賽季 · 目前募得`)}</p>
      <p class="raise__n"><b>${money(r.raised)}</b> ${UI(`of ${money(r.goal)}`, `／目標 ${money(r.goal)}`)}</p>
      <p class="raise__bar"><i style="width:${r.pct.toFixed(2)}%"></i></p>
      <p class="raise__d">${r.updated ? UI(`As of ${fmtDate(r.updated)}`, `截至 ${fmtDate(r.updated)}`) : ''}</p>`;
  }

  // Contact: only channels that are set in data.js.
  const site = SITE.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const rows = [
    [UI('Website', '網站'), `<a href="${esc(SITE.url)}">${esc(site)}</a>`],
    [UI('Instagram', 'Instagram'), `<a href="https://www.instagram.com/${esc(SITE.instagram)}/">@${esc(SITE.instagram)}</a>`],
    SITE.email ? [UI('E-mail', 'E-mail'), `<a href="mailto:${esc(SITE.email)}">${esc(SITE.email)}</a>`] : null,
    [UI('Results', '賽事紀錄'), `<a href="${esc(SITE.tba)}">${esc(SITE.tba.replace(/^https?:\/\/(www\.)?/, ''))}</a>`],
  ].filter(Boolean);
  $('#contact').innerHTML = rows.map(([k, v]) => `<li><span>${esc(k)}</span>${v}</li>`).join('');
  $('#thanks').innerHTML = `<b>${UI('Thank you to our partners:', '感謝合作夥伴：')}</b> ${SPONSORS.map((s) => esc(t(s))).join(UI(' · ', '、'))}`;

  const link = `${SITE.url}${zh() ? '?lang=zh' : ''}#sponsor`;
  $('#qr').innerHTML = qrSVG(link, { quiet: 0, label: UI('QR code for the website', '網站 QR code') });
}

initLang({
  en: { title: 'Sponsor sheet · FRC Team 8806', desc: 'FRC Team 8806 on one page: results, what sponsors get, where the money goes and how to reach us. Print it or save it as a PDF.' },
  'zh-Hant': { title: '贊助簡介 · FRC 8806', desc: 'FRC 8806 一頁式贊助簡介：戰績、贊助回饋、經費用途與聯絡方式。可直接列印或存成 PDF。' },
});
onLang(render);
applyLang();
$('#print').addEventListener('click', () => window.print());
initAnalytics();
// A PDF saved from the browser is named after the page title.
let pageTitle = '';
addEventListener('beforeprint', () => { pageTitle = document.title; document.title = `FRC 8806 ${UI('Sponsor sheet', '贊助簡介')} ${season}`; });
addEventListener('afterprint', () => { if (pageTitle) document.title = pageTitle; });
