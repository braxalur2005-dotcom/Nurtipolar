import { Link, useOutletContext } from 'react-router-dom';
import { FiArrowUpRight, FiFileText, FiLock, FiShield, FiUser, FiUsers } from 'react-icons/fi';
import { ROLE_LABELS, getNavItems, getRoleKey } from '../../Assets/Components/Layout/navConfig.js';
import '../AdminPages.css';

function Configuracion() {
  const { user } = useOutletContext();
  const roleKey = getRoleKey(Boolean(user), user?.role);
  const allowedPaths = getNavItems(roleKey).map(({ to }) => to);
  const sections = [
    {
      icon: FiUser,
      eyebrow: 'CUENTA PERSONAL',
      title: 'Mi perfil',
      description: 'Mantén actualizado el nombre y la foto que aparecen en tu cuenta.',
      action: 'Editar perfil',
      to: '/perfil',
    },
    {
      icon: FiUsers,
      eyebrow: 'ACCESO Y ROLES',
      title: 'Administración de cuentas',
      description: 'Revisa administradores, nutriólogos y usuarios, y gestiona sus permisos.',
      action: 'Administrar cuentas',
      to: '/usuarios',
    },
    {
      icon: FiFileText,
      eyebrow: 'INFORMACIÓN CLÍNICA',
      title: 'Expedientes médicos',
      description: 'Consulta expedientes y verifica la asignación del nutriólogo tratante.',
      action: 'Abrir expedientes',
      to: '/expediente-medico',
    },
  ];

  const visibleSections = sections.filter(({ to }) => allowedPaths.includes(to));

  return (
    <div className="settings-page">
      <header className="admin-page-heading">
        <div>
          <p className="admin-page-eyebrow">PREFERENCIAS Y CONTROL</p>
          <h2>Configuración</h2>
          <p>Administra tu cuenta y encuentra los controles principales del sistema.</p>
        </div>
        <span className="admin-page-pill">{ROLE_LABELS[roleKey]}</span>
      </header>

      <section className="settings-account-card" aria-label="Cuenta activa">
        <span className="settings-icon"><FiShield aria-hidden="true" /></span>
        <div>
          <p className="admin-page-eyebrow">{user ? 'SESIÓN ACTIVA' : 'SESIÓN NO INICIADA'}</p>
          <h3>{user?.name || 'Invitado'}</h3>
          <span>{user?.email || 'Inicia sesión para acceder a más secciones'}</span>
        </div>
        {user && (
          <span className="settings-account-status"><FiLock aria-hidden="true" /> Acceso protegido</span>
        )}
      </section>

      <section className="settings-sections" aria-label="Opciones de configuración">
        {visibleSections.map(({ icon: Icon, eyebrow, title, description, action, to }) => (
          <article className="settings-card" key={title}>
            <span className="settings-icon"><Icon aria-hidden="true" /></span>
            <div className="settings-card-copy">
              <p className="admin-page-eyebrow">{eyebrow}</p>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
            <Link to={to}>{action}<FiArrowUpRight aria-hidden="true" /></Link>
          </article>
        ))}
      </section>
    </div>
  );
}

export default Configuracion;
