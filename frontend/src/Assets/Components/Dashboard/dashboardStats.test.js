import {
  calculateBmiDistribution,
  calculateConsultationSummary,
  calculateRadarSummary,
  calculateWeightHistogram,
  calculateWeightProgress,
  countConsultationsThisMonth,
} from './dashboardStats.js';

test('resume consultas mensuales y variaciones del periodo de doce meses', () => {
  const summary = calculateConsultationSummary([
    { date: '2025-04-04', status: 'Completada' },
    { date: '2025-04-15', status: 'Completada' },
    { date: '2026-03-10', status: 'Completada' },
    { date: '2026-03-20', status: 'Completada' },
    { date: '2026-03-21', status: 'Completada' },
    { date: '2026-03-22', status: 'Completada' },
    { date: '2026-03-23', status: 'Pendiente' },
    { date: '2026-03-24', status: 'Confirmada' },
    { date: '2026-03-25', status: 'Cancelada' },
    { date: '2024-12-01', status: 'Completada' },
  ], new Date('2026-03-15T12:00:00'));

  expect(summary.months).toHaveLength(12);
  expect(summary.months[0]).toMatchObject({ key: '2025-04', count: 2 });
  expect(summary.months[11]).toMatchObject({ key: '2026-03', count: 4 });
  expect(summary.average).toBe(0.5);
  expect(summary.absoluteChange).toBe(2);
  expect(summary.percentageChange).toBe(100);
  expect(summary.statuses.map(({ count }) => count)).toEqual([7, 2, 1]);
});

test('cuenta solo consultas completadas del mes actual', () => {
  expect(countConsultationsThisMonth([
    { date: '2026-03-01', status: 'Completada' },
    { date: '2026-03-12', status: 'Completada' },
    { date: '2026-03-13', status: 'Confirmada' },
    { date: '2026-02-28', status: 'Completada' },
  ], new Date('2026-03-15T12:00:00'))).toBe(2);
});

test('clasifica IMC con la medición más reciente y excluye pacientes menores de edad', () => {
  const summary = calculateBmiDistribution([
    {
      age: 30,
      progress: {
        heightCm: 170,
        weightHistory: [{ date: '2026-01-01', weight: 80 }, { date: '2026-02-01', weight: 70 }],
      },
    },
    { age: 17, progress: { heightCm: 170, weightHistory: [{ date: '2026-02-01', weight: 70 }] } },
    { age: 40, progress: { heightCm: 0, weightHistory: [{ date: '2026-02-01', weight: 70 }] } },
  ]);

  expect(summary.patients).toHaveLength(1);
  expect(summary.patients[0].bmi).toBeCloseTo(70 / (1.7 ** 2));
  expect(summary.categories.map(({ count }) => count)).toEqual([0, 1, 0, 0]);
});

test('calcula intervalos Sturges, frecuencias y estadística poblacional del histograma', () => {
  const histogram = calculateWeightHistogram([
    { weight: 50 }, { weight: 60 }, { weight: 70 }, { weight: 80 },
  ]);

  expect(histogram.observations).toBe(4);
  expect(histogram.intervalCount).toBe(4);
  expect(histogram.intervals.reduce((sum, item) => sum + item.frequency, 0)).toBe(4);
  expect(histogram.intervals[histogram.intervals.length - 1].cumulativeFrequency).toBe(4);
  expect(histogram.mean).toBe(65);
  expect(histogram.median).toBe(65);
  expect(histogram.variance).toBe(125);
  expect(histogram.standardDeviation).toBeCloseTo(Math.sqrt(125));
});

test('agrupa pesos idénticos en un solo intervalo de amplitud cero', () => {
  const histogram = calculateWeightHistogram([
    { weight: 80 }, { weight: 80 }, { weight: 80 },
  ]);

  expect(histogram.intervalCount).toBe(1);
  expect(histogram.intervalWidth).toBe(0);
  expect(histogram.intervals[0].frequency).toBe(3);
});

test('calcula cambios entre mediciones y avance con respecto al peso objetivo', () => {
  const summary = calculateWeightProgress({
    targetWeight: 60,
    weightHistory: [
      { date: '2026-01-01', weight: 80 },
      { date: '2026-02-01', weight: 75 },
      { date: '2026-03-01', weight: 70 },
    ],
  });

  expect(summary).toMatchObject({
    firstWeight: 80,
    currentWeight: 70,
    mean: 75,
    absoluteChange: -10,
    percentageChange: -12.5,
    goalProgress: 50,
    distanceToTarget: 10,
  });
  expect(summary.changes[0]).toEqual({ date: '2026-02-01', absolute: -5, percentage: -6.25 });
  expect(summary.changes[1].absolute).toBe(-5);
  expect(summary.changes[1].percentage).toBeCloseTo(-6.6667, 3);
});

test('normaliza indicadores contra objetivos y resume brechas, promedio y dispersión', () => {
  const summary = calculateRadarSummary({
    hydration: { value: 1, target: 2 },
    protein: { value: 100, target: 100 },
    fiber: { value: 40, target: 20 },
    activity: { value: 200, target: 100 },
    sleep: { value: 6, target: 8 },
    adherence: { value: 50, target: 100 },
  });

  expect(summary.values.map(({ completion }) => completion)).toEqual([50, 100, 200, 200, 75, 50]);
  expect(summary.average).toBe(112.5);
  expect(summary.maximum.label).toBe('Fibra');
  expect(summary.minimum.label).toBe('Hidratación');
  expect(summary.values[0].gap).toBe(50);
  expect(summary.values[2].gap).toBe(-100);
  expect(summary.standardDeviation).toBeGreaterThan(0);
});
