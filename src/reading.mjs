import { escapeHtml as esc } from './catalog.mjs';
import { contact } from './content.mjs';

export function renderDirectory({ title, entries, path, back }) {
  return `<section class="portfolio-page reading">
    <a class="portfolio-back" href="${back}">← Volver al inicio</a>
    <h1>${esc(title)}</h1>
    <ul class="reading-list">
      ${entries.map(entry => `<li><a href="${esc(path + entry.slug)}/">
        <small>${esc(entry.modality || entry.topic)}</small>
        <h2>${esc(entry.title)}</h2>
        <p>${esc(entry.summary)}</p>
      </a></li>`).join('')}
    </ul>
    ${path === '/courses/' ? `<a class="door-button" href="${contact.courseAccess}">Acceso de alumnos ↗</a>` : ''}
  </section>`;
}

export function renderArticle(directory, entry) {
  const course = directory.path === '/courses/';
  const blocks = course
    ? `<p>${[entry.modality, entry.status, entry.duration, entry.instructor].filter(Boolean).map(esc).join(' · ')}</p>
       <ol>${entry.topics.map(topic => `<li>${esc(topic)}</li>`).join('')}</ol>`
    : entry.paragraphs.map(text => `<p>${esc(text)}</p>`).join('');
  return `<article class="portfolio-page reading">
    <a class="portfolio-back" href="${directory.path}">← ${esc(directory.title)}</a>
    <h1>${esc(entry.title)}</h1>
    <p>${esc(entry.summary)}</p>
    ${blocks}
    <a class="door-button" href="/#contacto">${course ? 'Consultar por el curso' : 'Contanos tu proyecto'} ↗</a>
  </article>`;
}
