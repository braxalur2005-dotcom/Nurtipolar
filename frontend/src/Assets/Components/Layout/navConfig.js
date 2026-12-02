// Menú lateral por rol.
// Calendario y Reportes: nutriólogo/paciente (calendario) y superusuario. Finanzas: solo superusuario.
// "invitado" = visitante sin sesión iniciada.
// Cualquier sección que no aparezca en la lista de un rol queda oculta
// y, además, su ruta se bloquea en Layout.js.

export const NAV_ITEMS = {
  dashboard: { to: '/', label: 'Dashboard', end: true },
  expediente: { to: '/expediente-medico', label: 'Expediente médico' },
  pacientes: { to: '/pacientes', label: 'Pacientes' },
  planes: { to: '/planes-nutricionales', label: 'Planes nutricionales' },
  alimentos: { to: '/alimentos', label: 'Alimentos' },
  consultas: { to: '/consultas', label: 'Consultas' },
  calendario: { to: '/calendario', label: 'Calendario' },
  solicitudes: { to: '/solicitudes', label: 'Solicitudes' },
  reportes: { to: '/reportes', label: 'Reportes' },
  usuarios: { to: '/usuarios', label: 'Usuarios' },
  finanzas: { to: '/finanzas', label: 'Finanzas' },
  perfil: { to: '/perfil', label: 'Perfil' },
  configuracion: { to: '/configuracion', label: 'Configuración' },
};

// El paciente no ve la sección de expediente médico: la gestiona su nutriólogo
const PATIENT_SECTIONS = [
  'dashboard',
  'planes',
  'alimentos',
  'consultas',
  'calendario',
  'solicitudes',
  'perfil',
  'configuracion',
];

const DOCTOR_SECTIONS = [
  'dashboard',
  'expediente',
  'pacientes',
  'solicitudes',
  'planes',
  'alimentos',
  'consultas',
  'calendario',
  'perfil',
  'configuracion',
];

// Administrador: gestión sin calendario, reportes ni finanzas
const ADMIN_SECTIONS = [
  'dashboard',
  'expediente',
  'pacientes',
  'solicitudes',
  'planes',
  'alimentos',
  'consultas',
  'usuarios',
  'perfil',
  'configuracion',
];

// Superusuario: todo lo del administrador + calendario, reportes y finanzas (exclusiva)
const SUPERUSER_SECTIONS = [
  'dashboard',
  'expediente',
  'pacientes',
  'solicitudes',
  'planes',
  'alimentos',
  'consultas',
  'calendario',
  'reportes',
  'usuarios',
  'finanzas',
  'perfil',
  'configuracion',
];

export const SECTIONS_BY_ROLE = {
  // El invitado ve Planes y Alimentos, pero ambos le piden iniciar sesión
  invitado: ['dashboard', 'expediente', 'planes', 'alimentos', 'configuracion'],
  usuario: PATIENT_SECTIONS,
  medico: DOCTOR_SECTIONS,
  administrador: ADMIN_SECTIONS,
  superusuario: SUPERUSER_SECTIONS,
};

export const ROLE_LABELS = {
  invitado: 'Invitado',
  usuario: 'Paciente',
  medico: 'Nutriólogo',
  administrador: 'Administrador',
  superusuario: 'Superusuario',
};

export function getRoleKey(isSignedIn, role) {
  if (!isSignedIn) return 'invitado';
  return SECTIONS_BY_ROLE[role] ? role : 'usuario';
}

export function getNavItems(roleKey) {
  return (SECTIONS_BY_ROLE[roleKey] || SECTIONS_BY_ROLE.invitado).map((key) => ({
    key,
    ...NAV_ITEMS[key],
  }));
}

const ALL_SECTION_PATHS = Object.values(NAV_ITEMS).map(({ to }) => to);

// Una ruta está bloqueada si es una sección de la app que el rol no tiene en su menú.
export function isPathBlocked(roleKey, pathname) {
  if (!ALL_SECTION_PATHS.includes(pathname)) return false;
  return !getNavItems(roleKey).some(({ to }) => to === pathname);
}
