import { studioPhotoDescriptions, studioPhotoPath } from './home-tour-gallery.mjs';

function studioPhotos(...numbers) {
  return numbers.map(number => [studioPhotoPath(number - 1), studioPhotoDescriptions[number - 1]]);
}

const homeServices = [
  {
    id: 'podcast',
    name: 'Podcast',
    label: 'Podcast',
    title: 'Grabá tu Podcast',
    description: 'Armamos la puesta, el audio y las cámaras. Te entregamos el material en 4K y si lo necesitás, también editamos.',
    photos: studioPhotos(1, 5, 20),
    stickers: ['microfono'],
    action: 'Quiero grabar',
    color: '#734890',
  },
  {
    id: 'estudio-4',
    name: 'Streaming',
    label: 'Streaming',
    title: 'En vivo, estés donde estés.',
    description: 'Realizamos streamings de programas, shows y eventos corporativos desde el estudio o en tu locación.',
    photos: [
      ['/assets/futvoley.webp', 'Competencia de futvoley transmitida por LatinVM'],
      ...studioPhotos(19, 22),
    ],
    stickers: ['obelisco', 'boleto'],
    action: 'Planeá tu streaming',
    color: '#505fbe',
  },
  {
    id: 'fotografia',
    name: 'Fotografía',
    label: 'Estudio fotográfico',
    title: 'Fotografía',
    description: '¿Sos fotógrafa o fotógrafo? Súmate al FotoClub de LatinVM. Equipo técnico y fondos infinitos a disposición para tu campaña 💪',
    photos: studioPhotos(2, 3, 21),
    stickers: ['camara', 'corazon'],
    action: 'Consultá por el espacio',
    color: '#8257ba',
  },
  {
    id: 'estudio-5',
    name: 'Coberturas',
    label: 'Cobertura audiovisual',
    title: 'Convertimos tu evento en contenido.',
    description: 'Filmamos eventos corporativos, shows y obras. Editamos piezas dinámicas listas para compartirlas en redes sociales.',
    photos: [
      ['/assets/santander-project.webp', 'Panel de Santander Payments Day'],
      ['/assets/tedx.webp', 'Patricia Jebsen durante su charla TEDx'],
      ['/assets/tranquera-poster.jpg', 'Escena de la producción para La Tranquera'],
    ],
    stickers: ['camara', 'corazon'],
    action: 'Consultá por una cobertura',
    color: '#934e53',
  },
];

function renderService(service, position) {
  const [image, alt] = service.photos[0];
  return `<article id="${service.id}" class="tour-service" data-service-slide aria-labelledby="tour-heading-${service.id}" style="--room-color:${service.color}">
    <div class="tour-service-media">
      <div class="tour-service-photo">
        <img id="tour-photo-${service.id}" class="tour-room-image" data-service-photo src="${image}" alt="${alt}" fetchpriority="${position === 0 ? 'high' : 'low'}" decoding="async">
        ${service.stickers.map(name => `<img class="tour-service-sticker" src="/assets/home-brand/${name}.webp" alt="" width="512" height="512" loading="lazy" decoding="async">`).join('')}
      </div>
      <div class="tour-photo-dots" role="group" aria-label="Fotos de ${service.name}" data-service-control hidden>
        <button type="button" class="tour-photo-step" data-photo-step="-1" aria-label="Foto anterior de ${service.name}" aria-controls="tour-photo-${service.id}"><span class="tour-carousel-chevron" aria-hidden="true"></span></button>
        ${service.photos.map(([src, description], index) => `<button type="button" data-photo-src="${src}" data-photo-alt="${description}" aria-label="Foto ${index + 1} de ${service.photos.length}" aria-controls="tour-photo-${service.id}" aria-pressed="${index === 0}"></button>`).join('')}
        <button type="button" class="tour-photo-step" data-photo-step="1" aria-label="Foto siguiente de ${service.name}" aria-controls="tour-photo-${service.id}"><span class="tour-carousel-chevron" aria-hidden="true"></span></button>
      </div>
    </div>
    <div class="tour-room-copy">
      <p class="tour-room-label">${service.label}</p>
      <h3 id="tour-heading-${service.id}">${service.title}</h3>
      <p class="tour-room-description">${service.description}</p>
      <a class="door-button" href="#contacto">${service.action} <span aria-hidden="true">↗</span></a>
    </div>
  </article>`;
}

export function renderTourServices() {
  return `<section id="servicios" class="tour-scene tour-services" data-services-carousel aria-labelledby="tour-heading-services">
    <div class="tour-services-shell">
      <div class="tour-services-index">
        <h2 id="tour-heading-services" tabindex="-1">Nuestros servicios</h2>
        <div class="tour-services-navigation">
          <nav aria-labelledby="tour-heading-services">
            <ul>${homeServices.map(service => `<li><a data-service-link href="#${service.id}">${service.name}</a></li>`).join('')}</ul>
          </nav>
          <button class="tour-carousel-arrow tour-service-rotation" type="button" data-service-rotation aria-label="Pausar avance automático" aria-controls="tour-service-track" hidden>Ⅱ</button>
        </div>
      </div>
      <div class="tour-services-belt">
        <button class="tour-carousel-arrow tour-service-prev" type="button" data-service-control data-service-step="-1" aria-label="Servicio anterior" aria-controls="tour-service-track" hidden><span class="tour-carousel-chevron" aria-hidden="true"></span></button>
        <div id="tour-service-track" class="tour-services-track" data-service-track tabindex="0" aria-label="Cinta de servicios">
          ${homeServices.map(renderService).join('\n          ')}
        </div>
        <button class="tour-carousel-arrow tour-service-next" type="button" data-service-control data-service-step="1" aria-label="Servicio siguiente" aria-controls="tour-service-track" hidden><span class="tour-carousel-chevron" aria-hidden="true"></span></button>
      </div>
    </div>
  </section>`;
}
