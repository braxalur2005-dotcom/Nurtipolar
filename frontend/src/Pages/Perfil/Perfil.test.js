import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useOutletContext } from 'react-router-dom';
import Perfil from './Perfil.js';

jest.mock('react-router-dom', () => ({
  useOutletContext: jest.fn(),
}));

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
    user: {
      id: 'patient-1',
      name: 'Usuario Polar',
      email: 'usuario@ejemplo.com',
      role: 'usuario',
      avatar: '',
    },
    onUserUpdate: jest.fn(),
  });
  global.fetch = jest.fn(async (_url, options = {}) => {
    const body = JSON.parse(options.body);
    return jsonResponse(200, {
      user: {
        id: 'patient-1',
        email: 'usuario@ejemplo.com',
        role: 'usuario',
        ...body,
      },
    });
  });
});

test('updates the account display name and saves profile changes', async () => {
  const { onUserUpdate } = useOutletContext();
  render(<Perfil />);

  fireEvent.change(screen.getByLabelText('Nombre de usuario'), {
    target: { value: 'Nuevo nombre' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Tu perfil se guardó correctamente.');
  expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/auth/profile'),
    expect.objectContaining({
      method: 'PATCH',
      credentials: 'include',
      body: JSON.stringify({ name: 'Nuevo nombre', avatar: '' }),
    }),
  );
  await waitFor(() => expect(onUserUpdate).toHaveBeenCalledWith(expect.objectContaining({
    name: 'Nuevo nombre',
    email: 'usuario@ejemplo.com',
  })));
});

test('does not submit an empty user name', async () => {
  render(<Perfil />);

  fireEvent.change(screen.getByLabelText('Nombre de usuario'), {
    target: { value: '   ' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('El nombre debe tener entre 1 y 80 caracteres.');
  expect(global.fetch).not.toHaveBeenCalled();
});

test('adapts profile headings to the administrator role', () => {
  useOutletContext.mockReturnValue({
    user: {
      id: 'admin-1',
      name: 'Admin Polar',
      email: 'admin@ejemplo.com',
      role: 'administrador',
      avatar: '',
    },
    onUserUpdate: jest.fn(),
  });
  render(<Perfil />);

  expect(screen.getByRole('heading', { name: 'Perfil del administrador' })).toBeInTheDocument();
  expect(screen.getByText('Administrador')).toBeInTheDocument();
  expect(screen.getByText(/permisos de gestión se mantienen sin cambios/i)).toBeInTheDocument();
});

test('allows doctors to save professional profile and license information', async () => {
  const onUserUpdate = jest.fn();
  useOutletContext.mockReturnValue({
    user: {
      id: 'doctor-1',
      name: 'Dra. Salud',
      email: 'doctor@ejemplo.com',
      role: 'medico',
      avatar: '',
    },
    onUserUpdate,
  });
  render(<Perfil />);

  fireEvent.change(screen.getByLabelText('Título profesional'), {
    target: { value: 'Médica cirujana' },
  });
  fireEvent.change(screen.getByLabelText('Especialidad'), {
    target: { value: 'Medicina interna' },
  });
  fireEvent.change(screen.getByLabelText('Cédula profesional'), {
    target: { value: '1234567' },
  });
  fireEvent.change(screen.getByLabelText('Teléfono profesional'), {
    target: { value: '5512345678' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Tu perfil se guardó correctamente.');
  expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/auth/profile'),
    expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({
        name: 'Dra. Salud',
        avatar: '',
        phone: '5512345678',
        professionalTitle: 'Médica cirujana',
        specialty: 'Medicina interna',
        professionalLicense: '1234567',
        professionalBio: '',
        clinicAddress: '',
      }),
    }),
  );
  expect(onUserUpdate).toHaveBeenCalledWith(expect.objectContaining({
    specialty: 'Medicina interna',
    professionalLicense: '1234567',
  }));
});

test('doctor profile only accepts digits: 10 for the phone and 7 to 10 for the professional license', async () => {
  useOutletContext.mockReturnValue({
    user: { id: 'doctor-1', name: 'Dra. Salud', email: 'doctor@ejemplo.com', role: 'medico', avatar: '' },
    onUserUpdate: jest.fn(),
  });
  render(<Perfil />);

  const license = screen.getByLabelText('Cédula profesional');
  fireEvent.change(license, { target: { value: 'CED-12ab34567890123' } });
  expect(license).toHaveValue('1234567890');

  const phone = screen.getByLabelText('Teléfono profesional');
  fireEvent.change(phone, { target: { value: '+52 55 1234 5678 99' } });
  expect(phone).toHaveValue('5255123456');

  fireEvent.change(license, { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('La cédula profesional debe tener entre 7 y 10 dígitos.');
});
