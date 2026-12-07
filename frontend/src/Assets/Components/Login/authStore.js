import { getDemoCurrentUser, isDemoModeActive, requestDemoApi } from './demoStore.js';

const configuredApiUrl = process.env.REACT_APP_API_URL;
const API_URL = configuredApiUrl
  ? configuredApiUrl.replace(/\/+$/, '')
  : process.env.NODE_ENV === 'development' ? 'http://localhost:5000' : window.location.origin;

async function parseResponse(response) {
  if (response.status === 204) return null;

  const contentType = response.headers?.get('content-type');
  if (contentType && !/(application\/json|\+json)/i.test(contentType)) {
    let responseBody = '';
    try {
      responseBody = await response.text();
    } catch {
      responseBody = '';
    }

    const isHtml = /^\s*(<!doctype html|<html)/i.test(responseBody);
    throw new Error(isHtml
      ? 'La dirección configurada para la API devolvió una página web en lugar de datos. Verifica que el backend esté iniciado y que REACT_APP_API_URL apunte al servidor de la API.'
      : `La API devolvió una respuesta inesperada (HTTP ${response.status}). Verifica la configuración del backend.`);
  }

  // 204 = operación correcta sin contenido (eliminar, marcar como leída, asignar...)
  if (response.status === 204) return null;

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error(`La API devolvió una respuesta JSON inválida (HTTP ${response.status}). Verifica que el backend esté iniciado y que REACT_APP_API_URL apunte al servidor de la API.`);
  }

  if (!response.ok) {
    if (
      response.status === 404
      && result.message === 'La ruta solicitada de la API no existe.'
    ) {
      throw new Error(
        'El backend que responde está desactualizado y no reconoce esta ruta. Reinicia el backend desde la carpeta oso01/backend y vuelve a cargar la aplicación.',
      );
    }
    throw new Error(result.message || 'No se pudo completar la solicitud.');
  }
  return result;
}

export async function request(path, options = {}) {
  if (isDemoModeActive()) return requestDemoApi(path, options);

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  return parseResponse(response);
}

export async function registerUser({ name, email, password }) {
  const result = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
  // Un registro normal queda como solicitud pendiente: no inicia sesión todavía
  if (result.pending) return { pending: true, message: result.message };
  return result.user;
}

export async function authenticateUser({ email, password }) {
  const result = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  return result.user;
}

export async function changePassword({ currentPassword, newPassword }) {
  const result = await request('/api/auth/password', {
    method: 'PUT',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return result.user;
}

export async function updateOwnProfile(profile) {
  const result = await request('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(profile),
  });
  return result.user;
}

export async function getCurrentUser() {
  if (isDemoModeActive()) return getDemoCurrentUser();

  const response = await fetch(`${API_URL}/api/auth/me`, { credentials: 'include' });
  if (response.status === 401) return null;
  const result = await parseResponse(response);
  return result.user;
}

export async function logoutUser() {
  await request('/api/auth/logout', { method: 'POST' });
}

export async function getUsers() {
  const result = await request('/api/users');
  return result.users;
}

export async function createUser({ name, email, role }) {
  const result = await request('/api/users', {
    method: 'POST',
    body: JSON.stringify({ name, email, role }),
  });
  return result.user;
}

export async function updateUserStatus(userId, isActive) {
  const result = await request(`/api/users/${encodeURIComponent(userId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
  return result.user;
}

export async function unlockUserLogin(userId) {
  const result = await request(`/api/users/${encodeURIComponent(userId)}/unlock`, {
    method: 'PATCH',
  });
  // Los pacientes desbloqueados reciben una contraseña temporal que hay que comunicarles
  return { ...result.user, temporaryPassword: result.temporaryPassword || null };
}

export async function updateUserRole(userId, role) {
  const result = await request(`/api/users/${encodeURIComponent(userId)}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
  return result.user;
}

export async function getMedicalRecord() {
  return request('/api/medical-record');
}

export async function getAdminMedicalRecords() {
  const result = await request('/api/admin/medical-records');
  return result;
}

export async function assignMedicalRecordDoctor(recordId, doctorId) {
  const result = await request(`/api/admin/medical-records/${encodeURIComponent(recordId)}/doctor`, {
    method: 'PATCH',
    body: JSON.stringify({ doctorId }),
  });
  return result.record;
}

export async function getDoctorPatients() {
  const result = await request('/api/doctor/patients');
  return result.patients;
}

export async function createDoctorPatient({ name, email, phone, phoneCountryCode, data }) {
  return request('/api/doctor/patients', {
    method: 'POST',
    body: JSON.stringify({ name, email, phone, phoneCountryCode, data }),
  });
}

export async function getDoctorPatient(recordId) {
  return request(`/api/doctor/patients/${encodeURIComponent(recordId)}`);
}

export async function updateDoctorPatient(recordId, data) {
  return request(`/api/doctor/patients/${encodeURIComponent(recordId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ data }),
  });
}

export async function updateDoctorPatientProgress(recordId, progress) {
  return request(`/api/doctor/patients/${encodeURIComponent(recordId)}/progress`, {
    method: 'PATCH',
    body: JSON.stringify({ progress }),
  });
}

export async function deleteDoctorPatient(recordId) {
  await request(`/api/doctor/patients/${encodeURIComponent(recordId)}`, {
    method: 'DELETE',
  });
}

export async function saveMedicalRecord({ data, completed = false }) {
  return request('/api/medical-record', {
    method: 'PUT',
    body: JSON.stringify({ data, completed }),
  });
}

export async function deleteUser(userId) {
  await request(`/api/users/${encodeURIComponent(userId)}`, { method: 'DELETE' });
}

// El nutriólogo no desbloquea cuentas: avisa a administración y superusuario, que sí pueden hacerlo
export async function reportLockedPatient(recordId) {
  return request(`/api/doctor/patients/${encodeURIComponent(recordId)}/report-lock`, { method: 'POST' });
}

// ---- Solicitudes de alta de pacientes (registro propio o pedidas por un nutriólogo)
export async function getSolicitudes() {
  const result = await request('/api/solicitudes');
  return result.solicitudes;
}

export async function getAvailableDoctors() {
  const result = await request('/api/solicitudes/doctors');
  return result.doctors;
}

export async function createSolicitud(data) {
  const result = await request('/api/solicitudes', { method: 'POST', body: JSON.stringify(data) });
  return result.solicitud;
}

export async function completeSolicitud(id, doctorId) {
  return request(`/api/solicitudes/${encodeURIComponent(id)}/complete`, {
    method: 'PATCH',
    body: JSON.stringify(doctorId ? { doctorId } : {}),
  });
}
