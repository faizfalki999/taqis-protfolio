/**
 * TAQI HAIDER PORTFOLIO — HOME PAGE "MY WORK" PRINT PILES
 * - Each pile shows the first 3 projects of its category (POS #1–3 in the admin panel)
 * - The markup in index.html is the instant first paint; this keeps it in step with Firestore
 */
(() => {
  const PROJECTS_URL = 'https://firestore.googleapis.com/v1/projects/portfolio-63983/databases/(default)/documents/projects';
  const FIELDS = ['title', 'category', 'order', 'mediaUrl', 'thumbnailUrl', 'createdAt', 'publishedAt'];
  const CACHE_KEY = 'taqi_home_piles_v1';
  const NEW_BADGE_MS = 3 * 24 * 60 * 60 * 1000; // same 3-day rule as js/portfolio-projects.js
  const TEST_TITLES = new Set(['uga booga', 'sdas', 'poster']);

  // Same category words the work pages use
  const CATEGORY_WORDS = {
    design: ['graphic', 'brand', 'design', 'identity', 'logo', 'poster'],
    animation: ['animat', 'motion', 'explainer', 'rig', '2d'],
    video: ['video', 'edit', 'cut', 'reel', 'film']
  };

  const piles = document.querySelectorAll('.work-pile[data-pile]');
  if (!piles.length) return;

  function readDoc(doc) {
    const f = doc.fields || {};
    const text = key => f[key]?.stringValue || '';
    const order = parseInt(f.order?.integerValue ?? f.order?.doubleValue ?? f.order?.stringValue, 10);
    return {
      title: text('title'),
      category: text('category').toLowerCase(),
      image: text('thumbnailUrl') || text('mediaUrl'),
      order: Number.isNaN(order) ? 9999 : order,
      published: Date.parse(f.createdAt?.timestampValue || text('publishedAt')) || 0
    };
  }

  // Ask Cloudinary for a small square instead of the full-size cover
  function smallCover(url) {
    return url.includes('res.cloudinary.com') ? url.replace(/\/upload\/(c_scale,w_\d+\/)?/, '/upload/c_fill,w_600,h_600,f_auto,q_auto/') : url;
  }

  function render(projects) {
    piles.forEach(pile => {
      const words = CATEGORY_WORDS[pile.dataset.pile];
      const mine = projects
        .filter(p => p.title && !TEST_TITLES.has(p.title.trim().toLowerCase()) && words.some(w => p.category.includes(w)))
        .sort((a, b) => a.order - b.order || b.published - a.published);
      if (!mine.length) return;

      pile.querySelectorAll('.work-print').forEach((print, i) => {
        const project = mine[i];
        print.hidden = !project;
        if (!project) return;
        const img = print.querySelector('img');
        const src = smallCover(project.image);
        if (img.getAttribute('src') !== src) {
          img.onerror = () => { img.onerror = null; img.src = project.image; };
          img.src = src;
        }
        print.querySelector('.work-print-caption').textContent = project.title;
      });

      pile.querySelector('.work-count').textContent = mine.length;
      pile.querySelector('.work-new').hidden = !mine.some(p => Date.now() - p.published < NEW_BADGE_MS);
    });
  }

  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (Array.isArray(cached) && cached.length) render(cached);
  } catch (e) {}

  const query = 'pageSize=300&' + FIELDS.map(f => 'mask.fieldPaths=' + f).join('&');
  fetch(`${PROJECTS_URL}?${query}`)
    .then(res => (res.ok ? res.json() : Promise.reject(new Error('HTTP ' + res.status))))
    .then(data => {
      const projects = (data.documents || []).map(readDoc);
      if (!projects.length) return;
      render(projects);
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(projects)); } catch (e) {}
    })
    .catch(err => console.warn('Home projects sync notice:', err));

  // Touch screens have no hover, so fan a pile out while it is in the middle of the screen
  if (window.matchMedia('(hover: none)').matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.target.classList.toggle('is-fanned', entry.isIntersecting));
    }, { rootMargin: '-35% 0px -35% 0px' });
    piles.forEach(pile => observer.observe(pile));
  }
})();
