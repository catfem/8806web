// The cat, the Y2K edition's desktop helper, and the way back to the main style. (The Y2K edition is the
// main site's easter egg: assets/js/egg.js has the doors.) The cat sits in a small window in a corner with
// tips; petting it (a click) makes it meow and shows the next one. The window minimises to a tray button and remembers it
// (phones start minimised). "Back to main style", here or in the menu bar ("Exit Y2K"), forgets the choice
// and opens the same page in the main style.
import { animateCat, artCredit, artName, catSVG } from '../../../assets/js/cat.js';

const KEY = 'style-8806';  // 'y2k' while the egg is on (read by the head script of every main page)
const VIEW = 'cat-8806';   // 'open' or 'min': the helper window
const root = document.documentElement;
const UI = (en, zh) => (root.getAttribute('data-lang') === 'zh-Hant' ? zh : en);
const $ = (s, r = document) => r.querySelector(s);

// The same page in the main style: y2k/ → /, y2k/shop/x → /shop/x, y2k/results/ → /results/ (query and
// section kept), or its Chinese copy under /zh/ while the Y2K edition is in Chinese.
export function mainUrl() {
  const path = location.pathname.replace(/^\/y2k(?=\/|$)/, '') || '/';
  return (root.getAttribute('data-lang') === 'zh-Hant' ? '/zh' : '') + path + location.search + location.hash;
}

export function switchBack() {
  try { localStorage.removeItem(KEY); } catch (e) { /* nothing was stored */ }
  location.href = mainUrl();
}

const HELLO = [
  'Meow! You found the easter egg. Everything works the same here. Want the usual look back? Press “Back to main style”.',
  '喵！你找到彩蛋了。這裡的功能都一樣。想換回原本的樣子？按「回到一般版」。',
];
const TIPS = [
  ['Every price in the parts list is a real line in our budget.', '零件清單上的每個價格，都是預算裡真的一行。'],
  ['Drag the robot to spin it. Its price tags add parts to your pledge.', '拖曳機器人可以旋轉。點價格標籤，就能把零件加進認養清單。'],
  ['The Blueprint tee in the shop is drawn from the 3D robot.', '商店裡的藍圖 T 恤，是從 3D 機器人畫出來的。'],
  ['45 students built this season. I supervise from the parts bin.', '這一季由 45 位學生打造。我在零件箱裡監工。'],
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
      <p class="win__title">CAT.EXE</p>
      <span class="win__ctl"><button type="button" class="helper__min"><span aria-hidden="true">_</span></button></span>
    </div>
    <div class="helper__body">
      <button type="button" class="helper__cat"></button>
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
  tray.innerHTML = catSVG('idle').replace(/viewBox="[^"]*"/, 'viewBox="4 1 24 24"'); // the built-in sprite: just the head
  document.body.append(win, tray);

  const cat = animateCat($('.helper__cat', win));
  let tip = hello ? -1 : Math.floor(Math.random() * TIPS.length);
  const paint = () => {
    const zh = root.getAttribute('data-lang') === 'zh-Hant', name = artName(zh), credit = artCredit(zh);
    win.setAttribute('aria-label', name ? UI(`${name}, desktop helper`, `${name} 桌面小幫手`) : UI('The cat, desktop helper', '貓咪桌面小幫手'));
    $('.win__title', win).textContent = `${(name || 'cat').toUpperCase()}.EXE`;
    $('.helper__credit', win).textContent = credit;
    $('.helper__credit', win).hidden = !credit;
    $('.helper__tip', win).textContent = tip < 0 ? UI(...HELLO) : UI(...TIPS[tip]);
    $('.helper__next', win).textContent = UI('Next tip', '下一個提示');
    $('.helper__back', win).textContent = UI('Back to main style', '回到一般版');
    $('.helper__min', win).setAttribute('aria-label', name ? UI(`Minimise ${name}`, `縮小 ${name}`) : UI('Minimise the cat', '縮小貓咪'));
    $('.helper__cat', win).setAttribute('aria-label', name ? UI(`Wave to ${name}`, `跟 ${name} 打招呼`) : UI('Pet the cat', '摸摸貓咪'));
    tray.setAttribute('aria-label', name ? UI(`Open ${name}, desktop helper`, `打開 ${name} 桌面小幫手`) : UI('Open the cat, desktop helper', '打開貓咪桌面小幫手'));
  };
  const next = () => { tip = (tip + 1) % TIPS.length; paint(); };
  const set = (s, focus) => {
    state = s;
    win.hidden = s !== 'open';
    tray.hidden = s === 'open';
    try { localStorage.setItem(VIEW, s); } catch (e) { /* this page only */ }
    if (focus) (s === 'open' ? $('.helper__next', win) : tray).focus();
  };

  $('.helper__cat', win).addEventListener('click', () => { cat.wave(); next(); });
  $('.helper__next', win).addEventListener('click', next);
  $('.helper__back', win).addEventListener('click', switchBack);
  $('.helper__min', win).addEventListener('click', () => set('min', true));
  tray.addEventListener('click', () => { set('open', true); cat.wave(); });
  $('#style-exit')?.addEventListener('click', switchBack);
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['data-lang'] });
  paint();
  set(state);
  if (hello) setTimeout(() => cat.wave(), 400);
}

init();
