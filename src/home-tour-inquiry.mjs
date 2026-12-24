import { buildInquiryURL } from './interactions.mjs';

export function setupTourInquiry() {
  const form = document.querySelector('[data-tour-inquiry]');
  const dialog = document.querySelector('[data-tour-inquiry-dialog]');
  if (!form || !dialog) return;

  const preview = dialog.querySelector('[data-tour-inquiry-text]');
  const send = dialog.querySelector('[data-tour-inquiry-send]');
  const service = form.elements.service;
  form.hidden = false;
  document.addEventListener('click', event => {
    const shortcut = event.target.closest('[data-inquiry-service]');
    if (shortcut) service.value = shortcut.dataset.inquiryService;
  });
  form.addEventListener('input', event => event.target.setCustomValidity?.(''));
  form.addEventListener('submit', event => {
    event.preventDefault();
    for (const name of ['name', 'message']) {
      const field = form.elements[name];
      field.setCustomValidity(field.value.trim() ? '' : 'Completá este campo.');
    }
    if (!form.reportValidity()) return;

    const url = new URL(buildInquiryURL(Object.fromEntries(new FormData(form))));
    preview.textContent = url.searchParams.get('text');
    send.href = url.href;
    dialog.showModal();
  });
}
