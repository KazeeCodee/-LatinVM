const doorWordmark = `<svg viewBox="320 234 562 171" aria-hidden="true" focusable="false">
  <defs><filter id="tour-wordmark-alpha" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  2 0 0 0 -.85"/></filter></defs>
  <image href="/assets/latinvm-logo.webp" width="1200" height="649" filter="url(#tour-wordmark-alpha)"/>
</svg>`;

export function renderTourHeader(home = '') {
  return `<a class="door-skip" href="#main">Saltar al contenido</a>
  <header class="door-header" data-door-header>
    <div class="door-header-inner">
      <a class="door-logo" href="${home}#inicio" aria-label="LatinVM, inicio">${doorWordmark}</a>
      <button class="door-menu" type="button" data-door-menu aria-expanded="false" aria-controls="door-nav">Menú<span aria-hidden="true"></span></button>
      <nav id="door-nav" class="door-nav" data-door-nav aria-label="Navegación principal">
        <a href="${home}#servicios">Servicios</a>
        <a href="${home}#trabajos">Trabajos</a>
        <a href="${home}#galeria">Estudio</a>
        <a href="${home}#cursos">Cursos</a>
        <a href="${home}#inversion">Invertí en LatinVM</a>
        <a class="door-button door-nav-contact" href="${home}#contacto">Contanos tu proyecto <span aria-hidden="true">↗</span></a>
      </nav>
    </div>
  </header>`;
}

export function renderTourIntro() {
  return `<div class="door-intro tour-entry">
    <div class="door-leaves" aria-hidden="true">
      <div class="door-leaf door-leaf-left"></div>
      <div class="door-leaf door-leaf-right"></div>
    </div>
    <h1 class="tour-entry-title">
      <span class="tour-entry-line"><span class="tour-entry-words">Tu próxima grabación</span></span>
      <span class="tour-entry-line tour-entry-accent"><span class="tour-entry-words">empieza acá.</span></span>
    </h1>
    <p class="tour-entry-description">LatinVM es un estudio audiovisual ubicado en el microcentro porteño. Realizamos Streamings, Podcast, Fotografía y Coberturas Audiovisuales.</p>
    <a class="tour-entry-action" href="#servicios">Entrar al estudio <span aria-hidden="true">↓</span></a>
  </div>`;
}
