// The website's only server code. Everything under /api/ goes to the hub (worker/hub.js); the rest of
// the site is static files, which Cloudflare serves without running this at all (wrangler.jsonc).
//
// Accounts live on the workshop's check-in server (catfem/FCguestsys), never here: that server opens a
// WebSocket to /api/hub/link, and signing in and the personal page (account/) are calls through it.
export { Hub } from './hub.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      // One hub for the whole site: it holds the one link to the workshop.
      return env.HUB.get(env.HUB.idFromName('hub')).fetch(request);
    }
    // Not a file and not the API: the cat (404.html, from not_found_handling).
    return env.ASSETS.fetch(request);
  },
};
