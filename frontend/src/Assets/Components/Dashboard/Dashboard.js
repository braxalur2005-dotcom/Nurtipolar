import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  FiActivity,
  FiArrowUpRight,
  FiBarChart2,
  FiCalendar,
  FiChevronDown,
  FiClock,
  FiDollarSign,
  FiFileText,
  FiHeart,
  FiLock,
  FiShield,
  FiUser,
  FiUsers,
} from 'react-icons/fi';
import otterAppleImage from '../../Picture/nutripolar-complementary-transparent.png';
import bowlImage from '../../Picture/bowl-chia.webp';
import { getConsultas } from '../Login/clinicalApi.js';
import { formatDate, formatTime, todayIso } from '../../../Pages/Consultas/consultaUtils.js';
import {
  EmptyChart,
  LineChart,
  PieChart,
  RadarChart,
  WeightGoalProgressChart,
  formatNumber,
} from './DashboardCharts.js';
import ProgressEntryForm from './ProgressEntryForm.js';
import {
  BMI_EXAMPLE_DISTRIBUTION,
  calculateBmiDistribution,
  calculateConsultationSummary,
  calculateRadarSummary,
  calculateWeightProgress,
  countConsultationsThisMonth,
  getPatientAge,
} from './dashboardStats.js';
import { getRoleKey, isPathBlocked } from '../Layout/navConfig.js';
import {
  getAdminMedicalRecords,
  getDoctorPatients,
  getMedicalRecord,
  getUsers,
} from '../Login/authStore.js';
import './Dashboard.css';

const roles = [
  { key: 'administrador', label: 'Administradores' },
  { key: 'medico', label: 'Nutriólogos' },
  { key: 'usuario', label: 'Usuarios' },
];

const patientFields = [
  'nombreCompleto',
  'fechaNacimiento',
  'edad',
  'estadoCivil',
  'ocupacion',
  'residencia',
  'grupoSanguineo',
  'alergias',
  'motivoPrincipal',
  'tipoAtencion',
  'tiempoEvolucion',
  'cuadroClinico',
  'tratamientosPrevios',
  'patologiasCronicas',
  'cirugiasHospitalizaciones',
  'traumatismos',
  'transfusiones',
  'medicamentosHabituales',
  'cardiovascular',
  'respiratorio',
  'digestivo',
  'neurologico',
  'conclusionPlan',
];

function HeroOtter() {
  return (
    <div className="hero-otter" aria-hidden="true">
      <img className="hero-otter-img" src={otterAppleImage} alt="" width="1152" height="768" fetchPriority="high" decoding="async" />
    </div>
  );
}

