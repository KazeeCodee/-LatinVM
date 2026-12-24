import { boardSize, escapeHtml as escape, validLocation, validateCatalog } from '../catalog.mjs';

const $ = selector => document.querySelector(selector);
const login = $('#login');
const dialog = $('#modal');
const form = $('#edit');
const fields = form.elements;
const items = $('#items');
const save = $('#publish');
const discard = $('#discard');
const status = $('#status');
let tab = 'photos';
let original;
let draft;
let editing;
let dragging;
let pendingImage;
let busy = false;
let dirty = false;

async function request(action, data) {
  const options = { cache: 'no-store' };
  if (data) {
    const binary = data instanceof Blob;
    options.method = 'POST';
    options.headers = {
      'X-LatinVM-Editor': '1',
      'Content-Type': binary ? 'application/octet-stream' : 'application/json',
    };
    options.body = binary ? data : JSON.stringify(data);
  }
  const response = await fetch('/api/catalog?action=' + action, options);
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    const error = new Error(result?.error || 'No se pudo completar la operación. Volvé a intentar.');
    error.status = response.status;
    throw error;
  }
  return result;
}

function screen(signedIn) {
  $('#loading').hidden = true;
  $('#access').hidden = signedIn;
  $('#logout').hidden = !signedIn;
  $('#editor').hidden = !signedIn;
}

function setStatus(message, error = false) {
  status.textContent = message;
  status.classList.toggle('error', error);
}

function render(message) {
  const entries = draft[tab];
  const board = tab === 'photos';
  dirty = JSON.stringify(draft) !== JSON.stringify(original);
  for (const button of document.querySelectorAll('[data-tab]')) {
    button.setAttribute('aria-pressed', button.dataset.tab === tab);
    button.querySelector('span').textContent = draft[button.dataset.tab].length;
  }
  $('#title').textContent = board ? 'Tablón de fotos' : 'Trabajos';
  $('#hint').textContent = board
    ? 'Las primeras ' + boardSize + ' fotos van al tablón. Las demás se ven en «Ver más».'
    : 'Los trabajos aparecen de izquierda a derecha en la página de inicio.';
  $('#add').textContent = board ? '+ Agregar foto' : '+ Agregar trabajo';
  $('#add').disabled = entries.length >= 100;
  items.innerHTML = entries.map(({ image, title, href, category }, i) => {
    const extra = board && i >= boardSize;
    const label = escape(title);
    const info = board ? (href ? 'Con enlace ↗' : '') : (category || new URL(href, location.href).hostname);
    return '<li draggable="true" data-index="' + i + '">' +
      '<button class="cover" aria-label="Editar ' + label + '"><img draggable="false" loading="lazy" src="' + escape(image) + '" alt="">' +
      '<span class="' + (extra ? 'extra' : '') + '">' + (i + 1) + (extra ? ' · Ver más' : '') + '</span></button>' +
      '<div class="meta"><strong>' + label + '</strong>' + (info ? '<small>' + escape(info) + '</small>' : '') + '</div>' +
      '<div class="actions"><button class="move" aria-label="Adelantar ' + label + '" data-delta="-1"' + (i ? '' : ' disabled') + '>←</button>' +
      '<button class="move" aria-label="Atrasar ' + label + '" data-delta="1"' + (i + 1 < entries.length ? '' : ' disabled') + '>→</button>' +
      '<button>Editar</button></div></li>';
  }).join('');
  save.disabled = discard.disabled = !dirty;
  setStatus(message || (dirty ? 'Cambios sin publicar en esta pestaña' : 'Todo publicado'));
}

async function enter() {
  try {
    if (!draft) {
      original = await request('edit');
      draft = structuredClone(original);
    }
    render();
    screen(true);
  } catch (error) {
    screen(false);
    if (error.status !== 401) $('#login-error').textContent = error.message;
  }
}

login.onsubmit = async event => {
  event.preventDefault();
  $('#login-error').textContent = '';
  login.querySelector('button').disabled = true;
  try {
    await request('login', { password: login.elements.password.value });
    login.reset();
    await enter();
  } catch (error) { $('#login-error').textContent = error.message; }
  finally { login.querySelector('button').disabled = false; }
};

$('#logout').onclick = async () => {
  if (dirty && !confirm('¿Salir y descartar los cambios sin publicar?')) return;
  try {
    await request('logout', {});
    dirty = false;
    location.reload();
  } catch (error) { setStatus(error.message, true); }
};

window.addEventListener('beforeunload', event => {
  if (!dirty && !busy) return;
  event.preventDefault();
  event.returnValue = true;
});

for (const button of document.querySelectorAll('[data-tab]')) {
  button.onclick = () => { tab = button.dataset.tab; render(); };
}

function move(from, to) {
  const list = draft[tab];
  if (from === to || from == null || to < 0 || to >= list.length) return;
  list.splice(to, 0, list.splice(from, 1)[0]);
  render();
  items.children[to].querySelector('.cover').focus({ preventScroll: true });
  items.children[to].scrollIntoView({ block: 'nearest' });
}

const indexOf = element => Number(element.closest('li')?.dataset.index);
items.onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  const index = indexOf(button);
  if (button.dataset.delta) move(index, index + Number(button.dataset.delta));
  else edit(index);
};
items.ondragstart = event => {
  dragging = indexOf(event.target);
  event.dataTransfer.setData('text/plain', String(dragging));
  event.dataTransfer.effectAllowed = 'move';
};
items.ondragover = event => {
  if (dragging == null) return;
  event.preventDefault();
  items.querySelector('.target')?.classList.remove('target');
  event.target.closest('li')?.classList.add('target');
};
items.ondragleave = event => event.target.closest('li')?.classList.remove('target');
items.ondragend = () => {
  dragging = undefined;
  items.querySelector('.target')?.classList.remove('target');
};
items.ondrop = event => {
  event.preventDefault();
  const to = indexOf(event.target);
  if (Number.isInteger(to)) move(dragging, to);
  items.ondragend();
};

