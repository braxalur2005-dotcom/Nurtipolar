import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useOutletContext } from 'react-router-dom';
import Dashboard from './Dashboard.js';
import { getConsultas } from '../Login/clinicalApi.js';
import {
  getAdminMedicalRecords,
  getDoctorPatients,
  getMedicalRecord,
  getUsers,
  updateDoctorPatientProgress,
} from '../Login/authStore.js';

jest.mock('react-router-dom', () => {
  const React = jest.requireActual('react');
  return {
    Link: ({ children, to, ...props }) => React.createElement('a', { href: to, ...props }, children),
    useOutletContext: jest.fn(),
  };
});

jest.mock('../Login/clinicalApi.js', () => ({
  getConsultas: jest.fn(),
}));

jest.mock('../Login/authStore.js', () => ({
  getAdminMedicalRecords: jest.fn(),
  getDoctorPatients: jest.fn(),
  getMedicalRecord: jest.fn(),
  getUsers: jest.fn(),
  updateDoctorPatientProgress: jest.fn(),
}));

const accounts = [
  { id: 'admin-1', name: 'Ana Admin', email: 'ana@example.com', role: 'administrador' },
  { id: 'doctor-1', name: 'Dr. Salud', email: 'doctor@example.com', role: 'medico' },
  { id: 'patient-1', name: 'Luis Paciente', email: 'luis@example.com', role: 'usuario', isActive: true },
];

beforeEach(() => {
  jest.clearAllMocks();
  getConsultas.mockResolvedValue([]);
  getUsers.mockResolvedValue(accounts);
  getAdminMedicalRecords.mockResolvedValue({
    doctors: [{ id: 'doctor-1', name: 'Dr. Salud' }],
    patients: [{
      user: accounts[2],
      record: {
        id: 'record-1',
        folio: 'POL-123',
        assignedDoctor: { id: 'doctor-1', name: 'Dr. Salud' },
        completedAt: null,
        data: {},
        progress: {},
      },
    }],
  });
  getDoctorPatients.mockResolvedValue([{
    id: 'record-1',
    age: 35,
    name: 'Luis Paciente',
    reason: 'Dolor de cabeza',
    folio: 'POL-123',
    progress: {
      heightCm: 170,
      targetWeight: 70,
      weightHistory: [
        { date: '2026-01-01', weight: 80 },
        { date: '2026-02-01', weight: 78 },
      ],
      indicators: {
        hydration: { value: 1.5, target: 2 },
        protein: { value: 80, target: 100 },
        fiber: { value: 20, target: 25 },
        activity: { value: 120, target: 150 },
        sleep: { value: 7, target: 8 },
        adherence: { value: 85, target: 100 },
      },
    },
  }]);
  getMedicalRecord.mockResolvedValue({
    record: {
      completedAt: null,
      data: { nombreCompleto: 'Luis Paciente' },
      assignedDoctor: { name: 'Dra. Salud' },
      progress: {
        heightCm: 170,
        targetWeight: 70,
        weightHistory: [
          { date: '2026-01-01', weight: 80 },
          { date: '2026-02-01', weight: 78 },
        ],
        indicators: {
          hydration: { value: 1.5, target: 2 },
          protein: { value: 80, target: 100 },
          fiber: { value: 20, target: 25 },
          activity: { value: 120, target: 150 },
          sleep: { value: 7, target: 8 },
          adherence: { value: 85, target: 100 },
        },
      },
    },
  });
});

test('superuser dashboard summarizes accounts and recent medical records', async () => {
  useOutletContext.mockReturnValue({
    user: { id: 'super-1', name: 'Axel', role: 'superusuario' },
  });
  render(<Dashboard />);

  expect(await screen.findByText('Expedientes recientes')).toBeInTheDocument();
  expect(await screen.findByText('POL-123')).toBeInTheDocument();
  expect(screen.getByText('Directorio analítico')).toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: 'Pacientes' }));
  expect(screen.getByRole('button', { name: 'Ver gráficas de Luis Paciente' })).toBeInTheDocument();
  expect(getAdminMedicalRecords).toHaveBeenCalledTimes(1);
});

