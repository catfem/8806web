# Member cards (`m/`)

Every team member can have a **pin card**: an NFC tag (in a badge, a keyring or a printed card) and a
QR code that open the member's page, `m/?u=<id>`. The page shows their nickname, name, role, a short
bio, their socials (Instagram, LINE, Discord and more) and, if they turn it on, whether they are in the
workshop.
People who tap the card can open each link, copy a handle, **save the member as a contact** (vCard),
share the page or show its QR code.

The pages are **unlisted**: only a member's own account page (`account/`) links to their card, and
they carry `noindex`. Members make their own cards while signed in (see [Making a card](#making-a-card));
`members.js` holds cards made by hand and the demo cards.

| File | What it is |
|---|---|
| `index.html` | The card page: `m/?u=<id>` (`?lang=zh` or `?lang=en` to force a language) |
| `make.html` | The **card maker**: a form with a live preview that writes everything below |
| `members.js` | Cards made by hand and the demo cards, plus `CARD_BASE` |
| `js/render.js` | The card markup, the styles list, the link types, the vCard |
| `js/status.js` | The workshop status, from the check-in system through `/api/status` |
| `js/qr.js` | QR codes (uses the vendored `assets/vendor/qrcode`, MIT) |
| `js/files.js` | Print and cut files: card face SVG, 58 mm pin SVG, laser DXF, QR SVG |
| `css/card.css` | The five card styles |
| `avatars/` | Member photos (optional) |

## Styles

Each member picks one. It colours the whole page, not just the card.

| `style` | Look |
|---|---|
| `drawing` | The main site: dark drawing sheet, hairline rules, blue accent |
| `y2k` | A window from the Y2K edition: candy title bar, bevels, pixel and LCD type |
| `blueprint` | White linework on cobalt, centre marks and a title block |
| `pit` | Hazard tape, heavy wide type, safety yellow |
| `card` | A cream collectible card in team navy with a foil ring and the crest watermark |

The five demo cards show one style each: `m/?u=demo`, `demo-y2k`, `demo-blueprint`, `demo-pit` and
`demo-card`. Their links go to the team's own accounts. Delete them once real cards are in.

## Making a card

**Signed in (the usual way).** A member signs in on the team sign-in page (`account/`), opens
*Account → Your member card → Make my member card*, fills in the maker and presses **Save my card**
(section 06). Signed out, the maker links to `account/?next=card`, which comes back to the maker after
signing in; the team app's *Make my card* opens the same address. The card is live at once at `m/?u=<id>`; there is no review, but a mentor can take a card
down in the check-in system's admin panel (*Member cards*). The ID is chosen once and never changes,
because tags hold it. IDs already in `members.js` and IDs starting with `demo` are refused. A photo can
be uploaded with it: the maker cuts it square to 512 px as a JPEG, and the server checks and re-encodes
it. The card is stored on the workshop server; this site's hub (`worker/hub.js`) keeps a copy of every
published card and photo, so cards still open while the workshop server is off. `m/?u=<id>` reads
`members.js` first, then `GET /api/card?u=<id>` (the photo from `/api/card/photo?h=<hash>`).

In the same place the member can ask for a **physical card**: one of the kinds the mentors offer (each
with its fee, set in the admin panel), or *I don't need one*. Mentors see the list in the admin panel
and mark each card made, then handed over. Fees are only shown; payments are not recorded.

**By hand (no account).**

1. **The member** opens `m/make.html` (on a phone or a computer), fills in the form and checks the
   preview. The draft stays on that device. Under *Publish and make*, they copy or download the
   **entry** and send it to an admin.
2. **An admin** pastes the entry into `MEMBERS` in `members.js`, gives it a card number (`no`) if the
   team numbers its cards, and publishes the site. A photo goes in `m/avatars/` (square, at least
   400 × 400, `.webp`, `.png` or `.jpg`, lower-case file name), and the entry's `avatar` is
   `'avatars/<file>'`.
3. **The NFC tag** gets the card link (the maker shows it):
   * Android: open `m/make.html` in Chrome, load the card (*Edit a published card*), press *Write to
     an NFC tag* and hold the tag to the back of the phone (Web NFC).
   * iPhone or any other phone: the **NFC Tools** app → *Write* → *Add a record* → *URL* → paste the
     link → *Write*.
   * Use **NTAG213** (144 bytes) or **NTAG215** tags; a 25 mm round sticker fits behind a 58 mm badge
     or in the pocket of the laser-cut card. Test with a second phone. Lock the tag only once it works:
     a locked tag can never be changed.
4. **The files** for the card come from the same page: the QR code (SVG, PNG), a card face SVG, a pin
   face SVG and a laser DXF. See [Print and cut files](#print-and-cut-files).

To change a card later, load it in the maker (*Edit a published card*), edit, and send the new entry.
The link (and so the tag) stays the same.

### Before writing real tags: `CARD_BASE`

`CARD_BASE` in `members.js` is the address written to tags and QR codes, ending in `/m/`, e.g.
`https://frc8806.github.io/m/`. While it is empty, the maker uses the address it was opened from, which
is fine on the live site but wrong on a computer (`localhost`) or a preview link; the maker warns about
both. Set it once the site's final address is known, so tags keep working if the site moves (keep
`m/` at the same path, or redirect it).

## The entry

Only `id` and `nickname` are required. Text can be one string, or `{ en, zh }` for the two languages.

```js
{
  id: 'bolt',                 // the link: m/?u=bolt (a–z, 0–9 and -, 2–32 characters)
  no: 12,                     // card number, shown as M-012
  nickname: 'Bolt',
  name: { en: 'Alex Chen', zh: '陳小明' },
  pronouns: 'she/her',
  role: { en: 'Mechanical · Driver', zh: '機構組 · 操作手' },
  since: 2024,
  bio: { en: 'I build swerve modules.', zh: '我負責做 swerve 模組。' },
  style: 'pit',
  avatar: 'monogram',         // monogram | cat | crest | 'avatars/bolt.webp'
  links: [
    { type: 'instagram', value: 'bolt.8806' },
    { type: 'line', value: 'bolt_8806' },
    { type: 'discord', value: 'bolt.8806' },
    { type: 'web', value: 'https://example.com', label: 'Portfolio' },
  ],
  more: [{ label: { en: 'Favourite part', zh: '最喜歡的零件' }, value: 'Swerve module' }],
},
```

Link types: `instagram`, `threads`, `line`, `discord`, `github`, `x`, `facebook`, `youtube`, `tiktok`,
`email`, `phone`, `web`. A handle can be typed with or without `@`, or pasted as the profile address.

* **LINE**: a LINE ID opens LINE's add-friend screen only if the member turns on *Allow others to add
  me by ID* in LINE's privacy settings. A LINE add-friend link (`https://line.me/ti/p/…`) always works.
* **Discord** usernames have no public profile page, so they show a *Copy* button. A numeric Discord
  user ID opens the profile.

### Safety

* Everything in `members.js` is **public**: anyone can read it, card or no card. Members should only
  add what they are happy to share with a stranger who taps their badge. Under-18 members should not
  add a phone number, a home address or their school class.
* The page never puts a member's text into the page as HTML, and every link is rebuilt from a checked
  handle or a parsed `http(s)` address, so an entry cannot inject markup or a `javascript:` link.
* The card maker sends nothing anywhere unless the member is signed in and presses *Save my card*.
  The draft is kept in that browser's local storage.
* A self-made card is public too, and the hub keeps a copy until the member deletes it, a mentor takes
  it down or the account is turned off (see the privacy page).

## Workshop status

The card has a *Workshop status* panel: whether the member is in the workshop now, since when, and their
hours this season. It comes from the team's check-in system (catfem/FCguestsys), whose server keeps a
link open to this site (`worker/hub.js`). It is off for everyone until the member turns it on in their
account (`account/`, *Account → Your member card*), once they have a card ID (chosen when they make
their card, or given by a mentor in the check-in system; the same `<id>` as `m/?u=<id>`). The card asks `GET /api/status?u=<id>` (`STATUS_API` in
`js/status.js`) and gets:

```json
{ "state": "in", "since": "2026-12-04T16:40:00+08:00", "lastIn": "2026-12-03T16:35:00+08:00", "hours": 128 }
```

`state` is `in` or `out`; `since` is when that state began; `lastIn`, `hours` and `task` are optional (the
check-in system doesn't send `task`). A member who didn't turn it on gets 404, and every card gets 503
while the check-in server is offline; then, as for any error or no answer in 4 s, the panel says "Not
shown right now". The maker previews all three states (*Status: hidden / In / Out*).

## Print and cut files

All sizes are in millimetres. Text in the SVGs is live text in the card's fonts (Archivo, Inter,
JetBrains Mono, Syne): install them from Google Fonts, or convert the text to outlines
(Illustrator: *Type → Create Outlines*) before sending a file to a printer.

| File | Size | For |
|---|---|---|
| `<id>-card-face.svg` | 89.6 × 58 (CR80 85.6 × 54 trim, R3.18 corners, 2 mm bleed) | A PVC card printer or a print shop. Keep text 3 mm inside the trim. |
| `<id>-pin-58mm.svg` | 70 mm circle | A 58 mm button maker: cut on the 70 mm circle; the face is the middle 58 mm. NFC sticker on the back. |
| `<id>-card-laser.dxf` | 85.6 × 54 card, R12 DXF, mm | Laser cutter or CNC. See the layers below. |
| `<id>-qr.svg` / `.png` | 25 mm / 20 px per module | Anywhere else: stickers, posters, the back of a card. |

Laser DXF layers (drawn from the front, origin bottom-left):

| Layer | Colour | Operation |
|---|---|---|
| `CUT` | red | Cut through (3 mm birch ply or acrylic) |
| `CUT_KEYRING_HOLE` | magenta | Optional 5 mm hole |
| `ENGRAVE_QR` | blue | Fill-engrave on **light** stock (the modules come out dark) |
| `ENGRAVE_QR_INVERSE` | cyan | Fill-engrave on **dark** stock, even-odd fill (engraves round the modules) |
| `ENGRAVE_TEXT` | green | Nickname, role, card number (DXF text: check the font) |
| `NFC_POCKET` | orange | 25.5 mm pocket, 0.6 mm deep, cut from the **back** (mirror it when the card is flipped) |
| `NOTES` | grey | Notes beside the part; do not cut |

Use only one of the two QR layers. Always test-scan an engraved QR before running a batch: a QR
needs strong contrast, so engrave light stock deep enough to darken, or use painted or two-colour acrylic.

The team-wide merch artwork (tees, caps, stickers, keychains) is in [`../merch/`](../merch/).
