import { escapeHtml } from './catalog.mjs';
import { renderBrandMarks } from './home-brands.mjs';
import { renderTourServices } from './home-tour-services.mjs';
import { renderTourPortfolio } from './home-tour-portfolio.mjs';
import { renderTourEndScenes, renderTourInquiryDialog } from './home-tour-end.mjs';
import { renderStudioGalleryDialog } from './home-tour-gallery.mjs';
import { renderTourReviewDialog } from './home-tour-boards.mjs';
import { renderTourHeader, renderTourIntro } from './home-tour-entry.mjs';

const doorImage = '/assets/studio-preview/puerta-latinvm.webp';
const arrow = '<span aria-hidden="true">↗</span>';

function renderWorks() {
  return `<section id="trabajos" class="tour-scene tour-works" aria-labelledby="tour-heading-trabajos">
    <div class="tour-view" aria-hidden="true"></div>
    <div class="tour-works-copy">
      <div class="tour-works-heading">
        <h2 id="tour-heading-trabajos" tabindex="-1">Trabajos</h2>
        <div><a href="#marcas">Ver marcas</a><a href="/trabajos/">Portfolio completo ${arrow}</a></div>
      </div>
      ${renderTourPortfolio()}
    </div>
  </section>`;
}

function renderBrands() {
  return `<section id="marcas" class="tour-scene tour-brands" aria-labelledby="tour-heading-marcas">
    <div class="tour-view" aria-hidden="true"></div>
    <div class="tour-brands-copy">
      <div class="tour-brand-wall">
        <header class="tour-brand-wall-heading">
          <h2 id="tour-heading-marcas" tabindex="-1">Marcas con las que trabajamos.</h2>
          <a class="tour-tail-link" href="#trabajos">Ver trabajos ${arrow}</a>
        </header>
        <div class="tour-brand-marks">${renderBrandMarks()}</div>
      </div>
    </div>
  </section>`;
}

export function renderTourPage({ title, description, content, home = false, studioAccess = false }) {
  return `<!doctype html>
<html lang="es-AR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex,nofollow">
  <meta name="theme-color" content="#19101D">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:image" content="/assets/studio-talk.webp">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="/assets/bricolage-variable.ttf" as="font" type="font/ttf" crossorigin>
  ${home ? `<link rel="preload" href="${doorImage}" as="image">` : ''}
  <link rel="stylesheet" href="/home-door.css">
  <script type="module" src="/home-door.js"></script>
</head>
<body id="inicio" class="door-home">
  ${renderTourHeader(home ? '' : '/', studioAccess)}
  <main id="main" class="studio-tour" tabindex="-1">
    ${content}
  </main>
  ${home ? renderStudioGalleryDialog() + renderTourReviewDialog() + renderTourInquiryDialog() : ''}
  <label class="font-picker" hidden>
    <span aria-hidden="true">Aa</span>
    <select aria-label="Cambiar tipografía">
      <option value="Bricolage">Bricolage Grotesque</option>
      <option value="Roboto">Roboto</option>
      <option value="Montserrat">Montserrat</option>
      <option value="DM Sans">DM Sans</option>
    </select>
  </label>
</body>
</html>`;
}

export function renderHomeDoor({ studioAccess = false } = {}) {
  return renderTourPage({
    home: true,
    studioAccess,
    title: 'LatinVM · Estudio y producción audiovisual en Buenos Aires',
    description: 'LatinVM. Estudio y producción audiovisual para personas y marcas en Buenos Aires. Podcast, streaming, fotografía y cobertura de eventos.',
    content: [renderTourIntro(), renderTourServices(), renderWorks(), renderBrands(), renderTourEndScenes({ studioAccess })].join('\n'),
  });
}
