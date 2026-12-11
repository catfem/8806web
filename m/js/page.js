// The member card page (m/?u=<id>): what an NFC pin card or its QR code opens.
import { MEMBERS, CARD_BASE } from '../members.js';
import { renderCard, STYLES, styleOf, ID_RE, pick, vcard, esc, icon, TEAM, cardUrl, copyText, photoUrl } from './render.js';
import { getStatus } from './status.js';
import { qrSVG } from './qr.js';
import { artCredit } from '../../assets/js/cat.js';

const root = document.documentElement;
const page = document.getElementById('page');
const mount = document.getElementById('card');
const toastEl = document.getElementById('toast');
const lang = () => (root.getAttribute('data-lang') === 'zh-Hant' ? 'zh' : 'en');
const T = (en, zh) => (lang() === 'zh' ? zh : en);

const id = (new URLSearchParams(location.search).get('u') || '').trim().toLowerCase();
// The cards in members.js, then the cards members made themselves (kept by the site's hub).
let member = ID_RE.test(id) ? MEMBERS.find((m) => m && m.id === id) : null;
let photo = '';
let looking = Boolean(!member && ID_RE.test(id));
let status = null;

async function ownCard() {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(`/api/card?u=${encodeURIComponent(id)}`, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    const card = r.ok ? await r.json() : null;
    return card && card.id === id && typeof card.nickname === 'string' ? card : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

const link = () => cardUrl(member.id, CARD_BASE);

// ------------------------------------------------------------------ fonts

function loadFonts(style) {
  const fam = STYLES[style]?.fonts;
  if (fam && !document.getElementById('font-card')) {
    const l = document.createElement('link');
    l.id = 'font-card';
    l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${fam}&display=swap`;
    document.head.appendChild(l);
  }
  if (lang() === 'zh' && !document.getElementById('font-tc')) {
    const l = document.createElement('link');
    l.id = 'font-tc';
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400..900&display=swap';
    document.head.appendChild(l);
  }
}

// ------------------------------------------------------------------ toast, copy

let toastT = 0;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('is-on');
  clearTimeout(toastT);
  toastT = setTimeout(() => toastEl.classList.remove('is-on'), 2600);
}

async function copy(text, what) {
  if (await copyText(text)) toast(T(`Copied ${what}`, `已複製 ${what}`));
  else { toast(T(`Copy this: ${text}`, `請手動複製：${text}`)); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('is-on'), 8000); }
}

// ------------------------------------------------------------------ actions

function saveContact() {
  const blob = new Blob([vcard(member, lang(), link())], { type: 'text/vcard;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${member.id}.vcf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  if (inApp) toast(T('If nothing opened, open this page in your browser to save the contact.', '如果沒有反應，請用瀏覽器開啟此頁再存聯絡人。'));
}

async function share() {
  const url = link();
  const title = `${member.nickname} · FRC 8806`;
  if (navigator.share) {
    try { await navigator.share({ title, text: T(`${member.nickname}'s member card`, `${member.nickname} 的成員卡`), url }); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  copy(url, T('the link', '連結'));
}

const dialog = document.getElementById('qr');
function showQR() {
  const url = link();
  dialog.innerHTML = `
    <div class="mcq__in">
      ${qrSVG(url, { cls: 'mcq__code', label: T(`QR code for ${member.nickname}'s card`, `${member.nickname} 成員卡的 QR 碼`) })}
      <p class="mcq__name">${esc(member.nickname)}</p>
      <p class="mcq__url">${esc(url.replace(/^https?:\/\//, ''))}</p>
      <button class="mcq__close" type="button">${T('Close', '關閉')}</button>
    </div>`;
  dialog.querySelector('.mcq__close').addEventListener('click', () => dialog.close());
  dialog.showModal();
}
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });

mount.addEventListener('click', (e) => {
  const c = e.target.closest('[data-copy]');
  if (c) { copy(c.dataset.copy, c.dataset.what || ''); return; }
  const a = e.target.closest('[data-act]');
  if (!a || !member) return;
  if (a.dataset.act === 'vcard') saveContact();
  else if (a.dataset.act === 'share') share();
  else if (a.dataset.act === 'qr') showQR();
});

// ------------------------------------------------------------------ in-app browsers

// Instagram, Facebook and LINE open links in their own browser, where saving a contact and copying can
// fail. LINE can be asked to open the page outside; the others get a hint.
const UA = navigator.userAgent || '';
const inApp = /Instagram|FBAN|FBAV|FB_IAB|\bLine\//i.test(UA) ? (/\bLine\//i.test(UA) ? 'line' : 'other') : '';
function inAppNote() {
  const el = document.getElementById('inapp');
  if (!inApp || !member) { el.hidden = true; return; }
  const out = new URL(location.href);
  out.searchParams.set('openExternalBrowser', '1');
  el.hidden = false;
  el.innerHTML = inApp === 'line'
    ? T(`Saving the contact works best in your browser. <a href="${esc(out.href)}">Open in browser</a>`, `在瀏覽器中存聯絡人比較順利。<a href="${esc(out.href)}">用瀏覽器開啟</a>`)
    : T('Saving the contact works best in your browser: tap ⋯ and choose “Open in browser”.', '在瀏覽器中存聯絡人比較順利：點右上角 ⋯，選「在瀏覽器中開啟」。');
}

// ------------------------------------------------------------------ render

function render() {
  const l = lang();
  root.lang = l === 'zh' ? 'zh-Hant' : 'en';
  document.getElementById('lang').textContent = l === 'zh' ? 'EN' : '中文';
  document.getElementById('lang').setAttribute('aria-label', l === 'zh' ? 'Switch to English' : '切換到中文');
  document.getElementById('home-t').textContent = pick(TEAM, l);
  document.getElementById('site-t').textContent = T('Back to the FRC 8806 website', '回到 FRC 8806 網站');
  const art = ['cat', 'hex'].includes(member?.avatar) ? artCredit(l === 'zh') : ''; // swapped-in pixel art names its artist
  document.getElementById('credit').textContent = T('Member cards by cat & Claude', '成員卡設計與製作：cat 與 Claude') + (art ? ` · ${art}` : '');

  if (!member && looking) {
    page.dataset.style = 'drawing';
    document.title = T('Member card · FRC 8806', '成員卡 · FRC 8806');
    mount.innerHTML = `<article class="mc mc--empty" aria-busy="true"><div class="mc__body"><p>${T('Opening the card…', '正在開啟卡片…')}</p></div></article>`;
    loadFonts('drawing');
    return;
  }
  if (!member) {
    page.dataset.style = 'drawing';
    document.title = T('Member card · FRC 8806', '成員卡 · FRC 8806');
    mount.innerHTML = `
      <article class="mc mc--empty" aria-labelledby="mc-name">
        <header class="mc__bar"><span class="mc__bar-t"><span class="mc__team">${esc(pick(TEAM, l))}</span></span><span class="mc__bar-k">${T('Member card', '成員卡')}</span></header>
        <div class="mc__body">
          <h1 class="mc__nick" id="mc-name">${id ? T('No card here', '找不到這張卡') : T('Member cards', '成員卡')}</h1>
          <p>${id
            ? T('There is no member card at this address. Check the link, or ask the member to show you their QR code.', '這個網址沒有成員卡。請確認連結，或請成員出示他的 QR 碼。')
            : T('Tap a team member’s pin card with your phone, or scan its QR code, to see their card here.', '用手機嗶一下隊員的徽章卡，或掃描卡上的 QR 碼，就能在這裡看到他的成員卡。')}</p>
          <a class="mc__act mc__act--main" href="../">${icon('out')}<span>${T('FRC 8806 home', 'FRC 8806 首頁')}</span></a>
        </div>
      </article>`;
    loadFonts('drawing');
    return;
  }

  const style = styleOf(member);
  page.dataset.style = style;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', STYLES[style].theme);
  document.title = `${member.nickname} · ${T('FRC 8806 member card', 'FRC 8806 成員卡')}`;
  mount.innerHTML = renderCard(member, { lang: l, status, photo });
  loadFonts(style);
  inAppNote();
}

document.getElementById('lang').addEventListener('click', () => {
  const next = lang() === 'zh' ? 'en' : 'zh-Hant';
  root.setAttribute('data-lang', next);
  try { localStorage.setItem('lang', next); } catch (e) { /* this visit only */ }
  render();
});

function start() {
  render();
  if (member) getStatus(member.id).then((s) => { if (s) { status = s; render(); } });
}

if (looking) {
  render();
  ownCard().then((card) => {
    looking = false;
    if (card) {
      member = { ...card, demo: false, no: undefined };
      photo = photoUrl(card.photo);
    }
    start();
  });
} else {
  start();
}
