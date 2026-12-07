import { Suspense, useEffect, useMemo, useState } from 'react';
import { Link, Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  FiBarChart2,
  FiCalendar,
  FiDollarSign,
  FiEye,
  FiEyeOff,
  FiFileText,
  FiHome,
  FiInbox,
  FiLogIn,
  FiLogOut,
  FiMenu,
  FiSettings,
  FiUser,
  FiUsers,
} from 'react-icons/fi';
import brandImage from '../../Picture/nutripolar-sidebar-transparent.png';
import mobileBrandImage from '../../Picture/nutripolar-sidebar-mobile.png';
import Login from '../Login/Login.js';
import { changePassword, getCurrentUser, logoutUser } from '../Login/authStore.js';
import { exitDemoMode, isDemoModeActive } from '../Login/demoStore.js';
import { getPasswordPolicyError } from '../Login/passwordPolicy.js';
import PatientSearch from './PatientSearch.js';
import NotificationBell from './NotificationBell.js';
import HelpMenu from './HelpMenu.js';
import { ROLE_LABELS, getNavItems, getRoleKey, isPathBlocked } from './navConfig.js';
import './Layout.css';
import './CardArt.css';

function AppleIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-4 1.44-5 2-1-.56-2.78-2-5-2a4.9 4.9 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06Z" />
      <path d="M10 2c1 .5 2 2 2 5" />
    </svg>
  );
}

function PlanIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
      <line x1="16" x2="16" y1="2" y2="6" />
      <line x1="8" x2="8" y1="2" y2="6" />
      <line x1="3" x2="21" y1="10" y2="10" />
      <path d="m9 16 2 2 4-4" />
    </svg>
  );
}

function ConsultIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
      <path d="M12 11v6" />
      <path d="M9 14h6" />
    </svg>
  );
}

const NAV_ICONS = {
  dashboard: FiHome,
  expediente: FiFileText,
  pacientes: FiUsers,
  solicitudes: FiInbox,
  planes: PlanIcon,
  alimentos: AppleIcon,
  consultas: ConsultIcon,
  calendario: FiCalendar,
  reportes: FiBarChart2,
  usuarios: FiUsers,
  finanzas: FiDollarSign,
  perfil: FiUser,
  configuracion: FiSettings,
};

