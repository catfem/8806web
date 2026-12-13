# 8806web

example for dropshipping to FRC 8806 marketing deparatment. ( yes is mocking but for educational purpose)

The official website of **FRC Team 8806 — Our Lady of Providence Dream League (OLPDL)**, first built from the team's 2025 sponsorship proposal. It's a static site with no build step, plus one small Worker for team sign-in. It runs on Cloudflare Workers at **https://8806web.ctze.workers.dev/**.

**Keeping it up to date?** Start with [`docs/MARKETING.md`](docs/MARKETING.md), the guide for the marketing team: editing on GitHub without code, drafts, the facts still to confirm, the monthly routine, the sponsor sheet, getting found on Google and visitor numbers.

## What's on the page

The page is ordered by the questions a sponsor asks: *are they good → what do I get → is it a good cause → who are they → what does my money buy → how do I give*. Nothing is scroll-jacked: the nav, the right rail and the phone dock are fixed, everything else scrolls normally. On desktop the mouse wheel glides a little (Lenis, see *Smooth scrolling* below); touch screens and reduced motion keep the browser's own scrolling.

| # | Section | What it does |
|---|---|---|
| 1 | **Hero** (`#top`) | Proof and the ask in five seconds, centred like a product launch page: the crest as *Detail A* of the drawing (a navy disc in a dash-dot ring with centre-line stubs, on a centre line across the column, with a leader to a "Detail A · Crest" callout), the `8806` badge with the OLPDL wordmark, the headline "11 awards. 5 seasons. Built by 45 students." (counts computed from `data.js`), three square buttons (Sponsor 8806 → pledge, What sponsors get, Instagram), a mono caption, the current supporters as a cell row, the press line, a full-width four-number scoreboard (awards · regionals and where · the newest season · outreach events) and a *Latest* row with the three newest items from `NEWS`, `OUTREACH` and `MEDIA`, so the team always looks active. No photo and no 3D here, so the hero loads nothing heavy. Behind it all turns a hidden gearbox that the mouse uncovers (see *Interaction* below). |
| 2 | **Results** (`#results`) | The 2025 Imagery Award photo beside the intro, then the newest season (2026) as a wide row — a stat panel with a big blue award count until a 2026 photo is added — and one bordered cell per earlier season, newest first, with the awards as the headline (blue square = the big results; the regional each was won at), off-season results, the team's goals ("next, we're going for"), the "once in the world's top 100" line, and links to verify on The Blue Alliance and FRC Events. Under them, the three newest season videos (`VIDEOS`) and a link to the full [Results page](results/index.html). |
| 3 | **Photo strip** | A 200 px marquee of season photos with a Pause / Play button (remembered); it also rests while hovered and while off screen. Under reduced motion it is a still row you can scroll sideways. |
| 4 | **Why partner** (`#partner`) | Four reasons (Proven · Seen · Purposeful · Accountable) as bordered cells, six sponsor benefits with photos (robot, uniforms, recap videos, social posts, progress reports, co-branded outreach), the sponsor levels (`LEVELS`: what each level from Supporter to Title partner adds; a draft for now, see below) and the 2024 off-season event the team hosted. |
| 5 | **Impact** (`#impact`) | Outreach and exchange numbers, the outreach log, press coverage (PTS, National Education Radio), the women-in-engineering goal, a dotted world map of every exchange (blue flight arcs), and the full exchange log, then a link to the [Outreach page](outreach/index.html). The off-season event the team hosted is told once, in the #partner callout. |
| 6 | **Team** (`#team`) | The team photo with the motto, the crest, and the three subteams. Marketing is flagged as the sponsor's point of contact. |
| 7 | **Robot** (`#robot`) | The only 3D on the page: a click-driven viewer with three tabs. *Built by students* (x-ray drivetrain, steering swerve modules, elevator cycling), *Every part has a price* (exploded view with price tags that add the part to the pledge) and *Your logo here* (the camera frames the framed sponsor panel; type a company name to preview it above the six current supporters). Drag sideways to rotate. The view reads as a CAD viewport: the top-right corner names the drawing view of the tab (View A · Assembly, View B · Exploded, View C · Detail) over an "illustrative model · not to scale" note; the bottom-left corner shows "Regenerating · 3/7 · Electronics" while the model really builds, then the camera's live azimuth and elevation (phones: the note). The robot stands on a turntable datum ring and assembles once on its first frame. Each price tag carries the part's bill-of-materials balloon (③ X60, ④ X44, ⑥ materials) or a "07.2" box for the budget sheet, on a leader from the part. |
| 8 | **The ask** (`#sponsor`) | The season clock ("right now: October — R&D & parts check" over a row of month cells, the current month in blue), then three numbered sub-blocks: a *raised so far* bar (`FUNDRAISING`, a draft for now), **07.1 Sponsor a part** (the robot's bill of materials: most valuable item first, each with an item balloon 1–6 that the cart lines and the 3D price tags repeat, under an Item · Part · Unit cost header with column rules; the cart says which sponsor level the pledge reaches and how far the next one is; "Send" copies the pledge and opens an Instagram DM; under it, a *Pay directly* box (`PAYMENT`, a draft placeholder for now) with a link to an online payment page, the bank details for a transfer with a copy button, and what to do after paying), **07.2 Budget** (the full-season split bar as a dimensioned part: the season total is its overall dimension and a chain dimension under it measures build vs travel, with a legend instead on phones; then line items with % of total, scope toggle, tooltip, table) and **07.3 Contact** (Instagram, Facebook, e-mail and proposal when set, and the one-page sponsor sheet). |
| — | **Mobile dock** | On phones and small tablets (≤900 px) a square bar along the bottom links to the pledge builder, or shows the pledge total with a Send button once something is in it. It hides on the hero, next to the inline cart and contact block, and whenever the parts list is under it. |
| — | **Right rail** | On wide screens (≥1440 px) the gutter right of the content column holds the page's **drawing list** — the seven sheets plus the sponsor block's sub-sheets 07.1 Sponsor a part, 07.2 Budget and 07.3 Contact (click to jump; the sheet being read is lit with a blue bar, its parent stays bright) — and a **title block** (project, drawn by, units, revision, current sheet, and an "Approved by: your brand?" link to the sponsor section), beside a ruler with one numbered tick per section and a blue marker for the scroll position. While the hero headline is on screen the list and title block are quiet (dimmed), so the eye lands on the hero first; they come up on hover, on keyboard focus and once you scroll past it. The **Auto-hide** check box at the bottom of the list tucks them away (only the ruler stays) until the pointer comes into the rail's column or a link in it takes keyboard focus; the choice is remembered (`localStorage` `rail`, set before first paint). Below 1440 px the same title block sits in the footer, and below 1180 px the nav links fold into a **Menu** button that opens the list of sections. |

Everything is bilingual: English and Traditional Chinese (繁體中文), each at its own address. English is at the usual address and Chinese is the same path under `/zh/` (`/zh/`, `/zh/results/`, `/zh/shop/product?item=…`). The 中文 / EN button in the nav opens the same page in the other language and remembers the choice (`localStorage` `lang`). Before the first paint, the head script sends a visitor to the address of the language they chose earlier; with no choice saved, a browser set to Chinese is sent from an English page to its Chinese copy. Old `?lang=zh` / `?lang=en` links still work: they open the matching address. The 404 page is the one exception: it has a single address and switches language in place.

## Look

A dark, technical product-page style (one content column framed by 1px rules), laid out as the team's own engineering drawing set. The page styles live in `assets/css/main.css`, the drawing layer in `assets/css/cad.css` and the motion in `assets/css/motion.css`; the tokens are on `:root` in each.

- **Palette:** charcoal page `--bg #121316`, raised surface `--bg-2`, hairline rules `--rule`, text `--text` / `--muted` / `--dim` (every text colour is at least 4.5:1 on every surface; nothing on the page is set below 11 px), and one accent, cobalt blue `--accent #2a6df4` (with the lighter `--accent-text #6aa5ff` when the accent is text on the dark page), used sparingly: one word in a headline, the number badge, active states, chart bars, award markers and the focus ring. Team-travel bars are hatched in the same blue, so they differ from the build bars by pattern. The 3D robot matches: blue-alliance bumpers, a blue datum ring and a blue rim light. The team navy only appears in the crest and the 3D scene.
- **Frame:** the column is at most 1280 px wide (with at least an 80 px empty gutter on the left while the rail shows) with full-height rules on both sides and small "+" ticks where section rules cross them. Every section starts with a 44 px strip (`.strip`: "02 / RESULTS" on the left, a mono meta line on the right) and every block inside a section is separated by a full-width rule. No rounded corners (the crest is a round disc), no shadows, no blur.
- **Type:** Archivo (variable, expanded `font-stretch: 112%`, weight 800) for headlines — sized in container units (`cqi`) so they follow the column, which the rail narrows; JetBrains Mono, uppercase and tracked, for short labels, nav, buttons, captions, strips and numbers; Inter for body text and for anything that reads as a sentence (scoreboard labels, notes, the legal line). Chinese uses Noto Sans TC (900 for headlines) with less tracking on mono labels.
- **Drawing layer** (`cad.css`): each section is a sheet and its strip the sheet header. One 1px line weight; grey for geometry (`--cad` for dimension and leader lines, `--cad-faint` for centre, construction and hidden lines), blue and white only for facts and actions. Linetypes: long-dash-dot centre lines (`--ln-center`, the hero crest), dashed hidden lines for what isn't built yet (the goals), and a 135° section hatch (`--hatch-section`) on the 2026 stat panel, whose small labels sit on solid chips. From 1100 px, zone letters (A, B, C… skipping I and O, one per 320 px) run down the drawing border beside each section (`initZones()` in `assets/js/cad.js`; left gutter only while the rail shows). Buttons and price tags show four square selection grips on hover and keyboard focus. One dimension style (closed 8×6 px arrowheads, extension lines 3 px off the object) dimensions the budget bar, and item balloons (`balloon()` in `cad.js`) tie the pledge list, the cart and the 3D price tags together. Every number in an annotation comes from `data.js` or the live camera. All of it is decorative: `aria-hidden`, no pointer events and never focusable. What sits on static content is drawn without JavaScript; the balloons and the 3D view's corners come with the JavaScript-rendered parts list and viewer.
- **Motion** (`assets/css/motion.css`, `assets/js/motion.js`): one restrained "plotter". Construction lines draw first, content places, annotations land last, then everything rests; nothing re-hides on scroll-up. On a fresh desktop load the nav rule and the column rules draw themselves and the hero crest plots (a blue sketch circle, then the grey ring, stubs, leader and callout), all within about 1.1 s. Each sheet's strip gets a blue sweep along its rule, the "+" ticks and zone letters snap in, blocks fade up in small batches (60 ms apart), the seven section headlines rise line by line out of masks, the budget's dimensions and bars plot (the scope toggle replots the line items), the BOM balloons pop onto their leaders, and the map's flight arcs fly out nearest-first. Small feedback: grips snap onto buttons, the rail's current-row bar and the nav underline slide, steppers press, and the pledge totals tick when they change. Never animated: the hero headline, sub-copy and buttons, and money in any form (counters only count non-money numbers). Tokens (`--t-micro` 160 ms … `--t-long` 1.2 s, `--stagger`, `--rise`) are on `:root` in `motion.css`; only transform, opacity and stroke-dashoffset move.
- **Interaction** (`assets/js/gears.js`): the page answers the pointer. Behind the hero turns a gearbox, *Detail B*: about a dozen big gears driven from the crest (the crest disc is the driver's hub), some carrying a pinion in front on the same shaft that drives the next stage, like a real reduction train. Teeth mesh properly (each gear turns the other way at the ratio of the teeth). It is never visible on its own: a grey circle around the mouse uncovers it, following with a little lag and fading at its edge, with a "Detail B · Gearbox" callout when there is a clear corner for it. Two small arrowheads on the circle's edge, on the side that faces the crest, point the way to it (the crest opens the easter egg, see below): they nudge towards it a few times each time the circle appears, then rest (still under reduced motion), sit above the text because that side of the circle is usually over the headline (a thin page-coloured edge parts them from the letters), and fade out once the circle reaches the crest. Moving the mouse sideways drives the gears (left reverses them), scrolling turns them (down: forward) and a click kicks them and pulses the circle. The gearbox is desktop only: phones and tablets (no hover) don't get it at all (no canvas, no listeners), because even a small moving canvas made scrolling the hero lag on real phones; on a touch screen that also has a mouse or trackpad, a tap uncovers the gears around it for a moment. Every click or tap on the home page and the shop also leaves a small grey gear that turns and fades where it landed (not on the 3D viewer or in form fields). It is all drawn in greys, only while the circle shows, so an idle page draws nothing. Nothing is redrawn while it turns, so it keeps a steady frame rate on slow computers too: each gear size is drawn once into a sprite, each gear is its own layer holding a copy (made the first time it shows), and a frame only sets transforms, which the graphics card applies. The circle is a box just big enough for it (`.hero__gears`, `aria-hidden`) that moves with it by a transform (the hero clips it, so a circle near the edge or a narrow window never makes the page scroll sideways); the gears show through a CSS mask that is the circle and its fade, the train inside moves back by the same amount so the gears stay put, and the dashed outline and the leader are a small SVG; the callout's label is a line of text beside it. While the hero is off screen its scroll listener returns at once (reading the scroll position there made every scroll event work out the page's layout). `?gears=all` shows the whole gearbox for checking the layout.
- **Components:** square buttons (`.btn--primary` white, `.btn--ghost` outlined), cell rows (`.cells`: bordered cells sharing their borders, used for partners, goals, tabs, the budget toggle (toggle buttons with `aria-pressed`) and chips), bordered grids (`.grid`: 1px gaps over the rule colour), photo|text rows (`.split`), and the badge + wordmark.

## Run locally

ES modules need a web server (opening `index.html` as a file won't work):

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Deploy

The site is a Cloudflare Worker with static assets, named `8806web`. Cloudflare builds it from `main`:
merging into `main` publishes it about a minute later. [`wrangler.jsonc`](wrangler.jsonc) holds the
settings: the whole repository is the site (`assets.directory: "."`), any address that doesn't exist gets
[`404.html`](404.html) (`not_found_handling: "404-page"`, the black cat, with a real 404 status), and
`.assetsignore` keeps the config files off the site. Cloudflare also drops `.html` from addresses
(`/shop/product.html` redirects to `/shop/product`).

To try it exactly as Cloudflare serves it (the 404 page included): `npx wrangler dev`, then open
http://localhost:8787. `npx wrangler deploy --dry-run` checks the config without publishing.

The site also works on any static host (GitHub Pages: **Settings → Pages**, branch `main`, folder `/`),
but without the 404 handling above and without team sign-in.

## Team sign-in

[`account/`](account/) (and `zh/account/`, and [`y2k/account/`](y2k/account/) in the Y2K edition), opened by the **Team sign-in** button at the top left of the top bar, is where team members sign in with their account from the
workshop's check-in system ([catfem/FCguestsys](https://github.com/catfem/FCguestsys)), the same
username and password as the team app. Signed in, they see what the app's student mode shows: in or
out, hours, visits, points, classes, the calendar with *I can't come*, announcements and messages with
the mentors; under *Account* they change their username or password, make or edit their member card
(it goes live at once; see [`m/README.md`](m/README.md)), ask for a physical card or pin (each kind has a
fee the mentors set), and choose whether their card shows that they are in the workshop.

Accounts and records stay on the workshop server. That server opens a WebSocket to this site
(`/api/hub/link`, handled by [`worker/hub.js`](worker/hub.js)) and answers each request through it, so
the workshop needs no open port. The site keeps only hashed session tokens, hashed addresses of wrong
passwords for 10 minutes, the opt-in card statuses, and a copy of the published member cards and their
photos, so cards still open while the workshop is off (see the privacy page). When the workshop server
is off, the page says sign-in isn't available right now and checks again every 30 seconds.

Setting it up, once:

1. In the workshop's admin panel: **System → Team website**, copy the key.
2. In Cloudflare: the `8806web` Worker → **Settings → Variables and Secrets** → add a **secret** named
   `WORKSHOP_KEY` with that key.
3. Back in the admin panel, turn the link on. `https://8806web.ctze.workers.dev/api/hub` then says
   `"online": true`.

Locally: put `WORKSHOP_KEY=<key>` in `.dev.vars` (ignored by git and never published), run
`npx wrangler dev`, and point a local workshop server at `http://127.0.0.1:8787` with the same key.

## Search engines and link previews

`SITE.url` in `data.js` is the live address. [`tools/seo/build.mjs`](tools/seo/build.mjs) builds
`sitemap.xml` (every page in English and Chinese, every shop product) and `robots.txt` from `data.js` and
`shop-data.js`, and rewrites the `<!-- seo:start -->` … `<!-- seo:end -->` block in the head of the home
page, the shop, the bag, the sponsor sheet and the content pages: the canonical address, `hreflang` links
between the English page and its Chinese copy (`x-default` is English), share previews with full addresses
(`og:url`, `og:image`, `og:locale`), and on the home page the team's structured data (schema.org
`SportsTeam` with the school, awards, sponsors and social links, plus `WebSite`). Run it after changing
`SITE.url`, after editing any page's HTML, and after editing `data.js`:

```bash
node tools/seo/build.mjs
```

**Chinese pages (`zh/`):** Google works out a page's language from the text in its HTML, and wants each
language at its own address, so the same script writes a Chinese copy of every public page into `zh/`
([`tools/seo/zh.mjs`](tools/seo/zh.mjs)). The copy is the English page with every `data-zh` already put in
place (and `data-zh-alt`, `-aria`, `-placeholder`, `-content` in their attributes), `<html lang="zh-Hant">`,
its own head block, and its addresses moved one folder down. Links between pages that have a Chinese copy
stay inside `zh/`; everything else (pictures, scripts, the Y2K edition) points back to the shared files. The
scripts then run as usual. **Never edit `zh/` by hand:** change the English page and its `data-zh`, then
run the script. A page's title and description are in both languages in its HTML too (`<title data-zh>`,
`<meta name="description" data-zh-content>`), and the scripts set the same words with the counts kept current.

**The names people search for** are in the titles, descriptions, footers and structured data, in both
languages: FRC 8806, Team 8806, OLPDL, 崇光機器人隊, 崇光高中機器人隊, 崇光機器人社, 8806機器人, and the school
as Our Lady of Providence High School, 天主教崇光高級中學, 崇光高中 and 崇光女中 (`alternateName` in the
`SportsTeam`, its school and `WebSite`). Add a new name to those lists, not to a keywords tag: Google
ignores keyword meta.

**The name and icon above a search result** come from the home page. The name is the `WebSite` `name`
(*FRC Team 8806*), backed by `og:site_name` and the title. When Google isn't sure of it, it falls back to
the parent domain's name. For a `workers.dev` address that parent is Cloudflare's, so the site's own
address is the last `alternateName`: Google's guide says to list it there as the backup. The icon is the
crest: `assets/img/favicon-32.png`, `-64` and `-192` (linked from every page), `apple-touch-icon.png`
(180 px) and `favicon.ico` (16, 32 and 48 px) at the root, where browsers and crawlers look when a page
names no icon. All of them are made from `assets/img/logo-640.webp`. Google takes days to weeks to show a
change; requesting indexing of the home page in Search Console starts it.

**Content pages:** `results/`, `outreach/` and `videos/` are drawn from `data.js` by
`assets/js/content.js`, which has no DOM. The script runs it in Node and writes the result between
`<!-- content:start -->` and `<!-- content:end -->`, so the text, links and pictures are in the HTML that
search engines read first. In the browser, `assets/js/page.js` draws the same content again from the
current `data.js`. These pages also get a `BreadcrumbList`. The Videos page gets a `VideoObject` for each
dated video, and stays `noindex` and out of the sitemap until `VIDEOS` has one. Re-run the script after editing
`data.js`, so the static copy matches.

Each product page sets its own canonical address and `Product` data (price, pictures, made to order)
from `assets/js/shop.js`; an unknown `?item=` adds `noindex`, so Google doesn't count it as a soft 404.
The bag, the Y2K edition, the member cards and the 404 page are `noindex`. The `y2k/` pages are never in
the sitemap. The
hero headline starts with the team's name for search engines and screen readers (visually hidden).

**Visitor numbers and Search Console:** the Google tag for Google Analytics 4 (`SITE.ga`,
`G-W8XPVTTJ2S`) and Google Tag Manager (`SITE.gtm`, container `GTM-WQPPKD6N`) are written into the HTML
of every public page by the same script, Google's standard snippets between `<!-- tag:start -->` /
`<!-- tag:end -->` high in the head and Tag Manager's `<noscript>` part right after `<body>`: in the HTML
itself, not added by JavaScript, because Search Console's *Google Analytics* and *Google Tag Manager*
verifications read the page's HTML. The container also knows `G-W8XPVTTJ2S`; Google's tag sees that and
sends each page view once. The member cards (`m/`) carry neither. Change an ID (or set `''` to switch it
off), then run the script.

**Privacy:** every footer says the site counts visits with Google Analytics cookies and links to
[`privacy/`](privacy/index.html), the visitor notice (Taiwan Personal Data Protection Act, Article 8;
Google Analytics terms). Its switch saves `analytics` = `off` in local storage; the first line of the tag
block checks it and sets Google's `ga-disable-<ID>` flag, which also stops the copy Tag Manager loads.
Its *Google signals* row says that Google signals is on in Analytics. Update the page before the site collects anything new.

## Editing content

- **Numbers, budget, sponsor items, seasons, calendar, exchanges, outreach, media, sponsors, contacts:** `assets/js/data.js`. The budget totals and the chart are computed from the line items there.
- **Counts that follow the data:** the award and season counts ("7 awards in 4 seasons" in the headline, the *Proven* reason, the scoreboard and the page title) and the outreach / exchange counts are computed from `SEASONS`, `OUTREACH` and `EXCHANGES`, so adding a season updates them. The number of regionals and the list of places ("New Taipei City, Hawaii, Istanbul and Arizona") come from each season's `regionals` and `places`, and the outreach year range comes from the `OUTREACH` dates. The title block's revision is one letter per season with the latest year ("E · 2026"), so it moves on with `SEASONS` too. Only the static `<title>` and `<meta>` description in `index.html` (what crawlers and link previews read before JavaScript runs) need a manual edit.
- **Seasons:** in `SEASONS`, `result: true` marks a placing that isn't an award (e.g. "Top 8 alliance"), `star` highlights the big results, `at` names the regional when a season had more than one, `offseason` lists off-season results (shown, not counted), `regionals` is how many regionals the team played that season and `places` where. A season with `draft: true` is hidden and left out of every count — use it to prepare results before they are confirmed. A season with no `img` gets a branded placeholder tile.
- **Outreach:** an `OUTREACH` entry can carry a `note` (shown in smaller text under the event).
- **Page copy:** `index.html`. Each translatable element has its English text inline and the Chinese in a `data-zh="…"` attribute next to it.
- **Contact settings** (`SITE` in `data.js`):
  - `email`: leave it empty to hide the e-mail buttons. Fill it in to enable "Send by e-mail" for pledges.
  - `proposalUrl`: link to the sponsorship proposal PDF (for example `assets/proposal-2025.pdf`). When it's set, the contact block shows a "Download our sponsorship proposal (PDF)" button; empty hides it.
  - `facebook`: currently a Facebook *search* link. Replace it with the page URL.
  - `shopPreview`: shows "Products, prices and materials are proposals until the team confirms them" in the shop's footer. Set it to `false` when the shop opens with real products and prices.
  - `students`: the member count on the sponsor sheet (the home page text says it too).
  - `url`, `ga`, `gtm`: see *Search engines and link previews*.
- **Drafts:** `LEVELS` (sponsor levels), `FUNDRAISING` (the *raised so far* bar), `PAYMENT` (the *Pay directly* box) and any season can carry `draft: true`: hidden on the live site, shown with a yellow *Draft* stamp when the address has `?draft` (`PREVIEW` and `shows()` in `assets/js/derived.js`). The level amounts are a suggestion from the website build, not the team's.
- **Paying directly** (`PAYMENT`): `online.url` is a payment page made by a payment service (Stripe doesn't open accounts in Taiwan; ECPay or NewebPay make a payment link without code) and `online.by` its name; `bank` holds the bank name, 3-digit code, branch, account name and number; `receipt` says who issues the receipt. In the `?draft` preview an empty field shows *To confirm*; once published, an empty field hides its part. The privacy page shows a *Paying us directly* section exactly when the box shows (`shows(PAYMENT)`).
- **News:** `NEWS` feeds the *Latest* row with outreach and press; add one item a month.
- **Videos** (`VIDEOS`): each entry is a YouTube video, at the moment the 17 on the team's channel
  ([@OLPDL](https://www.youtube.com/@OLPDL), `SITE.youtube`). Set `youtube` (the 11-character ID from the
  address), `date` (the day it went up on YouTube, `YYYY-MM-DD`), `t` (the title in both languages) and,
  optionally, `season` (shows it under that season on the Results page and makes it a candidate for the
  home page's three) and `about`. Entries without a valid ID are skipped. `embed: false` makes the card open
  the video on YouTube instead of playing it in the page, for videos YouTube won't play inside other sites
  (in December 2026: the 2026 robot reveal, the 2025 recap and the 2023 Hawaii recap showed "This video
  is unavailable" in the embedded player from a US test browser, while the other 14 played). A video without a date still
  shows, without a date and without the `VideoObject` data Google needs for video results; the two 2022
  videos have no date yet. A video shows as its YouTube picture with a play button. Pressing it
  loads the player from `youtube-nocookie.com`; without JavaScript it is a plain link to YouTube. The
  first video turns on the Videos page, its links (home menu and footer, the content pages' bar), the
  home page's video row and the privacy page's *Watching videos* section.
- **Shared numbers:** `assets/js/derived.js` works out what more than one page needs (the counts, sponsor levels, fundraising progress, the latest items) from `data.js`, with no DOM, so the home page, the sponsor sheet and `tools/seo/build.mjs` all agree.

## Using the team's real CAD model

The built-in robot is generated in code (no download). To show the team's actual robot instead:

1. In Onshape, export the robot assembly as **GLB**.
2. Compress it for the web (this usually takes a 30–100 MB CAD export down to a few MB):
   ```bash
   npx @gltf-transform/cli optimize robot.glb assets/models/robot.glb \
     --compress meshopt --texture-compress webp --simplify true
   ```
3. Set `robotModelUrl: 'assets/models/robot.glb'` in `assets/js/data.js`.

A custom model is auto-scaled and centred. It keeps the three camera views and gets a generic exploded view in the "price" tab. The mechanism animations and the 3D price tags and sponsor panel only exist on the built-in model, so with a custom model the price tab lists the price tags as buttons and the logo tab shows the sponsor panel as a 2D card (the same drawing as on the built-in robot).

## How the 3D viewer works

`main.js` → `initShowcase()` wires the three tabs (they switch the text even without WebGL) and lazy-loads `scene.js` when `#robot` is about one viewport away. `scene.js` → `initShowcase({ canvas, wrap, section, hotspotLayer, hotspots, onHotspot, onStage, onCamera, sponsors, modelUrl, reducedMotion, lang, view })` returns `{ custom, setView(id), setName(str), setLang(l), redrawText() }`.

- Each tab is a row in the `VIEWS` table (camera orbit, target, mechanism pose, price-tag opacity, sway). `setView` blends every field over ~0.9 s; with reduced motion it snaps.
- The "Your logo here" view frames the sponsor panel using the model's `panel` anchor when there is one. The panel is drawn by `assets/js/sponsor-panel.js` on a 1024×1366 canvas: every supporter at one size (long names wrap onto two lines rather than shrink), and a typed name in a highlighted slot on top.
- Price tags are placed beside their part and pushed apart when they would overlap each other or another part's dot, and kept 44 px from the top and bottom (phones: 40 px and 48 px) so they clear the corner labels. A leader runs from the part's dot to the tag, wherever the tag was pushed. Each hotspot's `ref` is its balloon: an item number from `ITEM` in `main.js` (derived from the parts list order) or a sheet number. `onHotspot(h, { keyboard })` tells the page whether a tag was activated from the keyboard, so focus follows to the parts list only then.
- `onStage(id)` reports each finished build stage — `'frame'`, `'drive'`, `'electronics'`, `'elevator'`, `'effector'` (the labelled pauses of `buildRobotAsync`), then `'intake'`, `'shading'` (after the shader warm-up) and `'done'` (a custom model reports `'model'`, then `'done'`) — which drives the "Regenerating · n/7" status line. `onCamera(az, el)` reports the camera's azimuth and elevation in whole degrees, only when one of them changes.
- On its first rendered frame in the build view the robot assembles once: the parts start slightly apart and converge over 1.1 s (not with reduced motion, and not if another tab was picked first).
- Start-up is spread over idle time so scrolling stays smooth: the engine starts once the main thread is quiet after `#robot` comes within a viewport, the robot is built in chunks (`buildRobotAsync` in `robot-model.js`), and the shaders are compiled before the first visible frame (in parallel where the GPU supports it, otherwise a few at a time).
- The canvas is sized by a `ResizeObserver`, the pixel ratio is capped (1.5 on phones, 2 otherwise), phones get a lighter model (`detail: 'low'`), and the render loop only runs while `#robot` is on screen and the tab is visible.
- No WebGL: a photo is shown instead, the price tab lists the price tags as buttons and the logo tab draws the sponsor panel in 2D, so the name preview still works. No JavaScript: the photo and all three tab texts are shown.

## Performance & accessibility notes

- Three.js is vendored (`assets/vendor/three`, r169, MIT) and only requested when you scroll near the robot section, so the hero doesn't pay for 3D (even the WebGL support check waits until then). There is one WebGL canvas on the page.
- Web fonts never block the first paint: Archivo, Inter and JetBrains Mono load in the background in one request (`media="print"` swap, `display=swap`), and Noto Sans TC is only requested, the same way, when the page is shown in Chinese.
- Nothing moves when those fonts arrive. Until then the page uses a font the device already has, resized to take the same room: the `@font-face` rules at the top of `main.css` ("Inter on Arial", "Archivo on Roboto" and so on) scale Arial (or its twins Arimo and Liberation Sans), Roboto (Android) or DejaVu Sans (bare Linux) to the web font's width and line height, so text wraps the same before and after. The mono stack lists only fonts that, like JetBrains Mono, set every character 0.6 em wide. This took PageSpeed's layout shift (CLS) from 0.13 to about 0 with the fonts held back. If a web font, its weight or the hero copy changes, check the hero again with the fonts blocked (the values were measured with the page's own text, and Inter on Arial was then set to 106 % so the hero paragraph wraps the same at every phone width).
- Photos are WebP (~1.6 MB total) and all lazy-loaded; the hero shows only the crest mark (16 KB, also the nav logo). They're small originals, so no photo is shown wider than about 1.3× its native width.
- Motion never holds content back: every hidden starting state hangs off `html.mo`, which the head script only sets without reduced motion, and a 3 s backstop removes it if `motion.js` hasn't started (so a failed script can't leave blocks invisible). When the scripts only arrive later (a slow connection or computer), `motion.js` turns motion back on (`html.mo-late`) for the part of the page the visitor hasn't reached: what has already reached the screen keeps its final state, and everything below still reveals on the way down (the crest's opening plot isn't replayed). The home and shop pages list their scripts' imports as `modulepreload`s, so they arrive alongside the page's main script instead of after it and motion starts sooner. Without JavaScript, in print and with reduced motion the final page paints first. In-page jumps (`html.is-jumping`) show the destination's content at once.
- `prefers-reduced-motion` turns off camera sway, spinning parts, view transitions, the robot's assembly intro, the boot and all draw-ins, the reveal fades and headline masks, the count-up numbers, the marquee (a manual scroller, no Pause button), the map's arc flight and halo pulses, the season clock's blink, smooth scrolling (native, instant anchors), the rail bar's slide and the grips' scale, the gearbox's turning and the circle's pulse, the click gears and the rail's slide when it auto-hides. Only short colour and opacity changes remain (the circle around the mouse still uncovers the gears, standing still). Switching it on while the page is open stops the motion (the 3D robot included) and the smooth scrolling; switching it off starts the photo strip.
- Nothing moves on its own for more than 5 s without a way to stop it (WCAG 2.2.2): the photo strip, the only endless motion, has a Pause / Play button and pauses off screen; the map halos pulse twice and the season clock blinks three times once it is on screen; the 3D robot's idle sway, elevator cycle and spinning rollers ease to rest about 5 s after the last drag, tab change or arrival in view.
- Numbers already on screen when the page opens (the hero scoreboard) never reset to count up; only numbers scrolled into view do. Keyboard focus that reaches a block before its reveal shows it at once.

### Smooth scrolling

On desktop (a fine pointer that can hover, no reduced motion, no data-saver) `motion.js` loads [Lenis](https://github.com/darkroomengineering/lenis) 1.3.26 (vendored in `assets/vendor/lenis`, imported through the import map) as soon as the page is interactive and the browser has a quiet moment (it is `modulepreload`ed on desktops only), and the mouse wheel glides (`lerp` 0.1). Wheel targets are kept on whole pixels: Lenis 1.3.26 never finishes a glide that ends on exactly half a pixel. It drives the real window scroll, so sticky elements, every observer, find-in-page, back / forward and deep links like `/zh/#budget` behave as usual. Touch screens never load it.

- Every in-page link goes through `goTo()` (`motion.js`): a short eased glide (0.6–1.2 s, by distance) that lands the section under the nav, updates the URL hash (back returns to where you were) and moves keyboard focus to it. The price tags use it too (the BOM row is centred) and the camera tag jumps to the budget. Without Lenis (phones, reduced motion) the browser scrolls (smooth, or instant with reduced motion), and the hash and focus still follow. If something above the target changes size on the way (an image, the robot's no-WebGL stand-in), the landing is corrected at the end.
- The keyboard and focus win: Page Up / Down, Home, End, Space and the arrow keys, and focus moving by Tab, stop a glide and scroll natively. The phone menu and the swipeable season cards keep their own scrolling (`data-lenis-prevent`).

## Things still to confirm

The site has been the team's official website since December 2026. The checklist for the team, with how
to fix each one, is in [`docs/MARKETING.md`](docs/MARKETING.md#5-facts-to-confirm). The background:

- **Budget totals:** the proposal's line items add up to NT$11,650,000 (NT$3,650,000 without team travel), but the proposal states NT$11,570,000 / NT$3,570,000. The site shows the sums of the line items. Fix the line item that's off in `data.js`.
- **Ranking line:** the Results section says the team's overall ability was "at our peak" among the world's top 100 (the team's own statement). The old "No.1 in Taiwan" claim was removed: Statbotics' 2026 EPA ranking places 8806 around 706th of 3,724, with several Taiwan teams ahead.
- **2026 results** (Shanghai: Regional Finalist + Industrial Design; Haliç, Istanbul: Excellence in Engineering; Marmara, Istanbul: Industrial Design) were verified in October 2026 against copies of FRC Events / The Blue Alliance data. The 2026 card shows a stat panel because there is no 2026 photo yet — set `img` on the 2026 entry once you have one. The 2026 雙北盃 off-season Industrial Design Award was only partly verified and is not shown.
- **Sponsors:** public FRC records list only the school, so `SPONSORS` holds the partners shown in the team's own 2025 materials (AMD removed — it sponsored events, not the team). The hero says "Our partners include …"; replace the list with the team's full 2026 sponsor list.
- **2026 team exchanges** are not in `EXCHANGES` yet.
- **Sponsor levels and fundraising** (`LEVELS`, `FUNDRAISING`) are drafts: the amounts are a suggestion and `raised` is 0 until the team fills it in.
- **Paying directly** (`PAYMENT`) is an empty placeholder: the team and its teacher decide whose account receives the money, which payment service to use and who issues receipts.
- **E-mail, Facebook page and proposal PDF** (`SITE.email`, `SITE.facebook`, `SITE.proposalUrl`) are still empty or a placeholder.
- Photos and sponsor names are taken from the team's own proposal.

## Also in this repository

| Path | What it is |
|---|---|
| `results/` | **Results & awards**: every season with its regionals, awards, off-season results, links to the official records (FRC Events, The Blue Alliance) and its videos; where the team has played; the goals. Drawn from `data.js` (see *Search engines and link previews*). |
| `outreach/` | **Outreach & exchanges**: every STEAM outreach event, team exchange (team numbers link to The Blue Alliance), press feature and hosted event, with dates. |
| `videos/` | **Videos**: every entry in `VIDEOS`, newest first. Hidden from search engines and from the site's links until there is a video. |
| `sponsor/` | **The one-page sponsor sheet**: results, benefits, levels, budget, contact and a QR code on one A4 page, built from `data.js`, bilingual, with a *Print / Save as PDF* button. Linked from the contact block. |
| `404.html` | **Page not found**, with the black cat waving, for any broken link (served by Cloudflare, see *Deploy*). |
| `account/`, `worker/` | **Team sign-in** and the Worker behind `/api/` (see *Team sign-in*). A **Team sign-in** button at the top left of every top bar (home, shop, content pages; the icon alone on phones) and the footers lead there. |
| `privacy/` | **Privacy & cookies**: what the site collects, why, for how long, the visitor's rights, and a switch that turns Google Analytics off in their browser. Linked from every footer. |
| `docs/MARKETING.md` | **The marketing team's guide** to running the site without code. |
| `tools/seo/` | The sitemap, `robots.txt` and head-tag generator (see *Search engines and link previews*). |
| `shop/` | **8806 Supply**, the team shop: catalog, product pages and a bag. There is no payment: *Send order* copies the order and opens an Instagram chat with the team. Products are in `assets/js/shop-data.js`, the product images are drawn by `tools/merch/`. Linked from the home page's sponsor section (*06.1 Supply*). |
| `y2k/` | **The Y2K edition**, a complete restyle of the same pages (home, shop, Results, Outreach and Videos) as a pastel desktop of windows, with a black cat as its pixel helper (`assets/js/cat.js`). It is the site's style easter egg, see below. |
| `m/` | **Member cards** for NFC pin cards and QR codes: `m/?u=<id>` shows a member's nickname, role, socials and (if they turn it on) workshop status, in one of five styles, with a button back to the main site; `m/make.html` is the card maker, where a signed-in member saves their own card. Unlisted: only the member's own account page links there. See [`m/README.md`](m/README.md). |
| `merch/` | **Production files** for the team's machines: vinyl cutter (HTV and decals), heat-transfer paper sheets, laser DXFs and a CNC sign. See [`merch/README.md`](merch/README.md). |
| `tools/merch/` | The shop's product mockups and the generator of the production files. |
| `docs/ROADMAP.md` | The shared back system: what is built (one login, the workshop status feed, member cards people make themselves) and what waits (orders without copy and paste). |

### The Y2K easter egg

The crest at the top of the home page is drawn as *Detail A*, an annotation, not a button, but most
people click a logo like that, and on desktop the two arrowheads on the circle around the mouse point
the way to it: one click re-plots it (the callout reads *Easter egg*) and a short boot
screen with a black cat says *You found the easter egg!* before it opens the Y2K edition (*Cancel* stays
on the main site). Keyboards also have the Konami code (↑ ↑ ↓ ↓ ← → ← → B A) on every
main page. The choice is remembered (localStorage `style-8806`): the home page, the shop, the Results,
Outreach and Videos pages and the team sign-in then open their Y2K versions, keeping the address's `#…` (from a Chinese page,
in Chinese: the Y2K edition has one address for both languages and takes `?lang=zh`). The cat's
window or *Exit Y2K* in the menu bar switch back to the same page on the main site, in the language the Y2K
edition is showing (`/zh/…` for Chinese), and `?style=main`
skips the redirect for one visit. The cat can be swapped for other pixel art: see
[`assets/img/mascot/README.md`](assets/img/mascot/README.md).

The Y2K edition is a fork with its own HTML, CSS and JS. It has everything the main home page has except
the hero gearbox (*Detail B* belongs to the drawing set, and its arrows point at the door into this
edition) and the right-hand rail (the desktop has no rail):

- **Shared with the main site:** the videos, the *Latest* list, the sponsor levels, the fundraising bar
  and the payment details are read from the main `assets/js/data.js` and worked out by its `derived.js`.
  The video player (`videos.js`) and the click gears (`gears.js`) are the main site's too.
- **Its own copy:** seasons (with each event's checked record: rank, W-L-T, alliance), outreach,
  exchanges, press, sponsors, budget and parts are in `y2k/assets/js/data.js`, and the page text is in
  its own HTML. Edits to the main copies have to be ported.
- **Pages:** `y2k/assets/js/content.js` draws the season windows, the outreach, exchange and press logs
  and the video cards for both the Y2K home (`main.js`) and `y2k/results/`, `y2k/outreach/` and
  `y2k/videos/` (`page.js`). Like the rest of the edition, these pages are `noindex` and out of the
  sitemap. They carry the Google tag, so visits to them are counted.
- **Team sign-in:** `y2k/account/` is the main sign-in page's script (`account/account.js`) in a Y2K
  window, with a **Team sign-in** button in the menu bar of every Y2K page. Like `account/`, it has no
  Google tag.

The footer of every page credits the site to *cat & Claude*.

## Credits

- [three.js](https://threejs.org) (MIT).
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 by Kazuhiko Arase (MIT), for the member card QR codes.
- Geist, Geist Mono, Press Start 2P, VT323 and Noto Sans TC (SIL Open Font License), outlined in the merch files.
- [Lenis](https://github.com/darkroomengineering/lenis) 1.3.26 by darkroom.engineering (MIT), for desktop smooth scrolling.
- World map dots generated from Natural Earth 110m land via [world-atlas](https://github.com/topojson/world-atlas).
- *FIRST*® and *FIRST*® Robotics Competition are registered trademarks of *FIRST*®, which is not affiliated with this site.
