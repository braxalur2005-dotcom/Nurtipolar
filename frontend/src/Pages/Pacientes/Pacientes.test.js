import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useOutletContext } from 'react-router-dom';
import Pacientes from './Pacientes.js';

jest.mock('react-router-dom', () => ({
  useOutletContext: jest.fn(),
}));

const patientSummary = {
  id: 'record-1',
  userId: 'patient-1',
  folio: 'POL-TEST-1',
  name: 'Laura Paciente',
  email: 'laura@ejemplo.com',
  phone: '5551234567',
  reason: 'Dolor de cabeza',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const recordData = {
  nombreCompleto: 'Laura Paciente',
  motivoPrincipal: 'Dolor de cabeza',
  cuadroClinico: 'Dolor desde ayer',
  tratamientosPrevios: 'Ninguno',
  alergias: 'No',
};

function jsonResponse(status, body) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: () => 'application/json' },
    json: async () => body,
  };
}

beforeEach(() => {
  useOutletContext.mockReturnValue({
    user: { id: 'doctor-1', name: 'Dra. Salud', role: 'medico' },
  });
  global.fetch = jest.fn(async (url, options = {}) => {
    if (url.endsWith('/api/doctor/patients/record-1') && options.method === 'DELETE') {
      return { status: 204, ok: true };
    }
    if (url.endsWith('/api/doctor/patients') && options.method === 'POST') {
      const body = JSON.parse(options.body);
      return jsonResponse(201, {
        patient: {
          ...patientSummary,
          id: 'record-new',
          name: body.name,
          email: body.email,
          phone: body.phone,
          reason: body.data.motivoPrincipal,
        },
        record: { id: 'record-new', data: body.data },
        temporaryPassword: 'Temporal#123',
      });
    }
    if (url.endsWith('/api/doctor/patients/record-1')) {
      if (options.method === 'PATCH') {
        const { data } = JSON.parse(options.body);
        return jsonResponse(200, {
          patient: patientSummary,
          record: { id: 'record-1', data: { ...recordData, ...data } },
        });
      }
      return jsonResponse(200, {
        patient: patientSummary,
        record: { id: 'record-1', data: recordData },
      });
    }
    if (url.endsWith('/report-lock')) {
      return jsonResponse(200, { notified: true });
    }
    if (url.endsWith('/api/solicitudes/doctors')) {
      return jsonResponse(200, { doctors: [{ id: 'doctor-2', name: 'Dr. Otro' }] });
    }
    if (url.endsWith('/api/solicitudes') && options.method === 'POST') {
      return jsonResponse(201, { solicitud: { id: 'request-1' } });
    }
    if (url.endsWith('/api/doctor/patients')) {
      return jsonResponse(200, { patients: [{ ...patientSummary, loginLocked: global.__lockedPatient === true }] });
    }
    throw new Error(`Ruta no contemplada en el mock: ${url}`);
  });
});

test('searches and registers a patient with initial clinical record', async () => {
  render(<Pacientes />);

  expect(await screen.findByText('Laura Paciente')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar pacientes' }), {
    target: { value: '5551234567' },
  });
  expect(screen.getByText('Laura Paciente')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar pacientes' }), {
    target: { value: 'paciente inexistente' },
  });
  expect(screen.getByText('No se encontraron pacientes con esa búsqueda.')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /nuevo paciente/i }));
  fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Mario Nuevo' } });
  fireEvent.change(screen.getByLabelText('Correo electrónico (acceso a la cuenta)'), {
    target: { value: 'mario@ejemplo.com' },
  });
  fireEvent.change(screen.getByLabelText('Número telefónico'), { target: { value: '5550001122' } });
  fireEvent.change(screen.getByLabelText('Región telefónica'), { target: { value: '+52' } });
  fireEvent.click(screen.getByRole('button', { name: /continuar/i }));
  fireEvent.change(screen.getByLabelText('Motivo de consulta'), {
    target: { value: 'Dolor abdominal' },
  });
  fireEvent.change(screen.getByLabelText('Enfermedad / padecimiento actual'), {
    target: { value: 'Molestia de dos días' },
  });
  fireEvent.click(screen.getByRole('button', { name: /registrar paciente/i }));

  expect(await screen.findByText('Mario Nuevo')).toBeInTheDocument();
  expect(screen.getByText('Temporal#123')).toBeInTheDocument();
  const createRequest = global.fetch.mock.calls.find(([, options]) => options.method === 'POST');
  expect(createRequest[0]).toContain('/api/doctor/patients');
  expect(JSON.parse(createRequest[1].body)).toEqual(expect.objectContaining({
    name: 'Mario Nuevo',
    email: 'mario@ejemplo.com',
    phone: '5550001122',
    phoneCountryCode: '+52',
    data: expect.objectContaining({
      nombreCompleto: 'Mario Nuevo',
      motivoPrincipal: 'Dolor abdominal',
      cuadroClinico: 'Molestia de dos días',
    }),
  }));
});

