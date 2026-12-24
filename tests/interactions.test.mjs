import test from 'node:test';
import assert from 'node:assert/strict';

const interactions = await import('../src/interactions.mjs').catch(() => ({}));

test('portfolio filters keep the original order and leave the source unchanged', () => {
  assert.equal(typeof interactions.filterProjects, 'function', 'portfolio filtering is not implemented');
  const projects = [
    { id: 'a', category: 'podcast' },
    { id: 'b', category: 'streaming' },
    { id: 'c', category: 'podcast' },
  ];
  assert.deepEqual(interactions.filterProjects(projects, 'podcast').map(project => project.id), ['a', 'c']);
  assert.deepEqual(interactions.filterProjects(projects, 'all'), projects);
  assert.deepEqual(interactions.filterProjects(projects, 'unknown'), []);
  assert.equal(projects.length, 3);
});

test('inquiry URL prepares a draft for the verified phone and preserves user punctuation', () => {
  assert.equal(typeof interactions.buildInquiryURL, 'function', 'inquiry preparation is not implemented');
  const url = new URL(interactions.buildInquiryURL({
    name: 'Ana & Juan',
    email: 'hola+proyecto@example.com',
    organization: 'Marca & Equipo',
    service: 'Podcast',
    date: '2026-12-12',
    message: 'Una serie <con invitados> + edición.\n¿Podemos conversar?',
  }));
  assert.equal(url.origin, 'https://wa.me');
  assert.equal(url.pathname, '/5491154867705');
  const message = url.searchParams.get('text');
  for (const value of ['Ana & Juan', 'hola+proyecto@example.com', 'Marca & Equipo', 'Podcast', '2026-12-12', 'Una serie <con invitados> + edición.', '¿Podemos conversar?']) {
    assert.ok(message.includes(value), `The draft is missing ${value}`);
  }
  assert.equal([...url.searchParams.keys()].length, 1);
});

test('inquiry accepts an undecided date without exposing undefined values', () => {
  assert.equal(typeof interactions.buildInquiryURL, 'function', 'inquiry preparation is not implemented');
  const message = new URL(interactions.buildInquiryURL({ name: 'Ana', service: 'Streaming', message: 'Un evento' })).searchParams.get('text');
  assert.ok(!message.includes('undefined'));
  assert.ok(!message.includes('null'));
  assert.doesNotMatch(message, /Email:|Marca:/);
  assert.ok(message.includes('A definir'));
});
