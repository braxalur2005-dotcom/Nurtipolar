import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useOutletContext } from 'react-router-dom';
import Usuarios from './Usuarios.js';

jest.mock('react-router-dom', () => ({
  useOutletContext: jest.fn(),
}));

const initialUsers = [
  { id: 'super-1', name: 'Brian Axel', email: 'brian@ejemplo.com', role: 'superusuario' },
  { id: 'user-1', name: 'Ana Médica', email: 'ana@ejemplo.com', role: 'medico', isActive: true },
  { id: 'user-2', name: 'Luis Paciente', email: 'luis@ejemplo.com', role: 'usuario', isActive: true },
];
let actorRole;

function jsonResponse(status, body) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: () => 'application/json' },
    json: async () => body,
  };
}

beforeEach(() => {
  actorRole = 'superusuario';
  useOutletContext.mockReturnValue({
    user: { id: 'super-1', name: 'Brian Axel', role: 'superusuario' },
  });
  global.fetch = jest.fn(async (url, options = {}) => {
    if (url.endsWith('/api/users') && options.method === 'POST') {
      const requestUser = JSON.parse(options.body);
      return jsonResponse(201, {
        user: {
          id: 'created-user',
          name: requestUser.name,
          email: requestUser.email,
          role: requestUser.role,
          isActive: true,
          mustChangePassword: true,
        },
      });
    }
    if (/\/api\/users\/[^/]+\/status$/.test(url)) {
      const { isActive } = JSON.parse(options.body);
      const userId = url.match(/\/api\/users\/([^/]+)\/status$/)[1];
      const user = initialUsers.find((account) => account.id === userId);
      return jsonResponse(200, {
        user: { ...user, isActive },
      });
    }
    if (url.endsWith('/api/users/user-1/role')) {
      return jsonResponse(200, {
        user: { ...initialUsers[1], role: 'administrador' },
      });
    }
    if (url.endsWith('/api/users')) {
      return jsonResponse(200, {
        users: actorRole === 'administrador'
          ? initialUsers.filter((account) => ['medico', 'usuario'].includes(account.role))
          : initialUsers,
      });
    }
    throw new Error(`Ruta no contemplada en el mock: ${url}`);
  });
});

test('lists accounts by role and leaves the single superuser out of the directory', async () => {
  render(<Usuarios />);

  expect(await screen.findByRole('button', { name: /Administradores/ })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByText('Brian Axel')).not.toBeInTheDocument();
  expect(screen.queryByText('Ana Médica')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Nutriólogos/ }));
  expect(screen.getByText('Ana Médica')).toBeInTheDocument();
  expect(screen.queryByText('Brian Axel')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Superusuario/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('option', { name: 'Superusuario' })).not.toBeInTheDocument();
});

test('creates an account with an assignable role and updates existing roles', async () => {
  render(<Usuarios />);

  await screen.findByRole('button', { name: /Nutriólogos/ });
  fireEvent.click(screen.getByRole('button', { name: /Nutriólogos/ }));
  expect(screen.getByLabelText('Cambiar rol de Ana Médica')).toHaveValue('medico');
  fireEvent.change(screen.getByLabelText('Cambiar rol de Ana Médica'), {
    target: { value: 'administrador' },
  });
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/users/user-1/role'),
    expect.objectContaining({
      method: 'PATCH',
      credentials: 'include',
      body: JSON.stringify({ role: 'administrador' }),
    }),
  ));
  fireEvent.click(screen.getByRole('button', { name: /Administradores/ }));
  expect(screen.getByText('Ana Médica')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Nombre completo'), {
    target: { value: 'Luis Admin' },
  });
  fireEvent.change(screen.getByLabelText('Correo electrónico'), {
    target: { value: 'luis@ejemplo.com' },
  });
  fireEvent.change(screen.getByLabelText('Rol', { selector: 'select' }), {
    target: { value: 'administrador' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }));

  expect(await screen.findByText('Luis Admin')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/users'),
    expect.objectContaining({
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify({
        name: 'Luis Admin',
        email: 'luis@ejemplo.com',
        role: 'administrador',
      }),
    }),
  );
});

test('blocks and unlocks managed accounts', async () => {
  render(<Usuarios />);
  await screen.findByRole('button', { name: /Nutriólogos/ });
  fireEvent.click(screen.getByRole('button', { name: /Nutriólogos/ }));

  const doctorRow = screen.getByText('Ana Médica').closest('tr');
  fireEvent.click(within(doctorRow).getByRole('button', { name: /bloquear/i }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/users/user-1/status'),
    expect.objectContaining({
      method: 'PATCH',
      credentials: 'include',
      body: JSON.stringify({ isActive: false }),
    }),
  ));
  fireEvent.click(await screen.findByRole('button', { name: /desbloquear/i }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/users/user-1/status'),
    expect.objectContaining({
      method: 'PATCH',
      credentials: 'include',
      body: JSON.stringify({ isActive: true }),
    }),
  ));
});

