import { NUTRITION_INDICATORS } from './dashboardStats.js';

const numberFormat = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 });
const formatNumber = (value) => Number.isFinite(value) ? numberFormat.format(value) : '—';

function EmptyChart({ children }) {
  return <p className="dashboard-chart-empty">{children}</p>;
}

function LineChart({ labels, series, ariaLabel, fitToData = false, yAxisLabel }) {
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
  let scaleMinimum = 0;
  let scaleMaximum = Math.max(1, ...values);
  let tickValues;
  if (fitToData) {
    let dataMinimum = Math.min(...values);
    let dataMaximum = Math.max(...values);
    if (dataMinimum === dataMaximum) {
      dataMinimum -= 1;
      dataMaximum += 1;
    }
    const rawStep = (dataMaximum - dataMinimum) / 5;
    const stepMagnitude = 10 ** Math.floor(Math.log10(rawStep));
    const normalizedStep = rawStep / stepMagnitude;
    const tickStep = (normalizedStep <= 1 ? 1 : normalizedStep <= 2 ? 2 : normalizedStep <= 5 ? 5 : 10)
      * stepMagnitude;
    scaleMinimum = Math.floor(dataMinimum / tickStep) * tickStep;
    scaleMaximum = Math.ceil(dataMaximum / tickStep) * tickStep;
    tickValues = Array.from(
      { length: Math.floor((scaleMaximum - scaleMinimum) / tickStep) + 1 },
      (_, index) => scaleMinimum + (index * tickStep),
    );
  } else {
    const tickStep = scaleMaximum / 4;
    tickValues = Array.from({ length: 5 }, (_, index) => index * tickStep);
  }
  const x = (index) => left + ((labels.length < 2 ? 0.5 : index / (labels.length - 1)) * chartWidth);
  const y = (value) => top + chartHeight - (
    ((value - scaleMinimum) / (scaleMaximum - scaleMinimum)) * chartHeight
  );

  return (
    <svg className="dashboard-chart-svg dashboard-line-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel}>
      {tickValues.map((tickValue) => {
        const tickY = y(tickValue);
        return (
          <g key={tickValue}>
            <line x1={left} y1={tickY} x2={width - right} y2={tickY} className="dashboard-chart-gridline" />
            <text x={left - 8} y={tickY + 4} textAnchor="end" className="dashboard-chart-axis-label">{formatNumber(tickValue)}</text>
          </g>
        );
      })}
      {yAxisLabel && (
        <text
          x="12"
          y={top + (chartHeight / 2)}
          textAnchor="middle"
          className="dashboard-chart-axis-label"
          transform={`rotate(-90 12 ${top + (chartHeight / 2)})`}
        >
          {yAxisLabel}
        </text>
      )}
      {series.map((item) => {
        const points = item.values.map((value, index) => ({ x: x(index), y: y(value), value }));
        const path = points.map(({ x: pointX, y: pointY }, index) => (
          `${index === 0 ? 'M' : 'L'} ${pointX} ${pointY}`
        )).join(' ');
        const areaPath = item.areaColor && points.length
          ? `${path} L ${points[points.length - 1].x} ${y(scaleMinimum)} L ${points[0].x} ${y(scaleMinimum)} Z`
          : null;
        return (
          <g key={item.label}>
            {areaPath && (
              <path
                d={areaPath}
                className="dashboard-chart-area"
                style={{ '--area-color': item.areaColor }}
              />
            )}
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

function WeightGoalProgressChart({ history }) {
  if (!history.length) {
    return <EmptyChart>Registra un peso objetivo distinto al inicial para ver tu avance.</EmptyChart>;
  }

  const displayHistory = history.slice().reverse();
  const progressValues = displayHistory.map(({ percentage }) => percentage);
  const minimum = Math.min(0, ...progressValues);
  const maximum = Math.max(100, ...progressValues);
  const scaleMinimum = Math.floor(minimum / 20) * 20;
  const scaleMaximum = Math.ceil(maximum / 20) * 20;
  const rawStep = (scaleMaximum - scaleMinimum) / 5;
  const stepMagnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalizedStep = rawStep / stepMagnitude;
  const tickStep = (normalizedStep <= 1 ? 1 : normalizedStep <= 2 ? 2 : normalizedStep <= 5 ? 5 : 10)
    * stepMagnitude;
  const firstTick = Math.ceil(scaleMinimum / tickStep) * tickStep;
  const tickValues = Array.from(
    { length: Math.floor((scaleMaximum - firstTick) / tickStep) + 1 },
    (_, index) => firstTick + (index * tickStep),
  );
  const width = Math.max(560, 74 + (displayHistory.length * 52));
  const height = 250;
  const left = 44;
  const right = 18;
  const top = 18;
  const bottom = 38;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const zeroY = top + ((scaleMaximum / (scaleMaximum - scaleMinimum)) * chartHeight);
  const y = (value) => top + (((scaleMaximum - value) / (scaleMaximum - scaleMinimum)) * chartHeight);
  const barWidth = Math.min(32, (chartWidth / displayHistory.length) * 0.62);
  const barGeometry = (value) => {
    const valueY = y(value);
    return {
      y: Math.min(zeroY, valueY),
      height: Math.max(1, Math.abs(zeroY - valueY)),
    };
  };
  const dateLabel = (date) => {
    const parts = String(date).split('-');
    return parts.length >= 3 ? `${parts[2]}/${parts[1]}` : String(date);
  };

  return (
    <div className="dashboard-goal-progress">
      <div className="dashboard-goal-progress-scroll">
        <svg
          className="dashboard-goal-progress-svg"
          height={height}
          role="img"
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          aria-label={`Avance al objetivo de peso en ${displayHistory.length} mediciones, de la más reciente a la más antigua. La barra clara representa el objetivo del 100% y la barra verde el avance del paciente.`}
        >
          {tickValues.map((tick) => (
            <g key={tick}>
              <line x1={left} y1={y(tick)} x2={width - right} y2={y(tick)} className="dashboard-goal-progress-gridline" />
              <text x={left - 8} y={y(tick) + 4} textAnchor="end" className="dashboard-goal-progress-tick">{formatNumber(tick)}%</text>
            </g>
          ))}
          <line
            x1={left}
            y1={y(100)}
            x2={width - right}
            y2={y(100)}
            className="dashboard-goal-progress-target-line"
          />
          <line x1={left} y1={zeroY} x2={width - right} y2={zeroY} className="dashboard-goal-progress-baseline" />
          <text
            className="dashboard-goal-progress-y-label"
            textAnchor="middle"
            transform={`translate(12 ${top + (chartHeight / 2)}) rotate(-90)`}
          >
            Avance al objetivo (%)
          </text>
          {displayHistory.map(({ date, weight, percentage }, index) => {
            const centerX = left + (((index + 0.5) / displayHistory.length) * chartWidth);
            const target = barGeometry(100);
            const actual = barGeometry(percentage);
            return (
              <g key={`${date}-${index}`}>
                <rect
                  className="dashboard-goal-progress-target-bar"
                  height={target.height}
                  width={barWidth}
                  x={centerX - (barWidth / 2)}
                  y={target.y}
                >
                  <title>{`${date}: objetivo 100%`}</title>
                </rect>
                <rect
                  className="dashboard-goal-progress-patient-bar"
                  height={actual.height}
                  width={barWidth}
                  x={centerX - (barWidth / 2)}
                  y={actual.y}
                >
                  <title>{`${date}: ${formatNumber(percentage)}% de avance · ${formatNumber(weight)} kg`}</title>
                </rect>
                <text
                  className="dashboard-goal-progress-date"
                  textAnchor="middle"
                  x={centerX}
                  y={height - 10}
                >
                  {dateLabel(date)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <ul className="dashboard-goal-progress-legend" aria-hidden="true">
        <li><span className="dashboard-goal-progress-swatch is-patient" />Avance del paciente</li>
        <li><span className="dashboard-goal-progress-swatch is-target" />Objetivo (100%)</li>
      </ul>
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

export { EmptyChart, LineChart, PieChart, RadarChart, WeightGoalProgressChart, formatNumber };
