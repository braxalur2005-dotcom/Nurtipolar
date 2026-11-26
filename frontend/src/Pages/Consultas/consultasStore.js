// Almacén de consultas compartido entre roles.
// Aún no hay endpoint de consultas en el backend, así que las solicitudes se guardan en el
// localStorage del navegador: el paciente solicita y el médico la ve al abrir su panel
// (en el mismo navegador). Para que funcione entre dispositivos hará falta un endpoint.

import { INITIAL_CONSULTAS } from './consultaSeed.js';

const STORAGE_KEY = 'nutripolar.consultas.v1';
const STATUS_KEY = 'nutripolar.consultas.status.v1';

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sin almacenamiento disponible: la consulta solo vive durante la sesión de la página
  }
}

// yyyy-mm-dd (input date) -> dd/mm/aaaa (formato que usa toda la app)
export function toDisplayDate(isoDate) {
  const [year, month, day] = String(isoDate).split('-');
  return year && month && day ? `${day}/${month}/${year}` : String(isoDate);
}

export function isOwnConsulta(consulta, user) {
  if (!user) return false;
  return (consulta.patientId && consulta.patientId === user.id)
    || (consulta.email && user.email && consulta.email.toLowerCase() === user.email.toLowerCase());
}

// Todas las consultas, con los cambios de estado aplicados
export function getAllConsultas() {
  const statuses = readJson(STATUS_KEY, {});
  return [...readJson(STORAGE_KEY, []), ...INITIAL_CONSULTAS]
    .map((consulta) => ({ ...consulta, status: statuses[consulta.id] || consulta.status }));
}

// ¿La consulta le corresponde a este médico? Sí si está a su cargo, o si es una
// solicitud de un paciente que todavía no tiene médico asignado.
function belongsToDoctor(consulta, user) {
  if (consulta.doctorId) return consulta.doctorId === user.id;
  return consulta.doctor === 'Por asignar' || consulta.doctor === user.name;
}

// El paciente solo ve las suyas; el médico, las citas de sus pacientes;
// administrador y superusuario ven todas
export function getConsultasForUser(user) {
  const all = getAllConsultas();
  if (!user || user.role === 'usuario') return all.filter((consulta) => isOwnConsulta(consulta, user));
  if (user.role === 'medico') return all.filter((consulta) => belongsToDoctor(consulta, user));
  return all;
}

export function addConsulta(consulta) {
  const stored = readJson(STORAGE_KEY, []);
  writeJson(STORAGE_KEY, [consulta, ...stored]);
  return consulta;
}

export function setConsultaStatus(id, status) {
  writeJson(STATUS_KEY, { ...readJson(STATUS_KEY, {}), [id]: status });
}

// Solicitud hecha por el paciente: queda Pendiente hasta que el médico la confirma
// `doctor` (opcional) es el médico asignado en el expediente del paciente: { id, name }
export function requestConsulta(user, { date, time, type, reason, doctor }) {
  return addConsulta({
    id: `req-${Date.now()}`,
    patientId: user.id,
    patient: user.name,
    email: user.email,
    date: toDisplayDate(date),
    time,
    type,
    status: 'Pendiente',
    doctor: doctor?.name || 'Por asignar',
    doctorId: doctor?.id || null,
    reason: reason.trim() || 'Solicitud de consulta nutricional.',
    requestedByPatient: true,
  });
}
