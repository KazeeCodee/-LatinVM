import { initialPhotos } from './home-tour-gallery.mjs';
import { boardSize, escapeHtml } from './catalog.mjs';

const reviewSource = 'https://www.podcaststudio.com/studios/argentina/buenos-aires/latinvm-podcast-y-streaming-estudio-audiovisual-buenos-aires-jhye9q#reviews';
const gallerySource = '#galeria';
const direction = '<span aria-hidden="true">↗</span>';

// Each note links to a public comment, with a short excerpt or an attributed summary.
const notes = [
  {
    name: 'Daniela Mariana Chavez', preview: 'Excelente atención', color: 'lemon', angle: -4,
    text: 'Destacó la calidad del servicio y recomendó el estudio a quienes buscan calidez y profesionalismo.',
  },
  {
    name: 'Julieta Cosmelli', preview: 'El apoyo técnico', color: 'pink', angle: 3,
    text: 'Contó que graban el streaming Intensos en LatinVM y destacó el trato del equipo y el soporte técnico que reciben durante la producción.',
  },
  {
    name: 'Alfonsina Avellaneda', preview: 'Ese es el lugar', color: 'mint', angle: -2,
    text: 'Agradeció a LatinVM por acompañar al equipo de SPLIT, su programa de esports en BONOXS TV. Destacó el estudio y el trato de su gente, y recomendó el espacio para hacer un podcast.',
    source: 'https://es.linkedin.com/posts/alfonsina-avellaneda-200796166_esports-cs2-valorant-activity-7527111658373197824-2cxX',
  },
  {
    name: 'Leandro Pintos', preview: 'Gran acompañamiento', color: 'lilac', angle: 3,
    text: 'Resaltó la calidad técnica y el apoyo del equipo para llevar adelante sus propuestas.',
  },
  {
    name: 'José Fernández', preview: 'Un equipo muy humano', color: 'lemon', angle: -3,
    text: 'Recomendó LatinVM para crear contenido y destacó la empatía, la humildad y el trato humano del equipo que acompaña a Tomás.',
    source: 'https://ar.linkedin.com/in/joebarbosalocutor',
  },
  {
    name: 'Roxana', preview: 'Muy buena energía', color: 'mint', angle: 4,
    text: 'Conoció el estudio en el curso de Radiofórmula con Nico Maldonado. Valoró las instalaciones, los equipos modernos y la buena predisposición del equipo.',
  },
  {
    name: 'Juan I. Ehlers', preview: 'El estudio y su gente', color: 'pink', angle: 3,
    text: 'Destacó tanto las instalaciones como al equipo que trabaja en el estudio.',
  },
  {
    name: 'Fernando Ezequiel Serro', preview: 'Un estudio de primera', color: 'lilac', angle: -3,
    text: 'Elogió el estudio y a la persona que estuvo a cargo de atenderlo.',
  },
  {
    name: 'Gerónimo Stewart Mama', preview: 'Gracias por el espacio', color: 'lemon', angle: 2,
    text: 'Agradeció a LatinVM por el espacio para entrevistar a Guillermo Suñe y conocer la historia de la restauración del Dragón de Achiras.',
    source: 'https://ar.linkedin.com/in/eliana-jimenez-blanco',
  },
];

const angles = [-6, 3, -2, 5, 3, -4, 5, -3, -3, 3, -5];
const boardPreviews = new Set(initialPhotos().slice(0, boardSize).map(photo => photo.image));

function renderNote({ name, preview, source = reviewSource, color, angle }, index) {
  return `<li class="tour-board-note" data-note-color="${color}" style="--paper-angle:${angle}deg">
    <a href="${source}" target="_blank" rel="noopener noreferrer" data-tour-note-open="${index}">
      <span class="tour-board-note-text">${preview}</span>
      <span class="tour-board-note-name">${name}</span>
      ${direction}
    </a>
  </li>`;
}

function renderPhoto({ title, image, href }, index) {
  const description = escapeHtml(title);
  const src = boardPreviews.has(image) ? image.replace('.webp', '-board.webp') : image;
  return `<a class="tour-board-polaroid" href="${escapeHtml(href || image)}" data-gallery-open="${index}" style="--paper-angle:${angles[index]}deg" aria-label="Ampliar foto. ${description}">
    <img src="${escapeHtml(src)}" alt="${description}" width="240" height="160" loading="lazy" decoding="async">
  </a>`;
}

export function renderBoardPhotos(photos) {
  const more = photos.length > boardSize
    ? `<a class="tour-board-polaroid tour-board-more" href="${gallerySource}" data-gallery-open="${boardSize}" style="--paper-angle:3deg" aria-label="Ver más fotos del estudio">Ver más</a>`
    : '';
  return photos.slice(0, boardSize).map(renderPhoto).join('') + more;
}

export function renderTourReviewBoard() {
  return `<section id="resenas" class="tour-scene tour-board-scene tour-board-reviews" aria-labelledby="tour-heading-resenas">
    <div class="tour-board-room" aria-hidden="true"></div>
    <div class="tour-board-copy">
      <div class="tour-board-frame">
        <h2 id="tour-heading-resenas" tabindex="-1">Lo que dicen quienes crean acá.</h2>
        <ul class="tour-board-notes">${notes.map(renderNote).join('')}</ul>
      </div>
    </div>
  </section>`;
}

export function renderTourReviewDialog() {
  return `<dialog class="tour-note-dialog" data-tour-note-dialog aria-labelledby="tour-note-title">
      <form method="dialog"><button class="tour-note-close" type="submit" aria-label="Cerrar comentario" autofocus>×</button></form>
      <h2 id="tour-note-title" data-tour-note-name></h2>
      <p data-tour-note-detail></p>
      <a data-tour-note-source target="_blank" rel="noopener noreferrer"></a>
    </dialog>`;
}

export function renderTourPhotoBoard() {
  return `<section id="galeria" class="tour-scene tour-board-scene tour-board-photos" aria-labelledby="tour-heading-gallery">
    <div class="tour-board-room" aria-hidden="true"></div>
    <div class="tour-board-copy">
      <div class="tour-board-frame">
        <h2 id="tour-heading-gallery" tabindex="-1">El estudio, en fotos.</h2>
        <div class="tour-board-polaroids" aria-label="Una selección de fotos del estudio">
          ${renderBoardPhotos(initialPhotos())}
        </div>
      </div>
    </div>
  </section>`;
}

export function setupTourBoards() {
  const dialog = document.querySelector('[data-tour-note-dialog]');
  if (!dialog || typeof dialog.showModal !== 'function') return;

  const name = dialog.querySelector('[data-tour-note-name]');
  const detail = dialog.querySelector('[data-tour-note-detail]');
  const source = dialog.querySelector('[data-tour-note-source]');
  let opener;

  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-tour-note-open]');
    if (!trigger || event.defaultPrevented || event.button !== 0 || event.altKey ||
        event.ctrlKey || event.metaKey || event.shiftKey) return;

    event.preventDefault();
    const note = notes[Number(trigger.dataset.tourNoteOpen)];
    opener = trigger;
    dialog.dataset.noteColor = note.color;
    name.textContent = note.name;
    detail.textContent = note.text;
    source.href = note.source ?? reviewSource;
    source.textContent = note.source ? 'Ver en LinkedIn ↗' : 'Ver en PodcastStudio ↗';
    dialog.showModal();
  });

  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });

  dialog.addEventListener('close', () => opener?.focus({ preventScroll: true }));
}
