# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

The official website of FRC Team 8806, OLPDL (Our Lady of Providence High School, New Taipei City):
- **Repo:** `catfem/8806web`.
- **Live:** https://8806web.ctze.workers.dev/, a Cloudflare Worker named `8806web`. It became the team's
  official site in December 2026.
- **Stack:** static and bilingual (English / Traditional Chinese), plus one small Worker (`worker/`)
  for team sign-in. There is **no build step, no package.json and no test suite**: plain HTML, CSS
  and browser ES modules, with vendored three.js r169, Lenis 1.3.26 and qrcode-generator.
- **Docs:** `README.md` describes every feature's behaviour in detail. `docs/MARKETING.md` is the guide
  for the non-coding marketing team. `docs/ROADMAP.md` covers what is built of the shared back system and what still waits.
- **Credit:** every footer credits the site to *cat & Claude*.

## Commands

```bash
python3 -m http.server 8000          # serve the repo root; ES modules don't work from file://
npx wrangler dev                     # serve as Cloudflare does (404.html handling, .html-less URLs), :8787
npx wrangler deploy --dry-run        # check wrangler.jsonc without publishing
# Team sign-in locally: put WORKSHOP_KEY=<key> in .dev.vars (gitignored), run `npx wrangler dev`, and
# point a local FCguestsys server's System → Team website at http://127.0.0.1:8787 with the same key.
node tools/seo/build.mjs             # rewrite sitemap.xml, robots.txt and the generated <head> blocks
node tools/merch/render.cjs          # re-render shop product images (needs the server on :8806 + Playwright)
python3 tools/merch/production/make.py && node tools/merch/production/export.cjs   # merch/ machine files
```

There is no linter or test runner; checking is done in a real browser (see *Verifying changes*).

**Deploy:**
- Cloudflare Workers Builds publishes `main` about a minute after a merge.
- `wrangler.jsonc`: the whole repo is the asset directory, and `not_found_handling: "404-page"` serves
  `404.html`.
- `.assetsignore` keeps config files off the site.
- Cloudflare drops `.html` from addresses.
- Builds of other branches always fail. That is known and needs no fix.
- The secret `WORKSHOP_KEY` is set in Cloudflare (Settings → Variables and Secrets), never in the repo;
  it is the key shown in the workshop's admin panel (System → Team website).

## Architecture

**Pages and their entry modules.** Each page is a hand-written HTML file with its own inline head
script and one entry module:

| Page | Entry |
|---|---|
| `index.html` | `assets/js/main.js` (+ `egg.js`, the Y2K easter egg) |
| `shop/index.html`, `product.html`, `bag.html` | `assets/js/shop.js` (+ `egg.js`) |
| `sponsor/index.html` (printable A4 sheet) | `sponsor/sheet.js`, `sheet.css` |
| `results/`, `outreach/`, `videos/` (content pages) | `assets/js/page.js` (+ `content.js`, `videos.js`, `page.css`) |
| `privacy/index.html`, `404.html` | inline `<script type="module">` |
| `account/index.html` (team sign-in, no analytics) | `account/account.js`, `account.css` |
| `m/` (member cards, unlisted, no analytics) | `m/js/page.js`, `m/js/make.js` (see `m/README.md`) |
| `zh/` (Chinese copies, generated) | the same entries as their English pages |
| `y2k/` (alternate edition) | `y2k/assets/js/main.js` (home), `shop.js`, `page.js` (`y2k/results/`, `outreach/`, `videos/`), `account-page.js` (`y2k/account/`, which runs `account/account.js`) |

**Content → derived → pages.**
- `assets/js/data.js` holds all team content: `SITE`, `SEASONS`, `BUDGET`, `PARTS`, `LEVELS`,
  `FUNDRAISING`, `PAYMENT`, `NEWS`, `GOALS`, `CALENDAR`, `PLACES`, `EXCHANGES`, `OUTREACH`, `MEDIA`, `VIDEOS` and `SPONSORS`.
  Text fields are `{ en, zh }`.
- `assets/js/derived.js` computes what several consumers share: award and season counts, sponsor
  levels, fundraising progress, the latest items, and draft filtering (`PREVIEW` and `shows()` via
  `?draft`). It must stay DOM-free, because `tools/seo/build.mjs` imports it in Node.
