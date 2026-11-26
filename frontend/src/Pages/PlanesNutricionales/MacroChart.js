import React from 'react';

const MACROS = [
  { key: 'carbs', label: 'Carbohidratos', color: '#f5c451', kcalPerGram: 4 },
  { key: 'protein', label: 'Proteínas', color: '#5ff0ad', kcalPerGram: 4 },
  { key: 'fat', label: 'Grasas', color: '#7aa8ff', kcalPerGram: 9 },
];

export function macroGrams(plan, macro) {
  const { kcalPerGram } = MACROS.find((item) => item.key === macro);
  return Math.round((plan.calories * (plan[macro] / 100)) / kcalPerGram);
}

// Barras horizontales: reparto de carbohidratos, proteínas y grasas de un plan (compactas y fáciles de leer).
export default function MacroChart({ plan }) {
  return (
    <div className="macro-chart">
      <p className="macro-chart-total"><strong>{plan.calories}</strong> kcal / día</p>
      <ul
        className="macro-hbars"
        aria-label={`Distribución: carbohidratos ${plan.carbs}%, proteínas ${plan.protein}%, grasas ${plan.fat}%`}
      >
        {MACROS.map(({ key, label, color }) => (
          <li key={key}>
            <span className="macro-hbar-label">{label}</span>
            <span className="macro-hbar-track" aria-hidden="true">
              <span className="macro-hbar-fill" style={{ width: `${Math.min(100, Math.max(0, plan[key]))}%`, background: color }} />
            </span>
            <strong className="macro-hbar-value">{plan[key]}%</strong>
            <small className="macro-hbar-grams">{macroGrams(plan, key)} g</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
