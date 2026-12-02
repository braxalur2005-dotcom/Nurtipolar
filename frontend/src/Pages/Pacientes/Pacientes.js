import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  FiAlertCircle,
  FiArrowUpRight,
  FiCheckCircle,
  FiEdit2,
  FiEye,
  FiBell,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiTrash2,
  FiUsers,
  FiX,
} from 'react-icons/fi';
import {
  createDoctorPatient,
  createSolicitud,
  deleteDoctorPatient,
  getAvailableDoctors,
  getDoctorPatient,
  getDoctorPatients,
  reportLockedPatient,
  updateDoctorPatient,
} from '../../Assets/Components/Login/authStore.js';
import PacientesAdmin from './PacientesAdmin.js';
import './Pacientes.css';

const editableFields = [
  { key: 'motivoPrincipal', label: 'Motivo de consulta', type: 'textarea' },
  { key: 'tipoAtencion', label: 'Tipo de atención', type: 'select', options: ['Primera vez', 'Seguimiento', 'Urgencia', 'Interconsulta'] },
  { key: 'tiempoEvolucion', label: 'Tiempo de evolución' },
  { key: 'cuadroClinico', label: 'Enfermedad / padecimiento actual', type: 'textarea' },
  { key: 'tratamientosPrevios', label: 'Tratamientos previos', type: 'textarea' },
  { key: 'patologiasCronicas', label: 'Enfermedades crónicas', type: 'textarea' },
  { key: 'medicamentosHabituales', label: 'Medicamentos habituales', type: 'textarea' },
  { key: 'conclusionPlan', label: 'Plan y observaciones clínicas', type: 'textarea' },
];

const readOnlyFieldLabels = {
  nombreCompleto: 'Nombre completo',
  fechaNacimiento: 'Fecha de nacimiento',
  edad: 'Edad',
  sexualmenteActivo: 'Sexualmente activo(a)',
  estadoCivil: 'Estado civil',
  ocupacion: 'Ocupación',
  escolaridad: 'Escolaridad',
  residencia: 'Residencia',
  grupoSanguineo: 'Grupo sanguíneo',
  alergias: 'Alergias',
  reaccionAlergica: 'Reacción alérgica',
  medicoReferente: 'Médico referente',
  dolorEVA: 'Escala del dolor',
  diabetesFamiliar: 'Diabetes familiar',
  hipertensionFamiliar: 'Hipertensión familiar',
  cardiopatiasFamiliar: 'Cardiopatías familiares',
  cancerFamiliar: 'Cáncer familiar',
  enfermedadRenalFamiliar: 'Enfermedad renal familiar',
  trastornosPsiquiatricosFamiliar: 'Trastornos psiquiátricos familiares',
  notasHeredofamiliares: 'Antecedentes heredofamiliares',
  cirugiasHospitalizaciones: 'Cirugías y hospitalizaciones',
  traumatismos: 'Traumatismos',
  transfusiones: 'Transfusiones',
  cardiovascular: 'Aparato cardiovascular',
  respiratorio: 'Aparato respiratorio',
  digestivo: 'Aparato digestivo',
  neurologico: 'Sistema nervioso',
};

const emptyCreateForm = {
  name: '',
  email: '',
  phone: '',
  phoneCountryCode: '+52',
  motivoPrincipal: '',
  tipoAtencion: 'Primera vez',
  tiempoEvolucion: '',
  cuadroClinico: '',
  tratamientosPrevios: '',
  patologiasCronicas: '',
  medicamentosHabituales: '',
  conclusionPlan: '',
};

