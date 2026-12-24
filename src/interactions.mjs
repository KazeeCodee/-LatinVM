const WHATSAPP_URL = 'https://wa.me/5491154867705';

export function filterProjects(projects, category = 'all') {
  return projects.filter(project => category === 'all' || project.category === category);
}

function inquiryText(fields = {}) {
  const value = field => String(fields[field] ?? '').trim();
  return [
    'Hola, LatinVM. Quiero conversar sobre un proyecto.',
    '',
    `Nombre: ${value('name')}`,
    ...(value('email') ? [`Email: ${value('email')}`] : []),
    ...(value('organization') ? [`Marca: ${value('organization')}`] : []),
    `Servicio: ${value('service') || 'Necesito orientación'}`,
    `Fecha: ${value('date') || 'A definir'}`,
    '',
    value('message'),
  ].join('\n');
}

export function buildInquiryURL(fields = {}) {
  const url = new URL(WHATSAPP_URL);
  url.searchParams.set('text', inquiryText(fields));
  return url.href;
}

export function setupPortfolio(root) {
  const filters = [...root.querySelectorAll('[data-filter]')];
  const grid = root.querySelector('[data-portfolio-grid]');
  const status = root.querySelector('[data-filter-status]');
  if (!filters.length || !grid) return;

  let category = 'all';
  function update() {
    let count = 0;
    for (const project of grid.children) {
      project.hidden = category !== 'all' && project.dataset.category !== category;
      if (!project.hidden) count += 1;
    }
    for (const filter of filters) {
      filter.setAttribute('aria-pressed', String(filter.dataset.filter === category));
    }
    if (status) status.textContent = count ? count + (count === 1 ? ' trabajo' : ' trabajos') : 'Sin trabajos para mostrar';
  }
  for (const button of filters) button.addEventListener('click', () => {
    category = button.dataset.filter;
    update();
  });
  new MutationObserver(update).observe(grid, { childList: true });
  update();
}
