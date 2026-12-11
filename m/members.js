// Member cards: one entry per team member. A tap on a member's NFC pin card (or a scan of its QR code)
// opens m/?u=<id>, which shows the entry below in the style the member picked.
//
// Most cards are no longer here: members make their own in m/make.html while signed in, and the card
// lives on the workshop server (the page asks /api/card?u=<id>; see m/README.md). This list is for cards
// made by hand, and the demo cards:
//   1. The member fills in m/make.html (not linked from the site) and copies the entry it writes.
//   2. Someone with access to this repository pastes the entry into MEMBERS below and publishes.
//   3. The card maker writes the link to the NFC tag and exports the QR code and the print/laser files.
// An ID used here can't be taken by a self-made card.
//
// Everything here is public (it ships with the site). Only add what a member is happy to show anyone who
// taps their card. Text can be one string, or { en, zh } for the two languages.

// The address written to NFC tags and QR codes, ending in /m/. Empty: the address the page is served
// from (fine for a preview, but set it before writing real tags so they keep working).
export const CARD_BASE = '';

// Entry format (only id and nickname are required):
// {
//   id: 'bolt',                       // the link: m/?u=bolt (a–z, 0–9 and -, 2–32 characters)
//   no: 1,                            // card number, shown as M-001 (optional)
//   nickname: 'Bolt',
//   name: { en: 'Alex Chen', zh: '陳小明' },
//   pronouns: 'she/her',              // optional
//   role: { en: 'Mechanical · Driver', zh: '機構組 · 操作手' },
//   since: 2024,                      // the season they joined
//   bio: { en: '…', zh: '…' },
//   style: 'drawing',                 // drawing | y2k | blueprint | pit | card (see STYLES in js/render.js)
//   avatar: 'monogram',               // monogram | hex | crest | a photo path in m/avatars/
//   links: [{ type: 'instagram', value: 'handle' }, …],   // types: see LINKS in js/render.js
//   more: [{ label: { en: 'Favourite part', zh: '最喜歡的零件' }, value: 'Swerve module' }],
// }
//
// The workshop status (in the workshop or not, hours this season) is not stored here: it will come from
// the team's check-in system (js/status.js).

export const MEMBERS = [
  {
    id: 'demo',
    no: 1,
    demo: true,
    nickname: 'Bolt',
    name: { en: 'Demo Member', zh: '示範成員' },
    role: { en: 'Mechanical · Driver', zh: '機構組 · 操作手' },
    since: 2024,
    bio: { en: 'This is a demo card. Tap a teammate’s pin to swap socials at events.', zh: '這是示範卡。在比賽現場嗶一下隊友的徽章，就能交換聯絡方式。' },
    style: 'drawing',
    avatar: 'monogram',
    links: [
      { type: 'instagram', value: 'frc_team_8806' },
      { type: 'discord', value: 'olpdl.demo' },
      { type: 'github', value: 'FRC8806' },
    ],
    more: [
      { label: { en: 'Favourite part', zh: '最喜歡的零件' }, value: { en: 'Swerve module', zh: 'Swerve 模組' } },
      { label: { en: 'Ask me about', zh: '可以問我' }, value: { en: 'Driving practice', zh: '操作練習' } },
    ],
  },
  {
    id: 'demo-y2k',
    no: 2,
    demo: true,
    nickname: 'Cat',
    name: { en: 'Demo Member', zh: '示範成員' },
    role: { en: 'Desktop helper', zh: '桌面小幫手' },
    since: 2026,
    bio: { en: 'I supervise from the parts bin. Swap socials with me on the Y2K card style.', zh: '我在零件箱裡監工。這是 Y2K 風格的成員卡。' },
    style: 'y2k',
    avatar: 'cat',
    links: [
      { type: 'instagram', value: 'frc_team_8806' },
      { type: 'discord', value: 'cat.8806' },
    ],
    more: [{ label: { en: 'Collar tag', zh: '項圈吊牌' }, value: { en: 'M8 hex nut', zh: 'M8 六角螺帽' } }],
  },
  {
    id: 'demo-blueprint',
    no: 3,
    demo: true,
    nickname: 'Rivet',
    name: { en: 'Demo Member', zh: '示範成員' },
    role: { en: 'CAD · Onshape', zh: 'CAD · Onshape' },
    since: 2025,
    bio: { en: 'Demo card in the Blueprint style.', zh: '藍圖風格的示範卡。' },
    style: 'blueprint',
    avatar: 'crest',
    links: [
      { type: 'instagram', value: 'frc_team_8806' },
      { type: 'github', value: 'FRC8806' },
    ],
  },
  {
    id: 'demo-pit',
    no: 4,
    demo: true,
    nickname: 'Torque',
    name: { en: 'Demo Member', zh: '示範成員' },
    role: { en: 'Pit crew', zh: 'Pit 維修組' },
    since: 2023,
    bio: { en: 'Demo card in the Pit crew style.', zh: 'Pit 維修區風格的示範卡。' },
    style: 'pit',
    avatar: 'monogram',
    links: [
      { type: 'instagram', value: 'frc_team_8806' },
      { type: 'discord', value: 'torque.8806' },
    ],
  },
  {
    id: 'demo-card',
    no: 5,
    demo: true,
    nickname: 'Pixel',
    name: { en: 'Demo Member', zh: '示範成員' },
    role: { en: 'Marketing · Media', zh: '行銷組 · 媒體' },
    since: 2025,
    bio: { en: 'Demo card in the Trading card style.', zh: '交換卡風格的示範卡。' },
    style: 'card',
    avatar: 'monogram',
    links: [
      { type: 'instagram', value: 'frc_team_8806' },
      { type: 'web', value: 'https://www.thebluealliance.com/team/8806', label: 'The Blue Alliance' },
    ],
  },
];
