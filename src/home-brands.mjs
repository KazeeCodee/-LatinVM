/**
 * Existing logos, visually checked against LatinVM's archived official portfolio.
 * Source capture: 2026-10-13; site-archive/data/assets.csv and image-references.csv.
 * Context: site-archive/pages/trabajos.md and docs/entendimiento-negocio/README.md.
 * Full provenance and exact pixel bounds: latinvm-home-v3/brand-inventory.json
 * in the 2026/11/05 visualization workspace. These are historical portfolio
 * references, not current contracts, endorsements or exclusive partnerships.
 * Original pixels and colors are retained. BA is excluded: entity unconfirmed.
 * Foundation Bunge y Born and TEDx added from client-supplied artwork 2026-11-24.
 * Bagó added at the client's request using the logo from https://www.bago.com.ar/.
 */
const brands = [
  {id:'santander',name:'Santander',asset:'/assets/santander.webp',w:225,h:225,viewBox:'20 28 190 167',source:'ebe3a6196c014070a512.png'},
  {id:'rappi',name:'Rappi',asset:'/assets/rappi.webp',w:400,h:400,viewBox:'65 92 277 218',source:'faa448bd27312e8b0eb2.jpg'},
  {id:'tiendanube',name:'Tiendanube',asset:'/assets/tiendanube.webp',w:400,h:400,viewBox:'0 166 400 77',source:'f09d837babc2e381b854.jpg'},
  {id:'pascual-toso',name:'Pascual Toso',asset:'/assets/pascual-toso.webp',w:400,h:400,viewBox:'14 146 377 112',source:'146ca6e513324c317d78.jpg'},
  {id:'filtr',name:'Filtr',asset:'/assets/filtr.webp',w:400,h:400,viewBox:'30 110 325 180',source:'9ac6bea140fb54e69213.jpg'},
  {id:'ey',name:'EY',asset:'/assets/brands/ey.png',w:3840,h:2560,viewBox:'1127 461 1586 1638',source:'683e7e55b5f49dccf49b.png',panel:'dark'},
  {id:'cnea',name:'CNEA',asset:'/assets/brands/cnea.png',w:600,h:600,viewBox:'14 13 572 574',source:'f3e1a3b62adc50210375.png'},
  {id:'signum',name:'Signum',asset:'/assets/brands/signum.jpg',w:224,h:224,viewBox:'0 0 224 224',source:'7dd7156688e0e4c8fcc5.jpg'},
  {id:'la-tranquera',name:'La Tranquera',asset:'/assets/brands/la-tranquera.jpg',w:201,h:251,viewBox:'0 0 201 251',source:'1f47532b53e9138effd9.jpg'},
  {id:'tec5-tech',name:'Tec5.tech',asset:'/assets/brands/tec5-tech.jpg',w:1080,h:1080,viewBox:'94 391 924 323',source:'f60af3d5800119a5ae06.jpg'},
  {id:'ssf',name:'SSF',accessibleName:'SSF · Sustentabilidad Sin Fronteras',asset:'/assets/brands/ssf.jpg',w:1080,h:1080,viewBox:'14 301 1044 485',source:'dcca13daacada2d1646b.jpg'},
  {id:'bunge-y-born',name:'Bunge y Born',accessibleName:'Fundación Bunge y Born',asset:'/assets/brands/fundacion-bunge-y-born.jpg',w:1200,h:630,viewBox:'300 230 580 183',source:'Client-provided social-share-default.jpg.jpeg, 2026-11-24'},
  {id:'tedx',name:'TEDx',asset:'/assets/brands/tedx.png',w:3840,h:2160,viewBox:'43 518 3755 1124',source:'Client-provided TEDx-Logo.png, 2026-11-24'},
  {id:'bago',name:'Bagó',asset:'/assets/brands/bago.svg',w:160,h:53,viewBox:'0 0 160 53',source:'https://www.bago.com.ar/wp-content/uploads/2025/08/logo-bago.svg'}
];

const escapeAttribute = value => String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));

function renderLogo(brand, className = '') {
  return `<svg class="lv-brand-logo lv-brand-logo--${brand.id}${className ? ` ${className}` : ''}" xmlns="http://www.w3.org/2000/svg" viewBox="${brand.viewBox}" role="img" aria-label="${escapeAttribute(brand.accessibleName || brand.name)}" focusable="false" preserveAspectRatio="xMidYMid meet"><image href="${brand.asset}" x="0" y="0" width="${brand.w}" height="${brand.h}" preserveAspectRatio="xMidYMid meet"/></svg>`;
}

export function renderBrandMarks() {
  return brands.map(brand => `<figure class="tour-brand-plaque">
      <div class="lv-brand-gallery__visual${brand.panel ? ` lv-brand-gallery__visual--${brand.panel}` : ''}">${renderLogo(brand)}</div>
      <figcaption aria-hidden="true">${brand.name}</figcaption>
    </figure>`).join('');
}
