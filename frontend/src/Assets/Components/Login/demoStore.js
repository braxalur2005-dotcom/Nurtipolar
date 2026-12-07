const DATA_KEY = 'nutripolar.demo.data.v1';
const SESSION_KEY = 'nutripolar.demo.session.v1';
const MODE_KEY = 'nutripolar.demo.enabled.v1';
const DEMO_PASSWORD = 'NutriPolarDemo#2026';
const ROLES = {
  superusuario: 'Superusuario',
  administrador: 'Administración',
  medico: 'Nutriólogo',
  usuario: 'Paciente',
};

const today = new Date().toISOString().slice(0, 10);
const thisYear = new Date().getUTCFullYear();
const startDate = today >= `${thisYear}-11-12` ? `${thisYear}-11-12` : `${thisYear - 1}-11-12`;
const dayCount = Math.max(0, Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86400000));
const addDays = (date, offset) => new Date(Date.parse(`${date}T00:00:00Z`) + offset * 86400000).toISOString().slice(0, 10);
const dateInRange = (ratio) => addDays(startDate, Math.round(dayCount * ratio));
const stamp = (date) => `${date}T12:00:00.000Z`;
const clone = (value) => JSON.parse(JSON.stringify(value));

const doctorsSeed = [
  ['Dra. Mariana Ríos', 'mariana.rios@demo.test', 'Nutrición clínica', 'Consultorio Demo Norte'],
  ['Dr. Javier Luna', 'javier.luna@demo.test', 'Nutrición deportiva', 'Consultorio Demo Centro'],
  ['Dra. Paula Torres', 'paula.torres@demo.test', 'Educación en diabetes', 'Consultorio Demo Sur'],
  ['Dr. Emilio Cruz', 'emilio.cruz@demo.test', 'Nutrición familiar', 'Consultorio Demo Oriente'],
];
const patientsSeed = [
  ['Ana Beltrán Soto', 'ana.beltran@demo.test', 24, 'mujer', 158, 68, 62],
  ['Diego Valdez Mora', 'diego.valdez@demo.test', 31, 'hombre', 172, 66, 68],
  ['Lucía Carrillo Vega', 'lucia.carrillo@demo.test', 42, 'mujer', 165, 82, 72],
  ['Mateo Herrera Gil', 'mateo.herrera@demo.test', 36, 'hombre', 180, 58, 64],
  ['Sofía Navarro León', 'sofia.navarro@demo.test', 29, 'mujer', 162, 72, 65],
  ['Andrés Castañeda Ruiz', 'andres.castaneda@demo.test', 53, 'hombre', 175, 78, 72],
  ['Valeria Méndez Solís', 'valeria.mendez@demo.test', 47, 'mujer', 169, 66, 64],
  ['Tomás Fuentes Lara', 'tomas.fuentes@demo.test', 22, 'hombre', 155, 74, 62],
];
const foodSeed = [
  ['Avena', 'Cereales', '40 g', 152, 5, 27, 3, 4, 'Bajo'],
  ['Aguacate', 'Grasas saludables', '50 g', 80, 1, 4, 7, 3, 'Bajo'],
  ['Pechuga de pollo', 'Proteínas', '100 g', 165, 31, 0, 4, 0, 'Bajo'],
  ['Yogur natural', 'Lácteos', '125 g', 78, 5, 8, 2, 0, 'Bajo'],
  ['Frijoles cocidos', 'Leguminosas', '100 g', 127, 9, 23, 1, 9, 'Bajo'],
  ['Manzana', 'Frutas', '1 pieza', 95, 1, 25, 0, 4, 'Medio'],
  ['Salmón', 'Proteínas', '100 g', 208, 20, 0, 13, 0, 'Bajo'],
  ['Espinaca', 'Verduras', '100 g', 23, 3, 4, 0, 2, 'Bajo'],
  ['Tortilla de maíz', 'Cereales', '2 piezas', 104, 3, 22, 1, 3, 'Bajo'],
  ['Almendras', 'Frutos secos', '15 g', 87, 3, 3, 8, 2, 'Bajo'],
];

