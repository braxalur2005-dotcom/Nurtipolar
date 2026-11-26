import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  FiAlertCircle,
  FiCheck,
  FiCheckCircle,
  FiFilter,
  FiHeart,
  FiPlus,
  FiSearch,
  FiUser,
  FiUserPlus,
  FiX,
  FiZap,
} from 'react-icons/fi';
import { getDoctorPatients } from '../../Assets/Components/Login/authStore.js';
import {
  assignFood,
  createFood,
  getFoods,
  unassignFood,
} from '../../Assets/Components/Login/clinicalApi.js';
import GuestLoginPrompt from '../Shared/GuestLoginPrompt.js';
import './Alimentos.css';

function AppleIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-4 1.44-5 2-1-.56-2.78-2-5-2a4.9 4.9 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06Z" />
      <path d="M10 2c1 .5 2 2 2 5" />
    </svg>
  );
}


const CATEGORY_OPTIONS = ['Proteínas', 'Frutas y Verduras', 'Granos y Cereales', 'Lácteos', 'Grasas Saludables'];
const EMPTY_FOOD = {
  name: '', category: CATEGORY_OPTIONS[0], portion: '100 g', calories: '', protein: '', carbs: '', fat: '', fiber: '',
  glycemicIndex: 'Bajo', tags: '',
};

