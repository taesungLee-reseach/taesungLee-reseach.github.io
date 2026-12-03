(() => {
  const root = document.getElementById('occlusion-project-preview') ?? document;
  const demo = root.querySelector('[data-demo]');
  if (!demo) return;

  const video = demo.querySelector('.demo-video');
  const toggle = demo.querySelector('.demo-toggle');
  const choices = demo.querySelector('.scene-choices');
  const panels = demo.querySelectorAll('[data-scene-panel]');
  const buttons = choices.querySelectorAll('[data-scene-choice]');
  const captions = demo.querySelectorAll('[data-demo-caption]');
  const cues = Array.from(captions).filter(caption => caption.hasAttribute('data-start'));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let selectedScene = 'opening';
  let visibleCaption;
  let played = false;
  let introPending = true;
  let inView = !('IntersectionObserver' in window);
  let observer;
  let playAttempt = 0;

  function showCaption(name) {
    if (name === visibleCaption) return;
    visibleCaption = name;
    for (const caption of captions) caption.hidden = caption.dataset.demoCaption !== name;
  }

  function finishWaiting() {
    introPending = false;
    observer?.disconnect();
    document.removeEventListener('visibilitychange', tryIntro);
  }

  function showExamples(name = selectedScene) {
    finishWaiting();
    playAttempt++;
    selectedScene = name;
    const focusWasOnVideo = document.activeElement === video;
    video.pause();
    video.hidden = true;
    for (const panel of panels) panel.hidden = panel.dataset.scenePanel !== name;
    for (const button of buttons) {
      const selected = button.dataset.sceneChoice === name;
      button.setAttribute('aria-pressed', String(selected));
      if (selected && focusWasOnVideo) button.focus({ preventScroll: true });
    }
    showCaption(name);
    toggle.textContent = played ? '시연 다시 재생' : '시연 재생';
    toggle.hidden = false;
  }

  function showVideo() {
    for (const button of buttons) button.setAttribute('aria-pressed', 'false');
    for (const panel of panels) panel.hidden = true;
    video.hidden = false;
    toggle.hidden = true;
    showCaption('motion');
  }

  function playFromStart() {
    finishWaiting();
    const attempt = ++playAttempt;
    showVideo();
    if (video.error || video.networkState === video.NETWORK_NO_SOURCE) video.load();
    video.currentTime = 0;
    video.play().catch(() => {
      if (playAttempt === attempt) showExamples();
    });
  }

  function tryIntro() {
    if (introPending && inView && !document.hidden) playFromStart();
  }

  function handleVideoError() {
    if (!video.hidden) showExamples();
  }

  for (const button of buttons) {
    button.addEventListener('click', () => showExamples(button.dataset.sceneChoice));
  }
  choices.hidden = false;
  toggle.addEventListener('click', () => {
    playFromStart();
    video.focus({ preventScroll: true });
  });
  video.addEventListener('play', finishWaiting);
  video.addEventListener('playing', () => { played = true; });
  video.addEventListener('timeupdate', () => {
    if (video.hidden) return;
    const cue = cues.findLast(caption => video.currentTime >= Number(caption.dataset.start));
    if (cue) showCaption(cue.dataset.demoCaption);
  });
  video.addEventListener('ended', () => {
    if (!video.hidden) showExamples();
  });
  video.addEventListener('error', handleVideoError);
  video.querySelector('source:last-of-type').addEventListener('error', handleVideoError);
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches && !video.hidden) showExamples();
  });

  if (reducedMotion.matches) {
    showExamples();
    return;
  }
  showVideo();
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= .1;
      tryIntro();
    }, { threshold: .1 });
    observer.observe(video);
  }
  document.addEventListener('visibilitychange', tryIntro);
  tryIntro();
})();

(() => {
  const root = document.getElementById('occlusion-project-preview') ?? document;
  const gallery = root.querySelector('.occlusion-gallery');
  const dialog = root.querySelector('.gallery-lightbox');
  if (!gallery || typeof dialog?.showModal !== 'function') return;

  const close = dialog.querySelector('.gallery-close');
  const detailImage = dialog.querySelector('.gallery-detail-image');
  const detailCaption = dialog.querySelector('figcaption');
  if (!close || !detailImage || !detailCaption) return;

  let opener;
  for (const button of gallery.querySelectorAll('figure .gallery-zoom')) {
    const image = button.querySelector('img');
    const caption = button.closest('figure')?.querySelector('figcaption');
    if (!image || !caption) continue;

    button.disabled = false;
    button.addEventListener('click', () => {
      if (dialog.open) return;
      const enlarged = image.cloneNode(false);
      enlarged.removeAttribute('id');
      enlarged.removeAttribute('loading');
      detailImage.replaceChildren(enlarged);
      detailCaption.textContent = caption.textContent.trim();
      opener = button;
      dialog.showModal();
      close.focus();
    });
  }

  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const { left, top, right, bottom } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
      dialog.close();
    }
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    detailImage.replaceChildren();
    detailCaption.textContent = '';
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  });
})();