function makeInitialState() {
  const users = [
    { id: 'demo-superusuario', name: 'Alex Demo Superusuario', email: 'superusuario@demo.test', role: 'superusuario' },
    { id: 'demo-administrador', name: 'Laura Demo Administradora', email: 'administradora@demo.test', role: 'administrador' },
    ...doctorsSeed.map(([name, email, specialty, clinicAddress], index) => ({
      id: `demo-doctor-${index + 1}`,
      name,
      email,
      role: 'medico',
      phone: `55500020${String(index + 1).padStart(2, '0')}`,
      specialty,
      professionalTitle: 'Licenciado(a) en Nutrición',
      professionalLicense: `DEMO-NUT-00${index + 1}`,
      professionalBio: 'Perfil ficticio para explorar las herramientas de NutriPolar.',
      clinicAddress,
    })),
    ...patientsSeed.map(([name, email, age], index) => ({
      id: `demo-patient-${index + 1}`,
      name,
      email,
      role: 'usuario',
      phone: `55500010${String(index + 1).padStart(2, '0')}`,
    })),
  ].map((user, index) => ({
    isActive: true,
    accountStatus: 'activa',
    mustChangePassword: false,
    loginLocked: false,
    blockedCount: 0,
    unblockedCount: 0,
    createdAt: stamp(addDays(startDate, Math.min(index, dayCount))),
    ...user,
  }));
  const records = patientsSeed.map(([name, , age, sex, heightCm, weight, targetWeight], index) => {
    const user = users.find(({ id }) => id === `demo-patient-${index + 1}`);
    const doctor = users.find(({ id }) => id === `demo-doctor-${Math.floor(index / 2) + 1}`);
    const baseWeight = weight + 4.5;
    const progressDates = [startDate, dateInRange(0.33), dateInRange(0.66), today];
    const birthDate = `${thisYear - age}-04-15`;
    return {
      id: `demo-record-${index + 1}`,
      folio: `DEMO-POL-${String(index + 1).padStart(4, '0')}`,
      ownerId: user.id,
      assignedDoctorId: doctor.id,
      data: {
        nombreCompleto: name,
        fechaNacimiento: birthDate,
        edad: String(age),
        sexo: sex,
        sexualmenteActivo: index % 2 === 0 ? 'Sí' : 'No',
        estadoCivil: index % 2 === 0 ? 'Soltero(a)' : 'Casado(a)',
        ocupacion: ['Docente', 'Ingeniero', 'Diseñadora', 'Comerciante'][index % 4],
        escolaridad: 'Licenciatura',
        residencia: 'Ciudad de México (dato de demostración)',
        grupoSanguineo: ['A+', 'O+', 'B+', 'No lo sé'][index % 4],
        alergias: index % 3 === 0 ? 'Sí' : 'No',
        reaccionAlergica: index % 3 === 0 ? 'Reacción leve referida (dato ficticio).' : '',
        motivoPrincipal: ['Mejorar hábitos', 'Seguimiento de peso', 'Organizar horarios de comida', 'Mejorar rendimiento'][index % 4],
        tipoAtencion: 'Primera vez',
        tiempoEvolucion: 'Desde hace varias semanas',
        medicoReferente: 'Sin referencia externa (dato de demostración).',
        cuadroClinico: 'Paciente ficticio en seguimiento nutricional. No usar como expediente clínico real.',
        dolorEVA: String(1 + (index % 8)),
        tratamientosPrevios: 'Ninguno reportado en este ejemplo.',
        diabetesFamiliar: index % 2 === 0 ? 'No' : 'No lo sé',
        hipertensionFamiliar: index % 3 === 0 ? 'Sí' : 'No',
        cardiopatiasFamiliar: 'No',
        cancerFamiliar: 'No lo sé',
        enfermedadRenalFamiliar: 'No',
        trastornosPsiquiatricosFamiliar: 'No lo sé',
        notasHeredofamiliares: 'Antecedentes ficticios para navegar el expediente.',
        patologiasCronicas: index === 2 ? 'Dato clínico ficticio para demostración.' : 'Ninguna reportada en este ejemplo.',
        cirugiasHospitalizaciones: 'Ninguna reportada en este ejemplo.',
        traumatismos: 'Ninguno reportado en este ejemplo.',
        transfusiones: 'Ninguna reportada en este ejemplo.',
        medicamentosHabituales: 'Ninguno reportado en este ejemplo.',
        cardiovascular: 'Sin hallazgos referidos en este ejemplo.',
        respiratorio: 'Sin hallazgos referidos en este ejemplo.',
        digestivo: 'Digestión regular (dato de demostración).',
        neurologico: 'Sin hallazgos referidos en este ejemplo.',
        conclusionPlan: 'Ejemplo educativo: revisar hábitos y evolución con el nutriólogo.',
      },
      progress: {
        heightCm,
        targetWeight,
        weightHistory: progressDates.map((date, step) => ({
          date,
          weight: Math.round((baseWeight - step * 1.5) * 10) / 10,
        })),
        indicators: {
          hydration: { value: 1.6 + (age % 4) * 0.2, target: 2.4 },
          protein: { value: 75 + (age % 5) * 5, target: 100 },
          fiber: { value: 20 + (age % 4) * 3, target: 30 },
          activity: { value: 90 + (age % 5) * 10, target: 150 },
          sleep: { value: 6 + (age % 3) * 0.5, target: 8 },
          adherence: { value: 65 + (age % 4) * 8, target: 100 },
        },
      },
      completedAt: stamp(startDate),
      updatedAt: stamp(today),
    };
  });
  const foods = foodSeed.map(([name, category, portion, calories, protein, carbs, fat, fiber, glycemicIndex], index) => ({
    id: `demo-food-${index + 1}`, name, category, portion, calories, protein, carbs, fat, fiber, glycemicIndex,
    tags: ['Demostración'],
  }));
  const plans = records.map((record, index) => {
    const patient = users.find(({ id }) => id === record.ownerId);
    const doctor = users.find(({ id }) => id === record.assignedDoctorId);
    const [, , age, sex, height, weight] = patientsSeed[index];
    const geb = sex === 'hombre'
      ? 88.362 + (13.397 * weight) + (4.799 * height) - (5.677 * age)
      : 447.593 + (9.247 * weight) + (3.098 * height) - (4.33 * age);
    return {
      id: `demo-plan-${index + 1}`,
      patient: brief(patient),
      doctor: brief(doctor),
      name: `Plan demo ${patient.name.split(' ')[0]} · ${index + 1}`,
      goal: ['Mantenimiento', 'Pérdida de peso', 'Mejora de hábitos', 'Ganancia muscular'][index % 4],
      calories: 1600 + (index % 4) * 150,
      carbs: 45,
      protein: 30,
      fat: 25,
      meals: 'Desayuno: avena y fruta. Comida: proteína, verduras y cereal. Cena: opción ligera.',
      notes: 'Datos ficticios para demostración local; cualquier recomendación debe revisarla un profesional.',
      status: index % 4 === 3 ? 'En ajuste' : 'Activo',
      adherence: 62 + (index % 5) * 7,
      harrisBenedict: { sex, weight, height, age, geb: Math.round(geb * 10) / 10 },
      startDate,
      endDate: today,
      createdAt: stamp(startDate),
    };
  });
  const consultas = records.flatMap((record, index) => {
    const patient = users.find(({ id }) => id === record.ownerId);
    const doctor = users.find(({ id }) => id === record.assignedDoctorId);
    return [
      ['Valoración inicial', 'Revisar hábitos y objetivos de ejemplo.', 'Completada', 0],
      ['Seguimiento de hábitos', 'Revisar registro de comidas de la semana.', index === 2 || index === 7 ? 'Cancelada' : 'Completada', 0.33],
      ['Control nutricional', 'Revisar avances y actualizar el plan.', 'Completada', 0.66],
      ['Seguimiento nutricional', 'Revisar evolución y resolver dudas del plan.', index % 2 === 0 ? 'Confirmada' : 'Pendiente', 1],
    ].map(([type, reason, status, ratio], appointmentIndex) => ({
      id: `demo-consulta-${index + 1}-${appointmentIndex + 1}`,
      patient: brief(patient),
      doctor: brief(doctor),
      date: dateInRange(ratio),
      time: index % 2 === 0 ? '09:00' : '11:00',
      type,
      reason,
      status,
      requestedBy: appointmentIndex === 3 && index % 2 !== 0 ? 'paciente' : 'medico',
      rescheduledFrom: index === 0 && appointmentIndex === 3 ? { date: dateInRange(0.9), time: '15:00' } : null,
      createdAt: stamp(dateInRange(ratio)),
      updatedAt: stamp(dateInRange(ratio)),
    }));
  });
  const assignments = records.flatMap((record, index) => [0, 1, 2].map((offset) => ({
    foodId: foods[(index * 3 + offset) % foods.length].id,
    patientId: record.ownerId,
    doctorId: record.assignedDoctorId,
    note: `Porción de ejemplo ${offset + 1}: integrar en el plan y revisar tolerancia.`,
    createdAt: stamp(dateInRange(Math.min(1, (index + offset) / 8))),
  })));
  const solicitudes = records.map((record, index) => {
    const patient = users.find(({ id }) => id === record.ownerId);
    const doctor = users.find(({ id }) => id === record.assignedDoctorId);
    return {
      id: `demo-solicitud-${index + 1}`,
      type: 'alta_medico',
      status: 'Completada',
      userId: patient.id,
      applicant: { name: patient.name, email: patient.email, phone: patient.phone },
      requestedBy: brief(doctor),
      doctor: brief(doctor),
      requestedDoctor: null,
      completedBy: brief(users[1]),
      completedAt: stamp(dateInRange(index / 8)),
      notes: 'Solicitud ficticia completada; paciente vinculado al nutriólogo.',
      createdAt: stamp(dateInRange(index / 8)),
    };
  });
  solicitudes.push(
    {
      id: 'demo-solicitud-pendiente-1', type: 'alta_medico', status: 'Pendiente',
      applicant: { name: 'Camila Ejemplo', email: 'camila.ejemplo@demo.test', phone: '5550003001' },
      requestedBy: brief(users[2]), doctor: null, requestedDoctor: null, completedBy: null,
      completedAt: null, notes: 'Solicitud de demostración pendiente de aprobación.', createdAt: stamp(today),
    },
    {
      id: 'demo-solicitud-pendiente-2', type: 'alta_medico', status: 'Pendiente',
      applicant: { name: 'Bruno Ejemplo', email: 'bruno.ejemplo@demo.test', phone: '5550003002' },
      requestedBy: brief(users[3]), doctor: null, requestedDoctor: null, completedBy: null,
      completedAt: null, notes: 'Solicitud de demostración pendiente de aprobación.', createdAt: stamp(today),
    },
  );
  const movements = consultas.filter(({ status }) => status === 'Completada').slice(0, 16).map((consulta, index) => ({
    id: `demo-movement-${index + 1}`,
    date: consulta.date,
    concept: `Consulta demo: ${consulta.type}`,
    person: consulta.patient.name,
    type: 'Consulta',
    amount: 650,
    status: index % 2 === 0 ? 'Pagado' : 'Pendiente',
    automatic: true,
  }));
  plans.forEach((plan, index) => movements.push({
    id: `demo-movement-plan-${index + 1}`,
    date: startDate,
    concept: `Plan demo: ${plan.name}`,
    person: plan.patient.name,
    type: 'Plan',
    amount: 1500,
    status: index % 2 === 0 ? 'Pagado' : 'Pendiente',
    automatic: true,
  }));
  const notifications = [];
  patientsSeed.forEach(([name], index) => {
    const recipient = `demo-patient-${index + 1}`;
    [
      ['plan', 'Plan nutricional demo activo', 'Tu plan de demostración está disponible para revisar.', '/planes-nutricionales'],
      ['alimento', 'Tienes alimentos asignados', 'Tu nutriólogo agregó alimentos de ejemplo a tu catálogo.', '/alimentos'],
      ['consulta', 'Seguimiento de demostración', 'Consulta las fechas y el estado de tus citas en el calendario.', '/consultas'],
    ].forEach(([type, title, message, link], itemIndex) => notifications.push({
      id: `demo-notification-${recipient}-${itemIndex}`,
      recipientId: recipient, type, title, message, link,
      read: (index + itemIndex) % 2 !== 0,
      createdAt: stamp(dateInRange((index + itemIndex) / 10)),
    }));
  });
  doctorsSeed.forEach(([name], index) => notifications.push({
    id: `demo-notification-doctor-${index + 1}`,
    recipientId: `demo-doctor-${index + 1}`,
    type: 'expediente',
    title: 'Resumen de pacientes demo',
    message: 'Tienes pacientes, expedientes y seguimientos de demostración vinculados.',
    link: '/pacientes',
    read: index % 2 === 0,
    createdAt: stamp(today),
  }));
  notifications.push({
    id: 'demo-notification-admin',
    recipientId: 'demo-administrador',
    type: 'solicitud',
    title: 'Solicitudes de demostración pendientes',
    message: 'Hay solicitudes de ejemplo listas para revisar.',
    link: '/solicitudes',
    read: false,
    createdAt: stamp(today),
  });
  return { users, records, foods, plans, consultas, assignments, solicitudes, movements, notifications };
}

