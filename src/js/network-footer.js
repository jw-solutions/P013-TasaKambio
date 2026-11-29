/**
 * Componente del pie de pagina "Explore More jw-solutions" (estilo network de daxformatter.com).
 * Excluye estrictamente P014-SeguBot y mantiene inactivos los enlaces hacia P013
 * hasta el cierre formal de la Compuerta de Marca en site.config.json.
 * 0 innerHTML inseguro, 0 style inline.
 */

import { getSafeNetworkItems } from '../config/site-config.js';

function createNode(tag, className, textContent) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (textContent !== undefined) el.textContent = textContent;
  return el;
}

export function renderNetworkFooter(container, cfg) {
  if (!container || !cfg) return;
  container.textContent = '';

  const wrapper = createNode('div', 'network-footer__inner');
  const header = createNode('div', 'network-footer__head');
  header.append(
    createNode('h2', 'network-footer__title', cfg.ecosystemLinks?.networkTitle || 'Explore More jw-solutions'),
    createNode('p', 'network-footer__subtitle', cfg.ecosystemLinks?.networkSubtitle || '')
  );

  const list = createNode('ul', 'network-grid');
  const items = getSafeNetworkItems(cfg);

  for (const item of items) {
    const li = createNode('li', 'network-card');
    const link = createNode('a', 'network-card__link');
    link.href = item.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';

    link.append(
      createNode('span', 'network-card__name', item.name),
      createNode('span', 'network-card__desc', item.description)
    );
    li.append(link);
    list.append(li);
  }

  const meta = createNode('p', 'network-footer__meta');
  const gateStatus = cfg.brand?.brandGateStatus || 'OPEN_PENDING_DECISION';
  meta.textContent = `${cfg.brand?.workingName || 'P013'} · Fase 1 MVP (Compuerta de marca: ${gateStatus}) · Referencia informativa, no asesoria financiera.`;

  wrapper.append(header, list, meta);
  container.append(wrapper);
}
