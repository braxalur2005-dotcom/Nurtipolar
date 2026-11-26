import { useEffect, useMemo, useState } from 'react';
import { FiAlertCircle, FiSearch, FiUsers } from 'react-icons/fi';
import { getAdminMedicalRecords } from '../../Assets/Components/Login/authStore.js';
import './PacientesAdmin.css';

// Vista administrativa de "Pacientes": cada nutriólogo con los pacientes que tiene a su cargo.
function PacientesAdmin() {
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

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
          </div>
          {group.list.length === 0 ? (
            <p className="patients-admin-empty">
              {group.all.length === 0 ? 'Este nutriólogo aún no tiene pacientes asignados.' : 'Ningún paciente coincide con la búsqueda.'}
            </p>
          ) : (
            <div className="patients-admin-table-wrap">
              <table className="patients-admin-table">
                <thead>
                  <tr><th>Paciente</th><th>Correo</th><th>Folio</th><th>Expediente</th></tr>
                </thead>
                <tbody>
                  {group.list.map(({ user, record }) => (
                    <tr key={user.id}>
                      <td>{user.name}</td>
                      <td>{user.email}</td>
                      <td>{record?.folio || '—'}</td>
                      <td>
                        <span className={`patients-admin-chip${record?.completedAt ? ' is-done' : ''}`}>
                          {!record ? 'Sin iniciar' : record.completedAt ? 'Completado' : 'En captura'}
                        </span>
                      </td>
                    </tr>
                  ))}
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
