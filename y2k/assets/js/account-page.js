// The Y2K edition's team sign-in (y2k/account/): this edition's nav bar and footer around the main sign-in
// page's script, account/account.js, which draws #view and switches the language on the spot here
// (<html data-edition="y2k">). Not page.js: that one binds its own language toggle.
import { SITE } from './data.js';
import { HAS_VIDEOS } from '../../../assets/js/content.js';
import { initMenu, initProgress } from './nav.js';
import '../../../account/account.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// The footer's links, as on the other Y2K pages (page.js renderFooter).
const links = document.getElementById('footer-links');
if (links) {
  links.innerHTML = [
    [`https://www.instagram.com/${SITE.instagram}/`, `Instagram @${SITE.instagram}`],
    [SITE.facebook, 'Facebook'],
    [SITE.youtube, 'YouTube'],
    [SITE.tba, 'The Blue Alliance'],
    [SITE.frcEvents, 'FRC Events'],
    [SITE.github, 'GitHub'],
  ].filter(([h]) => h).map(([h, l]) => `<li><a href="${esc(h)}" target="_blank" rel="noopener">${esc(l)}</a></li>`).join('');
}
// The Videos page and its links stay hidden until the main data.js has a video.
document.querySelectorAll('[data-page-link="videos"]').forEach((a) => {
  a.hidden = !HAS_VIDEOS;
  if (a.parentElement.tagName === 'LI') a.parentElement.hidden = !HAS_VIDEOS;
});

initMenu();
initProgress();
