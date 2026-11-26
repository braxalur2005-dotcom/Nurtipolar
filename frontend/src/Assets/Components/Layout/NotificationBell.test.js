import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import NotificationBell from './NotificationBell.js';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../Login/clinicalApi.js';

jest.mock('react-router-dom', () => ({
  Link: ({ to, children, ...props }) => <a href={to} {...props}>{children}</a>,
}));
jest.mock('../Login/clinicalApi.js', () => ({
  getNotifications: jest.fn(),
  markNotificationRead: jest.fn(async () => null),
  markAllNotificationsRead: jest.fn(async () => null),
}));

const sample = {
  notifications: [
    { id: 'n1', title: 'Nueva solicitud de consulta', message: 'Ana pidió una cita', link: '/consultas', read: false, createdAt: new Date().toISOString() },
    { id: 'n2', title: 'Consulta confirmada', message: 'Listo', link: '/consultas', read: true, createdAt: new Date().toISOString() },
  ],
  unread: 1,
};

beforeEach(() => {
  jest.clearAllMocks();
  getNotifications.mockResolvedValue(sample);
});

test('guests get a disabled bell and nothing is requested', () => {
  render(<NotificationBell isSignedIn={false} />);
  expect(screen.getByRole('button', { name: /inicia sesión/i })).toBeDisabled();
  expect(getNotifications).not.toHaveBeenCalled();
});

test('shows the unread count, lists notifications and marks one as read when opened', async () => {
  render(<NotificationBell isSignedIn />);
  const bell = await screen.findByRole('button', { name: /1 sin leer/i });
  fireEvent.click(bell);
  expect(await screen.findByText('Nueva solicitud de consulta')).toBeInTheDocument();

  fireEvent.click(screen.getByText('Nueva solicitud de consulta'));
  await waitFor(() => expect(markNotificationRead).toHaveBeenCalledWith('n1'));
  expect(screen.getByRole('button', { name: /no hay novedades/i })).toBeInTheDocument();
});

test('marks every notification as read at once', async () => {
  render(<NotificationBell isSignedIn />);
  fireEvent.click(await screen.findByRole('button', { name: /1 sin leer/i }));
  fireEvent.click(await screen.findByRole('button', { name: /marcar todas como leídas/i }));
  await waitFor(() => expect(markAllNotificationsRead).toHaveBeenCalled());
  expect(screen.getByRole('button', { name: /no hay novedades/i })).toBeInTheDocument();
});