function brief(user) {
  return user ? { id: user.id, name: user.name, email: user.email || '' } : null;
}

function readState() {
  const stored = window.localStorage.getItem(DATA_KEY);
  if (!stored) {
    const initial = makeInitialState();
    writeState(initial);
    return initial;
  }
  try {
    const state = JSON.parse(stored);
    if (!state || !Array.isArray(state.users) || !Array.isArray(state.records)) {
      throw new Error('El formato de datos guardados no es válido.');
    }
    return state;
  } catch (error) {
    throw new Error(`No se pudieron leer los datos locales de demostración: ${error.message}`);
  }
}

function writeState(state) {
  try {
    window.localStorage.setItem(DATA_KEY, JSON.stringify(state));
  } catch (error) {
    throw new Error(`No se pudieron guardar los datos locales de demostración: ${error.message}`);
  }
}

function setSession(userId) {
  try {
    window.localStorage.setItem(MODE_KEY, 'true');
    window.localStorage.setItem(SESSION_KEY, userId);
  } catch (error) {
    throw new Error(`No se pudo guardar la sesión de demostración: ${error.message}`);
  }
}

function currentUser(state = readState()) {
  const userId = window.localStorage.getItem(SESSION_KEY);
  return state.users.find(({ id }) => id === userId) || null;
}

