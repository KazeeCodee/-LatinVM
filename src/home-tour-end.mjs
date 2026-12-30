import { contact, services } from './content.mjs';
import { renderTourClub, renderTourCourses } from './home-tour-learning.mjs';
import { renderTourReviewBoard, renderTourPhotoBoard } from './home-tour-boards.mjs';
import { renderTourInvestment } from './home-tour-investment.mjs';
import { renderStudyPlans } from './home-tour-plans.mjs';

export const studioMapsUrl = 'https://www.google.com/maps/search/?api=1&query=LatinVM%20-%20Podcast%20y%20Streaming%20-%20Estudio%20Audiovisual%2C%20Reconquista%20617%2C%20Buenos%20Aires';

const arrow = '<span aria-hidden="true">↗</span>';
function renderInquiry() {
  const options = [...services.map(service => service.name), 'Club de Creadores', 'Cursos', 'Otro proyecto'];
  return `<section id="contacto" class="tour-scene tour-tail tour-inquiry" aria-labelledby="tour-heading-contacto">
    <div class="tour-tail-copy">
      <div class="tour-inquiry-intro">
        <p class="tour-tail-label">Contacto</p>
        <h2 id="tour-heading-contacto" tabindex="-1">Contanos tu idea.</h2>
        <a class="tour-tail-link" href="mailto:${contact.email}">${contact.email}</a>
      </div>
      <form class="tour-inquiry-form" data-tour-inquiry hidden>
        <div class="tour-inquiry-fields">
          <label>Tu nombre<input name="name" required maxlength="100" autocomplete="name"></label>
          <label>Email <small>(opcional)</small><input name="email" type="email" maxlength="180" autocomplete="email"></label>
          <label>Marca <small>(opcional)</small><input name="organization" maxlength="120" autocomplete="organization"></label>
          <label>Qué te interesa<select name="service" required><option value="">Elegí</option>${options.map(name => `<option>${name}</option>`).join('')}</select></label>
          <label class="tour-inquiry-date"><span>Fecha tentativa <small>(opcional)</small></span><input name="date" type="date"></label>
        </div>
        <label>Tu consulta<textarea name="message" required rows="3" maxlength="1600" placeholder="Contanos el formato o lo que tenés en mente."></textarea></label>
        <button class="door-button" type="submit">Preparar consulta ${arrow}</button>
        <p>Revisá el mensaje antes de abrir WhatsApp.</p>
      </form>
      <noscript><a class="door-button" href="${contact.wa}">Escribinos por WhatsApp ${arrow}</a></noscript>
    </div>
  </section>`;
}

function renderClosing() {
  return `<section id="inversion" class="tour-scene tour-tail tour-closing" aria-labelledby="tour-heading-cierre tour-heading-inversion">
    <div class="tour-view" aria-hidden="true"></div>
    <div id="cierre" class="tour-tail-copy">
      <p class="tour-tail-label">Estudio LatinVM</p>
      <h2 id="tour-heading-cierre" tabindex="-1">El set está listo.</h2>
      <p>Desde 2019 producimos podcasts, transmisiones en vivo y realizamos coberturas audiovisuales de eventos. ¡Te esperamos en Reconquista 617, Microcentro porteño!</p>
      <div class="tour-tail-actions">
        <a class="door-button" href="${contact.reserve}">Reservar estudio ${arrow}</a>
        <a href="${studioMapsUrl}" target="_blank" rel="noopener noreferrer">Cómo llegar ${arrow}</a>
      </div>
      ${renderTourInvestment()}
    </div>
  </section>`;
}

export function renderTourEndScenes({ studioAccess = false } = {}) {
  return [renderTourPhotoBoard(), renderTourClub({ studioAccess }), renderTourCourses(), renderTourReviewBoard(), renderInquiry(),
    ...(studioAccess ? [renderStudyPlans()] : []), renderClosing()].join('\n');
}

export function renderTourInquiryDialog() {
  return `<dialog class="tour-inquiry-dialog" data-tour-inquiry-dialog aria-labelledby="tour-inquiry-dialog-title">
    <form method="dialog"><button type="submit" class="tour-dialog-close" aria-label="Cerrar">×</button></form>
    <h2 id="tour-inquiry-dialog-title">Revisá tu consulta</h2>
    <p data-tour-inquiry-text></p>
    <a class="door-button" data-tour-inquiry-send target="_blank" rel="noopener noreferrer">Abrir WhatsApp ${arrow}</a>
  </dialog>`;
}

