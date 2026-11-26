import { fireEvent, render, screen } from '@testing-library/react';
import HelpMenu from './HelpMenu.js';
import { getMedicalRecord } from '../Login/authStore.js';

jest.mock('../Login/authStore.js', () => ({ getMedicalRecord: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  getMedicalRecord.mockResolvedValue({
    record: { assignedDoctor: { name: 'Dra. Salud', specialty: 'Nutrición', phone: '5512345678', email: 'doctora@ejemplo.com' } },
  });
});

test('the superuser has no help button', () => {
  const { container } = render(<HelpMenu isSignedIn role="superusuario" />);
  expect(container).toBeEmptyDOMElement();
});

test('patients can contact their assigned doctor by WhatsApp and email and see patient questions', async () => {
  render(<HelpMenu isSignedIn role="usuario" />);
  fireEvent.click(screen.getByRole('button', { name: /ayuda y contacto/i }));

  const whatsapp = await screen.findByRole('link', { name: /whatsapp/i });
  expect(whatsapp.getAttribute('href')).toContain('https://wa.me/525512345678');
  expect(whatsapp).toHaveAttribute('target', '_blank');
  expect(screen.getByRole('link', { name: /correo electrónico/i })).toHaveAttribute('href', 'mailto:doctora@ejemplo.com');
  expect(screen.getByText('¿Cómo pido una consulta?')).toBeInTheDocument();
  expect(screen.queryByText('¿Cómo asigno un plan nutricional?')).not.toBeInTheDocument();
});

test('doctors and administrators see questions for their own panel, without contact buttons', () => {
  const { unmount } = render(<HelpMenu isSignedIn role="medico" />);
  fireEvent.click(screen.getByRole('button', { name: /ayuda y contacto/i }));
  expect(screen.getByText('¿Cómo asigno un plan nutricional?')).toBeInTheDocument();
  expect(screen.queryByText('Habla con tu nutriólogo')).not.toBeInTheDocument();
  expect(getMedicalRecord).not.toHaveBeenCalled();
  unmount();

  render(<HelpMenu isSignedIn role="administrador" />);
  fireEvent.click(screen.getByRole('button', { name: /ayuda y contacto/i }));
  expect(screen.getByText('¿Cómo desbloqueo una cuenta?')).toBeInTheDocument();
});

test('guests see the sign-in questions', () => {
  render(<HelpMenu isSignedIn={false} role={undefined} />);
  fireEvent.click(screen.getByRole('button', { name: /ayuda y contacto/i }));
  expect(screen.getByText('¿Cómo inicio sesión?')).toBeInTheDocument();
});