function requireUser(state) {
  const user = currentUser(state);
  if (!user) throw new Error('Inicia sesión para continuar con la demostración.');
  if (user.isActive === false || user.loginLocked) throw new Error('Esta cuenta de demostración no está disponible.');
  return user;
}

function requireRole(user, roles) {
  if (!roles.includes(user.role)) throw new Error('Tu rol no tiene permiso para realizar esta acción.');
}

function notify(state, recipientId, type, title, message, link) {
  if (!recipientId) return;
  state.notifications.unshift({
    id: `demo-notification-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    recipientId, type, title, message, link, read: false, createdAt: new Date().toISOString(),
  });
}

function medicalRecord(state, record, includeProgress = true) {
  if (!record) return null;
  const doctor = state.users.find(({ id }) => id === record.assignedDoctorId);
  return {
    id: record.id,
    folio: record.folio,
    data: record.data,
    ...(includeProgress ? { progress: record.progress || {} } : {}),
    completedAt: record.completedAt,
    updatedAt: record.updatedAt,
    assignedDoctor: doctor ? { ...doctor } : null,
  };
}

function doctorPatient(state, record) {
  const patient = state.users.find(({ id }) => id === record.ownerId);
  const doctor = state.users.find(({ id }) => id === record.assignedDoctorId);
  if (!patient) return null;
  return {
    id: record.id,
    userId: patient.id,
    folio: record.folio,
    name: patient.name,
    email: patient.email,
    phone: patient.phone || '',
    isActive: patient.isActive !== false,
    age: Number(record.data.edad) || null,
    dateOfBirth: record.data.fechaNacimiento || null,
    progress: record.progress || {},
    loginLocked: patient.loginLocked === true,
    blockedCount: patient.blockedCount || 0,
    unblockedCount: patient.unblockedCount || 0,
    reason: record.data.motivoPrincipal || '',
    assignedDoctor: doctor ? { id: doctor.id, name: doctor.name } : null,
    updatedAt: record.updatedAt,
  };
}

function makeUser(name, email, role) {
  const id = `demo-user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id, name: name.trim(), email: email.trim().toLowerCase(), role, isActive: true,
    accountStatus: 'activa', mustChangePassword: false, loginLocked: false,
    blockedCount: 0, unblockedCount: 0, createdAt: new Date().toISOString(),
  };
}

function findRecord(state, id) {
  return state.records.find((record) => record.id === id || record.ownerId === id);
}

function addPatientRecord(state, user, doctorId = null, data = {}) {
  const record = {
    id: `demo-record-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    folio: `DEMO-POL-${String(state.records.length + 1).padStart(4, '0')}`,
    ownerId: user.id,
    assignedDoctorId: doctorId,
    data: { nombreCompleto: user.name, motivoPrincipal: 'Seguimiento nutricional', ...data },
    progress: { heightCm: 165, targetWeight: 65, weightHistory: [], indicators: {} },
    completedAt: null,
    updatedAt: new Date().toISOString(),
  };
  state.records.push(record);
  return record;
}

function makeSolicitud(state, values) {
  const item = {
    id: `demo-solicitud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    status: 'Pendiente', requestedBy: null, doctor: null, requestedDoctor: null,
    completedBy: null, completedAt: null, notes: '', createdAt: new Date().toISOString(),
    ...values,
  };
  state.solicitudes.unshift(item);
  return item;
}

function parseBody(options) {
  if (!options.body) return {};
  try {
    return typeof options.body === 'string' ? JSON.parse(options.body) : options.body;
  } catch {
    throw new Error('Los datos enviados en la demostración no tienen un formato válido.');
  }
}

function monthSummary(movements) {
  const months = [];
  const labels = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() - offset);
    const key = date.toISOString().slice(0, 7);
    months.push({ key, label: labels[date.getUTCMonth()], amount: 0 });
  }
  movements.filter(({ status }) => status === 'Pagado').forEach((movement) => {
    const month = months.find(({ key }) => key === movement.date.slice(0, 7));
    if (month) month.amount += Number(movement.amount) || 0;
  });
  return months;
}

export function isDemoModeActive() {
  return window.localStorage.getItem(MODE_KEY) === 'true';
}

export function getDemoCurrentUser() {
  return isDemoModeActive() ? currentUser() : null;
}

export function getDemoAccounts() {
  return makeInitialState().users.map((user) => ({ ...user, roleLabel: ROLES[user.role] || user.role }));
}

export function startDemoSession(userId) {
  const state = readState();
  const user = state.users.find((candidate) => candidate.id === userId);
  if (!user) throw new Error('No se encontró esa cuenta de demostración.');
  if (user.isActive === false || user.loginLocked) throw new Error('Esta cuenta de demostración no está disponible.');
  setSession(user.id);
  return { ...user, isDemo: true };
}

export function exitDemoMode() {
  window.localStorage.removeItem(SESSION_KEY);
  window.localStorage.removeItem(MODE_KEY);
}

