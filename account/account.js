// The team's account page (account/; zh/account/ in Chinese). Team members sign in with their account
// from the workshop's check-in server (catfem/FCguestsys): the same username and password as the team
// app. Signed in, a student sees what the app's student mode shows (home, hours, calendar, messages)
// and can change their username, password and member card. Everything comes from /api/ (worker/hub.js),
// which asks the workshop server over its link and keeps none of it. While the workshop server is off,
// the page says that sign-in isn't available right now, and checks again by itself.
//
// The Y2K edition (y2k/account/, <html data-edition="y2k">) runs this same script in its own dress. It
// has one address for both languages, so there the toggle switches on the spot and the view is drawn
// again, and "home" is the Y2K home.
import { initLang, applyLang, onLang, zh, UI, esc } from '../assets/js/i18n.js';
import { animateCat } from '../assets/js/cat.js';

const Y2K = document.documentElement.dataset.edition === 'y2k';

initLang({
  en: { title: 'Team sign-in · FRC Team 8806', desc: 'Team members sign in here to see their own workshop hours, visits, points and classes.' },
  'zh-Hant': { title: '隊員登入 · FRC 8806', desc: '隊員在這裡登入，查看自己在工作室的時數、到訪紀錄、積分和課程。' },
}, { inPlace: Y2K });
applyLang();

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const view = $('#view');

const MIN_PASSWORD = 10; // as on the workshop server
const ABSENCE_DAYS = 90; // "I can't come": today up to this many days ahead
const RETRY = 30e3; // while sign-in isn't available, check again this often
const STALE = 120e3; // back on this tab after this long: load the page again
// ?next=card (from the card maker and the team app): once signed in, go on to the card maker.
const TO_CARD = new URLSearchParams(location.search).get('next') === 'card';
const makerUrl = () => `/m/make.html?lang=${zh() ? 'zh' : 'en'}`;

// ------------------------------------------------------------------ the website's /api/
class ApiError extends Error {
  constructor(status, body) {
    super((body && body.detail) || `HTTP ${status}`);
    this.status = status;
    this.code = (body && typeof body.code === 'string' && body.code) || (status === 0 ? 'network' : '');
    this.params = (body && typeof body.params === 'object' && body.params) || {};
  }

  // The sign-in service can't answer: the workshop server is off, or this copy of the site has no /api/
  // (any answer that isn't the hub's JSON, such as an error page).
  get offline() {
    return !this.code || ['network', 'workshop_offline', 'workshop_timeout'].includes(this.code);
  }
}

async function api(path, body) {
  const init = { credentials: 'same-origin', headers: { Accept: 'application/json' } };
  if (body !== undefined) {
    init.method = 'POST';
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 20e3);
  let res;
  let data = null;
  try {
    res = await fetch(`/api/${path}`, { ...init, signal: stop.signal });
    if ((res.headers.get('Content-Type') || '').includes('application/json')) data = await res.json();
  } catch {
    if (!res) throw new ApiError(0, null);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok || !data || typeof data !== 'object') throw new ApiError(res.ok ? 502 : res.status, data);
  return data;
}

// What went wrong, in the page's language. The codes are the workshop server's and the hub's.
const ERRORS = {
  invalid_credentials: ['That username and password do not match.', '帳號或密碼不正確。'],
  too_many_attempts: ['Too many wrong passwords. Wait a few minutes, then try again.', '密碼錯誤次數過多，請等幾分鐘後再試。'],
  placeholder_password_remote: ["This account still has the server's first password. Sign in on the workshop network and choose a new one there first.", '這個帳號還在用伺服器設定裡的初始密碼。請在工作室內網登入，先設定新密碼。'],
  student_not_active: ['Your workshop record is turned off. Ask a mentor.', '你的工作室資料目前已停用，請詢問指導老師。'],
  password_change_required: ['Choose your own password first.', '請先設定你自己的密碼。'],
  session_ended: ['You were signed out (your password changed, or your login was turned off). Sign in again.', '你已被登出（密碼已更改，或帳號已停用）。請重新登入。'],
  signed_out: ['Sign in again.', '請重新登入。'],
  wrong_password: ['The current password is not right.', '目前的密碼不正確。'],
  weak_password: ['Use at least {min} characters.', '密碼至少要 {min} 個字元。'],
  same_password: ['Choose a password different from the current one.', '新密碼不能和目前的密碼相同。'],
  invalid_username: ['Usernames are 2–40 lowercase letters, digits, dots, dashes or underscores, starting with a letter or digit.', '帳號須為 2–40 個小寫英文字母、數字、點、連字號或底線，並以字母或數字開頭。'],
  username_taken: ['The username {username} is taken.', '帳號 {username} 已有人使用。'],
  no_workshop_record: ['This login has no workshop record.', '這個帳號沒有對應的工作室紀錄。'],
  no_member_card: ['You have no member card yet. Make one first.', '你還沒有隊員名片，請先製作一張。'],
  card_kind_unknown: ['That kind of card is not offered any more. Reload the page.', '這種名片已經不再提供，請重新整理頁面。'],
  card_already_made: ['Your physical card is already made. Ask a mentor to change it.', '你的實體名片已經做好了。要更改請找指導老師。'],
  absence_day: ['Choose today or a day in the next {days} days.', '請選擇今天或接下來 {days} 天內的日期。'],
  absence_past: ['That day has passed.', '那一天已經過了。'],
  absence_not_found: ["That day isn't on your list any more.", '這一天已經不在你的清單上。'],
  message_empty: ['Write a message first.', '請先輸入訊息。'],
  message_too_long: ['Messages are at most {max} characters.', '訊息最多 {max} 個字。'],
  too_many_messages: ['That is a lot of messages at once. Wait a few minutes.', '短時間內訊息太多了，請等幾分鐘再傳。'],
  invalid_input: ['Check what you typed.', '請檢查輸入的內容。'],
  bad_request: ['Fill in every field.', '請填寫每一欄。'],
  cross_site: ['This request did not come from this site. Reload the page.', '這個要求不是從本站送出的，請重新整理頁面。'],
  workshop_offline: ["The workshop's check-in server is offline right now.", '工作室的簽到伺服器目前離線。'],
  workshop_timeout: ["The workshop's check-in server didn't answer in time. Try again.", '工作室的簽到伺服器沒有及時回應，請再試一次。'],
  network: ["Can't reach the website. Check your connection.", '無法連線到網站，請檢查網路。'],
  server_error: ['Something went wrong. Try again.', '發生錯誤，請再試一次。'],
};
const plain = (code) => UI(ERRORS[code][0], ERRORS[code][1]);
function errorText(err) {
  const pair = ERRORS[err.code] || (err.offline ? ERRORS.workshop_offline : ERRORS.server_error);
  return UI(pair[0], pair[1]).replace(/\{(\w+)\}/g, (all, key) => (err.params[key] != null ? String(err.params[key]) : all));
}

