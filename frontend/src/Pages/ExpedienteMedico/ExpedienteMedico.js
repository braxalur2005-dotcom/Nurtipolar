import { useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  FiActivity,
  FiAlertCircle,
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiEye,
  FiFileText,
  FiHeart,
  FiLock,
  FiSave,
  FiX,
} from 'react-icons/fi';
import {
  assignMedicalRecordDoctor,
  getAdminMedicalRecords,
  getMedicalRecord,
  saveMedicalRecord,
} from '../../Assets/Components/Login/authStore.js';
import ExpedienteMedicoDoctor from './ExpedienteMedicoDoctor.js';
import InfoTip from './InfoTip.js';
import { FIELD_HELP } from './fieldHelp.js';
import './ExpedienteMedico.css';

const MAX_FIELD_WORDS = 500;
const MAX_FIELD_CHARACTERS = 25000;

function countWords(value) {
  const trimmedValue = value.trim();
  return trimmedValue ? trimmedValue.split(/\s+/).length : 0;
}

const stages = [
  {
    title: 'Ficha de Identificación',
    description: 'Datos personales y parámetros clínicos críticos.',
    fields: [
      { key: 'nombreCompleto', label: 'Nombre completo del paciente', required: true },
      { key: 'fechaNacimiento', label: 'Fecha de nacimiento', type: 'date' },
      { key: 'edad', label: 'Edad cumplida (años)', type: 'number', min: 0, max: 120 },
      {
        key: 'sexualmenteActivo',
        label: '¿Eres sexualmente activo(a)?',
        type: 'radio',
        options: ['Sí', 'No'],
        adultOnly: true,
      },
      {
        key: 'estadoCivil',
        label: 'Estado civil',
        type: 'select',
        options: ['Soltero(a)', 'Casado(a)', 'Unión libre', 'Divorciado(a)', 'Viudo(a)', 'Otro'],
      },
      { key: 'ocupacion', label: 'Ocupación / actividad actual' },
      {
        key: 'escolaridad',
        label: 'Nivel máximo de escolaridad',
        type: 'select',
        options: ['Sin escolaridad', 'Primaria', 'Secundaria', 'Bachillerato', 'Licenciatura', 'Posgrado'],
      },
      { key: 'residencia', label: 'Lugar de residencia actual' },
      {
        key: 'grupoSanguineo',
        label: 'Grupo sanguíneo y factor Rh',
        type: 'select',
        options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'No lo sé'],
      },
      {
        key: 'alergias',
        label: 'Alergias conocidas',
        type: 'radio',
        options: ['Sí', 'No', 'No lo sé'],
      },
      { key: 'reaccionAlergica', label: 'Especificación de reacción alérgica', type: 'textarea' },
    ],
  },
  {
    title: 'Motivo de Consulta',
    description: 'Registra el síntoma principal y el tipo de atención requerida.',
    fields: [
      { key: 'motivoPrincipal', label: 'Motivo primario de consulta', type: 'textarea', required: true },
      {
        key: 'tipoAtencion',
        label: 'Tipo o carácter de atención',
        type: 'select',
        options: ['Primera vez', 'Seguimiento', 'Urgencia', 'Interconsulta'],
      },
      { key: 'tiempoEvolucion', label: 'Tiempo de evolución aproximado' },
      { key: 'medicoReferente', label: 'Derivación previa o médico referente' },
    ],
  },
  {
    title: 'Padecimientos Actuales',
    description: 'Describe el cuadro actual, su evolución y tratamientos previos.',
    fields: [
      { key: 'cuadroClinico', label: 'Narrativa cronológica del padecimiento', type: 'textarea', required: true },
      { key: 'dolorEVA', label: 'Escala del dolor / intensidad (EVA 1 a 10)', type: 'number', min: 1, max: 10 },
      { key: 'tratamientosPrevios', label: 'Medicamentos o tratamientos previos empleados', type: 'textarea' },
    ],
  },
  {
    title: 'Antecedentes Heredofamiliares',
    description: 'Registra antecedentes relevantes de familiares del paciente.',
    fields: [
      ...[
        ['diabetesFamiliar', 'Diabetes mellitus'],
        ['hipertensionFamiliar', 'Hipertensión arterial'],
        ['cardiopatiasFamiliar', 'Cardiopatías isquémicas'],
        ['cancerFamiliar', 'Neoplasias / cáncer'],
        ['enfermedadRenalFamiliar', 'Enfermedades renales'],
        ['trastornosPsiquiatricosFamiliar', 'Trastornos psiquiátricos'],
      ].map(([key, label]) => ({ key, label, type: 'radio', options: ['Sí', 'No', 'No lo sé'] })),
      { key: 'notasHeredofamiliares', label: 'Detalle de parentesco y notas adicionales', type: 'textarea' },
    ],
  },
  {
    title: 'Antecedentes Personales Patológicos',
    description: 'Historial médico, quirúrgico y medicamentos habituales.',
    fields: [
      { key: 'patologiasCronicas', label: 'Enfermedades crónico-degenerativas', type: 'textarea' },
      { key: 'cirugiasHospitalizaciones', label: 'Cirugías y hospitalizaciones previas', type: 'textarea' },
      { key: 'traumatismos', label: 'Traumatismos / fracturas', type: 'textarea' },
      { key: 'transfusiones', label: 'Transfusiones sanguíneas', type: 'textarea' },
      { key: 'medicamentosHabituales', label: 'Medicamentos habituales', type: 'textarea' },
    ],
  },
  {
    title: 'Interrogatorio por Apartados',
    description: 'Revisión de aparatos y sistemas e impresión diagnóstica.',
    fields: [
      { key: 'cardiovascular', label: 'Aparato cardiovascular', type: 'textarea' },
      { key: 'respiratorio', label: 'Aparato respiratorio', type: 'textarea' },
      { key: 'digestivo', label: 'Aparato digestivo', type: 'textarea' },
      { key: 'neurologico', label: 'Sistema nervioso / estado mental', type: 'textarea' },
      { key: 'conclusionPlan', label: 'Impresión diagnóstica preliminar / plan', type: 'textarea' },
    ],
  },
];

