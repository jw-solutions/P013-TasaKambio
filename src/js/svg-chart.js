/**
 * Renderizador SVG interactivo y accesible (WCAG 2.2 AAA).
 * 100% DOM seguro via dom-safe.js (createElement / createElementNS): cero innerHTML y cero estilos inline.
 */

import { el, svgEl, clearNode } from './dom-safe.js';

function formatNum(value, locale = 'es-VE') {
  if (!Number.isFinite(value)) return '—';
  try {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  } catch {
    return value.toFixed(2);
  }
}

function defaultTranslate(key, vars = {}) {
  const fallback = {
    'chart.hint': 'Pasa el puntero o enfoca un punto del gráfico para ver fecha y valores exactos.',
    'chart.historyPoint': '{date} · Referencia observada: {rate} VES',
    'chart.projPoint': '{date} (+{days}d) · Conservador: {conservative} | Base: {base} | Optimista: {optimistic} VES',
    'chart.pointAriaHistory': 'Dato histórico {date}: {rate} VES',
    'chart.pointAriaProj': 'Proyección {date} (+{days} días): Conservador {conservative}, Base {base}, Optimista {optimistic} VES'
  };
  const tpl = fallback[key] || key;
  return String(tpl).replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) =>
    vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : `{${k}}`
  );
}

/**
 * Selecciona indices clave de la serie historica (inicio, intermedios y ancla final) para navegacion fluida por teclado.
 */
function pickHistoryIndices(length, maxPoints = 6) {
  if (length <= maxPoints) {
    return Array.from({ length }, (_, idx) => idx);
  }
  const indices = new Set([0, length - 1]);
  const step = (length - 1) / (maxPoints - 1);
  for (let i = 1; i < maxPoints - 1; i++) {
    indices.add(Math.round(i * step));
  }
  return Array.from(indices).sort((a, b) => a - b);
}

/**
 * Renderiza una grafica de linea historica + banda opcional de proyeccion (Conservador/Base/Optimista)
 * con nodos enfocables por teclado y panel de lectura exacta sin estilos inline.
 */
