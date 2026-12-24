import { projects, socialClips } from './content.mjs';
import { escapeHtml } from './catalog.mjs';

export function initialWorks() {
  const featured = socialClips.map(clip => ({ title: clip.title, image: clip.poster, category: clip.format, href: clip.url }));
  const works = projects.filter(project => project.image).map(project => ({
    title: project.title,
    image: project.image,
    category: project.category,
    href: `/trabajos/${project.slug}/`,
  }));
  return [...featured, ...works].map(work => ({ ...work, image: '/assets/' + work.image }));
}

export function renderTourPortfolio() {
  return `<div class="tour-works-ribbon" data-works-ribbon>
    <div class="tour-works-controls" data-works-controls hidden>
      <button class="tour-carousel-arrow" type="button" data-works-step="-1" aria-label="Trabajos anteriores" aria-controls="tour-works-track"><span class="tour-carousel-chevron" aria-hidden="true"></span></button>
      <button class="tour-carousel-arrow" type="button" data-works-step="1" aria-label="Trabajos siguientes" aria-controls="tour-works-track"><span class="tour-carousel-chevron" aria-hidden="true"></span></button>
    </div>
    <ul id="tour-works-track" class="tour-works-track" data-works-track tabindex="0" aria-label="Cinta de trabajos">
      ${renderWorkCards(initialWorks())}
    </ul>
  </div>`;
}

function serviceFor(work) {
  const label = work.category.toLowerCase();
  if (/podcast|entrevista/.test(label)) return 'podcast';
  if (/streaming|en vivo/.test(label)) return 'streaming';
  if (/evento|cobertura|charla|filmación/.test(label)) return 'cobertura-eventos';
  return '';
}

export function renderWorkCards(works, portfolio = false) {
  return works.map(work => `<li${portfolio ? ` data-project data-category="${serviceFor(work)}"` : ''}>
        <a class="tour-work-card" href="${escapeHtml(work.href)}">
          <img src="${escapeHtml(work.image)}" alt="" width="640" height="360" loading="lazy" decoding="async">
          <div class="tour-work-copy">
            <p>${escapeHtml(work.category)}</p>
            <h3>${escapeHtml(work.title)}</h3>
            <span aria-hidden="true">↗</span>
          </div>
        </a>
      </li>`).join('\n      ');
}

export function renderPortfolioGrid() {
  const works = initialWorks();
  const filters = [['all','Todos'], ['podcast','Podcast'], ['streaming','Streaming'], ['cobertura-eventos','Coberturas']];
  return `<section class="portfolio-page" aria-labelledby="portfolio-title">
    <a class="portfolio-back" href="/#trabajos">← Volver al inicio</a>
    <h1 id="portfolio-title">Portfolio completo</h1>
    <div class="portfolio-filters" role="group" aria-label="Filtrar trabajos">
      ${filters.map(([key, label]) => `<button type="button" data-filter="${key}" aria-pressed="${key === 'all'}">${label}</button>`).join('')}
      <span data-filter-status role="status">${works.length} trabajos</span>
    </div>
    <ul class="portfolio-grid" data-portfolio-grid>${renderWorkCards(works, true)}</ul>
  </section>`;
}

export function renderPortfolioDetail(project) {
  return `<article class="portfolio-page" data-portfolio-detail="/trabajos/${escapeHtml(project.slug)}/">
    <a class="portfolio-back" href="/trabajos/">← Volver al portfolio</a>
    <div class="portfolio-detail">
      ${project.image ? `<img src="/assets/${escapeHtml(project.image)}" alt="${escapeHtml(project.alt)}" fetchpriority="high">` : ''}
      <div>
        <p class="portfolio-category">${escapeHtml(project.category)}</p>
        <h1>${escapeHtml(project.title)}</h1>
        <p>${escapeHtml(project.intro)}</p>
        <p>${escapeHtml(project.detail)}</p>
        <p class="portfolio-credit">${escapeHtml(project.credit)}</p>
        ${project.url ? `<a class="door-button" href="${escapeHtml(project.url)}" target="_blank" rel="noopener noreferrer">Ver publicación original ↗</a>` : ''}
      </div>
    </div>
  </article>`;
}
