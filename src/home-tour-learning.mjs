import { contact } from './content.mjs';

const arrow = '<span aria-hidden="true">↗</span>';
const slatePhoto = '<img src="/assets/home-brand/claqueta-club-fotografica.webp" width="1536" height="1024" alt="" loading="lazy" decoding="async">';
const courses = [
  ['Radiofórmula', 'Presencial y virtual', 'curso-de-radioformula'],
  ['Operación audiovisual', 'Presencial', 'manejodecamara'],
  ['Grabación y edición de podcast', 'Grabado', 'cursoediciondeaudio'],
  ['Edición de video en CapCut', 'Grabado', 'cursoedicionvideo'],
];

export function renderTourClub({ studioAccess = false } = {}) {
  return `<section id="club" class="tour-scene tour-learning tour-learning-club" aria-labelledby="tour-heading-club">
    <div class="learning-club-light" aria-hidden="true"></div>
    <div class="learning-copy learning-club-copy">
      <div class="learning-intro">
        <h2 id="tour-heading-club" tabindex="-1">Club de Creadores</h2>
        <p>¡Sumate a la comunidad de creadores más grande del país! Tenemos planes mensuales y trimestrales pensados para que vengas a generar contenido de calidad. Técnica, escenografía y operador incluidos.</p>
        <div class="tour-tail-actions">
          <a class="door-button" href="#contacto" data-inquiry-service="Club de Creadores">Consultanos ${arrow}</a>
          <a href="${contact.reserve}">Reservar estudio ${arrow}</a>${studioAccess ? `
          <a href="/gestion/">Acceso de miembros ${arrow}</a>` : ''}
        </div>
      </div>
      <div class="learning-slate-art" aria-hidden="true">
        <div class="learning-slate">
          <span class="learning-slate-body">${slatePhoto}</span>
          <span class="learning-jaw-hinge">${slatePhoto}</span>
          <img class="learning-mate" src="/assets/home-brand/mate.webp" width="512" height="512" alt="" loading="lazy" decoding="async">
        </div>
      </div>
    </div>
  </section>`;
}

export function renderTourCourses() {
  return `<section id="cursos" class="tour-scene tour-learning tour-learning-courses" aria-labelledby="tour-heading-cursos">
    <div class="learning-courses-room" aria-hidden="true"></div>
    <div class="learning-courses-light" aria-hidden="true"></div>
    <div class="learning-copy learning-courses-copy">
      <div class="learning-intro">
        <h2 id="tour-heading-cursos" tabindex="-1">Nuestros cursos</h2>
        <p>Queremos que formes parte de la industria del contenido, por eso, desarrollamos una serie de cursos grabados y presenciales para que te formes profesionalmente.</p>
        <a class="learning-catalog" href="/courses/">Ver todos los cursos ${arrow}</a>
      </div>
      <ul class="learning-course-program" aria-label="Cursos destacados">
        ${courses.map(([name, format, slug]) => `<li><a href="/courses/${slug}/"><span>${name}<small>${format}</small></span>${arrow}</a></li>`).join('')}
      </ul>
    </div>
  </section>`;
}
