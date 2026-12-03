import { NUTRITION_INDICATORS } from './dashboardStats.js';

const numberFormat = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 });
const formatNumber = (value) => Number.isFinite(value) ? numberFormat.format(value) : '—';

function EmptyChart({ children }) {
  return <p className="dashboard-chart-empty">{children}</p>;
}

function LineChart({ labels, series, ariaLabel }) {
  const values = series.flatMap(({ values: items }) => items).filter(Number.isFinite);
  if (!labels.length || !values.length) return <EmptyChart>No hay datos disponibles para mostrar.</EmptyChart>;

  const width = 560;
  const height = 250;
  const left = 42;
  const right = 18;
  const top = 18;
  const bottom = 38;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const maximum = Math.max(1, ...values);
  const tickStep = maximum / 4;
  const x = (index) => left + ((labels.length < 2 ? 0.5 : index / (labels.length - 1)) * chartWidth);
  const y = (value) => top + chartHeight - ((value / maximum) * chartHeight);

  return (
    <svg className="dashboard-chart-svg dashboard-line-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel}>
      {[0, 1, 2, 3, 4].map((tick) => {
        const tickValue = tickStep * tick;
        const tickY = y(tickValue);
        return (
          <g key={tick}>
            <line x1={left} y1={tickY} x2={width - right} y2={tickY} className="dashboard-chart-gridline" />
            <text x={left - 8} y={tickY + 4} textAnchor="end" className="dashboard-chart-axis-label">{formatNumber(tickValue)}</text>
          </g>
        );
      })}
      {series.map((item) => {
        const points = item.values.map((value, index) => ({ x: x(index), y: y(value), value }));
        const path = points.map(({ x: pointX, y: pointY }, index) => (
          `${index === 0 ? 'M' : 'L'} ${pointX} ${pointY}`
        )).join(' ');
        return (
          <g key={item.label}>
            <path
              d={path}
              className="dashboard-chart-line"
              strokeDasharray={item.dash}
              style={{ '--series-color': item.color }}
            />
            {points.map(({ x: pointX, y: pointY, value }, index) => (
              <circle
                key={`${item.label}-${index}`}
                cx={pointX}
                cy={pointY}
                r="4"
                className="dashboard-chart-marker"
                style={{
                  '--series-color': item.color,
                  '--marker-color': item.markerColor || item.color,
                }}
              >
                <title>{`${labels[index]} · ${item.label}: ${formatNumber(value)}`}</title>
              </circle>
            ))}
          </g>
        );
      })}
      {labels.map((label, index) => (
        <text key={`${label}-${index}`} x={x(index)} y={height - 10} textAnchor="middle" className="dashboard-chart-axis-label">
          {label}
        </text>
      ))}
    </svg>
  );
}

