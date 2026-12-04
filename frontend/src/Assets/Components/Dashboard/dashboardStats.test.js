import {
  calculateBmiDistribution,
  calculateConsultationSummary,
  calculateRadarSummary,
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
    goalProgressHistory: [
      { date: '2026-01-01', weight: 80, percentage: 0 },
      { date: '2026-02-01', weight: 75, percentage: 25 },
      { date: '2026-03-01', weight: 70, percentage: 50 },
    ],
  });
  expect(summary.changes[0]).toEqual({ date: '2026-02-01', absolute: -5, percentage: -6.25 });
  expect(summary.changes[1].absolute).toBe(-5);
  expect(summary.changes[1].percentage).toBeCloseTo(-6.6667, 3);
});

test('no calcula avance si el objetivo es igual al peso inicial', () => {
  const summary = calculateWeightProgress({
    targetWeight: 80,
    weightHistory: [{ date: '2026-01-01', weight: 80 }],
  });

  expect(summary.goalProgress).toBeNull();
  expect(summary.goalProgressHistory).toEqual([]);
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
