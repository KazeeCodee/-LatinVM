import { contact } from './content.mjs';

const investmentInquiryUrl = `${contact.wa}?text=${encodeURIComponent('Hola, LatinVM. Me interesa invertir en el estudio. Quisiera conocer el proyecto y conversar con el equipo.')}`;

export function renderTourInvestment() {
  return `<div class="tour-closing-investment">
    <h3 id="tour-heading-inversion">Invertí en LatinVM</h3>
    <p>Invertí en nuestro crecimiento con las siguientes modalidades:</p>
    <ul>
      <li>RENTA FIJA</li>
      <li>RENTA MIXTA</li>
      <li>CONCESIÓN</li>
    </ul>
    <a href="${investmentInquiryUrl}" target="_blank" rel="noopener noreferrer" aria-label="Consultar por inversión en WhatsApp">Consultar por inversión <span aria-hidden="true">↗</span></a>
  </div>`;
}
