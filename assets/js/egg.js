// The Y2K edition (y2k/) is the site's style easter egg.
//
// The door is the crest at the top of the home page. It is drawn as "Detail A", an annotation on the
// drawing, not a control (no pointer cursor, no hover), but most visitors click or tap a logo like that.
// One click re-plots the detail (the ring turns, the callout reads "Easter egg") and a short boot screen
// says the visitor found the easter egg and starts the Y2K edition of the same page; it can be cancelled. Keyboards also have the Konami code
// (↑ ↑ ↓ ↓ ← → ← → B A) on every main page.
//
// The choice is remembered (localStorage 'style-8806' = 'y2k'): the head script of every main page sends
// the visitor to its Y2K twin until they switch back there (the cat's window or the menu bar). ?style=main
// skips the redirect for one visit. The cat on the boot screen is in cat.js (loaded only on boot).

const KEY = 'style-8806';
const root = document.documentElement;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');
const UI = (en, zh) => (root.getAttribute('data-lang') === 'zh-Hant' ? zh : en);
const hello = (name) => UI(`${name ? `Hi, I’m ${name}!` : 'Meow!'} Welcome to the secret style: the same site on a computer from 2000. You can switch back any time.`,
  `${name ? `嗨，我是 ${name}！` : '喵！'}歡迎來到隱藏風格：同一個網站，開在 2000 年的電腦上。隨時都可以切換回來。`);

// The same page in the Y2K edition: the query (product) and the section come along, and the language as
// ?lang=zh (the Y2K edition has one address for both languages).
export function y2kUrl() {
  const path = location.pathname.replace(/^\/zh(?=\/|$)/, '') || '/';
  const q = location.search.slice(1).split('&').filter((s) => s && !/^lang=/i.test(s));
  if (root.getAttribute('data-lang') === 'zh-Hant') q.push('lang=zh');
  const hash = location.hash === '#supply' ? '#robot' : location.hash; // the Y2K home has no 06.1 sheet
  return '/y2k' + path + (q.length ? '?' + q.join('&') : '') + hash;
}

const CSS = `
.egg { position: fixed; inset: 0; z-index: 200; display: grid; place-items: center; padding: 16px;
  background: #0f1127; animation: egg-in .28s steps(4) both; }
.egg::before { content: ""; position: absolute; inset: 0; pointer-events: none; opacity: .5;
  background: linear-gradient(rgba(170, 184, 255, .08) 1px, transparent 1px) 0 0 / 24px 24px,
              linear-gradient(90deg, rgba(170, 184, 255, .08) 1px, transparent 1px) 0 0 / 24px 24px; }
.egg__win { position: relative; width: min(520px, 100%); padding: 3px; background: #2f3354; color: #eeedfb;
  box-shadow: inset -1px -1px 0 #0a0b1a, inset 1px 1px 0 #9fa6d6, inset -2px -2px 0 #1a1c36, inset 2px 2px 0 #535a8a, 6px 6px 0 rgba(5, 6, 18, .7); }
.egg__bar { display: flex; align-items: center; justify-content: space-between; min-height: 26px; padding: 3px 6px;
  background: linear-gradient(90deg, #f7aad1 0%, #c7b9ff 42%, #8fb2ff 100%); color: #160f26;
  font: 400 10px/1.6 "Press Start 2P", ui-monospace, monospace; text-transform: uppercase; }
.egg__body { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 18px; align-items: center; padding: 22px 20px 20px; background: #171a33; }
.egg__cat :is(svg, img) { display: block; width: 128px; height: auto; image-rendering: pixelated; }
.egg__brand { margin: 0; font: 400 34px/1 "VT323", ui-monospace, monospace; color: #a8f0cc; letter-spacing: .02em; }
.egg__brand small { margin-left: 8px; font-size: 20px; color: #ff9ccb; }
.egg__title { margin: 10px 0 0; font: 400 11px/1.7 "Press Start 2P", ui-monospace, monospace; color: #eeedfb; text-transform: uppercase; }
.egg__say { margin: 12px 0 0; padding: 10px 12px; background: #fff4fa; color: #160f26; font: 500 14px/1.5 system-ui, sans-serif;
  box-shadow: 0 0 0 1px #160f26, 3px 3px 0 rgba(5, 6, 18, .6); }
.egg__meter { margin-top: 16px; height: 18px; padding: 3px; background: #0d0f22;
  box-shadow: inset 1px 1px 0 #0a0b1a, inset -1px -1px 0 #9fa6d6; }
.egg__meter i { display: block; height: 100%; transform-origin: left; transform: scaleX(0);
  background: repeating-linear-gradient(90deg, #ff9ccb 0 10px, transparent 10px 12px); }
.egg.is-run .egg__meter i { animation: egg-load 2.2s steps(22) forwards; }
.egg__btns { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
.egg__btns button { min-height: 40px; padding: 0 16px; border: 0; cursor: pointer;
  font: 400 10px/1.4 "Press Start 2P", ui-monospace, monospace; text-transform: uppercase;
  background: #2f3354; color: #eeedfb; box-shadow: inset -1px -1px 0 #0a0b1a, inset 1px 1px 0 #9fa6d6, inset -2px -2px 0 #1a1c36, inset 2px 2px 0 #535a8a, 0 0 0 1px #160f26; }
.egg__btns .egg__go { background: #ff9ccb; color: #160f26; }
.egg__btns button:focus-visible { outline: 1px dotted currentColor; outline-offset: -6px; }
.egg__btns button:active { transform: translate(1px, 1px); }
html[data-lang="zh-Hant"] :is(.egg__title, .egg__btns button) { font: 700 14px/1.5 system-ui, sans-serif; letter-spacing: .06em; }
.egg__credit { max-width: 128px; margin: 8px 0 0; font: 400 11px/1.4 system-ui, sans-serif; color: #c4c6e6; }
@media (max-width: 480px) { .egg__body { grid-template-columns: minmax(0, 1fr); justify-items: start; } .egg__cat :is(svg, img) { width: 96px; } }
@keyframes egg-in { from { opacity: 0; } }
@keyframes egg-load { to { transform: scaleX(1); } }
/* the crest re-plots: the ring turns a third, the disc dips, the callout turns blue */
.hero__mark.is-replot .geo-ring { transform-box: fill-box; transform-origin: center; animation: egg-turn .65s cubic-bezier(.22, 1, .36, 1) both; }
.hero__mark.is-replot .hero__icon { animation: egg-dip .65s cubic-bezier(.22, 1, .36, 1) both; }
.hero__mark.is-replot .hero__callout { color: var(--accent-text); }
@keyframes egg-turn { to { transform: rotate(120deg); } }
@keyframes egg-dip { 40% { transform: scale(.9); } }
@media (prefers-reduced-motion: reduce) { .egg, .hero__mark.is-replot * { animation: none !important; } }
`;

