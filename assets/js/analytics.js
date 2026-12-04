// Cloudflare Web Analytics: page views and visitor counts without cookies or personal data.
// Off until SITE.analytics in data.js holds the site's token (see docs/MARKETING.md). The
// dashboard is at Cloudflare → Analytics & Logs → Web Analytics.
import { SITE } from './data.js';

export function initAnalytics() {
  const token = (SITE.analytics || '').trim();
  if (!token || document.querySelector('script[data-cf-beacon]')) return;
  if (/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname)) return; // not while previewing locally
  const s = document.createElement('script');
  s.defer = true;
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', JSON.stringify({ token }));
  document.head.append(s);
}
