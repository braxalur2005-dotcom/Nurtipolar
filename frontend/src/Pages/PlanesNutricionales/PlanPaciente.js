import React from 'react';
import { FiCalendar, FiCheckCircle, FiTarget, FiUser } from 'react-icons/fi';
import MacroChart from './MacroChart.js';
import { formatDate } from '../Consultas/consultaUtils.js';
import './PlanPaciente.css';

// Vista del paciente: solo su plan, asignado por su nutriólogo (no puede crear ni editar planes).
export default function PlanPaciente({ plans }) {
  const sorted = [...plans].sort((a, b) => (a.status === 'Finalizado') - (b.status === 'Finalizado'));

  return (
    <div className="plans-page">
      <header className="admin-page-heading">
        <div>
          <p className="admin-page-eyebrow">MI ALIMENTACIÓN</p>
          <h2>Mi plan nutricional</h2>
          <p>Este es el plan que tu nutriólogo diseñó para ti. Si necesitas un ajuste, solicítalo en tu próxima consulta.</p>
        </div>
      </header>

      {sorted.length === 0 ? (
        <div className="plans-empty-state">
          <p>Tu nutriólogo todavía no te ha asignado un plan nutricional. Cuando lo haga, aparecerá aquí y recibirás una notificación.</p>
        </div>
      ) : (
        sorted.map((plan) => (
          <article className="plan-patient-card" key={plan.id}>
            <div className="plan-patient-top">
              <div>
                <span className="plan-goal-badge"><FiTarget aria-hidden="true" /> {plan.goal}</span>
                <h3 className="plan-title">{plan.name}</h3>
                <p className="plan-patient">
                  <FiUser aria-hidden="true" /> {plan.doctor ? `Asignado por ${plan.doctor.name}` : 'Nutriólogo por asignar'}
                </p>
              </div>
              <span className={`plan-status-badge status-${plan.status.toLowerCase().replace(' ', '-')}`}>{plan.status}</span>
            </div>

            <div className="plan-patient-grid">
              <section className="plan-macro-card" aria-label="Distribución de macronutrientes">
                <h4>Carbohidratos, proteínas y grasas</h4>
                <MacroChart plan={plan} />
              </section>

              <section className="plan-macro-card" aria-label="Adherencia al plan">
                <h4>Adherencia al plan</h4>
                <div className="plan-adherence-ring" style={{ '--value': `${plan.adherence}%` }}>
                  <div><strong>{plan.adherence}%</strong><span>adherencia</span></div>
                </div>
                <p className="plan-adherence-note">
                  <FiCheckCircle aria-hidden="true" />
                  {plan.adherence >= 85 ? '¡Excelente! Vas muy bien con tu plan.'
                    : plan.adherence >= 60 ? 'Buen avance, sigue así.'
                      : 'Tu nutriólogo te ayudará a mejorar tu constancia.'}
                </p>
                <p className="plan-dates"><FiCalendar aria-hidden="true" /> {formatDate(plan.startDate)} – {formatDate(plan.endDate)}</p>
              </section>
            </div>

            {plan.harrisBenedict && (
              <p className="plan-geb-line">
                Tu gasto energético basal (Harris-Benedict) es de <strong>{Math.round(plan.harrisBenedict.geb)} kcal al día</strong>.
              </p>
            )}
            {plan.meals && (
              <div className="plan-meals-preview">
                <span className="meals-label">Tiempos de comida:</span>
                <div className="meals-tags">
                  {plan.meals.split(',').map((meal) => meal.trim()).filter(Boolean).map((meal) => (
                    <span key={meal} className="meal-tag">{meal}</span>
                  ))}
                </div>
              </div>
            )}
            {plan.notes && <p className="plan-patient-notes"><strong>Indicaciones de tu nutriólogo:</strong> {plan.notes}</p>}
          </article>
        ))
      )}
    </div>
  );
}