function PieChart({ items, ariaLabel }) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  if (!total) return <EmptyChart>Aún no hay registros suficientes para esta distribución.</EmptyChart>;

  const center = 100;
  const radius = 78;
  const colors = ['#62e59a', '#77b8ff', '#f7c75d', '#fb8294'];
  let angle = -Math.PI / 2;
  const slices = items.filter(({ count }) => count > 0).map((item) => {
    const start = angle;
    const end = angle + ((item.count / total) * Math.PI * 2);
    angle = end;
    const largeArc = end - start > Math.PI ? 1 : 0;
    const startX = center + (radius * Math.cos(start));
    const startY = center + (radius * Math.sin(start));
    const endX = center + (radius * Math.cos(end));
    const endY = center + (radius * Math.sin(end));
    const path = item.count === total
      ? null
      : `M ${center} ${center} L ${startX} ${startY} A ${radius} ${radius} 0 ${largeArc} 1 ${endX} ${endY} Z`;
    return { ...item, color: colors[items.indexOf(item) % colors.length], path };
  });

  return (
    <div className="dashboard-pie-layout">
      <svg className="dashboard-pie-svg" viewBox="0 0 200 200" role="img" aria-label={ariaLabel}>
        {slices.map((slice) => (
          slice.path
            ? <path key={slice.key} d={slice.path} fill={slice.color}><title>{`${slice.label}: ${slice.count} (${formatNumber((slice.count / total) * 100)}%)`}</title></path>
            : <circle key={slice.key} cx={center} cy={center} r={radius} fill={slice.color}><title>{`${slice.label}: ${slice.count} (100%)`}</title></circle>
        ))}
        <circle cx={center} cy={center} r="45" className="dashboard-pie-hole" />
        <text x={center} y={center - 3} textAnchor="middle" className="dashboard-pie-total">{total}</text>
        <text x={center} y={center + 16} textAnchor="middle" className="dashboard-pie-caption">registros</text>
      </svg>
      <ul className="dashboard-chart-legend">
        {items.map((item, index) => (
          <li key={item.key}>
            <span className="dashboard-legend-swatch" style={{ '--series-color': colors[index % colors.length] }} />
            <span>{item.label}</span>
            <strong>{item.count}</strong>
            <small>{formatNumber(total ? (item.count / total) * 100 : 0)}%</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

function VerticalHistogram({ histogram }) {
  if (!histogram.observations) return <EmptyChart>No hay mediciones de peso registradas todavía.</EmptyChart>;
  const maximumFrequency = Math.max(1, ...histogram.intervals.map(({ frequency }) => frequency));
  const roughStep = maximumFrequency / 5;
  const stepMagnitude = 10 ** Math.floor(Math.log10(roughStep));
  const normalizedStep = roughStep / stepMagnitude;
  const tickStep = Math.max(
    1,
    (normalizedStep <= 1 ? 1 : normalizedStep <= 2 ? 2 : normalizedStep <= 5 ? 5 : 10) * stepMagnitude,
  );
  const scaleMaximum = Math.ceil(maximumFrequency / tickStep) * tickStep;
  const tickValues = Array.from(
    { length: Math.floor(scaleMaximum / tickStep) + 1 },
    (_, index) => index * tickStep,
  );
  const intervalLabel = (interval) => (
    `${formatNumber(interval.lower)}–${formatNumber(interval.upper)} kg`
  );

  return (
    <div className="dashboard-histogram">
      <div className="dashboard-histogram-chart" role="img" aria-label={`Histograma vertical de ${histogram.observations} mediciones de peso`}>
        <span className="dashboard-histogram-y-label">Frecuencia</span>
        <div className="dashboard-histogram-plot">
          <div className="dashboard-histogram-y-ticks" aria-hidden="true">
            {[...tickValues].reverse().map((tick) => <span key={tick}>{formatNumber(tick)}</span>)}
          </div>
          <div className="dashboard-histogram-data">
            <div className="dashboard-histogram-bars">
              <div className="dashboard-histogram-gridlines" aria-hidden="true">
                {Array.from({ length: 4 }, (_, index) => (
                  <span key={index} style={{ top: `${((index + 1) / 5) * 100}%` }} />
                ))}
              </div>
              {histogram.intervals.map((interval, index) => (
                <div className="dashboard-histogram-column" key={`${interval.lower}-${index}`} title={`${intervalLabel(interval)} · frecuencia ${interval.frequency}`}>
                  <span className="dashboard-histogram-column-track" aria-hidden="true">
                    <span style={{ height: `${(interval.frequency / scaleMaximum) * 100}%` }} />
                  </span>
                </div>
              ))}
            </div>
            <div className="dashboard-histogram-intervals" aria-hidden="true">
              {histogram.intervals.map((interval, index) => (
                <small key={`${interval.lower}-label-${index}`}>{intervalLabel(interval)}</small>
              ))}
            </div>
          </div>
        </div>
      </div>
      <p className="dashboard-histogram-axis">Intervalos de peso (kg) · frecuencia absoluta</p>
      <dl className="dashboard-stat-summary dashboard-histogram-summary">
        <div><dt>Observaciones</dt><dd>{histogram.observations}</dd></div>
        <div><dt>Mínimo / máximo</dt><dd>{formatNumber(histogram.minimum)} / {formatNumber(histogram.maximum)} kg</dd></div>
        <div><dt>Rango</dt><dd>{formatNumber(histogram.range)} kg</dd></div>
        <div><dt>Intervalos / amplitud</dt><dd>{histogram.intervalCount} / {formatNumber(histogram.intervalWidth)} kg</dd></div>
        <div><dt>Media / mediana</dt><dd>{formatNumber(histogram.mean)} / {formatNumber(histogram.median)} kg</dd></div>
        <div><dt>Varianza / desviación</dt><dd>{formatNumber(histogram.variance)} / {formatNumber(histogram.standardDeviation)} kg</dd></div>
        <div><dt>Intervalo modal</dt><dd>{intervalLabel(histogram.modalInterval)}</dd></div>
      </dl>
      <details className="dashboard-frequency-details">
        <summary>Frecuencias absolutas, relativas y acumuladas</summary>
        <div className="dashboard-frequency-table-wrap">
          <table>
            <thead><tr><th>Intervalo (kg)</th><th>fᵢ</th><th>hᵢ</th><th>Fᵢ</th><th>%</th></tr></thead>
            <tbody>{histogram.intervals.map((interval, index) => (
              <tr key={`${interval.lower}-frequency-${index}`}>
                <td>{intervalLabel(interval)}</td>
                <td>{interval.frequency}</td>
                <td>{formatNumber(interval.relativeFrequency)}</td>
                <td>{interval.cumulativeFrequency}</td>
                <td>{formatNumber(interval.percentage)}%</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function RadarChart({ summary }) {
  const centerX = 190;
  const centerY = 145;
  const radius = 86;
  const allValues = summary.values.map(({ completion }) => completion).filter(Number.isFinite);
  if (!allValues.length) return <EmptyChart>El nutriólogo todavía no registra los seis indicadores y sus objetivos.</EmptyChart>;
  const scaleMax = Math.max(100, Math.ceil(Math.max(...allValues) / 20) * 20);
  const angleFor = (index) => (-Math.PI / 2) + ((index / NUTRITION_INDICATORS.length) * Math.PI * 2);
  const pointFor = (index, value) => {
    const distance = radius * Math.min(scaleMax, Math.max(0, value)) / scaleMax;
    return {
      x: centerX + (distance * Math.cos(angleFor(index))),
      y: centerY + (distance * Math.sin(angleFor(index))),
    };
  };
  const points = (values) => values.map((value, index) => {
    const point = pointFor(index, value);
    return `${point.x},${point.y}`;
  }).join(' ');
  const labels = summary.values.map(({ label }, index) => {
    const point = pointFor(index, scaleMax * 1.3);
    return { label, x: point.x, y: point.y };
  });

  return (
    <>
      <svg className="dashboard-chart-svg dashboard-radar-chart" viewBox="0 0 380 290" role="img" aria-label="Comparación normalizada de los seis indicadores nutricionales con su objetivo al 100%">
        {[25, 50, 75, 100].map((percentage) => (
          <polygon
            key={percentage}
            points={points(NUTRITION_INDICATORS.map(() => (scaleMax * percentage) / 100))}
            className="dashboard-radar-grid"
          />
        ))}
        {NUTRITION_INDICATORS.map((indicator, index) => {
          const point = pointFor(index, scaleMax);
          return <line key={indicator.key} x1={centerX} y1={centerY} x2={point.x} y2={point.y} className="dashboard-radar-axis" />;
        })}
        <polygon points={points(NUTRITION_INDICATORS.map(() => 100))} className="dashboard-radar-target" />
        <polygon points={points(summary.values.map(({ completion }) => completion || 0))} className="dashboard-radar-patient" />
        {labels.map(({ label, x, y }) => (
          <text key={label} x={x} y={y} textAnchor="middle" className="dashboard-radar-label">{label}</text>
        ))}
      </svg>
      <ul className="dashboard-radar-legend">
        <li><span className="dashboard-radar-key patient" />Paciente</li>
        <li><span className="dashboard-radar-key target" />Objetivo (100%)</li>
      </ul>
    </>
  );
}

export { EmptyChart, LineChart, PieChart, RadarChart, VerticalHistogram, formatNumber };
