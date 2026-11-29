/**
 * Renderizador SVG minimalista y accesible (WCAG 2.2 AA).
 * 100% DOM seguro con createElementNS: cero innerHTML y cero estilos inline.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

/**
 * Renderiza una grafica de linea historica + banda opcional de proyeccion (Conservador/Base/Optimista).
 */
export function renderTrendChart(container, {
  history = [],
  projection = null,
  ariaLabel = 'Grafico de tendencia historica'
}) {
  if (!container) return;
  container.textContent = '';

  if (!Array.isArray(history) || history.length < 2) {
    const empty = document.createElement('p');
    empty.className = 'muted-note';
    empty.textContent = 'Sin datos historicos suficientes para graficar.';
    container.append(empty);
    return;
  }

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
    const label = svgEl('text', {
      class: 'trend-axis-label',
      x: 4,
      y: (y + 4).toFixed(1)
    });
    label.textContent = labelVal.toFixed(2);
    svg.append(label);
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

  // Etiquetas de fechas inicio y fin
  const firstDateLabel = svgEl('text', {
    class: 'trend-axis-label',
    x: padX,
    y: height - 4
  });
  firstDateLabel.textContent = history[0].date;
  svg.append(firstDateLabel);

  const endDateText = projPoints.length > 0 ? projPoints[projPoints.length - 1].date : history[history.length - 1].date;
  const endDateLabel = svgEl('text', {
    class: 'trend-axis-label',
    x: width - padX,
    y: height - 4,
    'text-anchor': 'end'
  });
  endDateLabel.textContent = endDateText;
  svg.append(endDateLabel);

  container.append(svg);
}
