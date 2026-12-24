const serviceInterval = 7000;

function setupServices() {
  const carousel = document.querySelector('[data-services-carousel]');
  if (!carousel) return;

  const track = carousel.querySelector('[data-service-track]');
  const slides = Array.from(track.querySelectorAll('[data-service-slide]'));
  const links = Array.from(carousel.querySelectorAll('[data-service-link]'));
  const rotation = carousel.querySelector('[data-service-rotation]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let active = -1;
  let trackWidth = track.clientWidth;
  let timer;
  let rotating = true;
  let inView = !('IntersectionObserver' in window);
  let hovered = false;

  function setActive(index) {
    if (index === active) return;
    active = index;
    for (const [position, slide] of slides.entries()) {
      const selected = position === index;
      slide.inert = !selected;
      if (selected) links[position].setAttribute('aria-current', 'true');
      else links[position].removeAttribute('aria-current');
    }
  }

  function show(index, animate = true) {
    const next = (index + slides.length) % slides.length;
    const behavior = animate && !reducedMotion.matches ? 'smooth' : 'instant';
    track.scrollTo({ left: slides[next].offsetLeft, behavior });
    setActive(next);
  }

  function keepSelectionOnResize() {
    const width = track.clientWidth;
    if (width === trackWidth) return;
    trackWidth = width;
    show(active, false);
  }

  function schedule() {
    window.clearTimeout(timer);
    if (!rotating || reducedMotion.matches || !inView || hovered || document.hidden) return;
    timer = window.setTimeout(() => {
      show(active + 1);
      schedule();
    }, serviceInterval);
  }

  function renderRotation() {
    rotation.hidden = reducedMotion.matches;
    rotation.textContent = rotating ? 'Ⅱ' : '▶';
    const label = rotating ? 'Pausar avance automático' : 'Reanudar avance automático';
    rotation.setAttribute('aria-label', label);
    rotation.title = label;
    schedule();
  }

  function pause() {
    if (!rotating) return;
    rotating = false;
    renderRotation();
  }

  function showHash() {
    const index = slides.findIndex(slide => window.location.hash === '#' + slide.id);
    if (index < 0) return;
    pause();
    show(index, false);
  }

  for (const [index, link] of links.entries()) {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      pause();
      show(index);
      if (window.location.hash !== link.hash) window.history.pushState(window.history.state, '', link.hash);
    });
  }

  for (const button of carousel.querySelectorAll('[data-service-step]')) {
    button.addEventListener('click', () => {
      pause();
      show(active + Number(button.dataset.serviceStep));
    });
  }

  for (const slide of slides) {
    const photo = slide.querySelector('[data-service-photo]');
    const dots = [...slide.querySelectorAll('[data-photo-src]')];
    let selected = 0;
    let displayed = 0;
    async function changePhoto(index, direction) {
      pause();
      selected = (index + dots.length) % dots.length;
      const dot = dots[selected];
      for (const other of dots) other.setAttribute('aria-pressed', String(other === dot));
      if (selected === displayed) return;
      const next = new Image();
      next.src = dot.dataset.photoSrc;
      try { await next.decode(); } catch {
        if (dots[selected] === dot) changePhoto(displayed, 0);
        return;
      }
      if (dots[selected] !== dot || selected === displayed) return;
      if (!reducedMotion.matches && photo.animate) {
        photo.parentElement.querySelector('.previous-photo')?.remove();
        const old = photo.cloneNode();
        old.removeAttribute('id');
        old.removeAttribute('data-service-photo');
        old.classList.add('previous-photo');
        old.alt = '';
        photo.before(old);
        const options = { duration: 340, easing: 'cubic-bezier(.22,.65,.32,1)' };
        const offset = direction * 100;
        const exit = old.animate([{transform:'translateX(0)'}, {transform:`translateX(${-offset}%)`}], options);
        exit.onfinish = () => old.remove();
        photo.animate([{transform:`translateX(${offset}%)`}, {transform:'translateX(0)'}], options);
      }
      photo.alt = dot.dataset.photoAlt;
      photo.src = dot.dataset.photoSrc;
      displayed = selected;
    }
    dots.forEach((dot, i) => dot.addEventListener('click', () => changePhoto(i, Math.sign(i - displayed))));
    for (const arrow of slide.querySelectorAll('[data-photo-step]')) {
      const step = Number(arrow.dataset.photoStep);
      arrow.addEventListener('click', () => changePhoto(selected + step, step));
    }
  }

  // A long slide can cross several services. Keep the chosen tab selected until it settles.
  function syncSelection() {
    if (track.clientWidth !== trackWidth) return;
    const position = track.scrollLeft;
    const closest = slides.reduce((best, slide, index) => (
      Math.abs(slide.offsetLeft - position) < Math.abs(slides[best].offsetLeft - position) ? index : best
    ), 0);
    setActive(closest);
  }

  if ('onscrollend' in track) {
    track.addEventListener('scrollend', syncSelection);
  } else {
    let settleTimer;
    track.addEventListener('scroll', () => {
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(syncSelection, 100);
    }, { passive: true });
  }

  carousel.addEventListener('pointerdown', event => {
    if (!rotation.contains(event.target)) pause();
  }, { passive: true });
  carousel.addEventListener('focusin', event => {
    if (event.target !== rotation) pause();
  });
  carousel.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') {
      hovered = true;
      schedule();
    }
  });
  carousel.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') {
      hovered = false;
      schedule();
    }
  });
  rotation.addEventListener('click', () => {
    rotating = !rotating;
    renderRotation();
  });
  reducedMotion.addEventListener('change', renderRotation);
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('hashchange', showHash);

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .25;
      schedule();
    }, { threshold: .25 });
    observer.observe(track);
  }

  for (const control of carousel.querySelectorAll('[data-service-control]')) control.hidden = false;
  setActive(0);
  showHash();
  renderRotation();
  if ('ResizeObserver' in window) {
    new ResizeObserver(keepSelectionOnResize).observe(track);
  } else {
    window.addEventListener('resize', keepSelectionOnResize, { passive: true });
  }
}

function setupWorksRibbon() {
  const ribbon = document.querySelector('[data-works-ribbon]');
  if (!ribbon) return;

  const track = ribbon.querySelector('[data-works-track]');
  const controls = ribbon.querySelector('[data-works-controls]');
  const [previous, next] = ribbon.querySelectorAll('[data-works-step]');

  function updateButtons() {
    controls.hidden = track.scrollWidth <= track.clientWidth + 1;
    previous.disabled = track.scrollLeft < 2;
    next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
  }

  for (const button of [previous, next]) {
    button.addEventListener('click', () => {
      const [first, second] = track.children;
      if (!second) return;
      const distance = second.offsetLeft - first.offsetLeft;
      track.scrollBy({ left: Number(button.dataset.worksStep) * distance, behavior: 'auto' });
    });
  }

  new MutationObserver(updateButtons).observe(track, { childList: true });
  track.addEventListener('scroll', updateButtons, { passive: true });
  window.addEventListener('resize', updateButtons, { passive: true });
  updateButtons();
}

function openLegacyClosing() {
  if (window.location.hash !== '#cierre') return;
  window.history.replaceState(window.history.state, '', '#inversion');
  document.getElementById('inversion')?.scrollIntoView({ behavior: 'instant' });
}

export function setupTour() {
  setupServices();
  setupWorksRibbon();
  window.addEventListener('hashchange', openLegacyClosing);
  openLegacyClosing();
}