let open = null;

function addStyle() {
  if (document.getElementById('egg-css')) return;
  const st = document.createElement('style');
  st.id = 'egg-css';
  st.textContent = CSS;
  document.head.appendChild(st);
  // the Y2K edition's pixel and LCD faces, for the boot screen (it reads fine in fallbacks meanwhile)
  const f = document.createElement('link');
  f.rel = 'stylesheet';
  f.href = 'https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap';
  document.head.appendChild(f);
}

export async function boot({ onCancel } = {}) {
  if (open) return;
  addStyle();
  const back = document.activeElement;
  const el = document.createElement('div');
  el.className = 'egg';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'egg-title');
  el.innerHTML = `
    <div class="egg__win">
      <div class="egg__bar"><span>8806_OS.EXE</span><span aria-hidden="true">_ □ ×</span></div>
      <div class="egg__body">
        <div class="egg__cat"><p class="egg__credit" hidden></p></div>
        <div>
          <p class="egg__brand">8806<small>OS</small></p>
          <p class="egg__title" id="egg-title">${UI('You found the easter egg!', '你找到彩蛋了！')}</p>
          <p class="egg__say">${hello('')}</p>
          <div class="egg__meter" aria-hidden="true"><i></i></div>
          <div class="egg__btns">
            <button type="button" class="egg__go">${UI('Start now', '立即啟動')}</button>
            <button type="button" class="egg__cancel">${UI('Cancel', '取消')}</button>
          </div>
        </div>
      </div>
    </div>`;
  document.body.appendChild(el);
  open = el;
  root.style.overflow = 'hidden';

  let helper = null, timer = 0;
  import('./cat.js').then(({ animateCat, artName, artCredit }) => {
    if (open !== el) return;
    const zh = root.getAttribute('data-lang') === 'zh-Hant';
    const art = document.createElement('div');
    el.querySelector('.egg__cat').prepend(art);
    el.querySelector('.egg__say').textContent = hello(artName(zh));
    const credit = el.querySelector('.egg__credit');
    credit.textContent = artCredit(zh);
    credit.hidden = !credit.textContent;
    helper = animateCat(art);
    setTimeout(() => helper?.wave(), 350);
  }).catch(() => { /* the boot screen works without the cat */ });

  const go = () => {
    try { localStorage.setItem(KEY, 'y2k'); sessionStorage.setItem('egg-hello', '1'); } catch (e) { /* this visit only */ }
    location.href = y2kUrl();
  };
  const close = () => {
    clearTimeout(timer);
    helper?.stop();
    el.remove();
    open = null;
    root.style.overflow = '';
    removeEventListener('keydown', keys, true);
    onCancel?.();
    back?.focus?.({ preventScroll: true });
  };
  const keys = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    if (e.key === 'Tab') { // two buttons: keep focus inside the dialog
      const b = [...el.querySelectorAll('button')];
      const i = b.indexOf(document.activeElement);
      e.preventDefault();
      b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
    }
  };
  addEventListener('keydown', keys, true);
  el.querySelector('.egg__go').addEventListener('click', go);
  el.querySelector('.egg__cancel').addEventListener('click', close);
  el.querySelector('.egg__cancel').focus({ preventScroll: true }); // an accidental tap is one Enter from undone

  // the meter fills in 2.2 s, then the Y2K page opens (no animation: a short pause)
  requestAnimationFrame(() => el.classList.add('is-run'));
  timer = setTimeout(go, REDUCED.matches ? 1800 : 2400);
}

// ---------------------------------------------------------------- the doors

function initCrest() {
  const mark = document.querySelector('.hero__mark');
  if (!mark) return;
  const callout = mark.querySelector('.hero__callout > span');
  mark.addEventListener('click', () => {
    if (open) return;
    addStyle();
    const before = callout?.innerHTML;
    mark.classList.remove('is-replot');
    void mark.offsetWidth; // restart the re-plot on a second visit
    mark.classList.add('is-replot');
    if (callout) callout.textContent = UI('Detail A · Easter egg', '詳圖 A · 彩蛋');
    setTimeout(() => boot({
      onCancel: () => { mark.classList.remove('is-replot'); if (callout && before != null) callout.innerHTML = before; },
    }), REDUCED.matches ? 0 : 650);
  });
}

function initKonami() {
  const SEQ = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let i = 0;
  addEventListener('keydown', (e) => {
    if (open || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    i = k === SEQ[i] ? i + 1 : k === SEQ[0] ? 1 : 0;
    if (i === SEQ.length) { i = 0; boot(); }
  });
}

initCrest();
initKonami();
