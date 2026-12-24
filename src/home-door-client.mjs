import { setupTour } from './home-tour-client.mjs';
import { setupTourGallery } from './home-tour-gallery.mjs';
import { setupTourBoards, renderBoardPhotos } from './home-tour-boards.mjs';
import { renderWorkCards } from './home-tour-portfolio.mjs';
import { validateCatalog } from './catalog.mjs';
import { setupTourInquiry } from './home-tour-inquiry.mjs';
import { setupPortfolio } from './interactions.mjs';

function setupDoor() {
  const leaves = document.querySelector('.door-leaves');
  const enter = document.querySelector('.tour-entry-action');
  if (!leaves || !enter) return;

  const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
  let travel = 0;
  let progress;
  let keepOpen = false;
  let lastY = window.scrollY;

  function update() {
    const y = window.scrollY;
    // Keep the doors open during the link's smooth scroll, unless the visitor reverses it.
    if (y < lastY || y >= travel) keepOpen = false;
    lastY = y;
    const next = keepOpen ? 1 : Math.max(0, Math.min(1, y / travel));
    if (next === progress) return;
    progress = next;
    leaves.style.setProperty('--door-progress', String(progress));
  }

  function measure() {
    travel = Math.max(1, leaves.clientHeight * .62);
    update();
  }

  function syncMotion() {
    if (motion.matches) {
      measure();
      window.addEventListener('scroll', update, { passive: true });
    } else {
      window.removeEventListener('scroll', update);
    }
  }

  enter.addEventListener('click', async event => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey ||
        event.metaKey || event.shiftKey || !motion.matches || !leaves.getAnimations || progress === 1) return;
    event.preventDefault();
    if (leaves.hasAttribute('data-opening')) return;
    const startY = window.scrollY;
    leaves.setAttribute('data-opening', '');
    const opening = leaves.getAnimations({ subtree: true });
    await Promise.allSettled(opening.map(animation => animation.finished));
    // A visitor who scrolled away during the opening keeps control of the page.
    if (window.scrollY === startY) {
      keepOpen = true;
      window.location.hash = enter.hash;
    }
    leaves.removeAttribute('data-opening');
    update();
  });

  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(leaves);
  else window.addEventListener('resize', measure, { passive: true });
  motion.addEventListener('change', syncMotion);
  syncMotion();
}

function setupMenu(header) {
  const toggle = header.querySelector('[data-door-menu]');
  const nav = header.querySelector('[data-door-nav]');
  if (!toggle || !nav) return;

  const mobile = window.matchMedia('(max-width: 900px)');
  let open = false;

  function setOpen(nextOpen, restoreFocus = false) {
    open = mobile.matches && nextOpen;
    const collapsed = mobile.matches && !open;
    if (restoreFocus || (collapsed && nav.contains(document.activeElement))) {
      toggle.focus({ preventScroll: true });
    }
    header.toggleAttribute('data-door-menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    nav.inert = collapsed;
  }

  toggle.addEventListener('click', () => setOpen(!open));
  nav.addEventListener('click', event => {
    if (open && event.target.closest('a[href]')) setOpen(false, true);
  });
  document.addEventListener('keydown', event => {
    if (open && event.key === 'Escape') {
      event.preventDefault();
      setOpen(false, true);
    }
  });
  mobile.addEventListener('change', () => setOpen(false));
  setOpen(false);
}

async function loadCatalog(setGallery) {
  // The static page remains usable if the content service is unavailable.
  try {
    const response = await fetch('/api/catalog');
    if (!response.ok) return;
    const data = await response.json();
    if (data.revision === 'initial') return;
    const { photos, works } = validateCatalog(data);
    const board = document.querySelector('.tour-board-polaroids');
    const track = document.querySelector('[data-works-track]');
    const dialog = document.querySelector('[data-studio-gallery]');
    // Leave the original nodes (and any current focus/scroll) intact if they already match.
    const matches = (container, html) => {
      const template = document.createElement('template');
      template.innerHTML = html;
      return container.innerHTML.trim() === template.innerHTML.trim();
    };
    const grid = document.querySelector('[data-portfolio-grid]');
    if (grid) {
      const cards = renderWorkCards(works, true);
      if (!matches(grid, cards)) grid.innerHTML = cards;
      return;
    }
    const detail = document.querySelector('[data-portfolio-detail]');
    if (detail) {
      const work = works.find(item => item.href === detail.dataset.portfolioDetail);
      if (work) {
        detail.querySelector('h1').textContent = work.title;
        detail.querySelector('.portfolio-category').textContent = work.category;
        document.title = work.title + ' — LatinVM';
        const image = detail.querySelector('img');
        if (image && image.getAttribute('src') !== work.image) {
          image.src = work.image;
          image.alt = work.title;
        }
      }
      return;
    }
    const toggleSection = (container, entries) => {
      const section = container.closest('section');
      const empty = entries.length === 0;
      section.hidden = empty;
      document.querySelectorAll('a[href="#' + section.id + '"]').forEach(link => { link.hidden = empty; });
    };
    const refreshBoard = () => {
      setGallery?.(photos);
      const html = renderBoardPhotos(photos);
      if (!matches(board, html)) board.innerHTML = html;
      toggleSection(board, photos);
    };
    if (dialog.open) dialog.addEventListener('close', refreshBoard, { once: true });
    else refreshBoard();
    const cards = renderWorkCards(works);
    if (!matches(track, cards)) track.innerHTML = cards;
    toggleSection(track, works);
  } catch (error) {
    console.warn('Se muestra la selección original de LatinVM.', error);
  }
}

function setupFontPicker() {
  const picker = document.querySelector('.font-picker');
  if (!picker) return;
  const select = picker.querySelector('select');
  const key = 'latinvm-font';
  try {
    const saved = localStorage.getItem(key);
    if (Array.from(select.options).some(option => option.value === saved)) select.value = saved;
  } catch { /* La selección funciona también con almacenamiento bloqueado. */ }

  function applyFont() {
    document.documentElement.style.setProperty('--site-font', select.value);
  }
  applyFont();
  picker.hidden = false;
  select.addEventListener('change', () => {
    applyFont();
    try {
      localStorage.setItem(key, select.value);
    } catch { /* El cambio sigue activo en esta página. */ }
  });
}

setupFontPicker();
const header = document.querySelector('[data-door-header]');
if (header) {
  setupMenu(header);
  document.documentElement.classList.add('door-enhanced');
  if (document.querySelector('.door-intro')) {
    setupDoor();
    const setGallery = setupTourGallery();
    setupTourBoards();
    setupTourInquiry();
    setupTour();
    loadCatalog(setGallery);
  } else if (document.querySelector('[data-portfolio-grid], [data-portfolio-detail]')) {
    setupPortfolio(document);
    loadCatalog();
  }
}
