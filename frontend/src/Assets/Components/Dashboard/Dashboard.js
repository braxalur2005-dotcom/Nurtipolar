import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  FiActivity,
  FiArrowUpRight,
  FiBarChart2,
  FiCalendar,
  FiClock,
  FiDollarSign,
  FiFileText,
  FiHeart,
  FiLock,
  FiShield,
  FiUser,
  FiUsers,
} from 'react-icons/fi';
import otterAppleImage from '../../Picture/nutria-manzana.webp';
import bowlImage from '../../Picture/bowl-chia.webp';
import { getConsultas, getFoods, getPlans } from '../Login/clinicalApi.js';
import MacroChart from '../../../Pages/PlanesNutricionales/MacroChart.js';
import { formatDate, formatTime, todayIso } from '../../../Pages/Consultas/consultaUtils.js';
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

// Ilustración del hero: nutria con manzana, anillo verde completo a su alrededor
// (la mitad de atrás va detrás de la nutria y la de adelante, delante) y un corazón con latido.
function HeroOtter() {
  return (
    <div className="hero-otter" aria-hidden="true">
      <svg className="hero-otter-ring hero-otter-ring-back" viewBox="0 0 400 400" focusable="false">
        <defs>
          <linearGradient id="heroRingGradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#b6ffd2" />
            <stop offset="1" stopColor="#2fd685" />
          </linearGradient>
        </defs>
        <g transform="rotate(-12 200 200)">
          <ellipse cx="200" cy="200" rx="184" ry="166" fill="none" stroke="url(#heroRingGradient)" strokeWidth="3" strokeDasharray="1 0" pathLength="100" strokeOpacity="0.55" />
        </g>
      </svg>
      <img className="hero-otter-img" src={otterAppleImage} alt="" width="326" height="300" fetchPriority="high" decoding="async" />
      <svg className="hero-otter-ring hero-otter-ring-front" viewBox="0 0 400 400" focusable="false">
        <g transform="rotate(-12 200 200)">
          <path d="M 12 200 A 184 166 0 0 0 388 200" fill="none" stroke="url(#heroRingGradient)" strokeWidth="4" strokeLinecap="round" />
          <path d="M 12 200 A 184 166 0 0 0 388 200" fill="none" stroke="#9dffc6" strokeWidth="9" strokeLinecap="round" strokeOpacity="0.22" />
        </g>
      </svg>
      <svg className="hero-otter-heart" viewBox="0 0 64 64" focusable="false">
        <path d="M32 55 C 10 40 4 26 11 16 C 17 8 28 10 32 19 C 36 10 47 8 53 16 C 60 26 54 40 32 55 Z" fill="rgba(47,214,133,0.16)" stroke="#5ff0ad" strokeWidth="2.4" strokeLinejoin="round" />
        <polyline points="9,33 22,33 26,25 31,42 36,28 39,33 55,33" fill="none" stroke="#d9ffe9" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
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
  useEffect(() => {
    if (!user || !['usuario', 'medico'].includes(user.role)) return undefined;
    let isMounted = true;
    const loadConsultas = () => getConsultas()
      .then((items) => {
        if (isMounted) setConsultas(items);
      })
      .catch(() => {});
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
  // Datos del paciente: su plan y los alimentos que su nutriólogo le asignó
  const [plans, setPlans] = useState([]);
  const [foods, setFoods] = useState([]);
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
      request = getUsers().then((loadedAccounts) => {
        if (isMounted) setAccounts(loadedAccounts);
      });
    } else if (role === 'medico') {
      request = getDoctorPatients().then((patients) => {
        if (isMounted) setDoctorPatients(patients);
      });
    } else if (role === 'usuario' && user) {
      request = Promise.all([
        getMedicalRecord(),
        getPlans().catch(() => []),
        getFoods().catch(() => []),
      ]).then(([{ record }, planList, foodList]) => {
        if (!isMounted) return;
        setPersonalRecord(record);
        setPlans(planList);
        setFoods(foodList);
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
    const activeAccounts = accounts.filter((account) => account.isActive !== false).length;
    const maxRoleCount = Math.max(1, ...accountCounts.map(({ total }) => total));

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
          <Metric detail={`${activeAccounts} activas`} icon={FiUsers} label="Cuentas administradas" value={isLoading ? '—' : accounts.length} />
          <Metric detail="Personal de atención" icon={FiHeart} label="Nutriólogos" value={isLoading ? '—' : doctors.length} tone="is-green" />
          <Metric detail="Cuentas de pacientes" icon={FiUser} label="Usuarios" value={isLoading ? '—' : patients.length} tone="is-violet" />
          <Metric detail="Solo cuentas de usuario" icon={FiLock} label="Bloqueados" value={isLoading ? '—' : blockedPatients.length} tone="is-rose" />
        </section>
        <section className="dashboard-insights-grid">
          <article className="dashboard-panel role-distribution">
            <div className="dashboard-panel-heading">
              <div><p className="dashboard-eyebrow">DIRECTORIO</p><h3>Distribución de cuentas</h3></div>
              <FiActivity aria-hidden="true" />
            </div>
            {accountCounts.filter(({ key }) => key !== 'administrador').map((item) => (
              <div className="role-bar-row" key={item.key}>
                <div><span>{item.label}</span><strong>{item.total}</strong></div>
                <div className="role-bar-track" aria-label={`${item.label}: ${item.total}`}>
                  <span className={`role-bar-fill role-${item.key}`} style={{ width: `${(item.total / maxRoleCount) * 100}%` }} />
                </div>
              </div>
            ))}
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
    const patientsWithReason = doctorPatients.filter((patient) => patient.reason);
    const patientsWithoutReason = doctorPatients.length - patientsWithReason.length;
    const recentPatients = doctorPatients.slice(0, 3);
    const documentedPercentage = doctorPatients.length
      ? Math.round((patientsWithReason.length / doctorPatients.length) * 100)
      : 0;
    const lastWeek = Date.now() - (7 * 24 * 60 * 60 * 1000);
    const recentlyUpdated = doctorPatients.filter((patient) => {
      const updatedAt = Date.parse(patient.updatedAt || '');
      return Number.isFinite(updatedAt) && updatedAt >= lastWeek && updatedAt <= Date.now();
    }).length;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const chartDayLabels = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - index));
      return date.toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', '');
    });
    const dailyUpdates = Array(7).fill(0);
    doctorPatients.forEach((patient) => {
      const updatedAt = new Date(patient.updatedAt);
      if (Number.isNaN(updatedAt.getTime())) return;
      updatedAt.setHours(0, 0, 0, 0);
      const daysAgo = Math.floor((today.getTime() - updatedAt.getTime()) / (24 * 60 * 60 * 1000));
      if (daysAgo >= 0 && daysAgo < dailyUpdates.length) dailyUpdates[dailyUpdates.length - daysAgo - 1] += 1;
    });
    const maxDailyUpdates = Math.max(1, ...dailyUpdates);
    const chartPoints = dailyUpdates.map((count, index) => ({
      x: 20 + (index * 60),
      y: 112 - ((count / maxDailyUpdates) * 78),
    }));
    const chartLine = chartPoints
      .map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'} ${x} ${y}`)
      .join(' ');
    const chartArea = `${chartLine} L 380 120 L 20 120 Z`;
    const doctorKpis = [
      { icon: FiUsers, value: doctorPatients.length, label: 'Pacientes activos', detail: 'Expedientes asignados', to: '/pacientes' },
      { icon: FiFileText, value: patientsWithReason.length, label: 'Consultas registradas', detail: 'Con motivo de consulta', to: '/consultas' },
      { icon: FiHeart, value: `${documentedPercentage}%`, label: 'Expedientes al día', detail: 'Motivo de consulta registrado', to: '/pacientes' },
      { icon: FiClock, value: patientsWithoutReason, label: 'Por revisar', detail: 'Pendientes de seguimiento', to: '/consultas' },
    ];
    // El paciente no ve su expediente (lo gestiona su nutriólogo): su panel gira en torno a su plan y sus citas
    const isPatient = !isDoctor && Boolean(user);
    const activePlan = plans.find((plan) => plan.status !== 'Finalizado') || plans[0] || null;
    const nextConsulta = upcomingConsultas[0];
    const patientKpis = [
      { icon: FiCalendar, value: nextConsulta ? formatDate(nextConsulta.date) : 'Sin citas', label: 'Próxima consulta', detail: nextConsulta ? formatTime(nextConsulta.time) : 'Solicita una consulta' },
      { icon: FiHeart, value: activePlan ? activePlan.goal : 'Sin plan', label: 'Plan nutricional', detail: activePlan ? activePlan.name : 'Tu nutriólogo aún no te asigna uno' },
      { icon: FiActivity, value: `${activePlan ? activePlan.adherence : 0}%`, label: 'Adherencia al plan', detail: 'Qué tanto sigues tu plan' },
      { icon: FiFileText, value: foods.length, label: 'Alimentos asignados', detail: 'Recomendados por tu nutriólogo' },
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
    const progressPercentage = isDoctor
      ? documentedPercentage
      : isPatient ? (activePlan ? activePlan.adherence : 0) : personalCompletion;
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
            <Link className="btn-primary" to={dashboardAction.to}>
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

        <section className="middle-row" aria-label="Analítica y consejos">
          <article className="card analytics-card">
            <div className="card-header">
              <div className="title-group">
                <FiBarChart2 className="accent-icon" aria-hidden="true" />
                <h3>{isDoctor ? 'Resumen de pacientes' : isPatient ? 'Mi plan nutricional' : 'Tu plan nutricional'}</h3>
              </div>
              {!isPatient && user && <span className="chart-range-pill">Esta semana</span>}
            </div>
            {!user ? (
              <div className="guest-plan-prompt">
                <p>Inicia sesión para tener un plan nutricional: tu nutriólogo te asignará un plan de alimentación, tus alimentos y tus consultas.</p>
                <button className="btn-primary small" type="button" onClick={onRequireLogin}>Iniciar sesión →</button>
              </div>
            ) : (
            <div className="analytics-body">
              {isPatient ? (
                <div className="line-chart-container patient-plan-chart">
                  {activePlan
                    ? <MacroChart plan={activePlan} />
                    : <p className="bottom-empty">Tu nutriólogo aún no te asigna un plan nutricional. Cuando lo haga, aquí verás tus carbohidratos, proteínas y grasas.</p>}
                </div>
              ) : (
              <div className="line-chart-container">
                <svg
                  viewBox="0 0 400 130"
                  className="area-chart"
                  role="img"
                  aria-label={isDoctor
                    ? `${recentlyUpdated} expedientes actualizados en los últimos siete días`
                    : `Progreso del expediente personal: ${personalCompletion}%`}
                >
                  <defs>
                    <linearGradient id="greenGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6ef2a3" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#6ef2a3" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[35, 62, 89, 116].map((y) => (
                    <line key={y} x1="20" y1={y} x2="380" y2={y} className="chart-grid-line" />
                  ))}
                  <path d={chartArea} fill="url(#greenGrad)" />
                  <path d={chartLine} className="chart-line" />
                  {chartPoints.map(({ x, y }) => (
                    <circle key={x} cx={x} cy={y} r="4" className="chart-point" />
                  ))}
                </svg>
                <div className="x-axis">
                  {chartDayLabels.map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}
                </div>
              </div>
              )}
              <div className="donut-container">
                <div
                  className="donut-ring"
                  style={{ '--progress': `${progressPercentage}%` }}
                  role="img"
                  aria-label={isDoctor
                    ? `${documentedPercentage}% de pacientes con motivo registrado`
                    : isPatient
                      ? `${progressPercentage}% de adherencia a tu plan nutricional`
                      : `${personalCompletion}% del expediente personal completado`}
                >
                  <div className="donut-inner">
                    <strong>{isLoading && isDoctor ? '—' : `${progressPercentage}%`}</strong>
                    <span>{isPatient ? 'Adherencia al plan' : 'Cumplimiento General'}</span>
                  </div>
                </div>
              </div>
            </div>
            )}
          </article>

          <article className="card tips-card">
            <div className="card-header">
              <div className="title-group">
                <FiHeart className="accent-icon" aria-hidden="true" />
                <h3>Consejos de nutrición</h3>
              </div>
              {canGo('/alimentos') && (
                <Link to="/alimentos" className="filter-pill link-pill">
                  Catálogo <FiArrowUpRight aria-hidden="true" />
                </Link>
              )}
            </div>
            <div className="tips-body">
              <div className="bowl-img" aria-hidden="true"><img src={bowlImage} alt="" width="260" height="233" loading="lazy" decoding="async" /></div>
              <div className="tips-text">
                <p>Incluye más alimentos ricos en fibra, como frutas, verduras y semillas.</p>
                <div className="tips-actions">
                  <span className="tag-pill">🌿 Salud digestiva</span>
                </div>
              </div>
            </div>
          </article>
        </section>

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
                  <h3>IMC del paciente</h3>
                </div>
              </div>
              <div className="bmi-body">
                <strong className="bmi-value">—</strong>
                <div className="bmi-bar bmi-bar-empty" aria-hidden="true">
                  <div className="bmi-thumb" />
                </div>
              </div>
              <p className="review-caption">Consulta y registra mediciones de peso y talla en Pacientes.</p>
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
