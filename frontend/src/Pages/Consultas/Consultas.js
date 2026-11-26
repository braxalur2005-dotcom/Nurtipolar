import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  FiActivity,
  FiAlertCircle,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiFileText,
  FiPlus,
  FiRepeat,
  FiSearch,
  FiUser,
  FiX,
} from 'react-icons/fi';
import { getDoctorPatients } from '../../Assets/Components/Login/authStore.js';
import {
  createConsulta,
  getConsultas,
  updateConsulta,
} from '../../Assets/Components/Login/clinicalApi.js';
import TimePicker from './TimePicker.js';
import { OPEN_STATUSES, formatDate, formatTime, todayIso, weekRange } from './consultaUtils.js';
import './Consultas.css';

const STATUSES = ['Todas', 'Pendiente', 'Confirmada', 'Completada', 'Cancelada'];
const CONSULT_TYPES = ['Seguimiento nutricional', 'Primera vez', 'Control antropométrico', 'Ajuste de plan'];

const EMPTY_FORM = { patientId: '', date: '', time: '10:00', type: CONSULT_TYPES[0], reason: '' };

export default function Consultas() {
  const { user } = useOutletContext();
  const role = user?.role;
  const isPatient = role === 'usuario';
  const isDoctor = role === 'medico';

  const [consultas, setConsultas] = useState([]);
  const [patients, setPatients] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todas');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [rescheduling, setRescheduling] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState({ date: '', time: '10:00' });
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setConsultas(await getConsultas());
      setError('');
    } catch (loadError) {
      setError(loadError.message || 'No se pudieron cargar las consultas.');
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
    if (!isDoctor) return;
    getDoctorPatients().then(setPatients).catch(() => setPatients([]));
  }, [isDoctor]);

  const filtered = useMemo(() => {
    const query = search.toLowerCase();
    return consultas.filter((consulta) => {
      const matchesSearch = (consulta.patient?.name || '').toLowerCase().includes(query)
        || consulta.type.toLowerCase().includes(query)
        || consulta.reason.toLowerCase().includes(query);
      return matchesSearch && (statusFilter === 'Todas' || consulta.status === statusFilter);
    });
  }, [consultas, search, statusFilter]);

  const today = todayIso();
  const week = weekRange();
  const count = (predicate) => consultas.filter(predicate).length;
  const todayCount = count((c) => c.date === today && OPEN_STATUSES.includes(c.status));
  const weekCount = count((c) => c.date >= week.start && c.date <= week.end && c.status !== 'Cancelada');
  const pendingCount = count((c) => c.status === 'Pendiente');
  const confirmedCount = count((c) => c.status === 'Confirmada');
  const completedCount = count((c) => c.status === 'Completada');
  const nextConsulta = [...consultas]
    .filter((c) => OPEN_STATUSES.includes(c.status) && c.date >= today)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0];

  const kpis = isPatient
    ? [
      { icon: FiCalendar, label: 'Mis consultas', value: consultas.length, detail: 'Solicitadas y programadas' },
      { icon: FiActivity, label: 'Próxima cita', value: nextConsulta ? formatDate(nextConsulta.date) : 'Sin citas', detail: nextConsulta ? formatTime(nextConsulta.time) : 'Solicita una consulta', tone: 'is-green' },
      { icon: FiClock, label: 'Pendientes', value: pendingCount, detail: 'Esperan confirmación del nutriólogo', tone: 'is-amber' },
      { icon: FiCheckCircle, label: 'Confirmadas', value: confirmedCount, detail: 'Listas para asistir', tone: 'is-violet' },
    ]
    : [
      { icon: FiCalendar, label: 'Citas hoy', value: todayCount, detail: todayCount === 1 ? 'Cita programada' : 'Citas programadas' },
      { icon: FiActivity, label: 'Consultas esta semana', value: weekCount, detail: 'Seguimientos y valoraciones', tone: 'is-green' },
      { icon: FiClock, label: 'Pendientes por confirmar', value: pendingCount, detail: 'Requiere respuesta', tone: 'is-amber' },
      { icon: FiCheckCircle, label: 'Completadas', value: completedCount, detail: 'Atenciones finalizadas', tone: 'is-violet' },
    ];

  const closeModal = () => {
    setIsModalOpen(false);
    setForm(EMPTY_FORM);
    setError('');
  };

  async function run(action, successMessage) {
    setIsSaving(true);
    try {
      await action();
      if (successMessage) setNotice(successMessage);
      setError('');
      await load();
      return true;
    } catch (actionError) {
      setError(actionError.message || 'No se pudo completar la acción.');
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCreate(event) {
    event.preventDefault();
    if (!form.date || (isDoctor && !form.patientId)) return;
    const payload = { date: form.date, time: form.time, type: form.type, reason: form.reason };
    if (isDoctor) payload.patientId = form.patientId;
    const ok = await run(
      () => createConsulta(payload),
      isPatient
        ? 'Tu solicitud fue enviada. Tu nutriólogo recibirá una notificación y podrá confirmarla o proponerte otro día.'
        : 'Consulta agendada. El paciente recibió una notificación.',
    );
    if (ok) closeModal();
  }

  const handleStatus = (consulta, status, message) => run(() => updateConsulta(consulta.id, { status }), message);

  async function handleReschedule(event) {
    event.preventDefault();
    if (!rescheduling || !rescheduleForm.date) return;
    const ok = await run(
      () => updateConsulta(rescheduling.id, { date: rescheduleForm.date, time: rescheduleForm.time }),
      'Consulta reprogramada. El paciente fue notificado del cambio.',
    );
    if (ok) setRescheduling(null);
  }

  const canCreate = isPatient || isDoctor;

  return (
    <div className="consultations-page">
      <header className="admin-page-heading">
        <div>
          <p className="admin-page-eyebrow">{isPatient ? 'MI AGENDA' : 'AGENDA CLÍNICA Y EXPEDIENTES'}</p>
          <h2>{isPatient ? 'Mis consultas' : 'Gestión de Consultas'}</h2>
          <p>
            {isPatient
              ? 'Revisa el estado de tus citas o solicita una nueva consulta con tu nutriólogo.'
              : isDoctor
                ? 'Confirma las solicitudes de tus pacientes, reprograma o agenda nuevas consultas.'
                : 'Consulta las citas de todos los nutriólogos y pacientes.'}
          </p>
        </div>
        {canCreate && (
          <button className="btn-create-consultation" type="button" onClick={() => setIsModalOpen(true)}>
            <FiPlus aria-hidden="true" /> {isPatient ? 'Solicitar consulta' : 'Agendar nueva consulta'}
          </button>
        )}
      </header>

      {notice && (
        <p className="consultations-notice" role="status">
          <FiCheckCircle aria-hidden="true" /> {notice}
        </p>
      )}
      {error && !isModalOpen && !rescheduling && (
        <p className="consultations-notice is-error" role="alert">
          <FiAlertCircle aria-hidden="true" /> {error}
        </p>
      )}

      <section className="consultations-kpi-grid" aria-label="Métricas de consultas">
        {kpis.map(({ icon: Icon, label, value, detail, tone = '' }) => (
          <article className="consultations-kpi-card" key={label}>
            <div className={`consultations-kpi-icon ${tone}`}><Icon aria-hidden="true" /></div>
            <div>
              <span className="consultations-kpi-label">{label}</span>
              <strong className="consultations-kpi-value">{value}</strong>
              <small className="consultations-kpi-detail">{detail}</small>
            </div>
          </article>
        ))}
      </section>

      <div className="consultations-controls">
        <div className="consultations-search-box">
          <FiSearch aria-hidden="true" />
          <input
            aria-label="Buscar consultas"
            placeholder={isPatient ? 'Buscar por motivo o tipo de cita...' : 'Buscar por paciente, motivo o tipo de cita...'}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="consultations-status-pills" role="tablist" aria-label="Filtrar por estado">
          {STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              className={`status-pill-btn ${statusFilter === st ? 'is-active' : ''}`}
              onClick={() => setStatusFilter(st)}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <section className="consultations-list" aria-label="Lista de consultas">
        {isLoading ? (
          <div className="consultations-empty-state" role="status"><p>Cargando consultas…</p></div>
        ) : filtered.length === 0 ? (
          <div className="consultations-empty-state">
            <p>
              {isPatient && consultas.length === 0
                ? 'Aún no tienes consultas. Usa “Solicitar consulta” para pedir tu primera cita.'
                : 'No hay consultas que coincidan con los criterios seleccionados.'}
            </p>
          </div>
        ) : (
          filtered.map((c) => {
            const isOpen = OPEN_STATUSES.includes(c.status);
            return (
              <article className="consultation-item-card" key={c.id}>
                <div className="consultation-datetime">
                  <span className="consultation-date">{formatDate(c.date)}</span>
                  <span className="consultation-time"><FiClock aria-hidden="true" /> {formatTime(c.time)}</span>
                </div>

                <div className="consultation-info">
                  {isPatient ? (
                    <h3 className="patient-name">{c.type}</h3>
                  ) : (
                    <div className="consultation-patient-title">
                      <span className="patient-avatar-box"><FiUser aria-hidden="true" /></span>
                      <div>
                        <h3 className="patient-name">{c.patient?.name}</h3>
                        <span className="patient-email">{c.patient?.email}</span>
                      </div>
                    </div>
                  )}
                  {c.reason && <p className="consultation-reason">{c.reason}</p>}
                  <div className="consultation-meta">
                    {!isPatient && <span className="meta-tag meta-type">{c.type}</span>}
                    <span className="meta-tag meta-doctor">
                      {c.doctor ? `Atiende: ${c.doctor.name}` : 'Nutriólogo por asignar'}
                    </span>
                    {c.rescheduledFrom && (
                      <span className="meta-tag meta-type">
                        Reprogramada · antes {formatDate(c.rescheduledFrom.date)} {formatTime(c.rescheduledFrom.time)}
                      </span>
                    )}
                    {c.requestedBy === 'paciente' && !isPatient && <span className="meta-tag meta-type">Solicitada por el paciente</span>}
                  </div>
                </div>

                <div className="consultation-actions">
                  <span className={`consultation-status-pill status-${c.status.toLowerCase()}`}>{c.status}</span>
                  {isDoctor && c.status === 'Pendiente' && (
                    <button className="btn-view-record" type="button" disabled={isSaving}
                      onClick={() => handleStatus(c, 'Confirmada', 'Consulta confirmada. El paciente fue notificado.')}>
                      <FiCheckCircle aria-hidden="true" /> Confirmar
                    </button>
                  )}
                  {isDoctor && c.status === 'Confirmada' && (
                    <button className="btn-view-record" type="button" disabled={isSaving}
                      onClick={() => handleStatus(c, 'Completada', 'Consulta marcada como completada.')}>
                      <FiCheckCircle aria-hidden="true" /> Completar
                    </button>
                  )}
                  {isDoctor && isOpen && (
                    <button className="btn-view-record" type="button" disabled={isSaving}
                      onClick={() => {
                        setRescheduling(c);
                        setRescheduleForm({ date: c.date, time: c.time });
                        setError('');
                      }}>
                      <FiRepeat aria-hidden="true" /> Cambiar día u hora
                    </button>
                  )}
                  {(isDoctor || isPatient) && isOpen && (
                    <button className="btn-view-record is-danger" type="button" disabled={isSaving}
                      onClick={() => handleStatus(c, 'Cancelada', 'Consulta cancelada.')}>
                      <FiX aria-hidden="true" /> Cancelar
                    </button>
                  )}
                  {isDoctor && (
                    <Link to={`/pacientes?q=${encodeURIComponent(c.patient?.name || '')}`} className="btn-view-record">
                      <FiFileText aria-hidden="true" /> Expediente
                    </Link>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>

      {isModalOpen && (
        <div className="consultations-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-consult-title">
          <div className="consultations-modal-panel">
            <div className="consultations-modal-header">
              <h3 id="modal-consult-title">{isPatient ? 'Solicitar consulta' : 'Agendar nueva consulta'}</h3>
              <button className="btn-close-modal" type="button" aria-label="Cerrar modal" onClick={closeModal}>
                <FiX />
              </button>
            </div>
            <form onSubmit={handleCreate} className="consultations-modal-form">
              {isDoctor && (
                <label>
                  Paciente
                  <select required value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })}>
                    <option value="">Selecciona a uno de tus pacientes</option>
                    {patients.map((patient) => (
                      <option key={patient.userId} value={patient.userId}>{patient.name}</option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                {isPatient ? 'Fecha deseada' : 'Fecha de la cita'}
                <input required min={today} type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </label>
              <TimePicker value={form.time} onChange={(time) => setForm({ ...form, time })} />
              <label>
                Tipo de atención
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  {CONSULT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
              </label>
              <label>
                Motivo / notas
                <textarea
                  rows="3"
                  placeholder={isPatient ? 'Cuéntale a tu nutriólogo qué te gustaría revisar...' : 'Detalles de la cita...'}
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                />
              </label>
              {error && <p className="consultations-notice is-error" role="alert"><FiAlertCircle aria-hidden="true" /> {error}</p>}
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={closeModal}>Cancelar</button>
                <button type="submit" className="btn-primary" disabled={isSaving}>
                  {isPatient ? 'Enviar solicitud' : 'Confirmar cita'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {rescheduling && (
        <div className="consultations-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-reschedule-title">
          <div className="consultations-modal-panel">
            <div className="consultations-modal-header">
              <h3 id="modal-reschedule-title">Cambiar día u hora</h3>
              <button className="btn-close-modal" type="button" aria-label="Cerrar modal" onClick={() => setRescheduling(null)}>
                <FiX />
              </button>
            </div>
            <form onSubmit={handleReschedule} className="consultations-modal-form">
              <p className="consultation-reason">
                {rescheduling.patient?.name} · actualmente {formatDate(rescheduling.date)} a las {formatTime(rescheduling.time)}.
                Al guardar, el paciente recibirá una notificación y la cita quedará confirmada.
              </p>
              <label>
                Nueva fecha
                <input required min={today} type="date" value={rescheduleForm.date}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, date: e.target.value })} />
              </label>
              <TimePicker label="Nueva hora" value={rescheduleForm.time}
                onChange={(time) => setRescheduleForm({ ...rescheduleForm, time })} />
              {error && <p className="consultations-notice is-error" role="alert"><FiAlertCircle aria-hidden="true" /> {error}</p>}
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setRescheduling(null)}>Cancelar</button>
                <button type="submit" className="btn-primary" disabled={isSaving}>Guardar cambio</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
