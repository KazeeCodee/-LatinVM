// Shared by the editor, public renderers and the API.
export const boardSize = 11;
export const imagePath = /^\/api\/catalog\?image=[a-f0-9]{64}\.webp$/;
export const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
})[c]);

function text(value, label, limit, optional = false) {
  if (typeof value !== 'string' || value.length > limit || (!optional && !value.trim())) {
    throw new Error('Revisá ' + label + ' (hasta ' + limit + ' caracteres).');
  }
  return value.trim();
}

export function validLocation(value, image = false) {
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x20\\]/.test(value)) return false;
  if (value.startsWith('/')) {
    if (value.startsWith('//')) return false;
    if (!image) return true;
    return imagePath.test(value) || /^\/assets\/(?:[\w-]+\/)*[\w-]+\.(?:jpe?g|png|webp)$/i.test(value);
  }
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password && (url.protocol === 'https:' || (!image && url.protocol === 'http:'));
  } catch { return false; }
}

export function validateCatalog(data) {
  function collection(key, label) {
    const rows = data?.[key];
    if (!Array.isArray(rows) || rows.length > 100) throw new Error('Revisá la cantidad de ' + label + ' (máximo 100).');
    return rows.map((item, i) => {
      const field = label + ' · ' + (i + 1);
      const title = text(item?.title, 'el título de ' + field, 110);
      const image = item.image;
      if (!validLocation(image, true)) throw new Error('Revisá la imagen de ' + field + '.');
      const href = text(item.href ?? '', 'el enlace de ' + field, 2048, key === 'photos');
      if (href && !validLocation(href)) throw new Error('Revisá el enlace de ' + field + '.');
      const entry = { title, image, href };
      if (key === 'works') entry.category = text(item.category, 'el epígrafe de ' + field, 70, true);
      return entry;
    });
  }
  return { photos: collection('photos', 'fotos'), works: collection('works', 'trabajos') };
}
