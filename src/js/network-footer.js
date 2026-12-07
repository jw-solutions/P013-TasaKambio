/**
 * Componente del pie de pagina "+ jw-solutions" (franja 1x4 con logos SVG monocromaticos y tooltips).
 * Traducido en vivo en los 7 idiomas via i18n.js. Usa dom-safe.js: 0 innerHTML, 0 style inline.
 */

import { getSafeNetworkItems } from '../config/site-config.js';
import { el, svgEl, clearNode } from './dom-safe.js';
import { t } from './i18n.js';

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
    ['rect', { x: '2', y: '2', width: '20', height: '20', rx: '5', 'stroke-width': '1.6' }],
    ['path', { d: 'M8 7C6.6 7 6.3 7.8 6.3 9v1.5c0 .9-.6 1.3-1.3 1.5.7.2 1.3.6 1.3 1.5V15c0 1.2.3 2 1.7 2', 'stroke-width': '1.6' }],
    ['path', { d: 'M16 7c1.4 0 1.7.8 1.7 2v1.5c0 .9.6 1.3 1.3 1.5-.7.2-1.3.6-1.3 1.5V15c0 1.2-.3 2-1.7 2', 'stroke-width': '1.6' }],
    ['text', { x: '12', y: '12.4', 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: 'currentColor', stroke: 'none', 'font-size': '6.4', 'font-weight': '800' }, 'CF']
  ],
  calculator: [
    ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '4' }],
    ['path', { d: 'M11.5 6.8v10.4M14 9.6a3 3 0 1 0 0 4.8' }],
    ['circle', { cx: '16.8', cy: '12', r: '1.1', fill: 'currentColor', stroke: 'none' }]
  ]
};

const TAG_KEY_MAP = Object.freeze({
  hub: 'footer.tag.hub',
  academy: 'footer.tag.academy',
  formatter: 'footer.tag.tool',
  calculator: 'footer.tag.calculator'
});

function createEcoIcon(iconKey) {
  const svg = svgEl('svg', {
    class: 'eco-logo',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.9',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true'
  });

  const shapes = ICON_SHAPES[iconKey] || ICON_SHAPES.hub;
  for (const [tag, attrs, text] of shapes) {
    svg.appendChild(svgEl(tag, attrs, text));
  }
  return svg;
}

export function renderNetworkFooter(container, cfg, { homeHref = './index.html' } = {}) {
  if (!container || !cfg) return;
  clearNode(container);

  const wrapper = el('div', 'network-footer__inner');
  const block = el('section', 'network-block');
  block.setAttribute('aria-labelledby', 'network-heading');

  const header = el('div', 'network-footer__head');
  const title = el('h2', 'network-footer__title');
  title.id = 'network-heading';
  title.setAttribute('aria-label', t('footer.titleAria'));
  const plus = el('span', 'network-plus', '+');
  plus.setAttribute('aria-hidden', 'true');
  const brand = el('span', 'network-brand', 'jw-solutions');
  title.append(plus, brand);

  const subtitle = el('p', 'network-footer__subtitle', t('footer.subtitle'));
  header.append(title, subtitle);

  const strip = el('div', 'ecosystem-strip');
  strip.id = 'ecosystem-strip';
  const items = getSafeNetworkItems(cfg);

  for (const item of items) {
    const isCurrent = Boolean(item.current);
    const tipId = `eco-tip-${item.id}`;
    const cell = el('div', isCurrent ? 'eco-item is-current' : 'eco-item');

    const link = el('a', 'eco-link');
    link.setAttribute('aria-describedby', tipId);
    if (isCurrent) {
      link.href = homeHref;
      link.setAttribute('aria-current', 'page');
    } else {
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }

    const left = el('span', 'eco-left');
    left.append(createEcoIcon(item.icon || 'hub'), el('span', 'eco-name', item.name));

    const tagKey = TAG_KEY_MAP[item.icon] || 'footer.tag.hub';
    const tag = el('span', 'eco-tag', t(tagKey));
    link.append(left, tag);

    const descKey = `footer.desc.${item.id}`;
    const translatedDesc = t(descKey);
    const tooltipText = translatedDesc !== descKey ? translatedDesc : (item.description || '');
    const tooltip = el('div', 'eco-tooltip', tooltipText);
    tooltip.id = tipId;
    tooltip.setAttribute('role', 'tooltip');

    cell.append(link, tooltip);
    strip.append(cell);
  }

  block.append(header, strip);

  const brandName = cfg.brand?.workingName || 'RateCents';
  const meta = el('p', 'network-footer__meta', t('footer.copyright', { brand: brandName }));

  wrapper.append(block, meta);
  container.append(wrapper);
}
