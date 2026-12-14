#!/usr/bin/env node
// Search-engine and link-preview files, built from assets/js/data.js and assets/js/shop-data.js.
//
//   node tools/seo/build.mjs
//
// Run it after changing SITE.url (the site's address), after editing any page's HTML, and now and then
// after big content changes. It
//   * writes sitemap.xml and robots.txt at the root of the site, and
//   * rewrites the block between <!-- seo:start --> and <!-- seo:end --> in the head of each page below:
//     the address search engines should list (canonical), the other language (hreflang), the share
//     preview (og:url, og:image with the full address) and, on the home page, the team's structured
//     data (what Google shows in its knowledge panel: name, school, awards, social links), and
//   * writes the Chinese copy of each page below under zh/ (tools/seo/zh.mjs): the same page with the
//     Chinese (data-zh) already in the HTML, so search engines read it in Chinese. Never edit zh/ by
//     hand: change the English page (and its data-zh), then run this again, and
//   * writes the content of the Results, Outreach and Videos pages between <!-- content:start --> and
//     <!-- content:end --> (assets/js/content.js, from data.js), so search engines read it without
//     running any script, with their breadcrumbs and, on the Videos page, each video's data, and
//   * writes the Google tag for Google Analytics (SITE.ga) and the Google Tag Manager code (SITE.gtm)
//     between <!-- tag:start --> and <!-- tag:end --> in the head, and Tag Manager's <noscript> part
//     immediately after <body>, in every public page (TAG_PAGES below).
// Edit text in data.js or the pages, not inside the seo block: the next run overwrites the block.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { SITE, SPONSORS } from '../../assets/js/data.js';
import { SEASONS, awardsOf, COUNTS } from '../../assets/js/derived.js';
import { PRODUCTS } from '../../assets/js/shop-data.js';
import { CONTENT, HAS_VIDEOS, VIDEO_LIST } from '../../assets/js/content.js';
import { toZh } from './zh.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const BASE = SITE.url.endsWith('/') ? SITE.url : SITE.url + '/';
if (!/^https:\/\/[^/]+\//.test(BASE)) throw new Error(`SITE.url in data.js must be a full https:// address, not "${SITE.url}"`);
const abs = (path) => BASE + path;
// The Chinese copy of a page lives at the same path under zh/.
const zhUrl = (url) => BASE + 'zh/' + url.slice(BASE.length);
const x = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const today = new Date().toISOString().slice(0, 10);
// The date a file last changed in git (falls back to today outside a git checkout).
const changed = (...files) => {
  try {
    const d = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...files], { cwd: ROOT, encoding: 'utf8' }).trim();
    return d || today;
  } catch { return today; }
};

