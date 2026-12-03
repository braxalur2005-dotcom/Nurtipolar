export const NUTRITION_INDICATORS = [
  { key: 'hydration', label: 'Hidratación', unit: 'L/día', max: 20 },
  { key: 'protein', label: 'Proteínas', unit: 'g/día', max: 500 },
  { key: 'fiber', label: 'Fibra', unit: 'g/día', max: 300 },
  { key: 'activity', label: 'Actividad física', unit: 'min/semana', max: 10000 },
  { key: 'sleep', label: 'Horas de descanso', unit: 'h/día', max: 24 },
  { key: 'adherence', label: 'Adherencia al plan', unit: '%', max: 100 },
];

const isValidNumber = (value) => Number.isFinite(Number(value));

export function calculateConsultationSummary(consultations, referenceDate = new Date()) {
  const firstMonth = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - 11, 1);
  const months = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(firstMonth.getFullYear(), firstMonth.getMonth() + index, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return {
      key,
      label: date.toLocaleDateString('es-MX', { month: 'short' }).replace('.', ''),
      count: 0,
    };
  });
  const monthByKey = new Map(months.map((month) => [month.key, month]));
  const statuses = [
    { key: 'completed', label: 'Realizadas', count: 0 },
    { key: 'pending', label: 'Pendientes', count: 0 },
    { key: 'cancelled', label: 'Canceladas', count: 0 },
  ];

  consultations.forEach((consultation) => {
    if (consultation.status === 'Completada') {
      statuses[0].count += 1;
      const month = monthByKey.get(String(consultation.date || '').slice(0, 7));
      if (month) month.count += 1;
    } else if (['Pendiente', 'Confirmada'].includes(consultation.status)) {
      statuses[1].count += 1;
    } else if (consultation.status === 'Cancelada') {
      statuses[2].count += 1;
    }
  });

  const counts = months.map(({ count }) => count);
  const firstCount = counts[0] || 0;
  const lastCount = counts[counts.length - 1] || 0;
  const highestCount = Math.max(...counts);
  const lowestCount = Math.min(...counts);

  return {
    months,
    statuses,
    average: counts.reduce((sum, count) => sum + count, 0) / counts.length,
    absoluteChange: lastCount - firstCount,
    percentageChange: firstCount > 0 ? ((lastCount - firstCount) / firstCount) * 100 : null,
    highestMonths: months.filter(({ count }) => count === highestCount).map(({ label }) => label),
    lowestMonths: months.filter(({ count }) => count === lowestCount).map(({ label }) => label),
  };
}

