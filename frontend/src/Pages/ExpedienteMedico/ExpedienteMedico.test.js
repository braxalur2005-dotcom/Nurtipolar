import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import ExpedienteMedico from './ExpedienteMedico.js';

const mockGetOutletContext = jest.fn();

jest.mock('react-router-dom', () => {
  return {
    useOutletContext: () => mockGetOutletContext(),
  };
});

const initialRecord = {
  folio: 'POL-TEST-12345',
  data: {},
  completedAt: null,
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function renderPage() {
  return render(<ExpedienteMedico />);
}

beforeEach(() => {
  mockGetOutletContext.mockReturnValue({
    user: { id: 'user-1', name: 'Persona Polar', email: 'persona@ejemplo.com', role: 'usuario' },
    onRequireLogin: jest.fn(),
  });
  global.fetch = jest.fn(async (_url, options = {}) => {
    if (_url.endsWith('/api/admin/medical-records')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          doctors: [{ id: 'doctor-1', name: 'Dra. Salud', email: 'salud@ejemplo.com', isActive: true }],
          patients: [{
            user: {
              id: 'patient-1',
              name: 'Paciente de prueba',
              email: 'paciente@ejemplo.com',
              role: 'usuario',
            },
            record: {
              ...initialRecord,
              id: 'record-1',
              data: { nombreCompleto: 'Paciente de prueba', alergias: 'No' },
            },
          }, {
            user: {
              id: 'patient-2',
              name: 'Paciente asignado',
              email: 'asignado@ejemplo.com',
              role: 'usuario',
            },
            record: {
              ...initialRecord,
              id: 'record-2',
              folio: 'POL-TEST-67890',
              assignedDoctor: {
                id: 'doctor-1',
                name: 'Dra. Salud',
                email: 'salud@ejemplo.com',
              },
              data: { nombreCompleto: 'Paciente asignado', alergias: 'No' },
            },
          }, {
            user: {
              id: 'admin-1',
              name: 'Administrador',
              email: 'admin@ejemplo.com',
              role: 'administrador',
            },
            record: { ...initialRecord, id: 'record-admin' },
          }, {
            user: {
              id: 'doctor-account-1',
              name: 'Cuenta médica',
              email: 'medico@ejemplo.com',
              role: 'medico',
            },
            record: { ...initialRecord, id: 'record-doctor' },
          }],
        }),
      };
    }
    if (_url.endsWith('/api/admin/medical-records/record-1/doctor')) {
      const { doctorId } = JSON.parse(options.body);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          record: {
            ...initialRecord,
            id: 'record-1',
            data: { nombreCompleto: 'Paciente de prueba', alergias: 'No' },
            assignedDoctor: doctorId
              ? { id: doctorId, name: 'Dra. Salud', email: 'salud@ejemplo.com' }
              : null,
          },
        }),
      };
    }
    if (!options.method) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ record: initialRecord }),
      };
    }
    const body = JSON.parse(options.body);
    return {
      ok: true,
      status: 200,
      json: async () => ({
        record: {
          ...initialRecord,
          data: body.data,
          completedAt: body.completed ? '2026-01-01T00:00:00.000Z' : null,
        },
      }),
    };
  });
});

test('requires a patient name before advancing and autosaves the consultation data', async () => {
  renderPage();
  await screen.findByLabelText(/nombre completo del paciente/i);
  expect(screen.getByText('POL-TEST-12345')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /siguiente/i }));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Escribe el nombre completo del paciente antes de continuar.',
  );

  fireEvent.change(screen.getByLabelText(/nombre completo del paciente/i), {
    target: { value: 'Paciente de prueba' },
  });
  fireEvent.click(screen.getByRole('button', { name: /siguiente/i }));
  expect(await screen.findByRole('heading', { name: 'Motivo de Consulta' })).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText(/motivo primario de consulta/i), {
    target: { value: 'Dolor de cabeza' },
  });

  await waitFor(() => {
    const saveCall = global.fetch.mock.calls.find(([, options]) => options.method === 'PUT');
    expect(saveCall).toBeDefined();
    expect(JSON.parse(saveCall[1].body).data).toEqual(expect.objectContaining({
      nombreCompleto: 'Paciente de prueba',
      motivoPrincipal: 'Dolor de cabeza',
    }));
  });
});

