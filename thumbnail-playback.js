(() => {
  const clip = document.querySelector('.project-loop');
  if (!clip) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let onScreen = !('IntersectionObserver' in window);

  function update() {
    if (reduced.matches || document.hidden || !onScreen) {
      clip.pause();
      if (reduced.matches && clip.currentTime > 0) clip.currentTime = 0;
    } else {
      clip.play().catch(() => {});
    }
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      update();
    }).observe(clip);
  }
  reduced.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  update();
})();
