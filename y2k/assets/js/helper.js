// Hex, the Y2K edition's desktop helper, and the way back to the main style. (The Y2K edition is the main
// site's easter egg: assets/js/egg.js has the doors.) Hex sits in a small window in a corner with tips;
// a click on Hex waves and shows the next one. The window minimises to a tray button and remembers it
// (phones start minimised). "Back to main style", here or in the menu bar ("Exit Y2K"), forgets the choice
// and opens the same page in the main style.
import { animateHex, artCredit, helperName, hexSVG } from '../../../assets/js/hex.js';

const KEY = 'style-8806';  // 'y2k' while the egg is on (read by the head script of every main page)
const VIEW = 'hex-8806';   // 'open' or 'min': the helper window
const root = document.documentElement;
const UI = (en, zh) => (root.getAttribute('data-lang') === 'zh-Hant' ? zh : en);
const $ = (s, r = document) => r.querySelector(s);

// The same page in the main style: y2k/ → ../, y2k/shop/x → ../../shop/x (query and section kept).
export function mainUrl() {
  const file = location.pathname.split('/').pop() || '';
  const inShop = /\/shop\/[^/]*$/.test(location.pathname);
  return (inShop ? `../../shop/${file}` : '../') + location.search + location.hash;
}

export function switchBack() {
  try { localStorage.removeItem(KEY); } catch (e) { /* nothing was stored */ }
  location.href = mainUrl();
}

const HELLO = [
  'You made it! This is the Y2K edition. Everything works the same. Want the usual look back? Press “Back to main style”.',
  '你成功了！這裡是 Y2K 版，功能都一樣。想換回原本的樣子？按「回到一般版」。',
];
const TIPS = [
  ['Every price in the parts list is a real line in our budget.', '零件清單上的每個價格，都是預算裡真的一行。'],
  ['Drag the robot to spin it. Its price tags add parts to your pledge.', '拖曳機器人可以旋轉。點價格標籤，就能把零件加進認養清單。'],
  ['The Blueprint tee in the shop is drawn from the 3D robot.', '商店裡的藍圖 T 恤，是從 3D 機器人畫出來的。'],
  ['45 students built this season. I hold the wrench.', '這一季由 45 位學生打造。我負責拿扳手。'],
  ['Your shop bag stays on this device. We confirm orders on Instagram.', '購物袋存在這台裝置上。訂單在 Instagram 上確認。'],
  ['Psst: on the main site, the crest at the top is a door.', '偷偷說：一般版最上面的隊徽，其實是一扇門。'],
];

function init() {
  let hello = false;
  try { hello = !!sessionStorage.getItem('egg-hello'); sessionStorage.removeItem('egg-hello'); } catch (e) { /* no greeting */ }
  let state = null;
  try { state = localStorage.getItem(VIEW); } catch (e) { /* default */ }
  if (hello) state = 'open';
  if (!state) state = matchMedia('(max-width: 760px)').matches ? 'min' : 'open';

  const win = document.createElement('aside');
  win.className = 'win helper';
  win.id = 'helper';
  win.innerHTML = `
    <div class="win__bar">
      <p class="win__title">HEX.EXE</p>
      <span class="win__ctl"><button type="button" class="helper__min"><span aria-hidden="true">_</span></button></span>
    </div>
    <div class="helper__body">
      <button type="button" class="helper__hex"></button>
      <div class="helper__talk">
        <p class="helper__tip" aria-live="polite"></p>
        <div class="helper__btns">
          <button type="button" class="btn helper__next"></button>
          <button type="button" class="btn btn--primary helper__back"></button>
        </div>
        <p class="helper__credit" hidden></p>
      </div>
    </div>`;
  const tray = document.createElement('button');
  tray.type = 'button';
  tray.className = 'helper__tray';
  tray.innerHTML = hexSVG('idle').replace(/viewBox="[^"]*"/, 'viewBox="5 1 24 24"'); // the built-in sprite: just the face
  document.body.append(win, tray);

  const hex = animateHex($('.helper__hex', win));
  let tip = hello ? -1 : Math.floor(Math.random() * TIPS.length);
  const paint = () => {
    const zh = root.getAttribute('data-lang') === 'zh-Hant', name = helperName(zh), credit = artCredit(zh);
    win.setAttribute('aria-label', UI(`${name}, desktop helper`, `${name} 桌面小幫手`));
    $('.win__title', win).textContent = `${name.toUpperCase()}.EXE`;
    $('.helper__credit', win).textContent = credit;
    $('.helper__credit', win).hidden = !credit;
    $('.helper__tip', win).textContent = tip < 0 ? UI(...HELLO) : UI(...TIPS[tip]);
    $('.helper__next', win).textContent = UI('Next tip', '下一個提示');
    $('.helper__back', win).textContent = UI('Back to main style', '回到一般版');
    $('.helper__min', win).setAttribute('aria-label', UI(`Minimise ${name}`, `縮小 ${name}`));
    $('.helper__hex', win).setAttribute('aria-label', UI(`Wave to ${name}`, `跟 ${name} 打招呼`));
    tray.setAttribute('aria-label', UI(`Open ${name}, desktop helper`, `打開 ${name} 桌面小幫手`));
  };
  const next = () => { tip = (tip + 1) % TIPS.length; paint(); };
  const set = (s, focus) => {
    state = s;
    win.hidden = s !== 'open';
    tray.hidden = s === 'open';
    try { localStorage.setItem(VIEW, s); } catch (e) { /* this page only */ }
    if (focus) (s === 'open' ? $('.helper__next', win) : tray).focus();
  };

  $('.helper__hex', win).addEventListener('click', () => { hex.wave(); next(); });
  $('.helper__next', win).addEventListener('click', next);
  $('.helper__back', win).addEventListener('click', switchBack);
  $('.helper__min', win).addEventListener('click', () => set('min', true));
  tray.addEventListener('click', () => { set('open', true); hex.wave(); });
  $('#style-exit')?.addEventListener('click', switchBack);
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['data-lang'] });
  paint();
  set(state);
  if (hello) setTimeout(() => hex.wave(), 400);
}

init();
