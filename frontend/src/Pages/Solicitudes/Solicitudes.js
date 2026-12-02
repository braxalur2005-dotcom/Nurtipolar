import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  FiAlertCircle,
  FiCheck,
  FiCheckCircle,
  FiClock,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiUser,
  FiX,
} from 'react-icons/fi';
import {
  completeSolicitud,
  createSolicitud,
  getAvailableDoctors,
  getAdminMedicalRecords,
  getSolicitudes,
} from '../../Assets/Components/Login/authStore.js';
import './Solicitudes.css';

const FILTERS = ['Todas', 'Pendiente', 'Completada'];
const EMPTY_FORM = { name: '', email: '', phone: '', notes: '' };

const formatDate = (value) => (value ? new Date(value).toLocaleDateString('es-MX') : '');
const typeLabel = (item) => ({
  registro: 'Registro de paciente',
  alta_medico: 'Alta pedida por un nutriólogo',
  reasignacion: 'Reasignación de paciente',
}[item.type] || 'Solicitud de paciente');

// Reúne altas y reasignaciones de pacientes en la sección existente de solicitudes.
export default function Solicitudes() {
  const { user } = useOutletContext();
  const role = user?.role;
  const isDoctor = role === 'medico';
  const isPatient = role === 'usuario';
  const canComplete = role === 'administrador' || role === 'superusuario';

  const [items, setItems] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('Todas');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isReassignmentFormOpen, setIsReassignmentFormOpen] = useState(false);
  const [isLoadingAvailableDoctors, setIsLoadingAvailableDoctors] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [completing, setCompleting] = useState(null);
  const [doctorId, setDoctorId] = useState('');
  const [reassignmentDoctorId, setReassignmentDoctorId] = useState('');
  const [reassignmentNotes, setReassignmentNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await getSolicitudes());
      setError('');
    } catch (loadError) {
      setError(loadError.message || 'No se pudieron cargar las solicitudes.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!canComplete) return;
    getAdminMedicalRecords()
      .then((result) => setDoctors((result.doctors || []).filter((doctor) => doctor.isActive !== false)))
      .catch((loadError) => setError(loadError.message || 'No se pudieron cargar los nutriólogos disponibles.'));
  }, [canComplete]);

  useEffect(() => {
    if (!isPatient) return;
    setIsLoadingAvailableDoctors(true);
    getAvailableDoctors()
      .then((result) => setDoctors(result))
      .catch((loadError) => setError(loadError.message || 'No se pudieron cargar los nutriólogos disponibles.'))
      .finally(() => setIsLoadingAvailableDoctors(false));
  }, [isPatient]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesFilter = filter === 'Todas' || item.status === filter;
      const matchesSearch = !query || [item.applicant.name, item.applicant.email, item.applicant.phone, item.requestedBy?.name, item.doctor?.name, item.requestedDoctor?.name]
        .some((field) => (field || '').toLowerCase().includes(query));
      return matchesFilter && matchesSearch;
    });
  }, [items, search, filter]);

  const pendingCount = items.filter((item) => item.status === 'Pendiente').length;

  async function handleCreate(event) {
    event.preventDefault();
    setIsSaving(true);
    try {
      await createSolicitud({ ...form, phone: form.phone });
      setNotice('Solicitud enviada. Administración y superusuario recibieron un aviso para dar de alta a tu paciente.');
      setIsFormOpen(false);
      setForm(EMPTY_FORM);
      setError('');
      await load();
    } catch (createError) {
      setError(createError.message || 'No se pudo enviar la solicitud.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleReassignment(event) {
    event.preventDefault();
    if (!reassignmentDoctorId) return;
    setIsSaving(true);
    try {
      await createSolicitud({
        type: 'reasignacion',
        doctorId: reassignmentDoctorId,
        notes: reassignmentNotes,
      });
      setNotice('Solicitud enviada. Administración revisará el cambio de nutriólogo.');
      setIsReassignmentFormOpen(false);
      setReassignmentDoctorId('');
      setReassignmentNotes('');
      setError('');
      await load();
    } catch (requestError) {
      setError(requestError.message || 'No se pudo enviar la solicitud de reasignación.');
    } finally {
      setIsSaving(false);
    }
  }

  function openComplete(item) {
    setError('');
    setCompleting(item);
    setDoctorId(item.requestedDoctor?.id || item.requestedBy?.id || '');
  }

  async function handleComplete(event) {
    event.preventDefault();
    if (!doctorId) return;
    setIsSaving(true);
    try {
      const result = await completeSolicitud(completing.id, doctorId);
      setNotice(completing.type === 'reasignacion'
        ? `Reasignación completada. ${completing.applicant.name} ahora está asignado a ${doctors.find((doctor) => doctor.id === doctorId)?.name || 'su nuevo nutriólogo'}.`
        : result.temporaryPassword
        ? `Solicitud completada. ${completing.applicant.name} ya puede iniciar sesión con la contraseña temporal ${result.temporaryPassword} y deberá cambiarla al entrar. Quedó asignado a su nutriólogo.`
        : `Solicitud completada. ${completing.applicant.name} ya puede iniciar sesión y quedó asignado a su nutriólogo.`);
      setCompleting(null);
      setError('');
      await load();
    } catch (completeError) {
      setError(completeError.message || 'No se pudo completar la solicitud.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="requests-page">
      <header className="admin-page-heading">
        <div>
          <p className="admin-page-eyebrow">{isPatient ? 'ATENCIÓN DE PACIENTE' : 'ALTA Y REASIGNACIÓN'}</p>
          <h2>Solicitudes de pacientes</h2>
          <p>
            {isPatient
              ? 'Solicita cambiar a otro nutriólogo y consulta el estado de tus solicitudes.'
              : canComplete
              ? 'Revisa altas y solicitudes de reasignación. Completa cada solicitud y asigna al nutriólogo correspondiente.'
              : 'Pide agregar un paciente o solicita reasignar uno de tus pacientes a otro nutriólogo.'}
          </p>
        </div>
        {isPatient && (
          <button className="btn-create-consultation" type="button" onClick={() => { setError(''); setIsReassignmentFormOpen(true); }}>
            <FiRefreshCw aria-hidden="true" /> Solicitar reasignación
          </button>
        )}
        {isDoctor && (
          <div className="request-header-actions">
            <button className="btn-create-consultation" type="button" onClick={() => { setError(''); setIsFormOpen(true); }}>
              <FiPlus aria-hidden="true" /> Solicitar alta de paciente
            </button>
          </div>
        )}
      </header>

      {notice && <p className="consultations-notice" role="status"><FiCheckCircle aria-hidden="true" /> {notice}</p>}
      {error && !isFormOpen && !completing && (
        <p className="consultations-notice is-error" role="alert"><FiAlertCircle aria-hidden="true" /> {error}</p>
      )}

      <div className="requests-controls">
        <div className="requests-search">
          <FiSearch aria-hidden="true" />
          <input
            aria-label="Buscar solicitud"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por nombre, correo, teléfono o nutriólogo..."
            type="search"
            value={search}
          />
        </div>
        <div className="requests-filters" role="tablist" aria-label="Filtrar por estado">
          {FILTERS.map((name) => (
            <button
              className={`status-pill-btn ${filter === name ? 'is-active' : ''}`}
              key={name}
              onClick={() => setFilter(name)}
              type="button"
            >
              {name}{name === 'Pendiente' && pendingCount > 0 ? ` (${pendingCount})` : ''}
            </button>
          ))}
        </div>
      </div>

      <section aria-label="Lista de solicitudes">
        {isLoading ? (
          <p className="requests-empty" role="status">Cargando solicitudes…</p>
        ) : visible.length === 0 ? (
          <p className="requests-empty">
            {items.length === 0 ? 'Aún no hay solicitudes.' : 'Ninguna solicitud coincide con la búsqueda.'}
          </p>
        ) : (
          <ul className="requests-list">
            {visible.map((item) => (
              <li className="request-row" key={item.id}>
                <span className="request-avatar" aria-hidden="true"><FiUser /></span>
                <div className="request-main">
                  <span className="request-type">{typeLabel(item)}</span>
                  <h3>{item.applicant.name}</h3>
                  <p>{item.applicant.email}{item.applicant.phone ? ` · ${item.applicant.phone}` : ''}</p>
                  {item.notes && <p className="request-notes">{item.notes}</p>}
                </div>
                <div className="request-info">
                  <span>
                    {item.type === 'registro'
                      ? 'Se registró por su cuenta'
                      : item.type === 'reasignacion'
                        ? `Nutriólogo actual: ${item.doctor?.name || 'Sin dato'}`
                        : `Solicitó: ${item.requestedBy?.name || 'un nutriólogo'}`}
                  </span>
                  <small>Enviada el {formatDate(item.createdAt)}</small>
                  {item.type === 'reasignacion' && item.requestedDoctor && (
                    <small>Nutriólogo propuesto: {item.requestedDoctor.name}</small>
                  )}
                  {item.status === 'Completada' && (
                    <small>
                      Completada por {item.completedBy?.name || 'administración'} el {formatDate(item.completedAt)}
                      {item.doctor ? ` · Nutriólogo: ${item.doctor.name}` : ''}
                    </small>
                  )}
                </div>
                <div className="request-actions">
                  <span className={`request-status status-${item.status.toLowerCase()}`}>
                    {item.status === 'Pendiente' ? <FiClock aria-hidden="true" /> : <FiCheck aria-hidden="true" />} {item.status}
                  </span>
                  {canComplete && item.status === 'Pendiente' && (
                    <button type="button" onClick={() => openComplete(item)}>
                      Completar solicitud
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isFormOpen && (
        <div className="consultations-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="request-form-title">
          <div className="consultations-modal-panel">
            <div className="consultations-modal-header">
              <h3 id="request-form-title">Solicitar alta de paciente</h3>
              <button className="btn-close-modal" type="button" aria-label="Cerrar modal" onClick={() => setIsFormOpen(false)}><FiX /></button>
            </div>
            <form className="consultations-modal-form" onSubmit={handleCreate}>
              <label>
                Nombre completo del paciente
                <input required maxLength={80} type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </label>
              <label>
                Correo electrónico
                <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </label>
              <label>
                Teléfono (10 dígitos)
                <input
                  inputMode="numeric"
                  maxLength={10}
                  onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                  pattern="\d{10}"
                  placeholder="5512345678"
                  title="10 dígitos"
                  type="tel"
                  value={form.phone}
                />
              </label>
              <label>
                Notas para administración (opcional)
                <textarea rows="3" maxLength={600} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </label>
              {error && <p className="consultations-notice is-error" role="alert"><FiAlertCircle aria-hidden="true" /> {error}</p>}
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setIsFormOpen(false)}>Cancelar</button>
                <button type="submit" className="btn-primary" disabled={isSaving}>Enviar solicitud</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isReassignmentFormOpen && isPatient && (
        <div className="consultations-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="reassignment-request-title">
          <div className="consultations-modal-panel">
            <div className="consultations-modal-header">
              <h3 id="reassignment-request-title">Solicitar reasignación</h3>
              <button className="btn-close-modal" type="button" aria-label="Cerrar modal" onClick={() => setIsReassignmentFormOpen(false)}><FiX /></button>
            </div>
            <form className="consultations-modal-form" onSubmit={handleReassignment}>
              <p className="consultation-reason">Elige el nutriólogo que prefieres. Administración revisará y aprobará la solicitud antes de cambiar tu asignación.</p>
              <label>
                Nutriólogo propuesto
                <select
                  disabled={isLoadingAvailableDoctors || isSaving}
                  required
                  value={reassignmentDoctorId}
                  onChange={(event) => setReassignmentDoctorId(event.target.value)}
                >
                  <option value="">Selecciona un nutriólogo</option>
                  {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}
                </select>
              </label>
              {!isLoadingAvailableDoctors && doctors.length === 0 && <p className="consultations-notice is-error" role="status">No hay nutriólogos activos disponibles para recibir la solicitud.</p>}
              <label>
                Motivo (opcional)
                <textarea maxLength={600} rows="3" value={reassignmentNotes} onChange={(event) => setReassignmentNotes(event.target.value)} />
              </label>
              {error && <p className="consultations-notice is-error" role="alert"><FiAlertCircle aria-hidden="true" /> {error}</p>}
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setIsReassignmentFormOpen(false)}>Cancelar</button>
                <button type="submit" className="btn-primary" disabled={isSaving || isLoadingAvailableDoctors || !reassignmentDoctorId}>
                  {isSaving ? 'Enviando…' : 'Enviar solicitud'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {completing && (
        <div className="consultations-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="request-complete-title">
          <div className="consultations-modal-panel">
            <div className="consultations-modal-header">
              <h3 id="request-complete-title">Completar solicitud</h3>
              <button className="btn-close-modal" type="button" aria-label="Cerrar modal" onClick={() => setCompleting(null)}><FiX /></button>
            </div>
            <form className="consultations-modal-form" onSubmit={handleComplete}>
              <p className="consultation-reason">
                {completing.type === 'reasignacion'
                  ? `Se cambiará el nutriólogo tratante de ${completing.applicant.name}. Las consultas pendientes y confirmadas se actualizarán al nuevo nutriólogo.`
                  : completing.type === 'registro'
                  ? `${completing.applicant.name} se registró por su cuenta. Al completar la solicitud su cuenta se activa con la contraseña temporal Temporal#123 (deberá cambiarla al entrar) y queda asignado al nutriólogo que elijas.`
                  : `Se creará la cuenta de ${completing.applicant.name} con la contraseña temporal Temporal#123 y se asignará al nutriólogo indicado.`}
              </p>
              <label>
                {completing.type === 'reasignacion' ? 'Nuevo nutriólogo' : 'Nutriólogo asignado'}
                <select required value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                  <option value="">Selecciona un nutriólogo</option>
                  {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}
                </select>
              </label>
              {error && <p className="consultations-notice is-error" role="alert"><FiAlertCircle aria-hidden="true" /> {error}</p>}
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setCompleting(null)}>Cancelar</button>
                <button type="submit" className="btn-primary" disabled={isSaving || !doctorId}>Completar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
