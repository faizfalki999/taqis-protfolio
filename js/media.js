/**
 * Lighter media for the whole site (public pages and admin).
 * Cloudinary keeps the original upload and serves smaller copies of it, made on
 * first request and then stored. Only the size of what visitors download changes.
 */
window.TaqiMedia = (function () {
  const COVER = 'c_limit,w_800,f_auto,q_auto';
  const LIGHTBOX = 'c_limit,w_2000,h_2000,f_auto,q_auto';

  // Some editors save a vertical video as a square file plus a "stretch me to 9:16" note.
  // Resizing makes Cloudinary drop that note and the video comes out squashed, so
  // videos are only resized when they are bigger than 1920px.
  const PREVIEW = 'so_0,du_8,ac_none,vc_h264,q_auto:eco'; // first 8 seconds, silent
  const PREVIEW_RESIZED = 'so_0,du_8,c_limit,w_1280,h_1280,ac_none,vc_h264,q_auto:eco';
  const FULL = 'vc_h264,q_auto:good';
  const FULL_RESIZED = 'c_limit,w_1920,h_1920,vc_h264,q_auto:good';
  const ALL = [COVER, LIGHTBOX, PREVIEW, PREVIEW_RESIZED, FULL, FULL_RESIZED];

  // Long videos uploaded before durations were saved. They are already light per
  // second, and converting them would use up a lot of the Cloudinary allowance.
  const KEEP_ORIGINAL = ['a5dnkbjrakq1iwnqahhg', 'e6xp27pqh2gnw3womfoz', 'eyjxj8mswqld5w2s38u4'];

  function original(url) {
    return ALL.reduce((u, t) => u.replace('/upload/' + t + '/', '/upload/'), String(url || ''));
  }

  function resized(url, transform) {
    const clean = original(url);
    return /^https:\/\/res\.cloudinary\.com\/[^/]+\/(image|video)\/upload\//.test(clean)
      ? clean.replace(/\/upload\/(c_scale,w_\d+\/)?/, '/upload/' + transform + '/')
      : clean;
  }

  function isOversized(project) {
    return Math.max(Number(project.width) || 0, Number(project.height) || 0) > 1920;
  }

  // Projects from before durations were saved already have a resized copy with the
  // right shape (only the square files didn't), so keep using it
  function fullTransform(project) {
    const alreadyResized = !project.duration && Number(project.width) !== Number(project.height);
    return isOversized(project) || alreadyResized ? FULL_RESIZED : FULL;
  }

  // Worth converting: over 2.5 Mbps, or over 5 MB when the duration isn't known
  function isHeavy(project) {
    const bytes = Number(project.fileBytes) || 0;
    const seconds = Number(project.duration) || 0;
    if (seconds) return (bytes * 8) / seconds > 2500000;
    return bytes > 5000000 && !KEEP_ORIGINAL.some(id => String(project.mediaUrl).includes(id));
  }

  // If a smaller copy can't be made, fall back to the original once
  document.addEventListener('error', (e) => {
    const el = e.target;
    if (!el || (el.tagName !== 'IMG' && el.tagName !== 'VIDEO')) return;
    const src = el.getAttribute('src') || '';
    const fallback = original(src);
    if (!src || fallback === src) return;
    e.stopImmediatePropagation();
    el.src = fallback;
    if (el.tagName === 'VIDEO') el.play().catch(() => {});
  }, true);

  // Covers load as they come near the screen
  const nearScreen = new IntersectionObserver((entries) => {
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      target.poster = target.dataset.poster;
      nearScreen.unobserve(target);
    });
  }, { rootMargin: '500px' });

  // Use on cards holding <video data-src data-poster preload="none">:
  // nothing of the video is downloaded until someone hovers over the card
  function setupCard(card) {
    const video = card.querySelector('video[data-src]');
    if (!video || video.dataset.ready) return;
    video.dataset.ready = '1';
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    if (video.dataset.poster) nearScreen.observe(video);
    card.addEventListener('mouseenter', () => {
      if (!video.getAttribute('src')) video.src = video.dataset.src;
      video.play().catch(() => {});
    });
    // Covers fill the card, but a playing video shows whole, in its own shape
    video.addEventListener('playing', () => video.classList.add('is-previewing'));
    card.addEventListener('mouseleave', () => {
      video.classList.remove('is-previewing');
      video.pause();
      video.load(); // back to the thumbnail (rewinding would show the first frame instead)
    });
  }

  return {
    cover: (url) => resized(url, COVER),
    lightbox: (url) => resized(url, LIGHTBOX),
    preview: (project) => resized(project.mediaUrl, isOversized(project) ? PREVIEW_RESIZED : PREVIEW),
    full: (project) => isHeavy(project) ? resized(project.mediaUrl, fullTransform(project)) : (project.mediaUrl || ''),
    setupCard
  };
})();