test('lets only the superuser unlock accounts locked by failed login attempts', async () => {
  const lockedUser = {
    id: 'user-locked',
    name: 'Cuenta Bloqueada',
    email: 'bloqueada@ejemplo.com',
    role: 'usuario',
    isActive: true,
    loginLocked: true,
  };
  global.fetch = jest.fn(async (url, options = {}) => {
    if (url.endsWith('/api/users/user-locked/unlock')) {
      return jsonResponse(200, {
        user: { ...lockedUser, loginLocked: false },
      });
    }
    if (url.endsWith('/api/users')) {
      return jsonResponse(200, { users: [lockedUser] });
    }
    throw new Error(`Ruta no contemplada en el mock: ${url}`);
  });

  render(<Usuarios />);
  await screen.findByRole('button', { name: /Usuarios/ });
  fireEvent.click(screen.getByRole('button', { name: /Usuarios/ }));
  expect(screen.getByText('Bloqueada por intentos')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Desbloquear acceso' }));

  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/users/user-locked/unlock'),
    expect.objectContaining({ method: 'PATCH', credentials: 'include' }),
  ));
  expect(await screen.findByText('Se desbloqueó el acceso de Cuenta Bloqueada.')).toBeInTheDocument();
});

test('searches accounts by name or email across collapsed role sections', async () => {
  render(<Usuarios />);
  await screen.findByRole('button', { name: /Usuarios/ });

  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar por nombre o correo' }), {
    target: { value: 'luis@ejemplo.com' },
  });
  expect(screen.getByText('Luis Paciente')).toBeInTheDocument();
  expect(screen.queryByText('Ana Médica')).not.toBeInTheDocument();
});

test('does not request the directory for other roles', () => {
  useOutletContext.mockReturnValue({
    user: { id: 'user-1', name: 'Ana Médica', role: 'medico' },
  });

  render(<Usuarios />);

  expect(screen.getByRole('alert')).toHaveTextContent('Solo el superusuario o un administrador pueden administrar cuentas.');
  expect(global.fetch).not.toHaveBeenCalled();
});

test('administrator can create accounts and block users and doctors', async () => {
  actorRole = 'administrador';
  useOutletContext.mockReturnValue({
    user: { id: 'admin-1', name: 'Ana Admin', role: actorRole },
  });

  render(<Usuarios />);

  expect(await screen.findByText('Ana Médica')).toBeInTheDocument();
  expect(screen.getByText('Luis Paciente')).toBeInTheDocument();
  expect(screen.queryByText('Brian Axel')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Cambiar rol de Ana Médica')).not.toBeInTheDocument();
  expect(screen.queryByRole('option', { name: 'Administrador' })).not.toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: /bloquear/i })).toHaveLength(2);
  fireEvent.click(within(screen.getByText('Ana Médica').closest('tr')).getByRole('button', { name: /bloquear/i }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/users/user-1/status'),
    expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ isActive: false }),
    }),
  ));
  fireEvent.click(within(screen.getByText('Luis Paciente').closest('tr')).getByRole('button', { name: /bloquear/i }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/users/user-2/status'),
    expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ isActive: false }),
    }),
  ));

  fireEvent.change(screen.getByLabelText('Rol', { selector: 'select' }), {
    target: { value: 'medico' },
  });
  fireEvent.change(screen.getByLabelText('Nombre completo'), {
    target: { value: 'Nutriólogo Nuevo' },
  });
  fireEvent.change(screen.getByLabelText('Correo electrónico'), {
    target: { value: 'medico@ejemplo.com' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Crear nutriólogo' }));
  expect(await screen.findByText('Nutriólogo Nuevo')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/users'),
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        name: 'Nutriólogo Nuevo',
        email: 'medico@ejemplo.com',
        role: 'medico',
      }),
    }),
  );
});

test('reports directory load failures instead of showing an empty directory', async () => {
  global.fetch.mockRejectedValueOnce(new Error('No se pudo conectar con el servidor.'));

  render(<Usuarios />);

  expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar con el servidor.');
  expect(screen.queryByText('Aún no hay cuentas registradas.')).not.toBeInTheDocument();
});

test('deletes an account completely after confirming in the dialog', async () => {
  const defaultFetch = global.fetch;
  global.fetch = jest.fn(async (url, options = {}) => {
    if (options.method === 'DELETE') {
      return { status: 204, ok: true, headers: { get: () => null }, json: async () => { throw new Error('sin contenido'); } };
    }
    return defaultFetch(url, options);
  });
  render(<Usuarios />);
  await screen.findByRole('button', { name: /Usuarios/ });
  fireEvent.click(screen.getByRole('button', { name: /Usuarios/ }));

  const patientRow = screen.getByText('Luis Paciente').closest('tr');
  fireEvent.click(within(patientRow).getByRole('button', { name: /eliminar cuenta de luis paciente/i }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText(/se borrarán su expediente, consultas, planes y alimentos/i)).toBeInTheDocument();

  fireEvent.click(within(dialog).getByRole('button', { name: /sí, eliminar/i }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/users/user-2'),
    expect.objectContaining({ method: 'DELETE', credentials: 'include' }),
  ));
  await waitFor(() => expect(screen.queryByText('Luis Paciente')).not.toBeInTheDocument());
  expect(screen.getByText(/fue eliminada por completo/i)).toBeInTheDocument();
});

test('cannot delete your own account from the directory', async () => {
  render(<Usuarios />);
  await screen.findByRole('button', { name: /Nutriólogos/ });
  expect(screen.queryByRole('button', { name: /eliminar cuenta de brian axel/i })).not.toBeInTheDocument();
});
