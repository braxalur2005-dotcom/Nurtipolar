import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { FiAlertCircle, FiCheck, FiCreditCard, FiDollarSign, FiPlus, FiTrendingUp, FiUsers } from 'react-icons/fi';
import {
  createMovement,
  getFinance,
  updateMovement,
} from '../../Assets/Components/Login/clinicalApi.js';
import { formatDate, todayIso } from '../Consultas/consultaUtils.js';
import './Finanzas.css';

const money = (value) => value.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
const EMPTY_FORM = { concept: '', person: '', type: 'Otro', amount: '', status: 'Pendiente', date: todayIso() };

function Finanzas() {
  const { user } = useOutletContext();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);

  const isSuperuser = user?.role === 'superusuario';

  const load = useCallback(async () => {
    try {
      setData(await getFinance());
      setError('');
    } catch (loadError) {
      setError(loadError.message || 'No se pudieron cargar las finanzas.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isSuperuser) load();
  }, [isSuperuser, load]);

  // Doble protección: el menú y la ruta ya ocultan esta sección a los demás roles
  if (!isSuperuser) {
    return (
      <section className="users-access-denied" role="alert">
        <FiAlertCircle aria-hidden="true" />
        <h2>Sección no disponible</h2>
        <p>Finanzas es exclusiva del superusuario.</p>
      </section>
    );
  }

  async function handleTogglePaid(movement) {
    try {
      await updateMovement(movement.id, { status: movement.status === 'Pagado' ? 'Pendiente' : 'Pagado' });
      await load();
    } catch (updateError) {
      setError(updateError.message || 'No se pudo actualizar el movimiento.');
    }
  }

  async function handleCreate(event) {
    event.preventDefault();
    setIsSaving(true);
    try {
      await createMovement({ ...form, amount: Number(form.amount) });
      setForm(EMPTY_FORM);
      setError('');
      await load();
    } catch (createError) {
      setError(createError.message || 'No se pudo registrar el movimiento.');
    } finally {
      setIsSaving(false);
    }
  }

  const monthly = data?.monthly || [];
  const movements = data?.movements || [];
  const totals = data?.totals || { monthIncome: 0, collected: 0, pending: 0, count: 0 };
  const maxIncome = Math.max(1, ...monthly.map(({ amount }) => amount));
  const currentLabel = monthly.length ? monthly[monthly.length - 1].label : '';

  return (
    <div className="finance-page">
      <header className="finance-header">
        <div>
          <p className="finance-eyebrow">EXCLUSIVO SUPERUSUARIO</p>
          <h2>Finanzas</h2>
          <p>Ingresos, cobros pendientes y movimientos. Las consultas completadas y los planes asignados generan su cobro automáticamente.</p>
        </div>
      </header>

      {error && <p className="finance-error" role="alert"><FiAlertCircle aria-hidden="true" /> {error}</p>}

      <section className="finance-kpis" aria-label="Resumen financiero">
        <article><FiDollarSign aria-hidden="true" /><span>Ingresos de {currentLabel}</span><strong>{money(totals.monthIncome)}</strong></article>
        <article><FiCreditCard aria-hidden="true" /><span>Total cobrado</span><strong>{money(totals.collected)}</strong></article>
        <article><FiTrendingUp aria-hidden="true" /><span>Por cobrar</span><strong>{money(totals.pending)}</strong></article>
        <article><FiUsers aria-hidden="true" /><span>Movimientos registrados</span><strong>{totals.count}</strong></article>
      </section>

      <div className="finance-layout">
        <section className="finance-card" aria-label="Ingresos por mes">
          <h3>Ingresos por mes</h3>
          <div className="finance-bars">
            {monthly.map(({ key, label, amount }) => (
              <div className="finance-bar" key={key}>
                <span className="finance-bar-value">{money(amount)}</span>
                <span className="finance-bar-fill" style={{ height: `${(amount / maxIncome) * 100}%` }} />
                <span className="finance-bar-label">{label}</span>
              </div>
            ))}
          </div>

          <h3 className="finance-form-title">Registrar movimiento</h3>
          <form className="finance-form" onSubmit={handleCreate}>
            <input required aria-label="Concepto" placeholder="Concepto" value={form.concept} onChange={(e) => setForm({ ...form, concept: e.target.value })} />
            <input aria-label="Persona" placeholder="Persona (opcional)" value={form.person} onChange={(e) => setForm({ ...form, person: e.target.value })} />
            <input required aria-label="Monto" min="1" placeholder="Monto" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <input required aria-label="Fecha" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <select aria-label="Tipo" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="Consulta">Consulta</option><option value="Plan">Plan</option><option value="Otro">Otro</option>
            </select>
            <select aria-label="Estado" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="Pendiente">Pendiente</option><option value="Pagado">Pagado</option>
            </select>
            <button type="submit" disabled={isSaving}><FiPlus aria-hidden="true" /> Registrar</button>
          </form>
        </section>

        <section className="finance-card" aria-label="Movimientos recientes">
          <h3>Movimientos recientes</h3>
          {isLoading ? (
            <p className="finance-empty" role="status">Cargando movimientos…</p>
          ) : movements.length === 0 ? (
            <p className="finance-empty">Aún no hay movimientos. Se generarán al completar consultas y asignar planes.</p>
          ) : (
            <div className="finance-table-wrap">
              <table className="finance-table">
                <thead><tr><th>Fecha</th><th>Concepto</th><th>Monto</th><th>Estado</th></tr></thead>
                <tbody>
                  {movements.map((item) => (
                    <tr key={item.id}>
                      <td>{formatDate(item.date)}</td>
                      <td><strong>{item.concept}</strong><small>{item.person ? `${item.person} · ` : ''}{item.type}{item.automatic ? ' · automático' : ''}</small></td>
                      <td>{money(item.amount)}</td>
                      <td>
                        <button
                          className={`finance-chip${item.status === 'Pendiente' ? ' is-pending' : ''}`}
                          onClick={() => handleTogglePaid(item)}
                          title={item.status === 'Pendiente' ? 'Marcar como pagado' : 'Marcar como pendiente'}
                          type="button"
                        >
                          {item.status === 'Pagado' && <FiCheck aria-hidden="true" />} {item.status}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default Finanzas;