function PasswordChangeDialog({ onComplete }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    const policyError = getPasswordPolicyError(newPassword);
    if (policyError) {
      setError(policyError);
      return;
    }
    setIsSubmitting(true);
    try {
      await changePassword({ currentPassword, newPassword });
      onComplete();
    } catch (requestError) {
      setError(requestError.message || 'No se pudo actualizar la contraseña.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="password-change-overlay">
      <section
        className="password-change-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="password-change-title"
      >
        <h2 id="password-change-title">Crea tu contraseña personal</h2>
        <p>Por seguridad, debes cambiar la contraseña temporal antes de continuar.</p>
        <form onSubmit={handleSubmit}>
          <label htmlFor="current-password">Contraseña actual</label>
          <input
            autoComplete="current-password"
            id="current-password"
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
            type="password"
            value={currentPassword}
          />
          <label htmlFor="new-password">Nueva contraseña</label>
          <div className="password-eye-field">
            <input
              autoComplete="new-password"
              id="new-password"
              maxLength={16}
              minLength={12}
              onChange={(event) => setNewPassword(event.target.value)}
              required
              type={showNewPassword ? 'text' : 'password'}
              value={newPassword}
            />
            <button
              aria-label={showNewPassword ? 'Ocultar nueva contraseña' : 'Mostrar nueva contraseña'}
              aria-pressed={showNewPassword}
              onClick={() => setShowNewPassword((visible) => !visible)}
              type="button"
            >
              {showNewPassword ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
            </button>
          </div>
          <label htmlFor="confirm-new-password">Confirmar nueva contraseña</label>
          <div className="password-eye-field">
            <input
              autoComplete="new-password"
              id="confirm-new-password"
              maxLength={16}
              minLength={12}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              type={showConfirmPassword ? 'text' : 'password'}
              value={confirmPassword}
            />
            <button
              aria-label={showConfirmPassword ? 'Ocultar confirmación de contraseña' : 'Mostrar confirmación de contraseña'}
              aria-pressed={showConfirmPassword}
              onClick={() => setShowConfirmPassword((visible) => !visible)}
              type="button"
            >
              {showConfirmPassword ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
            </button>
          </div>
          {confirmPassword && (
            <p
              className={`password-match-hint${newPassword === confirmPassword ? ' is-match' : ' is-mismatch'}`}
              role="status"
            >
              {newPassword === confirmPassword ? 'Las contraseñas coinciden.' : 'Las contraseñas todavía no coinciden.'}
            </p>
          )}
          <p className="password-change-guidance">
            12–16 caracteres, mayúscula, minúscula, número y carácter especial; sin números consecutivos.
          </p>
          {error && <p className="password-change-error" role="alert">{error}</p>}
          <button disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Actualizando…' : 'Guardar contraseña'}
          </button>
        </form>
      </section>
    </div>
  );
}

function SidebarLink({ to, icon: Icon, label, end = false }) {
  return (
    <NavLink to={to} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} end={end}>
      <Icon aria-hidden="true" /><span>{label}</span>
    </NavLink>
  );
}

function Layout() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [signedInEmail, setSignedInEmail] = useState('');
  const [signedInName, setSignedInName] = useState('');
  const [signedInAvatar, setSignedInAvatar] = useState('');
  const [signedInProfile, setSignedInProfile] = useState({});
  const [signedInRole, setSignedInRole] = useState('');
  const [signedInMustChangePassword, setSignedInMustChangePassword] = useState(false);
  const [signedInId, setSignedInId] = useState('');
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [authError, setAuthError] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const isDoctor = signedInRole === 'medico';
  const roleKey = getRoleKey(isSignedIn, signedInRole);
  const navItems = getNavItems(roleKey);
  const isPageBlocked = isPathBlocked(roleKey, location.pathname);
  const signedInUser = useMemo(
    () => (isSignedIn
      ? {
        id: signedInId,
        name: signedInName,
        email: signedInEmail,
        avatar: signedInAvatar,
        ...signedInProfile,
        role: signedInRole,
      }
      : null),
    [isSignedIn, signedInAvatar, signedInEmail, signedInId, signedInName, signedInRole, signedInProfile],
  );

  const pageTitles = {
    '/': 'Panel principal',
    '/placeholder': 'Placeholder',
    '/reportes': 'Reportes',
    '/configuracion': 'Configuración',
    '/perfil': 'Perfil',
    '/expediente-medico': 'Expediente médico',
    '/usuarios': 'Administración de usuarios',
    '/pacientes': 'Pacientes',
    '/planes-nutricionales': 'Planes nutricionales',
    '/alimentos': 'Catálogo de alimentos',
    '/consultas': 'Gestión de consultas',
    '/calendario': 'Calendario',
    '/solicitudes': 'Solicitudes de pacientes',
    '/finanzas': 'Finanzas',
  };

  useEffect(() => {
    let isMounted = true;
    setIsDemoMode(isDemoModeActive());
    getCurrentUser().then((user) => {
      if (isMounted && user) {
        setSignedInId(user.id);
        setSignedInEmail(user.email);
        setSignedInName(user.name);
        setSignedInAvatar(user.avatar || '');
        setSignedInProfile({
          phone: user.phone || '',
          professionalTitle: user.professionalTitle || '',
          specialty: user.specialty || '',
          professionalLicense: user.professionalLicense || '',
          professionalBio: user.professionalBio || '',
          clinicAddress: user.clinicAddress || '',
        });
        setSignedInRole(user.role || 'usuario');
        setSignedInMustChangePassword(user.mustChangePassword === true);
        setIsSignedIn(true);
        setIsDemoMode(user.isDemo === true || isDemoModeActive());
      }
    }).catch((error) => {
      console.error('No se pudo recuperar la sesión:', error);
      if (isMounted) setAuthError('No se pudo comprobar la sesión actual.');
    });

    function handleKeyDown(event) {
      if (event.key === 'Escape') setIsLoginOpen(false);
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      isMounted = false;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  function handleLogin(user) {
    setAuthError('');
    setIsDemoMode(user.isDemo === true || isDemoModeActive());
    setSignedInId(user.id);
    setSignedInEmail(user.email);
    setSignedInName(user.name);
    setSignedInAvatar(user.avatar || '');
    setSignedInProfile({
      phone: user.phone || '',
      professionalTitle: user.professionalTitle || '',
      specialty: user.specialty || '',
      professionalLicense: user.professionalLicense || '',
      professionalBio: user.professionalBio || '',
      clinicAddress: user.clinicAddress || '',
    });
    setSignedInRole(user.role || 'usuario');
    setSignedInMustChangePassword(user.mustChangePassword === true);
    setIsSignedIn(true);
    setIsLoginOpen(false);
  }

  async function handleLogout() {
    try {
      await logoutUser();
      setIsSignedIn(false);
      setSignedInId('');
      setSignedInEmail('');
      setSignedInName('');
      setSignedInAvatar('');
      setSignedInProfile({});
      setSignedInRole('');
      setSignedInMustChangePassword(false);
      setAuthError('');
      // Siempre se vuelve al dashboard, sin importar en qué sección estabas
      navigate('/');
    } catch (error) {
      console.error('No se pudo cerrar la sesión:', error);
      setAuthError('No se pudo cerrar la sesión. Inténtalo de nuevo.');
    }
  }

  function handleExitDemoMode() {
    exitDemoMode();
    setIsDemoMode(false);
    setIsSignedIn(false);
    setSignedInId('');
    setSignedInEmail('');
    setSignedInName('');
    setSignedInAvatar('');
    setSignedInProfile({});
    setSignedInRole('');
    setSignedInMustChangePassword(false);
    setAuthError('');
    navigate('/');
  }

  return (
    <div className={`layout-shell${isSidebarCollapsed ? ' sidebar-collapsed' : ''}${navItems.length >= 8 ? ' nav-many' : ''}`}>
      <header className="topbar">
        <Link className="topbar-brand" to="/" aria-label="NutriPolar, ir al dashboard">
          <picture className="topbar-brand-picture">
            <source media="(max-width: 1024px)" srcSet={mobileBrandImage} />
            <img className="brand-logo" src={brandImage} alt="NutriPolar: Nutrición que te acompaña" width="768" height="768" decoding="async" />
          </picture>
        </Link>
        <button
          className="sidebar-toggle"
          type="button"
          aria-label={isSidebarCollapsed ? 'Expandir menú' : 'Contraer menú'}
          aria-controls="app-sidebar"
          aria-expanded={!isSidebarCollapsed}
          onClick={() => setIsSidebarCollapsed((isCollapsed) => !isCollapsed)}
        >
          <FiMenu aria-hidden="true" />
        </button>
        {isDoctor && location.pathname === '/' && (
          <PatientSearch />
        )}
        <div className="topbar-actions">
          {isDemoMode && (
            <div className="demo-mode-indicator">
              <span>Demostración local</span>
              <button type="button" onClick={handleExitDemoMode}>Salir</button>
            </div>
          )}
          <HelpMenu isSignedIn={isSignedIn} role={signedInRole} />
          <NotificationBell isSignedIn={isSignedIn} />
          <div className="user-menu" aria-label="Usuario actual">
            <span className="user-avatar">
              {signedInAvatar
                ? <img alt="" src={signedInAvatar} />
                : <FiUser aria-hidden="true" />}
            </span>
            <span className="user-identity">
              <span className={`user-name${isSignedIn ? '' : ' is-guest'}`}>
                {isSignedIn ? signedInName : 'Invitado'}
              </span>
              <span className="user-role-label">
                {isSignedIn ? ROLE_LABELS[roleKey] || signedInRole : 'Sesión no iniciada'}
              </span>
            </span>
          </div>
        </div>
      </header>

      <div className="layout-body">
        <aside className="sidebar" id="app-sidebar">
          <nav className="nav" aria-label="Menú principal">
            {navItems.map(({ key, to, label, end: isEnd }) => (
              <SidebarLink key={key} to={to} icon={NAV_ICONS[key]} label={label} end={isEnd} />
            ))}
          </nav>
          <div className="sidebar-footer">
            {authError && <p className="sidebar-auth-error" role="alert">{authError}</p>}
            <button
              className="nav-link sidebar-logout"
              type="button"
              onClick={isSignedIn ? handleLogout : () => setIsLoginOpen(true)}
            >
              {isSignedIn
                ? <FiLogOut aria-hidden="true" />
                : <FiLogIn aria-hidden="true" />}
              <span>{isSignedIn ? 'Cerrar sesión' : 'Iniciar sesión'}</span>
            </button>
          </div>
        </aside>

        <div className="main-panel">
          <main className="content">
            <h1 className="sr-only">{pageTitles[location.pathname] || 'Panel principal'}</h1>
          {isPageBlocked ? (
            <section className="users-access-denied" role="alert">
              <FiUsers aria-hidden="true" />
              <h2>Sección no disponible</h2>
              <p>
                {isSignedIn
                  ? 'Tu rol no tiene acceso a esta sección. Usa el menú lateral para navegar a las que sí tienes disponibles.'
                  : 'Inicia sesión para acceder a más secciones.'}
              </p>
            </section>
          ) : (
            <Suspense fallback={<div className="page-loading" role="status" aria-live="polite"><span className="page-loading-spinner" aria-hidden="true" /> Cargando…</div>}>
  <Outlet
                context={{
                  user: signedInUser,
                  onUserUpdate: (user) => {
                    setSignedInName(user.name);
                    setSignedInAvatar(user.avatar || '');
                    setSignedInEmail(user.email);
                    setSignedInProfile({
                      phone: user.phone || '',
                      professionalTitle: user.professionalTitle || '',
                      specialty: user.specialty || '',
                      professionalLicense: user.professionalLicense || '',
                      professionalBio: user.professionalBio || '',
                      clinicAddress: user.clinicAddress || '',
                    });
                  },
                  onRequireLogin: () => setIsLoginOpen(true),
                }}
              />
            </Suspense>
          )}
          </main>
        </div>
      </div>
      {isLoginOpen && (
        <Login
          onClose={() => setIsLoginOpen(false)}
          onLogin={handleLogin}
        />
      )}
      {isSignedIn && signedInMustChangePassword && (
        <PasswordChangeDialog onComplete={() => setSignedInMustChangePassword(false)} />
      )}
    </div>
  );
}

export default Layout;
