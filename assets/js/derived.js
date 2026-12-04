// Values worked out from data.js that more than one page uses: the home page (main.js) and the
// printable sponsor sheet (sponsor/). No DOM here, so tools/seo/build.mjs can import it too.
import { LEVELS, FUNDRAISING, BUDGET, NEWS, OUTREACH, MEDIA, EXCHANGES, SEASONS as ALL_SEASONS } from './data.js';

// ?draft in the address shows everything marked `draft: true`, with a "Draft" stamp (see data.js).
export const PREVIEW = typeof location !== 'undefined' && /[?&]draft(?:[=&#]|$)/.test(location.search);
export const shows = (o) => !!o && (!o.draft || PREVIEW);

const pick = (o, zh) => (o == null ? '' : typeof o === 'string' ? o : (zh ? o.zh : o.en) ?? o.en);
export const money = (n) => 'NT$' + Math.round(n).toLocaleString('en-US');

// ------------------------------------------------------------------ counts

// Confirmed seasons only (a season marked draft is still being checked). Entries flagged `result`
// (e.g. "Top 8 alliance") are not awards.
export const SEASONS = ALL_SEASONS.filter((s) => !s.draft);
export const awardsOf = (season) => season.awards.filter((a) => !a.result);
export const COUNTS = {
  awards: SEASONS.reduce((n, s) => n + awardsOf(s).length, 0),
  seasons: SEASONS.length,
  // Attendance is a confirmed fact even for a draft season, so the regional count reads every season.
  regionals: ALL_SEASONS.reduce((n, s) => n + (s.regionals || 1), 0),
  outreach: OUTREACH.length,
  exchanges: EXCHANGES.length,
};

// ------------------------------------------------------------------ sponsor levels

export const TIERS = [...(LEVELS?.tiers || [])].sort((a, b) => a.from - b.from);
const rank = (id) => TIERS.findIndex((t) => t.id === id);

// The level a pledge of `total` reaches, and the next one up.
export function levelFor(total) {
  let cur = null, next = null;
  for (const t of TIERS) {
    if (total >= t.from) cur = t;
    else { next = t; break; }
  }
  return { cur, next };
}

// What a level gets that the one below it does not: new benefits, and benefits that grow (a bigger
// logo). The first level lists everything it gets.
export function tierBenefits(tier, zh) {
  const i = rank(tier.id);
  return (LEVELS?.benefits || []).flatMap((b) => {
    const from = rank(b.from);
    if (from < 0 || from > i) return [];
    const size = b.size?.[tier.id];
    const grew = size && i > from && pick(b.size?.[TIERS[i - 1].id], zh) !== pick(size, zh);
    if (from === i || grew) return [{ ref: b.ref, text: pick(b.t, zh), size: size ? pick(size, zh) : '', grew: !!grew }];
    return [];
  });
}

// One card per level: "L.2 · Bronze · from NT$20,000 · everything in Supporter, plus: …".
export function levelCards(zh, esc) {
  return TIERS.map((tier, i) => {
    const items = tierBenefits(tier, zh);
    const prev = i ? pick(TIERS[i - 1].name, zh) : '';
    return `
      <li class="lvl" data-tier="${esc(tier.id)}">
        <p class="lvl__n">L.${i + 1}</p>
        <h4 class="lvl__name">${esc(pick(tier.name, zh))}</h4>
        <p class="lvl__from">${zh ? `${money(tier.from)} 起` : `From ${money(tier.from)}`}</p>
        ${prev ? `<p class="lvl__plus">${zh ? `${esc(prev)}的所有回饋，再加上：` : `Everything in ${esc(prev)}, plus:`}</p>` : ''}
        <ul class="lvl__list">${items.map((b) => `
          <li><span class="lvl__ref">${esc(b.ref || '')}</span><span>${esc(b.text)}${b.size ? `<b>${esc(b.size)}</b>` : ''}</span></li>`).join('')}
        </ul>
      </li>`;
  }).join('');
}

// ------------------------------------------------------------------ fundraising

// The default goal is what the budget chart shows first: build, register and ship (no student travel).
export const BUILD_TOTAL = BUDGET.filter((b) => b.group === 'build').reduce((s, b) => s + b.amount, 0);
export function raiseInfo() {
  const goal = FUNDRAISING?.goal || BUILD_TOTAL;
  const raised = Math.max(0, FUNDRAISING?.raised || 0);
  return { season: FUNDRAISING?.season, goal, raised, pct: Math.min(100, (raised / goal) * 100), updated: FUNDRAISING?.updated || '' };
}

// ------------------------------------------------------------------ latest news

// NEWS plus outreach events and press, newest first. `link` is where the entry points.
export function latest(n = 3) {
  const items = [
    ...NEWS.filter(shows).map((x) => ({ date: x.date, t: x.t, link: x.link || '', draft: !!x.draft, kind: 'news' })),
    ...OUTREACH.map((x) => ({ date: x.date, t: x.t, link: '#impact', kind: 'outreach' })),
    ...MEDIA.filter((x) => !x.hosted).map((x) => ({ date: x.date, t: x.t, link: '#impact', kind: 'press' })),
  ];
  return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, n);
}