test.each(['superusuario', 'administrador'])(
  '%s dashboard charts doctors and all patients, including those without records',
  async (role) => {
    getUsers.mockResolvedValue([
      ...accounts,
      { id: 'doctor-2', name: 'Nutriólogo inactivo', role: 'medico', isActive: false },
      { id: 'patient-2', name: 'Paciente sin expediente', role: 'usuario' },
    ]);
    useOutletContext.mockReturnValue({ user: { id: 'manager-1', name: 'Gestión', role } });
    render(<Dashboard />);

    const region = screen.getByRole('region', { name: 'Estadísticas de nutriólogos y pacientes' });
    const doctorChart = await within(region).findByRole('img', { name: 'Distribución de nutriólogos por estado de cuenta' });
    const patientChart = within(region).getByRole('img', { name: 'Distribución de pacientes por asignación de nutriólogo' });
    expect(doctorChart).toHaveTextContent('Activos: 1');
    expect(doctorChart).toHaveTextContent('Inactivos: 1');
    expect(patientChart).toHaveTextContent('Asignados: 1');
    expect(patientChart).toHaveTextContent('Sin asignar: 1');
  },
);

test.each(['superusuario', 'administrador'])(
  '%s dashboard reports directory failures instead of showing empty charts',
  async (role) => {
    getUsers.mockRejectedValue(new Error('Directorio no disponible'));
    useOutletContext.mockReturnValue({ user: { id: 'manager-1', name: 'Gestión', role } });
    render(<Dashboard />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Directorio no disponible');
    const region = screen.getByRole('region', { name: 'Estadísticas de nutriólogos y pacientes' });
    expect(within(region).getAllByText('No se pudieron cargar los datos del directorio.')).toHaveLength(2);
    expect(within(region).queryByRole('img')).not.toBeInTheDocument();
  },
);

test('administrator dashboard shows account metrics and quick actions', async () => {
  const currentMonth = new Date().toISOString().slice(0, 7);
  getConsultas.mockResolvedValue([
    { date: `${currentMonth}-10`, status: 'Completada' },
  ]);
  useOutletContext.mockReturnValue({
    user: { id: 'admin-1', name: 'Ana Admin', role: 'administrador' },
  });
  render(<Dashboard />);

  expect(await screen.findByText('Directorio analítico')).toBeInTheDocument();
  expect(screen.getByText('Últimas cuentas')).toBeInTheDocument();
  expect(screen.getByText('Consultas realizadas por mes')).toBeInTheDocument();
  expect(screen.getByText('Estado de las consultas')).toBeInTheDocument();
  const monthlyChartToggle = screen.getByRole('button', { name: 'Ocultar gráfica: Consultas realizadas por mes' });
  expect(monthlyChartToggle).toHaveAttribute('aria-expanded', 'true');
  const monthlyChart = await screen.findByRole('img', { name: /Consultas completadas por mes/ });
  expect(monthlyChart.querySelector('.dashboard-chart-line')).toHaveStyle('--series-color: #67e89d');
  fireEvent.click(screen.getByRole('button', { name: 'Ocultar gráfica: Consultas realizadas por mes' }));
  expect(screen.queryByRole('img', { name: /Consultas completadas por mes/ })).not.toBeInTheDocument();
  expect(await screen.findByRole('img', { name: 'Distribución de consultas por estado' })).toBeInTheDocument();
  const accountMetrics = within(screen.getByRole('region', { name: 'Resumen de cuentas' }));
  expect(accountMetrics.getByText('Pacientes registrados')).toBeInTheDocument();
  expect(accountMetrics.getByText('Nutriólogos')).toBeInTheDocument();
  expect(accountMetrics.getByText('Consultas del mes')).toBeInTheDocument();
  expect(accountMetrics.getByText('Cuentas inactivas')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: /histograma/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('img', { name: /radar|indicadores nutricionales/i })).not.toBeInTheDocument();
  expect(getConsultas).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('link', { name: /Administrar usuarios/i })).toHaveAttribute('href', '/usuarios');
  expect(getAdminMedicalRecords).toHaveBeenCalledTimes(1);
});

