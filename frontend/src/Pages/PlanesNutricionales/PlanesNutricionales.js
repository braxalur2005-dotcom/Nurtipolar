import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  FiAlertCircle,
  FiCalendar,
  FiCheckCircle,
  FiEdit2,
  FiHeart,
  FiPieChart,
  FiPlus,
  FiSearch,
  FiTrash2,
  FiTrendingUp,
  FiUser,
  FiX,
} from 'react-icons/fi';
import { getDoctorPatients } from '../../Assets/Components/Login/authStore.js';
import {
  createPlan,
  deletePlan,
  getPlans,
  updatePlan,
} from '../../Assets/Components/Login/clinicalApi.js';
import { formatDate, todayIso } from '../Consultas/consultaUtils.js';
import HarrisBenedictCalculator from './HarrisBenedictCalculator.js';
import MacroChart from './MacroChart.js';
import PlanesAdmin from './PlanesAdmin.js';
import GuestLoginPrompt from '../Shared/GuestLoginPrompt.js';
import PlanPaciente from './PlanPaciente.js';
import './PlanesNutricionales.css';
import './PlanPaciente.css';

const GOALS = ['Pérdida de grasa', 'Aumento muscular', 'Terapéutico', 'Mantenimiento', 'Rendimiento deportivo'];
const STATUSES = ['Activo', 'En ajuste', 'Finalizado'];

