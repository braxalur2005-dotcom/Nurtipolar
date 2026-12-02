import { useEffect, useMemo, useState } from 'react';
import { FiAlertCircle, FiRefreshCw, FiSearch, FiUserPlus, FiUsers } from 'react-icons/fi';
import { assignMedicalRecordDoctor, getAdminMedicalRecords } from '../../Assets/Components/Login/authStore.js';
import './PacientesAdmin.css';

// Vista administrativa de "Pacientes": cada nutriólogo con los pacientes que tiene a su cargo.
function PacientesAdmin() {
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [assigningDoctorId, setAssigningDoctorId] = useState('');
  const [reassigningPatientId, setReassigningPatientId] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [savingPatientId, setSavingPatientId] = useState('');

  useEffect(() => {
    let isMounted = true;
    getAdminMedicalRecords()
      .then((result) => {
        if (!isMounted) return;
        setDoctors(result.doctors);
        setPatients(result.patients.filter(({ user }) => user.role === 'usuario'));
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
  }, []);

  const query = search.trim().toLowerCase();
  const activeDoctors = doctors.filter((doctor) => doctor.isActive);
  const unassignedPatients = patients.filter(({ user, record }) => (
    !record?.assignedDoctor?.id
    && (!query
      || user.name.toLowerCase().includes(query)
      || user.email.toLowerCase().includes(query))
  ));
  const groups = useMemo(() => {
    const matches = ({ user }) => !query
      || user.name.toLowerCase().includes(query)
      || user.email.toLowerCase().includes(query);
    const byDoctor = doctors.map((doctor) => ({
      id: doctor.id,
      title: doctor.name,
      subtitle: doctor.email,
      isActive: doctor.isActive,
      all: patients.filter(({ record }) => record?.assignedDoctor?.id === doctor.id),
    }));
    const unassigned = {
      id: 'sin-asignar',
      title: 'Sin nutriólogo asignado',
      subtitle: 'Pacientes que aún no tienen nutriólogo tratante',
      isActive: true,
      all: patients.filter(({ record }) => !record?.assignedDoctor?.id),
    };
    return [...byDoctor, unassigned]
      .map((group) => ({ ...group, list: group.all.filter(matches) }))
      .filter((group) => group.id !== 'sin-asignar' || group.all.length > 0);
  }, [doctors, patients, query]);

  async function handleAssignment(patient, doctorId) {
    const patientKey = patient.record?.id || patient.user.id;
    setError('');
    setNotice('');
    setSavingPatientId(patient.user.id);
    try {
      const record = await assignMedicalRecordDoctor(patientKey, doctorId);
      setPatients((currentPatients) => currentPatients.map((currentPatient) => (
        currentPatient.user.id === patient.user.id ? { ...currentPatient, record } : currentPatient
      )));
      const doctor = doctors.find((item) => item.id === doctorId);
      setNotice(`${patient.user.name} ${patient.record?.assignedDoctor ? 'fue reasignado' : 'fue asignado'} a ${doctor?.name || 'un nutriólogo'}.`);
      setAssigningDoctorId('');
      setReassigningPatientId('');
    } catch (requestError) {
      setError(requestError.message || 'No se pudo asignar al paciente.');
    } finally {
      setSavingPatientId('');
    }
  }

  function toggleReassignment(patient) {
    if (reassigningPatientId === patient.user.id) {
      setReassigningPatientId('');
      return;
    }
    setReassigningPatientId(patient.user.id);
    setSelectedDoctorId(activeDoctors.find((doctor) => doctor.id !== patient.record?.assignedDoctor?.id)?.id || '');
  }

  return (
    <div className="patients-admin-page">
      <header className="patients-admin-header">
        <div>
          <p className="patients-admin-eyebrow">VISTA ADMINISTRATIVA</p>
          <h2>Pacientes por nutriólogo</h2>
          <p>Consulta qué pacientes tiene a su cargo cada nutriólogo.</p>
        </div>
        <strong>{patients.length} pacientes · {doctors.length} nutriólogos</strong>
      </header>

      <div className="patients-admin-search">
        <FiSearch aria-hidden="true" />
        <input
          aria-label="Buscar paciente"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar paciente por nombre o correo..."
          type="search"
          value={search}
        />
      </div>

      {error && <p className="patients-admin-error" role="alert"><FiAlertCircle aria-hidden="true" /> {error}</p>}
      {notice && <p className="patients-admin-notice" role="status">{notice}</p>}
      {isLoading && <p className="patients-admin-empty" role="status">Cargando pacientes…</p>}

      {!isLoading && !error && groups.length === 0 && (
        <p className="patients-admin-empty">No hay nutriólogos ni pacientes registrados.</p>
      )}

      {!isLoading && groups.map((group) => (
        <section className="patients-admin-group" key={group.id} aria-label={group.title}>
          <div className="patients-admin-group-heading">
            <span className="patients-admin-group-icon"><FiUsers aria-hidden="true" /></span>
            <div>
              <h3>{group.title}{group.isActive ? '' : ' (bloqueado)'}</h3>
              <span>{group.subtitle}</span>
            </div>
            <em>{group.all.length} {group.all.length === 1 ? 'paciente' : 'pacientes'}</em>
            {group.id !== 'sin-asignar' && group.isActive && unassignedPatients.length > 0 && (
              <button
                aria-expanded={assigningDoctorId === group.id}
                className="patients-admin-action"
                onClick={() => setAssigningDoctorId(assigningDoctorId === group.id ? '' : group.id)}
                type="button"
              >
                <FiUserPlus aria-hidden="true" /> Asignar nuevo paciente
              </button>
            )}
          </div>
          {assigningDoctorId === group.id && (
            <div className="patients-admin-assignment-bar" aria-label={`Pacientes sin nutriólogo para ${group.title}`}>
              <strong>Pacientes sin nutriólogo asignado</strong>
              {unassignedPatients.length === 0 ? (
                <p className="patients-admin-empty">No hay pacientes disponibles para asignar.</p>
              ) : (
                <ul>
                  {unassignedPatients.map((patient) => (
                    <li key={patient.user.id}>
                      <span>{patient.user.name}<small>{patient.user.email}</small></span>
                      {patient.user.accountStatus === 'pendiente' ? (
                        <span className="patients-admin-pending">Pendiente de aprobación</span>
                      ) : (
                        <button
                          className="patients-admin-action"
                          disabled={savingPatientId === patient.user.id}
                          onClick={() => handleAssignment(patient, group.id)}
                          type="button"
                        >
                          {savingPatientId === patient.user.id ? 'Asignando…' : 'Asignar'}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {unassignedPatients.some(({ user }) => user.accountStatus === 'pendiente') && (
                <small>Las solicitudes de registro pendientes se aprueban desde Solicitudes.</small>
              )}
            </div>
          )}
          {group.list.length === 0 ? (
            <p className="patients-admin-empty">
              {group.all.length === 0 ? 'Este nutriólogo aún no tiene pacientes asignados.' : 'Ningún paciente coincide con la búsqueda.'}
            </p>
          ) : (
            <div className="patients-admin-table-wrap">
              <table className="patients-admin-table">
                <thead>
                  <tr><th>Paciente</th><th>Correo</th><th>Folio</th><th>Expediente</th><th>Asignación</th></tr>
                </thead>
                <tbody>
                  {group.list.map((patient) => {
                    const { user, record } = patient;
                    return (
                    <tr key={user.id}>
                      <td>{user.name}</td>
                      <td>{user.email}</td>
                      <td>{record?.folio || '—'}</td>
                      <td>
                        <span className={`patients-admin-chip${record?.completedAt ? ' is-done' : ''}`}>
                          {!record ? 'Sin iniciar' : record.completedAt ? 'Completado' : 'En captura'}
                        </span>
                      </td>
                      <td>
                        {record?.assignedDoctor && (
                          <div className="patients-admin-reassign">
                            <button
                              aria-expanded={reassigningPatientId === user.id}
                              className="patients-admin-action is-secondary"
                              onClick={() => toggleReassignment(patient)}
                              type="button"
                            >
                              <FiRefreshCw aria-hidden="true" /> Reasignar
                            </button>
                            {reassigningPatientId === user.id && (
                              <div className="patients-admin-reassign-controls">
                                <label>
                                  Nuevo nutriólogo
                                  <select value={selectedDoctorId} onChange={(event) => setSelectedDoctorId(event.target.value)}>
                                    <option value="">Selecciona un nutriólogo</option>
                                    {activeDoctors
                                      .filter((doctor) => doctor.id !== record.assignedDoctor.id)
                                      .map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}
                                  </select>
                                </label>
                                <button
                                  className="patients-admin-action"
                                  disabled={!selectedDoctorId || savingPatientId === user.id}
                                  onClick={() => handleAssignment(patient, selectedDoctorId)}
                                  type="button"
                                >
                                  {savingPatientId === user.id ? 'Guardando…' : 'Confirmar'}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

export default PacientesAdmin;