test('superuser opens a patient profile with patient charts', async () => {
  getAdminMedicalRecords.mockResolvedValue({
    doctors: [{ id: 'doctor-1', name: 'Dr. Salud' }],
    patients: [{
      user: accounts[2],
      record: {
        id: 'record-1',
        folio: 'POL-123',
        assignedDoctor: { id: 'doctor-1', name: 'Dr. Salud' },
        completedAt: null,
        data: {},
        progress: {
          targetWeight: 70,
          weightHistory: [{ date: '2026-01-01', weight: 80 }, { date: '2026-02-01', weight: 78 }],
          indicators: {
            hydration: { value: 1.5, target: 2 },
            protein: { value: 80, target: 100 },
          },
        },
      },
    }],
  });
  useOutletContext.mockReturnValue({
    user: { id: 'super-1', name: 'Axel', role: 'superusuario' },
  });
  render(<Dashboard />);

  fireEvent.click(await screen.findByRole('button', { name: 'Pacientes' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Ver gráficas de Luis Paciente' }));
  expect(await screen.findByRole('dialog')).toHaveTextContent('Avance hacia el objetivo');
  expect(screen.getByRole('heading', { name: 'Indicadores nutricionales' })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: /Comparación normalizada/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar gráficas de la cuenta' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('superuser opens a nutritionist profile with patient and BMI charts', async () => {
  getAdminMedicalRecords.mockResolvedValue({
    doctors: [{ id: 'doctor-1', name: 'Dr. Salud' }],
    patients: [{
      user: accounts[2],
      record: {
        id: 'record-1',
        folio: 'POL-123',
        assignedDoctor: { id: 'doctor-1', name: 'Dr. Salud' },
        data: { edad: '35' },
        progress: {
          heightCm: 170,
          weightHistory: [{ date: '2026-01-01', weight: 80 }],
        },
      },
    }],
  });
  useOutletContext.mockReturnValue({ user: { id: 'super-1', name: 'Axel', role: 'superusuario' } });
  render(<Dashboard />);

  fireEvent.click(await screen.findByRole('button', { name: 'Nutriólogos' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Ver gráficas de Dr. Salud' }));
  expect(await screen.findByRole('dialog')).toHaveTextContent('Evolución del peso');
  expect(screen.getByRole('heading', { name: 'Clasificación de IMC' })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Evolución del peso de Luis Paciente' })).toBeInTheDocument();
});

test('superuser opens an administrator profile with consultation charts', async () => {
  const currentMonth = new Date().toISOString().slice(0, 7);
  getConsultas.mockResolvedValue([{ date: `${currentMonth}-10`, status: 'Completada' }]);
  useOutletContext.mockReturnValue({ user: { id: 'super-1', name: 'Axel', role: 'superusuario' } });
  render(<Dashboard />);

  fireEvent.click(await screen.findByRole('button', { name: 'Administradores' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Ver gráficas de Ana Admin' }));
  expect(await screen.findByRole('dialog')).toHaveTextContent('Consultas realizadas por mes');
  expect(screen.getByRole('img', { name: 'Consultas completadas por mes' })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Distribución de consultas por estado' })).toBeInTheDocument();
});

test('doctor dashboard highlights patient activity and registration', async () => {
  useOutletContext.mockReturnValue({
    user: { id: 'doctor-1', name: 'Dr. Salud', role: 'medico' },
  });
  render(<Dashboard />);

  expect(await screen.findByText('Seguimientos recientes')).toBeInTheDocument();
  const doctorMetrics = within(screen.getByRole('region', { name: 'Resumen de pacientes' }));
  expect(doctorMetrics.getByText('Pacientes asignados', { selector: 'p' })).toBeInTheDocument();
  expect(doctorMetrics.getByText('Pacientes activos')).toBeInTheDocument();
  expect(doctorMetrics.getByText('Edad promedio')).toBeInTheDocument();
  expect(doctorMetrics.getByText('35 años')).toBeInTheDocument();
  expect(doctorMetrics.getByText('Peso promedio')).toBeInTheDocument();
  expect(doctorMetrics.getByText('78 kg')).toBeInTheDocument();
  expect(doctorMetrics.getByText('Consultas del mes')).toBeInTheDocument();
  expect(screen.getByText('Dolor de cabeza')).toBeInTheDocument();
  expect(screen.getByText('Consejos de nutrición')).toBeInTheDocument();
  expect(screen.getByText('Próximas citas')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Evolución del peso del paciente' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Clasificación de IMC' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Registrar seguimiento nutricional' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Mostrar gráfica: Evolución del peso del paciente' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Ocultar gráfica: Clasificación de IMC' })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Distribución de pacientes adultos por clasificación de IMC' }))
    .toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Mostrar gráfica: Evolución del peso del paciente' }));
  const doctorWeightChart = await screen.findByRole('img', { name: /Evolución del peso y peso objetivo de Luis Paciente/ });
  const doctorMarkers = Array.from(doctorWeightChart.querySelectorAll('.dashboard-chart-marker'));
  expect(doctorMarkers.some((marker) => marker.style.getPropertyValue('--marker-color') === '#7d8b48')).toBe(true);
  expect(doctorMarkers.some((marker) => marker.style.getPropertyValue('--marker-color') === '#e1b543')).toBe(true);
  expect(doctorWeightChart.querySelector('.dashboard-chart-area')).toBeInTheDocument();
  const weightAxisLabels = [...doctorWeightChart.querySelectorAll('.dashboard-chart-axis-label')]
    .map((label) => label.textContent);
  expect(weightAxisLabels).toContain('70');
  expect(weightAxisLabels).toContain('80');
  expect(weightAxisLabels).not.toContain('0');
  expect(screen.queryByRole('img', { name: /histograma|radar/i })).not.toBeInTheDocument();
  expect(screen.getByText('Seguimientos recientes')).toBeInTheDocument();
  // Un solo botón por destino: planes aparece una vez y Reportes ya no se ofrece al nutriólogo
  expect(screen.getAllByRole('link', { name: /planes nutricionales/i })).toHaveLength(1);
  expect(screen.queryByRole('link', { name: /reportes/i })).not.toBeInTheDocument();
});

test('doctor dashboard does not invent BMI data when no eligible measurements exist', async () => {
  getDoctorPatients.mockResolvedValue([]);
  useOutletContext.mockReturnValue({
    user: { id: 'doctor-1', name: 'Dr. Salud', role: 'medico' },
  });
  render(<Dashboard />);

  expect(await screen.findByText(/Sin mediciones válidas todavía/)).toBeInTheDocument();
  expect(screen.queryByRole('img', { name: /Ejemplo ficticio|12 personas/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('img', { name: 'Distribución de pacientes adultos por clasificación de IMC' }))
    .not.toBeInTheDocument();
});

test('doctor can save a measurement with its objectives from the dashboard', async () => {
  useOutletContext.mockReturnValue({
    user: { id: 'doctor-1', name: 'Dr. Salud', role: 'medico' },
  });
  updateDoctorPatientProgress.mockResolvedValue({
    patient: {
      id: 'record-1',
      name: 'Luis Paciente',
      progress: {
        heightCm: 170,
        targetWeight: 70,
        weightHistory: [{ date: '2026-03-01', weight: 77 }],
        indicators: {
          hydration: { value: 1.5, target: 2 },
          protein: { value: 80, target: 100 },
          fiber: { value: 20, target: 25 },
          activity: { value: 120, target: 150 },
          sleep: { value: 7, target: 8 },
          adherence: { value: 85, target: 100 },
        },
      },
    },
  });
  render(<Dashboard />);

  fireEvent.change(await screen.findByLabelText('Peso actual (kg)'), { target: { value: '77' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar seguimiento' }));

  await waitFor(() => expect(updateDoctorPatientProgress).toHaveBeenCalledWith(
    'record-1',
    expect.objectContaining({
      weight: 77,
      targetWeight: 70,
      heightCm: 170,
      indicators: expect.objectContaining({
        hydration: { value: 1.5, target: 2 },
        adherence: { value: 85, target: 100 },
      }),
    }),
  ));
});

test('patient dashboard centers on their plan, appointments and doctor, with no expediente links', async () => {
  useOutletContext.mockReturnValue({
    user: { id: 'patient-1', name: 'Luis Paciente', email: 'luis@example.com', role: 'usuario' },
  });
  render(<Dashboard />);

  expect(await screen.findByText('Consejos de nutrición')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Avance hacia mi objetivo' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Indicadores nutricionales' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Mostrar gráfica: Avance hacia mi objetivo' })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('img', { name: /Avance al objetivo de peso en 2 mediciones/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Mostrar gráfica: Avance hacia mi objetivo' }));
  const goalProgressChart = await screen.findByRole('img', { name: /Avance al objetivo de peso en 2 mediciones/ });
  expect(goalProgressChart).toBeInTheDocument();
  expect(goalProgressChart.querySelectorAll('.dashboard-goal-progress-patient-bar')).toHaveLength(2);
  expect(goalProgressChart.querySelectorAll('.dashboard-goal-progress-target-bar')).toHaveLength(2);
  expect(goalProgressChart.querySelector('.dashboard-goal-progress-patient-bar title').textContent)
    .toContain('0% de avance');
  expect(goalProgressChart.querySelectorAll('.dashboard-goal-progress-tick')).toHaveLength(6);
  fireEvent.click(screen.getByRole('button', { name: 'Ocultar gráfica: Avance hacia mi objetivo' }));
  expect(screen.queryByRole('img', { name: /Avance al objetivo de peso en 2 mediciones/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Mostrar gráfica: Indicadores nutricionales' }));
  const radarChart = screen.getByRole('img', { name: /Comparación normalizada de los seis indicadores nutricionales/ });
  expect(radarChart).toBeInTheDocument();
  const indicatorValues = screen.getByRole('list', { name: 'Cumplimiento por indicador' });
  expect(within(indicatorValues).getByText('75%')).toBeInTheDocument();
  expect(screen.getByText('Peso inicial')).toBeInTheDocument();
  expect(screen.getByText('Peso actual')).toBeInTheDocument();
  expect(screen.getByText('Peso objetivo')).toBeInTheDocument();
  expect(screen.getByText('IMC actual')).toBeInTheDocument();
  expect(screen.queryByRole('img', { name: /Evolución del peso y peso objetivo/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('img', { name: /Distribución de pacientes adultos/ })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Nutriólogo asignado' })).toBeInTheDocument();
  expect(screen.getByText('Próximas citas')).toBeInTheDocument();
  expect(screen.getByText('Mi consulta')).toBeInTheDocument();
  expect(screen.queryByText('Seguimientos recientes')).not.toBeInTheDocument();
  // El expediente médico está oculto para el paciente: ningún enlace debe llevar a él
  expect(screen.getByRole('link', { name: /Solicitar consulta/i })).toHaveAttribute('href', '/consultas');
  expect(screen.queryByRole('link', { name: /expediente/i })).not.toBeInTheDocument();
  expect(screen.queryByText('Datos registrados')).not.toBeInTheDocument();
  expect(getDoctorPatients).not.toHaveBeenCalled();
  expect(getMedicalRecord).toHaveBeenCalledTimes(1);
});

test('guest dashboard shows the shared medical card layout without requesting private data', async () => {
  useOutletContext.mockReturnValue({ user: null });
  render(<Dashboard />);

  expect(await screen.findByText('Consejos de nutrición')).toBeInTheDocument();
  expect(screen.getByText('Mi consulta')).toBeInTheDocument();
  // En el lugar del resumen se invita al invitado a iniciar sesión para tener un plan nutricional
  expect(screen.getByRole('heading', { name: 'Tu plan nutricional' })).toBeInTheDocument();
  expect(screen.getByText(/Inicia sesión para tener un plan nutricional/)).toBeInTheDocument();
  // Planes ya está en el menú del invitado: allí se le pide iniciar sesión
  expect(screen.getByRole('link', { name: /planes nutricionales/i })).toHaveAttribute('href', '/planes-nutricionales');
  expect(screen.getAllByRole('button', { name: /iniciar sesión/i }).length).toBeGreaterThanOrEqual(1);
  expect(screen.getByRole('heading', { name: 'Nutriólogo asignado' })).toBeInTheDocument();
  expect(screen.getByText('Inicia sesión para ver a tu nutriólogo asignado.')).toBeInTheDocument();
  expect(within(screen.getByText('Datos registrados').closest('article')).getByRole('heading', { name: '0' }))
    .toBeInTheDocument();
  expect(within(screen.getByText('Expediente completo').closest('article')).getByRole('heading', { name: '0%' }))
    .toBeInTheDocument();
  expect(within(screen.getByText('Datos pendientes', { selector: 'p' }).closest('article')).getByRole('heading', { name: '23' }))
    .toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Completar expediente/i }))
    .toHaveAttribute('href', '/expediente-medico');
  expect(getDoctorPatients).not.toHaveBeenCalled();
  expect(getMedicalRecord).not.toHaveBeenCalled();
  expect(getUsers).not.toHaveBeenCalled();
});