function preview(url) {
  const img = $('#preview');
  if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
  img.hidden = !url;
  if (url) img.src = url;
  else img.removeAttribute('src');
  $('#placeholder').hidden = Boolean(url);
}
$('#preview').onerror = () => {
  $('#preview').hidden = true;
  $('#placeholder').textContent = 'No se pudo cargar la imagen';
  $('#placeholder').hidden = false;
};

function edit(index) {
  const photos = tab === 'photos';
  const rows = draft[tab];
  const entry = rows[index];
  editing = index;
  form.reset();
  $('#edit-error').textContent = '';
  $('#placeholder').textContent = 'Elegí una foto';
  $('#form-title').textContent = (entry ? 'Editar ' : 'Agregar ') + (photos ? 'foto' : 'trabajo');
  $('#title-label').textContent = photos ? 'Descripción de la foto' : 'Título';
  $('#link-label').textContent = photos ? 'Enlace (opcional)' : 'Enlace del trabajo';
  fields.href.required = !photos;
  $('#category-label').hidden = photos;
  $('#remove').hidden = !entry;
  for (const field of ['image', 'title', 'category', 'href']) fields.namedItem(field).value = entry?.[field] || '';
  fields.position.max = rows.length + (entry ? 0 : 1);
  fields.position.value = entry ? index + 1 : 1;
  preview(entry?.image);
  dialog.showModal();
  dialog.scrollTop = 0;
}

$('#add').onclick = () => edit();
$('#close').onclick = () => dialog.close();
dialog.oncancel = event => { if (busy) event.preventDefault(); };
dialog.onclose = () => { preview(); pendingImage = undefined; };
$('#remove').onclick = () => {
  if (!confirm('¿Eliminar «' + draft[tab][editing].title + '»? Podés descartar el cambio hasta que publiques.')) return;
  draft[tab].splice(editing, 1);
  dialog.close();
  render();
};

fields.image.oninput = () => {
  pendingImage = undefined;
  $('#file').value = '';
  const value = fields.image.value.trim();
  preview(validLocation(value, true) ? value : '');
};
$('#file').onchange = () => {
  const file = $('#file').files[0];
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 25 * 1024 * 1024) {
    $('#edit-error').textContent = 'Elegí un JPG, PNG o WebP de hasta 25 MB.';
    return;
  }
  $('#edit-error').textContent = '';
  pendingImage = file;
  fields.image.value = '';
  preview(URL.createObjectURL(file));
};

async function optimize(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encode = (type, quality) => new Promise(resolve => canvas.toBlob(resolve, type, quality));
  let blob = await encode('image/webp', .91);
  if (!blob || blob.type !== 'image/webp' || blob.size > 3 * 1024 * 1024) {
    blob = await encode('image/jpeg', .82);
  }
  if (!blob || blob.size > 3 * 1024 * 1024) throw new Error('Elegí una imagen más chica.');
  return blob;
}

function handleError(error, report) {
  if (error.status === 401) {
    if (dialog.open) dialog.close();
    screen(false);
    $('#login-error').textContent = error.message;
  } else report(error.message);
}

form.onsubmit = async event => {
  event.preventDefault();
  if (busy) return;
  const fieldsData = Object.fromEntries(new FormData(form));
  const { position, title, category, href, image } = fieldsData;
  const entry = { title, category, href, image: pendingImage ? '/assets/preview.webp' : image.trim() };
  const rows = [...draft[tab]];
  if (editing !== undefined) rows.splice(editing, 1);
  rows.splice(position - 1, 0, entry);
  $('#edit-error').textContent = '';
  busy = true;
  form.inert = true;
  $('#apply').textContent = 'Guardando…';
  try {
    const next = validateCatalog({ ...draft, [tab]: rows });
    if (pendingImage || image.trim() !== draft[tab][editing]?.image) {
      const img = $('#preview');
      if (img.hidden) throw new Error('Revisá la imagen antes de guardar.');
      try { await img.decode(); } catch { throw new Error('No se pudo leer la imagen. Elegí otra.'); }
    }
    if (pendingImage) {
      const uploaded = await request('upload', await optimize(pendingImage));
      next[tab][position - 1].image = uploaded.image;
    }
    draft = { ...next, revision: original.revision };
    dialog.close();
    render();
    items.children[position - 1].scrollIntoView({ block: 'center' });
  } catch (error) {
    handleError(error, message => {
      $('#edit-error').textContent = message;
      $('#edit-error').scrollIntoView({ block: 'center' });
    });
  } finally {
    busy = false;
    form.inert = false;
    $('#apply').textContent = 'Aplicar cambio';
  }
};

discard.onclick = () => {
  if (!confirm('¿Descartar todos los cambios del tablón y de los trabajos?')) return;
  draft = structuredClone(original);
  render();
};

save.onclick = async () => {
  if (busy || !dirty) return;
  busy = true;
  $('#editor').inert = true;
  $('#logout').disabled = true;
  setStatus('Publicando…');
  try {
    original = await request('publish', draft);
    draft = structuredClone(original);
    render('Cambios publicados en la web');
  } catch (error) { handleError(error, message => setStatus(message, true)); }
  finally {
    busy = false;
    $('#editor').inert = false;
    $('#logout').disabled = false;
  }
};

enter();
