/**
 * Divulgacion progresiva accesible (Guia Maestra v2.1).
 * Sincroniza [data-disclosure-target], aria-expanded="false" y atributo hidden por defecto,
 * con auto-apertura automatica al navegar por #hash.
 */

export function setDisclosureOpen(btn, target, open) {
  if (!btn || !target) return;
  const isOpen = Boolean(open);
  btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  target.hidden = !isOpen;
}

export function openDisclosureForHash(hashValue, root = document) {
  const cleanHash = String(hashValue || '').replace(/^#/, '').trim();
  if (!cleanHash) return false;

  const anchor = root.getElementById(cleanHash);
  if (!anchor) return false;

  const triggers = root.querySelectorAll('[data-disclosure-target]');
  for (const btn of triggers) {
    const targetId = btn.getAttribute('data-disclosure-target');
    if (!targetId) continue;
    const target = root.getElementById(targetId);
    if (!target) continue;
    if (target === anchor || target.contains(anchor)) {
      setDisclosureOpen(btn, target, true);
      if (typeof anchor.scrollIntoView === 'function') {
        const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        anchor.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      }
      return true;
    }
  }
  return false;
}

export function initDisclosures(root = document) {
  const triggers = root.querySelectorAll('[data-disclosure-target]');
  for (const btn of triggers) {
    const targetId = btn.getAttribute('data-disclosure-target');
    if (!targetId) continue;
    const target = root.getElementById(targetId);
    if (!target) continue;

    if (!btn.hasAttribute('aria-controls')) {
      btn.setAttribute('aria-controls', targetId);
    }
    const initiallyOpen = btn.getAttribute('aria-expanded') === 'true' && !target.hidden;
    setDisclosureOpen(btn, target, initiallyOpen);

    btn.addEventListener('click', () => {
      const currentlyOpen = btn.getAttribute('aria-expanded') === 'true';
      setDisclosureOpen(btn, target, !currentlyOpen);
    });
  }

  if (typeof window !== 'undefined') {
    if (window.location.hash) {
      openDisclosureForHash(window.location.hash, root);
    }
    window.addEventListener('hashchange', () => {
      openDisclosureForHash(window.location.hash, root);
    });
  }
}
