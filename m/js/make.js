// The card maker (m/make.html): a form with a live preview that writes
//   1. the member's entry for m/members.js (an admin publishes it: there are no accounts yet),
//   2. the card link and its QR code (SVG, PNG),
//   3. the NFC tag (Web NFC on Android Chrome; NFC Tools elsewhere),
//   4. print and cut files (card face SVG, 58 mm pin SVG, laser DXF).
// The draft stays on this device (localStorage). Nothing is sent anywhere.
import { MEMBERS, CARD_BASE } from '../members.js';
import { renderCard, STYLES, LINKS, ID_RE, parseLink, pick, esc, cardUrl, copyText } from './render.js';
import { sampleStatus } from './status.js';
import { qrSVG, qrPNG } from './qr.js';
import { cardFaceSVG, pinFaceSVG, laserDXF, qrFileSVG } from './files.js';

const root = document.documentElement;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const form = $('#form');
const KEY = 'card-draft-8806';
const YEAR = new Date().getFullYear();
const AVATARS = ['monogram', 'cat', 'crest', 'photo'];
const PHOTO_RE = /^[a-z0-9][a-z0-9._-]{0,60}\.(?:webp|png|jpe?g)$/;
const ui = () => (root.getAttribute('data-lang') === 'zh-Hant' ? 'zh' : 'en');
const T = (en, zh) => (ui() === 'zh' ? zh : en);

// Swatches for the style tiles.
const SWATCH = {
  drawing: 'linear-gradient(90deg, #121316 0 64%, #2a6df4 64% 80%, #f2f2f3 80%)',
  y2k: 'linear-gradient(90deg, #f7aad1, #c7b9ff 42%, #8fb2ff)',
  blueprint: 'linear-gradient(rgba(255,255,255,.18) 1px, transparent 1px) 0 0 / 11px 11px, linear-gradient(90deg, rgba(255,255,255,.18) 1px, transparent 1px) 0 0 / 11px 11px, #163381',
  pit: 'repeating-linear-gradient(-45deg, #ffd23f 0 10px, #141417 10px 20px)',
  card: 'linear-gradient(90deg, #1f2c5c 0 22%, #f7c9e3 22% 30%, #c9d6ff 30% 38%, #f7f3ea 38%)',
};

// ------------------------------------------------------------------ the draft

const blank = () => ({
  id: '', no: '', nickname: '', name: { en: '', zh: '' }, role: { en: '', zh: '' }, pronouns: '', since: String(YEAR),
  bio: { en: '', zh: '' }, style: 'drawing', avatar: 'monogram', photo: '', links: [{ type: 'instagram', value: '', label: '' }], more: [],
});

function normalize(j) {
  const b = blank();
  if (!j || typeof j !== 'object') return b;
  const str = (v, n = 300) => (typeof v === 'string' ? v.slice(0, n) : typeof v === 'number' ? String(v).slice(0, n) : '');
  const pair = (v) => (typeof v === 'string' ? { en: v.slice(0, 300), zh: '' } : { en: str(v?.en), zh: str(v?.zh) });
  return {
    id: str(j.id, 32), no: str(j.no, 6), nickname: str(j.nickname, 24),
    name: pair(j.name), role: pair(j.role), pronouns: str(j.pronouns, 20), since: str(j.since, 4) || b.since,
    bio: pair(j.bio), style: Object.hasOwn(STYLES, j.style) ? j.style : 'drawing',
    avatar: j.avatar === 'hex' ? 'cat' : AVATARS.includes(j.avatar) ? j.avatar : 'monogram', photo: str(j.photo, 64),
    links: Array.isArray(j.links) ? j.links.slice(0, 12).map((l) => ({ type: Object.hasOwn(LINKS, l?.type) ? l.type : 'web', value: str(l?.value, 200), label: str(l?.label, 40) })) : b.links,
    more: Array.isArray(j.more) ? j.more.slice(0, 6).map((r) => ({ label: str(r?.label, 40), value: str(r?.value, 120) })) : [],
  };
}

// A published entry back into the form.
function fromMember(m) {
  const photo = typeof m.avatar === 'string' && m.avatar.startsWith('avatars/');
  return normalize({
    ...m,
    avatar: photo ? 'photo' : m.avatar,
    photo: photo ? m.avatar.slice(8) : '',
    links: (m.links || []).map((l) => ({ type: l.type, value: l.value, label: pick(l.label, 'en') })),
    more: (m.more || []).map((r) => ({ label: pick(r.label, ui()), value: pick(r.value, ui()) })),
  });
}