- `assets/js/content.js` renders the content pages (and the video cards) as bilingual HTML strings
  (English inline, `data-zh`), DOM-free like `derived.js`. `build.mjs` writes its output into the
  static HTML; `page.js` redraws it in the browser. `VIDEO_LIST` / `HAS_VIDEOS` keep entries with a valid
  YouTube ID; the date is optional (undated videos get no `VideoObject`). With no videos, the Videos page is `noindex`, left out of the sitemap,
  and its links (`data-page-link="videos"`) are hidden. `videos.js` swaps in a `youtube-nocookie.com`
  player only when a card is pressed.
- `shop-data.js` is the shop's catalog. Its images are drawn by `tools/merch/`.
- Counts in the copy are computed from these files. The static `<title>` and meta description in
  `index.html` (and their `data-zh` / `data-zh-content`) are the exception: edit them by hand, matching
  `META` in `main.js`.

**Team sign-in (`worker/`, `account/`).** Accounts live on the workshop's check-in server
(catfem/FCguestsys), never here. `worker/index.js` sends `/api/*` to one Durable Object, the hub
(`worker/hub.js`, SQLite storage); every other address is a static file. The workshop server dials
`wss://<site>/api/hub/link` and keeps it open, signed with an HMAC of the time made with
`WORKSHOP_KEY` (each signature works once, `seen`). The hub relays the page's calls over that link
(login, me, calendar, visits, password, username, absence, card, messages, mycard) and keeps only: session
hashes (`__Host-session` holds a random token; the hub stores its SHA-256, the account number and
`session_version`, 30 days), wrong-password counts per hashed address (10 minutes), and the opt-in
member-card statuses (`/api/status?u=<id>`, deleted whenever the link drops), and a copy of the published
member cards (`profiles`) and their photos (`photos`, by hash), which the workshop server sends over the
link and which stay while it is down (`/api/card?u=<id>`, `/api/card/photo?h=<hash>`). With no link, every
call answers 503 `workshop_offline` and `account/` says sign-in isn't available right now (there is
no Cloudflare 530: the Worker itself is always up). `account/account.js` shows what the app's student
mode shows (home, hours, calendar with *I can't come*, messages) plus *Account* (username, password,
member card: make or edit it, a physical card and its fee, delete it). Members make their card in
`m/make.html` while signed in (*Save my card*, `POST /api/mycard`, live at once; mentors can take it down
in the check-in system); `m/?u=<id>` reads `m/members.js` first, then the hub. A **Team sign-in**
button sits right after the brand in every top bar (`.nav__signin`, `.pg-top__signin`; the icon alone
on phones). The Y2K edition's `y2k/account/` runs the same
`account.js` (`<html data-edition="y2k">`: the language switches on the spot and the view is drawn
again, *home* is `/y2k/`) with `account.css` under its own layer, `y2k/assets/css/account.css`.

**Generated blocks: don't hand-edit.** `tools/seo/build.mjs` overwrites:
- the `<!-- seo:start -->`…`<!-- seo:end -->` block in page heads;
- the `<!-- tag:start -->`…`<!-- tag:end -->` block (Google tag + Tag Manager), on the pages listed in
  `TAG_PAGES`;
- the Tag Manager `<noscript>` right after `<body>`;
- the `<!-- content:start -->`…`<!-- content:end -->` block on the content pages, plus their
  `BreadcrumbList` (and `VideoObject`s) JSON-LD;
- the sponsor sheet's headline (`<h1 id="title">` in `sponsor/index.html`), from the counts in `data.js`;
- `sitemap.xml` and `robots.txt`;
- **the whole `zh/` folder**: a Chinese copy of every page in `PAGES` (`tools/seo/zh.mjs`: `data-zh`
  swapped into the markup, `lang="zh-Hant"`, its own seo block, relative addresses moved one folder down;
  links between mirrored pages stay inside `zh/`).

Re-run it after editing any page's HTML (or `data-zh`) and after changing `data.js`, or `zh/` goes stale.
Change `SITE.url`, `SITE.ga` or `SITE.gtm`, then re-run it. The tags must stay in the static HTML,
because Search Console verification reads the HTML. The tag block's first line honours the privacy
page's opt-out (`localStorage` `analytics` = `off` sets `ga-disable-G-…`).