function addDaysIso(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const emptyPlan = () => ({
  patientId: '',
  name: '',
  goal: GOALS[0],
  calories: 2000,
  carbs: 45,
  protein: 30,
  fat: 25,
  meals: 'Desayuno, Colación matutina, Comida, Colación vespertina, Cena',
  notes: '',
  startDate: todayIso(),
  endDate: addDaysIso(30),
});

const emptyHb = { sex: '', weight: '', height: '', age: '' };

// Convierte los campos del formulario al cuerpo que espera la API
function toPayload(values, hb) {
  const payload = {
    name: values.name,
    goal: values.goal,
    calories: Number(values.calories),
    carbs: Number(values.carbs),
    protein: Number(values.protein),
    fat: Number(values.fat),
    meals: values.meals,
    notes: values.notes,
    startDate: values.startDate,
    endDate: values.endDate,
  };
  if (hb.sex && hb.weight && hb.height && hb.age) {
    payload.harrisBenedict = { sex: hb.sex, weight: Number(hb.weight), height: Number(hb.height), age: Number(hb.age) };
  }
  return payload;
}

// Campos del plan (los comparten "asignar" y "editar")
function PlanFields({ values, setValues, hb, setHb, patients, lockPatient, showFollowUp }) {
  const macroSum = Number(values.carbs) + Number(values.protein) + Number(values.fat);
  const set = (key) => (event) => setValues({ ...values, [key]: event.target.value });
  return (
    <>
      <label>
        Paciente
        <select required disabled={lockPatient} value={values.patientId} onChange={set('patientId')}>
          <option value="">Selecciona a uno de tus pacientes</option>
          {patients.map((patient) => <option key={patient.userId} value={patient.userId}>{patient.name}</option>)}
        </select>
      </label>
      <label>
        Nombre del plan
        <input required placeholder="Ej. Plan Keto de Adaptación" type="text" value={values.name} onChange={set('name')} />
      </label>
      <HarrisBenedictCalculator value={hb} onChange={setHb} onUseCalories={(calories) => setValues({ ...values, calories })} />
      <div className="form-row-2">
        <label>
          Objetivo
          <select value={values.goal} onChange={set('goal')}>
            {GOALS.map((goal) => <option key={goal} value={goal}>{goal}</option>)}
          </select>
        </label>
        <label>
          Calorías diarias
          <input min="800" max="6000" required type="number" value={values.calories} onChange={set('calories')} />
        </label>
      </div>
      <div className="form-row-3">
        {[['carbs', 'Carbohidratos %'], ['protein', 'Proteínas %'], ['fat', 'Grasas %']].map(([key, label]) => (
          <label key={key}>
            {label}
            <input min="0" max="100" required type="number" value={values[key]} onChange={set(key)} />
          </label>
        ))}
      </div>
      <p className={`plans-macro-sum${macroSum === 100 ? '' : ' is-invalid'}`}>
        Suma: {macroSum}% {macroSum === 100 ? '✓' : '(debe ser 100%)'}
      </p>
      <div className="form-row-2">
        <label>
          Inicio
          <input required type="date" value={values.startDate} onChange={set('startDate')} />
        </label>
        <label>
          Fin
          <input required min={values.startDate} type="date" value={values.endDate} onChange={set('endDate')} />
        </label>
      </div>
      {showFollowUp && (
        <div className="form-row-2">
          <label>
            Estado
            <select value={values.status} onChange={set('status')}>
              {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </label>
          <label>
            Adherencia (%)
            <input min="0" max="100" required type="number" value={values.adherence} onChange={set('adherence')} />
          </label>
        </div>
      )}
      <label>
        Tiempos de comida (separados por comas)
        <input type="text" value={values.meals} onChange={set('meals')} />
      </label>
      <label>
        Indicaciones para el paciente
        <textarea rows="3" value={values.notes} onChange={set('notes')} />
      </label>
    </>
  );
}

export default function PlanesNutricionales() {
  const { user, onRequireLogin } = useOutletContext();
  const role = user?.role;
  const isDoctor = role === 'medico';
  const [plans, setPlans] = useState([]);
  const [patients, setPatients] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [selectedGoal, setSelectedGoal] = useState('Todos');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newPlan, setNewPlan] = useState(emptyPlan);
  const [newHb, setNewHb] = useState(emptyHb);
  const [editingHb, setEditingHb] = useState(emptyHb);
  const [editing, setEditing] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setPlans(await getPlans());
      setError('');
    } catch (loadError) {
      setError(loadError.message || 'No se pudieron cargar los planes.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (role) load();
    else setIsLoading(false);
  }, [load, role]);

  useEffect(() => {
    if (!isDoctor) return;
    getDoctorPatients().then(setPatients).catch(() => setPatients([]));
  }, [isDoctor]);

  const goals = useMemo(() => ['Todos', ...GOALS], []);
  const filteredPlans = plans.filter((plan) => {
    const query = search.toLowerCase();
    const matchesSearch = plan.name.toLowerCase().includes(query)
      || (plan.patient?.name || '').toLowerCase().includes(query);
    return matchesSearch && (selectedGoal === 'Todos' || plan.goal === selectedGoal);
  });

  const average = (key) => (plans.length ? Math.round(plans.reduce((sum, plan) => sum + plan[key], 0) / plans.length) : 0);
  const macroSum = Number(newPlan.carbs) + Number(newPlan.protein) + Number(newPlan.fat);

  async function handleCreatePlan(event) {
    event.preventDefault();
    if (macroSum !== 100) {
      setError('Carbohidratos, proteínas y grasas deben sumar 100%.');
      return;
    }
    setIsSaving(true);
    try {
      await createPlan({ ...toPayload(newPlan, newHb), patientId: newPlan.patientId });
      setNotice('Plan asignado. El paciente recibió una notificación.');
      setIsModalOpen(false);
      setNewPlan(emptyPlan());
      setNewHb(emptyHb);
      setError('');
      await load();
    } catch (createError) {
      setError(createError.message || 'No se pudo crear el plan.');
    } finally {
      setIsSaving(false);
    }
  }

  function openEditor(plan) {
    setError('');
    setEditing({
      ...plan,
      patientId: plan.patient?.id || '',
      notes: plan.notes || '',
      meals: plan.meals || '',
    });
    const hb = plan.harrisBenedict;
    setEditingHb(hb ? { sex: hb.sex, weight: String(hb.weight), height: String(hb.height), age: String(hb.age) } : emptyHb);
  }

  async function handleUpdatePlan(event) {
    event.preventDefault();
    const sum = Number(editing.carbs) + Number(editing.protein) + Number(editing.fat);
    if (sum !== 100) {
      setError('Carbohidratos, proteínas y grasas deben sumar 100%.');
      return;
    }
    setIsSaving(true);
    try {
      await updatePlan(editing.id, {
        ...toPayload(editing, editingHb),
        status: editing.status,
        adherence: Number(editing.adherence),
      });
      setNotice('Plan actualizado. El paciente fue notificado.');
      setEditing(null);
      setError('');
      await load();
    } catch (updateError) {
      setError(updateError.message || 'No se pudo actualizar el plan.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(plan) {
    if (!window.confirm(`¿Retirar el plan “${plan.name}” de ${plan.patient?.name}?`)) return;
    try {
      await deletePlan(plan.id);
      setNotice('Plan retirado.');
      await load();
    } catch (deleteError) {
      setError(deleteError.message || 'No se pudo retirar el plan.');
    }
  }

  if (!role) {
    return (
      <GuestLoginPrompt
        eyebrow="PLANES NUTRICIONALES"
        title="Inicia sesión para ver tu plan nutricional"
        text="Tu nutriólogo prepara un plan de alimentación para ti, con tus calorías y tus macronutrientes. Inicia sesión o regístrate para tener tu plan nutricional."
        onRequireLogin={onRequireLogin}
      />
    );
  }
  if (role === 'usuario') return <PlanPaciente plans={plans} />;
  if (role === 'administrador' || role === 'superusuario') {
    return <PlanesAdmin plans={plans} isLoading={isLoading} error={error} />;
  }

  return (
    <div className="plans-page">
      <header className="admin-page-heading">
        <div>
          <p className="admin-page-eyebrow">DISEÑO Y SEGUIMIENTO</p>
          <h2>Planes Nutricionales</h2>
          <p>Asigna y supervisa los planes de alimentación de tus pacientes.</p>
        </div>
        <button className="btn-create-plan" type="button" onClick={() => { setError(''); setIsModalOpen(true); }}>
          <FiPlus aria-hidden="true" /> Nuevo plan nutricional
        </button>
      </header>

      {notice && <p className="consultations-notice" role="status"><FiCheckCircle aria-hidden="true" /> {notice}</p>}
      {error && !isModalOpen && !editing && (
        <p className="consultations-notice is-error" role="alert"><FiAlertCircle aria-hidden="true" /> {error}</p>
      )}

      <section className="plans-kpi-grid" aria-label="Métricas de planes">
        <article className="plans-kpi-card">
          <div className="plans-kpi-icon"><FiCalendar aria-hidden="true" /></div>
          <div>
            <span className="plans-kpi-label">Planes activos</span>
            <strong className="plans-kpi-value">{plans.filter((p) => p.status === 'Activo').length}</strong>
            <small className="plans-kpi-detail">En seguimiento clínico</small>
          </div>
        </article>
        <article className="plans-kpi-card">
          <div className="plans-kpi-icon is-green"><FiTrendingUp aria-hidden="true" /></div>
          <div>
            <span className="plans-kpi-label">Adherencia promedio</span>
            <strong className="plans-kpi-value">{average('adherence')}%</strong>
            <small className="plans-kpi-detail">Cumplimiento de objetivos</small>
          </div>
        </article>
        <article className="plans-kpi-card">
          <div className="plans-kpi-icon is-violet"><FiPieChart aria-hidden="true" /></div>
          <div>
            <span className="plans-kpi-label">Calorías promedio</span>
            <strong className="plans-kpi-value">{average('calories').toLocaleString('es-MX')} kcal</strong>
            <small className="plans-kpi-detail">Por paciente</small>
          </div>
        </article>
        <article className="plans-kpi-card">
          <div className="plans-kpi-icon is-rose"><FiHeart aria-hidden="true" /></div>
          <div>
            <span className="plans-kpi-label">Planes finalizados</span>
            <strong className="plans-kpi-value">{plans.filter((p) => p.status === 'Finalizado').length}</strong>
            <small className="plans-kpi-detail">Objetivo alcanzado</small>
          </div>
        </article>
      </section>

      <div className="plans-controls">
        <div className="plans-search-box">
          <FiSearch aria-hidden="true" />
          <input
            aria-label="Buscar planes o pacientes"
            placeholder="Buscar por paciente o nombre del plan..."
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="plans-filter-pills" role="tablist" aria-label="Filtrar por objetivo">
          {goals.map((goal) => (
            <button
              key={goal}
              type="button"
              className={`filter-pill-btn ${selectedGoal === goal ? 'is-active' : ''}`}
              onClick={() => setSelectedGoal(goal)}
            >
              {goal}
            </button>
          ))}
        </div>
      </div>

      <section aria-label="Planes de tus pacientes">
        {isLoading ? (
          <div className="plans-empty-state" role="status"><p>Cargando planes…</p></div>
        ) : filteredPlans.length === 0 ? (
          <div className="plans-empty-state">
            <p>{plans.length === 0
              ? 'Aún no has asignado planes. Usa “Nuevo plan nutricional” para crear el primero.'
              : 'No se encontraron planes que coincidan con la búsqueda.'}</p>
          </div>
        ) : (
          <ul className="plans-list">
            {filteredPlans.map((plan) => (
              <li className="plan-row" key={plan.id}>
                <div className="plan-row-main">
                  <span className="plan-goal-badge">{plan.goal}</span>
                  <h3>{plan.name}</h3>
                  <p><FiUser aria-hidden="true" /> {plan.patient?.name}</p>
                </div>
                <div className="plan-row-stats">
                  <strong>{plan.calories} kcal / día</strong>
                  <small>C {plan.carbs}% · P {plan.protein}% · G {plan.fat}%</small>
                  {plan.harrisBenedict && <small>GEB (Harris-Benedict): {Math.round(plan.harrisBenedict.geb)} kcal</small>}
                </div>
                <div className="plan-row-progress">
                  <span className={`plan-status-badge status-${plan.status.toLowerCase().replace(' ', '-')}`}>{plan.status}</span>
                  <span><FiCheckCircle aria-hidden="true" /> Adherencia: <strong>{plan.adherence}%</strong></span>
                  <small>{formatDate(plan.startDate)} – {formatDate(plan.endDate)}</small>
                </div>
                <div className="plan-row-actions">
                  <button type="button" aria-label={`Editar plan ${plan.name} de ${plan.patient?.name}`} title="Editar plan" onClick={() => openEditor(plan)}>
                    <FiEdit2 aria-hidden="true" />
                  </button>
                  <button type="button" className="is-danger" aria-label={`Retirar plan ${plan.name}`} title="Retirar plan" onClick={() => handleDelete(plan)}>
                    <FiTrash2 aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isModalOpen && (
        <div className="plans-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-plan-title">
          <div className="plans-modal-panel">
            <div className="plans-modal-header">
              <h3 id="modal-plan-title">Asignar plan nutricional</h3>
              <button className="btn-close-modal" type="button" aria-label="Cerrar modal" onClick={() => setIsModalOpen(false)}>
                <FiX />
              </button>
            </div>
            <form onSubmit={handleCreatePlan} className="plans-modal-form">
              <PlanFields values={newPlan} setValues={setNewPlan} hb={newHb} setHb={setNewHb} patients={patients} />
              {error && <p className="plans-modal-error" role="alert">{error}</p>}
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setIsModalOpen(false)}>Cancelar</button>
                <button type="submit" className="btn-primary" disabled={isSaving}>Asignar plan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editing && (
        <div className="plans-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-plan-edit-title">
          <div className="plans-modal-panel">
            <div className="plans-modal-header">
              <h3 id="modal-plan-edit-title">Editar plan nutricional</h3>
              <button className="btn-close-modal" type="button" aria-label="Cerrar modal" onClick={() => setEditing(null)}>
                <FiX />
              </button>
            </div>
            <form onSubmit={handleUpdatePlan} className="plans-modal-form">
              <PlanFields values={editing} setValues={setEditing} hb={editingHb} setHb={setEditingHb} patients={patients} lockPatient showFollowUp />
              <MacroChart plan={{ calories: Number(editing.calories) || 0, carbs: Number(editing.carbs) || 0, protein: Number(editing.protein) || 0, fat: Number(editing.fat) || 0 }} />
              {error && <p className="plans-modal-error" role="alert">{error}</p>}
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setEditing(null)}>Cancelar</button>
                <button type="submit" className="btn-primary" disabled={isSaving}>Guardar cambios</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
