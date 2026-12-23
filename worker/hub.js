// The hub: one Durable Object for the whole site, with its own small SQLite database.
//
// * The link. The workshop's check-in server (catfem/FCguestsys) opens a WebSocket to /api/hub/link
//   and keeps it open, so the workshop needs no open port or tunnel. It proves itself with an HMAC of
//   the current time made with WORKSHOP_KEY (a Cloudflare secret; the same key is in the workshop's
//   admin panel, System > Team website). The hub sends calls through the link and the workshop answers:
//     hub → workshop   {"type": "call", "id": "…", "method": "login", "params": {…}}
//     workshop → hub   {"type": "result", "id": "…", "ok": true, "data": {…}}
//                      {"type": "result", "id": "…", "ok": false, "status": 401, "error": {"code": "…", …}}
//                      {"type": "hello", "app": "fcguestsys", "version": "…"}
//                      {"type": "cards", "cards": {"<card id>": {"state": "in", "since": "…", …}}}
// * Sessions. Signing in asks the workshop to check the username and password; the hub then keeps a
//   session (a random token in an HttpOnly cookie, stored here only as its SHA-256) with the account's
//   number and session version. Each page request asks the workshop again, which ends the session when
//   the password changed or the account was turned off. Passwords are never stored here.
//                      {"type": "profiles", "profiles": {"<card id>": {…}}, "all": […]}  (the last part has "all")
//                      {"type": "photo", "hash": "…", "data": "<base64 JPEG>"}
//     hub → workshop   {"type": "need_photos", "hashes": ["…"]}
// * Member cards. The workshop sends the in/out status of members who turned it on (m/?u=<id>), and
//   the cards members made themselves in the card maker (m/make.html, signed in), with their photos.
//   Those cards are public pages, kept here so they open while the workshop is off.
//
// Nobody's hours, visits or messages are kept here: with the workshop server off, the account page
// says that signing in is not available right now (and that a signed-in visitor's page can't be shown).
import { DurableObject } from 'cloudflare:workers';
import { MEMBERS } from '../m/members.js';

const DAY = 86400e3;
const SESSION_DAYS = 30;
const CALL_TIMEOUT = 8000; // ms for the workshop to answer a call
const LINK_WINDOW = 600; // seconds either side of now that a link signature counts (clocks drift)
// Wrong passwords per visitor address, across usernames. A whole school can share one address, so only
// failures count; the workshop also allows 5 per address and username every 5 minutes.
const TRIES = { max: 30, window: 10 * 60e3 };
const CLEAN_EVERY = 6 * 3600e3;
const CARD_ID = /^[a-z0-9-]{2,32}$/;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const PHOTO_HASH = /^[0-9a-f]{16,64}$/;
const PROFILE_MAX = 12000; // characters of one card's JSON
const PHOTO_MAX = 700000; // characters of base64: the maker sends a JPEG of about 100 kB
const PHOTOS_PER_ASK = 50;
// The cards in m/members.js are the site's own: nobody else can take their names.
const STATIC_IDS = new Set(MEMBERS.map((m) => m && m.id).filter(Boolean));

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (text) => hex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
const newToken = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
}
// Errors look like the workshop's own: { code, detail, params }. The pages translate the code.
const fail = (status, code, detail, headers) => json(status, { code, detail }, headers);

class BadRequest extends Error {}