function PacientesMedico() {
  const { user } = useOutletContext();
  const [patients, setPatients] = useState([]);
  // Si se llega desde el buscador de la barra superior, la búsqueda ya viene aplicada (?q=...)
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get('q') || '');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createStep, setCreateStep] = useState(0);
  const [createForm, setCreateForm] = useState(emptyCreateForm);
  const [isCreating, setIsCreating] = useState(false);
  const [activePatient, setActivePatient] = useState(null);
  const [recordData, setRecordData] = useState({});
  const [modalMode, setModalMode] = useState('');
  const [isRecordLoading, setIsRecordLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingPatientId, setDeletingPatientId] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [reassignmentPatient, setReassignmentPatient] = useState(null);
  const [availableDoctors, setAvailableDoctors] = useState([]);
  const [requestedDoctorId, setRequestedDoctorId] = useState('');
  const [reassignmentNotes, setReassignmentNotes] = useState('');
  const [isLoadingDoctors, setIsLoadingDoctors] = useState(false);
  const [isRequestingReassignment, setIsRequestingReassignment] = useState(false);
  const isDoctor = user?.role === 'medico';

  useEffect(() => {
    if (!isDoctor) {
      setIsLoading(false);
      return undefined;
    }
    let isMounted = true;
    getDoctorPatients()
      .then((result) => {
        if (isMounted) setPatients(result);
      })
      .catch((loadError) => {
        if (isMounted) setError(loadError.message || 'No se pudieron cargar los pacientes.');
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [isDoctor]);

  useEffect(() => {
    if (!activePatient && !isCreateOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !isSaving && !isCreating) {
        setActivePatient(null);
        setIsCreateOpen(false);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activePatient, isCreateOpen, isSaving, isCreating]);

  const filteredPatients = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return patients;
    return patients.filter((patient) => (
      [patient.name, patient.email, patient.phone, patient.reason, patient.folio]
        .some((value) => String(value || '').toLocaleLowerCase().includes(query))
    ));
  }, [patients, search]);

  // Llegar desde "Expediente médico" con ?nuevo=1 abre el registro de un paciente nuevo,
  // y con ?abrir=<id> abre directamente el expediente de ese paciente.
  const [deepLinkHandled, setDeepLinkHandled] = useState(false);
  useEffect(() => {
    if (deepLinkHandled || isLoading || !isDoctor) return;
    setDeepLinkHandled(true);
    const params = new URLSearchParams(window.location.search);
    if (params.get('nuevo') === '1') {
      setCreateStep(0);
      setCreateForm(emptyCreateForm);
      setIsCreateOpen(true);
      return;
    }
    const recordId = params.get('abrir');
    const target = recordId && patients.find((patient) => patient.id === recordId);
    if (target) openRecord(target, 'view');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deepLinkHandled, isLoading, isDoctor, patients]);

  async function openRecord(patient, mode) {
    setActivePatient(patient);
    setModalMode(mode);
    setRecordData({});
    setError('');
    setIsRecordLoading(true);
    try {
      const result = await getDoctorPatient(patient.id);
      setRecordData(result.record.data || {});
      setActivePatient(result.patient);
    } catch (requestError) {
      setActivePatient(null);
      setError(requestError.message || 'No se pudo abrir el expediente.');
    } finally {
      setIsRecordLoading(false);
    }
  }

  async function handleCreatePatient(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setIsCreating(true);
    const { name, email, phone, phoneCountryCode, ...clinicalData } = createForm;
    try {
      const result = await createDoctorPatient({
        name,
        email,
        phone,
        phoneCountryCode,
        data: { ...clinicalData, nombreCompleto: name },
      });
      setPatients((currentPatients) => [result.patient, ...currentPatients]);
      setTemporaryPassword(result.temporaryPassword || '');
      setNotice(`Se registró el paciente ${result.patient.name}.`);
      setCreateForm(emptyCreateForm);
      setSearch('');
      setIsCreateOpen(false);
    } catch (requestError) {
      setError(requestError.message || 'No se pudo registrar el paciente.');
    } finally {
      setIsCreating(false);
    }
  }

  function continuePatientRegistration() {
    setError('');
    if (!createForm.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(createForm.email.trim())) {
      setError('Completa el nombre y un correo electrónico válido para continuar.');
      return;
    }
    if (!/^\d{10}$/.test(createForm.phone)) {
      setError('El teléfono debe tener exactamente 10 dígitos.');
      return;
    }
    setCreateStep(1);
  }

  // El nutriólogo no desbloquea cuentas: avisa a administración, que es quien puede hacerlo
  const [reportingPatientId, setReportingPatientId] = useState('');
  const [reportedPatientIds, setReportedPatientIds] = useState([]);

  async function handleReportLock(patient) {
    setError('');
    setNotice('');
    setReportingPatientId(patient.id);
    try {
      await reportLockedPatient(patient.id);
      setReportedPatientIds((current) => [...current, patient.id]);
      setNotice(`Avisaste al administrador y al superusuario que la cuenta de ${patient.name} está bloqueada. Ellos pueden desbloquearla.`);
    } catch (requestError) {
      setError(requestError.message || 'No se pudo enviar el aviso.');
    } finally {
      setReportingPatientId('');
    }
  }

  async function handleSaveChanges(event) {
    event.preventDefault();
    if (!activePatient) return;
    setIsSaving(true);
    setError('');
    try {
      const result = await updateDoctorPatient(activePatient.id, recordData);
      setPatients((currentPatients) => currentPatients.map((patient) => (
        patient.id === result.patient.id ? result.patient : patient
      )));
      setRecordData(result.record.data || {});
      setNotice(`Se actualizaron los datos clínicos de ${result.patient.name}.`);
      setModalMode('view');
    } catch (requestError) {
      setError(requestError.message || 'No se pudieron guardar los cambios.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(patient) {
    if (!window.confirm(`¿Eliminar el expediente clínico de ${patient.name}? La cuenta del paciente se conservará.`)) {
      return;
    }
    setDeletingPatientId(patient.id);
    setError('');
    setNotice('');
    try {
      await deleteDoctorPatient(patient.id);
      setPatients((currentPatients) => currentPatients.filter(({ id }) => id !== patient.id));
      setNotice(`Se eliminó el expediente clínico de ${patient.name}.`);
    } catch (requestError) {
      setError(requestError.message || 'No se pudo eliminar el expediente.');
    } finally {
      setDeletingPatientId('');
    }
  }

  async function openReassignmentRequest(patient) {
    setError('');
    setReassignmentPatient(patient);
    setRequestedDoctorId('');
    setReassignmentNotes('');
    setIsLoadingDoctors(true);
    try {
      const result = await getAvailableDoctors();
      const otherDoctors = result.filter((doctor) => doctor.id !== user.id);
      setAvailableDoctors(otherDoctors);
      setRequestedDoctorId(otherDoctors[0]?.id || '');
    } catch (requestError) {
      setReassignmentPatient(null);
      setError(requestError.message || 'No se pudieron cargar los nutriólogos disponibles.');
    } finally {
      setIsLoadingDoctors(false);
    }
  }

  async function handleReassignmentRequest(event) {
    event.preventDefault();
    if (!reassignmentPatient || !requestedDoctorId) return;
    setError('');
    setNotice('');
    setIsRequestingReassignment(true);
    try {
      await createSolicitud({
        type: 'reasignacion',
        patientId: reassignmentPatient.userId,
        doctorId: requestedDoctorId,
        notes: reassignmentNotes,
      });
      setNotice(`Se envió la solicitud para reasignar a ${reassignmentPatient.name}. Administración revisará el cambio.`);
      setReassignmentPatient(null);
    } catch (requestError) {
      setError(requestError.message || 'No se pudo enviar la solicitud de reasignación.');
    } finally {
      setIsRequestingReassignment(false);
    }
  }

  function renderClinicalField(field, value, onChange, disabled = false) {
    const id = `patient-${field.key}`;
    return (
      <label className="patients-form-field" htmlFor={id} key={field.key}>
        {field.label}
        {field.type === 'select' ? (
          <select
            disabled={disabled}
            id={id}
            onChange={(event) => onChange(field.key, event.target.value)}
            value={value || ''}
          >
            <option value="">Selecciona una opción</option>
            {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        ) : field.type === 'textarea' ? (
          <textarea
            disabled={disabled}
            id={id}
            maxLength={25000}
            onChange={(event) => onChange(field.key, event.target.value)}
            required={field.key === 'motivoPrincipal'}
            rows={4}
            value={value || ''}
          />
        ) : (
          <input
            disabled={disabled}
            id={id}
            onChange={(event) => onChange(field.key, event.target.value)}
            required={field.key === 'motivoPrincipal'}
            value={value || ''}
          />
        )}
      </label>
    );
  }

  if (!isDoctor) {
    return (
      <section className="patients-denied" role="alert">
        <FiAlertCircle aria-hidden="true" />
        <h2>Acceso restringido</h2>
        <p>Este módulo está disponible únicamente para el nutriólogo.</p>
      </section>
    );
  }

  return (
    <div className="patients-page">
      <header className="patients-header">
        <div>
          <p className="patients-eyebrow">CONSULTORIO</p>
          <h2>Pacientes</h2>
          <p>Busca, registra y consulta los expedientes clínicos a tu cargo.</p>
        </div>
        <button className="patients-primary-button" onClick={() => {
          setCreateStep(0);
          setError('');
          setCreateForm(emptyCreateForm);
          setIsCreateOpen(true);
        }} type="button">
          <FiPlus aria-hidden="true" /> Nuevo paciente
        </button>
      </header>

      <section className="patients-toolbar" aria-label="Buscar pacientes">
        <label className="patients-search">
          <FiSearch aria-hidden="true" />
          <input
            aria-label="Buscar pacientes"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por nombre, correo, teléfono, motivo o folio…"
            type="search"
            value={search}
          />
        </label>
        <span><FiUsers aria-hidden="true" /> {patients.length} pacientes</span>
      </section>

      {temporaryPassword && (
        <p className="patients-notice" role="status">
          Contraseña temporal para el acceso del paciente: <code>{temporaryPassword}</code>
          <button aria-label="Cerrar aviso" onClick={() => setTemporaryPassword('')} type="button"><FiX /></button>
        </p>
      )}
      {(notice || (error && !isCreateOpen && !activePatient)) && (
        <p className={`patients-feedback${error ? ' is-error' : ''}`} role={error ? 'alert' : 'status'}>
          {error || notice}
        </p>
      )}

      <section className="patients-table-card" aria-label="Directorio de pacientes">
        {isLoading ? (
          <p className="patients-empty">Cargando pacientes…</p>
        ) : filteredPatients.length === 0 ? (
          <p className="patients-empty">
            {search ? 'No se encontraron pacientes con esa búsqueda.' : 'Aún no tienes pacientes registrados.'}
          </p>
        ) : (
          <div className="patients-table-scroll">
            <table className="patients-table">
              <thead>
                <tr>
                  <th scope="col">No.</th>
                  <th scope="col">Paciente</th>
                  <th scope="col">Teléfono</th>
                  <th scope="col">Motivo de consulta</th>
                  <th scope="col">Folio</th>
                  <th scope="col"><span className="patients-visually-hidden">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {filteredPatients.map((patient, index) => (
                  <tr key={patient.id}>
                    <td>{String(index + 1).padStart(2, '0')}</td>
                    <td>
                      <strong>{patient.name}</strong>
                      <span>{patient.email}</span>
                      {patient.loginLocked && (
                        <>
                          <span className="patients-locked-badge">Cuenta bloqueada por intentos fallidos</span>
                          <span className="patients-locked-help">
                            Solo el administrador o el superusuario pueden desbloquearla: avísales con el botón de la campana.
                          </span>
                        </>
                      )}
                      {(patient.blockedCount > 0 || patient.unblockedCount > 0) && (
                        <span className="patients-lock-counter" title="Veces que se bloqueó y desbloqueó la cuenta">
                          Bloqueos: {patient.blockedCount || 0} · Desbloqueos: {patient.unblockedCount || 0}
                        </span>
                      )}
                    </td>
                    <td>{patient.phone || '—'}</td>
                    <td className="patients-reason">{patient.reason || 'Sin motivo registrado'}</td>
                    <td><span className="patients-folio">{patient.folio}</span></td>
                    <td>
                      <div className="patients-row-actions">
                        {patient.loginLocked && (
                          <button
                            aria-label={`Avisar al administrador que la cuenta de ${patient.name} está bloqueada`}
                            className="is-unlock"
                            disabled={reportingPatientId === patient.id || reportedPatientIds.includes(patient.id)}
                            onClick={() => handleReportLock(patient)}
                            title={reportedPatientIds.includes(patient.id) ? 'Aviso enviado' : 'Avisar al administrador que esta cuenta está bloqueada'}
                            type="button"
                          ><FiBell aria-hidden="true" /></button>
                        )}
                        <button
                          aria-label={`Solicitar reasignación de ${patient.name}`}
                          onClick={() => openReassignmentRequest(patient)}
                          title="Solicitar reasignación"
                          type="button"
                        ><FiRefreshCw aria-hidden="true" /></button>
                        <button
                          aria-label={`Ver expediente de ${patient.name}`}
                          onClick={() => openRecord(patient, 'view')}
                          title="Ver expediente"
                          type="button"
                        ><FiEye aria-hidden="true" /></button>
                        <button
                          aria-label={`Editar expediente de ${patient.name}`}
                          onClick={() => openRecord(patient, 'edit')}
                          title="Editar información clínica"
                          type="button"
                        ><FiEdit2 aria-hidden="true" /></button>
                        <button
                          aria-label={`Eliminar expediente de ${patient.name}`}
                          className="is-delete"
                          disabled={deletingPatientId === patient.id}
                          onClick={() => handleDelete(patient)}
                          title="Eliminar expediente"
                          type="button"
                        ><FiTrash2 aria-hidden="true" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reassignmentPatient && (
          <div className="patients-modal-backdrop is-reassignment" role="dialog" aria-modal="true" aria-labelledby="reassignment-title">
            <section className="patients-modal patients-reassignment-modal">
              <button
                aria-label="Cerrar ventana"
                className="patients-modal-close"
                disabled={isRequestingReassignment}
                onClick={() => setReassignmentPatient(null)}
                type="button"
              ><FiX aria-hidden="true" /></button>
              <div className="patients-modal-content">
                <header className="patients-modal-header">
                  <p className="patients-eyebrow">SOLICITUD A ADMINISTRACIÓN</p>
                  <h2 id="reassignment-title">Solicitar reasignación</h2>
                  <p>Indica el nutriólogo propuesto para {reassignmentPatient.name}. El cambio requiere aprobación.</p>
                </header>
                <form className="patients-reassignment-form" onSubmit={handleReassignmentRequest}>
                  <label>
                    Nutriólogo propuesto
                    <select
                      disabled={isLoadingDoctors || isRequestingReassignment}
                      required
                      value={requestedDoctorId}
                      onChange={(event) => setRequestedDoctorId(event.target.value)}
                    >
                      <option value="">Selecciona un nutriólogo</option>
                      {availableDoctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}
                    </select>
                  </label>
                  {availableDoctors.length === 0 && (
                    <p className="patients-feedback" role="status">No hay otros nutriólogos activos disponibles para recibir la solicitud.</p>
                  )}
                  <label>
                    Motivo (opcional)
                    <textarea
                      disabled={isRequestingReassignment}
                      maxLength={600}
                      rows={4}
                      value={reassignmentNotes}
                      onChange={(event) => setReassignmentNotes(event.target.value)}
                    />
                  </label>
                  {error && <p className="patients-feedback is-error" role="alert">{error}</p>}
                  <div className="patients-reassignment-actions">
                    <button disabled={isRequestingReassignment} onClick={() => setReassignmentPatient(null)} type="button">Cancelar</button>
                    <button disabled={isLoadingDoctors || isRequestingReassignment || !requestedDoctorId} type="submit">
                      {isRequestingReassignment ? 'Enviando…' : 'Enviar solicitud'}
                    </button>
                  </div>
                </form>
              </div>
            </section>
          </div>
        )}
      </section>

      {(isCreateOpen || activePatient) && (
        <div
          className="patients-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSaving && !isCreating) {
              setActivePatient(null);
              setIsCreateOpen(false);
            }
          }}
        >
          <section aria-labelledby="patients-modal-title" aria-modal="true" className="patients-modal" role="dialog">
            <button
              aria-label="Cerrar ventana"
              className="patients-modal-close"
              disabled={isSaving || isCreating}
              onClick={() => {
                setActivePatient(null);
                setIsCreateOpen(false);
              }}
              type="button"
            ><FiX aria-hidden="true" /></button>
            <div className="patients-modal-content">
              {isCreateOpen ? (
                <>
                  <header className="patients-modal-header">
                    <p className="patients-eyebrow">REGISTRO CLÍNICO</p>
                    <h2 id="patients-modal-title">Nuevo paciente</h2>
                    <p>Registra sus datos y completa la información inicial del expediente.</p>
                  </header>
                  <nav className="patient-create-steps" aria-label="Pasos para registrar paciente">
                    {[['01', 'Datos del paciente'], ['02', 'Motivo y evaluación']].map(([number, label], index) => (
                      <div className={`patient-create-step${createStep === index ? ' is-active' : ''}${createStep > index ? ' is-complete' : ''}`} key={label}>
                        <span>{createStep > index ? <FiCheckCircle aria-hidden="true" /> : number}</span>
                        <strong>{label}</strong>
                      </div>
                    ))}
                  </nav>
                  <div className="patient-create-progress" aria-label={`Paso ${createStep + 1} de 2`}>
                    <span style={{ width: `${(createStep + 1) * 50}%` }} />
                  </div>
                  <form onSubmit={handleCreatePatient}>
                    {createStep === 0 ? (
                    <>
                    <section className="patient-create-step-panel">
                    <div className="patient-create-step-intro">
                      <span>1</span>
                      <div><h3>Datos de contacto</h3><p>Se usarán para crear la cuenta y contactar al paciente.</p></div>
                    </div>
                    <div className="patients-form-grid patients-identity-grid">
                      <label className="patients-form-field">
                        Nombre completo
                        <input
                          autoComplete="name"
                          maxLength={80}
                          onChange={(event) => setCreateForm({ ...createForm, name: event.target.value })}
                          required
                          value={createForm.name}
                        />
                      </label>
                      <label className="patients-form-field">
                        Correo electrónico (acceso a la cuenta)
                        <input
                          autoComplete="email"
                          onChange={(event) => setCreateForm({ ...createForm, email: event.target.value })}
                          required
                          type="email"
                          value={createForm.email}
                        />
                      </label>
                      <div className="patients-form-field patient-phone-field">
                        <span>Número telefónico</span>
                        <div className="patient-phone-input">
                          <select
                            aria-label="Región telefónica"
                            onChange={(event) => setCreateForm({ ...createForm, phoneCountryCode: event.target.value })}
                            value={createForm.phoneCountryCode}
                          >
                            <option value="+52">MX +52</option>
                            <option value="+1">US/CA +1</option>
                            <option value="+34">ES +34</option>
                            <option value="+57">CO +57</option>
                            <option value="+54">AR +54</option>
                            <option value="+56">CL +56</option>
                            <option value="+51">PE +51</option>
                            <option value="+593">EC +593</option>
                            <option value="+502">GT +502</option>
                            <option value="+503">SV +503</option>
                            <option value="+504">HN +504</option>
                            <option value="+505">NI +505</option>
                            <option value="+506">CR +506</option>
                            <option value="+507">PA +507</option>
                            <option value="+598">UY +598</option>
                            <option value="+55">BR +55</option>
                          </select>
                          <input
                            aria-label="Número telefónico"
                            autoComplete="tel-national"
                            inputMode="numeric"
                            maxLength={10}
                            onBeforeInput={(event) => {
                              if (event.data && (/\D/.test(event.data) || createForm.phone.length >= 10)) event.preventDefault();
                            }}
                            onChange={(event) => setCreateForm({
                              ...createForm,
                              phone: event.target.value.replace(/\D/g, '').slice(0, 10),
                            })}
                            pattern="[0-9]{10}"
                            placeholder="10 dígitos"
                            required
                            type="tel"
                            value={createForm.phone}
                          />
                        </div>
                        <small>Selecciona el país y escribe 10 dígitos.</small>
                      </div>
                    </div>
                    </section>
                    {error && <p className="patients-feedback is-error" role="alert">{error}</p>}
                    <footer className="patients-modal-footer">
                      <span>Paso 1 de 2 · Identificación y contacto</span>
                      <button className="patients-primary-button" onClick={continuePatientRegistration} type="button">
                        Continuar <FiArrowUpRight aria-hidden="true" />
                      </button>
                    </footer>
                    </>
                    ) : (
                    <>
                    <section className="patient-create-step-panel">
                    <div className="patient-create-step-intro">
                      <span>2</span>
                      <div><h3>Motivo y evaluación inicial</h3><p>Esta información ayudará a iniciar el expediente clínico.</p></div>
                    </div>
                    <div className="patients-form-grid">
                      {editableFields.map((field) => renderClinicalField(
                        field,
                        createForm[field.key],
                        (key, value) => setCreateForm({ ...createForm, [key]: value }),
                      ))}
                    </div>
                    </section>
                    {error && <p className="patients-feedback is-error" role="alert">{error}</p>}
                    <footer className="patients-modal-footer">
                      <span>Se crea una cuenta con contraseña temporal que el paciente deberá cambiar.</span>
                      <button className="patients-secondary-button" onClick={() => {
                        setError('');
                        setCreateStep(0);
                      }} type="button">
                        Regresar
                      </button>
                      <button className="patients-primary-button" disabled={isCreating} type="submit">
                        <FiPlus aria-hidden="true" /> {isCreating ? 'Registrando…' : 'Registrar paciente'}
                      </button>
                    </footer>
                    </>
                    )}

                  </form>
                </>
              ) : (
                <>
                  <header className="patients-modal-header">
                    <p className="patients-eyebrow">{modalMode === 'edit' ? 'EDICIÓN CLÍNICA' : 'EXPEDIENTE CLÍNICO'}</p>
                    <h2 id="patients-modal-title">{activePatient?.name}</h2>
                    <p>{activePatient?.email} · {activePatient?.phone || 'Sin teléfono'} · Folio {activePatient?.folio}</p>
                    <span className="patients-identity-locked">Los datos de identidad no se pueden modificar desde esta vista.</span>
                  </header>
                  {isRecordLoading ? (
                    <p className="patients-empty" role="status">Cargando expediente…</p>
                  ) : modalMode === 'edit' ? (
                    <form onSubmit={handleSaveChanges}>
                      <div className="patients-form-grid">
                        {editableFields.map((field) => renderClinicalField(
                          field,
                          recordData[field.key],
                          (key, value) => setRecordData((currentData) => ({ ...currentData, [key]: value })),
                        ))}
                      </div>
                      {error && <p className="patients-feedback is-error" role="alert">{error}</p>}
                      <footer className="patients-modal-footer">
                        <button className="patients-secondary-button" onClick={() => setModalMode('view')} type="button">
                          Cancelar
                        </button>
                        <button className="patients-primary-button" disabled={isSaving} type="submit">
                          {isSaving ? 'Guardando…' : 'Guardar cambios'}
                        </button>
                      </footer>
                    </form>
                  ) : (
                    <>
                      <dl className="patients-record-data">
                        {Object.entries(recordData)
                          .filter(([, value]) => value !== '')
                          .map(([key, value]) => (
                            <div key={key}>
                              <dt>{readOnlyFieldLabels[key] || editableFields.find((field) => field.key === key)?.label || key}</dt>
                              <dd>{value}</dd>
                            </div>
                          ))}
                      </dl>
                      {Object.values(recordData).every((value) => value === '') && (
                        <p className="patients-empty">El expediente todavía no contiene información clínica.</p>
                      )}
                      <footer className="patients-modal-footer">
                        <span>Última actualización: {activePatient?.updatedAt ? new Date(activePatient.updatedAt).toLocaleString() : '—'}</span>
                        <button className="patients-primary-button" onClick={() => setModalMode('edit')} type="button">
                          <FiEdit2 aria-hidden="true" /> Editar datos clínicos
                        </button>
                      </footer>
                    </>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function Pacientes() {
  const { user } = useOutletContext();
  if (user?.role === 'administrador' || user?.role === 'superusuario') return <PacientesAdmin />;
  return <PacientesMedico />;
}

export default Pacientes;