test('saves the consultation as completed when the final step is submitted', async () => {
  renderPage();
  await screen.findByLabelText(/nombre completo del paciente/i);

  fireEvent.change(screen.getByLabelText(/nombre completo del paciente/i), {
    target: { value: 'Paciente de prueba' },
  });
  fireEvent.click(screen.getByRole('button', { name: /interrogatorio por apartados/i }));
  fireEvent.click(screen.getByRole('button', { name: /finalizar expediente/i }));

  await waitFor(() => {
    const completionCall = global.fetch.mock.calls.find(([, options]) => (
      options.method === 'PUT' && JSON.parse(options.body).completed
    ));
    expect(completionCall).toBeDefined();
  });
  expect(await screen.findByText(/expediente completado/i)).toBeInTheDocument();
});

test('shows every patient record to the superuser and allows assigning its doctor', async () => {
  mockGetOutletContext.mockReturnValue({
    user: { id: 'super-1', name: 'Superusuario', email: 'super@ejemplo.com', role: 'superusuario' },
    onRequireLogin: jest.fn(),
  });

  renderPage();

  expect(await screen.findByText('paciente@ejemplo.com')).toBeInTheDocument();
  expect(screen.queryByText('admin@ejemplo.com')).not.toBeInTheDocument();
  expect(screen.queryByText('medico@ejemplo.com')).not.toBeInTheDocument();
  expect(screen.getByText('Nutriólogo asignado: Sin asignar · Folio POL-TEST-12345')).toBeInTheDocument();
  expect(screen.queryByText('Nombre completo del paciente', { selector: 'dt' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Abrir expediente de Paciente de prueba' }));
  expect(await screen.findByRole('heading', { name: 'Paciente de prueba' })).toBeInTheDocument();
  expect(screen.getByText('Paciente de prueba', { selector: 'dd' })).toBeInTheDocument();
  const doctorSelect = screen.getByLabelText('Nutriólogo tratante');
  expect(doctorSelect).toHaveValue('');
  expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/admin/medical-records'),
    expect.objectContaining({ credentials: 'include' }),
  );
  expect(global.fetch).not.toHaveBeenCalledWith(
    expect.stringContaining('/api/medical-record'),
    expect.anything(),
  );
  fireEvent.change(doctorSelect, { target: { value: 'doctor-1' } });
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/admin/medical-records/record-1/doctor'),
    expect.objectContaining({
      method: 'PATCH',
      credentials: 'include',
      body: JSON.stringify({ doctorId: 'doctor-1' }),
    }),
  ));
  await waitFor(() => expect(doctorSelect).toHaveValue('doctor-1'));
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar expediente' }));
  expect(screen.queryByText('Nombre completo del paciente', { selector: 'dt' })).not.toBeInTheDocument();
});

test('shows a doctor patient list when the superuser selects that doctor', async () => {
  mockGetOutletContext.mockReturnValue({
    user: { id: 'super-1', name: 'Superusuario', email: 'super@ejemplo.com', role: 'superusuario' },
    onRequireLogin: jest.fn(),
  });

  renderPage();

  const doctorButton = await screen.findByRole('button', { name: /dra\. salud.*1 paciente asignado/i });
  fireEvent.click(doctorButton);

  const doctorPatients = screen.getByRole('region', { name: 'Pacientes de Dra. Salud' });
  expect(within(doctorPatients).getByRole('heading', { name: 'Pacientes de Dra. Salud' })).toBeInTheDocument();
  expect(within(doctorPatients).getByText('asignado@ejemplo.com')).toBeInTheDocument();
  expect(within(doctorPatients).getByRole('button', { name: 'Abrir expediente de Paciente asignado' })).toBeInTheDocument();
  expect(screen.queryByText('admin@ejemplo.com')).not.toBeInTheDocument();
});