export default function Alimentos() {
  const { user, onRequireLogin } = useOutletContext();
  const role = user?.role;
  // El paciente solo ve los alimentos que su nutriólogo le asignó: sin categorías ni botón de agregar
  const isPatient = role === 'usuario';
  const isDoctor = role === 'medico';
  const canCreate = isDoctor || role === 'administrador' || role === 'superusuario';

  const [foods, setFoods] = useState([]);
  const [patients, setPatients] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newFood, setNewFood] = useState(EMPTY_FOOD);
  const [assigning, setAssigning] = useState(null);
  const [assignForm, setAssignForm] = useState({ patientId: '', note: '' });
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setFoods(await getFoods());
      setError('');
    } catch (loadError) {
      setError(loadError.message || 'No se pudo cargar el catálogo.');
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

  const categories = useMemo(
    () => ['Todos', ...new Set([...CATEGORY_OPTIONS, ...foods.map((food) => food.category)])],
    [foods],
  );

  const filteredFoods = foods.filter((food) => {
    const query = search.toLowerCase();
    const matchesSearch = food.name.toLowerCase().includes(query)
      || food.tags.some((tag) => tag.toLowerCase().includes(query))
      || food.category.toLowerCase().includes(query);
    return matchesSearch && (isPatient || selectedCategory === 'Todos' || food.category === selectedCategory);
  });

  async function handleCreateFood(event) {
    event.preventDefault();
    setIsSaving(true);
    try {
      await createFood({ ...newFood, tags: newFood.tags.split(',').map((tag) => tag.trim()).filter(Boolean) });
      setNotice('Alimento agregado al catálogo.');
      setIsModalOpen(false);
      setNewFood(EMPTY_FOOD);
      setError('');
      await load();
    } catch (createError) {
      setError(createError.message || 'No se pudo agregar el alimento.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAssign(event) {
    event.preventDefault();
    if (!assignForm.patientId) return;
    setIsSaving(true);
    try {
      await assignFood(assigning.id, assignForm.patientId, assignForm.note);
      setNotice(`“${assigning.name}” fue asignado. El paciente recibió una notificación.`);
      setAssigning(null);
      setAssignForm({ patientId: '', note: '' });
      setError('');
      await load();
    } catch (assignError) {
      setError(assignError.message || 'No se pudo asignar el alimento.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUnassign(food, patient) {
    try {
      await unassignFood(food.id, patient.id);
      await load();
    } catch (unassignError) {
      setError(unassignError.message || 'No se pudo retirar el alimento.');
    }
  }

  if (!role) {
    return (
      <GuestLoginPrompt
        eyebrow="ALIMENTOS"
        title="Inicia sesión para ver tus alimentos"
        text="Tu nutriólogo te asigna los alimentos que más te convienen, con sus valores nutricionales. Inicia sesión o regístrate para verlos."
        onRequireLogin={onRequireLogin}
      />
    );
  }

  const numberField = (key, label, step = '0.1') => (
    <label>
      {label}
      <input min="0" step={step} type="number" value={newFood[key]} onChange={(e) => setNewFood({ ...newFood, [key]: e.target.value })} />
    </label>
  );

  return (
    <div className="foods-page">
      <header className="admin-page-heading">
        <div>
          <p className="admin-page-eyebrow">{isPatient ? 'MI ALIMENTACIÓN' : 'BASE DE DATOS NUTRICIONAL'}</p>
          <h2>{isPatient ? 'Mis alimentos' : 'Catálogo de Alimentos'}</h2>
          <p>
            {isPatient
              ? 'Estos son los alimentos que tu nutriólogo te recomienda, con sus valores nutricionales.'
              : 'Consulta valores nutricionales y asigna alimentos a tus pacientes.'}
          </p>
        </div>
        {canCreate && (
          <button className="btn-create-food" type="button" onClick={() => { setError(''); setIsModalOpen(true); }}>
            <FiPlus aria-hidden="true" /> Nuevo alimento
          </button>
        )}
      </header>

      {notice && <p className="consultations-notice" role="status"><FiCheckCircle aria-hidden="true" /> {notice}</p>}
      {error && !isModalOpen && !assigning && (
        <p className="consultations-notice is-error" role="alert"><FiAlertCircle aria-hidden="true" /> {error}</p>
      )}

      <section className="foods-kpi-grid" aria-label="Métricas de alimentos">
        <article className="foods-kpi-card">
          <div className="foods-kpi-icon"><AppleIcon aria-hidden="true" /></div>
          <div>
            <span className="foods-kpi-label">{isPatient ? 'Alimentos asignados' : 'Alimentos registrados'}</span>
            <strong className="foods-kpi-value">{foods.length}</strong>
            <small className="foods-kpi-detail">{isPatient ? 'Recomendados por tu nutriólogo' : 'En el catálogo'}</small>
          </div>
        </article>
        {!isPatient && (
          <article className="foods-kpi-card">
            <div className="foods-kpi-icon is-green"><FiFilter aria-hidden="true" /></div>
            <div>
              <span className="foods-kpi-label">Categorías cubiertas</span>
              <strong className="foods-kpi-value">{categories.length - 1} grupos</strong>
              <small className="foods-kpi-detail">Equilibrio alimenticio</small>
            </div>
          </article>
        )}
        <article className="foods-kpi-card">
          <div className="foods-kpi-icon is-violet"><FiZap aria-hidden="true" /></div>
          <div>
            <span className="foods-kpi-label">Ricos en proteína</span>
            <strong className="foods-kpi-value">{foods.filter((f) => f.protein >= 10).length}</strong>
            <small className="foods-kpi-detail">&ge; 10g de proteína / porción</small>
          </div>
        </article>
        <article className="foods-kpi-card">
          <div className="foods-kpi-icon is-amber"><FiHeart aria-hidden="true" /></div>
          <div>
            <span className="foods-kpi-label">Fuentes de fibra</span>
            <strong className="foods-kpi-value">{foods.filter((f) => f.fiber >= 3).length}</strong>
            <small className="foods-kpi-detail">&ge; 3g de fibra</small>
          </div>
        </article>
      </section>

      <div className="foods-controls">
        <div className="foods-search-box">
          <FiSearch aria-hidden="true" />
          <input
            aria-label="Buscar alimentos"
            placeholder="Buscar por alimento o propiedad (ej. salmón, avena, fibra)..."
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {!isPatient && (
          <div className="foods-category-pills" role="tablist" aria-label="Filtrar categoría">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`food-category-btn ${selectedCategory === cat ? 'is-active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      <section className="foods-grid" aria-label="Tarjetas de alimentos">
        {isLoading ? (
          <div className="foods-empty-state" role="status"><p>Cargando alimentos…</p></div>
        ) : filteredFoods.length === 0 ? (
          <div className="foods-empty-state">
            <p>
              {isPatient && foods.length === 0
                ? 'Tu nutriólogo todavía no te ha asignado alimentos. Cuando lo haga, aparecerán aquí.'
                : 'No se encontraron alimentos con los criterios seleccionados.'}
            </p>
          </div>
        ) : (
          filteredFoods.map((food) => (
            <article className="food-card" key={food.id}>
              <div className="food-card-header">
                <div>
                  {!isPatient && <span className="food-category-badge">{food.category}</span>}
                  <h3 className="food-name">{food.name}</h3>
                  <span className="food-portion">Porción estándar: {food.portion}</span>
                </div>
                <div className="food-cal-badge">
                  <strong>{food.calories}</strong>
                  <span>kcal</span>
                </div>
              </div>

              <div className="food-macros-container">
                {[
                  ['Proteína', food.protein, 'protein', 2.5],
                  ['Carbohidratos', food.carbs, 'carbs', 2],
                  ['Grasas totales', food.fat, 'fat', 3.5],
                  ['Fibra dietética', food.fiber, 'fiber', 8],
                ].map(([label, value, key, factor]) => (
                  <div className="food-macro-row" key={key}>
                    <div className="macro-info"><span>{label}</span><strong>{value} g</strong></div>
                    <div className="macro-mini-track">
                      <span className={`macro-fill-${key}`} style={{ width: `${Math.min(100, value * factor)}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              {food.tags.length > 0 && (
                <div className="food-tags-row">
                  {food.tags.map((tag) => <span key={tag} className="food-tag-pill">{tag}</span>)}
                </div>
              )}

              {isPatient && (food.note || food.assignedBy) && (
                <p className="food-assigned-note">
                  <FiUser aria-hidden="true" />
                  {food.assignedBy ? `Asignado por ${food.assignedBy}` : 'Asignado por tu nutriólogo'}
                  {food.note ? ` · ${food.note}` : ''}
                </p>
              )}

              {isDoctor && (
                <div className="food-assign-area">
                  {food.assignedTo.length > 0 && (
                    <div className="food-assigned-list" aria-label="Pacientes con este alimento">
                      {food.assignedTo.map((patient) => (
                        <span className="food-assigned-chip" key={patient.id}>
                          {patient.name}
                          <button type="button" aria-label={`Retirar a ${patient.name}`} onClick={() => handleUnassign(food, patient)}>
                            <FiX aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <button className="food-assign-button" type="button" onClick={() => { setError(''); setAssigning(food); }}>
                    <FiUserPlus aria-hidden="true" /> Asignar a paciente
                  </button>
                </div>
              )}
            </article>
          ))
        )}
      </section>

      {isModalOpen && (
        <div className="foods-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-food-title">
          <div className="foods-modal-panel">
            <div className="foods-modal-header">
              <h3 id="modal-food-title">Registrar nuevo alimento</h3>
              <button className="btn-close-modal" type="button" aria-label="Cerrar modal" onClick={() => setIsModalOpen(false)}>
                <FiX />
              </button>
            </div>
            <form onSubmit={handleCreateFood} className="foods-modal-form">
              <label>
                Nombre del alimento
                <input required placeholder="Ej. Pechuga de pavo, Almendras..." type="text" value={newFood.name}
                  onChange={(e) => setNewFood({ ...newFood, name: e.target.value })} />
              </label>
              <div className="form-row-2">
                <label>
                  Categoría
                  <select value={newFood.category} onChange={(e) => setNewFood({ ...newFood, category: e.target.value })}>
                    {CATEGORY_OPTIONS.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                </label>
                <label>
                  Porción estándar
                  <input placeholder="100 g, 1 taza, 2 piezas" type="text" value={newFood.portion}
                    onChange={(e) => setNewFood({ ...newFood, portion: e.target.value })} />
                </label>
              </div>
              <div className="form-row-2">
                {numberField('calories', 'Calorías (kcal)', '1')}
                {numberField('protein', 'Proteína (g)')}
              </div>
              <div className="form-row-2">
                {numberField('carbs', 'Carbohidratos (g)')}
                {numberField('fat', 'Grasas (g)')}
              </div>
              <div className="form-row-2">
                {numberField('fiber', 'Fibra (g)')}
                <label>
                  Índice glucémico
                  <select value={newFood.glycemicIndex} onChange={(e) => setNewFood({ ...newFood, glycemicIndex: e.target.value })}>
                    {['Bajo', 'Medio', 'Alto'].map((level) => <option key={level} value={level}>{level}</option>)}
                  </select>
                </label>
              </div>
              <label>
                Etiquetas (separadas por comas)
                <input placeholder="Alto en fibra, Antioxidante, Omega 3" type="text" value={newFood.tags}
                  onChange={(e) => setNewFood({ ...newFood, tags: e.target.value })} />
              </label>
              {error && <p className="plans-modal-error" role="alert">{error}</p>}
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setIsModalOpen(false)}>Cancelar</button>
                <button type="submit" className="btn-primary" disabled={isSaving}><FiCheck aria-hidden="true" /> Guardar alimento</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {assigning && (
        <div className="foods-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-assign-title">
          <div className="foods-modal-panel">
            <div className="foods-modal-header">
              <h3 id="modal-assign-title">Asignar “{assigning.name}”</h3>
              <button className="btn-close-modal" type="button" aria-label="Cerrar modal" onClick={() => setAssigning(null)}>
                <FiX />
              </button>
            </div>
            <form onSubmit={handleAssign} className="foods-modal-form">
              <label>
                Paciente
                <select required value={assignForm.patientId} onChange={(e) => setAssignForm({ ...assignForm, patientId: e.target.value })}>
                  <option value="">Selecciona a uno de tus pacientes</option>
                  {patients.map((patient) => <option key={patient.userId} value={patient.userId}>{patient.name}</option>)}
                </select>
              </label>
              <label>
                Indicación (opcional)
                <input maxLength={240} placeholder="Ej. En el desayuno, 2 veces por semana" type="text" value={assignForm.note}
                  onChange={(e) => setAssignForm({ ...assignForm, note: e.target.value })} />
              </label>
              {error && <p className="plans-modal-error" role="alert">{error}</p>}
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setAssigning(null)}>Cancelar</button>
                <button type="submit" className="btn-primary" disabled={isSaving}>Asignar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
