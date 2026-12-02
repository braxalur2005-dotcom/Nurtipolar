import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import PacientesAdmin from './PacientesAdmin.js';
import { assignMedicalRecordDoctor, getAdminMedicalRecords } from '../../Assets/Components/Login/authStore.js';

jest.mock('../../Assets/Components/Login/authStore.js', () => ({
  assignMedicalRecordDoctor: jest.fn(),
  getAdminMedicalRecords: jest.fn(),
}));

const doctors = [
  { id: 'd1', name: 'Dra. Uno', email: 'uno@ejemplo.com', isActive: true },
  { id: 'd2', name: 'Dr. Dos', email: 'dos@ejemplo.com', isActive: true },
];
const unassigned = {
  user: { id: 'p1', name: 'Ana Sin Nutriólogo', email: 'ana@ejemplo.com', role: 'usuario', accountStatus: 'activa' },
  record: null,
};
const assigned = {
  user: { id: 'p2', name: 'Beto Asignado', email: 'beto@ejemplo.com', role: 'usuario' },
  record: { id: 'r2', folio: 'POL-2', assignedDoctor: { id: 'd2', name: 'Dr. Dos' } },
};

beforeEach(() => {
  jest.clearAllMocks();
  getAdminMedicalRecords.mockResolvedValue({ doctors, patients: [unassigned, assigned] });
  assignMedicalRecordDoctor.mockImplementation(async (id, doctorId) => ({
    id: id === 'p1' ? 'r1' : id,
    folio: 'POL-1',
    assignedDoctor: { id: doctorId, name: doctors.find((doctor) => doctor.id === doctorId).name },
  }));
});

test('an administrator can assign an unassigned patient from a doctor group', async () => {
  render(<PacientesAdmin />);

  const doctorGroup = await screen.findByRole('region', { name: 'Dra. Uno' });
  const assignToDoctor = within(doctorGroup).getByRole('button', { name: /asignar nuevo paciente/i });
  fireEvent.click(assignToDoctor);
  const assignmentBar = screen.getByLabelText('Pacientes sin nutriólogo para Dra. Uno');
  expect(within(assignmentBar).getByText('Ana Sin Nutriólogo')).toBeInTheDocument();
  fireEvent.click(within(assignmentBar).getByRole('button', { name: 'Asignar' }));

  await waitFor(() => expect(assignMedicalRecordDoctor).toHaveBeenCalledWith('p1', 'd1'));
  expect(await screen.findByText(/Ana Sin Nutriólogo fue asignado a Dra. Uno/)).toBeInTheDocument();
});

test('an administrator can reassign an already assigned patient', async () => {
  render(<PacientesAdmin />);

  const patientRow = (await screen.findByText('Beto Asignado')).closest('tr');
  fireEvent.click(within(patientRow).getByRole('button', { name: 'Reasignar' }));
  fireEvent.change(within(patientRow).getByLabelText('Nuevo nutriólogo'), { target: { value: 'd1' } });
  fireEvent.click(within(patientRow).getByRole('button', { name: 'Confirmar' }));

  await waitFor(() => expect(assignMedicalRecordDoctor).toHaveBeenCalledWith('r2', 'd1'));
  expect(await screen.findByText(/Beto Asignado fue reasignado a Dra. Uno/)).toBeInTheDocument();
});