// ------------------------------------------------------------------ pages
// path: the page's address below SITE.url. image: its share picture (1200 × 630 is best).
const ALT_ZH = {
  'FRC Team 8806 members with their robot and the OLPDL banner': 'FRC 8806 崇光機器人隊的隊員、機器人與 OLPDL 隊旗',
  'The 8806 Supply collection': '8806 Supply 商品系列',
};
const PAGES = [
  { file: 'index.html', path: '', image: 'assets/img/og-image.jpg', w: 1200, h: 630, home: true,
    alt: 'FRC Team 8806 members with their robot and the OLPDL banner', data: ['assets/js/data.js'] },
  { file: 'shop/index.html', path: 'shop/', image: 'assets/img/shop/collection-1000.webp',
    alt: 'The 8806 Supply collection', data: ['assets/js/shop-data.js'] },
  { file: 'sponsor/index.html', path: 'sponsor/', image: 'assets/img/og-image.jpg', w: 1200, h: 630,
    alt: 'FRC Team 8806 members with their robot and the OLPDL banner', data: ['assets/js/data.js', 'sponsor/sheet.js'] },
  // One page for every product (?item=…): shop.js sets its own address and product data.
  { file: 'shop/product.html', dynamic: true, image: 'assets/img/shop/collection-1000.webp' },
  // The bag holds nothing for a search engine to show.
  { file: 'shop/bag.html', noindex: true, image: 'assets/img/shop/collection-1000.webp' },
  // The content pages: `content` names their renderer in assets/js/content.js, `crumb` their name in
  // the breadcrumb Google may show. The Videos page stays out of search engines until there is a video.
  { file: 'results/index.html', path: 'results/', content: 'results', crumb: 'Results & awards', crumbZh: '比賽成績與獎項', pri: '0.9',
    image: 'assets/img/og-image.jpg', w: 1200, h: 630, alt: 'FRC Team 8806 members with their robot and the OLPDL banner',
    data: ['assets/js/data.js', 'assets/js/content.js'] },
  { file: 'outreach/index.html', path: 'outreach/', content: 'outreach', crumb: 'Outreach & exchanges', crumbZh: '推廣與交流', pri: '0.8',
    image: 'assets/img/og-image.jpg', w: 1200, h: 630, alt: 'FRC Team 8806 members with their robot and the OLPDL banner',
    data: ['assets/js/data.js', 'assets/js/content.js'] },
  { file: 'videos/index.html', path: 'videos/', content: 'videos', crumb: 'Videos', crumbZh: '影片', pri: '0.8', noindex: !HAS_VIDEOS,
    image: 'assets/img/og-image.jpg', w: 1200, h: 630, alt: 'FRC Team 8806 members with their robot and the OLPDL banner',
    data: ['assets/js/data.js', 'assets/js/content.js'] },
  { file: 'privacy/index.html', path: 'privacy/', image: 'assets/img/og-image.jpg', w: 1200, h: 630, pri: '0.3',
    alt: 'FRC Team 8806 members with their robot and the OLPDL banner', data: [] },
  // Team members' own sign-in (worker/hub.js asks the workshop's check-in server): nothing for search
  // engines, and no Google Analytics (it is not in TAG_PAGES).
  { file: 'account/index.html', noindex: true, image: 'assets/img/og-image.jpg' },
];

// ------------------------------------------------------------------ structured data (home page)
const team = {
  '@type': 'SportsTeam',
  '@id': abs('#team'),
  name: 'FRC Team 8806',
  // The names people search for, in English and Chinese (confirmed by the team, December 2026).
  // 'FRC8806' (no space) is how people searched for the team in Search Console (December 2026).
  alternateName: ['FRC 8806', 'FRC8806', 'Team 8806', 'OLPDL', 'Our Lady of Providence Dream League', 'FRC 8806 崇光機器人隊',
    '崇光機器人隊', '崇光高中機器人隊', '崇光機器人社', '8806機器人'],
  url: BASE,
  logo: abs('assets/img/logo-640.webp'),
  image: abs('assets/img/og-image.jpg'),
  sport: 'FIRST Robotics Competition',
  foundingDate: '2021',
  description: `High-school robotics team from Our Lady of Providence High School, New Taipei City, Taiwan: ${COUNTS.awards} FRC awards in ${COUNTS.seasons} seasons, ${COUNTS.regionals} regionals.`,
  location: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: 'New Taipei City', addressCountry: 'TW' } },
  parentOrganization: {
    '@type': 'HighSchool',
    name: 'Our Lady of Providence High School',
    alternateName: ['天主教崇光高級中學', '崇光高中', '崇光女中'],
    address: { '@type': 'PostalAddress', addressLocality: 'New Taipei City', addressCountry: 'TW' },
  },
  award: [...SEASONS].sort((a, b) => b.year - a.year)
    .flatMap((s) => awardsOf(s).map((a) => `${s.year} ${a.en}${a.at ? `, ${a.at.en}` : ''}`)),
  sponsor: SPONSORS.filter((s) => s.en !== 'Our Lady of Providence High School').map((s) => ({ '@type': 'Organization', name: s.en })),
  sameAs: [
    `https://www.instagram.com/${SITE.instagram}/`,
    SITE.tba, SITE.frcEvents, SITE.github, SITE.youtube,
    /facebook\.com\/search/.test(SITE.facebook || '') ? '' : SITE.facebook, // a search link is not the team's page
  ].filter(Boolean),
};
// The site name Google shows above each result. When it can't settle on one of these, it falls back to the
// parent domain's name, and the parent of a workers.dev address is Cloudflare's. Google's site-name guide
// says to list the site's own address last as the backup, so the fallback is the team's address instead.
const website = {
  '@type': 'WebSite',
  '@id': abs('#website'),
  name: 'FRC Team 8806',
  alternateName: ['FRC 8806', 'OLPDL', 'FRC 8806 崇光機器人隊', new URL(BASE).host],
  url: BASE,
  inLanguage: ['en', 'zh-Hant'],
  publisher: { '@id': abs('#team') },
};
// Content pages: where they sit under the home page, and on the Videos page each video, so Google can
// show it in video results. A video's date is the day it went up on YouTube (VIDEOS in data.js).
const breadcrumb = (page, zh) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: zh ? 'FRC 8806 崇光機器人隊' : 'FRC Team 8806', item: zh ? zhUrl(BASE) : BASE },
    { '@type': 'ListItem', position: 2, name: zh ? page.crumbZh : page.crumb, item: zh ? zhUrl(abs(page.path)) : abs(page.path) },
  ],
});
const videoObjects = (zh) => VIDEO_LIST.filter((v) => v.date).map((v) => ({
  '@type': 'VideoObject',
  name: zh ? v.t.zh : v.t.en,
  description: (v.about && (zh ? v.about.zh : v.about.en)) || (zh ? v.t.zh : v.t.en),
  thumbnailUrl: `https://i.ytimg.com/vi/${v.youtube}/hqdefault.jpg`,
  uploadDate: v.date,
  ...(v.embed === false ? {} : { embedUrl: `https://www.youtube.com/embed/${v.youtube}` }),
  url: `https://www.youtube.com/watch?v=${v.youtube}`,
  publisher: { '@id': abs('#team') },
}));
const jsonLd = (obj) => JSON.stringify({ '@context': 'https://schema.org', '@graph': obj }, null, 2)
  .replace(/</g, '\\u003c').split('\n').map((l) => '  ' + l).join('\n');

