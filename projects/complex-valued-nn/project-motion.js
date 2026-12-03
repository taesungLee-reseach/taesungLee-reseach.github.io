(() => {
  if (typeof window.IntersectionObserver !== 'function' || typeof Element.prototype.animate !== 'function') return;

  const root = document.getElementById('cvnn-project-preview') ?? document;
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let initialObservation = true;

  const observer = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (initialObservation || motionPreference.matches || target.matches(':focus-within')) continue;

      target.animate([
        { opacity: 0.88, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    initialObservation = false;
  });

  root.querySelectorAll('[data-cvnn-reveal]').forEach(block => observer.observe(block));
})();

(() => {
  const root = document.getElementById('cvnn-project-preview') ?? document;
  const list = root.querySelector('.project-contents .cvnn-contents-list');
  if (!list) return;

  const entries = Array.from(list.querySelectorAll('a[href^="#"]'), link => ({
    link,
    section: root.querySelector(link.hash),
  })).filter(({ section }) => section);
  if (!entries.length) return;

  const nav = list.closest('nav');
  const sidebar = window.matchMedia('(min-width: 1100px)');
  const html = document.documentElement;
  let current;
  let embeddedSection;

  function showCurrent(link) {
    if (link === current) return;
    for (const entry of entries) entry.link.removeAttribute('aria-current');
    link.setAttribute('aria-current', 'location');
    current = link;
    if (!sidebar.matches) {
      const item = link.getBoundingClientRect();
      const track = list.getBoundingClientRect();
      if (item.left < track.left) list.scrollLeft += item.left - track.left;
      if (item.right > track.right) list.scrollLeft += item.right - track.right;
    }
  }

  function update() {
    if (embeddedSection && html.scrollHeight <= innerHeight + 2) {
      showCurrent(embeddedSection.link);
      return;
    }
    const offset = sidebar.matches ? 0 : nav.offsetHeight;
    const readingLine = offset + Math.min(120, innerHeight / 5);
    const atEnd = scrollY > 0 && scrollY + innerHeight >= html.scrollHeight - 2;
    const visible = entries.findLast(({ section }) => section.getBoundingClientRect().top <= readingLine);
    showCurrent((atEnd ? entries.at(-1) : visible ?? entries[0]).link);
  }

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  window.addEventListener('pageshow', update);
  if (typeof ResizeObserver === 'function') new ResizeObserver(update).observe(entries[0].section.parentElement);

  // The host can scroll a full-height embedded preview from outside its iframe.
  if (root !== document && typeof IntersectionObserver === 'function') {
    const visible = new Set();
    const observer = new IntersectionObserver(records => {
      for (const { target, isIntersecting } of records) {
        if (isIntersecting) visible.add(target);
        else visible.delete(target);
      }
      if (html.scrollHeight > innerHeight + 2) return;
      embeddedSection = entries.find(({ section }) => visible.has(section));
      if (embeddedSection) showCurrent(embeddedSection.link);
    });
    entries.forEach(({ section }) => observer.observe(section));
  }

  update();
})();
