(() => {
  const links = Array.from(document.querySelectorAll('.cvnn-contents-list a'));
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  const shortcuts = new Map(
    Array.from(document.querySelectorAll('.cvnn-nav a'), link => [link.hash, link])
  );
  const contents = document.querySelector('.project-contents');
  const narrow = window.matchMedia('(max-width: 1099px)');
  let frame = 0;
  let activeLink;
  function markSection() {
    frame = 0;
    const threshold = narrow.matches ? contents.offsetHeight + 40 : 64;
    let activeIndex = 0;
    sections.forEach((section, index) => {
      if (section.getBoundingClientRect().top <= threshold) activeIndex = index;
    });
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
      activeIndex = sections.length - 1;
    }
    const next = links[activeIndex];
    if (activeLink === next) return;
    if (activeLink) {
      activeLink.removeAttribute('aria-current');
      shortcuts.get(activeLink.hash)?.removeAttribute('aria-current');
    }
    next.setAttribute('aria-current', 'location');
    shortcuts.get(next.hash)?.setAttribute('aria-current', 'location');
    activeLink = next;
    if (narrow.matches) {
      const list = next.closest('ol');
      const itemBox = next.getBoundingClientRect();
      const listBox = list.getBoundingClientRect();
      if (itemBox.left < listBox.left || itemBox.right > listBox.right) {
        list.scrollLeft += itemBox.left - listBox.left - (list.clientWidth - next.clientWidth) / 2;
      }
    }
  }
  function scheduleMark() {
    if (!frame) frame = window.requestAnimationFrame(markSection);
  }
  window.addEventListener('scroll', scheduleMark, {passive: true});
  window.addEventListener('resize', scheduleMark);
  window.addEventListener('pageshow', scheduleMark);
  window.addEventListener('hashchange', scheduleMark);
  document.addEventListener('toggle', scheduleMark, true);
  markSection();

  const dialog = document.getElementById('figure-dialog');
  if (typeof dialog.showModal !== 'function') return;
  const dialogImage = document.getElementById('dialog-image');
  const dialogTitle = document.getElementById('dialog-title');
  let opener;
  document.querySelectorAll('[data-zoom]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return;
      event.preventDefault();
      opener = link;
      const image = link.querySelector('img');
      dialogImage.src = image.currentSrc || image.src;
      dialogImage.alt = image.alt;
      dialogTitle.textContent = link.getAttribute('aria-label').replace(/ 확대$/, '');
      dialog.showModal();
    });
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
      dialog.close();
    }
  });
  dialog.addEventListener('close', () => {
    dialogImage.removeAttribute('src');
    if (opener) opener.focus({preventScroll: true});
  });
})();
