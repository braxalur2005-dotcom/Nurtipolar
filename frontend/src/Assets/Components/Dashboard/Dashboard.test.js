import { render, screen, within } from '@testing-library/react';
import { useOutletContext } from 'react-router-dom';
import Dashboard from './Dashboard.js';
import { getConsultas, getFoods, getPlans } from '../Login/clinicalApi.js';
import {
  getAdminMedicalRecords,
  getDoctorPatients,
  getMedicalRecord,
  getUsers,
} from '../Login/authStore.js';

jest.mock('react-router-dom', () => {
  const React = jest.requireActual('react');
  return {
    Link: ({ children, to, ...props }) => React.createElement('a', { href: to, ...props }, children),
    useOutletContext: jest.fn(),
  };
});

jest.mock('../Login/clinicalApi.js', () => ({
  getConsultas: jest.fn(),
  getPlans: jest.fn(),
  getFoods: jest.fn(),
}));

jest.mock('../Login/authStore.js', () => ({
  getAdminMedicalRecords: jest.fn(),
  getDoctorPatients: jest.fn(),
  getMedicalRecord: jest.fn(),
  getUsers: jest.fn(),
}));

const accounts = [
  { id: 'admin-1', name: 'Ana Admin', email: 'ana@example.com', role: 'administrador' },
  { id: 'doctor-1', name: 'Dr. Salud', email: 'doctor@example.com', role: 'medico' },
  { id: 'patient-1', name: 'Luis Paciente', email: 'luis@example.com', role: 'usuario', isActive: true },
];

beforeEach(() => {
  jest.clearAllMocks();
  getConsultas.mockResolvedValue([]);
  getPlans.mockResolvedValue([{
    id: 'plan-1', name: 'Plan Hipocalórico', goal: 'Pérdida de grasa', status: 'Activo', adherence: 92,
    calories: 1850, carbs: 40, protein: 35, fat: 25,
  }]);
  getFoods.mockResolvedValue([{ id: 'f1', name: 'Avena' }, { id: 'f2', name: 'Salmón' }]);
  getUsers.mockResolvedValue(accounts);
  getAdminMedicalRecords.mockResolvedValue({
    doctors: [{ id: 'doctor-1', name: 'Dr. Salud' }],
    patients: [{
      user: accounts[2],
      record: {
        id: 'record-1',
        folio: 'POL-123',
        assignedDoctor: { name: 'Dr. Salud' },
        completedAt: null,
        data: {},
      },
    }],
  });
  getDoctorPatients.mockResolvedValue([{
    id: 'record-1',
    name: 'Luis Paciente',
    reason: 'Dolor de cabeza',
    folio: 'POL-123',
  }]);
  getMedicalRecord.mockResolvedValue({
    record: {
      completedAt: null,
      data: { nombreCompleto: 'Luis Paciente' },
      assignedDoctor: { name: 'Dra. Salud' },
    },
  });
});

test('superuser dashboard summarizes accounts and recent medical records', async () => {
  useOutletContext.mockReturnValue({
    user: { id: 'super-1', name: 'Axel', role: 'superusuario' },
  });
  render(<Dashboard />);

  expect(await screen.findByText('Expedientes recientes')).toBeInTheDocument();
  expect(await screen.findByText('POL-123')).toBeInTheDocument();
  expect(screen.getByText('Cuentas por rol')).toBeInTheDocument();
  expect(getAdminMedicalRecords).toHaveBeenCalledTimes(1);
});

test('administrator dashboard shows account metrics and quick actions', async () => {
  useOutletContext.mockReturnValue({
    user: { id: 'admin-1', name: 'Ana Admin', role: 'administrador' },
  });
  render(<Dashboard />);

  expect(await screen.findByText('Distribución de cuentas')).toBeInTheDocument();
  expect(screen.getByText('Últimas cuentas')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Administrar usuarios/i })).toHaveAttribute('href', '/usuarios');
  expect(getAdminMedicalRecords).not.toHaveBeenCalled();
});

