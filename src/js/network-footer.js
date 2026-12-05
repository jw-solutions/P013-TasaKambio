/**
 * Componente del pie de pagina "+ jw-solutions" (franja 1x4 con logos SVG monocromaticos y tooltips).
 * Excluye estrictamente P014-SeguBot. 0 innerHTML, 0 style inline, 0 dominios hardcodeados.
 */

import { getSafeNetworkItems } from '../config/site-config.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const ICON_SHAPES = {
  hub: [
    ['polygon', { points: '12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2' }],
    ['line', { x1: '12', y1: '22', x2: '12', y2: '15.5' }],
    ['polyline', { points: '22 8.5 12 15.5 2 8.5' }]
  ],
  academy: [
    ['rect', { x: '3', y: '4', width: '18', height: '14', rx: '2' }],
    ['polyline', { points: '9 9 6 11 9 13' }],
    ['polyline', { points: '15 9 18 11 15 13' }],
    ['line', { x1: '8', y1: '21', x2: '16', y2: '21' }]
  ],
  formatter: [
    ['path', { d: 'M8 4H6a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2 2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h2' }],
    ['path', { d: 'M16 4h2a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2 2 2 0 0 0-2 2v4a2 2 0 0 1-2 2h-2' }]
  ],
  calculator: [
    ['polyline', { points: '17 1 21 5 17 9' }],
    ['path', { d: 'M3 11V9a4 4 0 0 1 4-4h14' }],
    ['polyline', { points: '7 23 3 19 7 15' }],
    ['path', { d: 'M21 13v2a4 4 0 0 1-4 4H3' }]
  ]
};

function createNode(tag, className, textContent) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (textContent !== undefined) el.textContent = textContent;
  return el;
}

function createEcoIcon(iconKey) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'eco-logo');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('aria-hidden', 'true');

  const shapes = ICON_SHAPES[iconKey] || ICON_SHAPES.hub;
  for (const [tag, attrs] of shapes) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, v);
    }
    svg.appendChild(node);
  }
  return svg;
}

export function renderNetworkFooter(container, cfg) {
  if (!container || !cfg) return;
  container.textContent = '';

  const wrapper = createNode('div', 'network-footer__inner');
  const block = createNode('section', 'network-block');
  block.setAttribute('aria-labelledby', 'network-heading');

  const header = createNode('div', 'network-footer__head');
  const title = createNode('h2', 'network-footer__title');
  title.id = 'network-heading';
  title.setAttribute('aria-label', 'Más sitios de jw-solutions');
  const plus = createNode('span', 'network-plus', '+');
  plus.setAttribute('aria-hidden', 'true');
  const brand = createNode('span', 'network-brand', 'jw-solutions');
  title.append(plus, brand);

  const subtitle = createNode(
    'p',
    'network-footer__subtitle',
    cfg.ecosystemLinks?.networkSubtitle || 'Sitios y herramientas activas del ecosistema JW Solutions.'
  );
  header.append(title, subtitle);

  const strip = createNode('div', 'ecosystem-strip');
  strip.id = 'ecosystem-strip';
  const items = getSafeNetworkItems(cfg);

  for (const item of items) {
    const isCurrent = Boolean(item.current);
    const tipId = `eco-tip-${item.id}`;
    const cell = createNode('div', isCurrent ? 'eco-item is-current' : 'eco-item');

    const link = createNode('a', 'eco-link');
    link.setAttribute('aria-describedby', tipId);
    if (isCurrent) {
      link.href = './index.html';
      link.setAttribute('aria-current', 'page');
    } else {
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }

    const left = createNode('span', 'eco-left');
    left.append(createEcoIcon(item.icon || 'hub'), createNode('span', 'eco-name', item.name));

    const tag = createNode('span', 'eco-tag', item.tag || 'Hub');
    link.append(left, tag);

    const tooltip = createNode('div', 'eco-tooltip', item.description || '');
    tooltip.id = tipId;
    tooltip.setAttribute('role', 'tooltip');

    cell.append(link, tooltip);
    strip.append(cell);
  }

  block.append(header, strip);

  const meta = createNode('p', 'network-footer__meta');
  const brandName = cfg.brand?.workingName || 'RateCents';
  meta.textContent = `© 2026 ${brandName} · Referencia informativa, no asesoría financiera.`;

  wrapper.append(block, meta);
  container.append(wrapper);
}
