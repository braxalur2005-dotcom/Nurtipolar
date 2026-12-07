import { fireEvent, render, screen } from '@testing-library/react';
import Login from './Login.js';
import { request } from './authStore.js';
import { getDemoAccounts, requestDemoApi, startDemoSession } from './demoStore.js';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  window.localStorage.clear();
});

test('offers all demo roles with four nutritionists and eight patients', () => {
  const accounts = getDemoAccounts();

  expect(accounts).toHaveLength(14);
  expect(accounts.filter(({ role }) => role === 'medico')).toHaveLength(4);
  expect(accounts.filter(({ role }) => role === 'usuario')).toHaveLength(8);
});

test('does not expose the demo account selector on the login screen', () => {
  const onLogin = jest.fn();
  render(<Login onClose={jest.fn()} onLogin={onLogin} />);

  expect(screen.queryByRole('heading', { name: 'Explorar demostración' })).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Elige una cuenta')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeInTheDocument();
  expect(onLogin).not.toHaveBeenCalled();
});

test('shares patient records and appointments between doctor and patient demo sessions', async () => {
  startDemoSession('demo-doctor-1');
  const { patients } = await requestDemoApi('/api/doctor/patients');
  expect(patients).toHaveLength(2);

  const patient = patients[0];
  await requestDemoApi(`/api/doctor/patients/${patient.id}/progress`, {
    method: 'PATCH',
    body: JSON.stringify({
      progress: {
        date: new Date().toISOString().slice(0, 10),
        weight: 67,
        heightCm: 158,
        targetWeight: 62,
        indicators: {},
      },
    }),
  });

  startDemoSession(patient.userId);
  const { record } = await requestDemoApi('/api/medical-record');
  const { consultas } = await requestDemoApi('/api/consultas');

  expect(record.progress.weightHistory[record.progress.weightHistory.length - 1]).toEqual({
    date: new Date().toISOString().slice(0, 10),
    weight: 67,
  });
  expect(consultas).toHaveLength(4);
  expect(JSON.parse(window.localStorage.getItem('nutripolar.demo.data.v1')).records).toHaveLength(8);
});

test('provides related data to administration, doctor, patient, and finance panels', async () => {
  startDemoSession('demo-administrador');
  const { doctors, patients } = await requestDemoApi('/api/admin/medical-records');
  const summary = await requestDemoApi('/api/reportes/resumen');
  const { solicitudes } = await requestDemoApi('/api/solicitudes');
  expect(doctors).toHaveLength(4);
  expect(patients).toHaveLength(8);
  expect(summary.records).toEqual({ total: 8, completed: 8, assigned: 8 });
  expect(solicitudes.filter(({ status }) => status === 'Pendiente')).toHaveLength(2);

  startDemoSession('demo-doctor-1');
  const doctorPatients = await requestDemoApi('/api/doctor/patients');
  const doctorPlans = await requestDemoApi('/api/planes');
  expect(doctorPatients.patients).toHaveLength(2);
  expect(doctorPlans.plans).toHaveLength(2);

  startDemoSession('demo-patient-1');
  const patientPlans = await requestDemoApi('/api/planes');
  const patientFoods = await requestDemoApi('/api/alimentos');
  const patientAppointments = await requestDemoApi('/api/consultas');
  expect(patientPlans.plans).toHaveLength(1);
  expect(patientFoods.foods).toHaveLength(3);
  expect(patientAppointments.consultas).toHaveLength(4);

  startDemoSession('demo-superusuario');
  const finance = await requestDemoApi('/api/finanzas');
  expect(finance.movements).toHaveLength(24);
  expect(finance.monthly).toHaveLength(6);
});

test('demo API reads do not call the backend', async () => {
  const fetchSpy = jest.spyOn(global, 'fetch');
  startDemoSession('demo-doctor-2');

  await request('/api/doctor/patients');

  expect(fetchSpy).not.toHaveBeenCalled();
  fetchSpy.mockRestore();
});
