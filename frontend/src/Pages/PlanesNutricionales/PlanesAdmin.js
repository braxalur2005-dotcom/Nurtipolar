import { useMemo, useState } from 'react';
import { FiSearch, FiTrendingUp, FiUsers } from 'react-icons/fi';
import { formatDate } from '../Consultas/consultaUtils.js';
import './PlanesAdmin.css';

// Las fechas de los planes vienen como AAAA-MM-DD
function toDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

// Porcentaje del periodo del plan que ya transcurrió (0-100)
function getElapsedProgress(plan) {
  const start = toDate(plan.startDate).getTime();
  const end = toDate(plan.endDate).getTime();
  if (!(end > start)) return 0;
  return Math.max(0, Math.min(100, Math.round(((Date.now() - start) / (end - start)) * 100)));
}

// Vista administrativa: todos los usuarios, qué plan eligieron y cómo van.
function PlanesAdmin({ plans, isLoading = false, error = '' }) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();

  const rows = useMemo(() => plans
    .map((plan) => ({ ...plan, elapsed: getElapsedProgress(plan) }))
    .filter((plan) => !query
      || (plan.patient?.name || '').toLowerCase().includes(query)
      || plan.name.toLowerCase().includes(query)
      || (plan.doctor?.name || '').toLowerCase().includes(query)), [plans, query]);

  const averageAdherence = plans.length
    ? Math.round(plans.reduce((total, plan) => total + plan.adherence, 0) / plans.length)
    : 0;

  return (
    <div className="plans-admin-page">
      <header className="plans-admin-header">
        <div>
          <p className="plans-admin-eyebrow">VISTA ADMINISTRATIVA</p>
          <h2>Planes nutricionales</h2>
          <p>Plan elegido por cada usuario y su progreso.</p>
        </div>
        <div className="plans-admin-kpis">
          <span><FiUsers aria-hidden="true" /> {plans.length} usuarios con plan</span>
          <span><FiTrendingUp aria-hidden="true" /> {averageAdherence}% adherencia promedio</span>
        </div>
      </header>

      <div className="plans-admin-search">
        <FiSearch aria-hidden="true" />
        <input
          aria-label="Buscar usuario o plan"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar por usuario, plan o nutriólogo..."
          type="search"
          value={search}
        />
      </div>

      <section className="plans-admin-card" aria-label="Planes por usuario">
        {isLoading ? (
          <p className="plans-admin-empty" role="status">Cargando planes…</p>
        ) : error ? (
          <p className="plans-admin-empty" role="alert">{error}</p>
        ) : rows.length === 0 ? (
          <p className="plans-admin-empty">
            {plans.length === 0 ? 'Aún no hay planes asignados.' : 'No hay usuarios que coincidan con la búsqueda.'}
          </p>
        ) : (
          <div className="plans-admin-table-wrap">
            <table className="plans-admin-table">
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Plan elegido</th>
                  <th>Nutriólogo</th>
                  <th>Estado</th>
                  <th>Progreso del plan</th>
                  <th>Adherencia</th>
                  <th>Vigencia</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((plan) => (
                  <tr key={plan.id}>
                    <td><strong>{plan.patient?.name}</strong></td>
                    <td>
                      {plan.name}
                      <small>{plan.goal} · {plan.calories} kcal · C {plan.carbs}% / P {plan.protein}% / G {plan.fat}%</small>
                    </td>
                    <td>{plan.doctor?.name || 'Sin nutriólogo'}</td>
                    <td>
                      <span className={`plans-admin-chip status-${plan.status.toLowerCase().replace(' ', '-')}`}>
                        {plan.status}
                      </span>
                    </td>
                    <td>
                      <div
                        aria-label={`Progreso ${plan.elapsed}%`}
                        aria-valuemax={100}
                        aria-valuemin={0}
                        aria-valuenow={plan.elapsed}
                        className="plans-admin-progress"
                        role="progressbar"
                      >
                        <span style={{ width: `${plan.elapsed}%` }} />
                      </div>
                      <small>{plan.elapsed}% del periodo</small>
                    </td>
                    <td>{plan.adherence}%</td>
                    <td>{formatDate(plan.startDate)} – {formatDate(plan.endDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default PlanesAdmin;
