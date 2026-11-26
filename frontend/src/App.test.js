import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  authenticateUser,
  registerUser,
  saveMedicalRecord,
} from './Assets/Components/Login/authStore.js';
import App from './App';

const mockNavigate = jest.fn();

jest.mock('react-router-dom', () => {
  const React = jest.requireActual('react');

  return {
    BrowserRouter: ({ children }) => children,
    Routes: ({ children }) => children,
    Route: ({ element, children }) => element || children,
    Link: ({ children, to, ...props }) => React.createElement('a', { ...props, href: to }, children),
    NavLink: ({ children, to, className, ...props }) => {
      const anchorProps = { ...props };
      delete anchorProps.end;
      return React.createElement(
        'a',
        {
          ...anchorProps,
          href: to,
          className: typeof className === 'function' ? className({ isActive: false }) : className,
        },
        children,
      );
    },
    useLocation: () => ({ pathname: '/' }),
    useNavigate: () => mockNavigate,
    Outlet: () => null,
  };
});

function jsonResponse(status, body) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  };
}

let approveAccount;

beforeEach(() => {
  const users = new Map();
  approveAccount = (email) => { users.get(email).approved = true; };
  let activeUser = null;
  global.fetch = jest.fn(async (url, options = {}) => {
    if (url.endsWith('/api/auth/me')) {
      return activeUser
        ? jsonResponse(200, { user: activeUser })
        : jsonResponse(401, { message: 'No hay una sesión activa.' });
    }
    if (url.endsWith('/api/auth/register')) {
      const account = JSON.parse(options.body);
      const email = account.email.trim().toLowerCase();
      if (users.has(email)) {
        return jsonResponse(409, { message: 'Ya existe una cuenta con ese correo electrónico.' });
      }
      const user = { id: String(users.size + 1), name: account.name.trim(), email };
      users.set(email, { user, password: account.password, approved: false });
      return jsonResponse(201, {
        pending: true,
        message: 'Se envió tu solicitud al administrador. Se te enviará un correo con más información.',
      });
    }
    if (url.endsWith('/api/auth/login')) {
      const credentials = JSON.parse(options.body);
      const account = users.get(credentials.email.trim().toLowerCase());
      if (!account || account.password !== credentials.password) {
        return jsonResponse(401, { message: 'Vuelve a intentarlo. Te quedan 2 intentos.' });
      }
      if (!account.approved) {
        return jsonResponse(403, { message: 'Tu solicitud de registro sigue en revisión. Te enviaremos un correo con más información cuando esté lista.' });
      }
      activeUser = account.user;
      return jsonResponse(200, { user: activeUser });
    }
    if (url.endsWith('/api/auth/logout')) {
      activeUser = null;
      return { status: 204, ok: true };
    }
    throw new Error(`Ruta no contemplada en el mock: ${url}`);
  });
});

test('registers distinct accounts as pending requests and rejects duplicate email addresses', async () => {
  const firstResult = await registerUser({
    name: 'Persona Uno',
    email: 'uno@ejemplo.com',
    password: 'clave-uno',
  });
  await registerUser({ name: 'Persona Dos', email: 'dos@ejemplo.com', password: 'clave-dos' });

  // El registro no inicia sesión: queda como solicitud pendiente de aprobación
  expect(firstResult).toEqual({ pending: true, message: expect.stringContaining('solicitud al administrador') });
  await expect(authenticateUser({
    email: 'DOS@ejemplo.com',
    password: 'clave-dos',
  })).rejects.toThrow('Tu solicitud de registro sigue en revisión');
  await expect(registerUser({
    name: 'Otra Persona',
    email: 'UNO@ejemplo.com',
    password: 'otra-clave',
  })).rejects.toThrow('Ya existe una cuenta con ese correo electrónico.');
  expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/auth/register'),
    expect.objectContaining({ credentials: 'include' }),
  );
});