function Metric({ icon: Icon, label, value, detail, tone = '', to }) {
  const content = (
    <>
      <span className="role-metric-icon"><Icon aria-hidden="true" /></span>
      <span className="role-metric-label">{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </>
  );

  return to ? (
    <Link className={`role-metric role-metric-link${tone ? ` ${tone}` : ''}`} to={to}>
      {content}
    </Link>
  ) : (
    <article className={`role-metric${tone ? ` ${tone}` : ''}`}>
      {content}
    </article>
  );
}

function ChartToggleButton({ chartId, label, expanded, onToggle }) {
  return (
    <button
      type="button"
      className="dashboard-chart-toggle"
      aria-label={`${expanded ? 'Ocultar' : 'Mostrar'} gráfica: ${label}`}
      aria-controls={chartId}
      aria-expanded={expanded}
      onClick={onToggle}
    >
      <FiBarChart2 aria-hidden="true" />
      <FiChevronDown className={expanded ? 'is-expanded' : ''} aria-hidden="true" />
    </button>
  );
}

function DashboardHeader({ eyebrow, title, description, badge, avatar, actionLabel, actionTo }) {
  return (
    <header className="dashboard-hero">
      <div className="dashboard-hero-copy">
        <p className="dashboard-eyebrow">{eyebrow}</p>
        <h2 id="dashboard-title">{title}</h2>
        <p className="dashboard-description">{description}</p>
        {actionLabel && actionTo && (
          <Link className="patient-record-button dashboard-hero-action" to={actionTo}>
            {actionLabel} <FiArrowUpRight aria-hidden="true" />
          </Link>
        )}
      </div>
      <div className="dashboard-hero-art" aria-hidden="true">
        <HeroOtter />
      </div>
      {avatar && <span className="dashboard-hero-avatar"><img src={avatar} alt="" /></span>}
      {badge && <span className="dashboard-hero-badge">{badge}</span>}
    </header>
  );
}

function Dashboard() {
  const { user, onRequireLogin } = useOutletContext();
  const role = user?.role || 'usuario';
  // Solo se muestran enlaces a secciones que el rol realmente tiene en su menú
  const roleKey = getRoleKey(Boolean(user), user?.role);
  const canGo = (to) => !isPathBlocked(roleKey, to);
  const [consultas, setConsultas] = useState([]);
  const [consultasError, setConsultasError] = useState('');
  const [areConsultasLoading, setAreConsultasLoading] = useState(true);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [expandedCharts, setExpandedCharts] = useState({ 'doctor-bmi-chart': true });
  const toggleChart = (chartId) => {
    setExpandedCharts((current) => ({ ...current, [chartId]: !current[chartId] }));
  };
  useEffect(() => {
    if (!user || !['administrador', 'usuario', 'medico'].includes(user.role)) {
      setConsultas([]);
      setAreConsultasLoading(false);
      return undefined;
    }
    let isMounted = true;
    setConsultas([]);
    setConsultasError('');
    setAreConsultasLoading(true);
    const loadConsultas = () => {
      getConsultas()
        .then((items) => {
          if (isMounted) {
            setConsultas(items);
            setConsultasError('');
          }
        })
        .catch((error) => {
          if (isMounted) setConsultasError(error.message || 'No se pudieron cargar las consultas.');
        })
        .finally(() => {
          if (isMounted) setAreConsultasLoading(false);
        });
    };
    loadConsultas();
    const timer = window.setInterval(loadConsultas, 30000);
    return () => {
      isMounted = false;
      window.clearInterval(timer);
    };
  }, [user]);
  const upcomingConsultas = useMemo(() => {
    const today = todayIso();
    return consultas
      .filter((consulta) => ['Pendiente', 'Confirmada'].includes(consulta.status) && consulta.date >= today)
      .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  }, [consultas]);
  const [accounts, setAccounts] = useState([]);
  const [medicalDirectory, setMedicalDirectory] = useState(null);
  const [doctorPatients, setDoctorPatients] = useState([]);
  const [personalRecord, setPersonalRecord] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setLoadError('');
    setAccounts([]);
    setMedicalDirectory(null);
    setDoctorPatients([]);
    setPersonalRecord(null);

    let request;
    if (role === 'superusuario') {
      request = Promise.all([getUsers(), getAdminMedicalRecords()])
        .then(([loadedAccounts, loadedDirectory]) => {
          if (isMounted) {
            setAccounts(loadedAccounts);
            setMedicalDirectory(loadedDirectory);
          }
        });
    } else if (role === 'administrador') {
      request = Promise.all([getUsers(), getAdminMedicalRecords()])
        .then(([loadedAccounts, loadedDirectory]) => {
          if (isMounted) {
            setAccounts(loadedAccounts);
            setMedicalDirectory(loadedDirectory);
          }
        });
    } else if (role === 'medico') {
      request = getDoctorPatients().then((patients) => {
        if (isMounted) setDoctorPatients(patients);
      });
    } else if (role === 'usuario' && user) {
      request = getMedicalRecord().then(({ record }) => {
        if (!isMounted) return;
        setPersonalRecord(record);
      });
    } else {
      setIsLoading(false);
      return () => {
        isMounted = false;
      };
    }

    request
      .catch((error) => {
        if (isMounted) setLoadError(error.message || 'No se pudo cargar el resumen del panel.');
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [role, user]);

  const accountCounts = useMemo(() => roles.map(({ key, label }) => ({
    key,
    label,
    total: accounts.filter((account) => account.role === key).length,
    active: accounts.filter((account) => account.role === key && account.isActive !== false).length,
  })), [accounts]);
  const personalData = personalRecord?.data || {};
  const assignedDoctor = personalRecord?.assignedDoctor || null;
  const filledFields = patientFields.filter((field) => String(personalData[field] || '').trim()).length;
  const personalCompletion = personalRecord?.completedAt
    ? 100
    : Math.round((filledFields / patientFields.length) * 100);
  const pendingFields = personalRecord?.completedAt ? 0 : patientFields.length - filledFields;

  if (role === 'superusuario') {
    const records = (medicalDirectory?.patients || []).filter(({ record }) => record);
    const patients = accounts.filter((account) => account.role === 'usuario');
    const blockedAccounts = accounts.filter((account) => account.isActive === false).length;
    const unassignedRecords = records.filter(({ record }) => !record.assignedDoctor).length;
    const maxRoleCount = Math.max(1, ...accountCounts.map(({ total }) => total));

    return (
      <div className="dashboard role-dashboard superuser-dashboard">
        <DashboardHeader
          badge="Control total"
          description="Una vista clara de las cuentas, los expedientes y la actividad de la plataforma."
          eyebrow="CENTRO DE CONTROL"
          title={`Bienvenido, ${user?.name || 'Superusuario'}`}
        />
        {loadError && <p className="admin-dashboard-error" role="alert">{loadError}</p>}
        <section className="role-metrics-grid" aria-label="Indicadores del sistema">
          <Metric detail="Todas las cuentas del sistema" icon={FiUsers} label="Cuentas registradas" value={isLoading ? '—' : accounts.length} />
          <Metric detail={`${patients.filter((account) => account.isActive !== false).length} activas`} icon={FiHeart} label="Usuarios" value={isLoading ? '—' : patients.length} tone="is-green" />
          <Metric detail="Expedientes existentes" icon={FiFileText} label="Expedientes médicos" value={isLoading ? '—' : records.length} tone="is-violet" />
          <Metric detail="Requieren revisión de acceso" icon={FiLock} label="Cuentas bloqueadas" value={isLoading ? '—' : blockedAccounts} tone="is-rose" />
        </section>

        <section className="dashboard-insights-grid" aria-label="Resumen administrativo">
          <article className="dashboard-panel role-distribution">
            <div className="dashboard-panel-heading">
              <div><p className="dashboard-eyebrow">ACCESOS</p><h3>Cuentas por rol</h3></div>
              <FiActivity aria-hidden="true" />
            </div>
            {accountCounts.map((item) => (
              <div className="role-bar-row" key={item.key}>
                <div><span>{item.label}</span><strong>{item.total}</strong></div>
                <div className="role-bar-track" aria-label={`${item.label}: ${item.total}`}>
                  <span className={`role-bar-fill role-${item.key}`} style={{ width: `${(item.total / maxRoleCount) * 100}%` }} />
                </div>
              </div>
            ))}
            <p className="dashboard-panel-footnote">
              {medicalDirectory?.doctors?.length || 0} nutriólogos disponibles · {unassignedRecords} expedientes sin nutriólogo asignado
            </p>
          </article>

          <article className="dashboard-panel dashboard-quick-actions">
            <div className="dashboard-panel-heading">
              <div><p className="dashboard-eyebrow">ATAJOS</p><h3>Administración rápida</h3></div>
              <FiShield aria-hidden="true" />
            </div>
            <Link to="/usuarios"><FiUsers aria-hidden="true" /><span><strong>Gestionar cuentas</strong><small>Crear, buscar y administrar roles</small></span><FiArrowUpRight aria-hidden="true" /></Link>
            <Link to="/reportes"><FiActivity aria-hidden="true" /><span><strong>Revisar reportes</strong><small>Resumen de actividad clínica</small></span><FiArrowUpRight aria-hidden="true" /></Link>
            <Link to="/finanzas"><FiDollarSign aria-hidden="true" /><span><strong>Finanzas</strong><small>Ingresos y cobros pendientes</small></span><FiArrowUpRight aria-hidden="true" /></Link>
          </article>
        </section>

        <section className="dashboard-panel dashboard-recent-panel">
          <div className="dashboard-panel-heading">
            <div><p className="dashboard-eyebrow">ACTIVIDAD CLÍNICA</p><h3>Expedientes recientes</h3></div>
            <Link to="/expediente-medico">Ver todos <FiArrowUpRight aria-hidden="true" /></Link>
          </div>
          {records.length === 0 ? (
            <p className="dashboard-panel-empty">{isLoading ? 'Cargando expedientes…' : 'Aún no hay expedientes para mostrar.'}</p>
          ) : (
            <div className="dashboard-table-scroll">
              <table className="dashboard-table">
                <thead><tr><th>Paciente</th><th>Folio</th><th>Nutriólogo asignado</th><th>Estado</th></tr></thead>
                <tbody>
                  {records.slice(0, 5).map(({ user: patient, record }) => (
                    <tr key={patient.id}>
                      <td><strong>{patient.name}</strong><span>{patient.email}</span></td>
                      <td>{record.folio}</td>
                      <td>{record.assignedDoctor?.name || 'Sin asignar'}</td>
                      <td><span className={`dashboard-record-state${record.completedAt ? ' is-complete' : ''}`}>{record.completedAt ? 'Completo' : 'En progreso'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    );
  }

  if (role === 'administrador') {
    const patients = accounts.filter((account) => account.role === 'usuario');
    const doctors = accounts.filter((account) => account.role === 'medico');
    const blockedPatients = patients.filter((account) => account.isActive === false);
    const activePatients = patients.length - blockedPatients.length;
    const patientRecords = medicalDirectory?.patients || [];
    const assignedPatientCount = patientRecords.filter(({ record }) => record?.assignedDoctor?.id).length;
    const averagePatientsPerDoctor = doctors.length ? assignedPatientCount / doctors.length : null;
    const consultationSummary = calculateConsultationSummary(consultas);
    const consultationTotal = consultationSummary.statuses.reduce((sum, item) => sum + item.count, 0);
    const monthlyConsultationCount = countConsultationsThisMonth(consultas);

    return (
      <div className="dashboard role-dashboard administrator-dashboard">
        <DashboardHeader
          badge="Administración"
          description="Monitorea las cuentas y encuentra rápidamente las acciones de gestión."
          eyebrow="PANEL ADMINISTRATIVO"
          title={`Hola, ${user?.name || 'Administrador'}`}
        />
        {loadError && <p className="admin-dashboard-error" role="alert">{loadError}</p>}
        <section className="role-metrics-grid" aria-label="Resumen de cuentas">
          <Metric detail={`${activePatients} activos · ${blockedPatients.length} inactivos`} icon={FiUsers} label="Pacientes registrados" value={isLoading ? '—' : patients.length} />
          <Metric detail={averagePatientsPerDoctor === null ? 'Sin nutriólogos registrados' : `${formatNumber(averagePatientsPerDoctor)} pacientes asignados por nutriólogo`} icon={FiHeart} label="Nutriólogos" value={isLoading ? '—' : doctors.length} tone="is-green" />
          <Metric detail="Consultas completadas en el mes actual" icon={FiActivity} label="Consultas del mes" value={areConsultasLoading || consultasError ? '—' : monthlyConsultationCount} tone="is-violet" />
          <Metric detail="Cuentas de pacientes desactivadas" icon={FiLock} label="Cuentas inactivas" value={isLoading ? '—' : blockedPatients.length} tone="is-rose" />
        </section>
        <section className="dashboard-stat-charts-grid" aria-label="Estadísticas de consultas">
          <article className="card dashboard-chart-card">
            <div className="card-header">
              <div className="title-group">
                <ChartToggleButton
                  chartId="admin-consultations-chart"
                  label="Consultas realizadas por mes"
                  expanded={Boolean(expandedCharts['admin-consultations-chart'])}
                  onToggle={() => toggleChart('admin-consultations-chart')}
                />
                <h3>Consultas realizadas por mes</h3>
              </div>
              <span className="chart-range-pill">Últimos 12 meses</span>
            </div>
            <div id="admin-consultations-chart" className="dashboard-chart-content" hidden={!expandedCharts['admin-consultations-chart']}>
              {areConsultasLoading ? (
                <EmptyChart>Cargando consultas…</EmptyChart>
              ) : consultasError ? (
                <p className="dashboard-form-feedback is-error" role="alert">{consultasError}</p>
              ) : consultationTotal === 0 ? (
                <EmptyChart>Aún no hay consultas registradas para analizar.</EmptyChart>
              ) : (
                <>
                  <LineChart
                    ariaLabel="Consultas completadas por mes durante los últimos doce meses"
                    labels={consultationSummary.months.map(({ label }) => label)}
                    series={[{ label: 'Consultas realizadas', color: '#67e89d', values: consultationSummary.months.map(({ count }) => count) }]}
                  />
                  <dl className="dashboard-stat-summary">
                    <div><dt>Promedio mensual</dt><dd>{formatNumber(consultationSummary.average)}</dd></div>
                    <div><dt>Variación total</dt><dd>{consultationSummary.absoluteChange > 0 ? '+' : ''}{formatNumber(consultationSummary.absoluteChange)} ({consultationSummary.percentageChange === null ? '—' : `${formatNumber(consultationSummary.percentageChange)}%`})</dd></div>
                    <div><dt>Mayor actividad</dt><dd>{consultationSummary.highestMonths.join(', ')}</dd></div>
                    <div><dt>Menor actividad</dt><dd>{consultationSummary.lowestMonths.join(', ')}</dd></div>
                  </dl>
                </>
              )}
            </div>
          </article>
          <article className="card dashboard-chart-card">
            <div className="card-header">
              <div className="title-group">
                <ChartToggleButton
                  chartId="admin-consultation-status"
                  label="Estado de las consultas"
                  expanded={Boolean(expandedCharts['admin-consultation-status'])}
                  onToggle={() => toggleChart('admin-consultation-status')}
                />
                <h3>Estado de las consultas</h3>
              </div>
            </div>
            <div id="admin-consultation-status" className="dashboard-chart-content" hidden={!expandedCharts['admin-consultation-status']}>
              {areConsultasLoading ? (
                <EmptyChart>Cargando consultas…</EmptyChart>
              ) : consultasError ? (
                <p className="dashboard-form-feedback is-error" role="alert">{consultasError}</p>
              ) : (
                <PieChart ariaLabel="Distribución de consultas por estado" items={consultationSummary.statuses} />
              )}
            </div>
          </article>
        </section>
        <section className="dashboard-insights-grid">
          <article className="dashboard-panel role-distribution">
            <div className="dashboard-panel-heading">
              <div><p className="dashboard-eyebrow">DIRECTORIO</p><h3>Distribución de cuentas</h3></div>
              <FiActivity aria-hidden="true" />
            </div>
            <dl className="dashboard-account-count-list">
              {accountCounts.filter(({ key }) => key !== 'administrador').map((item) => (
                <div key={item.key}>
                  <dt>{item.label}</dt>
                  <dd>{item.total} cuentas · {item.active} activas</dd>
                </div>
              ))}
            </dl>
            <p className="dashboard-panel-footnote">Puedes administrar cuentas de usuarios y nutriólogos desde el directorio.</p>
          </article>
          <article className="dashboard-panel dashboard-quick-actions">
            <div className="dashboard-panel-heading">
              <div><p className="dashboard-eyebrow">GESTIÓN</p><h3>Acciones disponibles</h3></div>
              <FiShield aria-hidden="true" />
            </div>
            <Link to="/usuarios"><FiUsers aria-hidden="true" /><span><strong>Administrar usuarios</strong><small>Buscar, crear y bloquear cuentas</small></span><FiArrowUpRight aria-hidden="true" /></Link>
            <Link to="/pacientes"><FiUser aria-hidden="true" /><span><strong>Pacientes por nutriólogo</strong><small>Qué pacientes atiende cada nutriólogo</small></span><FiArrowUpRight aria-hidden="true" /></Link>
            <Link to="/expediente-medico"><FiFileText aria-hidden="true" /><span><strong>Expedientes médicos</strong><small>Consultar y asignar nutriólogo tratante</small></span><FiArrowUpRight aria-hidden="true" /></Link>
          </article>
        </section>
        <section className="dashboard-panel dashboard-recent-panel">
          <div className="dashboard-panel-heading">
            <div><p className="dashboard-eyebrow">DIRECTORIO RECIENTE</p><h3>Últimas cuentas</h3></div>
          </div>
          {accounts.length === 0 ? (
            <p className="dashboard-panel-empty">{isLoading ? 'Cargando cuentas…' : 'Aún no hay cuentas.'}</p>
          ) : (
            <div className="dashboard-table-scroll">
              <table className="dashboard-table">
                <thead><tr><th>Nombre</th><th>Correo</th><th>Tipo de cuenta</th><th>Estado</th></tr></thead>
                <tbody>
                  {accounts.slice(0, 5).map((account) => (
                    <tr key={account.id}>
                      <td><strong>{account.name}</strong></td>
                      <td>{account.email}</td>
                      <td>{account.role === 'medico' ? 'Nutriólogo' : 'Usuario'}</td>
                      <td><span className={`dashboard-record-state${account.isActive === false ? ' is-blocked' : ' is-complete'}`}>{account.isActive === false ? 'Bloqueada' : 'Activa'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    );
  }

  if (role === 'medico' || role === 'usuario') {
    const isDoctor = role === 'medico';
    const isPatient = !isDoctor && Boolean(user);
    const recentPatients = doctorPatients.slice(0, 3);
    const selectedPatient = doctorPatients.find((patient) => patient.id === selectedPatientId)
      || doctorPatients[0]
      || null;
    const doctorWeightProgress = calculateWeightProgress(selectedPatient?.progress);
    const bmiDistribution = calculateBmiDistribution(doctorPatients);
    const patientAges = doctorPatients.map(getPatientAge).filter((age) => Number.isFinite(age) && age >= 0);
    const currentPatientWeights = doctorPatients
      .map((patient) => calculateWeightProgress(patient.progress).currentWeight)
      .filter((weight) => weight !== null);
    const averagePatientAge = patientAges.length
      ? patientAges.reduce((sum, age) => sum + age, 0) / patientAges.length
      : null;
    const averagePatientWeight = currentPatientWeights.length
      ? currentPatientWeights.reduce((sum, weight) => sum + weight, 0) / currentPatientWeights.length
      : null;
    const monthlyDoctorConsultations = countConsultationsThisMonth(consultas);
    const patientWeightProgress = calculateWeightProgress(personalRecord?.progress);
    const radarSummary = calculateRadarSummary(personalRecord?.progress?.indicators);
    const patientHeightCm = Number(personalRecord?.progress?.heightCm);
    const patientBmi = patientWeightProgress.currentWeight && patientHeightCm > 0
      ? patientWeightProgress.currentWeight / ((patientHeightCm / 100) ** 2)
      : null;
    const doctorKpis = [
      { icon: FiUsers, value: doctorPatients.length, label: 'Pacientes asignados', detail: 'Expedientes a tu cargo', to: '/pacientes' },
      { icon: FiHeart, value: doctorPatients.filter((patient) => patient.isActive !== false).length, label: 'Pacientes activos', detail: `${doctorPatients.length} asignados`, to: '/pacientes' },
      { icon: FiActivity, value: averagePatientAge === null ? '—' : `${formatNumber(averagePatientAge)} años`, label: 'Edad promedio', detail: 'Pacientes asignados' },
      { icon: FiActivity, value: averagePatientWeight === null ? '—' : `${formatNumber(averagePatientWeight)} kg`, label: 'Peso promedio', detail: 'Mediciones más recientes' },
      { icon: FiFileText, value: areConsultasLoading || consultasError ? '—' : monthlyDoctorConsultations, label: 'Consultas del mes', detail: 'Consultas completadas', to: '/consultas' },
    ];
    const patientKpis = [
      { icon: FiActivity, value: patientWeightProgress.firstWeight === null ? '—' : `${formatNumber(patientWeightProgress.firstWeight)} kg`, label: 'Peso inicial', detail: 'Primera medición registrada' },
      { icon: FiHeart, value: patientWeightProgress.currentWeight === null ? '—' : `${formatNumber(patientWeightProgress.currentWeight)} kg`, label: 'Peso actual', detail: 'Medición más reciente' },
      { icon: FiActivity, value: patientWeightProgress.targetWeight === null ? '—' : `${formatNumber(patientWeightProgress.targetWeight)} kg`, label: 'Peso objetivo', detail: 'Definido por tu nutriólogo' },
      { icon: FiFileText, value: patientBmi === null ? '—' : formatNumber(patientBmi), label: 'IMC actual', detail: 'Peso actual / estatura²' },
    ];
    const kpis = isDoctor
      ? doctorKpis
      : isPatient ? patientKpis : [
        { icon: FiFileText, value: filledFields, label: 'Datos registrados', detail: `de ${patientFields.length} datos principales`, to: '/expediente-medico' },
        { icon: FiHeart, value: `${personalCompletion}%`, label: 'Expediente completo', detail: 'Progreso personal', to: '/expediente-medico' },
        { icon: FiClock, value: pendingFields, label: 'Datos pendientes', detail: 'Para completar tu expediente', to: '/expediente-medico' },
        {
          icon: FiUser,
          value: personalRecord?.assignedDoctor ? 1 : 0,
          label: 'Nutriólogo asignado',
          detail: personalRecord?.assignedDoctor ? 'Asignado a tu expediente' : 'Aún sin asignar',
          to: '/perfil',
        },
      ];
    const dashboardAction = isDoctor
      ? { label: 'Ver resumen semanal', to: '/pacientes' }
      : isPatient
        ? { label: 'Solicitar consulta', to: '/consultas' }
        : { label: 'Completar expediente', to: '/expediente-medico' };

    return (
      <div className={`dashboard role-dashboard doctor-dashboard reference-dashboard${isDoctor ? '' : ' shared-dashboard'}`}>
        {loadError && <p className="admin-dashboard-error" role="alert">{loadError}</p>}
        <section className="card hero-banner" aria-labelledby="doctor-dashboard-title">
          <div className="hero-content">
            <span className="greeting">Hola, {user?.name || (isDoctor ? 'Dr. García' : 'bienvenido(a)')} 👋</span>
            <h2 id="doctor-dashboard-title">Tu salud, <span>nuestra prioridad</span></h2>
            <p>{isDoctor
              ? 'Comprometidos con una nutrición equilibrada y un estilo de vida saludable.'
              : 'Cuida tu salud con información y hábitos que te acompañan cada día.'}</p>
            <Link
              className={`btn-primary${dashboardAction.to === '/expediente-medico' ? ' is-completing-record' : ''}`}
              to={dashboardAction.to}
            >
              <FiBarChart2 aria-hidden="true" />
              {dashboardAction.label} <span aria-hidden="true">→</span>
            </Link>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <HeroOtter />
          </div>
        </section>

        <section className="kpi-row" aria-label={isDoctor ? 'Resumen de pacientes' : 'Resumen del panel'}>
          {kpis.map(({ icon: Icon, value, label, detail }) => (
            <article className="card kpi-card" key={label}>
              <div className="kpi-card-inner-link">
                <div className="kpi-icon-circle"><Icon aria-hidden="true" /></div>
                <div className="kpi-info">
                  <h3>{isLoading && isDoctor ? '—' : value}</h3>
                  <p>{label}</p>
                  <span className="trend">{detail}</span>
                </div>
              </div>
            </article>
          ))}
        </section>

        {user ? (
          <>
            {consultasError && <p className="admin-dashboard-error" role="alert">{consultasError}</p>}
            <section className={`dashboard-stat-charts-grid${isPatient ? ' is-patient-charts' : ''}`} aria-label={isDoctor ? 'Análisis de pacientes' : 'Tu análisis nutricional'}>
              {isDoctor ? (
                <>
                  <article className="card dashboard-chart-card">
                    <div className="card-header dashboard-chart-heading">
                      <div className="title-group">
                        <ChartToggleButton
                          chartId="doctor-weight-chart"
                          label="Evolución del peso del paciente"
                          expanded={Boolean(expandedCharts['doctor-weight-chart'])}
                          onToggle={() => toggleChart('doctor-weight-chart')}
                        />
                        <h3>Evolución del peso del paciente</h3>
                      </div>
                      <label className="dashboard-chart-select">
                        Paciente
                        <select
                          aria-label="Seleccionar paciente para ver evolución de peso"
                          disabled={!doctorPatients.length}
                          onChange={(event) => setSelectedPatientId(event.target.value)}
                          value={selectedPatient?.id || ''}
                        >
                          {!doctorPatients.length && <option value="">Sin pacientes asignados</option>}
                          {doctorPatients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}
                        </select>
                      </label>
                    </div>
                    <div id="doctor-weight-chart" className="dashboard-chart-content" hidden={!expandedCharts['doctor-weight-chart']}>
                      {doctorWeightProgress.measurements.length ? (
                        <>
                          <LineChart
                            ariaLabel={`Evolución del peso y peso objetivo de ${selectedPatient.name}`}
                            labels={doctorWeightProgress.measurements.map(({ date }) => date.slice(5))}
                            fitToData
                            yAxisLabel="Peso (kg)"
                            series={[
                              {
                                label: 'Peso registrado (kg)',
                                color: '#7d8b48',
                                markerColor: '#7d8b48',
                                areaColor: 'rgba(125, 139, 72, 0.18)',
                                values: doctorWeightProgress.measurements.map(({ weight }) => Number(weight)),
                              },
                              ...(doctorWeightProgress.targetWeight === null ? [] : [{
                                label: 'Peso objetivo (kg)',
                                color: '#e1b543',
                                markerColor: '#e1b543',
                                values: doctorWeightProgress.measurements.map(() => doctorWeightProgress.targetWeight),
                              }]),
                            ]}
                          />
                          <div className="dashboard-chart-legend-inline">
                            <span><i className="is-weight" />Peso registrado</span>
                            {doctorWeightProgress.targetWeight !== null && <span><i className="is-target" />Peso objetivo</span>}
                          </div>
                          <dl className="dashboard-stat-summary">
                            <div><dt>Peso promedio</dt><dd>{formatNumber(doctorWeightProgress.mean)} kg</dd></div>
                            <div><dt>Variación total</dt><dd>{doctorWeightProgress.absoluteChange > 0 ? '+' : ''}{formatNumber(doctorWeightProgress.absoluteChange)} kg</dd></div>
                            <div><dt>Variación porcentual</dt><dd>{doctorWeightProgress.percentageChange === null ? '—' : `${formatNumber(doctorWeightProgress.percentageChange)}%`}</dd></div>
                            <div><dt>Avance al objetivo</dt><dd>{doctorWeightProgress.goalProgress === null ? '—' : `${formatNumber(doctorWeightProgress.goalProgress)}%`}</dd></div>
                            <div><dt>Distancia al objetivo</dt><dd>{doctorWeightProgress.distanceToTarget === null ? '—' : `${formatNumber(doctorWeightProgress.distanceToTarget)} kg`}</dd></div>
                          </dl>
                          <details className="dashboard-frequency-details">
                            <summary>Variación entre consultas</summary>
                            <ul>{doctorWeightProgress.changes.map((change) => (
                              <li key={`${change.date}-${change.absolute}`}>
                                {change.date}: {change.absolute > 0 ? '+' : ''}{formatNumber(change.absolute)} kg
                                {' · '}{change.percentage === null ? '—' : `${formatNumber(change.percentage)}%`}
                              </li>
                            ))}</ul>
                          </details>
                        </>
                      ) : (
                        <EmptyChart>{selectedPatient ? 'Registra mediciones para mostrar la evolución de peso.' : 'No hay pacientes asignados para mostrar.'}</EmptyChart>
                      )}
                    </div>
                  </article>
                  <article className="card dashboard-chart-card">
                    <div className="card-header">
                      <div className="title-group">
                        <ChartToggleButton
                          chartId="doctor-bmi-chart"
                          label="Clasificación de IMC"
                          expanded={Boolean(expandedCharts['doctor-bmi-chart'])}
                          onToggle={() => toggleChart('doctor-bmi-chart')}
                        />
                        <h3>Clasificación de IMC</h3>
                      </div>
                    </div>
                    <div id="doctor-bmi-chart" className="dashboard-chart-content" hidden={!expandedCharts['doctor-bmi-chart']}>
                      {isLoading ? (
                        <EmptyChart>Cargando mediciones de pacientes…</EmptyChart>
                      ) : (
                        <>
                          <p className="dashboard-chart-description">
                            {bmiDistribution.patients.length
                              ? 'Pacientes adultos con estatura y medición más reciente registradas.'
                              : 'Sin mediciones válidas todavía. Se muestra un ejemplo ficticio de 12 personas adultas.'}
                          </p>
                          <PieChart
                            ariaLabel={bmiDistribution.patients.length
                              ? 'Distribución de pacientes adultos por clasificación de IMC'
                              : 'Ejemplo ficticio de distribución de 12 personas por clasificación de IMC'}
                            items={bmiDistribution.patients.length
                              ? bmiDistribution.categories
                              : BMI_EXAMPLE_DISTRIBUTION}
                          />
                        </>
                      )}
                    </div>
                  </article>
                </>
              ) : (
                <>
                  <article className="card dashboard-chart-card">
                    <div className="card-header">
                      <div className="title-group">
                        <ChartToggleButton
                          chartId="patient-weight-progress"
                          label="Avance hacia mi objetivo"
                          expanded={Boolean(expandedCharts['patient-weight-progress'])}
                          onToggle={() => toggleChart('patient-weight-progress')}
                        />
                        <h3>Avance hacia mi objetivo</h3>
                      </div>
                      <span className="chart-range-pill">Mi plan nutricional</span>
                    </div>
                    <div id="patient-weight-progress" className="dashboard-chart-content" hidden={!expandedCharts['patient-weight-progress']}>
                      <WeightGoalProgressChart history={patientWeightProgress.goalProgressHistory} />
                      <dl className="dashboard-stat-summary">
                        <div><dt>Variación total</dt><dd>{patientWeightProgress.absoluteChange === null ? '—' : `${patientWeightProgress.absoluteChange > 0 ? '+' : ''}${formatNumber(patientWeightProgress.absoluteChange)} kg`}</dd></div>
                        <div><dt>Variación porcentual</dt><dd>{patientWeightProgress.percentageChange === null ? '—' : `${formatNumber(patientWeightProgress.percentageChange)}%`}</dd></div>
                        <div><dt>Avance al objetivo</dt><dd>{patientWeightProgress.goalProgress === null ? '—' : `${formatNumber(patientWeightProgress.goalProgress)}%`}</dd></div>
                        <div><dt>Distancia al objetivo</dt><dd>{patientWeightProgress.distanceToTarget === null ? '—' : `${formatNumber(patientWeightProgress.distanceToTarget)} kg`}</dd></div>
                      </dl>
                      <details className="dashboard-frequency-details">
                        <summary>Variación entre consultas</summary>
                        <ul>{patientWeightProgress.changes.map((change) => (
                          <li key={`${change.date}-${change.absolute}`}>
                            {change.date}: {change.absolute > 0 ? '+' : ''}{formatNumber(change.absolute)} kg
                            {' · '}{change.percentage === null ? '—' : `${formatNumber(change.percentage)}%`}
                          </li>
                        ))}</ul>
                      </details>
                    </div>
                  </article>
                  <article className="card dashboard-chart-card">
                    <div className="card-header">
                      <div className="title-group">
                        <ChartToggleButton
                          chartId="patient-nutrition-radar"
                          label="Indicadores nutricionales"
                          expanded={Boolean(expandedCharts['patient-nutrition-radar'])}
                          onToggle={() => toggleChart('patient-nutrition-radar')}
                        />
                        <h3>Indicadores nutricionales</h3>
                      </div>
                    </div>
                    <div id="patient-nutrition-radar" className="dashboard-chart-content" hidden={!expandedCharts['patient-nutrition-radar']}>
                      <p className="dashboard-chart-description">Cumplimiento normalizado respecto a los objetivos definidos por tu nutriólogo.</p>
                      <RadarChart summary={radarSummary} />
                      <dl className="dashboard-stat-summary">
                        <div><dt>Cumplimiento promedio</dt><dd>{radarSummary.average === null ? '—' : `${formatNumber(radarSummary.average)}%`}</dd></div>
                        <div><dt>Desviación estándar</dt><dd>{radarSummary.standardDeviation === null ? '—' : `${formatNumber(radarSummary.standardDeviation)}%`}</dd></div>
                        <div><dt>Mayor cumplimiento</dt><dd>{radarSummary.maximum ? `${radarSummary.maximum.label} (${formatNumber(radarSummary.maximum.completion)}%)` : '—'}</dd></div>
                        <div><dt>Menor cumplimiento</dt><dd>{radarSummary.minimum ? `${radarSummary.minimum.label} (${formatNumber(radarSummary.minimum.completion)}%)` : '—'}</dd></div>
                      </dl>
                      <ul className="dashboard-radar-values" aria-label="Cumplimiento por indicador">
                        {radarSummary.values.map((item) => (
                          <li key={item.key} title={`${item.label}: ${item.completion === null ? 'sin datos' : `${formatNumber(item.completion)}% de cumplimiento; brecha ${formatNumber(item.gap)}%`}`}>
                            <span>{item.label}</span>
                            <strong>{item.completion === null ? '—' : `${formatNumber(item.completion)}%`}</strong>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                </>
              )}
            </section>
            {isDoctor && selectedPatient && (
              <article className="card dashboard-chart-card dashboard-progress-entry">
                <div className="card-header">
                  <div className="title-group"><FiFileText className="accent-icon" aria-hidden="true" /><h3>Registrar seguimiento nutricional</h3></div>
                </div>
                <p className="dashboard-chart-description">Guarda el peso, la estatura y los seis indicadores actuales junto a sus objetivos. La fecha registrada no puede ser futura.</p>
                <ProgressEntryForm
                  key={selectedPatient.id}
                  onSaved={(updatedPatient) => {
                    setDoctorPatients((currentPatients) => currentPatients.map((patient) => (
                      patient.id === updatedPatient.id ? updatedPatient : patient
                    )));
                  }}
                  patient={selectedPatient}
                />
              </article>
            )}
            <section className="dashboard-tips-grid" aria-label="Consejos de nutrición">
              <article className="card tips-card">
                <div className="card-header">
                  <div className="title-group"><FiHeart className="accent-icon" aria-hidden="true" /><h3>Consejos de nutrición</h3></div>
                  {canGo('/alimentos') && <Link to="/alimentos" className="filter-pill link-pill">Catálogo <FiArrowUpRight aria-hidden="true" /></Link>}
                </div>
                <div className="tips-body">
                  <div className="bowl-img" aria-hidden="true"><img src={bowlImage} alt="" width="260" height="233" loading="lazy" decoding="async" /></div>
                  <div className="tips-text"><p>Incluye más alimentos ricos en fibra, como frutas, verduras y semillas.</p><div className="tips-actions"><span className="tag-pill">🌿 Salud digestiva</span></div></div>
                </div>
              </article>
            </section>
          </>
        ) : (
          <>
          <section className="middle-row" aria-label="Analítica y consejos">
            <article className="card analytics-card">
              <div className="card-header">
                <div className="title-group"><FiBarChart2 className="accent-icon" aria-hidden="true" /><h3>Tu plan nutricional</h3></div>
              </div>
              <div className="guest-plan-prompt">
                <p>Inicia sesión para tener un plan nutricional: tu nutriólogo te asignará un plan de alimentación, tus alimentos y tus consultas.</p>
                <button className="btn-primary small" type="button" onClick={onRequireLogin}>Iniciar sesión →</button>
              </div>
            </article>
            <article className="card tips-card">
              <div className="card-header">
                <div className="title-group"><FiHeart className="accent-icon" aria-hidden="true" /><h3>Consejos de nutrición</h3></div>
              </div>
              <div className="tips-body">
                <div className="bowl-img" aria-hidden="true"><img src={bowlImage} alt="" width="260" height="233" loading="lazy" decoding="async" /></div>
                <div className="tips-text"><p>Incluye más alimentos ricos en fibra, como frutas, verduras y semillas.</p><div className="tips-actions"><span className="tag-pill">🌿 Salud digestiva</span></div></div>
              </div>
            </article>
          </section>
          </>
        )}

        <section className="bottom-row" aria-label="Seguimientos y acciones">
          <article className="card appointment-card">
            <div className="card-header">
              <div className="title-group">
                <FiClock className="accent-icon" aria-hidden="true" />
                <h3>{isDoctor ? 'Seguimientos recientes' : 'Mi consulta'}</h3>
              </div>
              {canGo('/consultas') && (
                <Link to="/consultas" className="link-action">
                  {isDoctor ? 'Ver consultas' : (upcomingConsultas.length ? 'Mis consultas' : 'Solicitar')} →
                </Link>
              )}
            </div>
            {isDoctor && recentPatients.length ? (
              <div className="appointment-item">
                <div className="date-box"><FiUser aria-hidden="true" /></div>
                <div className="appt-details">
                  <h4>{recentPatients[0].name}</h4>
                  <p>{recentPatients[0].reason || 'Motivo de consulta pendiente'}</p>
                </div>
              </div>
            ) : !isDoctor && upcomingConsultas.length ? (
              <div className="appointment-item">
                <div className="date-box"><FiCalendar aria-hidden="true" /></div>
                <div className="appt-details">
                  <h4>{upcomingConsultas[0].type}</h4>
                  <p>{formatDate(upcomingConsultas[0].date)} · {formatTime(upcomingConsultas[0].time)} · {upcomingConsultas[0].status}</p>
                </div>
              </div>
            ) : (
              <p className="bottom-empty">
                {isLoading && isDoctor
                  ? 'Cargando pacientes…'
                  : isDoctor
                    ? 'Sin seguimientos recientes.'
                    : user
                      ? 'Aún no tienes consultas. Solicita una cuando la necesites.'
                      : 'Inicia sesión para solicitar y ver tus consultas.'}
              </p>
            )}
          </article>

          <article className="card upcoming-appointments-card">
            <div className="card-header">
              <div className="title-group">
                <FiCalendar className="accent-icon" aria-hidden="true" />
                <h3>Próximas citas</h3>
              </div>
              {canGo('/calendario') && (
                <Link to="/calendario" className="link-action">Calendario →</Link>
              )}
            </div>
            {(isDoctor ? upcomingConsultas : upcomingConsultas.slice(1)).length ? (
              <ul className="dashboard-upcoming-list">
                {(isDoctor ? upcomingConsultas : upcomingConsultas.slice(1)).slice(0, 3).map((consulta) => (
                  <li key={consulta.id}>
                    <strong>{formatDate(consulta.date)} · {formatTime(consulta.time)}</strong>
                    <span>{isDoctor ? `${consulta.patient?.name} · ` : ''}{consulta.type}</span>
                    <em className={`dashboard-upcoming-status status-${consulta.status.toLowerCase()}`}>{consulta.status}</em>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="appointment-empty">
                <FiCalendar aria-hidden="true" />
                <p>{isDoctor || upcomingConsultas.length === 0 ? 'No hay citas próximas programadas.' : 'No tienes más citas próximas.'}</p>
              </div>
            )}
          </article>

          {isDoctor ? (
            <article className="card bmi-card">
              <div className="card-header">
                <div className="title-group">
                  <FiActivity className="accent-icon" aria-hidden="true" />
                  <h3>Datos antropométricos disponibles</h3>
                </div>
              </div>
              <div className="bmi-body">
                <strong className="bmi-value">{bmiDistribution.patients.length}</strong>
                <span className="dashboard-bmi-count-label">pacientes adultos con medición</span>
              </div>
              <p className="review-caption">La gráfica de IMC usa el peso más reciente y la estatura registrada.</p>
            </article>
          ) : (
            <article className="card assigned-doctor-card">
              <div className="card-header">
                <div className="title-group">
                  <FiUser className="accent-icon" aria-hidden="true" />
                  <h3>Nutriólogo asignado</h3>
                </div>
              </div>
              {assignedDoctor ? (
                <div className="assigned-doctor-body">
                  <span className="assigned-doctor-avatar" aria-hidden="true">
                    {assignedDoctor.avatar
                      ? <img alt="" src={assignedDoctor.avatar} />
                      : assignedDoctor.name.trim().charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <strong>{assignedDoctor.name}</strong>
                    {(assignedDoctor.professionalTitle || assignedDoctor.specialty) && (
                      <span>{[assignedDoctor.professionalTitle, assignedDoctor.specialty].filter(Boolean).join(' · ')}</span>
                    )}
                    {assignedDoctor.professionalLicense && <small>Cédula: {assignedDoctor.professionalLicense}</small>}
                    {assignedDoctor.phone && <small>Tel. / WhatsApp: {assignedDoctor.phone}</small>}
                    <small>{assignedDoctor.email}</small>
                  </div>
                </div>
              ) : (
                <p className="bottom-empty">
                  {user
                    ? 'Aún no tienes un nutriólogo asignado. Un administrador te asignará uno pronto.'
                    : 'Inicia sesión para ver a tu nutriólogo asignado.'}
                </p>
              )}
            </article>
          )}

          <article className="card cta-card">
            <div className="cta-content">
              <FiHeart className="accent-icon" aria-hidden="true" />
              <h3>Pequeños cambios,<br />grandes resultados</h3>
              <div className="cta-actions">
                {canGo('/planes-nutricionales') ? (
                  <Link className="btn-primary small" to="/planes-nutricionales">
                    Ver planes nutricionales →
                  </Link>
                ) : (
                  <button className="btn-primary small" type="button" onClick={onRequireLogin}>
                    Iniciar sesión →
                  </button>
                )}
              </div>
            </div>
          </article>
        </section>
      </div>
    );
  }

}

export default Dashboard;