export function countConsultationsThisMonth(consultations, referenceDate = new Date()) {
  const monthKey = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, '0')}`;
  return consultations.filter((consultation) => (
    consultation.status === 'Completada'
    && String(consultation.date || '').slice(0, 7) === monthKey
  )).length;
}

export function calculateBmiDistribution(patients) {
  const categories = [
    { key: 'underweight', label: 'Bajo peso', count: 0 },
    { key: 'normal', label: 'Peso normal', count: 0 },
    { key: 'overweight', label: 'Sobrepeso', count: 0 },
    { key: 'obesity', label: 'Obesidad', count: 0 },
  ];
  const eligiblePatients = [];

  patients.forEach((patient) => {
    const age = getPatientAge(patient);
    const heightCm = Number(patient.progress?.heightCm);
    const history = patient.progress?.weightHistory || [];
    const latestMeasurement = history.reduce((latest, measurement) => (
      !latest || String(measurement.date) >= String(latest.date) ? measurement : latest
    ), null);
    const weight = Number(latestMeasurement?.weight);
    if (age < 18 || !Number.isFinite(age) || heightCm <= 0 || !Number.isFinite(heightCm)
      || weight <= 0 || !Number.isFinite(weight)) return;

    const bmi = weight / ((heightCm / 100) ** 2);
    const category = bmi < 18.5 ? categories[0]
      : bmi < 25 ? categories[1]
        : bmi < 30 ? categories[2] : categories[3];
    category.count += 1;
    eligiblePatients.push({ ...patient, bmi, bmiCategory: category.label });
  });

  return { categories, patients: eligiblePatients };
}

export function getPatientAge(patient) {
  const dateParts = String(patient.dateOfBirth || '').split('-').map(Number);
  if (dateParts.length !== 3 || dateParts.some((part) => !Number.isInteger(part))) {
    return Number(patient.age);
  }
  const [year, month, day] = dateParts;
  const birthDate = new Date(year, month - 1, day);
  if (birthDate.getFullYear() !== year || birthDate.getMonth() !== month - 1 || birthDate.getDate() !== day) {
    return Number(patient.age);
  }
  const now = new Date();
  let age = now.getFullYear() - birthDate.getFullYear();
  const birthdayPending = now.getMonth() < birthDate.getMonth()
    || (now.getMonth() === birthDate.getMonth() && now.getDate() < birthDate.getDate());
  if (birthdayPending) age -= 1;
  return age;
}

export function calculateWeightHistogram(measurements) {
  const weights = measurements
    .map(({ weight }) => Number(weight))
    .filter((weight) => Number.isFinite(weight) && weight > 0)
    .sort((a, b) => a - b);
  if (!weights.length) {
    return {
      observations: 0,
      values: [],
      intervals: [],
      minimum: null,
      maximum: null,
      range: null,
      intervalCount: 0,
      intervalWidth: null,
      mean: null,
      median: null,
      variance: null,
      standardDeviation: null,
      modalInterval: null,
    };
  }

  const observations = weights.length;
  const minimum = weights[0];
  const maximum = weights[observations - 1];
  const range = maximum - minimum;
  const intervalCount = range === 0 || observations === 1
    ? 1
    : Math.ceil(1 + (3.322 * Math.log10(observations)));
  const intervalWidth = range / intervalCount;
  const intervals = Array.from({ length: intervalCount }, (_, index) => {
    const lower = minimum + (index * intervalWidth);
    const upper = index === intervalCount - 1 ? maximum : lower + intervalWidth;
    const frequency = weights.filter((weight) => (
      index === intervalCount - 1
        ? weight >= lower && weight <= upper
        : weight >= lower && weight < upper
    )).length;
    return {
      lower,
      upper,
      frequency,
      relativeFrequency: frequency / observations,
      cumulativeFrequency: 0,
      percentage: (frequency / observations) * 100,
    };
  });
  intervals.reduce((cumulative, interval) => {
    interval.cumulativeFrequency = cumulative + interval.frequency;
    return interval.cumulativeFrequency;
  }, 0);

  const mean = weights.reduce((sum, weight) => sum + weight, 0) / observations;
  const middle = Math.floor(observations / 2);
  const median = observations % 2
    ? weights[middle]
    : (weights[middle - 1] + weights[middle]) / 2;
  const variance = weights.reduce((sum, weight) => sum + ((weight - mean) ** 2), 0) / observations;
  const modalInterval = intervals.reduce((modal, interval) => (
    !modal || interval.frequency > modal.frequency ? interval : modal
  ), null);

  return {
    observations,
    values: weights,
    intervals,
    minimum,
    maximum,
    range,
    intervalCount,
    intervalWidth,
    mean,
    median,
    variance,
    standardDeviation: Math.sqrt(variance),
    modalInterval,
  };
}

export function calculateWeightProgress(progress) {
  const measurements = (progress?.weightHistory || [])
    .filter(({ weight, date }) => isValidNumber(weight) && Number(weight) > 0 && date)
    .slice()
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const weights = measurements.map(({ weight }) => Number(weight));
  const firstWeight = weights[0] ?? null;
  const currentWeight = weights[weights.length - 1] ?? null;
  const targetWeight = isValidNumber(progress?.targetWeight) && Number(progress.targetWeight) > 0
    ? Number(progress.targetWeight) : null;
  const mean = weights.length
    ? weights.reduce((sum, weight) => sum + weight, 0) / weights.length
    : null;
  const absoluteChange = firstWeight !== null && currentWeight !== null
    ? currentWeight - firstWeight : null;
  const percentageChange = firstWeight
    ? (absoluteChange / firstWeight) * 100 : null;
  const goalDenominator = targetWeight !== null && firstWeight !== null
    ? targetWeight - firstWeight : null;
  const goalProgress = goalDenominator
    ? ((currentWeight - firstWeight) / goalDenominator) * 100
    : null;

  return {
    measurements,
    firstWeight,
    currentWeight,
    targetWeight,
    mean,
    absoluteChange,
    percentageChange,
    goalProgress,
    distanceToTarget: targetWeight !== null && currentWeight !== null
      ? Math.abs(targetWeight - currentWeight) : null,
    changes: measurements.slice(1).map((measurement, index) => {
      const previousWeight = Number(measurements[index].weight);
      const change = Number(measurement.weight) - previousWeight;
      return {
        date: measurement.date,
        absolute: change,
        percentage: previousWeight ? (change / previousWeight) * 100 : null,
      };
    }),
  };
}

export function calculateRadarSummary(indicators) {
  const values = NUTRITION_INDICATORS.map(({ key, label }) => {
    const value = Number(indicators?.[key]?.value);
    const target = Number(indicators?.[key]?.target);
    const completion = Number.isFinite(value) && Number.isFinite(target) && target > 0
      ? (value / target) * 100 : null;
    return {
      key,
      label,
      value,
      target,
      completion,
      gap: completion === null ? null : 100 - completion,
    };
  });
  const completeValues = values.map(({ completion }) => completion)
    .filter((completion) => completion !== null && Number.isFinite(completion));
  const average = completeValues.length
    ? completeValues.reduce((sum, value) => sum + value, 0) / completeValues.length
    : null;
  const variance = average === null ? null : completeValues.reduce(
    (sum, value) => sum + ((value - average) ** 2), 0,
  ) / completeValues.length;
  const maximum = values.reduce((best, item) => (
    item.completion !== null && (!best || item.completion > best.completion) ? item : best
  ), null);
  const minimum = values.reduce((worst, item) => (
    item.completion !== null && (!worst || item.completion < worst.completion) ? item : worst
  ), null);

  return {
    values,
    average,
    variance,
    standardDeviation: variance === null ? null : Math.sqrt(variance),
    maximum,
    minimum,
  };
}