**The head boot script** is inlined in each page (`index.html` around line 160). Before first paint it:
- redirects to `y2k/` if `localStorage` `style-8806` is `y2k`, unless the URL has `?style=main`;
- swaps `no-js` for `js`, and adds `mo` unless reduced motion is on;
- adds `rail-auto` if `localStorage` `rail` is `auto`;
- adds `is-boot` on a fresh desktop load;
- reads the language from the address (`/zh/…` pages have `<html lang="zh-Hant">`) and sets `data-lang`;
- redirects to the other language's address (`location.replace`) for a `?lang=zh|en` link (the parameter
  stays in the URL), else the saved `localStorage` `lang`, else, on English pages only, a Chinese browser;
- (the Y2K redirect above drops `/zh` and adds `?lang=zh`: Y2K has one address for both languages);
- defines `loadCJKFont()`.

Every hidden starting state in `motion.css` hangs off `html.mo`. A 3 s backstop removes `mo` unless
`motion.js` sets `window.__motionReady`. If `motion.js` runs later, `lateStart()` adds `mo` back with
`mo-late`: what has reached the screen gets `.is-in` (and `.is-late`, so its strip doesn't sweep) at once,
the rest reveals as usual, and the crest's opening plot is skipped. On a 4× slower computer the home page
used to come close to 3 s, or pass it, and then lost every scroll reveal. The home and shop pages
`modulepreload` their entry module's imports: keep those lists in step with the imports.

**i18n (`assets/js/i18n.js`).**
- **Language is the address:** English at the path, Chinese at `/zh/` + the same path (Google wants a
  URL per language and reads the language from the HTML). The site assumes it is served from the domain
  root.
- **Static markup:** English goes inline, Chinese in `data-zh` (also `data-zh-aria`, `data-zh-alt`,
  `data-zh-placeholder`, and `data-zh-content` on `<meta>`; `<title data-zh>`). `build.mjs` bakes them
  into `zh/`, so text the scripts overwrite should still carry a static `data-zh` fallback.
- **Two depths:** each page runs at `/x/` and `/zh/x/`, so JS builds asset URLs from `import.meta.url`
  (`new URL('../img/', import.meta.url)`), never relative to the page; relative links between pages are fine.
- **JS-rendered text:** use `t({ en, zh })` or `UI(en, zh)`, and render it inside `onLang(fn)`. The
  callback runs immediately and again on every language switch.
- `initLang()` wires the nav toggle: `switchLang()` saves `lang` and opens `langUrl()`, the same page at
  the other address. Only `404.html` (one address) passes `{ inPlace: true }` and swaps text in place.
- **Every visible string needs both languages.** Chinese uses Noto Sans TC, loaded only when needed.

**Motion (`assets/js/motion.js`).**
- `REDUCED` is a live `MediaQueryList`. Animated code must respect it and react when it changes while
  the page is open.
- `EASE` / `EASE_CSS` are the shared curves.
- In-page links go through `goTo()`: an eased glide that updates the hash and moves focus.
- Lenis smooth scrolling is loaded only on desktops with a fine pointer and no reduced motion.
- `three` and `lenis` resolve through the import map in `index.html`.

**Home page subsystems.**
- `main.js` renders the data-driven sections, the pledge builder and cart, the budget chart, and the
  right rail (`initRail`).
- `cad.js` draws the engineering-drawing layer: `initZones()`, `balloon()` and `sheetRef()`.
- `gears.js` has `initHeroGears()` (the hero gearbox) and `initTapGears()` (click gears, also used by
  the shop).
- `scene.js` and `robot-model.js` are the 3D robot viewer. It is lazy-loaded when `#robot` nears the
  viewport, and the robot is generated in code. `sponsor-panel.js` draws the sponsor panel.
- `egg.js` is the Y2K easter egg: click the hero crest or enter the Konami code.
- `cat.js` is the pixel black-cat mascot (swappable, see `assets/img/mascot/README.md`).
- `nav.js` is the menu and progress bar.
- CSS is split into `main.css` (page), `cad.css` (drawing layer and rail), `motion.css` and
  `shop.css`, each with its tokens on `:root`.

**`y2k/` is a fork, not a theme.** It has its own HTML, CSS and JS. Changes to the main site do not reach
it unless they are ported.
- **Its own `data.js`:** no `ga`, `gtm` or `url`; it has `checked`, and its `SEASONS` carry each event's
  checked record (`events`: rank, W-L-T, alliance, venue). The main `SEASONS` is a simpler summary of the
  same facts; both give the same counts.
- **Shared from `assets/js`:** `shop-data`, `cat`, `robot-model`, `worldmap-data`, plus (since the port
  in December 2026) the main `data.js` for `LEVELS`, `FUNDRAISING`, `PAYMENT`; `derived.js` for drafts,
  levels and `latest()`; `content.js` for `VIDEO_LIST` / `HAS_VIDEOS`; `videos.js`; and `gears.js` for
  `initTapGears`.
- **`y2k/assets/js/content.js`** draws the season windows, logs and video cards for both the Y2K home and
  `page.js`. Re-render in `onLang` with `t()` / `UI()`, not `data-zh`: `applyLang` swaps `data-zh` before
  the listeners run.
- **Redirects:** the main home, shop, content and sign-in pages send `style-8806=y2k` visitors to the Y2K version;
  `helper.js` `mainUrl()` maps any `y2k/…` path back for *Exit Y2K* (under `/zh` while Y2K shows Chinese).
- **Not ported on purpose:** the hero gearbox (drawing-set only; its arrows point at the Y2K door) and
  the right rail.

### `gears.js` internals (hero gearbox, *Detail B*)

- **Look:** grey linework only. `LINE` is `rgb(168,170,177)`, `PITCH` `rgb(110,113,121)`, `MARK`
  `rgb(134,137,145)` and `FILL` `rgb(18,19,22)`. The reveal circle has no colour and no glow.
- **Gears:**
  - `TEETH` = [20, 24, 30, 36, 44, 52] and `PINIONS` = [12, 14, 16]. The driver at the crest has 44
    teeth.
  - `layoutTrain()` places 8–15 shafts, as `clamp(round(W*H/65000))`.
  - Compound pinions: at most 3, only on gears with 30 or more teeth, and only in planes below 2.
  - The layout is seeded, so it is stable.
- **Meshing:**
  - Pitch radius is z·m/2, and the centre distance is (zA+zB)·m/2.
  - Child angle = k·φ + c, with k_c = −(z_p/z_c)·k_p.
  - c_c = −q·c_p + θ(1+q) + π + π/z_c, where q = z_p/z_c.
  - A compound pinion shares its gear's shaft and k, one plane in front. Gears are drawn back to front.
- **Performance:** nothing is redrawn while the gears turn (December 2026: the earlier per-frame canvas
  ran at about 20 fps at 4× CPU; this runs at 60).
  - Each gear size is pre-rendered once into a sprite (at idle). Each gear is its own `<canvas>` layer
    (`.hero__gear`, `will-change: transform`) holding a copy, made the first time it shows; its centre mark
    is a separate, static element. A frame only writes transforms (and opacity, and `--r` while the circle
    pulses), and only what changed.
  - `.hero__gears` is a box just big enough for the circle, moved by a CSS transform snapped to device
    pixels; `.hero__gears-train` moves back by the same amount, so gears keep hero coordinates.
    `.hero__body` has `overflow: clip`, so the box can't push the page sideways when the circle is near the
    right edge or the window is narrow (it did, by up to 191 px, before December 2026).
  - The circle and its radial fade are a CSS `mask-image` on `.hero__gears-win` (radius `--r`); the dashed
    outline and the leader are an SVG outside the mask. Off gears are `display: none` (not `visibility`,
    which a child could override while the box is hidden).
  - dpr is capped at 2.
  - The rAF loop runs only while something shows or moves, so an idle page draws 0 frames.
  - The scroll listener returns before reading `scrollY` while the hero is off screen: reading it forced
    a style and layout pass in every scroll event (774 ms over a 4× CPU wheel scroll).
- **Desktop only:** `initHeroGears()` returns at once on `(hover: none)`, so phones and tablets get no
  gearbox and no listeners.
  - The user asked for this (December 2026): on real phones the earlier touch scroll reveal still
    lagged, even after the sprite and 1.5× dpr work in PR #20.
  - Don't bring gears back to phones.
  - The small tap gears (`initTapGears`) still run on phones.
- **Input:**
  - Mouse: the circle follows the pointer. Moving sideways drives the gears, a click pulses them,
    scrolling turns them.
  - A tap on a hover-capable touch screen (a touch laptop) uncovers them for a moment.
- **Label:** the "Detail B · Gearbox" callout label is a DOM span, `.hero__gears-tag`. It goes in a
  corner that avoids the hero's text boxes, and is dropped if no corner is clear.
- **Easter-egg hint:** `hint()` places two arrowheads (`.hero__gears-hint`) just inside the ring on the
  side facing the crest.
  - They are a DOM element at `z-index: 1`, above the text, because a canvas drawing there was hidden
    behind the headline.
  - A thin `--bg` stroke parts them from the letters.
  - They nudge toward the crest for 4.8 s after the circle appears, then rest.
  - They fade as the circle reaches the crest, and hide outside the hero.
- **Reduced motion:** the gears stand still and the loop stops once the circle settles.
- **Debugging:** `?gears=all` draws the whole gearbox.

### Right rail (≥1440 px)

- **Calm:** `is-calm` is set by an IntersectionObserver on `#hero-title`, and dims the rail to 0.32
  while the hero headline shows.
- **Auto-hide:** `html.rail-auto` hides the list until the column is hovered.
- **Keyboard:** hover and keyboard focus reveal it. Use `:has(:focus-visible)`, not `:focus-within`,
  so a mouse click doesn't keep it open.
- **Specificity:** the calm rule is scoped to `.js:not(.rail-auto)` so it can't override auto-hide.

## Rules this project follows

- **Facts:** don't invent or "fix" team facts: results, budget, sponsors, contacts or levels.
  - The marketing team fills them in. Open items are in `docs/MARKETING.md` §5 and in README *Things
    still to confirm*.
  - Unconfirmed content uses `draft: true`. It is hidden on the live site and shown with `?draft`.
- **Privacy:** update `privacy/index.html` (both languages) before the site collects or stores anything
  new.
  - A new `localStorage` key goes in its *Kept in your browser only* list.
  - The page promises at most 14 months of data retention. Its *Google signals* row says signals is on;
    remove the row if signals is turned off.
- **No personal data on the site:** sign-in is relayed to the workshop server (see *Team sign-in*); the
  hub keeps no hours, messages or passwords, and no names apart from the member cards people publish
  themselves. Anything new it keeps needs the privacy page first.
  The shop and pledges still have no backend: orders and pledges are sent by copying text into
  an Instagram chat. Payments can only be a link to a payment service's own page or bank details
  (`PAYMENT`, a draft placeholder); Stripe doesn't open accounts in Taiwan. `docs/ROADMAP.md` records the planned shared back system with the team's other
  app (a separate repo).
- **Member cards (`m/`):** no nav item or button leads to them (only a member's own account page links
  to their own card). They carry no analytics, and neither does `account/`.
- **No merch drops** for now.
- **Accessibility and motion:**
  - Text contrast is ≥ 4.5:1 on every surface, and no text is under 11 px.
  - Nothing moves for more than 5 s without a way to stop it.
  - The drawing layer is decorative: `aria-hidden`, no pointer events, never focusable.
  - Money is never animated. The hero headline, sub-copy and buttons are never animated either.
- **Look:**
  - One cobalt accent (`--accent #2a6df4`, `--accent-text #6aa5ff`) on charcoal (`--bg #121316`).
  - Greys for geometry. No glows, no shadows, no blur, no rounded corners (the crest disc is the
    exception).
  - The user has asked for robust and professional, "not the modern AI web-template look".
- **Copy:** plain and natural, not AI-sounding, in both languages.
- **Docs:** when a feature changes, update its description in `README.md`, and update
  `docs/MARKETING.md` if the marketing team's steps change.
- **Debug URLs:**
  - `?lang=zh|en` (now redirects to the `/zh/` or English address)
  - `?draft`
  - `?gears=all`
  - `?style=main` (skip the Y2K redirect once)
- **SEO:** `y2k/` stays `noindex` and out of the sitemap (an easter egg). Every important page needs a
  plain `<a href>` from another page. Content that should be found goes into static HTML (a generated
  block), not only JS. The user follows Google's Search Central guides (no llms.txt, no keyword meta).
  The names people search for (FRC 8806, OLPDL, 崇光機器人隊, 崇光機器人社, 8806機器人, 崇光高中, 崇光女中) go in
  titles, descriptions, footers and `alternateName` in `build.mjs`; the user confirmed them (December 2026).
- **Search icon and site name:** Google reads both from the home page only.
  - The site name is the `WebSite` `name`. The host stays the last `alternateName`, so Google's fallback is
    the address, not the parent domain's name: for `workers.dev`, that name is "Cloudflare".
  - Every page links `favicon-32` (and `-64`), `-192` and `apple-touch-icon`. `favicon.ico` (16/32/48) sits
    at the root. All are made from `logo-640.webp`. Keep their addresses stable.

## Workflow with this user

- **Language:** the user writes in English or Chinese, often voice-typed. Read requests for intent, not
  literally.
- **Branches and PRs:**
  - Work on the session's assigned `claude/…` branch. It has been `claude/happy-faraday-5p33jz`.
  - Open a PR only when asked.
  - The user lets Claude merge its own PRs, and merging deploys. Still ask "open the PR and merge it?"
    before each one, in its own paragraph.
  - After a merge, check the live site.
  - If the branch's PR has merged, restart the branch from `main` (fast-forward).
  - Never force-push or rewrite shared history.
- **GitHub:** use `gh api` REST; GraphQL (`gh pr …`) is refused in these sessions. Create PRs with
  `gh api repos/catfem/8806web/pulls -f …`.
- **Commit and PR footers:** end commits and PR bodies with the attribution lines the session's system
  reminder gives. No model identifiers in commits or PRs.
- **PR bodies:** a *What this changes* section, then *Checks* (short nested bullets).
- **Final reports:** say what was verified and how, and what couldn't be checked.

## Verifying changes

- **Playwright:**
  - Chromium is preinstalled in cloud sessions. Use
    `require(process.env.PW_PATH || 'playwright')` with `PW_PATH=$(npm root -g)/playwright`, and don't
    install another copy.
  - Serve with `python3 -m http.server 8806 --bind 127.0.0.1`.
- **Sweep:** every public page at 390 and 1440 px (320 and 360 px for narrow-phone bugs), both
  languages. Check for console errors, failed requests and horizontal overflow.
- **Software GL:**
  - The 3D scene stalls for 1–2.5 s, so run one browser at a time.
  - Full-page screenshots can repeat content; take per-section shots.
- **Touch scrolling:**
  - Simulate it with CDP `Input.dispatchTouchEvent` drags; `synthesizeScrollGesture` doesn't scroll.
  - For performance, combine CDP `Emulation.setCPUThrottlingRate` (4×) with per-rAF frame timing on an
    emulated Pixel 7.
- **Analytics tests:** intercept `/g/collect` and answer locally with 204, so tests don't pollute the
  team's numbers.
- **Font swap / CLS:**
  - The fallback faces at the top of `main.css` keep text from moving when the web fonts arrive.
    Re-measure them if a web font, a weight or the hero copy changes.
  - This container has Inter installed, which hides the swap. Hide it with a fontconfig file
    (`<selectfont><rejectfont>` with a family pattern for Inter) passed as `FONTCONFIG_FILE`. Reject
    Liberation Sans the same way to test DejaVu Sans, or add a `<dir>` holding Roboto to test Android.
  - Compare heights with Google's font files blocked vs loaded, and measure layout shift with
    `fonts.gstatic.com` delayed about 1.5 s. Lighthouse's fast trace gets the fonts before first paint,
    so it shows CLS 0 either way.
- **Session quirks:**
  - The safety check blocks inline Python heredocs, and `eval` of downloaded code. Write scripts as
    files in the scratchpad.
  - The scratchpad is wiped when a session restarts.

## History and current state (December 2026)

- **Style history:**
  1. A dark "blueprint" style.
  2. The CAD drawing set with plotter motion. The baseline is commit `c72ce28` (PR #6).
  3. Experiments: a "Studio" product page, a tech-studio restyle and a pastel / dark Y2K desktop.
  4. The user had the main site restored to the drawing set and moved Y2K to `y2k/` as an easter egg.
     The Y2K helper was first a pixel character, Hex; the user replaced it with an original black cat.
     The egg says "You found the easter egg!".
- **Recent PRs** (all merged and live):
  - #16 Google tag + Tag Manager
  - #17 privacy page, footer cookie line and Analytics switch
  - #18 official site (concept notice dropped; `SITE.shopPreview` line kept)
  - #19 hero gearbox, click gears and quieter rail
  - #20 phone performance, and scroll uncovers the gears on touch
  - #21 hint arrows pointing to the crest, and this file
  - #22 the hero gearbox removed from phones and tablets
  - #23 privacy page discloses Google signals; `PAYMENT` placeholder (draft)
  - #24 content pages `results/`, `outreach/`, `videos/` for search engines; `VIDEOS` filled with the
    17 videos on the team's channel @OLPDL (dates from its public feed; the two 2022 videos are undated);
    soft-404 `noindex` on unknown shop items
  - #25 the Y2K edition got everything since the fork (its own Results, Outreach and Videos pages, the
    home's videos, Latest list, level/fundraising/pay drafts, sponsor sheet button, YouTube link and
    click gears). The user asked for it after #24 ("port every new stuff to Y2K").
  - #26 PageSpeed fixes (December 2026). Size-matched fallback fonts stop the font-swap layout shift
    (mobile CLS 0.13), and the home footer's "Results & awards" link no longer shares its name with
    the nav's in-page "Results". Not done: srcset for photos (no score weight; LCP is the hero text),
    critical CSS (no build step), the plotter's `stroke-dashoffset` draw-in (can't be composited
    without changing the look), and Google's own tag JS.
  - #27 (another session) clips the hero gearbox canvas so it can't widen the page.
  - #28 SEO (branch `claude/seo-chinese-pages`, at the user's request). Real Chinese pages at `/zh/`
    instead of `?lang=zh` (JS-only Chinese, a JS canonical), static canonical and hreflang, and the team's
    English and Chinese names in titles, descriptions, footers and structured data.
  - #29 animation on the computer (December 2026). The user said the gearbox's spinning and the scroll
    pop-ins were "losing" (lagging, or missing) on the desktop site. The gearbox now turns GPU layers
    instead of redrawing a canvas, its scroll listener no longer forces layout off the hero, the pop-ins
    come back when the scripts arrive after the 3 s backstop, and module preloads start motion sooner.
    The user also said it was not about phones: the gearbox stays desktop only. Also: the shop's product
    grid no longer widens phone pages by 1px (its overhang is clipped at ≤760 px, where the column has no
    side rules).
  - #30 team sign-in (December 2026, with catfem/FCguestsys#38). The user asked for the account plan
    built with both systems combined: one account, usernames and passwords people choose, a personal page
    showing what the app shows, and a page saying sign-in isn't available when the workshop is off. Built
    as `worker/` + `account/` (see *Team sign-in*); member cards got their workshop status.
  - #31 a **Team sign-in** button at the top left of every top bar (the user asked for the sign-in to
    have "its own section", a button on the left of the top bar).
  - #32 "Sync Y2K": the team sign-in ported to the Y2K edition (`y2k/account/`, the menu bar button,
    the footers, the main sign-in page's Y2K redirect). No analytics on either sign-in page.
  - Member cards people make themselves (December 2026, with catfem/FCguestsys). The user asked for
    cards students make and put in the system themselves, and for the admin panel to list who needs a
    physical card, which has a fee. Their choices: live straight away (mentors can take one down),
    several kinds each with its own fee, no payment tracking, photo uploads allowed.
  - #33 search icon and site name (December 2026). The user said Google showed "Cloudflare" and no icon
    above the site's results. The markup was already right (since 4 December); Google hadn't taken it up,
    and its favicon service held nothing for the host (it holds Cloudflare's logo for `workers.dev`).
    Added `favicon.ico` (it was the 404 page), a 192 px icon and the host as the last `alternateName`. The
    lasting fix is a domain of the team's own (`docs/MARKETING.md` §8).
- **Analytics:**
  - The IDs are GA4 `G-W8XPVTTJ2S` and GTM `GTM-WQPPKD6N`. The user said to keep this container, not
    `GTM-NDW5M25J`. The container holds only the GA tag.
  - Verified live on 2026-12-05:
    - Each public page sends exactly one `page_view`, and Google answers 204.
    - Scrolling sends `scroll`.
    - The opt-out sends nothing and sets no cookies.
    - `m/` sends nothing.
  - GA's consent signals show as inactive. That's expected: the site has no consent banner, because
    Taiwan's PDPA Art. 8 requires notice, not a banner.
- **Google signals is on** in the GA property, and the user chose to keep it (2026-12-05).
  - Every page view also hits `stats.g.doubleclick.net`.
  - The privacy page's "no Google advertising features" promise was removed, and its *Google signals*
    row now discloses it, with the My Ad Center opt-out.
  - Setting `allow_google_signals: false` in the page code did not stop the hit. The switch is in GA:
    Admin → Data collection.
- **Other open items:**
  - Search Console: the sitemap is waiting for Google's check.
  - The facts list in `docs/MARKETING.md` §5.
  - The 2026 New Taipei Rookie Cup (新生盃, 31 Oct–1 Nov 2026) result the user once mentioned is not
    in the current `data.js`. Confirm the facts with the user before adding it.
