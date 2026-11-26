import React from 'react';
import { FiActivity } from 'react-icons/fi';
import { calculateGeb } from './harrisBenedict.js';

// Calculadora del gasto energético basal (Harris-Benedict, revisada en 1984).
// `value` = { sex, weight, height, age }. Al elegir "Usar como meta" se copia el GEB a las calorías del plan.
export default function HarrisBenedictCalculator({ value, onChange, onUseCalories }) {
  const geb = calculateGeb(value);
  const set = (key) => (event) => onChange({ ...value, [key]: event.target.value });

  return (
    <fieldset className="hb-calculator">
      <legend><FiActivity aria-hidden="true" /> Gasto energético basal · Harris-Benedict (1984)</legend>
      <p className="hb-formula">
        <strong>Hombres:</strong> GEB = 88.362 + (13.397 × peso) + (4.799 × altura) − (5.677 × edad)<br />
        <strong>Mujeres:</strong> GEB = 447.593 + (9.247 × peso) + (3.098 × altura) − (4.330 × edad)
      </p>
      <div className="hb-grid">
        <label>
          Sexo
          <select value={value.sex} onChange={set('sex')}>
            <option value="">Selecciona</option>
            <option value="hombre">Hombre</option>
            <option value="mujer">Mujer</option>
          </select>
        </label>
        <label>
          Peso (kg)
          <input inputMode="decimal" min="20" max="400" step="0.1" type="number" value={value.weight} onChange={set('weight')} />
        </label>
        <label>
          Altura (cm)
          <input inputMode="decimal" min="90" max="250" step="0.1" type="number" value={value.height} onChange={set('height')} />
        </label>
        <label>
          Edad (años)
          <input inputMode="numeric" min="1" max="120" type="number" value={value.age} onChange={set('age')} />
        </label>
      </div>
      <div className="hb-result" role="status">
        {geb === null ? (
          <span>Completa los cuatro datos para calcular el GEB.</span>
        ) : (
          <>
            <span>GEB estimado: <strong>{Math.round(geb)} kcal/día</strong></span>
            <button type="button" onClick={() => onUseCalories(Math.round(geb))}>Usar como meta calórica</button>
          </>
        )}
      </div>
    </fieldset>
  );
}