const emptyData = Object.fromEntries(
  stages.flatMap((stage) => stage.fields.map(({ key }) => [key, ''])),
);
const fieldLabels = Object.fromEntries(
  stages.flatMap((stage) => stage.fields.map(({ key, label }) => [key, label])),
);

function ExpedienteMedicoPersonal() {
  const { user, onRequireLogin } = useOutletContext();
  const userId = user?.id;
  // Vista administrativa: superusuario y administrador ven el listado de nutriólogos y pacientes
  const isSuperuser = ['superusuario', 'administrador'].includes(user?.role);
  const [folio, setFolio] = useState('');
  const [completedAt, setCompletedAt] = useState(null);
  const [data, setData] = useState(emptyData);
  const [currentStage, setCurrentStage] = useState(0);
  const [isLoading, setIsLoading] = useState(Boolean(userId));
  const [isHydrated, setIsHydrated] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [error, setError] = useState('');
  const [adminPatients, setAdminPatients] = useState([]);
  const [adminDoctors, setAdminDoctors] = useState([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [openPatientId, setOpenPatientId] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [assigningDoctor, setAssigningDoctor] = useState(false);
  const selectedDoctor = adminDoctors.find((doctor) => doctor.id === selectedDoctorId);
  const selectedDoctorPatients = adminPatients.filter(({ record }) => (
    record?.assignedDoctor?.id === selectedDoctorId
  ));
  const saveQueue = useRef(Promise.resolve());
  const activeUserId = useRef(userId);
  activeUserId.current = userId;

  useEffect(() => {
    if (!isSuperuser) return undefined;
    let isMounted = true;
    setAdminLoading(true);
    setAdminError('');
    getAdminMedicalRecords()
      .then(({ patients, doctors }) => {
        if (!isMounted) return;
        setAdminPatients(patients.filter(({ user: patient }) => patient.role === 'usuario'));
        setAdminDoctors(doctors);
        setSelectedDoctorId('');
      })
      .catch((loadError) => {
        if (isMounted) setAdminError(loadError.message || 'No se pudieron cargar los expedientes.');
      })
      .finally(() => {
        if (isMounted) setAdminLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [isSuperuser]);

  useEffect(() => {
    if (!openPatientId) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpenPatientId('');
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPatientId]);

  useEffect(() => {
    let isMounted = true;
    setError('');
    setFolio('');
    setCompletedAt(null);
    setData(emptyData);
    setIsHydrated(false);

    if (!userId || isSuperuser) {
      setIsLoading(false);
      setSaveStatus('idle');
      return () => {
        isMounted = false;
      };
    }

    setIsLoading(true);
    getMedicalRecord().then(({ record: loadedRecord }) => {
      if (!isMounted) return;
      setFolio(loadedRecord.folio);
      setCompletedAt(loadedRecord.completedAt);
      const loadedData = { ...emptyData, ...loadedRecord.data };
      if (loadedData.alergias !== 'Sí') loadedData.reaccionAlergica = '';
      setData(loadedData);
      setIsHydrated(true);
    }).catch((loadError) => {
      if (isMounted) setError(loadError.message || 'No se pudo cargar el expediente.');
    }).finally(() => {
      if (isMounted) setIsLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [isSuperuser, user, userId]);

  useEffect(() => {
    if (!userId || !folio || !isHydrated) return undefined;
    const timer = setTimeout(() => {
      setSaveStatus('saving');
      setError('');
      saveQueue.current = saveQueue.current.then(async () => {
        if (activeUserId.current !== userId) return null;
        const result = await saveMedicalRecord({ data });
        return activeUserId.current === userId ? result : null;
      }).then((result) => {
        if (!result) return;
        setFolio(result.record.folio);
        setCompletedAt(result.record.completedAt);
        setSaveStatus('saved');
      }).catch((saveError) => {
        if (activeUserId.current !== userId) return;
        setSaveStatus('error');
        setError(saveError.message || 'No se pudo guardar el expediente.');
      });
    }, 650);
    return () => clearTimeout(timer);
  }, [data, folio, isHydrated, userId]);

  function updateField(key, value) {
    setData((currentData) => ({
      ...currentData,
      [key]: value,
      ...(key === 'edad' && Number(value) < 18 ? { sexualmenteActivo: '' } : {}),
      ...(key === 'alergias' && value !== 'Sí' ? { reaccionAlergica: '' } : {}),
    }));
    setSaveStatus('pending');
  }

  function goToStage(stageIndex) {
    if (
      currentStage === 0
      && stageIndex > 0
      && !data.nombreCompleto.trim()
    ) {
      setError('Escribe el nombre completo del paciente antes de continuar.');
      document.getElementById('medical-nombreCompleto')?.focus();
      return;
    }
    setError('');
    setCurrentStage(stageIndex);
  }

  async function completeRecord() {
    if (!data.nombreCompleto.trim()) {
      setError('Escribe el nombre completo del paciente antes de finalizar.');
      setCurrentStage(0);
      document.getElementById('medical-nombreCompleto')?.focus();
      return;
    }
    setSaveStatus('saving');
    setError('');
    try {
      await saveQueue.current;
      if (activeUserId.current !== userId) return;
      const { record: savedRecord } = await saveMedicalRecord({ data, completed: true });
      setFolio(savedRecord.folio);
      setCompletedAt(savedRecord.completedAt);
      setSaveStatus('saved');
    } catch (saveError) {
      if (activeUserId.current !== userId) return;
      setSaveStatus('error');
      setError(saveError.message || 'No se pudo finalizar el expediente.');
    }
  }

  async function handleDoctorAssignment(event) {
    const doctorId = event.target.value || null;
    const patientToUpdate = adminPatients.find(({ user: patient }) => patient.id === openPatientId);
    if (!patientToUpdate?.record) return;
    setAssigningDoctor(true);
    setAdminError('');
    try {
      const updatedRecord = await assignMedicalRecordDoctor(patientToUpdate.record.id, doctorId);
      setAdminPatients((currentPatients) => currentPatients.map((patient) => (
        patient.user.id === openPatientId
          ? { ...patient, record: updatedRecord }
          : patient
      )));
    } catch (assignmentError) {
      setAdminError(assignmentError.message || 'No se pudo asignar el nutriólogo.');
    } finally {
      setAssigningDoctor(false);
    }
  }

  function renderField(field) {
    if (field.adultOnly && Number(data.edad) < 18) return null;
    if (field.key === 'reaccionAlergica' && data.alergias !== 'Sí') return null;
    const isWordLimited = !field.type || field.type === 'textarea';
    const id = `medical-${field.key}`;
    const commonProps = {
      id,
      name: field.key,
      value: data[field.key],
      onChange: (event) => {
        const { value } = event.target;
        if (isWordLimited && countWords(value) > MAX_FIELD_WORDS) return;
        updateField(field.key, value);
      },
      maxLength: isWordLimited ? MAX_FIELD_CHARACTERS : 2500,
    };

    return (
      <div className={`medical-field${field.type === 'textarea' ? ' medical-field-wide' : ''}`} key={field.key}>
        <InfoTip title={field.label} text={FIELD_HELP[field.key]} />
        <label htmlFor={id}>
          {field.label}
          {field.required && <span className="medical-required" aria-label="obligatorio"> *</span>}
        </label>
        {field.type === 'radio' ? (
          <div className="medical-choice-group" role="group" aria-label={field.label}>
            {field.options.map((option) => (
              <button
                className={`medical-choice${data[field.key] === option ? ' is-selected' : ''}`}
                type="button"
                key={option}
                aria-pressed={data[field.key] === option}
                onClick={() => updateField(field.key, data[field.key] === option ? '' : option)}
              >
                {option}
              </button>
            ))}
          </div>
        ) : field.type === 'select' ? (
          <select {...commonProps}>
            <option value="">Selecciona una opción</option>
            {field.options.map((option) => <option value={option} key={option}>{option}</option>)}
          </select>
        ) : field.type === 'textarea' ? (
          <textarea {...commonProps} rows={4} placeholder="Escribe aquí..." />
        ) : (
          <input
            {...commonProps}
            type={field.type || 'text'}
            min={field.min}
            max={field.max}
            placeholder={field.type === 'number' ? '—' : 'Escribe aquí'}
          />
        )}
        {isWordLimited && (
          <span
            className="medical-word-counter"
            aria-label={`${Math.max(0, MAX_FIELD_WORDS - countWords(data[field.key]))} palabras disponibles de ${MAX_FIELD_WORDS}`}
          >
            {Math.max(0, MAX_FIELD_WORDS - countWords(data[field.key]))}/{MAX_FIELD_WORDS}
          </span>
        )}
      </div>
    );
  }

  const stage = stages[currentStage];

  if (!user) {
    return (
      <section className="medical-access-card">
        <div className="medical-access-icon"><FiLock aria-hidden="true" /></div>
        <p className="medical-eyebrow">INFORMACIÓN PRIVADA</p>
        <h2>Inicia sesión para abrir tu expediente médico</h2>
        <p>Tu información clínica se guarda de forma privada en tu cuenta y solo podrás consultarla al iniciar sesión.</p>
        <button className="medical-primary-button" type="button" onClick={onRequireLogin}>
          Iniciar sesión o registrarme
        </button>
      </section>
    );
  }

  if (isSuperuser) {
    const openPatient = adminPatients.find(({ user: patient }) => patient.id === openPatientId);
    const openRecord = openPatient?.record;
    const recordData = openRecord?.data || {};
    return (
      <div className="medical-page medical-admin-page">
        <header className="medical-admin-header">
          <div>
            <p className="medical-eyebrow">VISTA ADMINISTRATIVA</p>
            <h2>Expedientes médicos</h2>
            <p>Consulta los expedientes de las cuentas y revisa o asigna su nutriólogo tratante.</p>
          </div>
          <strong>{adminPatients.filter(({ record }) => record).length} expedientes</strong>
        </header>
        {adminError && <p className="medical-error" role="alert">{adminError}</p>}
        {adminLoading ? (
          <div className="medical-loading" role="status">Cargando expedientes…</div>
        ) : (
          <>
            <section className="medical-admin-directory" aria-label="Nutriólogos">
              <div className="medical-admin-section-heading">
                <h3>Nutriólogos</h3>
                <span>Selecciona un nutriólogo para consultar sus pacientes asignados.</span>
              </div>
              {adminDoctors.length === 0 ? (
                <p className="medical-admin-empty">No hay nutriólogos registrados.</p>
              ) : (
                <div className="medical-admin-doctor-list">
                  {adminDoctors.map((doctor) => {
                    const patientCount = adminPatients.filter(({ record }) => (
                      record?.assignedDoctor?.id === doctor.id
                    )).length;
                    const isSelected = selectedDoctorId === doctor.id;
                    return (
                      <button
                        aria-expanded={isSelected}
                        className={`medical-admin-doctor-card${isSelected ? ' is-selected' : ''}`}
                        key={doctor.id}
                        onClick={() => setSelectedDoctorId(isSelected ? '' : doctor.id)}
                        type="button"
                      >
                        <span className="medical-admin-doctor-card-info">
                          <strong>{doctor.name}</strong>
                          <span>{doctor.email}</span>
                          <small>{patientCount} {patientCount === 1 ? 'paciente asignado' : 'pacientes asignados'}</small>
                        </span>
                        <FiChevronRight aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
            {selectedDoctor && (
              <section className="medical-admin-doctor-patients" aria-label={`Pacientes de ${selectedDoctor.name}`}>
                <div className="medical-admin-section-heading">
                  <h3>Pacientes de {selectedDoctor.name}</h3>
                  <span>{selectedDoctorPatients.length} {selectedDoctorPatients.length === 1 ? 'paciente' : 'pacientes'}</span>
                </div>
                {selectedDoctorPatients.length === 0 ? (
                  <p className="medical-admin-empty">Este nutriólogo aún no tiene pacientes asignados.</p>
                ) : (
                  <div className="medical-admin-patient-list">
                    {selectedDoctorPatients.map(({ user: patient, record: patientRecord }) => (
                      <article className="medical-admin-patient" key={patient.id}>
                        <div className="medical-admin-patient-info">
                          <strong>{patient.name}</strong>
                          <span>{patient.email}</span>
                          <small>Folio {patientRecord.folio}</small>
                        </div>
                        <button
                          aria-label={`Abrir expediente de ${patient.name}`}
                          className="medical-admin-open-record"
                          onClick={() => setOpenPatientId(patient.id)}
                          title="Abrir expediente"
                          type="button"
                        >
                          <FiEye aria-hidden="true" />
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}
            <section className="medical-admin-directory" aria-label="Expedientes de pacientes">
              <div className="medical-admin-section-heading">
                <h3>Pacientes</h3>
                <span>Consulta expedientes y asigna su nutriólogo tratante.</span>
              </div>
              {adminPatients.length === 0 ? (
                <p className="medical-admin-empty">No hay pacientes para mostrar.</p>
              ) : (
                <div className="medical-admin-patient-list">
                  {adminPatients.map(({ user: patient, record: patientRecord }) => (
                    <article className="medical-admin-patient" key={patient.id}>
                      <div className="medical-admin-patient-info">
                        <strong>{patient.name}</strong>
                        <span>{patient.email}</span>
                        <small>
                          Nutriólogo asignado: {patientRecord?.assignedDoctor?.name || 'Sin asignar'}
                          {' · '}
                          {patientRecord ? `Folio ${patientRecord.folio}` : 'Sin expediente iniciado'}
                        </small>
                      </div>
                      <button
                        aria-label={`Abrir expediente de ${patient.name}`}
                        className="medical-admin-open-record"
                        disabled={!patientRecord}
                        onClick={() => setOpenPatientId(patient.id)}
                        title={patientRecord ? 'Abrir expediente' : 'Sin expediente iniciado'}
                        type="button"
                      >
                        <FiEye aria-hidden="true" />
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
        {openPatient && openRecord && (
          <div
            className="medical-admin-modal-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setOpenPatientId('');
            }}
          >
            <section
              aria-labelledby="medical-admin-modal-title"
              aria-modal="true"
              className="medical-admin-modal"
              role="dialog"
            >
              <button
                aria-label="Cerrar expediente"
                className="medical-admin-modal-close"
                onClick={() => setOpenPatientId('')}
                type="button"
              >
                <FiX aria-hidden="true" />
              </button>
              <div className="medical-admin-modal-content">
                <div className="medical-admin-detail-heading">
                  <div>
                    <p className="medical-eyebrow">EXPEDIENTE DEL PACIENTE</p>
                    <h3 id="medical-admin-modal-title">{openPatient.user.name}</h3>
                    <p>{openPatient.user.email}</p>
                  </div>
                  <strong>Folio {openRecord.folio}</strong>
                </div>
                <label className="medical-admin-doctor">
                  Nutriólogo tratante
                  <select
                    disabled={assigningDoctor}
                    onChange={handleDoctorAssignment}
                    value={openRecord.assignedDoctor?.id || ''}
                  >
                    <option value="">Sin nutriólogo asignado</option>
                    {adminDoctors.map((doctor) => (
                      <option disabled={!doctor.isActive} key={doctor.id} value={doctor.id}>
                        {doctor.name} · {doctor.email}{doctor.isActive ? '' : ' (bloqueado)'}
                      </option>
                    ))}
                  </select>
                </label>
                <dl className="medical-admin-data">
                  {Object.entries(recordData)
                    .filter(([, value]) => value !== '')
                    .map(([key, value]) => (
                      <div key={key}>
                        <dt>{fieldLabels[key] || key}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                </dl>
                {Object.values(recordData).every((value) => value === '') && (
                  <p className="medical-admin-empty">El expediente está creado, pero aún no contiene información.</p>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="medical-page">
      <header className="medical-header">
        <div className="medical-title">
          <div className="medical-title-icon"><FiHeart aria-hidden="true" /></div>
          <div>
            <p className="medical-eyebrow">EXPEDIENTE CLÍNICO DIGITAL</p>
            <h2>Expediente médico</h2>
            <p>Completa las seis etapas de tu expediente clínico.</p>
          </div>
        </div>
        <div className="medical-record-meta">
          <span className="medical-folio-label"><FiFileText aria-hidden="true" /> Folio de consulta</span>
          <strong>{folio || 'Generando folio...'}</strong>
          <span className={`medical-save-status is-${saveStatus}`} aria-live="polite">
            {saveStatus === 'saving' && <FiSave aria-hidden="true" />}
            {saveStatus === 'saved' && <FiCheck aria-hidden="true" />}
            {saveStatus === 'pending' && <FiActivity aria-hidden="true" />}
            {saveStatus === 'error' ? 'Error al guardar' : saveStatus === 'saving' ? 'Guardando...' : saveStatus === 'pending' ? 'Cambios pendientes' : 'Guardado automático'}
          </span>
        </div>
      </header>

      <nav className="medical-stage-nav" aria-label="Etapas del expediente">
        {stages.map((item, index) => (
          <button
            className={`medical-stage-button${index === currentStage ? ' is-active' : ''}${index < currentStage ? ' is-complete' : ''}`}
            type="button"
            key={item.title}
            aria-current={index === currentStage ? 'step' : undefined}
            onClick={() => goToStage(index)}
          >
            <span className="medical-stage-number">{index < currentStage ? <FiCheck aria-hidden="true" /> : index + 1}</span>
            <span>{item.title}</span>
          </button>
        ))}
      </nav>

      <section className="medical-form-card" aria-labelledby="medical-stage-title">
        {isLoading ? (
          <div className="medical-loading" role="status">Cargando tu expediente...</div>
        ) : (
          <>
            <div className="medical-form-heading">
              <div>
                <p className="medical-eyebrow">ETAPA {currentStage + 1} DE {stages.length}</p>
                <h3 id="medical-stage-title">{stage.title}</h3>
                <p>{stage.description}</p>
              </div>
              <span className="medical-step-indicator">{String(currentStage + 1).padStart(2, '0')} / 06</span>
            </div>

            {error && <p className="medical-error" role="alert"><FiAlertCircle aria-hidden="true" />{error}</p>}

            <div className="medical-fields-grid">
              {stage.fields.map(renderField)}
            </div>

            {currentStage === stages.length - 1 && completedAt && (
              <div className="medical-completion-note" role="status">
                <FiCheck aria-hidden="true" /> Expediente completado. Puedes seguir editándolo; los cambios se guardarán automáticamente.
              </div>
            )}

            <footer className="medical-form-footer">
              <button
                className="medical-secondary-button"
                type="button"
                onClick={() => goToStage(currentStage - 1)}
                disabled={currentStage === 0}
              >
                <FiChevronLeft aria-hidden="true" /> Anterior
              </button>
              <span>Los cambios se guardan automáticamente en tu cuenta.</span>
              {currentStage < stages.length - 1 ? (
                <button className="medical-primary-button" type="button" onClick={() => goToStage(currentStage + 1)}>
                  Siguiente <FiChevronRight aria-hidden="true" />
                </button>
              ) : (
                <button className="medical-primary-button" type="button" onClick={completeRecord}>
                  Finalizar expediente <FiCheck aria-hidden="true" />
                </button>
              )}
            </footer>
          </>
        )}
      </section>
      <p className="medical-privacy-note"><FiLock aria-hidden="true" /> Este expediente está asociado únicamente a la cuenta de {user.name}.</p>
    </div>
  );
}

// El nutriólogo no tiene expediente propio: solo ve los de sus pacientes o abre uno nuevo.
// Administrador y superusuario usan la vista administrativa que ya existía dentro del componente personal.
function ExpedienteMedico() {
  const { user } = useOutletContext();
  if (user?.role === 'medico') return <ExpedienteMedicoDoctor />;
  return <ExpedienteMedicoPersonal />;
}

export default ExpedienteMedico;
