import { authenticateUser, getAdminMedicalRecords } from './authStore.js';

test('shows the server message when login is locked after failed attempts', async () => {
  global.fetch = jest.fn(async () => ({
    status: 423,
    ok: false,
    headers: { get: () => 'application/json' },
    json: async () => ({
      message: 'La cuenta se bloqueó tras 3 intentos fallidos. Contacta al superusuario para desbloquearla.',
    }),
  }));

  await expect(authenticateUser({
    email: 'persona@ejemplo.com',
    password: 'incorrecta',
  })).rejects.toThrow('La cuenta se bloqueó tras 3 intentos fallidos.');
});

test('explains when the running backend does not include the new API route', async () => {
  global.fetch = jest.fn(async () => ({
    status: 404,
    ok: false,
    headers: { get: () => 'application/json' },
    json: async () => ({ message: 'La ruta solicitada de la API no existe.' }),
  }));

  await expect(getAdminMedicalRecords()).rejects.toThrow(
    'El backend que responde está desactualizado y no reconoce esta ruta.',
  );
});