export function renderTrendChart(container, {
  history = [],
  projection = null,
  ariaLabel = 'Grafico de tendencia historica',
  locale = 'es-VE',
  translate = defaultTranslate
}) {
  if (!container) return;
  clearNode(container);

  if (!Array.isArray(history) || history.length < 2) {
    container.append(el('p', 'muted-note', 'Sin datos historicos suficientes para graficar.'));
    return;
  }

  const tr = typeof translate === 'function' ? translate : defaultTranslate;

  const width = 640;
  const height = 220;
  const padX = 46;
  const padY = 22;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const projPoints = projection?.checkpoints || [];
  const totalPoints = history.length + projPoints.length;

  const allValues = [
    ...history.map((p) => p.rate),
    ...projPoints.flatMap((p) => [p.conservative, p.base, p.optimistic])
  ];
  const minVal = Math.min(...allValues);
  const maxVal = Math.max(...allValues);
  const span = Math.max(maxVal - minVal, minVal * 0.02, 0.01);
  const yMin = minVal - span * 0.1;
  const yMax = maxVal + span * 0.1;

  const mapX = (index) => padX + (index / Math.max(1, totalPoints - 1)) * plotW;
  const mapY = (val) => padY + ((yMax - val) / (yMax - yMin)) * plotH;

  const svg = svgEl('svg', {
    class: 'trend-svg',
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    'aria-label': ariaLabel
  });

  // Rejilla horizontal sutil (3 lineas)
  for (let i = 0; i <= 2; i++) {
    const y = padY + (i / 2) * plotH;
    const labelVal = yMax - (i / 2) * (yMax - yMin);
    svg.append(svgEl('line', {
      class: 'trend-grid-line',
      x1: padX,
      y1: y.toFixed(1),
      x2: width - padX,
      y2: y.toFixed(1)
    }));
    svg.append(svgEl('text', {
      class: 'trend-axis-label',
      x: 4,
      y: (y + 4).toFixed(1)
    }, labelVal.toFixed(2)));
  }

  // Linea historica
  const histPath = history
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(idx).toFixed(1)} ${mapY(p.rate).toFixed(1)}`)
    .join(' ');
  svg.append(svgEl('path', {
    class: 'trend-line-history',
    d: histPath
  }));

  // Banda y lineas de proyeccion si existen
  if (projPoints.length > 0) {
    const anchorIdx = history.length - 1;
    const anchorX = mapX(anchorIdx);
    const anchorY = mapY(history[anchorIdx].rate);

    const upperCoords = [[anchorX, anchorY], ...projPoints.map((p, i) => [mapX(history.length + i), mapY(p.optimistic)])];
    const lowerCoords = [[anchorX, anchorY], ...projPoints.map((p, i) => [mapX(history.length + i), mapY(p.conservative)])];

    const bandPolygon = [
      ...upperCoords,
      ...lowerCoords.slice().reverse()
    ].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

    svg.append(svgEl('polygon', {
      class: 'trend-band',
      points: bandPolygon
    }));

    const basePath = [
      `M ${anchorX.toFixed(1)} ${anchorY.toFixed(1)}`,
      ...projPoints.map((p, i) => `L ${mapX(history.length + i).toFixed(1)} ${mapY(p.base).toFixed(1)}`)
    ].join(' ');

    svg.append(svgEl('path', {
      class: 'trend-line-projection',
      d: basePath
    }));
  }

  // Panel de lectura accesible (tooltip sin estilos inline)
  const readout = el('div', 'chart-readout', tr('chart.hint'));
  readout.setAttribute('role', 'status');
  readout.setAttribute('aria-live', 'polite');

  const interactiveNodes = [];
  const activateNode = (targetNode, summaryText) => {
    for (const n of interactiveNodes) {
      n.classList.toggle('is-active', n === targetNode);
    }
    readout.textContent = summaryText;
    readout.classList.add('is-populated');
  };

  // Nodos interactivos historicos clave
  const sampledHist = pickHistoryIndices(history.length, 6);
  for (const idx of sampledHist) {
    const pt = history[idx];
    const rateTxt = formatNum(pt.rate, locale);
    const summaryText = tr('chart.historyPoint', { date: pt.date, rate: rateTxt });
    const pointAria = tr('chart.pointAriaHistory', { date: pt.date, rate: rateTxt });
    const circle = svgEl('circle', {
      class: 'trend-point trend-point--history',
      cx: mapX(idx).toFixed(1),
      cy: mapY(pt.rate).toFixed(1),
      r: '5',
      tabindex: '0',
      role: 'img',
      'aria-label': pointAria
    });
    circle.addEventListener('mouseenter', () => activateNode(circle, summaryText));
    circle.addEventListener('focus', () => activateNode(circle, summaryText));
    circle.addEventListener('click', () => activateNode(circle, summaryText));
    interactiveNodes.push(circle);
    svg.append(circle);
  }

  // Nodos interactivos de proyeccion (todos los hitos)
  for (let i = 0; i < projPoints.length; i++) {
    const cp = projPoints[i];
    const consTxt = formatNum(cp.conservative, locale);
    const baseTxt = formatNum(cp.base, locale);
    const optTxt = formatNum(cp.optimistic, locale);
    const summaryText = tr('chart.projPoint', {
      date: cp.date,
      days: cp.dayOffset,
      conservative: consTxt,
      base: baseTxt,
      optimistic: optTxt
    });
    const pointAria = tr('chart.pointAriaProj', {
      date: cp.date,
      days: cp.dayOffset,
      conservative: consTxt,
      base: baseTxt,
      optimistic: optTxt
    });
    const circle = svgEl('circle', {
      class: 'trend-point trend-point--projection',
      cx: mapX(history.length + i).toFixed(1),
      cy: mapY(cp.base).toFixed(1),
      r: '5.5',
      tabindex: '0',
      role: 'img',
      'aria-label': pointAria
    });
    circle.addEventListener('mouseenter', () => activateNode(circle, summaryText));
    circle.addEventListener('focus', () => activateNode(circle, summaryText));
    circle.addEventListener('click', () => activateNode(circle, summaryText));
    interactiveNodes.push(circle);
    svg.append(circle);
  }

  // Etiquetas de fechas inicio y fin
  svg.append(svgEl('text', {
    class: 'trend-axis-label',
    x: padX,
    y: height - 4
  }, history[0].date));

  const endDateText = projPoints.length > 0 ? projPoints[projPoints.length - 1].date : history[history.length - 1].date;
  svg.append(svgEl('text', {
    class: 'trend-axis-label',
    x: width - padX,
    y: height - 4,
    'text-anchor': 'end'
  }, endDateText));

  container.append(svg, readout);
}
