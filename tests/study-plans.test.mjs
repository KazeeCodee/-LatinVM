import test from 'node:test';
import assert from 'node:assert/strict';
import { studioAccess } from '../scripts/studio-access.mjs';
import { renderHomeDoor } from '../src/home-door.mjs';
import { renderStudyPlans } from '../src/home-tour-plans.mjs';
import { plans } from '../studioflow/src/modules/mercadopago/plans.ts';

test('las tarjetas de suscripción están justo antes del cierre y coinciden con los precios del aula', () => {
  const { home, redirects } = studioAccess({ url: 'https://gestion.example.org' });
  const ids = Array.from(home.matchAll(/<section id="([^"]+)"/g), match => match[1]);
  assert.deepEqual(ids.slice(-3), ['contacto', 'planes', 'inversion']);
  assert.ok(home.includes(renderStudyPlans('es')));
  assert.equal(redirects['/planes/'], 'https://gestion.example.org/planes');
  for (const [lang, heading] of [['es', 'Elegí tu plan'], ['en', 'Choose your plan'], ['ru', 'Выберите тариф']]) {
    const section = renderStudyPlans(lang);
    assert.ok(section.includes(heading));
    assert.match(section, /Mercado Pago/);
    const cards = Array.from(section.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g), m => m[1]);
    assert.equal(cards.length, 2);
    for (const [index, tier] of ['base', 'full'].entries()) {
      const { name, amount } = plans[tier];
      const card = cards[index];
      assert.ok(card.includes('>' + name + '</h3>'));
      assert.ok(card.includes('$' + amount.toLocaleString('es-AR') + '</strong> ARS'));
      assert.ok(card.includes('href="/planes/?tier=' + tier + '"'));
      assert.equal(card.match(/<li>/g).length, 3);
    }
    if (lang === 'es') {
      assert.doesNotMatch(cards[0], /pasantías|masterclasses/i);
      assert.match(cards[1], /Postulación a pasantías en el estudio/);
      assert.match(cards[1], /Masterclasses presenciales/);
      assert.match(section, /se renueva cada mes/);
    }
  }
  assert.doesNotMatch(renderHomeDoor(), /id="planes"|href="\/planes\//);
});