// ------------------------------------------------------------------ head blocks
// Each language has its own address (English at the path, Chinese under zh/), so the canonical address
// and the hreflang pair are plain links in the HTML. `zh` writes the block for the Chinese copy.
function block(page, zh = false) {
  const L = [];
  const [locale, other] = zh ? ['zh_TW', 'en_US'] : ['en_US', 'zh_TW'];
  if (page.noindex) {
    L.push('  <meta name="robots" content="noindex, follow">', `  <meta property="og:image" content="${x(abs(page.image))}">`);
  } else if (page.dynamic) {
    L.push(`  <meta property="og:image" content="${x(abs(page.image))}">`, '  <meta property="og:site_name" content="FRC Team 8806">');
    L.push(`  <meta property="og:locale" content="${locale}">`, `  <meta property="og:locale:alternate" content="${other}">`);
    L.push('  <!-- the canonical address, its other language and Product data are set per item by assets/js/shop.js -->');
  } else {
    const en = abs(page.path);
    const url = zh ? zhUrl(en) : en;
    L.push(
      `  <link rel="canonical" href="${x(url)}">`,
      `  <link rel="alternate" hreflang="en" href="${x(en)}">`,
      `  <link rel="alternate" hreflang="zh-Hant" href="${x(zhUrl(en))}">`,
      `  <link rel="alternate" hreflang="x-default" href="${x(en)}">`,
      `  <meta property="og:url" content="${x(url)}">`,
      `  <meta property="og:image" content="${x(abs(page.image))}">`,
      ...(page.w ? [`  <meta property="og:image:width" content="${page.w}">`, `  <meta property="og:image:height" content="${page.h}">`] : []),
      `  <meta property="og:image:alt" content="${x(zh ? ALT_ZH[page.alt] || page.alt : page.alt)}">`,
      '  <meta property="og:site_name" content="FRC Team 8806">',
      `  <meta property="og:locale" content="${locale}">`,
      `  <meta property="og:locale:alternate" content="${other}">`,
      `  <meta name="twitter:image" content="${x(abs(page.image))}">`,
      // The large picture in previews on X; the home page has its own line, above this block.
      ...(page.home ? [] : ['  <meta name="twitter:card" content="summary_large_image">']),
    );
    if (page.home) L.push('  <script type="application/ld+json">', jsonLd([team, website]), '  </script>');
    if (page.crumb) {
      const graph = [breadcrumb(page, zh), ...(page.content === 'videos' ? videoObjects(zh) : [])];
      L.push('  <script type="application/ld+json">', jsonLd(graph), '  </script>');
    }
  }
  return L.join('\n');
}

