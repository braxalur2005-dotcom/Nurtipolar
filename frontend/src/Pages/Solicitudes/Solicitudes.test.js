import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useOutletContext } from 'react-router-dom';
import Solicitudes from './Solicitudes.js';
import {
  completeSolicitud,
  createSolicitud,
  getAvailableDoctors,
  getAdminMedicalRecords,
  getSolicitudes,
} from '../../Assets/Components/Login/authStore.js';

jest.mock('react-router-dom', () => ({ useOutletContext: jest.fn() }));
jest.mock('../../Assets/Components/Login/authStore.js', () => ({
  completeSolicitud: jest.fn(),
  createSolicitud: jest.fn(),
  getAvailableDoctors: jest.fn(),
  getAdminMedicalRecords: jest.fn(),
  getSolicitudes: jest.fn(),
}));

const pendingRegistro = {
  id: 's1', type: 'registro', status: 'Pendiente', createdAt: '2026-11-17T10:00:00Z', notes: '',
  applicant: { name: 'Ana Registrada', email: 'ana@ejemplo.com', phone: '' }, requestedBy: null, doctor: null, completedBy: null,
};
const completedAlta = {
  id: 's2', type: 'alta_medico', status: 'Completada', createdAt: '2026-11-16T10:00:00Z', completedAt: '2026-11-17T09:00:00Z', notes: 'Control de peso',
  applicant: { name: 'Beto Del Doctor', email: 'beto@ejemplo.com', phone: '5512345678' },
  requestedBy: { id: 'd1', name: 'Dr. García' }, doctor: { id: 'd1', name: 'Dr. García' }, completedBy: { id: 'a1', name: 'Laura Admin' },
};

beforeEach(() => {
  jest.clearAllMocks();
  getSolicitudes.mockResolvedValue([pendingRegistro, completedAlta]);
  getAdminMedicalRecords.mockResolvedValue({ doctors: [{ id: 'd1', name: 'Dr. García', isActive: true }], patients: [] });
});

test('administration sees pending and completed requests, can search and filter them', async () => {
  useOutletContext.mockReturnValue({ user: { id: 'a1', name: 'Laura Admin', role: 'administrador' } });
  render(<Solicitudes />);

  expect(await screen.findByText('Ana Registrada')).toBeInTheDocument();
  expect(screen.getByText('Beto Del Doctor')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^Pendiente/ })).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Buscar solicitud'), { target: { value: 'beto' } });
  expect(screen.queryByText('Ana Registrada')).not.toBeInTheDocument();
  expect(screen.getByText('Beto Del Doctor')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Buscar solicitud'), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: /^Completada/ }));
  expect(screen.queryByText('Ana Registrada')).not.toBeInTheDocument();
  expect(screen.getByText(/Completada por Laura Admin/)).toBeInTheDocument();
});

test('administration completes a registration by assigning a doctor', async () => {
  useOutletContext.mockReturnValue({ user: { id: 'a1', name: 'Laura Admin', role: 'administrador' } });
  completeSolicitud.mockResolvedValue({ temporaryPassword: 'Temporal#123' });
  render(<Solicitudes />);

  fireEvent.click(await screen.findByRole('button', { name: 'Completar solicitud' }));
  const dialog = await screen.findByRole('dialog');
  const submit = within(dialog).getByRole('button', { name: 'Completar' });
  expect(submit).toBeDisabled();
  await waitFor(() => expect(within(dialog).getByRole('option', { name: 'Dr. García' })).toBeInTheDocument());
  fireEvent.change(within(dialog).getByLabelText('Nutriólogo asignado'), { target: { value: 'd1' } });
  fireEvent.click(submit);

  await waitFor(() => expect(completeSolicitud).toHaveBeenCalledWith('s1', 'd1'));
  expect(await screen.findByText(/Ana Registrada ya puede iniciar sesión con la contraseña temporal Temporal#123/)).toBeInTheDocument();
});

test('a doctor can request that a patient account be added, but cannot complete requests', async () => {
  useOutletContext.mockReturnValue({ user: { id: 'd1', name: 'Dr. García', role: 'medico' } });
  createSolicitud.mockResolvedValue({});
  render(<Solicitudes />);

  expect(await screen.findByText('Ana Registrada')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Completar solicitud' })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /solicitar alta de paciente/i }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Nombre completo del paciente'), { target: { value: 'Carla Nueva' } });
  fireEvent.change(within(dialog).getByLabelText('Correo electrónico'), { target: { value: 'carla@ejemplo.com' } });
  fireEvent.change(within(dialog).getByLabelText('Teléfono (10 dígitos)'), { target: { value: '55-1234-5678-99' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Enviar solicitud' }));

  await waitFor(() => expect(createSolicitud).toHaveBeenCalledWith(expect.objectContaining({
    name: 'Carla Nueva', email: 'carla@ejemplo.com', phone: '5512345678',
  })));
});

test('a patient can request reassignment to another doctor from the existing requests page', async () => {
  useOutletContext.mockReturnValue({ user: { id: 'p1', name: 'Ana Paciente', role: 'usuario' } });
  getAvailableDoctors.mockResolvedValue([{ id: 'd2', name: 'Dr. Nuevo' }]);
  createSolicitud.mockResolvedValue({});
  render(<Solicitudes />);

  fireEvent.click(await screen.findByRole('button', { name: /solicitar reasignación/i }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Nutriólogo propuesto'), { target: { value: 'd2' } });
  fireEvent.change(within(dialog).getByLabelText('Motivo (opcional)'), { target: { value: 'Cambio de horario' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Enviar solicitud' }));

  await waitFor(() => expect(createSolicitud).toHaveBeenCalledWith({
    type: 'reasignacion',
    doctorId: 'd2',
    notes: 'Cambio de horario',
  }));
  expect(await screen.findByText(/Administración revisará el cambio de nutriólogo/)).toBeInTheDocument();
});
