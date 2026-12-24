const directory = '/assets/studio-gallery/';
export const studioPhotoDescriptions = [
  'Set de podcast con cámaras',
  'Ciclorama con iluminación violeta',
  'Retrato sobre fondo blanco',
  'Entrevista iluminada en el ciclorama',
  'Grabación de una mesa de conversación',
  'Entrevista en el set de Rappi',
  'Set con mesa redonda',
  'Entrevista con fondo verde',
  'Entrevista con luces de neón',
  'Retrato con luces de color',
  'Grabación frente a las cortinas rojas',
  'Presentación frente a cámara',
  'Set de grabación preparado',
  'Grabación con fondo violeta',
  'Ciclorama durante una entrevista',
  'Registro de una entrevista con cámaras',
  'Set de madera en una grabación',
  'Mesa de streaming',
  'Mesa de realización en vivo',
  'Conversación en el set de podcast',
  'Sesión de fotos con fondo celeste',
  'Monitores de realización',
  'Entrevista con fondo azul',
  'Set con paneles de madera y luces de color',
  'Grabación con sillón rojo',
];

export const studioPhotoPath = (index, size = '') => `${directory}${String(index + 1).padStart(2, '0')}${size ? '-' + size : ''}.webp`;

export function initialPhotos() {
  const featured = [0, 14, 7, 3, 17, 23, 5, 10, 24, 19, 18];
  const remaining = studioPhotoDescriptions.map((_, i) => i).filter(i => !featured.includes(i));
  return [...featured, ...remaining].map(i => ({
    title: studioPhotoDescriptions[i], image: studioPhotoPath(i), href: '',
  }));
}

export function renderStudioGalleryDialog() {
  return `<dialog class="studio-gallery-dialog" data-studio-gallery aria-labelledby="studio-gallery-title">
    <div class="studio-gallery-shell">
      <header class="studio-gallery-header">
        <div>
          <h2 id="studio-gallery-title">Fotos del estudio</h2>
          <p class="studio-gallery-count"><span data-gallery-count aria-live="polite">1 de ${studioPhotoDescriptions.length}</span>
            <a data-gallery-link hidden target="_blank" rel="noopener noreferrer">Abrir enlace ↗</a>
          </p>
        </div>
        <form method="dialog"><button class="studio-gallery-icon studio-gallery-close" type="submit" autofocus><span aria-hidden="true">×</span><span class="studio-gallery-sr">Cerrar galería</span></button></form>
      </header>
      <figure class="studio-gallery-figure">
        <div class="studio-gallery-photo">
          <img data-gallery-image alt="" decoding="async">
          <button class="studio-gallery-icon studio-gallery-previous" type="button" data-gallery-step="-1"><span aria-hidden="true">‹</span><span class="studio-gallery-sr">Foto anterior</span></button>
          <button class="studio-gallery-icon studio-gallery-next" type="button" data-gallery-step="1"><span aria-hidden="true">›</span><span class="studio-gallery-sr">Foto siguiente</span></button>
        </div>
      </figure>
      <div class="studio-gallery-thumbnails" data-gallery-thumbnails role="group" aria-label="Todas las fotos"></div>
    </div>
  </dialog>`;
}

export function setupTourGallery() {
  const dialog = document.querySelector('[data-studio-gallery]');
  if (!dialog || typeof dialog.showModal !== 'function' || dialog.dataset.galleryReady) return;

  const image = dialog.querySelector('[data-gallery-image]');
  const count = dialog.querySelector('[data-gallery-count]');
  const link = dialog.querySelector('[data-gallery-link]');
  const strip = dialog.querySelector('[data-gallery-thumbnails]');
  const thumbnails = [];
  let photos = initialPhotos();
  let selected = 0;
  let opener;
  let backdropPress = false;
  let swipe;

  image.addEventListener('load', () => {
    dialog.style.setProperty('--studio-gallery-image-ratio', image.naturalWidth / image.naturalHeight);
  });

  function loadThumbnails() {
    if (thumbnails.length) return;
    const fragment = document.createDocumentFragment();
    for (const [index, photo] of photos.entries()) {
      const thumbnail = document.createElement('button');
      thumbnail.type = 'button';
      thumbnail.className = 'studio-gallery-thumb';
      thumbnail.dataset.galleryIndex = String(index);
      thumbnail.setAttribute('aria-label', `${index + 1}. ${photo.title}`);
      thumbnail.tabIndex = -1;
      const preview = document.createElement('img');
      preview.alt = '';
      preview.loading = 'lazy';
      preview.src = /^\/assets\/studio-gallery\/\d{2}\.webp$/.test(photo.image) ? photo.image.replace('.webp', '-thumb.webp') : photo.image;
      preview.decoding = 'async';
      thumbnail.append(preview);
      thumbnails.push(thumbnail);
      fragment.append(thumbnail);
    }
    strip.append(fragment);
  }

  function select(index, moveFocus = false) {
    const previous = thumbnails[selected];
    previous.removeAttribute('aria-current');
    previous.tabIndex = -1;
    selected = (index + photos.length) % photos.length;
    const photo = photos[selected];
    image.src = photo.image;
    image.alt = photo.title;
    count.textContent = `${selected + 1} de ${photos.length}`;
    link.hidden = !photo.href;
    if (photo.href) link.href = photo.href;
    else link.removeAttribute('href');

    const current = thumbnails[selected];
    current.setAttribute('aria-current', 'true');
    current.tabIndex = 0;
    strip.scrollLeft = current.offsetLeft + (current.offsetWidth - strip.clientWidth) / 2;
    if (moveFocus) current.focus({ preventScroll: true });
  }

  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-gallery-open]');
    if (!trigger || event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    opener = trigger;
    loadThumbnails();
    dialog.showModal();
    document.documentElement.classList.add('studio-gallery-open');
    select(Number(opener.dataset.galleryOpen) || 0);
  });

  dialog.addEventListener('pointerdown', event => { backdropPress = event.target === dialog; });
  image.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  image.addEventListener('pointerup', event => {
    if (swipe?.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = undefined;
    if (Math.abs(dx) >= 44 && Math.abs(dx) > 1.4 * Math.abs(dy)) select(selected - Math.sign(dx));
  });
  image.addEventListener('pointercancel', () => { swipe = undefined; });
  dialog.addEventListener('click', event => {
    if (backdropPress && event.target === dialog) dialog.close();
    const step = event.target.closest('[data-gallery-step]');
    const thumbnail = event.target.closest('[data-gallery-index]');
    if (step) select(selected + Number(step.dataset.galleryStep));
    if (thumbnail) select(Number(thumbnail.dataset.galleryIndex), true);
  });

  dialog.addEventListener('keydown', event => {
    const moves = { ArrowLeft: selected - 1, ArrowRight: selected + 1, Home: 0, End: photos.length - 1 };
    if (!Object.hasOwn(moves, event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    select(moves[event.key], strip.contains(document.activeElement));
  });

  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('studio-gallery-open');
    swipe = undefined;
    opener?.focus({ preventScroll: true });
  });
  dialog.dataset.galleryReady = 'true';
  return entries => {
    if (dialog.open) dialog.close();
    photos = entries;
    selected = 0;
    strip.replaceChildren();
    thumbnails.length = 0;
  };
}
