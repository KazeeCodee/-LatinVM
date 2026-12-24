import { courses, guides, projects } from './content.mjs';
import { renderHomeDoor, renderTourPage } from './home-door.mjs';
import { renderPortfolioDetail, renderPortfolioGrid } from './home-tour-portfolio.mjs';
import { renderDirectory, renderArticle } from './reading.mjs';

function page(path, title, description, content) {
  return { path, title, body: ({ studioAccess } = {}) => renderTourPage({
    title: title + ' — LatinVM', description, content: content(), studioAccess,
  }) };
}

const portfolioDescription = 'Trabajos de LatinVM. Podcasts, transmisiones y coberturas audiovisuales.';
const directories = [
  { path: '/courses/', title: 'Nuestros cursos', entries: courses, back: '/#cursos' },
  { path: '/recursos/', title: 'Recursos', entries: guides, back: '/#servicios' },
];

export const routes = [
  { path: '/', title: 'LatinVM', body: renderHomeDoor },
  page('/trabajos/', 'Portfolio completo', portfolioDescription, renderPortfolioGrid),
  ...projects.map(project => page('/trabajos/' + project.slug + '/', project.title,
    project.intro, () => renderPortfolioDetail(project))),
  ...directories.flatMap(directory => [
    page(directory.path, directory.title, directory.title + ' de LatinVM', () => renderDirectory(directory)),
    ...directory.entries.map(entry => page(directory.path + entry.slug + '/', entry.title,
      entry.summary, () => renderArticle(directory, entry))),
  ]),
];

export const render = (route, options) => route.body(options);

export const notFound = ({ studioAccess } = {}) => renderTourPage({
  studioAccess,
  title: 'Página no encontrada — LatinVM',
  description: 'Volvé al inicio de LatinVM.',
  content: '<section class="portfolio-page"><a class="portfolio-back" href="/">← Volver al inicio</a><h1>Página no encontrada</h1></section>',
});

// Published links that now correspond to sections of the home page.
const services = {
  podcast: 'podcast',
  streaming: 'estudio-4',
  'alquiler-estudio-fotografico': 'fotografia',
  'cobertura-eventos': 'estudio-5',
};

export const redirects = {
  '/experiencia/': '/',
  '/propuesta-3/': '/',
  '/formaparte/': '/#contacto',
  '/nosotros/': '/#galeria',
  '/servicios/': '/#servicios',
  '/estudio/': '/#galeria',
  '/club-de-creadores/': '/#club',
  '/contacto/': '/#contacto',
  '/aprender/': '/courses/',
  ...Object.fromEntries(Object.entries(services).flatMap(([slug, id]) => [
    ['/' + slug + '/', '/#' + id],
    ['/servicios/' + slug + '/', '/#' + id],
  ])),
  ...Object.fromEntries(courses.map(course => ['/' + course.slug + '/', '/courses/' + course.slug + '/'])),
};