export async function requestDemoApi(path, options = {}) {
  const url = new URL(path, window.location.origin);
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const method = (options.method || 'GET').toUpperCase();
  const body = parseBody(options);
  const route = `/${parts.join('/')}`;
  const state = readState();

  if (route === '/api/auth/login' && method === 'POST') {
    const user = state.users.find(({ email }) => email === String(body.email || '').trim().toLowerCase());
    if (!user || body.password !== DEMO_PASSWORD) throw new Error('Usa el acceso rápido de demostración o la contraseña demo indicada.');
    setSession(user.id);
    return { user: { ...user, isDemo: true } };
  }
  if (route === '/api/auth/register' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    if (state.users.some((user) => user.email === email)) throw new Error('Ya existe una cuenta con ese correo electrónico.');
    const user = makeUser(body.name || '', email, 'usuario');
    user.accountStatus = 'pendiente';
    user.isActive = false;
    state.users.push(user);
    makeSolicitud(state, { type: 'registro', userId: user.id, applicant: { name: user.name, email, phone: '' } });
    writeState(state);
    return { pending: true, message: 'Se guardó una solicitud ficticia local para la demostración.' };
  }
  if (route === '/api/auth/me' && method === 'GET') {
    const user = currentUser(state);
    return user ? { user: { ...user, isDemo: true } } : { user: null };
  }
  if (route === '/api/auth/logout' && method === 'POST') {
    window.localStorage.removeItem(SESSION_KEY);
    return null;
  }

  const user = requireUser(state);
  if (route === '/api/auth/profile' && method === 'PATCH') {
    user.name = body.name;
    user.avatar = body.avatar || '';
    user.phone = body.phone || '';
    if (user.role === 'medico') {
      ['professionalTitle', 'specialty', 'professionalLicense', 'professionalBio', 'clinicAddress']
        .forEach((field) => { user[field] = body[field] || ''; });
    }
    writeState(state);
    return { user: { ...user, isDemo: true } };
  }
  if (route === '/api/auth/password' && method === 'PUT') {
    user.mustChangePassword = false;
    writeState(state);
    return { user: { ...user, isDemo: true } };
  }
  if (route === '/api/users' && method === 'GET') {
    requireRole(user, ['superusuario', 'administrador']);
    return { users: state.users.map((account) => ({ ...account })) };
  }
  if (route === '/api/users' && method === 'POST') {
    requireRole(user, ['superusuario', 'administrador']);
    if (state.users.some((account) => account.email === String(body.email || '').trim().toLowerCase())) {
      throw new Error('Ya existe una cuenta con ese correo electrónico.');
    }
    const account = makeUser(body.name || '', body.email || '', body.role || 'usuario');
    state.users.push(account);
    if (account.role === 'usuario') addPatientRecord(state, account);
    writeState(state);
    return { user: { ...account } };
  }
  if (parts[1] === 'users' && parts[2]) {
    requireRole(user, ['superusuario', 'administrador']);
    const account = state.users.find((candidate) => candidate.id === parts[2]);
    if (!account) throw new Error('No se encontró el usuario.');
    if (parts[3] === 'status' && method === 'PATCH') {
      account.isActive = Boolean(body.isActive);
      if (!body.isActive) account.blockedCount = (account.blockedCount || 0) + 1;
      else account.unblockedCount = (account.unblockedCount || 0) + 1;
      notify(state, account.id, 'cuenta', body.isActive ? 'Tu cuenta fue reactivada' : 'Tu cuenta fue bloqueada', `${user.name} actualizó el estado de tu cuenta.`, '/');
      writeState(state);
      return { user: { ...account } };
    }
    if (parts[3] === 'unlock' && method === 'PATCH') {
      account.loginLocked = false;
      account.failedLoginAttempts = 0;
      account.unblockedCount = (account.unblockedCount || 0) + 1;
      writeState(state);
      return { user: { ...account }, temporaryPassword: null };
    }
    if (parts[3] === 'role' && method === 'PATCH') {
      requireRole(user, ['superusuario']);
      account.role = body.role;
      writeState(state);
      return { user: { ...account } };
    }
    if (parts.length === 3 && method === 'DELETE') {
      if (account.id === user.id || account.role === 'superusuario') throw new Error('No puedes eliminar esta cuenta.');
      state.users = state.users.filter(({ id }) => id !== account.id);
      state.records = state.records.filter(({ ownerId }) => ownerId !== account.id);
      state.consultas = state.consultas.filter(({ patient, doctor }) => patient.id !== account.id && doctor?.id !== account.id);
      state.plans = state.plans.filter(({ patient, doctor }) => patient.id !== account.id && doctor?.id !== account.id);
      state.assignments = state.assignments.filter(({ patientId, doctorId }) => patientId !== account.id && doctorId !== account.id);
      state.notifications = state.notifications.filter(({ recipientId }) => recipientId !== account.id);
      writeState(state);
      return null;
    }
  }
  if (route === '/api/medical-record' && method === 'GET') {
    requireRole(user, ['usuario']);
    return { record: medicalRecord(state, findRecord(state, user.id)) };
  }
  if (route === '/api/medical-record' && method === 'PUT') {
    requireRole(user, ['usuario']);
    const record = findRecord(state, user.id);
    if (!record) throw new Error('No se encontró el expediente médico.');
    record.data = { ...record.data, ...(body.data || {}) };
    if (body.completed) record.completedAt = new Date().toISOString();
    record.updatedAt = new Date().toISOString();
    writeState(state);
    return { record: medicalRecord(state, record) };
  }
  if (route === '/api/admin/medical-records' && method === 'GET') {
    requireRole(user, ['superusuario', 'administrador']);
    return {
      doctors: state.users.filter(({ role }) => role === 'medico').map((doctor) => ({
        id: doctor.id, name: doctor.name, email: doctor.email, isActive: doctor.isActive !== false,
      })),
      patients: state.users.filter(({ role, accountStatus }) => role === 'usuario' && accountStatus !== 'pendiente').map((patient) => ({
        user: { ...patient },
        record: medicalRecord(state, findRecord(state, patient.id), false),
      })),
    };
  }
  if (parts[1] === 'admin' && parts[2] === 'medical-records' && parts[4] === 'doctor' && method === 'PATCH') {
    requireRole(user, ['superusuario', 'administrador']);
    const record = findRecord(state, parts[3]);
    const doctor = body.doctorId ? state.users.find(({ id, role, isActive }) => id === body.doctorId && role === 'medico' && isActive) : null;
    if (!record || (body.doctorId && !doctor)) throw new Error('Selecciona un expediente y un nutriólogo válidos.');
    record.assignedDoctorId = doctor ? doctor.id : null;
    state.consultas.forEach((consulta) => {
      if (consulta.patient.id === record.ownerId && ['Pendiente', 'Confirmada'].includes(consulta.status)) {
        consulta.doctor = brief(doctor);
      }
    });
    if (doctor) notify(state, doctor.id, 'expediente', 'Nuevo paciente asignado', 'Se te asignó un paciente de demostración.', '/pacientes');
    writeState(state);
    return { record: medicalRecord(state, record, false) };
  }
  if (route === '/api/doctor/patients' && method === 'GET') {
    requireRole(user, ['medico']);
    return { patients: state.records.filter(({ assignedDoctorId }) => assignedDoctorId === user.id).map((record) => doctorPatient(state, record)) };
  }
  if (route === '/api/doctor/patients' && method === 'POST') {
    requireRole(user, ['medico']);
    if (state.users.some((account) => account.email === String(body.email || '').trim().toLowerCase())) {
      throw new Error('Ya existe una cuenta con ese correo electrónico.');
    }
    const account = makeUser(body.name || '', body.email || '', 'usuario');
    account.phone = `${body.phoneCountryCode || '+52'} ${body.phone || ''}`.trim();
    state.users.push(account);
    const record = addPatientRecord(state, account, user.id, body.data || {});
    notify(state, account.id, 'expediente', 'Tu nutriólogo creó tu expediente', 'Ya puedes consultar tu información de demostración.', '/expediente-medico');
    writeState(state);
    return { patient: doctorPatient(state, record), record: medicalRecord(state, record), temporaryPassword: DEMO_PASSWORD };
  }
  if (parts[1] === 'doctor' && parts[2] === 'patients' && parts[3]) {
    requireRole(user, ['medico']);
    const record = findRecord(state, parts[3]);
    if (!record || record.assignedDoctorId !== user.id) throw new Error('No se encontró el paciente asignado.');
    if (parts[4] === 'report-lock' && method === 'POST') {
      notify(state, 'demo-administrador', 'cuenta', 'Cuenta reportada por nutriólogo', 'Se reportó una cuenta de paciente de demostración.', '/usuarios');
      notify(state, 'demo-superusuario', 'cuenta', 'Cuenta reportada por nutriólogo', 'Se reportó una cuenta de paciente de demostración.', '/usuarios');
      writeState(state);
      return { success: true };
    }
    if (parts[4] === 'progress' && method === 'PATCH') {
      record.progress = { ...record.progress, ...(body.progress || {}) };
      record.updatedAt = new Date().toISOString();
      if (body.progress?.weight && body.progress?.date) {
        record.progress.weightHistory = [...(record.progress.weightHistory || []), { date: body.progress.date, weight: body.progress.weight }];
      }
      writeState(state);
      return { patient: doctorPatient(state, record), progress: record.progress };
    }
    if (method === 'GET') return { patient: doctorPatient(state, record), record: medicalRecord(state, record) };
    if (method === 'PATCH') {
      record.data = { ...record.data, ...(body.data || {}) };
      record.updatedAt = new Date().toISOString();
      writeState(state);
      return { patient: doctorPatient(state, record), record: medicalRecord(state, record) };
    }
    if (method === 'DELETE') {
      state.records = state.records.filter(({ id }) => id !== record.id);
      state.users = state.users.filter(({ id }) => id !== record.ownerId);
      state.consultas = state.consultas.filter(({ patient }) => patient.id !== record.ownerId);
      state.plans = state.plans.filter(({ patient }) => patient.id !== record.ownerId);
      state.assignments = state.assignments.filter(({ patientId }) => patientId !== record.ownerId);
      writeState(state);
      return null;
    }
  }
  if (route === '/api/solicitudes/doctors' && method === 'GET') {
    return { doctors: state.users.filter(({ role, isActive }) => role === 'medico' && isActive !== false).map(brief) };
  }
  if (route === '/api/solicitudes' && method === 'GET') {
    const visible = ['administrador', 'superusuario'].includes(user.role)
      ? state.solicitudes
      : state.solicitudes.filter((item) => item.requestedBy?.id === user.id || item.userId === user.id);
    return { solicitudes: clone(visible) };
  }
  if (route === '/api/solicitudes' && method === 'POST') {
    const solicitud = makeSolicitud(state, {
      type: body.type || 'alta_medico',
      applicant: { name: body.name || user.name, email: body.email || user.email, phone: body.phone || '' },
      requestedBy: brief(user),
      userId: body.type === 'reasignacion' ? user.id : null,
      requestedDoctor: body.doctorId ? brief(state.users.find(({ id }) => id === body.doctorId)) : null,
      notes: body.notes || '',
    });
    notify(state, 'demo-administrador', 'solicitud', 'Nueva solicitud de demostración', `${user.name} envió una solicitud.`, '/solicitudes');
    notify(state, 'demo-superusuario', 'solicitud', 'Nueva solicitud de demostración', `${user.name} envió una solicitud.`, '/solicitudes');
    writeState(state);
    return { solicitud };
  }
  if (parts[1] === 'solicitudes' && parts[2] && parts[3] === 'complete' && method === 'PATCH') {
    requireRole(user, ['administrador', 'superusuario']);
    const solicitud = state.solicitudes.find(({ id }) => id === parts[2]);
    if (!solicitud) throw new Error('No se encontró la solicitud.');
    const doctor = state.users.find(({ id, role, isActive }) => id === (body.doctorId || solicitud.requestedBy?.id) && role === 'medico' && isActive);
    if (!doctor) throw new Error('Elige un nutriólogo activo para asignar al paciente.');
    let patient = solicitud.userId && state.users.find(({ id }) => id === solicitud.userId);
    if (!patient && solicitud.type !== 'reasignacion') {
      patient = makeUser(solicitud.applicant.name, solicitud.applicant.email, 'usuario');
      patient.phone = solicitud.applicant.phone || '';
      state.users.push(patient);
    }
    if (patient) {
      const record = findRecord(state, patient.id) || addPatientRecord(state, patient, doctor.id);
      record.assignedDoctorId = doctor.id;
      solicitud.doctor = brief(doctor);
      notify(state, patient.id, 'solicitud', 'Tu solicitud fue aprobada', `Tu nutriólogo es ${doctor.name}.`, '/consultas');
    }
    solicitud.status = 'Completada';
    solicitud.completedBy = brief(user);
    solicitud.completedAt = new Date().toISOString();
    writeState(state);
    return { solicitud: clone(solicitud), user: patient ? { ...patient } : null, temporaryPassword: patient ? DEMO_PASSWORD : null };
  }
  if (route === '/api/consultas' && method === 'GET') {
    const consultas = state.consultas.filter((item) => user.role === 'usuario'
      ? item.patient.id === user.id
      : user.role === 'medico' ? item.doctor?.id === user.id : true);
    return { consultas: clone(consultas) };
  }
  if (route === '/api/consultas' && method === 'POST') {
    requireRole(user, ['usuario', 'medico']);
    const patient = user.role === 'usuario' ? user : state.users.find(({ id }) => id === body.patientId);
    const record = patient && findRecord(state, patient.id);
    if (!patient || (user.role === 'medico' && record?.assignedDoctorId !== user.id)) throw new Error('Elige a uno de tus pacientes.');
    const consulta = {
      id: `demo-consulta-${Date.now()}`, patient: brief(patient),
      doctor: brief(state.users.find(({ id }) => id === (user.role === 'medico' ? user.id : record?.assignedDoctorId))),
      date: body.date || today, time: body.time || '09:00',
      type: body.type || 'Seguimiento nutricional', reason: body.reason || '',
      status: user.role === 'medico' ? 'Confirmada' : 'Pendiente',
      requestedBy: user.role === 'medico' ? 'medico' : 'paciente',
      rescheduledFrom: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    state.consultas.unshift(consulta);
    if (consulta.doctor) notify(state, consulta.doctor.id, 'consulta', 'Nueva solicitud de consulta', `${patient.name} solicitó una consulta.`, '/consultas');
    writeState(state);
    return { consulta };
  }
  if (parts[1] === 'consultas' && parts[2] && method === 'PATCH') {
    const consulta = state.consultas.find(({ id }) => id === parts[2]);
    if (!consulta) throw new Error('No se encontró la consulta.');
    if (user.role === 'usuario' && consulta.patient.id !== user.id) throw new Error('No se encontró la consulta.');
    if (user.role === 'medico' && consulta.doctor?.id !== user.id) throw new Error('No se encontró la consulta.');
    if (body.date || body.time) {
      consulta.rescheduledFrom = { date: consulta.date, time: consulta.time };
      consulta.date = body.date || consulta.date;
      consulta.time = body.time || consulta.time;
    }
    if (body.type) consulta.type = body.type;
    if (body.reason !== undefined) consulta.reason = body.reason;
    if (body.status) consulta.status = body.status;
    consulta.updatedAt = new Date().toISOString();
    notify(state, consulta.patient.id, 'consulta', `Consulta ${consulta.status.toLowerCase()}`, 'El estado o los detalles de tu cita cambiaron.', '/consultas');
    if (consulta.status === 'Completada') state.movements.push({
      id: `demo-movement-${Date.now()}`, date: today, concept: `Consulta: ${consulta.type}`,
      person: consulta.patient.name, type: 'Consulta', amount: 650, status: 'Pendiente', automatic: true,
    });
    writeState(state);
    return { consulta: clone(consulta) };
  }
  if (route === '/api/planes' && method === 'GET') {
    return { plans: clone(state.plans.filter((plan) => user.role === 'usuario'
      ? plan.patient.id === user.id : user.role === 'medico' ? plan.doctor.id === user.id : true)) };
  }
  if (route === '/api/planes' && method === 'POST') {
    requireRole(user, ['medico']);
    const record = findRecord(state, body.patientId);
    const patient = record && state.users.find(({ id }) => id === record.ownerId);
    if (!patient || record.assignedDoctorId !== user.id) throw new Error('Elige a uno de tus pacientes.');
    const plan = {
      id: `demo-plan-${Date.now()}`, patient: brief(patient), doctor: brief(user),
      name: body.name || 'Nuevo plan nutricional', goal: body.goal || 'Mantenimiento',
      calories: Number(body.calories) || 2000, carbs: Number(body.carbs) || 45,
      protein: Number(body.protein) || 30, fat: Number(body.fat) || 25,
      meals: body.meals || '', notes: body.notes || '', status: body.status || 'Activo',
      adherence: Number(body.adherence) || 0, harrisBenedict: body.harrisBenedict || null,
      startDate: body.startDate || today, endDate: body.endDate || today, createdAt: new Date().toISOString(),
    };
    state.plans.unshift(plan);
    state.movements.push({ id: `demo-movement-${Date.now()}`, date: today, concept: `Plan: ${plan.name}`, person: patient.name, type: 'Plan', amount: 1500, status: 'Pendiente', automatic: true });
    notify(state, patient.id, 'plan', 'Tienes un nuevo plan nutricional', `${user.name} te asignó el plan “${plan.name}”.`, '/planes-nutricionales');
    writeState(state);
    return { plan };
  }
  if (parts[1] === 'planes' && parts[2]) {
    requireRole(user, ['medico']);
    const plan = state.plans.find(({ id, doctor }) => id === parts[2] && doctor.id === user.id);
    if (!plan) throw new Error('No se encontró el plan.');
    if (method === 'PATCH') {
      Object.assign(plan, body);
      notify(state, plan.patient.id, 'plan', 'Tu plan nutricional se actualizó', `Se actualizó el plan “${plan.name}”.`, '/planes-nutricionales');
      writeState(state);
      return { plan: clone(plan) };
    }
    if (method === 'DELETE') {
      state.plans = state.plans.filter(({ id }) => id !== plan.id);
      writeState(state);
      return null;
    }
  }
  if (route === '/api/alimentos' && method === 'GET') {
    if (user.role === 'usuario') {
      const assignments = state.assignments.filter(({ patientId }) => patientId === user.id);
      return { foods: assignments.map((assignment) => {
        const food = state.foods.find(({ id }) => id === assignment.foodId);
        const doctor = state.users.find(({ id }) => id === assignment.doctorId);
        return { ...food, note: assignment.note, assignedBy: doctor?.name || '', assignedAt: assignment.createdAt };
      }).filter(Boolean) };
    }
    const foods = state.foods.map((food) => ({
      ...food,
      assignedTo: user.role === 'medico' ? state.assignments.filter(({ foodId, doctorId }) => foodId === food.id && doctorId === user.id)
        .map(({ patientId, note }) => ({ id: patientId, name: state.users.find(({ id }) => id === patientId)?.name || '', note })) : [],
    }));
    return { foods };
  }
  if (route === '/api/alimentos' && method === 'POST') {
    requireRole(user, ['medico', 'administrador', 'superusuario']);
    const food = { ...body, id: `demo-food-${Date.now()}`, tags: body.tags || [], assignedTo: [] };
    state.foods.push(food);
    writeState(state);
    return { food };
  }
  if (parts[1] === 'alimentos' && parts[2] && parts[3] === 'asignar') {
    requireRole(user, ['medico']);
    const food = state.foods.find(({ id }) => id === parts[2]);
    if (!food) throw new Error('No se encontró el alimento.');
    if (method === 'POST') {
      const record = findRecord(state, body.patientId);
      if (!record || record.assignedDoctorId !== user.id) throw new Error('Elige a uno de tus pacientes.');
      const previous = state.assignments.find(({ foodId, patientId }) => foodId === food.id && patientId === body.patientId);
      if (previous) previous.note = body.note || '';
      else state.assignments.push({ foodId: food.id, patientId: body.patientId, doctorId: user.id, note: body.note || '', createdAt: new Date().toISOString() });
      notify(state, body.patientId, 'alimento', 'Tu nutriólogo te asignó un alimento', `${user.name} agregó “${food.name}” a tu catálogo.`, '/alimentos');
      writeState(state);
      return null;
    }
    if (method === 'DELETE') {
      state.assignments = state.assignments.filter(({ foodId, patientId, doctorId }) => !(foodId === food.id && patientId === parts[4] && doctorId === user.id));
      writeState(state);
      return null;
    }
  }
  if (route === '/api/notificaciones' && method === 'GET') {
    const notifications = state.notifications.filter(({ recipientId }) => recipientId === user.id).slice(0, 40);
    return { notifications: clone(notifications), unread: notifications.filter(({ read }) => !read).length };
  }
  if (route === '/api/notificaciones/read-all' && method === 'PATCH') {
    state.notifications.forEach((notification) => { if (notification.recipientId === user.id) notification.read = true; });
    writeState(state);
    return null;
  }
  if (parts[1] === 'notificaciones' && parts[2] && parts[3] === 'read' && method === 'PATCH') {
    const notification = state.notifications.find(({ id, recipientId }) => id === parts[2] && recipientId === user.id);
    if (notification) notification.read = true;
    writeState(state);
    return null;
  }
  if (route === '/api/finanzas' && method === 'GET') {
    requireRole(user, ['superusuario']);
    const monthly = monthSummary(state.movements);
    return {
      movements: clone(state.movements.slice(0, 100)),
      monthly,
      totals: {
        monthIncome: monthly[monthly.length - 1]?.amount || 0,
        collected: state.movements.filter(({ status }) => status === 'Pagado').reduce((total, item) => total + Number(item.amount || 0), 0),
        pending: state.movements.filter(({ status }) => status === 'Pendiente').reduce((total, item) => total + Number(item.amount || 0), 0),
        count: state.movements.length,
      },
    };
  }
  if (route === '/api/finanzas' && method === 'POST') {
    requireRole(user, ['superusuario']);
    const movement = { id: `demo-movement-${Date.now()}`, date: body.date || today, concept: body.concept, person: body.person || '', type: body.type || 'Otro', amount: Number(body.amount), status: body.status || 'Pendiente', automatic: false };
    state.movements.unshift(movement);
    writeState(state);
    return { movement };
  }
  if (parts[1] === 'finanzas' && parts[2] && method === 'PATCH') {
    requireRole(user, ['superusuario']);
    const movement = state.movements.find(({ id }) => id === parts[2]);
    if (!movement) throw new Error('No se encontró el movimiento.');
    Object.assign(movement, body);
    writeState(state);
    return { movement: clone(movement) };
  }
  if (route === '/api/reportes/resumen' && method === 'GET') {
    requireRole(user, ['superusuario', 'administrador']);
    const accounts = state.users.reduce((totals, account) => {
      if (account.role === 'administrador') totals.administrators += 1;
      if (account.role === 'medico') totals.doctors += 1;
      if (account.role === 'usuario') totals.users += 1;
      return totals;
    }, { administrators: 0, doctors: 0, users: 0 });
    accounts.total = accounts.administrators + accounts.doctors + accounts.users;
    const consultas = state.consultas.reduce((totals, item) => {
      totals[item.status] = (totals[item.status] || 0) + 1;
      return totals;
    }, {});
    return {
      accounts,
      records: {
        total: state.records.length,
        completed: state.records.filter(({ completedAt }) => completedAt).length,
        assigned: state.records.filter(({ assignedDoctorId }) => assignedDoctorId).length,
      },
      consultas,
      activePlans: state.plans.filter(({ status }) => status !== 'Finalizado').length,
    };
  }
  throw new Error(`La ruta ${route} no está disponible en el modo de demostración local.`);
}