test('doctor dashboard highlights patient activity and registration', async () => {
  useOutletContext.mockReturnValue({
    user: { id: 'doctor-1', name: 'Dr. Salud', role: 'medico' },
  });
  render(<Dashboard />);

  expect(await screen.findByText('Seguimientos recientes')).toBeInTheDocument();
  expect(screen.getByText('Dolor de cabeza')).toBeInTheDocument();
  expect(screen.getByText('Consejos de nutrición')).toBeInTheDocument();
  expect(screen.getByText('Próximas citas')).toBeInTheDocument();
  expect(screen.getByText('IMC del paciente')).toBeInTheDocument();
  expect(screen.getByText('Seguimientos recientes')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: '100% de pacientes con motivo registrado' })).toBeInTheDocument();
  // Un solo botón por destino: planes aparece una vez y Reportes ya no se ofrece al nutriólogo
  expect(screen.getAllByRole('link', { name: /planes nutricionales/i })).toHaveLength(1);
  expect(screen.queryByRole('link', { name: /reportes/i })).not.toBeInTheDocument();
});

test('patient dashboard centers on their plan, appointments and doctor, with no expediente links', async () => {
  useOutletContext.mockReturnValue({
    user: { id: 'patient-1', name: 'Luis Paciente', email: 'luis@example.com', role: 'usuario' },
  });
  render(<Dashboard />);

  expect(await screen.findByText('Consejos de nutrición')).toBeInTheDocument();
  const planCard = (await screen.findByText('Plan nutricional', { selector: 'p' })).closest('article');
  expect(within(planCard).getByRole('heading', { name: 'Pérdida de grasa' })).toBeInTheDocument();
  const adherenceCard = screen.getByText('Adherencia al plan', { selector: 'p' }).closest('article');
  expect(within(adherenceCard).getByRole('heading', { name: '92%' })).toBeInTheDocument();
  const foodsCard = screen.getByText('Alimentos asignados', { selector: 'p' }).closest('article');
  expect(within(foodsCard).getByRole('heading', { name: '2' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Mi plan nutricional' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Nutriólogo asignado' })).toBeInTheDocument();
  expect(screen.getByText('Próximas citas')).toBeInTheDocument();
  expect(screen.getByText('Mi consulta')).toBeInTheDocument();
  expect(screen.queryByText('Seguimientos recientes')).not.toBeInTheDocument();
  // El expediente médico está oculto para el paciente: ningún enlace debe llevar a él
  expect(screen.getByRole('link', { name: /Solicitar consulta/i })).toHaveAttribute('href', '/consultas');
  expect(screen.queryByRole('link', { name: /expediente/i })).not.toBeInTheDocument();
  expect(screen.queryByText('Datos registrados')).not.toBeInTheDocument();
  expect(getDoctorPatients).not.toHaveBeenCalled();
  expect(getMedicalRecord).toHaveBeenCalledTimes(1);
});

test('guest dashboard shows the shared medical card layout without requesting private data', async () => {
  useOutletContext.mockReturnValue({ user: null });
  render(<Dashboard />);

  expect(await screen.findByText('Consejos de nutrición')).toBeInTheDocument();
  expect(screen.getByText('Mi consulta')).toBeInTheDocument();
  // En el lugar del resumen se invita al invitado a iniciar sesión para tener un plan nutricional
  expect(screen.getByRole('heading', { name: 'Tu plan nutricional' })).toBeInTheDocument();
  expect(screen.getByText(/Inicia sesión para tener un plan nutricional/)).toBeInTheDocument();
  // Planes ya está en el menú del invitado: allí se le pide iniciar sesión
  expect(screen.getByRole('link', { name: /planes nutricionales/i })).toHaveAttribute('href', '/planes-nutricionales');
  expect(screen.getAllByRole('button', { name: /iniciar sesión/i }).length).toBeGreaterThanOrEqual(1);
  expect(screen.getByRole('heading', { name: 'Nutriólogo asignado' })).toBeInTheDocument();
  expect(screen.getByText('Inicia sesión para ver a tu nutriólogo asignado.')).toBeInTheDocument();
  expect(within(screen.getByText('Datos registrados').closest('article')).getByRole('heading', { name: '0' }))
    .toBeInTheDocument();
  expect(within(screen.getByText('Expediente completo').closest('article')).getByRole('heading', { name: '0%' }))
    .toBeInTheDocument();
  expect(within(screen.getByText('Datos pendientes', { selector: 'p' }).closest('article')).getByRole('heading', { name: '23' }))
    .toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Completar expediente/i }))
    .toHaveAttribute('href', '/expediente-medico');
  expect(getDoctorPatients).not.toHaveBeenCalled();
  expect(getMedicalRecord).not.toHaveBeenCalled();
  expect(getUsers).not.toHaveBeenCalled();
});