// ------------------------------------------------------------------ Google Analytics and Tag Manager
// Google's standard snippets, unchanged, in the HTML itself (not added by a script), because Search
// Console reads the page's HTML: its "Google Analytics" verification looks for the Google tag in the
// head, and its "Google Tag Manager" verification wants Tag Manager's <noscript> part immediately after
// <body>, with nothing in between. The member cards (m/) and the team sign-in pages (account/,
// y2k/account/) are left out on purpose: they are the students' own pages.
const TAG_PAGES = ['index.html', 'shop/index.html', 'shop/product.html', 'shop/bag.html', 'sponsor/index.html', '404.html',
  'privacy/index.html', 'results/index.html', 'outreach/index.html', 'videos/index.html', 'y2k/index.html', 'y2k/shop/index.html', 'y2k/shop/product.html', 'y2k/shop/bag.html',
  'y2k/results/index.html', 'y2k/outreach/index.html', 'y2k/videos/index.html'];
const GTM = (SITE.gtm || '').trim();
if (GTM && !/^GTM-[A-Z0-9]+$/.test(GTM)) throw new Error(`SITE.gtm in data.js must look like "GTM-ABC1234", not "${GTM}"`);
const GA = (SITE.ga || '').trim();
if (GA && !/^G-[A-Z0-9]+$/.test(GA)) throw new Error(`SITE.ga in data.js must look like "G-ABC1234", not "${GA}"`);
// The first line honours the switch on the privacy page (privacy/index.html): a visitor who turned
// Analytics off has 'analytics' = 'off' in local storage, and Google's own flag then stops the tag (also
// when Tag Manager loads it).
const gaHead = GA ? `  <script>try{if(localStorage.getItem('analytics')==='off')window['ga-disable-${GA}']=true}catch(e){}</script>
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=${GA}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());

    gtag('config', '${GA}');
  </script>` : '';
const gtmHead = GTM ? `  <!-- Google Tag Manager -->
  <script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM}');</script>
  <!-- End Google Tag Manager -->` : '';
const tagHead = [gaHead, gtmHead].filter(Boolean).join('\n') || '  <!-- SITE.ga and SITE.gtm are empty: no Google tags -->';
const tagBody = GTM
  ? `<!-- Google Tag Manager (noscript) --><noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${GTM}"
height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript><!-- End Google Tag Manager (noscript) -->`
  : '';
// Whatever sits right after <body> from an earlier run (the old tag-body block, or this snippet) is
// replaced, so the script can run any number of times.
const BODY = /(<body[^>]*>)(?:\n?[ \t]*<!-- tag-body:start[^>]*-->[\s\S]*?<!-- tag-body:end -->)?(?:<!-- Google Tag Manager \(noscript\) -->[\s\S]*?<!-- End Google Tag Manager \(noscript\) -->)?/;