/** A JSON object from the request (small), or BadRequest. */
async function readBody(request, max = 4096) {
  const text = await request.text();
  if (text.length > max) throw new BadRequest('too long');
  let body;
  try { body = JSON.parse(text || '{}'); } catch { throw new BadRequest('not JSON'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequest('not an object');
  return body;
}
const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');

// The session cookie. On https it gets the __Host- prefix (this site only, every path, Secure); plain
// http is only `wrangler dev` on this computer.
const cookieName = (url) => (url.protocol === 'https:' ? '__Host-session' : 'session');
function readCookie(request, name) {
  for (const part of (request.headers.get('Cookie') || '').split(';')) {
    const at = part.indexOf('=');
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return null;
}
const cookie = (url, value, maxAge) => `${cookieName(url)}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`
  + (url.protocol === 'https:' ? '; Secure' : '');

// The member's own card, as the maker and the account page use it.
const myCard = (d) => ({
  id: d.id ?? null, show: Boolean(d.show), card: d.card ?? null, photo: d.photo ?? null, hidden: Boolean(d.hidden),
  physical: d.physical ?? null, kinds: Array.isArray(d.kinds) ? d.kinds : [],
});

// What the page may know about the account: not its number or session version.
const publicAccount = (a) => ({
  username: a.username, display_name: a.display_name, role: a.role, must_change_password: Boolean(a.must_change_password),
});

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.pending = new Map(); // call id → { resolve, timer, ws }
    this.sql.exec('CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, account INTEGER NOT NULL, version INTEGER NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS sessions_account ON sessions (account)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS cards (id TEXT PRIMARY KEY, body TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS seen (sig TEXT PRIMARY KEY, expires INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS tries (who TEXT PRIMARY KEY, count INTEGER NOT NULL, reset INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS profiles (id TEXT PRIMARY KEY, body TEXT NOT NULL, photo TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS photos (hash TEXT PRIMARY KEY, data BLOB NOT NULL)');
  }

  async fetch(request) {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/api/hub/link') return await this.openLink(request);
      if (request.method === 'POST' && !this.fromThisSite(request, url)) {
        return fail(403, 'cross_site', 'This request did not come from this site.');
      }
      switch (`${request.method} ${url.pathname}`) {
        case 'GET /api/hub': return this.hubState();
        case 'GET /api/status': return this.cardStatus(url);
        case 'GET /api/card': return this.profile(url);
        case 'GET /api/card/photo': return this.photo(url);
        case 'GET /api/mycard': return await this.relay(request, url, 'card_mine', {}, myCard);
        case 'POST /api/mycard': {
          const body = await readBody(request, 16000);
          const id = text(body.card_id, 40).trim().toLowerCase();
          if (STATIC_IDS.has(id)) return fail(409, 'card_id_taken', 'That card name is taken.');
          if (!body.card || typeof body.card !== 'object' || Array.isArray(body.card)) throw new BadRequest('card');
          return await this.relayCard(request, url, 'card_save', { card_id: id, card: body.card });
        }
        case 'POST /api/mycard/photo': {
          const body = await readBody(request, PHOTO_MAX + 200);
          if (body.photo !== null && !(typeof body.photo === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(body.photo))) throw new BadRequest('photo');
          return await this.relayCard(request, url, 'card_photo', { photo: body.photo });
        }
        case 'POST /api/mycard/delete': return await this.relayCard(request, url, 'card_delete', {});
        case 'POST /api/mycard/physical': {
          const body = await readBody(request);
          if (body.kind !== null && !Number.isInteger(body.kind)) throw new BadRequest('kind');
          return await this.relayCard(request, url, 'card_physical', { kind: body.kind });
        }
        case 'POST /api/login': return await this.login(request, url);
        case 'POST /api/logout': return await this.logout(request, url);
        case 'GET /api/me':
          return await this.relay(request, url, 'me', {}, (d) => ({ ...d, account: publicAccount(d.account) }));
        case 'GET /api/calendar': {
          const month = url.searchParams.get('month') || '';
          if (!/^\d{4}-\d{2}$/.test(month)) throw new BadRequest('month');
          return await this.relay(request, url, 'calendar', { month });
        }
        case 'GET /api/visits': {
          const before = url.searchParams.get('before') || '';
          if (Number.isNaN(Date.parse(before))) throw new BadRequest('before');
          return await this.relay(request, url, 'visits', { before });
        }
        case 'POST /api/password': return await this.changePassword(request, url);
        case 'POST /api/username': {
          const body = await readBody(request);
          return await this.relay(request, url, 'username',
            { username: text(body.username, 40), password: text(body.password, 200) },
            (d) => ({ account: publicAccount(d.account) }));
        }
        case 'POST /api/absence': {
          const body = await readBody(request);
          return await this.relay(request, url, 'absence', { day: text(body.day, 10), reason: text(body.reason, 200) });
        }
        case 'POST /api/absence/remove': {
          const body = await readBody(request);
          if (!Number.isInteger(body.absence)) throw new BadRequest('absence');
          return await this.relay(request, url, 'absence_remove', { absence: body.absence });
        }
        case 'POST /api/card': {
          const body = await readBody(request);
          return await this.relay(request, url, 'card', { show: body.show === true });
        }
        case 'GET /api/messages': return await this.relay(request, url, 'messages', {});
        case 'POST /api/messages': {
          const body = await readBody(request);
          return await this.relay(request, url, 'message', { body: text(body.body, 2000) });
        }
        default:
          return fail(404, 'not_found', 'Nothing here.');
      }
    } catch (err) {
      if (err instanceof BadRequest) return fail(400, 'bad_request', 'That request is not complete.');
      console.error('hub', err);
      return fail(500, 'server_error', 'Something went wrong on the website.');
    }
  }

  // Browsers say where a request came from. A POST from another site is refused, and a JSON body
  // can't be sent from another site's form; the cookie is SameSite=Lax as well.
  fromThisSite(request, url) {
    const site = request.headers.get('Sec-Fetch-Site');
    if (site && site !== 'same-origin') return false;
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) return false;
    return (request.headers.get('Content-Type') || '').startsWith('application/json');
  }

  // ------------------------------------------------------------------ the workshop link
  async openLink(request) {
    if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') {
      return fail(426, 'workshop_only', 'This address is for the workshop server.');
    }
    const key = this.env.WORKSHOP_KEY;
    if (!key) return fail(503, 'website_not_set_up', 'Add the WORKSHOP_KEY secret in Cloudflare first.');
    const m = /^Workshop (\d{9,12})\.([0-9a-f]{64})$/.exec(request.headers.get('Authorization') || '');
    if (!m) return fail(401, 'key_refused', 'Wrong key.');
    const stamp = Number(m[1]);
    if (Math.abs(Date.now() / 1000 - stamp) > LINK_WINDOW) return fail(401, 'key_refused', 'Check the clock of the workshop server.');
    const hmac = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const signature = Uint8Array.from(m[2].match(/../g), (pair) => parseInt(pair, 16));
    if (!(await crypto.subtle.verify('HMAC', hmac, signature, enc.encode(`8806-link:${stamp}`)))) {
      return fail(401, 'key_refused', 'Wrong key.');
    }
    // Each signature opens one link: a copied header can't open a second one.
    if (this.sql.exec('SELECT 1 FROM seen WHERE sig = ?', m[2]).toArray().length) return fail(401, 'key_refused', 'Used before.');
    this.sql.exec('INSERT INTO seen (sig, expires) VALUES (?, ?)', m[2], Date.now() + 2 * LINK_WINDOW * 1000);

    // The newest connection wins: an older one may be dead without having said so.
    for (const old of this.ctx.getWebSockets('workshop')) {
      try { old.close(4000, 'A newer link from the workshop replaced this one.'); } catch { /* already closed */ }
    }
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], ['workshop']);
    pair[1].serializeAttachment({ since: Date.now() });
    await this.keepClean();
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  /** The open link to the workshop, or null. */
  link(except = null) {
    let best = null;
    let bestSince = -1;
    for (const ws of this.ctx.getWebSockets('workshop')) {
      if (ws === except || ws.readyState !== 1) continue; // 1: open
      const since = ws.deserializeAttachment()?.since ?? 0;
      if (since > bestSince) { best = ws; bestSince = since; }
    }
    return best;
  }

  /** Ask the workshop. Resolves with its result message, or { offline } / { timeout }. */
  call(method, params) {
    const ws = this.link();
    if (!ws) return Promise.resolve({ offline: true });
    const id = crypto.randomUUID();
    return new Promise((resolve) => {
      const timer = setTimeout(() => { this.pending.delete(id); resolve({ timeout: true }); }, CALL_TIMEOUT);
      this.pending.set(id, { resolve, timer, ws });
      try {
        ws.send(JSON.stringify({ type: 'call', id, method, params }));
      } catch {
        clearTimeout(timer);
        this.pending.delete(id);
        resolve({ offline: true });
      }
    });
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== 'string') return;
    let msg;
    try { msg = JSON.parse(message); } catch { return; }
    if (msg?.type === 'result') {
      const waiting = this.pending.get(msg.id);
      if (!waiting) return; // too late: that call timed out
      this.pending.delete(msg.id);
      clearTimeout(waiting.timer);
      waiting.resolve(msg);
    } else if (msg?.type === 'cards') {
      this.saveCards(msg.cards);
    } else if (msg?.type === 'profiles') {
      this.saveProfiles(msg.profiles, msg.all);
      this.askForPhotos(ws);
    } else if (msg?.type === 'photo') {
      this.savePhoto(msg.hash, msg.data);
    } else if (msg?.type === 'hello') {
      ws.serializeAttachment({ ...(ws.deserializeAttachment() || {}), version: text(msg.version, 40) });
    }
  }

  async webSocketClose(ws) {
    this.dropped(ws);
    try { ws.close(1000, 'Closed'); } catch { /* already closed */ }
  }

  async webSocketError(ws) {
    this.dropped(ws);
  }

  dropped(ws) {
    for (const [id, waiting] of this.pending) {
      if (waiting.ws !== ws) continue;
      this.pending.delete(id);
      clearTimeout(waiting.timer);
      waiting.resolve({ offline: true });
    }
    // Without the workshop the cards' status would only get old: forget it (it comes back with the link).
    if (!this.link(ws)) this.sql.exec('DELETE FROM cards');
  }

  hubState() {
    const ws = this.link();
    return json(200, { online: Boolean(ws), since: ws ? new Date(ws.deserializeAttachment()?.since ?? Date.now()).toISOString() : null });
  }

  // ------------------------------------------------------------------ member cards
  saveCards(cards) {
    if (!cards || typeof cards !== 'object' || Array.isArray(cards)) return;
    const rows = [];
    for (const [id, card] of Object.entries(cards).slice(0, 1000)) {
      if (!CARD_ID.test(id) || !card || (card.state !== 'in' && card.state !== 'out')) continue;
      if (typeof card.since !== 'string' || Number.isNaN(Date.parse(card.since))) continue;
      const body = { state: card.state, since: card.since };
      if (typeof card.lastIn === 'string' && !Number.isNaN(Date.parse(card.lastIn))) body.lastIn = card.lastIn;
      if (Number.isFinite(card.hours)) body.hours = card.hours;
      rows.push([id, JSON.stringify(body)]);
    }
    this.ctx.storage.transactionSync(() => {
      this.sql.exec('DELETE FROM cards');
      for (const [id, body] of rows) this.sql.exec('INSERT INTO cards (id, body) VALUES (?, ?)', id, body);
    });
  }

  // GET /api/status?u=<card id>: what m/js/status.js shows on a member card. Only members who turned
  // it on in their account are listed; everyone else, and every card while the workshop is off, is 404/503.
  cardStatus(url) {
    const id = url.searchParams.get('u') || '';
    if (!CARD_ID.test(id)) return fail(404, 'not_found', 'No such card.');
    if (!this.link()) return fail(503, 'workshop_offline', 'The workshop server is offline.');
    const row = this.sql.exec('SELECT body FROM cards WHERE id = ?', id).toArray()[0];
    if (!row) return fail(404, 'not_found', 'This card does not show its status.');
    return json(200, JSON.parse(row.body));
  }

  // ------------------------------------------------------------------ cards members made
  /** One card from the workshop, checked, or null. */
  static cleanProfile(id, card) {
    if (!CARD_ID.test(id) || STATIC_IDS.has(id) || !card || typeof card !== 'object' || Array.isArray(card)) return null;
    if (typeof card.nickname !== 'string' || !card.nickname) return null;
    const photo = typeof card.photo === 'string' && PHOTO_HASH.test(card.photo) ? card.photo : null;
    const body = { ...card };
    delete body.photo;
    delete body.id;
    delete body.no;
    delete body.demo;
    const json = JSON.stringify(body);
    return json.length > PROFILE_MAX ? null : { body: json, photo };
  }

  putProfile(id, card) {
    const clean = Hub.cleanProfile(id, card);
    if (!clean) return;
    this.sql.exec('INSERT INTO profiles (id, body, photo) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET body = excluded.body, photo = excluded.photo',
      id, clean.body, clean.photo);
  }

  saveProfiles(profiles, all) {
    if (!profiles || typeof profiles !== 'object' || Array.isArray(profiles)) return;
    this.ctx.storage.transactionSync(() => {
      for (const [id, card] of Object.entries(profiles).slice(0, 2000)) this.putProfile(id, card);
      if (Array.isArray(all)) {
        // The last part lists every published card: the others were deleted or taken down.
        const keep = new Set(all.filter((id) => typeof id === 'string'));
        for (const { id } of this.sql.exec('SELECT id FROM profiles').toArray()) {
          if (!keep.has(id)) this.sql.exec('DELETE FROM profiles WHERE id = ?', id);
        }
      }
      this.dropUnusedPhotos();
    });
  }

  dropUnusedPhotos() {
    this.sql.exec('DELETE FROM photos WHERE hash NOT IN (SELECT photo FROM profiles WHERE photo IS NOT NULL)');
  }

  /** Ask the workshop for the photos of cards that have none here yet, PHOTOS_PER_ASK at a time. */
  askForPhotos(ws = this.link()) {
    if (!ws) return;
    const missing = this.sql.exec('SELECT DISTINCT photo FROM profiles WHERE photo IS NOT NULL AND photo NOT IN (SELECT hash FROM photos) LIMIT ?', PHOTOS_PER_ASK)
      .toArray().map((r) => r.photo);
    if (!missing.length) return;
    try {
      ws.send(JSON.stringify({ type: 'need_photos', hashes: missing }));
      this.asked = new Set(missing); // the next batch is asked for when these are here
    } catch { /* the link dropped: asked again when it is back */ }
  }

  savePhoto(hash, data) {
    if (typeof hash !== 'string' || !PHOTO_HASH.test(hash) || typeof data !== 'string' || data.length > PHOTO_MAX) return;
    if (!this.sql.exec('SELECT 1 FROM profiles WHERE photo = ?', hash).toArray().length) return; // not asked for
    let bytes;
    try { bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)); } catch { return; }
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return; // JPEG only
    this.sql.exec('INSERT OR REPLACE INTO photos (hash, data) VALUES (?, ?)', hash, bytes.buffer);
    if (this.asked?.delete(hash) && !this.asked.size) this.askForPhotos();
  }

  // GET /api/card?u=<id>: a card a member made (m/js/page.js asks when the id is not in members.js).
  profile(url) {
    const id = url.searchParams.get('u') || '';
    if (!CARD_ID.test(id)) return fail(404, 'not_found', 'No such card.');
    const row = this.sql.exec('SELECT body, photo FROM profiles WHERE id = ?', id).toArray()[0];
    if (!row) return fail(404, 'not_found', 'No such card.');
    const card = { id, ...JSON.parse(row.body) };
    if (row.photo && this.sql.exec('SELECT 1 FROM photos WHERE hash = ?', row.photo).toArray().length) card.photo = row.photo;
    return json(200, card, { 'Cache-Control': 'public, max-age=30' });
  }

  // GET /api/card/photo?h=<hash>: a card's photo. Its address changes with the photo, so it can be kept.
  photo(url) {
    const hash = url.searchParams.get('h') || '';
    if (!PHOTO_HASH.test(hash)) return fail(404, 'not_found', 'No such photo.');
    const row = this.sql.exec('SELECT data FROM photos WHERE hash = ?', hash).toArray()[0];
    if (!row) return fail(404, 'not_found', 'No such photo.');
    return new Response(row.data, {
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'",
      },
    });
  }

  /** A call that changes the member's own card: the hub's copy follows the workshop's answer at once. */
  async relayCard(request, url, method, params) {
    const session = await this.session(request, url);
    if (!session) return this.signedOut(url);
    const result = await this.call(method, { account: session.account, version: session.version, ...params });
    if (result.ok && result.data && CARD_ID.test(result.data.id || '')) {
      if (result.data.published) this.putProfile(result.data.id, result.data.published);
      else this.sql.exec('DELETE FROM profiles WHERE id = ?', result.data.id);
      this.dropUnusedPhotos();
      this.askForPhotos();
    }
    return this.answer(result, session, url, myCard);
  }

  // ------------------------------------------------------------------ sessions
  async session(request, url) {
    const token = readCookie(request, cookieName(url));
    if (!token || !TOKEN.test(token)) return null;
    const hash = await sha256(token);
    const row = this.sql.exec('SELECT account, version, expires FROM sessions WHERE hash = ?', hash).toArray()[0];
    if (!row) return null;
    if (row.expires < Date.now()) {
      this.sql.exec('DELETE FROM sessions WHERE hash = ?', hash);
      return null;
    }
    return { hash, account: row.account, version: row.version };
  }

  signedOut(url) {
    return fail(401, 'signed_out', 'Sign in first.', { 'Set-Cookie': cookie(url, '', 0) });
  }

  /** The workshop's answer as a response (its errors as they are, the session ended where it says so). */
  answer(result, session, url, shape = (data) => data) {
    if (result.offline) return fail(503, 'workshop_offline', 'The workshop server is offline.');
    if (result.timeout) return fail(504, 'workshop_timeout', 'The workshop server did not answer in time.');
    if (!result.ok) {
      const error = result.error && typeof result.error === 'object' ? result.error : { code: 'server_error', detail: 'The workshop server could not answer.' };
      if (session && error.code === 'session_ended') {
        this.sql.exec('DELETE FROM sessions WHERE hash = ?', session.hash);
        return json(401, error, { 'Set-Cookie': cookie(url, '', 0) });
      }
      const status = Number.isInteger(result.status) && result.status >= 400 && result.status < 600 ? result.status : 500;
      return json(status, error);
    }
    return json(200, shape(result.data));
  }

  async relay(request, url, method, params, shape) {
    const session = await this.session(request, url);
    if (!session) return this.signedOut(url);
    const result = await this.call(method, { account: session.account, version: session.version, ...params });
    return this.answer(result, session, url, shape);
  }

  /** Failed sign-ins from the visitor's address: kept as a hash, for ten minutes. */
  async tries(request) {
    const who = (await sha256(`tries:${request.headers.get('CF-Connecting-IP') || 'local'}`)).slice(0, 32);
    this.sql.exec('DELETE FROM tries WHERE reset < ?', Date.now());
    const row = this.sql.exec('SELECT count FROM tries WHERE who = ?', who).toArray()[0];
    return { who, blocked: Boolean(row && row.count >= TRIES.max) };
  }

  failedTry(who) {
    this.sql.exec('INSERT INTO tries (who, count, reset) VALUES (?, 1, ?) ON CONFLICT (who) DO UPDATE SET count = count + 1',
      who, Date.now() + TRIES.window);
  }

  async login(request, url) {
    const body = await readBody(request);
    const username = text(body.username, 80).trim();
    const password = text(body.password, 200);
    if (!username || !password) throw new BadRequest('username and password');
    if (!this.link()) return fail(503, 'workshop_offline', 'The workshop server is offline.');
    const tries = await this.tries(request);
    if (tries.blocked) return fail(429, 'too_many_attempts', 'Too many attempts. Try again later.');
    // The workshop throttles wrong passwords per address and username, so it gets the visitor's address.
    const client = request.headers.get('CF-Connecting-IP') || 'local';
    const result = await this.call('login', { username, password, client });
    if (!result.ok) {
      if (result.error?.code === 'invalid_credentials') this.failedTry(tries.who);
      return this.answer(result, null, url);
    }
    const account = result.data?.account;
    if (!account || !Number.isInteger(account.id) || !Number.isInteger(account.version)) {
      return fail(502, 'server_error', 'The workshop server sent something unexpected.');
    }
    const token = newToken();
    const now = Date.now();
    this.sql.exec('INSERT INTO sessions (hash, account, version, created, expires) VALUES (?, ?, ?, ?, ?)',
      await sha256(token), account.id, account.version, now, now + SESSION_DAYS * DAY);
    await this.keepClean();
    return json(200, { account: publicAccount(account) }, { 'Set-Cookie': cookie(url, token, SESSION_DAYS * 86400) });
  }

  async logout(request, url) {
    const session = await this.session(request, url);
    if (session) this.sql.exec('DELETE FROM sessions WHERE hash = ?', session.hash);
    return json(200, { signed_out: true }, { 'Set-Cookie': cookie(url, '', 0) });
  }

  async changePassword(request, url) {
    const session = await this.session(request, url);
    if (!session) return this.signedOut(url);
    const body = await readBody(request);
    const result = await this.call('password', {
      account: session.account, version: session.version, current: text(body.current, 200), new: text(body.new, 200),
    });
    if (result.ok && Number.isInteger(result.data?.account?.version)) {
      // The workshop ended every other session of this account; this one goes on.
      this.sql.exec('UPDATE sessions SET version = ? WHERE hash = ?', result.data.account.version, session.hash);
      this.sql.exec('DELETE FROM sessions WHERE account = ? AND hash != ?', session.account, session.hash);
    }
    return this.answer(result, session, url, (d) => ({ account: publicAccount(d.account) }));
  }

  // ------------------------------------------------------------------ housekeeping
  async keepClean() {
    if ((await this.ctx.storage.getAlarm()) == null) await this.ctx.storage.setAlarm(Date.now() + CLEAN_EVERY);
  }

  async alarm() {
    const now = Date.now();
    this.sql.exec('DELETE FROM sessions WHERE expires < ?', now);
    this.sql.exec('DELETE FROM seen WHERE expires < ?', now);
    this.sql.exec('DELETE FROM tries WHERE reset < ?', now);
    const left = this.sql.exec('SELECT (SELECT COUNT(*) FROM sessions) + (SELECT COUNT(*) FROM seen) + (SELECT COUNT(*) FROM tries) AS n').one().n;
    if (left) await this.ctx.storage.setAlarm(now + CLEAN_EVERY);
  }
}
