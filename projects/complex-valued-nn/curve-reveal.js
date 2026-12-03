(() => {
  const root = document.getElementById('cvnn-project-preview') ?? document;
  // A standalone HTML copy may have been made during a reveal.
  for (const frame of root.querySelectorAll('.cvnn-curve-frame')) {
    const plot = frame.querySelector('img[data-curve-base]');
    if (plot) frame.replaceWith(plot);
  }

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches || typeof IntersectionObserver !== 'function' ||
      typeof Element.prototype.animate !== 'function' ||
      !window.CSS?.supports('clip-path', 'inset(0 100% 0 0)')) return;

  const pending = new Map();

  function restore(state) {
    if (!pending.delete(state.frame)) return;
    observer.unobserve(state.frame);
    clearTimeout(state.timeout);
    state.frame.replaceWith(state.plot);
    state.animation.cancel();
  }

  function reveal(state) {
    if (!state.visible || state.started || !pending.has(state.frame)) return;
    const { plot, backdrop } = state;
    if (!plot.complete || !backdrop.complete) {
      state.timeout ??= window.setTimeout(() => restore(state), 3500);
      return;
    }
    if (!plot.naturalWidth || plot.naturalWidth !== backdrop.naturalWidth ||
        plot.naturalHeight !== backdrop.naturalHeight) {
      restore(state);
      return;
    }

    state.started = true;
    observer.unobserve(state.frame);
    clearTimeout(state.timeout);
    state.animation.play();
  }

  const observer = new IntersectionObserver(entries => {
    for (const { target, intersectionRatio } of entries) {
      const state = pending.get(target);
      if (!state) continue;
      state.visible = intersectionRatio >= 0.12;
      if (!state.visible) {
        clearTimeout(state.timeout);
        state.timeout = undefined;
      }
      reveal(state);
    }
  }, { threshold: 0.12 });

  for (const plot of root.querySelectorAll('img[data-curve-base]')) {
    const url = plot.dataset.curveBase;
    if (!url) continue;

    const frame = document.createElement('div');
    frame.className = 'cvnn-curve-frame';
    const backdrop = new Image();
    backdrop.className = 'cvnn-curve-backdrop';
    backdrop.alt = '';
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.loading = 'lazy';
    backdrop.decoding = 'async';
    plot.before(frame);
    frame.append(backdrop, plot);

    // The first 2% is before the curves in every source plot. Leaving it
    // visible allows the browser to load the lazy image near the viewport.
    const animation = plot.animate([
      { clipPath: 'inset(0 98% 0 0)' },
      { clipPath: 'inset(0 0% 0 0)' },
    ], { duration: 1000, easing: 'ease-out', fill: 'both' });
    animation.pause();
    animation.currentTime = 0;
    const state = { frame, plot, backdrop, animation };
    pending.set(frame, state);
    animation.finished.then(() => restore(state), () => restore(state));
    for (const image of [plot, backdrop]) {
      image.addEventListener('load', () => reveal(state), { once: true });
      image.addEventListener('error', () => restore(state), { once: true });
    }
    backdrop.src = url;
    observer.observe(frame);
  }

  motion.addEventListener('change', () => {
    if (motion.matches) for (const state of pending.values()) restore(state);
  });
  window.addEventListener('beforeprint', () => {
    for (const { plot } of pending.values()) plot.loading = 'eager';
  });
})();
