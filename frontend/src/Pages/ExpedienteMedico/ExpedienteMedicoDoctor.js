import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiAlertCircle, FiEye, FiFileText, FiPlus, FiSearch } from 'react-icons/fi';
import { getDoctorPatients } from '../../Assets/Components/Login/authStore.js';
import './ExpedienteMedicoDoctor.css';

// Vista del nutriólogo: solo los expedientes de SUS pacientes, y la opción de abrir uno nuevo.
function ExpedienteMedicoDoctor() {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;
    getDoctorPatients()
      .then((result) => {
        if (isMounted) setPatients(result);
      })
      .catch((loadError) => {
        if (isMounted) setError(loadError.message || 'No se pudieron cargar los expedientes.');
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return patients;
    return patients.filter((patient) => [patient.name, patient.email, patient.folio, patient.reason]
      .some((field) => (field || '').toLowerCase().includes(query)));
  }, [patients, search]);

  return (
    <div className="doctor-records-page">
      <header className="doctor-records-header">
        <div>
          <p className="doctor-records-eyebrow">EXPEDIENTES DE TUS PACIENTES</p>
          <h2>Expedientes médicos</h2>
          <p>Consulta los expedientes de los pacientes a tu cargo o abre uno nuevo.</p>
        </div>
        <Link className="doctor-records-new" to="/pacientes?nuevo=1">
          <FiPlus aria-hidden="true" /> Abrir nuevo expediente
        </Link>
      </header>

      <div className="doctor-records-search">
        <FiSearch aria-hidden="true" />
        <input
          aria-label="Buscar expediente"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar por paciente, correo, folio o motivo..."
          type="search"
          value={search}
        />
      </div>

      {error && <p className="doctor-records-error" role="alert"><FiAlertCircle aria-hidden="true" /> {error}</p>}
      {isLoading && <p className="doctor-records-empty" role="status">Cargando expedientes…</p>}
      {!isLoading && !error && visible.length === 0 && (
        <p className="doctor-records-empty">
          {patients.length === 0
            ? 'Aún no tienes expedientes. Usa “Abrir nuevo expediente” para registrar a tu primer paciente.'
            : 'Ningún expediente coincide con la búsqueda.'}
        </p>
      )}

      <div className="doctor-records-grid">
        {visible.map((patient) => (
          <article className="doctor-record-card" key={patient.id}>
            <span className="doctor-record-icon"><FiFileText aria-hidden="true" /></span>
            <div>
              <h3>{patient.name}</h3>
              <span>{patient.email}</span>
              <small>Folio {patient.folio}</small>
              <p>{patient.reason || 'Sin motivo de consulta registrado'}</p>
            </div>
            <Link className="doctor-record-open" to={`/pacientes?abrir=${encodeURIComponent(patient.id)}`}>
              <FiEye aria-hidden="true" /> Abrir expediente
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}

export default ExpedienteMedicoDoctor;
