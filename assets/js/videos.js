// Click-to-play for the video cards (content.js videoCard). Until a card is pressed nothing is loaded from
// YouTube except its picture; pressing it swaps the picture for YouTube's privacy-enhanced player
// (youtube-nocookie.com), playing. Used by the content pages (page.js) and the home page (main.js).
export function initVideos(root) {
  root.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[data-yt]');
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const id = a.dataset.yt;
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return;
    e.preventDefault();
    const f = document.createElement('iframe');
    f.className = 'vid__player';
    f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
    f.title = a.closest('.vid')?.querySelector('.vid__title')?.textContent || 'YouTube video';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    a.replaceWith(f);
    f.focus();
  });
}