// ------------------------------------------------------------------ write the blocks
const fill = (html, name, content, file) => {
  const re = new RegExp(`<!-- ${name}:start[^>]*-->[\\s\\S]*?<!-- ${name}:end -->`);
  if (!re.test(html)) throw new Error(`${file} has no <!-- ${name}:start --> … <!-- ${name}:end --> block`);
  const note = name === 'tag' ? ' (tools/seo/build.mjs, from SITE.ga and SITE.gtm)' : ' (written by tools/seo/build.mjs: edit data.js, then run it)';
  return html.replace(re, `<!-- ${name}:start${note} -->\n${content ? content + '\n' : ''}  <!-- ${name}:end -->`);
};
const files = [...new Set([...PAGES.map((p) => p.file), ...TAG_PAGES])];
// Every page in PAGES gets a Chinese copy, so a relative link between two of them works the same in zh/.
const MIRRORED = new Set(PAGES.map((p) => p.file.replace(/index\.html$/, '')));
const save = (f, out) => {
  const file = join(ROOT, f);
  let before = null;
  try { before = readFileSync(file, 'utf8'); } catch { mkdirSync(dirname(file), { recursive: true }); }
  if (out !== before) writeFileSync(file, out);
  console.log(`${out === before ? 'unchanged' : before == null ? 'created  ' : 'updated  '}  ${f}`);
};
for (const f of files) {
  const html = readFileSync(join(ROOT, f), 'utf8');
  let out = html;
  const page = PAGES.find((p) => p.file === f);
  if (page) out = fill(out, 'seo', block(page), f);
  if (page?.content) out = fill(out, 'content', CONTENT[page.content]('../').replace(/^\n+|\s+$/g, ''), f);
  // The sponsor sheet's headline, with the counts in the HTML for search engines and link previews
  // (sponsor/sheet.js draws the same words in the browser).
  if (f === 'sponsor/index.html') {
    const H1 = /(<h1 class="intro__title" id="title")[^>]*>[\s\S]*?<\/h1>/;
    if (!H1.test(out)) throw new Error('sponsor/index.html has no <h1 class="intro__title" id="title">');
    const zhTitle = `${COUNTS.seasons} 個賽季、${COUNTS.awards} 座獎項，<em>由 ${SITE.students} 位學生親手打造。</em>`;
    out = out.replace(H1, (m, open) => `${open} data-zh="${zhTitle}">${COUNTS.awards} awards. ${COUNTS.seasons} seasons. <em>Built by ${SITE.students} students.</em></h1>`);
  }
  if (TAG_PAGES.includes(f)) {
    out = fill(out, 'tag', tagHead, f);
    if (!BODY.test(out)) throw new Error(`${f} has no <body> tag`);
    out = out.replace(BODY, (m, body) => body + tagBody);
  }
  save(f, out);
  if (page) save('zh/' + f, toZh(fill(out, 'seo', block(page, true), f), f, MIRRORED));
}

// ------------------------------------------------------------------ sitemap.xml
const entries = [
  ...PAGES.filter((p) => !p.dynamic && !p.noindex).map((p) => ({ url: abs(p.path), lastmod: changed(p.file, ...p.data), pri: p.pri || (p.home ? '1.0' : '0.8') })),
  ...PRODUCTS.map((p) => ({ url: abs(`shop/product?item=${encodeURIComponent(p.id)}`), lastmod: changed('shop/product.html', 'assets/js/shop-data.js'), pri: '0.5' })),
];
// Each page twice, English and Chinese, each listing both.
const urlEntry = (loc, e) => `  <url>
    <loc>${x(loc)}</loc>
    <lastmod>${e.lastmod}</lastmod>
    <priority>${e.pri}</priority>
    <xhtml:link rel="alternate" hreflang="en" href="${x(e.url)}"/>
    <xhtml:link rel="alternate" hreflang="zh-Hant" href="${x(zhUrl(e.url))}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${x(e.url)}"/>
  </url>`;
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Written by tools/seo/build.mjs. Do not edit by hand. -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.flatMap((e) => [urlEntry(e.url, e), urlEntry(zhUrl(e.url), e)]).join('\n')}
</urlset>
`;
writeFileSync(join(ROOT, 'sitemap.xml'), sitemap);
console.log(`wrote      sitemap.xml (${entries.length * 2} addresses)`);

// ------------------------------------------------------------------ robots.txt
writeFileSync(join(ROOT, 'robots.txt'), `# Written by tools/seo/build.mjs. Do not edit by hand.
User-agent: *
Disallow: /tools/
Disallow: /merch/
Disallow: /docs/

Sitemap: ${abs('sitemap.xml')}
`);
console.log('wrote      robots.txt');
