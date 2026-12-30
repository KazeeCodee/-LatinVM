import { plans } from '../studioflow/src/modules/mercadopago/plans.ts';

const copy = {
  es: {
    label: 'Aula virtual', heading: 'Elegí tu plan', unit: 'ARS por mes',
    renewal: 'La suscripción se renueva cada mes por Mercado Pago. Podés cancelarla cuando quieras.',
    base: ['Acceso a todos los cursos del aula', 'Clases en video a tu ritmo', 'Cuestionarios y seguimiento de tu progreso'],
    full: ['Todo lo que incluye el plan Base', 'Postulación a pasantías en el estudio', 'Masterclasses presenciales'],
    choose: 'Elegir',
  },
  en: {
    label: 'Virtual classroom', heading: 'Choose your plan', unit: 'ARS per month',
    renewal: 'Your subscription renews monthly through Mercado Pago. Cancel anytime.',
    base: ['Access to all online courses', 'Video lessons at your own pace', 'Quizzes and progress tracking'],
    full: ['Everything in Base', 'Apply for internships at the studio', 'In-person masterclasses'],
    choose: 'Choose',
  },
  ru: {
    label: 'Онлайн-школа', heading: 'Выберите тариф', unit: 'ARS в месяц',
    renewal: 'Подписка продлевается каждый месяц через Mercado Pago. Отменить её можно в любой момент.',
    base: ['Доступ ко всем онлайн-курсам', 'Видеоуроки в удобном темпе', 'Тесты и отслеживание прогресса'],
    full: ['Всё, что входит в тариф Base', 'Возможность подать заявку на стажировку в студии', 'Очные мастер-классы'],
    choose: 'Выбрать',
  },
};

const waveforms = {
  base: [4, 9, 6, 17, 24, 12, 8, 16, 10, 4, 7, 13, 6, 3, 5, 9, 4],
  full: [6, 11, 23, 15, 7, 13, 22, 32, 41, 24, 16, 8, 20, 29, 16, 9, 5],
};

function planCard(tier, text) {
  const { name, amount } = plans[tier];
  const price = amount.toLocaleString('es-AR');
  const wave = waveforms[tier].map((height, i) =>
    `<path d="M${2 + 6 * i} ${(44 - height) / 2}v${height}"/>`
  ).join('');
  return `<article class="study-ticket study-ticket-${tier}" aria-labelledby="study-plan-${tier}">
    <div class="study-ticket-title">
      <h3 id="study-plan-${tier}">${name}</h3>
      <svg aria-hidden="true" width="100" height="44" viewBox="0 0 100 44" stroke="currentColor" stroke-linecap="round" stroke-width="3">${wave}</svg>
    </div>
    <p class="study-price"><strong>$${price}</strong> ${text.unit}</p>
    <ul>${text[tier].map(benefit => `<li>${benefit}</li>`).join('')}</ul>
    <div class="study-ticket-end">
      <a class="door-button" href="/planes/?tier=${tier}">${text.choose} ${name}<span aria-hidden="true">↗</span></a>
    </div>
  </article>`;
}

export function renderStudyPlans(lang = 'es') {
  const text = copy[lang];
  return `<section id="planes" class="tour-scene study-plans" aria-labelledby="tour-heading-planes">
    <div class="study-plans-copy">
      <p class="tour-tail-label">${text.label}</p>
      <h2 id="tour-heading-planes" tabindex="-1">${text.heading}</h2>
      <div class="study-tickets">${Object.keys(waveforms).map(tier => planCard(tier, text)).join('')}</div>
      <p class="study-renewal">${text.renewal}</p>
    </div>
  </section>`;
}