// ------------------------------------------------------------------ times, in the workshop's time zone
let TZ = 'Asia/Taipei';
const locale = () => (zh() ? 'zh-TW' : 'en-GB');
const fmt = (iso, opts, zone = TZ) => new Intl.DateTimeFormat(locale(), { timeZone: zone, ...opts }).format(new Date(iso));
const clock = (iso) => fmt(iso, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
// A day ("2026-12-10") is a date, not a moment: noon UTC shown in UTC keeps it that date.
const day = (d, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => fmt(`${d}T12:00:00Z`, opts, 'UTC');
const longDay = (d) => day(d, { weekday: 'long', day: 'numeric', month: 'long' });
const stamp = (iso) => fmt(iso, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const todayHere = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date()); // YYYY-MM-DD
const addDays = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
// Hours as a number for the big figures (12.5), and h:mm for visits.
const hoursFigure = (seconds) => (seconds / 3600).toFixed(seconds >= 36000 ? 0 : 1);
function span(seconds) {
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60), m = minutes % 60;
  if (zh()) return h ? `${h} 小時${m ? ` ${m} 分` : ''}` : `${m} 分鐘`;
  return h ? `${h} h${m ? ` ${String(m).padStart(2, '0')} min` : ''}` : `${m} min`;
}
const HOURS_UNIT = () => UI('h', '小時');

const SUBTEAMS = { marketing: ['Marketing', '行銷組'], engineering: ['Engineering', '工程組'], programming: ['Programming', '電控組'] };
const ROLES = {
  student: ['Student', '學生'], mentor: ['Mentor', '指導老師'], admin: ['Admin', '管理員'], viewer: ['Viewer', '檢視者'],
};
const named = (table, key) => (table[key] ? UI(table[key][0], table[key][1]) : key || '');

// ------------------------------------------------------------------ the page's state
const state = {
  phase: 'loading', // loading, offline, signin, first, page, problem
  me: null, // the last /api/me answer
  loadedAt: 0,
  account: null, // from signing in: the first-password form shows its username
  temporary: '', // the temporary password typed at sign-in, kept in this page only until it is changed
  calendar: null, // the month shown on the calendar tab
  picked: null, // the day picked on the calendar
  visits: null, // the visits shown on the hours tab ({ items, more })
};
const timers = { retry: 0 };

function setPhase(phase) {
  state.phase = phase;
  clearTimeout(timers.retry);
  if (phase !== 'offline') stopCat();
}

// The tab is the address's #part; replaceState sets it without a hashchange (or a history entry).
const setHash = (id) => history.replaceState(null, '', id ? `#${id}` : location.pathname + location.search);

// Moves the reader to the new view's heading, except on the first view of the visit.
let firstView = true;
function focusHeading() {
  if (firstView) { firstView = false; return; }
  $('h1', view)?.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}

// A button busy with its request: disabled, and says so.
async function busy(button, work) {
  if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
  try { return await work(); } finally {
    if (button && button.isConnected) { button.disabled = false; button.removeAttribute('aria-busy'); }
  }
}

function showError(box, err) {
  if (!box) return;
  box.textContent = typeof err === 'string' ? err : errorText(err);
  box.hidden = false;
}
const hideError = (box) => { if (box) { box.hidden = true; box.textContent = ''; } };

// ------------------------------------------------------------------ start: who is this?
async function start() {
  try {
    adopt(await api('me'));
    if (goToCard()) return;
    showPage();
  } catch (err) {
    await notShown(err);
  }
}

// Replaces this address, so Back from the maker doesn't land here and get sent on again. A login with
// no workshop record can't have a card: it gets its page as usual.
function goToCard() {
  if (!TO_CARD || !state.me.person) return false;
  location.replace(makerUrl());
  return true;
}

function adopt(me) {
  state.me = me;
  state.loadedAt = Date.now();
  TZ = me.timezone || TZ;
  state.visits = me.visits || null;
  if (!state.calendar || me.calendar?.month === state.calendar.month) state.calendar = me.calendar || null;
}

// /api/me didn't give the page: say why, or show the way in.
async function notShown(err) {
  if (err.code === 'password_change_required') return showFirst();
  if (err.code === 'signed_out' || err.code === 'session_ended') {
    state.me = null;
    if (await online()) return showSignIn(err.code === 'session_ended' ? errorText(err) : '');
    return showOffline(false);
  }
  // 503 and 504 come after the hub found the session: still signed in, the workshop is off.
  if (err.offline) return showOffline(err.code === 'workshop_offline' || err.code === 'workshop_timeout');
  return showProblem(err);
}

async function online() {
  try { return (await api('hub')).online === true; } catch { return false; }
}

// ------------------------------------------------------------------ sign-in isn't available
let cat = null;
function stopCat() { cat?.stop(); cat = null; }

function showOffline(signedIn) {
  setPhase('offline');
  const home = Y2K ? '/y2k/' : zh() ? '/zh/' : '/';
  view.innerHTML = `
    <h1 class="ac__h" tabindex="-1">${UI('Team sign-in', '隊員登入')}</h1>
    <section class="ac-down" aria-labelledby="down-h">
      <div class="ac-down__strip"><span>${UI('Workshop check-in server', '工作室簽到伺服器')}</span><b>${UI('Offline', '離線')}</b></div>
      <div class="ac-down__body">
        <button class="ac-down__cat" type="button" id="cat" aria-label="${UI('Pet the cat', '摸摸貓咪')}">
          <span id="cat-art" aria-hidden="true"></span>
          <span class="ac-down__say">${UI("Meow. The server's asleep.", '喵。伺服器在睡覺。')}</span>
        </button>
        <div>
          <p class="ac-down__code" aria-hidden="true">5<span>0</span>3</p>
          <h2 id="down-h">${UI("Sign-in isn't available right now", '目前無法登入')}</h2>
          <p>${UI("Team accounts live on the workshop's check-in server, and it isn't connected to the website at the moment. It is usually on while the workshop is open.", '隊員帳號存放在工作室的簽到伺服器上，而它現在沒有連上網站。工作室開放時，它通常是開著的。')}</p>
          ${signedIn ? `<p>${UI('You are still signed in: your page comes back as soon as the server does.', '你仍是登入狀態：伺服器恢復連線後，你的頁面就會回來。')}</p>` : ''}
          <p class="ac-note">${UI('This page checks again every 30 seconds.', '本頁每 30 秒會自動重新檢查。')}</p>
          <div class="ac-row">
            <button class="btn btn--primary" type="button" id="retry">${UI('Try again', '再試一次')}</button>
            <a class="btn btn--ghost" href="${home}">${UI('Go to the home page', '回到首頁')}</a>
            ${signedIn ? `<button class="btn btn--text" type="button" id="signout">${UI('Sign out', '登出')}</button>` : ''}
          </div>
        </div>
      </div>
    </section>`;
  cat = animateCat($('#cat-art'));
  $('#cat').addEventListener('click', () => cat?.wave());
  $('#retry').addEventListener('click', (e) => busy(e.currentTarget, start));
  $('#signout')?.addEventListener('click', (e) => busy(e.currentTarget, signOut));
  focusHeading();
  later();
}

// Checks again while the tab is open; a hidden tab checks when it is shown again.
function later() {
  clearTimeout(timers.retry);
  timers.retry = setTimeout(() => { if (document.visibilityState === 'visible') start(); else later(); }, RETRY);
}

// Something else stopped the page (the person's record was turned off, say).
function showProblem(err) {
  setPhase('problem');
  view.innerHTML = `
    <h1 class="ac__h" tabindex="-1">${UI('Team sign-in', '隊員登入')}</h1>
    <div class="ac-form">
      <div class="ac-error" role="alert">${esc(errorText(err))}</div>
      <div class="ac-row">
        <button class="btn btn--primary" type="button" id="retry">${UI('Try again', '再試一次')}</button>
        <button class="btn btn--ghost" type="button" id="signout">${UI('Sign out', '登出')}</button>
      </div>
    </div>`;
  $('#retry').addEventListener('click', (e) => busy(e.currentTarget, start));
  $('#signout').addEventListener('click', (e) => busy(e.currentTarget, signOut));
  focusHeading();
}

// ------------------------------------------------------------------ signing in
const field = (name, label, attrs = '', hint = '') => `
  <label class="ac-field"><span>${label}</span><input name="${name}" ${attrs}>${hint ? `<small>${hint}</small>` : ''}</label>`;
const showPasswords = () => `
  <label class="ac-switch ac-switch--small"><input type="checkbox" data-show-passwords> <span>${UI('Show passwords', '顯示密碼')}</span></label>`;
function wireShowPasswords(form) {
  const box = $('[data-show-passwords]', form);
  box?.addEventListener('change', () => {
    $$('input[data-password]', form).forEach((input) => { input.type = box.checked ? 'text' : 'password'; });
  });
}
const PASSWORD = 'type="password" data-password maxlength="200" autocapitalize="none" spellcheck="false"';

function showSignIn(note = '') {
  setPhase('signin');
  view.innerHTML = `
    <h1 class="ac__h" tabindex="-1">${UI('Team sign-in', '隊員登入')}</h1>
    <p class="ac__lede">${UI('Sign in with your workshop account: the same username and password as the team app. You will see your hours, visits, points and classes.', '用你的工作室帳號登入：和隊伍 App 相同的帳號與密碼。登入後可以看到你的時數、出入紀錄、積分和課程。')}</p>
    <form class="ac-form" id="signin" novalidate>
      ${note ? `<div class="ac-ok" role="status">${esc(note)}</div>` : ''}
      ${field('username', UI('Username', '帳號'), 'autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="80" required')}
      ${field('password', UI('Password', '密碼'), `${PASSWORD} autocomplete="current-password" required`)}
      ${showPasswords()}
      <div class="ac-error" role="alert" hidden></div>
      <button class="btn btn--primary" type="submit">${UI('Sign in', '登入')}</button>
    </form>
    <p class="ac-note ac-gap">${UI('No login yet, or forgot your password? Ask a mentor: they make logins in the workshop’s admin panel and give you a temporary password.', '還沒有帳號，或忘了密碼？請找指導老師：他們會在工作室的管理介面建立帳號，並給你一組臨時密碼。')}</p>`;
  const form = $('#signin');
  wireShowPasswords(form);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const error = $('.ac-error', form);
    const username = form.username.value.trim();
    const password = form.password.value;
    if (!username || !password) { showError(error, plain('bad_request')); (username ? form.password : form.username).focus(); return; }
    hideError(error);
    busy($('button[type=submit]', form), async () => {
      try {
        const { account } = await api('login', { username, password });
        state.account = account;
        if (account.must_change_password) {
          state.temporary = password;
          showFirst();
          return;
        }
        await start();
      } catch (err) {
        if (err.offline && err.code !== 'workshop_timeout') { showOffline(false); return; }
        showError(error, err);
        form.password.select();
      }
    });
  });
  const opening = firstView;
  focusHeading();
  if (opening) form.username.focus({ preventScroll: true });
}

