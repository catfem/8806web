# Running the website: a guide for the marketing team

This guide is for whoever keeps the website up to date. **You don't need to know how to code.** Almost
everything you will change is text and numbers in one file, `assets/js/data.js`, and you can edit it in
your web browser on GitHub.

The site: **https://8806web.ctze.workers.dev/**, in Chinese **https://8806web.ctze.workers.dev/zh/** (every
page has its Chinese copy at the same address under `/zh/`).

Contents

1. [How the site works, in one minute](#1-how-the-site-works-in-one-minute)
2. [Make a change on GitHub](#2-make-a-change-on-github)
3. [The rules of `data.js`](#3-the-rules-of-datajs)
4. [Drafts: prepare now, publish later](#4-drafts-prepare-now-publish-later)
5. [Facts to confirm](#5-facts-to-confirm)
6. [Every month](#6-every-month)
7. [The sponsor sheet](#7-the-sponsor-sheet)
8. [Getting found on Google](#8-getting-found-on-google)
9. [Visitor numbers](#9-visitor-numbers)
10. [Where things are](#10-where-things-are)
11. [If something breaks](#11-if-something-breaks)

---

## 1. How the site works, in one minute

* The website is a folder of files in this GitHub repository. There is no database and no admin page.
* **Cloudflare** watches the `main` branch. About a minute after something changes on `main`, the live
  site is updated by itself.
* The facts (results, budget, sponsors, outreach events, news, contact details) live in
  **`assets/js/data.js`**. The pages read that file, so one edit there updates the home page, the counts
  in the headline, the sponsor sheet, the Results, Outreach and Videos pages and the search-engine data
  together.
* The page text (headlines, paragraphs) lives in `index.html`. Each piece of text has its English inside
  the tag and its Chinese in a `data-zh="…"` attribute right next to it. Change both. The Chinese pages
  under `zh/` are copies made from these files by `node tools/seo/build.mjs`: never edit `zh/`, and ask
  whoever maintains the code (or Claude Code) to run the script after a text change.

## 2. Make a change on GitHub

You need a GitHub account with access to this repository (ask the person who looks after it).

1. Open the repository on github.com and click your way to the file, for example `assets` → `js` →
   `data.js`.
2. Click the **pencil** icon (*Edit this file*) at the top right of the file.
3. Make your change. **Ctrl + F** (⌘ + F on a Mac) finds text in the file.
4. Click **Commit changes…** (green button).
5. Write a short message that says what you changed, e.g. *Add March outreach event*.
6. Choose **Create a new branch for this commit and start a pull request**, then **Propose changes**, then
   **Create pull request**.
7. Ask a second person to look at the pull request (the *Files changed* tab shows exactly what changed in
   red and green). When it looks right, they click **Merge pull request**.
8. Wait a minute or two, then open the live site and check your change. Refresh with **Ctrl + Shift + R**
   so the browser doesn't show an old copy.

> **Why a pull request and not a direct edit?** A second pair of eyes catches typos, and if something
> goes wrong the whole change can be undone with one button (see [If something breaks](#11-if-something-breaks)).

## 3. The rules of `data.js`

`data.js` is a JavaScript file, so it is a little strict. Copy an entry that already works and change the
words inside it; don't type the structure from scratch.

An outreach event looks like this:

```js
  { date: '2026-06-06', t: { en: 'Outreach booth in Kaohsiung', zh: '高雄擺攤推廣' } },
```

* **Text goes between straight quotes** `'…'`. Don't paste from Word or LINE without checking: they turn
  quotes into curly ones (`‘ ’ “ ”`) that break the file.
* If your English text needs an apostrophe, write it as `’` (a curly one, inside the straight quotes) or
  as `\'`: `'We\'re ready'` or `'We’re ready'`.
* **Every entry ends with a comma** `,` after its closing `}`.
* Use the **English comma and colon** in the code (`,` `:`). Chinese full-width ones (`，` `：`) are fine
  *inside* the quotes, never outside them.
* **Dates** are `'YYYY-MM-DD'`, e.g. `'2026-03-21'`.
* **Money and counts** are plain numbers without quotes and without commas: `150000` or `150_000` (the
  underscore is allowed and easier to read). Never `150,000`.
* **Every text has both languages**: `{ en: '…', zh: '…' }`.
* Lines starting with `//` are notes for people; the site ignores them. Read them: they explain each part.

If the page goes blank or a section disappears after your change, a comma or a quote is almost always
the reason. Compare your line with the one above it, or undo the change (section 11).

## 4. Drafts: prepare now, publish later

Some parts of the site are **drafts**: they have `draft: true` and are **hidden on the live site**. To see
them, add **`?draft`** to the address:

* Home page with drafts: https://8806web.ctze.workers.dev/?draft
* Sponsor sheet with drafts: https://8806web.ctze.workers.dev/sponsor/?draft
* Both in Chinese: `…/zh/?draft`, `…/zh/sponsor/?draft`

Drafts are marked with a yellow **Draft · preview only** stamp so nobody mistakes them for the real thing.
To publish a draft, delete the `draft: true,` line (or change it to `draft: false,`). Only publish when
the team has agreed on the content.

| Draft | What it shows | Before publishing |
|---|---|---|
| `LEVELS` | Sponsor levels (Supporter, Bronze, Silver, Gold, Title partner) under *What your brand gets*, the level a pledge reaches in the pledge builder, and the levels table on the sponsor sheet | **The amounts and benefits are only a suggestion from the website build.** Agree them with the team leaders and the teacher, then edit `from:` (the NT$ amount where each level starts), the names and the benefits. |
| `FUNDRAISING` | A *raised so far* bar in the sponsor section and on the sponsor sheet | Fill in `raised` (NT$ received or promised so far, in-kind gifts at their value) and `updated` (today's date). `goal` is empty (`null`) to use the budget's build total (NT$3,650,000); put a number there to use another goal. |
| `PAYMENT` | A *Pay directly* box under the pledge builder: a button to an online payment page, the bank details for a transfer (with a copy button) and what to do after paying. The privacy page shows a matching *Paying us directly* section at the same time | **Ask the teacher first:** whose account receives the money (the school's, or another), who issues the receipt, and whether the gift can be deducted from tax. Then fill in what's confirmed: `online.url` and `online.by` (Stripe doesn't work in Taiwan; ECPay or NewebPay make a payment link without any code), the `bank` fields and `receipt`. Anything left empty is hidden once published. Read the privacy page's *Paying us directly* section and check it's true. |
| A season in `SEASONS` | Results that aren't confirmed yet | Check them on [The Blue Alliance](https://www.thebluealliance.com/team/8806) or FRC Events first. |

## 5. Facts to confirm

The site is the team's **official website** (since December 2026). It was first built from the team's
2025 sponsorship proposal and public records, so these are the things only the team can confirm. Work
through them: until they're fixed, the official site shows the old or missing information.

| ✓ | What | Where | What to do |
|---|---|---|---|
| ☐ | **Budget totals don't match the proposal.** The line items add up to NT$11,650,000 (NT$3,650,000 without travel), but the proposal says NT$11,570,000 / NT$3,570,000 | `BUDGET` in `data.js` | Find the line that is NT$80,000 off and fix it. The site adds up the lines itself. |
| ☐ | **Team e-mail** | `SITE.email` | Add the team's address. It switches on the e-mail buttons. |
| ☐ | **Facebook** is a search link, not the team's page | `SITE.facebook` | Paste the Facebook page's address. |
| ☐ | **Sponsorship proposal PDF** | `SITE.proposalUrl` | Upload the PDF into `assets/` (on GitHub: *Add file → Upload files*), then set e.g. `'assets/proposal-2027.pdf'`. A download button appears. |
| ☐ | **2026 sponsors** (the list is from 2025 materials) | `SPONSORS` | Replace with the current list. It appears on the home page, the sponsor sheet and in Google's data. |
| ☐ | **2026 photo** for the results | `SEASONS`, the 2026 entry, `img: ''` | Upload a photo (about 1200 px wide, `.webp` or `.jpg`) into `assets/img/` and put its file name in `img`. |
| ☐ | **2026 team exchanges** | `EXCHANGES` | Add them (copy an existing line). |
| ☐ | **Number of students** (45) | `SITE.students` **and** the text in `index.html` (search it for `45`) | Change both. |
| ☐ | **Sponsor levels** | `LEVELS` | See section 4. |
| ☐ | **Fundraising progress** | `FUNDRAISING` | See section 4. |
| ☐ | **Paying directly** (online payment and bank transfer) | `PAYMENT` | See section 4. |
| ✓ | **Visitor numbers** | `SITE.ga`, `SITE.gtm` | Done: Google Analytics `G-W8XPVTTJ2S`, with Google Tag Manager `GTM-WQPPKD6N` for other tags (section 9). |
| ☐ | **Google Search Console** | — | Verify the site and submit the sitemap (section 8). |
| ☐ | **Privacy page** | `privacy/index.html` | Read it and check it describes what the team really does, above all what happens to the pledge and order messages people send (section 9). |
| ☐ | **Students' permission** | — | Names and photos are personal data. Before a student's name, photo or member card goes on the site, have their written OK, and a parent's for students under 18. |
| ✓ | **Official site** | — | Done (December 2026): the "Concept site … not an official team page" notice is gone. |
| ☐ | **Shop preview line** ("Products, prices and materials are proposals until the team confirms them") | `SITE.shopPreview` | When the team opens the shop with real products and prices, set it to `false`. |

## 6. Every month

A site that hasn't changed in months looks like a team that has stopped. Fifteen minutes a month is
enough:

* **Add one news item** to `NEWS` in `data.js`: a result, a build milestone, a new sponsor, a visit. The
  newest three show in the *Latest* row at the top of the home page. Outreach events and press coverage
  appear there by themselves, so don't add those twice.

  ```js
  export const NEWS = [
    { date: '2027-01-12', link: '#robot', t: { en: 'Our 2027 robot drives for the first time', zh: '2027 賽季機器人首次試車' } },
    { date: '2026-10-26', link: 'shop/', t: { en: '8806 Supply, our team shop, is online', zh: '隊伍商店 8806 Supply 正式上線' } },
  ];
  ```

  `link` is optional: a section of the home page (`'#results'`, `'#robot'`, `'#impact'`, `'#sponsor'`), a
  page (`'shop/'`, `'sponsor/'`) or a full address (`'https://www.instagram.com/p/…'`).
* **Add outreach events** to `OUTREACH` and **press** to `MEDIA` as they happen.
* **Add videos** to `VIDEOS` when the team posts one on YouTube (match videos, the robot reveal, a
  season recap). Copy the 11 characters after `v=` in the video's address (or after `youtu.be/`):

  ```js
  export const VIDEOS = [
    { youtube: 'AbCdEfGhIjK', date: '2027-03-08', season: 2027,
      t: { en: '2027 robot reveal', zh: '2027 賽季機器人發表' },
      about: { en: 'Our new robot, from first sketch to first drive.', zh: '從草圖到第一次試車。' } },
  ];
  ```

  `date` is the day it went up on YouTube (shown under the video on YouTube). Google needs it to list the
  video in its video results; if you leave it out, the video still shows on the site. `season` (optional)
  also shows it under that season on the Results page and on the home page; `about` is optional. The
  list already holds the 17 videos on the team's channel, [@OLPDL](https://www.youtube.com/@OLPDL). Two
  2022 videos (`fv_MepHtQ2U`, `AGJoyd1iKHI`) still need their date: open them on YouTube and add it.
  If a video won't play on the site ("This video is unavailable" in the player, often because of the
  music), add `embed: false` to it: its card then opens the video on YouTube.
* **Refresh the search-engine copy.** The Results, Outreach and Videos pages always show the latest
  `data.js` to visitors. The copy that search engines read first is written by
  `node tools/seo/build.mjs` (it also rewrites the Chinese copies under `zh/`), so ask whoever maintains
  the code (or Claude Code) to run it after a month of edits.
* **Update the fundraising bar** (`raised` and `updated` in `FUNDRAISING`) when money comes in.
* **Look at the numbers** in Google Analytics (section 9): which pages people read, and where they came
  from. If a post brought many visits, do more like it.
* **Post the link.** Put the site in the Instagram bio, and link it when you post results. Use
  `…/zh/` (or `…/zh/results/` and so on) for Chinese-speaking readers.

## 7. The sponsor sheet

**https://8806web.ctze.workers.dev/sponsor/** is the whole pitch on one A4 page: results, what sponsors
get, levels (once published), where the money goes, contact details and a QR code to the site. It is
built from `data.js`, so it is always as up to date as the website. The home page links to it from the
contact block (*One-page sponsor sheet*).

* **To make a PDF** for an e-mail: open the sheet, press **Print / Save as PDF**, choose **Save as PDF**,
  paper **A4**, margins **None**. Do it in Chinese with the 中文 button first, or open `…/zh/sponsor/`.
* **To print** for a meeting or a booth: the same button, on a real printer.
* Never send a sheet with the yellow **Draft** stamp on it: that version contains figures the team hasn't
  agreed yet.

## 8. Getting found on Google

The site already does the technical part: every page has an English address and a Chinese one (`/zh/…`)
with the Chinese text in the page itself, so Google can show the Chinese page to people who search in
Chinese. Titles, descriptions and footers name the team the way people search for it (FRC 8806, OLPDL,
崇光機器人隊, 崇光機器人社, 8806機器人, 崇光高中, 崇光女中), the team's name, other names, school, awards and social
links are written as structured data (what Google uses for its information panel), and there is a list of
every page at
[`/sitemap.xml`](https://8806web.ctze.workers.dev/sitemap.xml). What's left needs a person:

1. **Tell Google the site exists.** Go to [Google Search Console](https://search.google.com/search-console),
   *Add property* → **URL prefix** → `https://8806web.ctze.workers.dev/` → *Continue*.
2. **Verify.** Every page already carries the team's Google Analytics and Tag Manager code, so nothing
   has to be added to the site. Under *Other verification methods*, choose **Google Analytics** → *Verify*
   (for a Google account that can *edit* the Analytics property `G-W8XPVTTJ2S`), or **Google Tag
   Manager** → *Verify* (for an account that can *Publish* in container `GTM-WQPPKD6N`). If both fail,
   use *HTML tag*: copy the `<meta name="google-site-verification" …>` line and add it to the `<head>`
   of `index.html` (anywhere above the `<!-- seo:start` line), merge, wait two minutes, *Verify*.
3. In Search Console, open **Sitemaps**, type `sitemap.xml` and click *Submit*.
4. Do the same at [Bing Webmaster Tools](https://www.bing.com/webmasters) (it can import the Google
   setup in one click). Bing also feeds other search engines.
5. **Get linked.** Search engines trust a site that others link to. Ask for a link from the school's
   website, sponsors' websites ("teams we support"), The Blue Alliance team page (the team's *website*
   field) and FRC Events, and put it in every Instagram and Facebook bio and the YouTube channel's links.
   Use the same name everywhere (*FRC 8806 崇光機器人隊 OLPDL*), so Google can tell they are one team. A
   Chinese-language link (the school's site, a news story) can point straight at `/zh/`.
6. **Ask for the important pages.** In Search Console, paste the address in the search bar at the top
   (*URL inspection*) and press **Request indexing**, for the home page, `/results/` and `/outreach/`
   (and `/videos/` once it has videos), and their Chinese copies `/zh/`, `/zh/results/`, `/zh/outreach/`. Once per page is enough; asking again doesn't speed it up, and
   neither does submitting an unchanged sitemap again.
7. Give it time: Google says new pages usually take at least a few days, and a new site a few weeks to
   appear for "FRC 8806" or "崇光機器人隊". To check, search `site:8806web.ctze.workers.dev` on Google. Search Console's
   *Performance* page then shows what people searched for to find the site.

**The name and icon above the result.** Google shows a site name and a small icon above each result.
The site tells Google both: the name *FRC Team 8806* and the team's crest. Until Google picks them up, it
may show *Cloudflare* and a plain globe instead, because the address ends in `workers.dev`, which belongs
to Cloudflare. To hurry it along, inspect the home page in Search Console (step 6) and press **Request
indexing**. It can still take a few weeks. If Google still can't settle on the name, it shows the site's
address instead of *Cloudflare*. A domain of the team's own (below) ends the problem for good.

**What helps most is real content and real links.** The Results and Outreach pages put every season,
award, outreach event and exchange in plain text, with links to the official records. Keep them complete
and correct, add photos with the season, add videos, and link to the pages (not only the home page) when
you post about a result or an event.

**A real domain later.** `8806web.ctze.workers.dev` works, but a short domain of the team's own (for
example `frc8806.org`) is easier to remember and better for search. When the team gets one:

1. In Cloudflare, add the domain to the Worker *8806web* (**Workers & Pages → 8806web → Settings →
   Domains & Routes → Add → Custom domain**).
2. Change `url` in `SITE` (in `data.js`) to the new address, ending with `/`.
3. Ask whoever maintains the code (or Claude Code) to run `node tools/seo/build.mjs` and merge the
   result. It rewrites the sitemap and the search data in every page for the new address.
4. Add the new address in Search Console and submit its sitemap again.

The old address keeps working.

**Link previews** (the picture and title you see when you paste the link in LINE, Instagram, Facebook or
Discord) come from `assets/img/og-image.jpg` (1200 × 630). Replace that file to change the picture.

## 9. Visitor numbers

Visits are counted by **Google Analytics** (measurement ID `G-W8XPVTTJ2S`, `SITE.ga` in `data.js`),
through the Google tag. The team's **Google Tag Manager** container `GTM-WQPPKD6N` (`SITE.gtm`) is there
too, for any other tags. Both are in every public page: the home page, the shop, the sponsor sheet, the
*page not found* page and the Y2K edition. The member cards are left out on purpose: they are the
students' own pages.

* **See the numbers** at [analytics.google.com](https://analytics.google.com), in the property whose
  measurement ID is `G-W8XPVTTJ2S`. *Reports → Realtime* shows people on the site right now: open the
  site on your phone and you should appear within a minute.
* **What it tells you:** visits, the pages people read, where they came from (Instagram, Google, a QR
  code…), which countries, and phone versus computer. Visits to the *page not found* page (its title
  is *Page not found*) show which broken links people are following.
* **Adding tags** (a Meta pixel, an event when someone presses *Send via Instagram*…) happens in
  [Tag Manager](https://tagmanager.google.com), not in the site's code. Remember to press *Submit* →
  *Publish* there. The container also knows `G-W8XPVTTJ2S`; that's fine, Google sends each visit once.
* **Privacy and cookies:** every page's footer says the site counts visits with Google Analytics
  cookies and links to the **privacy page** ([`/privacy/`](https://8806web.ctze.workers.dev/privacy/),
  `privacy/index.html`). It tells visitors who runs the site, what is collected, why, for how long and
  how to switch it off (a switch on that page stops Analytics in their browser). Taiwan's Personal Data
  Protection Act (Article 8) and Google Analytics' terms both require this notice, and Analytics asked
  you to confirm it exists. Keep it true:
  * **Before** adding a tag in Tag Manager (a Meta pixel…) or linking Google Ads, update the privacy page.
  * *Google signals* is on (Admin → Data collection), and the privacy page says so in its *Google
    signals* row. If you turn it off, ask for that row to be removed.
  * Keep Analytics' *data retention* at 14 months or less: the page promises at most 14 months.
  * Analytics' *consent settings* page shows the consent signals as inactive. That is expected: the
    site has no consent banner (Taiwanese law asks for notice, not a banner) and uses no Google Ads.
    Leave those settings alone.
* **Changing an ID:** put the new `G-…` ID in `SITE.ga` or the new `GTM-…` ID in `SITE.gtm` (or `''` to
  switch it off), then ask whoever maintains the code (or Claude Code) to run `node tools/seo/build.mjs`
  and merge the result. The script writes the code into every page.

## 10. Where things are

| To change | Edit |
|---|---|
| Results, awards, seasons | `SEASONS` in `assets/js/data.js` |
| Budget and the parts sponsors can fund | `BUDGET`, `PARTS` in `data.js` |
| Sponsor levels, fundraising bar, news | `LEVELS`, `FUNDRAISING`, `NEWS` in `data.js` |
| Outreach events, exchanges, press | `OUTREACH`, `EXCHANGES`, `MEDIA` in `data.js` |
| Videos | `VIDEOS` in `data.js` |
| The Results, Outreach and Videos pages | their text comes from `data.js`; headings in `assets/js/content.js` |
| Sponsors' names | `SPONSORS` in `data.js` |
| Instagram, YouTube, e-mail, Facebook, proposal PDF, site address | `SITE` in `data.js` |
| Season calendar ("right now: …") | `CALENDAR` in `data.js` |
| Headlines and paragraphs on the home page | `index.html` (English inside the tag, Chinese in `data-zh`) |
| Shop products and prices | `assets/js/shop-data.js` |
| The sponsor sheet's benefit texts | `sponsor/index.html` |
| The *page not found* page (the black cat) | `404.html` |
| The privacy page | `privacy/index.html` |
| Photos | `assets/img/` (upload; keep them under about 300 KB) |
| Member cards | `m/members.js`, see `m/README.md` |
| The Y2K edition (the easter egg) | Videos, news, sponsor levels, the fundraising bar and payment details come from `data.js` by themselves. Its seasons, outreach, exchanges, press, sponsors, budget and page text are its own copy in `y2k/` (`y2k/assets/js/data.js`, `y2k/index.html`), so a change there has to be copied over. It's an easter egg, so it can wait. |

## 11. If something breaks

* **Undo a change:** open the merged pull request on GitHub and click **Revert**, then merge the pull
  request it creates. The site goes back to how it was a minute later.
* **A section is empty or the page is blank:** almost always a missing comma or quote in `data.js` (see
  section 3). Reverting is the quickest fix; then try the change again more carefully.
* **The change doesn't show:** wait two minutes and refresh with Ctrl + Shift + R. Check that the pull
  request was merged into `main`, not just opened.
* **Still stuck:** ask the person who looks after the code, or open Claude Code on this repository and
  describe what you wanted to change.