let d = blank();
let editing = ''; // the id of the published card being edited
try { d = normalize(JSON.parse(localStorage.getItem(KEY))); editing = localStorage.getItem(KEY + '-editing') || ''; } catch (e) { /* new draft */ }
const pv = { lang: ui(), status: 'soon' };

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(d)); localStorage.setItem(KEY + '-editing', editing); } catch (e) { /* not kept */ }
}

// The clean entry for members.js: empty fields left out, one-language text as a plain string.
function toEntry() {
  const txt = (p) => { const en = p.en.trim(), zh = p.zh.trim(); return en && zh ? { en, zh } : en || zh || undefined; };
  const e = { id: d.id.trim().toLowerCase() };
  const no = parseInt(d.no, 10);
  if (no > 0 && no < 100000) e.no = no;
  e.nickname = d.nickname.trim();
  const name = txt(d.name); if (name) e.name = name;
  if (d.pronouns.trim()) e.pronouns = d.pronouns.trim();
  const role = txt(d.role); if (role) e.role = role;
  const since = parseInt(d.since, 10); if (since) e.since = since;
  const bio = txt(d.bio); if (bio) e.bio = bio;
  e.style = d.style;
  const photo = d.photo.trim().toLowerCase().replace(/^avatars\//, '');
  e.avatar = d.avatar === 'photo' ? (PHOTO_RE.test(photo) ? `avatars/${photo}` : 'monogram') : d.avatar;
  const links = d.links.filter((l) => l.value.trim() && parseLink(l)).map((l) => {
    const o = { type: l.type, value: l.value.trim() };
    if (l.type === 'web' && l.label.trim()) o.label = l.label.trim();
    return o;
  });
  if (links.length) e.links = links;
  const more = d.more.map((r) => ({ label: r.label.trim(), value: r.value.trim() })).filter((r) => r.label && r.value);
  if (more.length) e.more = more;
  return e;
}
const entryText = (e) => JSON.stringify(e, null, 2).replace(/^(\s*)"([A-Za-z_]\w*)":/gm, '$1$2:') + ',';

// ------------------------------------------------------------------ the static text (EN / 中文)

function translate() {
  const zh = ui() === 'zh';
  root.lang = zh ? 'zh-Hant' : 'en';
  for (const el of $$('[data-zh]')) {
    if (el.dataset.en == null) el.dataset.en = el.textContent;
    el.textContent = zh ? el.dataset.zh : el.dataset.en;
  }
  $('#lang').textContent = zh ? 'EN' : '中文';
  $('#lang').setAttribute('aria-label', zh ? 'Switch to English' : '切換到中文');
  document.title = zh ? '成員卡製作 · FRC 8806' : 'Member card maker · FRC 8806';
}

// ------------------------------------------------------------------ the form

const get = (path) => path.split('.').reduce((o, k) => o?.[k], d);
const set = (path, v) => { const ks = path.split('.'); const last = ks.pop(); ks.reduce((o, k) => o[k], d)[last] = v; };

function buildStatic() {
  $('#since').innerHTML = Array.from({ length: YEAR + 2 - 2020 }, (_, i) => YEAR + 1 - i).map((y) => `<option value="${y}">${y}</option>`).join('');
  const sel = $('#load');
  for (const m of MEMBERS) {
    if (!m || !ID_RE.test(m.id || '')) continue;
    const o = document.createElement('option');
    o.value = m.id;
    o.textContent = `${m.id} · ${m.nickname}${m.demo ? ' (demo)' : ''}`;
    sel.appendChild(o);
  }
}

function buildStyles() {
  $('#styles').innerHTML = Object.entries(STYLES).map(([k, s]) => `
    <label class="mk__style"><input type="radio" name="style" value="${k}"${d.style === k ? ' checked' : ''}>
      <i style="--sw: ${SWATCH[k]}"></i><b>${esc(pick(s, ui()))}</b><small>${esc(pick(s.note, ui()))}</small></label>`).join('');
}

function linkRow(l, i) {
  const def = LINKS[l.type];
  const opts = Object.entries(LINKS).map(([k, v]) => `<option value="${k}"${k === l.type ? ' selected' : ''}>${esc(pick(v, ui()))}</option>`).join('');
  const ph = pick(def.ph, ui());
  return `<li class="mk__row" data-i="${i}">
    <select data-k="type" aria-label="${esc(T(`Link ${i + 1}: type`, `連結 ${i + 1}：類型`))}">${opts}</select>
    <input data-k="value" value="${esc(l.value)}" placeholder="${esc(ph)}" spellcheck="false" autocapitalize="off" aria-label="${esc(T(`Link ${i + 1}: ${pick(def, 'en')}`, `連結 ${i + 1}：${pick(def, 'zh')}`))}">
    <button class="mk__del" type="button" data-del aria-label="${esc(T(`Remove link ${i + 1}`, `移除連結 ${i + 1}`))}">×</button>
    ${l.type === 'web' ? `<input class="mk__label2" data-k="label" value="${esc(l.label)}" maxlength="40" placeholder="${esc(T('Label (optional), e.g. Portfolio', '名稱（可選），例如：作品集'))}" aria-label="${esc(T(`Link ${i + 1}: label`, `連結 ${i + 1}：名稱`))}">` : ''}
    <small class="mk__chk" aria-live="polite"></small>
  </li>`;
}

function moreRow(r, i) {
  return `<li class="mk__row mk__row--more" data-i="${i}">
    <input data-k="label" value="${esc(r.label)}" maxlength="40" placeholder="${esc(T('Label', '標題'))}" aria-label="${esc(T(`Line ${i + 1}: label`, `第 ${i + 1} 行：標題`))}">
    <input data-k="value" value="${esc(r.value)}" maxlength="120" placeholder="${esc(T('Value', '內容'))}" aria-label="${esc(T(`Line ${i + 1}: value`, `第 ${i + 1} 行：內容`))}">
    <button class="mk__del" type="button" data-del aria-label="${esc(T(`Remove line ${i + 1}`, `移除第 ${i + 1} 行`))}">×</button>
  </li>`;
}

function buildRows() {
  $('#links').innerHTML = d.links.map(linkRow).join('');
  $('#more').innerHTML = d.more.map(moreRow).join('');
  $('#add-link').disabled = d.links.length >= 12;
  $('#add-more').disabled = d.more.length >= 6;
  d.links.forEach((_, i) => checkRow(i));
}

function checkRow(i) {
  const li = $(`#links [data-i="${i}"]`);
  if (!li) return;
  const l = d.links[i];
  const out = $('.mk__chk', li);
  const input = $('[data-k="value"]', li);
  if (!l.value.trim()) { out.className = 'mk__chk'; out.textContent = ''; input.removeAttribute('aria-invalid'); return; }
  const p = parseLink(l, ui());
  input.setAttribute('aria-invalid', p ? 'false' : 'true');
  out.className = p ? 'mk__chk mk__ok' : 'mk__chk mk__err';
  out.textContent = p ? (p.url ? `→ ${p.url.replace(/^(https?:\/\/|mailto:|tel:)/, '')}` : T('Shown with a Copy button', '會顯示「複製」按鈕')) : T(`That doesn’t look like a ${pick(LINKS[l.type], 'en')} ${l.type === 'web' ? 'address' : l.type === 'email' ? 'address' : l.type === 'phone' ? 'number' : 'name'}.`, `這看起來不像有效的 ${pick(LINKS[l.type], 'zh')}。`);
}

function fill() {
  for (const el of $$('input[name], select[name], textarea[name]', form)) {
    if (el.type === 'radio') el.checked = el.value === get(el.name);
    else el.value = get(el.name) ?? '';
  }
  $('#load').value = editing && MEMBERS.some((m) => m.id === editing) ? editing : '';
  buildStyles();
  buildRows();
}

form.addEventListener('submit', (e) => e.preventDefault());

function onField(e) {
  const t = e.target;
  const row = t.closest('.mk__row');
  if (row) {
    const i = +row.dataset.i;
    const list = row.closest('#links') ? d.links : d.more;
    list[i][t.dataset.k] = t.value;
    if (t.dataset.k === 'type' && e.type === 'change') { buildRows(); $(`#links [data-i="${i}"] [data-k="value"]`)?.focus(); }
    else if (list === d.links) checkRow(i);
  } else if (t.id === 'load') {
    if (e.type !== 'change') return;
    const m = MEMBERS.find((x) => x.id === t.value);
    d = m ? fromMember(m) : blank();
    editing = m ? m.id : '';
    fill();
  } else if (t.name && !t.name.startsWith('pv-')) {
    set(t.name, t.value);
  } else return;
  update();
}
form.addEventListener('input', onField);
form.addEventListener('change', onField);

form.addEventListener('click', (e) => {
  const del = e.target.closest('[data-del]');
  if (!del) return;
  const row = del.closest('.mk__row');
  const list = row.closest('#links') ? d.links : d.more;
  list.splice(+row.dataset.i, 1);
  buildRows();
  update();
});
$('#add-link').addEventListener('click', () => {
  d.links.push({ type: 'instagram', value: '', label: '' });
  buildRows();
  $(`#links [data-i="${d.links.length - 1}"] select`).focus();
  update();
});
$('#add-more').addEventListener('click', () => {
  d.more.push({ label: '', value: '' });
  buildRows();
  $(`#more [data-i="${d.more.length - 1}"] input`).focus();
  update();
});
$('#reset').addEventListener('click', () => {
  if (!confirm(T('Clear the whole form?', '確定要清空整個表單？'))) return;
  d = blank();
  editing = '';
  fill();
  update();
});

// preview options
$('.mk__pvbar').addEventListener('change', (e) => {
  if (e.target.name === 'pv-lang') pv.lang = e.target.value;
  if (e.target.name === 'pv-status') pv.status = e.target.value;
  renderPreview();
});

// ------------------------------------------------------------------ preview and outputs

const preview = $('#preview');
let entry = toEntry();

function renderPreview() {
  const shown = { ...entry, nickname: entry.nickname || T('Nickname', '暱稱'), demo: false };
  preview.dataset.style = entry.style;
  preview.innerHTML = renderCard(shown, { lang: pv.lang, status: sampleStatus(pv.status), preview: true });
}
preview.addEventListener('click', (e) => {
  const c = e.target.closest('[data-copy]');
  if (c) { copy(c.dataset.copy); return; }
  if (e.target.closest('[data-act]')) toast(T('This button works on the published card.', '這個按鈕在發布後的卡片上才會動作。'));
});

const isLocal = () => location.protocol === 'file:' || /^(localhost|127\.|0\.0\.0\.0|\[::1\])|\.local$/.test(location.hostname);
const url = () => (ID_RE.test(entry.id) ? cardUrl(entry.id, CARD_BASE) : '');

function problems() {
  const out = [];
  const id = entry.id;
  if (!id) out.push(['err', T('Pick a link name (01).', '請填寫連結名稱（01）。')]);
  else if (!ID_RE.test(id)) out.push(['err', T('The link name can only use a–z, 0–9 and -, 2–32 long, not starting or ending with -.', '連結名稱只能用 a–z、0–9 和 -，長度 2–32，開頭和結尾不能是 -。')]);
  else {
    const taken = MEMBERS.find((m) => m.id === id);
    if (taken && taken.id !== editing) out.push(['warn', T(`“${id}” is already ${taken.nickname}’s card. Pick another name unless you are updating that card.`, `「${id}」已經是 ${taken.nickname} 的卡片。除非你要更新那張卡，否則請換一個名稱。`)]);
  }
  if (!entry.nickname) out.push(['err', T('Add a nickname (02).', '請填寫暱稱（02）。')]);
  d.links.forEach((l, i) => { if (l.value.trim() && !parseLink(l)) out.push(['err', T(`Link ${i + 1} (${pick(LINKS[l.type], 'en')}) needs fixing (04).`, `連結 ${i + 1}（${pick(LINKS[l.type], 'zh')}）需要修正（04）。`)]); });
  if (d.avatar === 'photo' && !PHOTO_RE.test(d.photo.trim().toLowerCase().replace(/^avatars\//, ''))) out.push(['err', T('Add the photo’s file name, like bolt.webp (03).', '請填寫照片檔名，例如 bolt.webp（03）。')]);
  if (!out.some(([k]) => k === 'err')) out.push(['ok', T('Ready. Send the entry to an admin to publish; the link starts working once it is live.', '可以了。把成員資料交給管理員發布，發布後連結就會生效。')]);
  return out;
}

let qrT = 0;
function update() {
  entry = toEntry();
  save();
  renderPreview();
  const probs = problems();
  $('#problems').innerHTML = probs.map(([k, t]) => `<li class="is-${k}">${esc(t)}</li>`).join('');
  const ok = !probs.some(([k]) => k === 'err');
  const u = url();
  $('#url').textContent = u || T('Pick a link name first', '請先填寫連結名稱');
  const open = $('#open-url');
  if (u) { open.href = u; open.removeAttribute('aria-disabled'); } else { open.removeAttribute('href'); open.setAttribute('aria-disabled', 'true'); }
  for (const b of $$('[data-need]')) b.disabled = b.dataset.need === 'ok' ? !ok || !u : !u;
  $('#entry').textContent = entryText(entry);
  const note = $('#base-note');
  note.hidden = !!CARD_BASE;
  if (!CARD_BASE) {
    note.textContent = isLocal()
      ? T(`This link points at ${location.host || 'this computer'}, which other phones can’t open. Set CARD_BASE in m/members.js to the team site’s address before writing tags.`, `這個連結指向 ${location.host || '這台電腦'}，其他手機打不開。寫入標籤前，請把 m/members.js 裡的 CARD_BASE 設成隊伍網站的網址。`)
      : T('The link uses this site’s address. To keep tags working if the site moves, an admin can set CARD_BASE in m/members.js.', '連結使用目前網站的網址。為了網站搬家後標籤仍能使用，管理員可以在 m/members.js 設定 CARD_BASE。');
  }
  clearTimeout(qrT);
  qrT = setTimeout(() => { $('#qr').innerHTML = u ? qrSVG(u, { label: T('QR code for the card link', '卡片連結的 QR 碼') }) : ''; }, 120);
  $('#photo-f').hidden = d.avatar !== 'photo';
}

// ------------------------------------------------------------------ actions

const toastEl = $('#toast');
let toastT = 0;
function toast(msg, ms = 2600) {
  toastEl.textContent = msg;
  toastEl.classList.add('is-on');
  clearTimeout(toastT);
  toastT = setTimeout(() => toastEl.classList.remove('is-on'), ms);
}
async function copy(text, what = '') {
  if (await copyText(text)) toast(what ? T(`Copied ${what}`, `已複製${what}`) : T('Copied', '已複製'));
  else toast(T('Couldn’t copy here: select the text and copy it yourself.', '這裡無法自動複製：請手動選取文字複製。'), 5000);
}
function download(name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

$('#copy-url').addEventListener('click', () => copy(url(), T('the link', '連結')));
$('#copy-entry').addEventListener('click', () => copy(entryText(entry), T('the entry', '成員資料')));
$('#dl-entry').addEventListener('click', () => download(`${entry.id}.member.js`, `// FRC 8806 member card: paste this into MEMBERS in m/members.js\n${entryText(entry)}\n`, 'text/javascript'));
$('#dl-qr-svg').addEventListener('click', () => download(`${entry.id}-qr.svg`, qrFileSVG(url(), 25), 'image/svg+xml'));
$('#dl-qr-png').addEventListener('click', async () => download(`${entry.id}-qr.png`, await qrPNG(url(), { scale: 20 })));
$('#dl-card').addEventListener('click', () => download(`${entry.id}-card-face.svg`, cardFaceSVG(entry, url(), pv.lang), 'image/svg+xml'));
$('#dl-pin').addEventListener('click', () => download(`${entry.id}-pin-58mm.svg`, pinFaceSVG(entry, url(), pv.lang), 'image/svg+xml'));
$('#dl-dxf').addEventListener('click', () => download(`${entry.id}-card-laser.dxf`, laserDXF(entry, url(), pv.lang), 'application/dxf'));

// Web NFC (Android Chrome): writes one URL record.
if ('NDEFReader' in window) {
  $('#nfc-web').hidden = false;
  $('#nfc-write').addEventListener('click', async () => {
    const state = $('#nfc-state');
    const u = url();
    if (!u) return;
    if (isLocal() && !CARD_BASE && !confirm(T('This link only works on this computer. Write it anyway (for a test)?', '這個連結只在這台電腦上有效。仍要寫入（測試用）嗎？'))) return;
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 30000);
    state.textContent = T('Hold the tag to the back of your phone…', '把標籤靠近手機背面…');
    try {
      await new window.NDEFReader().write({ records: [{ recordType: 'url', data: u }] }, { signal: ctl.signal });
      state.textContent = T(`Done. The tag now opens ${u}`, `完成！標籤現在會開啟 ${u}`);
    } catch (err) {
      state.textContent = err?.name === 'AbortError'
        ? T('No tag found in 30 seconds. Try again.', '30 秒內沒有偵測到標籤，請再試一次。')
        : T(`Couldn’t write the tag (${err?.message || err}). Check that NFC is on.`, `無法寫入標籤（${err?.message || err}）。請確認 NFC 已開啟。`);
    } finally {
      clearTimeout(t);
    }
  });
}

$('#lang').addEventListener('click', () => {
  const next = ui() === 'zh' ? 'en' : 'zh-Hant';
  root.setAttribute('data-lang', next);
  try { localStorage.setItem('lang', next); } catch (e) { /* this visit only */ }
  pv.lang = next === 'zh-Hant' ? 'zh' : 'en';
  $(`#pv-lang input[value="${pv.lang}"]`).checked = true;
  translate();
  buildStyles();
  buildRows();
  update();
});

buildStatic();
translate();
$(`#pv-lang input[value="${pv.lang}"]`).checked = true;
fill();
update();