// ------------------------------------------------------------------ the first password
function showFirst() {
  setPhase('first');
  const username = state.account?.username || '';
  const knowTemporary = Boolean(state.temporary);
  view.innerHTML = `
    <h1 class="ac__h" tabindex="-1">${UI('Choose your password', '設定你的密碼')}</h1>
    <p class="ac__lede">${UI('You signed in with a temporary password from a mentor. Choose your own now; you can pick another username too. They work here and in the team app.', '你用指導老師給的臨時密碼登入了。現在請設定你自己的密碼，也可以順便換一個帳號名稱。它們在這裡和隊伍 App 都能用。')}</p>
    <form class="ac-form" id="first" novalidate>
      ${knowTemporary ? '' : field('current', UI('Temporary password', '臨時密碼'), `${PASSWORD} autocomplete="current-password" required`)}
      ${field('username', UI('Username', '帳號'), `value="${esc(username)}" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40"${username ? '' : ` placeholder="${UI('Keep the one you have', '保留目前的帳號')}"`}`, UI('2–40 lowercase letters, digits, dots, dashes or underscores.', '2–40 個小寫英文字母、數字、點、連字號或底線。'))}
      ${field('new', UI('New password', '新密碼'), `${PASSWORD} autocomplete="new-password" minlength="${MIN_PASSWORD}" required`, UI(`At least ${MIN_PASSWORD} characters. A short sentence is easy to remember.`, `至少 ${MIN_PASSWORD} 個字元。一句短句很好記。`))}
      ${field('again', UI('New password again', '再輸入一次新密碼'), `${PASSWORD} autocomplete="new-password" required`)}
      ${showPasswords()}
      <div class="ac-error" role="alert" hidden></div>
      <div class="ac-row">
        <button class="btn btn--primary" type="submit">${UI('Save and continue', '儲存並繼續')}</button>
        <button class="btn btn--text" type="button" id="signout">${UI('Sign out', '登出')}</button>
      </div>
    </form>`;
  const form = $('#first');
  wireShowPasswords(form);
  $('#signout').addEventListener('click', (e) => busy(e.currentTarget, signOut));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const error = $('.ac-error', form);
    const current = knowTemporary ? state.temporary : form.current.value;
    const wanted = form.username.value.trim().toLowerCase();
    const next = form.new.value;
    hideError(error);
    if (!current) { showError(error, UI('Type the temporary password from your mentor.', '請輸入指導老師給你的臨時密碼。')); form.current?.focus(); return; }
    if (next.length < MIN_PASSWORD) { showError(error, plain('weak_password').replace('{min}', MIN_PASSWORD)); form.new.focus(); return; }
    if (next !== form.again.value) { showError(error, UI("The two new passwords aren't the same.", '兩次輸入的新密碼不一樣。')); form.again.focus(); return; }
    busy($('button[type=submit]', form), async () => {
      let account;
      try {
        account = (await api('password', { current, new: next })).account;
      } catch (err) {
        if (err.code === 'wrong_password' && knowTemporary) state.temporary = '';
        if (err.code === 'signed_out' || err.code === 'session_ended') { await notShown(err); return; }
        if (err.code === 'wrong_password' && knowTemporary) { showFirst(); showError($('#first .ac-error'), err); return; }
        showError(error, err);
        return;
      }
      state.temporary = '';
      state.account = account;
      // The password is saved; a new username is a second step that may still be refused (taken).
      let usernameError = null;
      if (wanted && wanted !== account.username) {
        try { state.account = (await api('username', { username: wanted, password: next })).account; } catch (err) { usernameError = err; }
      }
      try { adopt(await api('me')); } catch (err) { await notShown(err); return; }
      if (!usernameError && goToCard()) return;
      setHash(usernameError ? 'account' : '');
      showPage(usernameError
        ? { where: 'username', error: `${UI('Your password is saved, but that username didn’t work:', '你的密碼已儲存，但那個帳號名稱無法使用：')} ${errorText(usernameError)}` }
        : { note: UI('Your password is saved. Welcome!', '你的密碼已儲存。歡迎！') });
    });
  });
  focusHeading();
}

async function signOut() {
  try { await api('logout', {}); } catch { /* the cookie goes anyway when the session ends */ }
  state.me = null;
  state.account = null;
  state.temporary = '';
  state.calendar = null;
  state.picked = null;
  setHash('');
  if (await online()) showSignIn(UI('You are signed out.', '你已登出。'));
  else showOffline(false);
}

// ------------------------------------------------------------------ the personal page
const TABS = [
  { id: 'home', en: 'Home', zh: '首頁' },
  { id: 'hours', en: 'Hours', zh: '時數' },
  { id: 'calendar', en: 'Calendar', zh: '行事曆' },
  { id: 'messages', en: 'Messages', zh: '訊息' },
  { id: 'account', en: 'Account', zh: '帳號' },
];
const tabsFor = (me) => (me.person ? TABS : TABS.filter((t) => t.id === 'account'));
const currentTab = (me) => {
  const id = location.hash.slice(1);
  const tabs = tabsFor(me);
  return tabs.find((t) => t.id === id)?.id || tabs[0].id;
};

function showPage(flash = null) {
  setPhase('page');
  const { me } = state;
  const person = me.person;
  const account = me.account;
  const name = person?.full_name || account.display_name || account.username;
  const meta = person
    ? [person.member_id, person.subteam && named(SUBTEAMS, person.subteam), `@${account.username}`]
    : [named(ROLES, account.role), `@${account.username}`];
  const tab = currentTab(me);
  const unread = me.home?.me?.unread_messages || 0;
  view.innerHTML = `
    <div class="ac-who">
      <div>
        <h1 class="ac__h" tabindex="-1">${esc(name)}</h1>
        <p class="ac-who__meta">${meta.filter(Boolean).map(esc).join(' · ')}</p>
      </div>
      ${person ? presence(person, me) : ''}
    </div>
    <div class="ac-tabs" role="tablist" aria-label="${UI('Your page', '你的頁面')}">
      ${tabsFor(me).map((t) => `<button type="button" role="tab" id="tab-${t.id}" aria-controls="panel" aria-selected="${t.id === tab}" tabindex="${t.id === tab ? 0 : -1}" data-tab="${t.id}">${UI(t.en, t.zh)}${t.id === 'messages' && unread ? ` <span class="ac-badge" aria-label="${UI(`${unread} new`, `${unread} 則新訊息`)}">${unread}</span>` : ''}</button>`).join('')}
    </div>
    <div class="ac-panel" id="panel" role="tabpanel" aria-labelledby="tab-${tab}"></div>
    <p class="ac-updated">${UI('Updated', '更新於')} ${esc(clock(me.updated_at || new Date().toISOString()))} · <button class="ac-link" type="button" id="refresh">${UI('Refresh', '重新整理')}</button></p>`;
  wireTabs();
  $('#refresh').addEventListener('click', (e) => busy(e.currentTarget, refresh));
  renderTab(tab, flash);
  focusHeading();
}

function presence(person, me) {
  if (person.is_inside) {
    const since = me.visits?.items?.find((v) => !v.end)?.start;
    return `<span class="ac-pill is-in">${since ? UI(`In the workshop since ${clock(since)}`, `${clock(since)} 起在工作室`) : UI('In the workshop', '在工作室內')}</span>`;
  }
  return `<span class="ac-pill">${UI('Not in the workshop', '不在工作室')}</span>`;
}

function wireTabs() {
  const tabs = $$('.ac-tabs [role=tab]');
  tabs.forEach((button, i) => {
    button.addEventListener('click', () => pickTab(button.dataset.tab));
    button.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (event.key === 'Home' || event.key === 'End' || step) {
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (i + step + tabs.length) % tabs.length;
        tabs[next].focus();
        pickTab(tabs[next].dataset.tab);
      }
    });
  });
}

function pickTab(id) {
  if (location.hash.slice(1) !== id) setHash(id);
  $$('.ac-tabs [role=tab]').forEach((b) => {
    const on = b.dataset.tab === id;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
  });
  $('#panel').setAttribute('aria-labelledby', `tab-${id}`);
  renderTab(id);
}

window.addEventListener('hashchange', () => {
  if (state.phase === 'page' && state.me) pickTab(currentTab(state.me));
});

function renderTab(id, flash = null) {
  const panel = $('#panel');
  const draw = { home: homeTab, hours: hoursTab, calendar: calendarTab, messages: messagesTab, account: accountTab }[id];
  panel.innerHTML = '';
  draw(panel, flash);
}

async function refresh() {
  try {
    adopt(await api('me'));
    showPage();
  } catch (err) {
    await notShown(err);
  }
}

// A request from a tab failed: the session or the workshop may be gone, or it's the form's problem.
async function failed(err, box) {
  if (err.code === 'signed_out' || err.code === 'session_ended' || err.code === 'password_change_required') { await notShown(err); return; }
  if (err.code === 'workshop_offline') { showOffline(true); return; }
  showError(box, err);
}

const section = (title, body, extra = '') => `<section class="ac-sec"${extra}><h2>${title}</h2>${body}</section>`;
const empty = (text) => `<p class="ac-empty">${text}</p>`;
const stat = (value, unit, label) => `<div class="ac-stat"><b>${esc(value)}${unit ? `<small>${unit}</small>` : ''}</b><span>${label}</span></div>`;

function flashBox(flash) {
  if (!flash) return '';
  if (flash.note) return `<div class="ac-ok ac-flash" role="status">${esc(flash.note)}</div>`;
  if (flash.error && !flash.where) return `<div class="ac-error ac-flash" role="alert">${esc(flash.error)}</div>`;
  return '';
}

// ------------------------------------------------------------------ home
function homeTab(panel, flash) {
  const { me } = state;
  const home = me.home;
  const w = home.workshop;
  const now = [
    [w.students_inside, UI('Students', '學生')],
    [w.mentors_inside, UI('Mentors', '指導老師')],
    [w.guests_inside, UI('Guests', '訪客')],
  ];
  panel.innerHTML = `
    ${flashBox(flash)}
    ${section(UI('Your hours', '你的時數'), `<div class="ac-stats">
      ${stat(hoursFigure(home.hours.today), HOURS_UNIT(), UI('Today', '今天'))}
      ${stat(hoursFigure(home.hours.week), HOURS_UNIT(), UI('This week', '本週'))}
      ${stat(hoursFigure(home.hours.season), HOURS_UNIT(), UI('Season', '本賽季'))}
      ${stat(String(home.points), '', UI('Points', '積分'))}
    </div>`)}
    ${section(UI('In the workshop now', '現在在工作室'), `<div class="ac-stats ac-stats--3">${now.map(([n, label]) => stat(String(n), '', label)).join('')}</div>
      <p class="ac-note">${w.open ? (w.past_closing ? UI('Open past closing time: it closes when the last person leaves.', '已過關門時間：最後一個人離開後才關門。') : UI(`Open. Closing time ${w.closes_at}.`, `開放中，關門時間 ${w.closes_at}。`)) : UI('Closed.', '已關門。')}</p>`)}
    ${section(UI('Your next classes', '接下來的課'), home.next_classes.length
      ? `<ul class="ac-list">${home.next_classes.map((c) => classRow(c, true)).join('')}</ul>`
      : empty(UI('No classes for your team in the next four weeks.', '接下來四週你的小組沒有課。')), ' id="next-classes"')}
    ${section(UI("Days you can't come", '你請假的日子'), `${home.absences.length
      ? `<ul class="ac-list">${home.absences.map(absenceRow).join('')}</ul>`
      : empty(UI("You haven't said you can't come on any day.", '你還沒有請假。'))}
      <div class="ac-row ac-gap-s"><button class="btn btn--ghost" type="button" data-cant-come="">${UI("I can't come on a day…", '我某天不能來……')}</button></div>
      <div class="ac-error" role="alert" hidden data-home-error></div>`)}
    ${section(UI('Announcements', '公告'), announcementsList(me.announcements || home.announcements))}`;
  wireClassActions(panel, $('[data-home-error]', panel));
  wireOlder(panel);
}

function classRow(c, actions = false) {
  const where = [`${day(c.day)}`, `${c.start_time}–${c.end_time}`, c.place].filter(Boolean).map(esc).join(' · ');
  const tags = classTags(c);
  const today = state.me?.calendar?.today || todayHere();
  const canSay = actions && !c.skipped && c.status !== 'excused' && c.day >= today && c.day <= addDays(today, ABSENCE_DAYS)
    && new Date(c.end) > new Date();
  return `<li>
    <div class="ac-list__main"><b>${esc(c.title)}</b><div class="ac-list__sub">${where}${c.note ? `<br>${esc(c.note)}` : ''}</div></div>
    <div class="ac-list__side">${tags}${canSay ? ` <button class="btn btn--ghost" type="button" data-cant-come="${esc(c.day)}">${UI("I can't come", '我不能來')}</button>` : ''}</div>
  </li>`;
}

function classTags(c) {
  if (c.skipped) return tag(UI('Cancelled', '停課'));
  const out = [];
  if (c.status === 'came') out.push(tag(UI('Came', '出席'), 'is-good'));
  else if (c.status === 'missed') out.push(tag(UI('Missed', '缺席'), 'is-bad'));
  else if (c.status === 'excused') out.push(tag(UI("Can't come", '請假')));
  else if (new Date(c.start) <= new Date()) out.push(tag(UI('On now', '上課中'), 'is-good'));
  else out.push(tag(UI('Coming up', '即將上課')));
  if (c.late) out.push(tag(UI('Late', '遲到')));
  if (c.left_early) out.push(tag(UI('Left early', '早退')));
  return out.join(' ');
}
const tag = (text, kind = '') => `<span class="ac-tag ${kind}">${esc(text)}</span>`;

function absenceRow(a) {
  return `<li>
    <div class="ac-list__main"><b>${esc(longDay(a.day))}</b>${a.reason ? `<div class="ac-list__sub">${esc(a.reason)}</div>` : ''}</div>
    <div class="ac-list__side"><button class="btn btn--ghost" type="button" data-can-come="${a.id}">${UI('I can come after all', '我還是可以來')}</button></div>
  </li>`;
}

const SHOWN = 5;
function announcementsList(items) {
  if (!items?.length) return empty(UI('No announcements yet.', '還沒有公告。'));
  const older = items.length - SHOWN;
  return `<ul class="ac-list">${items.map((a, i) => `<li${i >= SHOWN ? ' data-older hidden' : ''}>
    <div class="ac-list__main"><p class="ac-body">${esc(a.body)}</p>
      <div class="ac-list__sub">${esc(a.author_name)} · ${esc(stamp(a.created_at))} · ${a.subteams?.length ? a.subteams.map((s) => esc(named(SUBTEAMS, s))).join(', ') : UI('Every team', '所有小組')}</div></div>
  </li>`).join('')}</ul>${older > 0 ? `<div class="ac-row ac-gap-s"><button class="btn btn--ghost" type="button" data-show-older>${UI(`Show ${older} older`, `顯示較早的 ${older} 則`)}</button></div>` : ''}`;
}
function wireOlder(panel) {
  $('[data-show-older]', panel)?.addEventListener('click', (event) => {
    $$('[data-older]', panel).forEach((li) => { li.hidden = false; });
    event.currentTarget.closest('.ac-row').remove();
  });
}

// "I can't come" (with a day, or a day to pick) and "I can come after all", wherever they are shown.
function wireClassActions(panel, errorBox) {
  $$('[data-cant-come]', panel).forEach((button) => {
    button.addEventListener('click', () => openCantCome(button, button.dataset.cantCome, errorBox));
  });
  $$('[data-can-come]', panel).forEach((button) => {
    button.addEventListener('click', () => busy(button, async () => {
      try {
        await api('absence/remove', { absence: Number(button.dataset.canCome) });
        await reloadAfterChange(UI('The mentors see you can come.', '指導老師會看到你可以來。'));
      } catch (err) { await failed(err, errorBox); }
    }));
  });
}

function openCantCome(button, fixedDay, errorBox) {
  const host = button.closest('li') || button.closest('.ac-row');
  if (host.nextElementSibling?.classList.contains('ac-cant')) { host.nextElementSibling.querySelector('input')?.focus(); return; }
  const today = state.me?.calendar?.today || todayHere();
  const form = document.createElement(host.tagName === 'LI' ? 'li' : 'div');
  form.className = 'ac-cant';
  form.innerHTML = `<form class="ac-form ac-form--inline" novalidate>
    ${fixedDay
      ? `<p class="ac-note">${UI(`The mentors see that you can't come on ${longDay(fixedDay)}, and your classes that day count as excused, not missed.`, `指導老師會看到你 ${longDay(fixedDay)} 不能來，那天的課會算請假，不算缺席。`)}</p>`
      : field('day', UI('Day', '日期'), `type="date" min="${today}" max="${addDays(today, ABSENCE_DAYS)}" value="${today}" required`)}
    ${field('reason', UI('Why (optional)', '原因（選填）'), `maxlength="200" placeholder="${UI('e.g. Exam, family dinner', '例如：考試、家庭聚餐')}"`)}
    <div class="ac-error" role="alert" hidden></div>
    <div class="ac-row">
      <button class="btn btn--primary" type="submit">${UI('Tell the mentors', '告訴指導老師')}</button>
      <button class="btn btn--text" type="button" data-cancel>${UI('Cancel', '取消')}</button>
    </div>
  </form>`;
  host.after(form);
  const f = $('form', form);
  $('[data-cancel]', f).addEventListener('click', () => { form.remove(); button.focus(); });
  f.addEventListener('submit', (event) => {
    event.preventDefault();
    const box = $('.ac-error', f);
    const picked = fixedDay || f.day.value;
    if (!picked) { showError(box, plain('bad_request')); return; }
    hideError(box);
    busy($('button[type=submit]', f), async () => {
      try {
        await api('absence', { day: picked, reason: f.reason.value.trim() });
        await reloadAfterChange(UI('The mentors know you can’t come.', '指導老師知道你不能來了。'));
      } catch (err) { await failed(err, box); }
    });
  });
  (f.day || f.reason).focus();
}

// After a change, load the page again on the same tab, with a note at the top.
async function reloadAfterChange(note) {
  try { adopt(await api('me')); } catch (err) { await notShown(err); return; }
  if (state.calendar && state.calendar.month !== state.me.calendar?.month) {
    try { state.calendar = await api(`calendar?month=${state.calendar.month}`); } catch { state.calendar = state.me.calendar; }
  }
  showPage({ note });
}

// ------------------------------------------------------------------ hours
function hoursTab(panel) {
  const { me } = state;
  const hours = me.hours;
  const points = me.points;
  const weeks = hours.weeks || [];
  const top = Math.max(1, ...weeks.map((w) => w.seconds));
  const bars = weeks.map((w) => {
    const label = UI(`Week of ${day(w.week, { day: 'numeric', month: 'short' })}: ${span(w.seconds)}`, `${day(w.week, { day: 'numeric', month: 'short' })} 那週：${span(w.seconds)}`);
    return w.seconds
      ? `<i style="height:${Math.max(3, Math.round((w.seconds / top) * 100))}%" title="${esc(label)}"></i>`
      : `<i class="is-zero" title="${esc(label)}"></i>`;
  }).join('');
  const rules = points.rules;
  panel.innerHTML = `
    ${section(UI('Your hours', '你的時數'), `<div class="ac-stats">
      ${stat(hoursFigure(hours.today), HOURS_UNIT(), UI('Today', '今天'))}
      ${stat(hoursFigure(hours.week), HOURS_UNIT(), UI('This week', '本週'))}
      ${stat(hoursFigure(hours.season), HOURS_UNIT(), UI('Season', '本賽季'))}
      ${stat(String(hours.days), '', UI('Days in', '出席天數'))}
    </div>`)}
    ${section(UI('By week', '每週'), weeks.length
      ? `<div class="ac-weeks" role="img" aria-label="${UI(`Hours per week since ${longDay(hours.season_start)}`, `${longDay(hours.season_start)} 起每週的時數`)}">${bars}</div>
         <div class="ac-weeks__axis"><span>${esc(day(weeks[0].week, { day: 'numeric', month: 'short' }))}</span><span>${UI('This week', '本週')}</span></div>`
      : empty(UI('No hours yet this season.', '本賽季還沒有時數。')))}
    ${section(UI('Your points', '你的積分'), `<div class="ac-stats">
      ${stat(String(points.total), '', UI('Total', '總分'))}
      ${stat(String(points.attendance), '', UI('Being in', '出席'))}
      ${stat(String(points.team_days), '', UI('Team days', '團隊日'))}
      ${stat(String(points.penalties), '', UI('Not signing out', '未簽退'))}
      ${stat(String(points.adjustments), '', UI('From the mentors', '指導老師給的'))}
    </div>
    <p class="ac-note">${UI(`A day you are in for at least ${rules.min_minutes} minutes earns ${rules.day}, and ${rules.hour} more per hour; a team day ${rules.team_day} more. Not signing out costs ${Math.abs(rules.no_sign_out)}.`, `一天在場至少 ${rules.min_minutes} 分鐘得 ${rules.day} 分，每小時再加 ${rules.hour} 分；團隊日再加 ${rules.team_day} 分。未簽退扣 ${Math.abs(rules.no_sign_out)} 分。`)}</p>
    ${points.awards?.length ? `<ul class="ac-list">${points.awards.map((a) => `<li>
      <div class="ac-list__main"><b>${a.points > 0 ? '+' : ''}${esc(a.points)}</b> ${esc(a.reason)}<div class="ac-list__sub">${esc(a.awarded_by || '')}${a.awarded_by ? ' · ' : ''}${esc(stamp(a.created_at))}</div></div>
    </li>`).join('')}</ul>` : ''}`)}
    ${section(UI('Your visits', '你的出入紀錄'), `<ul class="ac-list" id="visits"></ul><div class="ac-row ac-gap-s" id="more-visits"></div><div class="ac-error" role="alert" hidden id="visits-error"></div>`)}`;
  drawVisits();
}

function drawVisits() {
  const list = $('#visits');
  const more = $('#more-visits');
  if (!list) return;
  const visits = state.visits || { items: [], more: false };
  list.innerHTML = visits.items.length
    ? visits.items.map(visitRow).join('')
    : `<li class="ac-empty-li">${UI('No visits yet this season.', '本賽季還沒有出入紀錄。')}</li>`;
  more.innerHTML = visits.more ? `<button class="btn btn--ghost" type="button">${UI('Show older visits', '顯示較早的紀錄')}</button>` : '';
  $('button', more)?.addEventListener('click', (event) => busy(event.currentTarget, async () => {
    const last = visits.items[visits.items.length - 1];
    try {
      const older = await api(`visits?before=${encodeURIComponent(last.start)}`);
      state.visits = { items: [...visits.items, ...older.items], more: older.more };
      drawVisits();
    } catch (err) { await failed(err, $('#visits-error')); }
  }));
}

function visitRow(v) {
  const end = v.end ? clock(v.end) : UI('now', '現在');
  const notes = [];
  if (!v.end) notes.push(tag(UI('In now', '在場中'), 'is-good'));
  if (v.auto_signed_out) notes.push(tag(UI("Didn't sign out", '未簽退'), 'is-bad'));
  if (v.signed_out_by_mentor) notes.push(tag(UI('Signed out by a mentor', '由指導老師簽退')));
  const doors = [v.camera_in && UI(`In: ${v.camera_in}`, `進：${v.camera_in}`), v.camera_out && UI(`Out: ${v.camera_out}`, `出：${v.camera_out}`)].filter(Boolean);
  return `<li>
    <div class="ac-list__main"><b>${esc(day(v.day))}</b> · ${esc(clock(v.start))}–${esc(end)}${doors.length ? `<div class="ac-list__sub">${doors.map(esc).join(' · ')}</div>` : ''}</div>
    <div class="ac-list__side">${esc(span(v.seconds))}${notes.length ? `<div class="ac-tags">${notes.join(' ')}</div>` : ''}</div>
  </li>`;
}

// ------------------------------------------------------------------ calendar
const WEEKDAYS = () => (zh() ? ['一', '二', '三', '四', '五', '六', '日'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
const monthShift = (month, n) => {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

function calendarTab(panel, flash) {
  const cal = state.calendar || state.me.calendar;
  const today = cal.today;
  if (!state.picked || !cal.days.some((d) => d.date === state.picked)) {
    state.picked = cal.days.some((d) => d.date === today) ? today : cal.days[0].date;
  }
  const first = cal.days[0].date;
  const lead = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7; // Monday first
  const cells = cal.days.map((d) => {
    const marks = [];
    if (d.seconds) marks.push('<i class="m-in"></i>');
    for (const c of d.classes) marks.push(`<i class="${c.skipped ? 'm-off' : 'm-class'}"></i>`);
    if (d.team_day) marks.push('<i class="m-team"></i>');
    if (d.absence) marks.push('<i class="m-off"></i>');
    const said = [
      longDay(d.date),
      d.seconds ? span(d.seconds) : '',
      d.classes.length ? UI(`${d.classes.length} class${d.classes.length > 1 ? 'es' : ''}`, `${d.classes.length} 堂課`) : '',
      d.team_day ? UI('team day', '團隊日') : '',
      d.absence ? UI("you can't come", '你請假') : '',
    ].filter(Boolean).join(', ');
    return `<button type="button" data-day="${d.date}" aria-pressed="${d.date === state.picked}" aria-label="${esc(said)}" class="${d.date === today ? 'is-today' : ''}">
      <span class="ac-cal__n">${Number(d.date.slice(8))}</span>
      <span class="ac-cal__marks" aria-hidden="true">${marks.join('')}</span>
      ${d.seconds ? `<span class="ac-cal__h" aria-hidden="true">${hoursFigure(d.seconds)}${HOURS_UNIT()}</span>` : ''}
    </button>`;
  });
  const monthName = fmt(`${cal.month}-15T12:00:00Z`, { month: 'long', year: 'numeric' }, 'UTC');
  panel.innerHTML = `
    ${flashBox(flash)}
    <section class="ac-sec">
      <h2 class="ac-vh">${UI('Calendar', '行事曆')}</h2>
      <div class="ac-month">
        <button class="btn btn--ghost" type="button" data-month="-1" aria-label="${UI('Previous month', '上個月')}">←</button>
        <b aria-live="polite">${esc(monthName)}</b>
        <button class="btn btn--ghost" type="button" data-month="1" aria-label="${UI('Next month', '下個月')}">→</button>
      </div>
      <div class="ac-cal">
        ${WEEKDAYS().map((w) => `<span class="ac-cal__dow" aria-hidden="true">${w}</span>`).join('')}
        ${'<span class="ac-cal__pad" aria-hidden="true"></span>'.repeat(lead)}
        ${cells.join('')}
      </div>
      <div class="ac-legend" aria-hidden="true">
        <span><i class="ac-key m-in"></i>${UI('You were in', '你有來')}</span>
        <span><i class="ac-key m-class"></i>${UI('A class', '課')}</span>
        <span><i class="ac-key m-team"></i>${UI('Team day', '團隊日')}</span>
        <span><i class="ac-key m-off"></i>${UI("Can't come, or cancelled", '請假或停課')}</span>
      </div>
      <div class="ac-error" role="alert" hidden id="cal-error"></div>
    </section>
    <section class="ac-sec" id="day" aria-live="polite"></section>`;
  $$('[data-month]', panel).forEach((button) => button.addEventListener('click', () => busy(button, async () => {
    try {
      state.calendar = await api(`calendar?month=${monthShift(cal.month, Number(button.dataset.month))}`);
      state.picked = null;
      calendarTab(panel);
      $(`[data-month="${button.dataset.month}"]`, panel)?.focus();
    } catch (err) { await failed(err, $('#cal-error', panel)); }
  })));
  $$('[data-day]', panel).forEach((button) => button.addEventListener('click', () => {
    state.picked = button.dataset.day;
    $$('[data-day]', panel).forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    drawDay(cal);
  }));
  drawDay(cal);
}

function drawDay(cal) {
  const box = $('#day');
  const d = cal.days.find((x) => x.date === state.picked);
  if (!box || !d) return;
  const today = cal.today;
  const ahead = d.date >= today && d.date <= addDays(today, ABSENCE_DAYS);
  const rows = [];
  if (d.team_day) rows.push(`<li><div class="ac-list__main"><b>${UI('Team day', '團隊日')}</b><div class="ac-list__sub">${esc(d.team_day)}</div></div></li>`);
  rows.push(...d.classes.map((c) => classRow(c, false)));
  if (d.absence) rows.push(`<li><div class="ac-list__main"><b>${d.absence.reason ? esc(UI(`You said you can't come: ${d.absence.reason}`, `你已請假：${d.absence.reason}`)) : UI("You said you can't come.", '你已請假。')}</b></div>
    <div class="ac-list__side">${d.date >= today ? `<button class="btn btn--ghost" type="button" data-can-come="${d.absence.id}">${UI('I can come after all', '我還是可以來')}</button>` : ''}</div></li>`);
  const said = d.date <= today
    ? (d.seconds ? UI(`You were in for ${span(d.seconds)}.`, `你在工作室 ${span(d.seconds)}。`) : (d.date < today ? UI("You weren't in.", '你這天沒有來。') : ''))
    : '';
  box.innerHTML = `<h2>${esc(longDay(d.date))}</h2>
    ${said ? `<p class="ac-note">${said}</p>` : ''}
    ${rows.length ? `<ul class="ac-list">${rows.join('')}</ul>` : (d.classes.length ? '' : empty(UI('No classes for your team.', '你的小組這天沒有課。')))}
    ${ahead && !d.absence ? `<div class="ac-row ac-gap-s"><button class="btn btn--ghost" type="button" data-cant-come="${d.date}">${UI("I can't come this day", '我這天不能來')}</button></div>` : ''}
    <div class="ac-error" role="alert" hidden data-day-error></div>`;
  wireClassActions(box, $('[data-day-error]', box));
}

// ------------------------------------------------------------------ messages
async function messagesTab(panel) {
  panel.innerHTML = `
    ${section(UI('Ask the mentors', '問指導老師'), `<p class="ac-note">${UI('Write to the team’s mentors. Every mentor can read it and answers here; the team app shows the answers too.', '傳訊息給團隊的指導老師。每位指導老師都看得到，並會在這裡回覆；隊伍 App 也看得到回覆。')}</p>
      <ol class="ac-thread" id="thread"><li class="ac-empty-li">${UI('Loading…', '載入中……')}</li></ol>
      <form class="ac-form ac-form--wide" id="write" novalidate>
        <label class="ac-field"><span>${UI('Your message', '你的訊息')}</span><textarea name="body" rows="3" maxlength="1000" placeholder="${UI('Write to the mentors…', '寫給指導老師…')}"></textarea></label>
        <div class="ac-error" role="alert" hidden></div>
        <button class="btn btn--primary" type="submit">${UI('Send', '傳送')}</button>
      </form>`)}`;
  const thread = $('#thread', panel);
  const form = $('#write', panel);
  const error = $('.ac-error', form);
  const draw = (messages) => {
    thread.innerHTML = messages.length
      ? messages.map((m) => `<li class="${m.from_student ? 'is-me' : ''}">
          <div class="ac-thread__who">${m.from_student ? UI('You', '你') : esc(m.author_name)} · ${esc(stamp(m.created_at))}</div>
          <p class="ac-body">${esc(m.body)}</p></li>`).join('')
      : `<li class="ac-empty-li">${UI('No messages yet.', '還沒有訊息。')}</li>`;
  };
  let messages = [];
  try {
    messages = (await api('messages')).messages || [];
    draw(messages);
    // Shown here, the mentors' answers count as read (as in the app): drop the tab's count.
    if (state.me.home?.me) state.me.home.me.unread_messages = 0;
    $('#tab-messages .ac-badge')?.remove();
  } catch (err) {
    thread.innerHTML = '';
    await failed(err, error);
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const body = form.body.value.trim();
    if (!body) { showError(error, plain('message_empty')); form.body.focus(); return; }
    hideError(error);
    busy($('button[type=submit]', form), async () => {
      try {
        const sent = await api('messages', { body });
        messages = [...messages, sent];
        draw(messages);
        form.body.value = '';
      } catch (err) { await failed(err, error); }
    });
  });
}

// ------------------------------------------------------------------ member card
// card: what /api/me says (id, show, made, nickname, hidden, physical, kinds); made in the card maker.
const fee = (amount) => `NT$ ${Number(amount || 0).toLocaleString()}`;
const kindName = (kind) => (zh() ? kind.name.zh || kind.name.en : kind.name.en || kind.name.zh);
const kindNote = (kind) => (zh() ? kind.note?.zh || kind.note?.en : kind.note?.en || kind.note?.zh) || '';

/** The answer of a card call (the hub's myCard) into the page's copy of /api/me. */
function ownCard(d) {
  state.me.person.card = {
    ...state.me.person.card, id: d.id, show: d.show, made: Boolean(d.card), nickname: d.card?.nickname ?? null,
    hidden: d.hidden, physical: d.physical, kinds: d.kinds,
  };
}

function cardSection(card, href) {
  const maker = makerUrl();
  const link = card.id ? `<code>m/?u=${esc(card.id)}</code>` : '';
  const out = [];
  if (card.made) {
    out.push(`<p class="ac-note">${UI(`Your card, ${esc(card.nickname || '')}, is on the site at ${link}. Anyone with the link, or who taps your pin, can see it.`, `你的名片「${esc(card.nickname || '')}」在網站上的 ${link}。拿到連結或嗶到你徽章的人都看得到。`)}</p>`);
    if (card.hidden) out.push(`<div class="ac-error ac-gap-s" role="status">${UI('A mentor took your card down, so it doesn’t open right now. Ask them why; you can still edit it.', '指導老師已將你的名片下架，目前打不開。請詢問原因；你仍然可以編輯它。')}</div>`);
    out.push(`<div class="ac-row ac-gap-s"><a class="btn btn--primary" href="${esc(maker)}">${UI('Edit my card', '編輯我的名片')}</a>${card.hidden ? '' : `<a class="btn btn--ghost" href="${esc(href)}">${UI('Open my card', '打開我的名片')}</a>`}</div>`);
  } else {
    out.push(`<p class="ac-note">${UI('Make your own member card: the page your NFC pin or QR code opens, with your nickname, a photo if you like, and your socials. It goes on the site as soon as you save it.', '自己做一張隊員名片：就是你的 NFC 徽章或 QR 碼會打開的頁面，上面有你的暱稱、（可選的）照片和社群帳號。儲存後就會立刻放到網站上。')}</p>`);
    if (card.id) out.push(`<p class="ac-note">${UI(`Your card’s link: ${link}.`, `你名片的連結：${link}。`)}</p>`);
    out.push(`<div class="ac-row ac-gap-s"><a class="btn btn--primary" href="${esc(maker)}">${UI('Make my member card', '製作我的名片')}</a>${card.id ? `<a class="btn btn--ghost" href="${esc(href)}">${UI('Open my card', '打開我的名片')}</a>` : ''}</div>`);
  }

  if (card.id) {
    out.push(`<p class="ac-note">${UI('Your member card can also show whether you are in the workshop now, and your hours this season. Only if you turn it on; anyone with the card’s link can see it.', '你的隊員名片也可以顯示你現在是否在工作室，以及本賽季的時數。只有你開啟時才會顯示；拿到名片連結的人都看得到。')}</p>
      <label class="ac-switch"><input type="checkbox" id="card-show" ${card.show ? 'checked' : ''}> <span>${UI('Show whether I am in the workshop on my member card', '在我的隊員名片上顯示我是否在工作室')}</span></label>
      <div class="ac-error" role="alert" hidden id="card-error"></div>`);
  }

  const kinds = card.kinds || [];
  const physical = card.physical;
  if (card.made && physical && physical.state !== 'wanted') {
    const done = physical.state === 'handed_over';
    out.push(`<h3 class="ac-sub">${UI('Physical card', '實體名片')}</h3>
      <p class="ac-note">${done
        ? UI(`Your ${esc(kindName(physical.kind))} has been handed to you.`, `你的${esc(kindName(physical.kind))}已經交給你了。`)
        : UI(`Your ${esc(kindName(physical.kind))} is made (${fee(physical.kind.fee)}). A mentor will hand it to you.`, `你的${esc(kindName(physical.kind))}已經做好了（${fee(physical.kind.fee)}），指導老師會交給你。`)}
      ${UI('To change it, ask a mentor.', '要更改請找指導老師。')}</p>`);
  } else if (card.made && (kinds.length || physical)) {
    const chosen = physical?.kind?.id ?? null;
    const options = [...kinds];
    if (physical && !options.some((k) => k.id === chosen)) options.push(physical.kind); // no longer offered, still theirs
    out.push(`<h3 class="ac-sub">${UI('Physical card', '實體名片')}</h3>
      <p class="ac-note">${UI('Would you like a physical card or pin with your card’s link on it? The team makes it; each kind has its fee, which a mentor collects.', '想要一張印有名片連結的實體卡片或徽章嗎？由隊伍製作，每種都有費用，由指導老師收取。')}</p>
      <fieldset class="ac-choices"><legend class="ac-sr">${UI('Physical card', '實體名片')}</legend>
        <label class="ac-switch"><input type="radio" name="physical" value="" ${chosen == null ? 'checked' : ''}> <span>${UI('I don’t need one', '我不需要')}</span></label>
        ${options.map((k) => `<label class="ac-switch"><input type="radio" name="physical" value="${k.id}" ${k.id === chosen ? 'checked' : ''}> <span><b>${esc(kindName(k))}</b> · ${fee(k.fee)}${kindNote(k) ? `<small class="ac-kind-note">${esc(kindNote(k))}</small>` : ''}</span></label>`).join('')}
      </fieldset>
      ${physical ? `<p class="ac-note">${UI('On the list. A mentor will tell you when it is ready.', '已列入清單，做好時指導老師會通知你。')}</p>` : ''}`);
  }
  out.push('<div class="ac-error" role="alert" hidden id="physical-error"></div>');
  if (card.made) out.push(`<div class="ac-row ac-gap-s"><button class="btn btn--ghost" type="button" id="card-delete">${UI('Delete my card', '刪除我的名片')}</button></div>`);
  return out.join('\n');
}

// ------------------------------------------------------------------ account
function accountTab(panel, flash) {
  const { me } = state;
  const account = me.account;
  const card = me.person?.card;
  const cardHref = card?.id ? `/m/?u=${encodeURIComponent(card.id)}${zh() ? '&lang=zh' : ''}` : '';
  const team = me.person ? null : me.team;
  panel.innerHTML = `
    ${flashBox(flash)}
    ${team ? section(UI('In the workshop now', '現在在工作室'), `<div class="ac-stats ac-stats--3">
      ${stat(String(team.students_inside), '', UI('Students', '學生'))}
      ${stat(String(team.mentors_inside), '', UI('Mentors', '指導老師'))}
      ${stat(String(team.guests_inside), '', UI('Guests', '訪客'))}
    </div>
    <p class="ac-note">${UI('This page is for students’ own records. Mentors and admins have everything else in the workshop’s admin panel and the team app.', '這個頁面是給學生看自己紀錄用的。指導老師和管理員請使用工作室的管理介面和隊伍 App。')}</p>`) : ''}
    ${section(UI('Your login', '你的登入資料'), `<dl class="ac-facts">
      <dt>${UI('Username', '帳號')}</dt><dd>${esc(account.username)}</dd>
      <dt>${UI('Kind of account', '帳號類型')}</dt><dd>${esc(named(ROLES, account.role))}</dd>
    </dl>
    <p class="ac-note">${UI('The same username and password sign you in here and in the team app.', '同一組帳號密碼可以登入這裡和隊伍 App。')}</p>`)}
    ${section(UI('Change your username', '更改帳號'), `<form class="ac-form" id="username" novalidate>
      ${field('username', UI('New username', '新帳號'), `value="${esc(account.username)}" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40" required`, UI('2–40 lowercase letters, digits, dots, dashes or underscores.', '2–40 個小寫英文字母、數字、點、連字號或底線。'))}
      ${field('password', UI('Your password', '你的密碼'), `${PASSWORD} autocomplete="current-password" required`)}
      <div class="ac-error" role="alert" ${flash?.where === 'username' ? '' : 'hidden'}>${flash?.where === 'username' ? esc(flash.error) : ''}</div>
      <button class="btn btn--primary" type="submit">${UI('Save the username', '儲存帳號')}</button>
    </form>`)}
    ${section(UI('Change your password', '更改密碼'), `<form class="ac-form" id="password" novalidate>
      ${field('current', UI('Current password', '目前的密碼'), `${PASSWORD} autocomplete="current-password" required`)}
      ${field('new', UI('New password', '新密碼'), `${PASSWORD} autocomplete="new-password" minlength="${MIN_PASSWORD}" required`, UI(`At least ${MIN_PASSWORD} characters.`, `至少 ${MIN_PASSWORD} 個字元。`))}
      ${field('again', UI('New password again', '再輸入一次新密碼'), `${PASSWORD} autocomplete="new-password" required`)}
      ${showPasswords()}
      <p class="ac-note">${UI('Anywhere else you are signed in with this password (the team app, other browsers) signs out.', '用這組密碼登入的其他地方（隊伍 App、其他瀏覽器）都會被登出。')}</p>
      <div class="ac-error" role="alert" hidden></div>
      <button class="btn btn--primary" type="submit">${UI('Change the password', '更改密碼')}</button>
    </form>`)}
    ${me.person ? section(UI('Your member card', '你的隊員名片'), cardSection(card || {}, cardHref)) : ''}
    ${section(UI('Sign out', '登出'), `<p class="ac-note">${UI('Signing out here doesn’t sign out the team app.', '在這裡登出不會登出隊伍 App。')}</p>
      <div class="ac-row ac-gap-s"><button class="btn btn--ghost" type="button" id="signout">${UI('Sign out', '登出')}</button></div>`)}`;

  const nameForm = $('#username', panel);
  nameForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const error = $('.ac-error', nameForm);
    const username = nameForm.username.value.trim().toLowerCase();
    if (!username || !nameForm.password.value) { showError(error, plain('bad_request')); return; }
    hideError(error);
    busy($('button[type=submit]', nameForm), async () => {
      try {
        const done = await api('username', { username, password: nameForm.password.value });
        state.me.account = done.account;
        showPage({ note: UI(`Your username is now ${done.account.username}.`, `你的帳號已改為 ${done.account.username}。`) });
      } catch (err) { await failed(err, error); }
    });
  });

  const passForm = $('#password', panel);
  wireShowPasswords(passForm);
  passForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const error = $('.ac-error', passForm);
    hideError(error);
    if (!passForm.current.value) { showError(error, plain('bad_request')); passForm.current.focus(); return; }
    if (passForm.new.value.length < MIN_PASSWORD) { showError(error, plain('weak_password').replace('{min}', MIN_PASSWORD)); passForm.new.focus(); return; }
    if (passForm.new.value !== passForm.again.value) { showError(error, UI("The two new passwords aren't the same.", '兩次輸入的新密碼不一樣。')); passForm.again.focus(); return; }
    busy($('button[type=submit]', passForm), async () => {
      try {
        const done = await api('password', { current: passForm.current.value, new: passForm.new.value });
        state.me.account = done.account;
        showPage({ note: UI('Your password is changed. Other places signed in with the old one are signed out.', '你的密碼已更改。用舊密碼登入的其他地方都已登出。') });
      } catch (err) { await failed(err, error); }
    });
  });

  // The physical card: a kind (with its fee) or "I don't need one".
  const radios = [...panel.querySelectorAll('input[name="physical"]')];
  for (const radio of radios) {
    radio.addEventListener('change', () => {
      const error = $('#physical-error', panel);
      hideError(error);
      const kind = radio.value ? Number(radio.value) : null;
      for (const r of radios) r.disabled = true;
      api('mycard/physical', { kind })
        .then((done) => {
          ownCard(done);
          showPage({ note: kind ? UI('Your physical card is on the list. A mentor will tell you when it is ready.', '你的實體名片已列入清單。做好時指導老師會通知你。') : UI('Noted: you don’t need a physical card.', '已記下：你不需要實體名片。') });
        })
        .catch(async (err) => {
          for (const r of radios) { r.disabled = false; r.checked = r.defaultChecked; }
          await failed(err, error);
        });
    });
  }

  $('#card-delete', panel)?.addEventListener('click', (e) => {
    if (!confirm(UI('Delete your member card? It stops opening straight away. Its link stays yours, so you can make a new card later.', '要刪除你的隊員名片嗎？名片會立刻打不開。連結仍然屬於你，之後可以再做一張。'))) return;
    busy(e.currentTarget, async () => {
      try {
        ownCard(await api('mycard/delete', {}));
        showPage({ note: UI('Your member card is deleted.', '你的隊員名片已刪除。') });
      } catch (err) { await failed(err, $('#physical-error', panel)); }
    });
  });

  $('#card-show', panel)?.addEventListener('change', (event) => {
    const box = event.currentTarget;
    const error = $('#card-error', panel);
    hideError(error);
    box.disabled = true;
    api('card', { show: box.checked })
      .then((done) => { state.me.person.card = { ...state.me.person.card, ...done.card }; box.checked = done.card.show; })
      .catch(async (err) => { box.checked = !box.checked; await failed(err, error); })
      .finally(() => { if (box.isConnected) box.disabled = false; });
  });

  $('#signout', panel).addEventListener('click', (e) => busy(e.currentTarget, signOut));
}

// ------------------------------------------------------------------ coming back to the tab
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (state.phase === 'offline') { start(); return; }
  if (state.phase === 'page' && Date.now() - state.loadedAt > STALE && !typing()) refresh();
});
// Something typed and not sent yet: a reload would lose it.
const typing = () => $$('input:not([type=checkbox]), textarea', view).some((el) => el.value && el.value !== el.defaultValue);

// Y2K: the language switched on this address. Draw the view again in it (a signed-in page from what it
// already has; anything else asks again).
if (Y2K) {
  let first = true;
  onLang(() => {
    if (first) { first = false; return; }
    if (state.phase === 'page' && state.me) showPage();
    else if (state.phase === 'signin') showSignIn();
    else if (state.phase === 'first') showFirst();
    else start();
  });
}

start();
