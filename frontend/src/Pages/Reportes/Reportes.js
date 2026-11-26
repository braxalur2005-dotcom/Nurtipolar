import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiActivity, FiFileText, FiHeart, FiUsers } from 'react-icons/fi';
import { getAdminMedicalRecords } from '../../Assets/Components/Login/authStore.js';
import { getReportSummary } from '../../Assets/Components/Login/clinicalApi.js';
import '../AdminPages.css';

function formatDate(value) {
  if (!value) return 'Sin actividad';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Fecha no disponible'
    : new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium' }).format(date);
}

function Reportes() {
  const [directory, setDirectory] = useState(null);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    // Los conteos salen de la base de datos completa (todas las cuentas por rol),
    // no de la lista de expedientes, que solo incluye pacientes.
    Promise.all([getAdminMedicalRecords(), getReportSummary()])
      .then(([result, summaryResult]) => {
        if (!isMounted) return;
        setDirectory(result);
        setSummary(summaryResult);
      })
      .catch((loadError) => {
        if (isMounted) setError(loadError.message || 'No se pudieron cargar los reportes.');
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const report = useMemo(() => {
    if (!directory || !summary) return null;
    const accounts = directory.patients || [];
    const records = accounts.filter(({ record }) => record);
    return {
      accounts,
      administrators: summary.accounts.administrators,
      users: summary.accounts.users,
      totalAccounts: summary.accounts.total,
      doctorCount: summary.accounts.doctors,
      doctors: directory.doctors || [],
      records,
      assigned: records.filter(({ record }) => record.assignedDoctor).length,
      completed: records.filter(({ record }) => record.completedAt).length,
    };
  }, [directory, summary]);

  const stats = report ? [
    { title: 'Cuentas registradas', value: report.totalAccounts, detail: 'Administradores, nutriólogos y usuarios', icon: FiUsers },
    { title: 'Nutriólogos', value: report.doctorCount, detail: 'Nutriólogos registrados', icon: FiHeart },
    { title: 'Expedientes', value: report.records.length, detail: `${report.completed} completados`, icon: FiFileText },
    { title: 'Con nutriólogo asignado', value: report.assigned, detail: 'Expedientes vinculados', icon: FiActivity },
  ] : [];

  return (
    <div className="reports-page">
      <header className="admin-page-heading">
        <div>
          <p className="admin-page-eyebrow">VISTA GENERAL</p>
          <h2>Reportes del sistema</h2>
          <p>Resumen actualizado de cuentas y expedientes médicos registrados en Polar.</p>
        </div>
        <span className="admin-page-pill">Reporte operativo</span>
      </header>

      {error && <p className="admin-page-error" role="alert">{error}</p>}
      {isLoading ? (
        <div className="admin-page-loading" role="status">Cargando información de reportes…</div>
      ) : report ? (
        <>
          <section className="reports-stats" aria-label="Indicadores del sistema">
            {stats.map(({ title, value, detail, icon: Icon }) => (
              <article className="reports-stat" key={title}>
                <span className="reports-stat-icon"><Icon aria-hidden="true" /></span>
                <span className="reports-stat-title">{title}</span>
                <strong>{value}</strong>
                <small>{detail}</small>
              </article>
            ))}
          </section>

          <section className="reports-summary">
            <div className="reports-summary-heading">
              <div>
                <p className="admin-page-eyebrow">DISTRIBUCIÓN DE CUENTAS</p>
                <h3>Personal y pacientes</h3>
              </div>
              <Link to="/usuarios">Ver directorio <span aria-hidden="true">→</span></Link>
            </div>
            <div className="reports-role-list">
              <div><span>Administradores</span><strong>{report.administrators}</strong></div>
              <div><span>Nutriólogos</span><strong>{report.doctorCount}</strong></div>
              <div><span>Usuarios</span><strong>{report.users}</strong></div>
            </div>
          </section>

          <section className="reports-table-card">
            <div className="reports-summary-heading">
              <div>
                <p className="admin-page-eyebrow">ACTIVIDAD CLÍNICA</p>
                <h3>Expedientes recientes</h3>
              </div>
              <Link to="/expediente-medico">Ver expedientes <span aria-hidden="true">→</span></Link>
            </div>
            {report.records.length === 0 ? (
              <p className="admin-page-empty">Aún no hay expedientes médicos registrados.</p>
            ) : (
              <div className="admin-page-table-scroll">
                <table className="admin-page-table">
                  <thead>
                    <tr>
                      <th scope="col">Paciente</th>
                      <th scope="col">Folio</th>
                      <th scope="col">Nutriólogo asignado</th>
                      <th scope="col">Actualizado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.records
                      .slice()
                      .sort((left, right) => new Date(right.record.updatedAt || 0) - new Date(left.record.updatedAt || 0))
                      .slice(0, 6)
                      .map(({ user, record }) => (
                        <tr key={user.id}>
                          <td><strong>{user.name}</strong><span>{user.email}</span></td>
                          <td>{record.folio}</td>
                          <td>{record.assignedDoctor?.name || 'Sin asignar'}</td>
                          <td>{formatDate(record.updatedAt)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

export default Reportes;
