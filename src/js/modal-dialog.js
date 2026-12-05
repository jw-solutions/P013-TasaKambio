/**
 * Controlador resiliente de modales <dialog> (Guia Maestra v2.1).
 * - Apertura via showModal() en try/catch con fallback open + clase .rc-modal--fallback.
 * - Cierre por [data-dialog-close], tecla Escape o clic en backdrop devolviendo el foco al disparador.
 * - Copia rapida al portapapeles con anuncio accesible (aria-live).
 */

const triggerMap = new WeakMap();

export function openDialog(dialog, triggerEl = null) {
  if (!dialog) return false;
  const opener = triggerEl || (typeof document !== 'undefined' ? document.activeElement : null);
  if (opener) {
    triggerMap.set(dialog, opener);
  }
  try {
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
      dialog.classList.add('rc-modal--fallback');
    }
  } catch {
    dialog.setAttribute('open', '');
    dialog.classList.add('rc-modal--fallback');
  }
  return true;
}

export function closeDialog(dialog) {
  if (!dialog) return;
  try {
    if (typeof dialog.close === 'function' && dialog.open) {
      dialog.close();
    }
  } catch {
    /* fallback */
  }
  dialog.removeAttribute('open');
  dialog.classList.remove('rc-modal--fallback');

  const lastTrigger = triggerMap.get(dialog);
  if (lastTrigger && typeof lastTrigger.focus === 'function') {
    lastTrigger.focus();
  }
}

export function bindDialog(dialog) {
  if (!dialog || dialog.dataset.rcDialogBound === '1') return;
  dialog.dataset.rcDialogBound = '1';

  for (const closeBtn of dialog.querySelectorAll('[data-dialog-close]')) {
    closeBtn.addEventListener('click', () => closeDialog(dialog));
  }

  dialog.addEventListener('cancel', (ev) => {
    ev.preventDefault();
    closeDialog(dialog);
  });

  dialog.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      closeDialog(dialog);
    }
  });

  dialog.addEventListener('click', (ev) => {
    if (ev.target === dialog) {
      closeDialog(dialog);
    }
  });
}

export async function copyToClipboard(text, statusEl = null, okText = 'Copiado', failText = 'No se pudo copiar') {
  const safeText = String(text ?? '');
  let copied = false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(safeText);
      copied = true;
    }
  } catch {
    copied = false;
  }

  if (!copied && typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = safeText;
      ta.setAttribute('readonly', '');
      ta.className = 'sr-only';
      document.body.appendChild(ta);
      ta.select();
      copied = document.execCommand('copy');
      ta.remove();
    } catch {
      copied = false;
    }
  }

  if (statusEl) {
    statusEl.textContent = copied ? okText : failText;
  }
  return copied;
}
