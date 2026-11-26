// Cliente de la API de consultas, notificaciones, planes, alimentos, finanzas y reportes.
import { request } from './authStore.js';

const json = (method, body) => ({ method, body: JSON.stringify(body) });
const enc = encodeURIComponent;

// ---- Notificaciones
export const getNotifications = () => request('/api/notificaciones');
export const markNotificationRead = (id) => request(`/api/notificaciones/${enc(id)}/read`, { method: 'PATCH' });
export const markAllNotificationsRead = () => request('/api/notificaciones/read-all', { method: 'PATCH' });

// ---- Consultas
export async function getConsultas() {
  const result = await request('/api/consultas');
  return result.consultas;
}
export async function createConsulta(consulta) {
  const result = await request('/api/consultas', json('POST', consulta));
  return result.consulta;
}
export async function updateConsulta(id, changes) {
  const result = await request(`/api/consultas/${enc(id)}`, json('PATCH', changes));
  return result.consulta;
}

// ---- Planes nutricionales
export async function getPlans() {
  const result = await request('/api/planes');
  return result.plans;
}
export async function createPlan(plan) {
  const result = await request('/api/planes', json('POST', plan));
  return result.plan;
}
export async function updatePlan(id, changes) {
  const result = await request(`/api/planes/${enc(id)}`, json('PATCH', changes));
  return result.plan;
}
export const deletePlan = (id) => request(`/api/planes/${enc(id)}`, { method: 'DELETE' });

// ---- Alimentos
export async function getFoods() {
  const result = await request('/api/alimentos');
  return result.foods;
}
export async function createFood(food) {
  const result = await request('/api/alimentos', json('POST', food));
  return result.food;
}
export const assignFood = (foodId, patientId, note = '') =>
  request(`/api/alimentos/${enc(foodId)}/asignar`, json('POST', { patientId, note }));
export const unassignFood = (foodId, patientId) =>
  request(`/api/alimentos/${enc(foodId)}/asignar/${enc(patientId)}`, { method: 'DELETE' });

// ---- Finanzas (superusuario)
export const getFinance = () => request('/api/finanzas');
export async function createMovement(movement) {
  const result = await request('/api/finanzas', json('POST', movement));
  return result.movement;
}
export async function updateMovement(id, changes) {
  const result = await request(`/api/finanzas/${enc(id)}`, json('PATCH', changes));
  return result.movement;
}

// ---- Reportes
export const getReportSummary = () => request('/api/reportes/resumen');
