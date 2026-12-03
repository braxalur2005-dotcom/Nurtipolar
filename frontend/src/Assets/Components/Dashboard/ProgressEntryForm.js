import { useState } from 'react';
import { FiSave } from 'react-icons/fi';
import { updateDoctorPatientProgress } from '../Login/authStore.js';
import { NUTRITION_INDICATORS } from './dashboardStats.js';

function localDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function initialValues(progress) {
  const latestMeasurement = (progress?.weightHistory || []).reduce((latest, measurement) => (
    !latest || String(measurement.date) >= String(latest.date) ? measurement : latest
  ), null);
  return {
    date: localDate(),
    weight: latestMeasurement?.weight ?? '',
    targetWeight: progress?.targetWeight ?? '',
    heightCm: progress?.heightCm ?? '',
    indicators: Object.fromEntries(NUTRITION_INDICATORS.map(({ key }) => [
      key,
      {
        value: progress?.indicators?.[key]?.value ?? '',
        target: progress?.indicators?.[key]?.target ?? '',
      },
    ])),
  };
}

function ProgressEntryForm({ patient, onSaved }) {
  const [values, setValues] = useState(() => initialValues(patient.progress));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function updateField(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function updateIndicator(key, field, value) {
    setValues((current) => ({
      ...current,
      indicators: {
        ...current.indicators,
        [key]: { ...current.indicators[key], [field]: value },
      },
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setIsSaving(true);
    try {
      const progress = {
        date: values.date,
        weight: Number(values.weight),
        targetWeight: Number(values.targetWeight),
        heightCm: Number(values.heightCm),
        indicators: Object.fromEntries(NUTRITION_INDICATORS.map(({ key }) => [
          key,
          {
            value: Number(values.indicators[key].value),
            target: Number(values.indicators[key].target),
          },
        ])),
      };
      const result = await updateDoctorPatientProgress(patient.id, progress);
      onSaved(result.patient);
      setValues(initialValues(result.patient.progress));
      setNotice(`Se guardó el seguimiento de ${patient.name}.`);
    } catch (requestError) {
      setError(requestError.message || 'No se pudo guardar el seguimiento nutricional.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className="dashboard-progress-form" onSubmit={handleSubmit}>
      <div className="dashboard-progress-fields">
        <label>
          Fecha de medición
          <input max={localDate()} onChange={(event) => updateField('date', event.target.value)} required type="date" value={values.date} />
        </label>
        <label>
          Peso actual (kg)
          <input max="400" min="20" onChange={(event) => updateField('weight', event.target.value)} required step="0.1" type="number" value={values.weight} />
        </label>
        <label>
          Peso objetivo (kg)
          <input max="400" min="20" onChange={(event) => updateField('targetWeight', event.target.value)} required step="0.1" type="number" value={values.targetWeight} />
        </label>
        <label>
          Estatura (cm)
          <input max="250" min="100" onChange={(event) => updateField('heightCm', event.target.value)} required step="0.1" type="number" value={values.heightCm} />
        </label>
      </div>
      <fieldset className="dashboard-indicator-fields">
        <legend>Indicadores actuales y objetivos</legend>
        {NUTRITION_INDICATORS.map(({ key, label, unit, max }) => (
          <div className="dashboard-indicator-row" key={key}>
            <strong>{label} <small>({unit})</small></strong>
            <label>
              Actual
              <input
                max={max}
                min="0"
                onChange={(event) => updateIndicator(key, 'value', event.target.value)}
                required
                step="0.1"
                type="number"
                value={values.indicators[key].value}
              />
            </label>
            <label>
              Objetivo
              <input
                max={max}
                min="0.1"
                onChange={(event) => updateIndicator(key, 'target', event.target.value)}
                required
                step="0.1"
                type="number"
                value={values.indicators[key].target}
              />
            </label>
          </div>
        ))}
      </fieldset>
      {error && <p className="dashboard-form-feedback is-error" role="alert">{error}</p>}
      {notice && <p className="dashboard-form-feedback" role="status">{notice}</p>}
      <button className="dashboard-form-submit" disabled={isSaving} type="submit">
        <FiSave aria-hidden="true" />
        {isSaving ? 'Guardando…' : 'Guardar seguimiento'}
      </button>
    </form>
  );
}

export default ProgressEntryForm;