test('reports an actionable API error when the server responds with HTML', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    status: 404,
    ok: false,
    headers: { get: () => 'text/html; charset=utf-8' },
    text: async () => '<!DOCTYPE html><html></html>',
  });

  await expect(saveMedicalRecord({ data: {} })).rejects.toThrow(
    'La dirección configurada para la API devolvió una página web en lugar de datos.',
  );
});

test('guest sidebar shows dashboard, medical record, plans, foods and settings, with a sign-in button at the bottom', async () => {
  render(<App />);

  expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Expediente médico' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Planes nutricionales' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Alimentos' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Configuración' })).toBeInTheDocument();
  ['Pacientes', 'Solicitudes', 'Consultas', 'Calendario', 'Reportes', 'Usuarios', 'Perfil']
    .forEach((name) => expect(screen.queryByRole('link', { name })).not.toBeInTheDocument());
  expect(screen.getByRole('button', { name: /iniciar sesión/i })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /cerrar sesión/i })).not.toBeInTheDocument();
  // El usuario de la barra superior es solo informativo: ya no es un botón desplegable
  expect(screen.queryByRole('button', { name: 'Abrir menú de usuario' })).not.toBeInTheDocument();
  expect(screen.getByText('Invitado')).toBeInTheDocument();
});

test('registers an account and requires its password to sign in', async () => {
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

  fireEvent.click(screen.getByRole('button', { name: 'Regístrate' }));
  const dialog = screen.getByRole('dialog', { name: 'Crear cuenta' });
  expect(dialog).toHaveAttribute('aria-modal', 'true');
  expect(dialog.querySelector('.brand-mark img')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Nombre'), {
    target: { value: 'Persona Polar' },
  });
  fireEvent.change(screen.getByLabelText('Correo electrónico'), {
    target: { value: 'persona@ejemplo.com' },
  });
  fireEvent.change(screen.getByLabelText('Contraseña'), {
    target: { value: 'clave-segura' },
  });
  fireEvent.change(screen.getByLabelText('Confirmar contraseña'), {
    target: { value: 'clave-segura' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));

  // Al registrarse se envía una solicitud: aparece el agradecimiento y todavía no se inicia sesión
  expect(await screen.findByRole('heading', { name: '¡Gracias por escogernos!' })).toBeInTheDocument();
  expect(screen.getByText('Se envió tu solicitud al administrador. Se te enviará un correo con más información.')).toBeInTheDocument();
  expect(screen.queryByText('Persona Polar')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Entendido' }));

  // Mientras la solicitud está pendiente no puede entrar
  fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'persona@ejemplo.com' } });
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave-segura' } });
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Iniciar sesión' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Tu solicitud de registro sigue en revisión');
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));

  // Administración aprueba la solicitud (en el mock basta con marcarla)
  approveAccount('persona@ejemplo.com');
  fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));
  fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'persona@ejemplo.com' } });
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave-segura' } });
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Iniciar sesión' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByText('Persona Polar')).toBeInTheDocument();

  // Con sesión iniciada, el sidebar muestra "Cerrar sesión" en lugar de "Iniciar sesión"
  expect(screen.getByText('Paciente')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Pacientes' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Calendario' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /cerrar sesión/i }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/auth/logout'),
    expect.objectContaining({ credentials: 'include' }),
  ));
  fireEvent.click(await screen.findByRole('button', { name: /iniciar sesión/i }));

  fireEvent.change(screen.getByLabelText('Correo electrónico'), {
    target: { value: 'persona@ejemplo.com' },
  });
  fireEvent.change(screen.getByLabelText('Contraseña'), {
    target: { value: 'clave-incorrecta' },
  });
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Iniciar sesión' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Vuelve a intentarlo. Te quedan 2 intentos.');

  fireEvent.change(screen.getByLabelText('Contraseña'), {
    target: { value: 'clave-segura' },
  });
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Iniciar sesión' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByText('Persona Polar')).toBeInTheDocument();
});
