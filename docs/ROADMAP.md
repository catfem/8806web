# Roadmap: the back system

**Built (December 2026):** one login, the workshop status feed and member cards people make
themselves (§2, §3 and §4). They are not a separate
back system: accounts stay on the workshop's check-in server (catfem/FCguestsys), which keeps a
WebSocket open to this site's Worker (`worker/hub.js`); see README *Team sign-in*. §1 still waits.

The rest of this site is static: plain HTML, CSS and JavaScript, no build step. A few things need a
server, and they are **not built yet on purpose**. The plan is one **back system shared by this site and
the team's other site** (a second repository), built together, with **one login** for both. This page
records what that system has to do for this site, and where this site will plug into it, so whoever
builds it (people or an agent working across both repositories) can start from here.

The only sign-in is team members' (`account/`), with their workshop account; nobody makes an account on
this site.

## 1. Orders without copy and paste (the Instagram problem)

**Today.** The shop's bag (`shop/bag.html`) has no checkout. *Send order* copies a text summary of the
bag and opens an Instagram chat with `@frc_team_8806` (`https://ig.me/m/…`), and the buyer pastes it in.
The team confirms the total and payment in the chat.

**The problem.** That hand-off is fragile:

* Instagram can't pre-fill a chat message from a link, so the buyer always has to paste.
* Many buyers arrive from Instagram itself, inside its in-app browser, where copying to the clipboard
  and opening another Instagram screen often fail or lose the page.
* Instagram doesn't let people copy a link from a post caption or a story, so the shop's address is
  hard to pass on too.

**The fix (back system).** Save the order on the server and hand the buyer a **short order code**:

1. *Send order* posts the bag to the back system: `POST /orders` with the lines (product id, variant,
   quantity), the delivery choice and an optional name. The server prices it itself from the catalog;
   it never trusts prices sent by the browser.
2. The server answers with a code such as `8806-K7Q2` and a link to an order page (`/o/K7Q2`) that the
   buyer can reopen and the team can read.
3. The bag shows the code large, with *Copy* and *Open Instagram*. A buyer whose copy fails only has
   to type eight characters, or send a screenshot.
4. The team sees every order in one list (behind the shared login), marks it paid, made, collected.

Keep today's copy-and-paste flow as the fallback when the server doesn't answer. No payment is taken
on the site in this plan; that would be a separate decision.

**Where it plugs in.** `initBag()` and `orderMessage()` in `assets/js/shop.js` (and the same in
`y2k/assets/js/shop.js`, the Y2K edition); the catalog is in `assets/js/shop-data.js`; the Instagram
handle is `SITE.instagram` in `assets/js/data.js`.

## 2. Workshop status on the member cards (built)

**Built.** `STATUS_API` is `/api/status`. The workshop sends the status of members who turned it on in
their account; everyone else gets 404, and every card gets 503 while the workshop is offline. The
original plan follows.

**Today.** Each member card (`m/?u=<id>`) has a *Workshop status* panel that says live check-ins are
coming soon. The contract is already written, in `m/js/status.js` and `m/README.md`:

```
GET {STATUS_API}?u=<member id>
→ { "state": "in" | "out", "since": "<ISO time>", "lastIn"?: "<ISO time>", "hours"?: <number>, "task"?: "<text>" }
```

Anything else, or no answer within 4 s, shows the placeholder. To switch it on, set `STATUS_API` in
`m/js/status.js` to the back system's address (it must allow this site's origin with CORS).

**For the back system.** The check-in records come from the team's check-in system (to be supplied).
The status endpoint should return only what a stranger who taps a badge may see: in or out, since when,
and the optional total hours and current task. It should be **opt-in per member**, show nothing for a
member who hasn't opted in, and never return check-in history or location.

## 3. Member cards from the back system (built)

**Built,** with two changes the user asked for: cards go live without approval (a mentor can take one
down), and members can ask for a physical card of a kind the mentors offer, each with its fee (shown
only, payments are not recorded). The workshop server keeps the cards; the hub keeps a copy of the
published ones and their photos (`GET /api/card?u=<id>`). See `m/README.md`. The original plan follows.

**Before.** Cards are entries in `m/members.js`. A member fills in the card maker (`m/make.html`), copies
the entry and sends it to an admin, who pastes it into `members.js` and publishes the site.

**Later.** With the shared login, a member edits their own card and an admin approves it, with no copy and
paste:

* `GET /members/<id>` returns the same shape as an entry in `members.js`, so `m/js/render.js` doesn't
  change. The page tries the server first and falls back to `members.js`.
* The maker saves a draft to the server and submits it for approval, instead of *Copy entry*.
* Photos upload to the server (square, resized there) instead of going in `m/avatars/`.
* **The card links must not change.** Tags already written hold `…/m/?u=<id>` (or `CARD_BASE` +
  `?u=<id>`, see `m/members.js`), and a locked tag can never be rewritten. Keep that address working.

## 4. One login (built)

**Built,** differently from the plan below: the login is the workshop server's, relayed by this site's
Worker (no separate back system and no hosted services). The sign-in page is in this repository
(`account/`); the site keeps only hashed session tokens. The original plan follows.

One login for this site and the team's other site, run by the back system. Not yet: no accounts, no
passwords and no sign-up form on this site until then.

* **Needs a login:** editing your own member card, the team's order list, approving cards, anything
  admin.
* **Never needs a login:** the public site, the shop and its bag, viewing a member card, the Y2K
  edition.
* The static pages should only ever hold a session from the back system (a cookie on its domain or a
  short-lived token). The login itself happens on the back system's pages, not in this repository.
* Members are students, many under 18: collect as little as possible, and keep what the public can see
  on a card under each member's control.

## Integration points in this repository

| Setting | File | Today |
|---|---|---|
| `STATUS_API` | `m/js/status.js` | `/api/status` (the hub) |
| `CARD_BASE` | `m/members.js` | empty: the card link is wherever `m/` is served |
| `MEMBERS` | `m/members.js` | five demo cards |
| `SITE.instagram`, `SITE.email` | `assets/js/data.js` | order hand-off and contact links |
| *Send order* | `assets/js/shop.js`, `y2k/assets/js/shop.js` | copy the order, open the Instagram chat |