test('requires a 10-digit phone number before continuing registration', async () => {
  render(<Pacientes />);
  await screen.findByText('Laura Paciente');
  fireEvent.click(screen.getByRole('button', { name: /nuevo paciente/i }));
  fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Mario Nuevo' } });
  fireEvent.change(screen.getByLabelText('Correo electrónico (acceso a la cuenta)'), {
    target: { value: 'mario@ejemplo.com' },
  });
  fireEvent.change(screen.getByLabelText('Número telefónico'), { target: { value: '555123' } });
  fireEvent.click(screen.getByRole('button', { name: /continuar/i }));

  expect(screen.getByRole('alert')).toHaveTextContent('El teléfono debe tener exactamente 10 dígitos.');
  expect(screen.getByRole('heading', { name: 'Nuevo paciente' })).toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ method: 'POST' }),
  );
});

test('views and edits clinical data without exposing identity fields for editing', async () => {
  render(<Pacientes />);

  await screen.findByText('Laura Paciente');
  fireEvent.click(screen.getByRole('button', { name: 'Editar expediente de Laura Paciente' }));
  expect(await screen.findByRole('heading', { name: 'Laura Paciente' })).toBeInTheDocument();
  expect(await screen.findByLabelText('Enfermedad / padecimiento actual')).toHaveValue('Dolor desde ayer');
  expect(screen.queryByLabelText('Número telefónico')).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Tratamientos previos'), {
    target: { value: 'Reposo' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
  await waitFor(() => {
    const updateRequest = global.fetch.mock.calls.find(([, options]) => options.method === 'PATCH');
    expect(updateRequest).toBeDefined();
    expect(updateRequest[0]).toContain('/api/doctor/patients/record-1');
    expect(JSON.parse(updateRequest[1].body).data).toEqual(expect.objectContaining({
      tratamientosPrevios: 'Reposo',
    }));
  });
  expect(await screen.findByText('Se actualizaron los datos clínicos de Laura Paciente.')).toBeInTheDocument();
  expect(within(screen.getByRole('dialog')).getByText('Reposo')).toBeInTheDocument();
});

test('confirms and deletes only the selected medical record', async () => {
  const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
  render(<Pacientes />);

  await screen.findByText('Laura Paciente');
  fireEvent.click(screen.getByRole('button', { name: 'Eliminar expediente de Laura Paciente' }));

  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/doctor/patients/record-1'),
    expect.objectContaining({ method: 'DELETE', credentials: 'include' }),
  ));
  expect(confirmSpy).toHaveBeenCalledWith(
    '¿Eliminar el expediente clínico de Laura Paciente? La cuenta del paciente se conservará.',
  );
  expect(await screen.findByText('Aún no tienes pacientes registrados.')).toBeInTheDocument();
  confirmSpy.mockRestore();
});

test('a locked patient account can only be reported to administration, never unlocked by the nutritionist', async () => {
  global.__lockedPatient = true;
  render(<Pacientes />);

  expect(await screen.findByText('Cuenta bloqueada por intentos fallidos')).toBeInTheDocument();
  expect(screen.getByText(/Solo el administrador o el superusuario pueden desbloquearla/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Desbloquear/ })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /Avisar al administrador que la cuenta de Laura Paciente está bloqueada/ }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/doctor/patients/record-1/report-lock'),
    expect.objectContaining({ method: 'POST' }),
  ));
  expect(await screen.findByText(/Avisaste al administrador y al superusuario/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Avisar al administrador/ })).toBeDisabled();
  global.__lockedPatient = false;
});

test('a doctor can request reassignment of a patient from the patient directory', async () => {
  render(<Pacientes />);

  await screen.findByText('Laura Paciente');
  fireEvent.click(screen.getByRole('button', { name: 'Solicitar reasignación de Laura Paciente' }));
  const dialog = await screen.findByRole('dialog', { name: 'Solicitar reasignación' });
  fireEvent.change(within(dialog).getByLabelText('Nutriólogo propuesto'), { target: { value: 'doctor-2' } });
  fireEvent.change(within(dialog).getByLabelText('Motivo (opcional)'), { target: { value: 'Disponibilidad de horario' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Enviar solicitud' }));

  await waitFor(() => {
    const request = global.fetch.mock.calls.find(([url, options]) => url.endsWith('/api/solicitudes') && options.method === 'POST');
    expect(JSON.parse(request[1].body)).toEqual({
      type: 'reasignacion',
      patientId: 'patient-1',
      doctorId: 'doctor-2',
      notes: 'Disponibilidad de horario',
    });
  });
  expect(await screen.findByText(/Se envió la solicitud para reasignar a Laura Paciente/)).toBeInTheDocument();
});
