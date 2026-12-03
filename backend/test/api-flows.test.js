// Pruebas de integración de los flujos entre roles (consultas, notificaciones, planes,
// alimentos, finanzas, reportes y eliminación de cuentas).
// Requieren una base de datos MongoDB real y VACÍA (se borra al empezar):
//   TEST_MONGO_URI=mongodb://127.0.0.1:27017/polar_test npm run test:flows
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { before, after, describe, test } = require("node:test");

const TEST_MONGO_URI = process.env.TEST_MONGO_URI;

describe("flujos entre roles", { skip: !TEST_MONGO_URI && "define TEST_MONGO_URI para ejecutar" }, () => {
  const PASSWORD = "Pruebas#Seguras7";
  const mongoose = require("mongoose");
  let server;
  let base;
  const cookies = {};
  const ids = {};

  async function api(who, method, path, body) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...(cookies[who] ? { Cookie: cookies[who] } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null, headers: response.headers };
  }
  const notifications = async (who) => (await api(who, "GET", "/api/notificaciones")).body;
  const hasNotification = async (who, fragment) =>
    (await notifications(who)).notifications.some((item) => item.title.includes(fragment));
  // La colección pacientes se actualiza en segundo plano: espera un instante a que se refleje
  async function eventually(check, attempts = 30) {
    for (let index = 0; index < attempts; index += 1) {
      const result = await check();
      if (result) return result;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return check();
  }
  const future = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

  before(async () => {
    process.env.SESSION_SECRET = "s".repeat(40);
    process.env.SUPERUSER_EMAIL = "super@test.com";
    await mongoose.connect(TEST_MONGO_URI);
    await mongoose.connection.dropDatabase();
    const { app } = require("../server");
    const User = require("../models/User");
    server = app.listen(0);
    await once(server, "listening");
    base = `http://127.0.0.1:${server.address().port}`;

    const accounts = {
      super: "superusuario", admin: "administrador", admin2: "administrador",
      doctor: "medico", doctor2: "medico", patient: "usuario", patient2: "usuario",
    };
    for (const [key, role] of Object.entries(accounts)) {
      const email = `${key}@test.com`;
      const name = `Nombre ${key}`;
      const register = await api(key, "POST", "/api/auth/register", { name, email, password: PASSWORD });
      assert.equal(register.status, 201, `registro de ${key}`);
      await User.updateOne({ email }, { $set: { role, accountStatus: "activa" } });
      const login = await api(key, "POST", "/api/auth/login", { email, password: PASSWORD });
      assert.equal(login.status, 200, `login de ${key}`);
      cookies[key] = login.headers.get("set-cookie").split(";")[0];
      ids[key] = (await User.findOne({ email }))._id.toString();
    }
  });

  after(async () => {
    if (server) {
      server.close();
      await once(server, "close");
    }
    await mongoose.disconnect();
  });

  test("la base de datos queda con una colección ordenada por sección", async () => {
    const { initializeDatabase } = require("../services/database");
    const summary = await initializeDatabase();
    assert.deepEqual(summary.map((item) => item.colección), [
      "users", "pacientes", "medicalrecords", "solicitudes", "consultas", "notificaciones",
      "planes_nutricionales", "alimentos", "alimentos_asignados", "movimientos_financieros",
    ]);
    // Es seguro repetirlo: no duplica el catálogo de alimentos
    const again = await initializeDatabase();
    assert.equal(again.find((item) => item.colección === "alimentos").documentos, 10);
    const existing = (await mongoose.connection.db.listCollections().toArray()).map((item) => item.name);
    for (const { colección } of summary) assert.ok(existing.includes(colección), colección);
  });

  test("el nutriólogo no tiene expediente personal", async () => {
    assert.equal((await api("doctor", "GET", "/api/medical-record")).status, 403);
    assert.equal((await api("patient", "GET", "/api/medical-record")).status, 200);
  });

  test("una solicitud sin nutriólogo avisa a administradores y se une a la agenda al asignar nutriólogo", async () => {
    const request = await api("patient", "POST", "/api/consultas", {
      date: future(5), time: "10:00", type: "Primera vez", reason: "Quiero empezar",
    });
    assert.equal(request.status, 201);
    assert.equal(request.body.consulta.doctor, null);
    assert.equal(request.body.consulta.status, "Pendiente");
    assert.ok(await hasNotification("admin", "sin nutriólogo"));
    assert.ok(await hasNotification("super", "sin nutriólogo"));

    const records = await api("admin", "GET", "/api/admin/medical-records");
    const record = records.body.patients.find(({ user }) => user.id === ids.patient).record;
    const assigned = await api("admin", "PATCH", `/api/admin/medical-records/${record.id}/doctor`, { doctorId: ids.doctor });
    assert.equal(assigned.status, 200);
    assert.ok(await hasNotification("doctor", "Nuevo paciente asignado"));
    assert.ok(await hasNotification("patient", "nutriólogo asignado"));

    const doctorAgenda = await api("doctor", "GET", "/api/consultas");
    assert.equal(doctorAgenda.body.consultas.length, 1);
    ids.consulta = doctorAgenda.body.consultas[0].id;
  });

  test("el nutriólogo registra seguimiento y solo el paciente dueño puede consultarlo", async () => {
    const patients = await api("doctor", "GET", "/api/doctor/patients");
    const patient = patients.body.patients.find(({ userId }) => userId === ids.patient);
    const indicators = {
      hydration: { value: 1.5, target: 2 },
      protein: { value: 80, target: 100 },
      fiber: { value: 20, target: 25 },
      activity: { value: 120, target: 150 },
      sleep: { value: 7, target: 8 },
      adherence: { value: 85, target: 100 },
    };
    const progress = {
      date: new Date().toISOString().slice(0, 10),
      weight: 82,
      targetWeight: 75,
      heightCm: 170,
      indicators,
    };
    const saved = await api("doctor", "PATCH", `/api/doctor/patients/${patient.id}/progress`, { progress });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.record.progress.weightHistory.length, 1);
    assert.equal(saved.body.record.progress.targetWeight, 75);
    assert.deepEqual(saved.body.record.progress.indicators.hydration, indicators.hydration);
    assert.equal((await api("patient", "GET", "/api/medical-record")).body.record.progress.heightCm, 170);
    assert.equal((await api("patient2", "GET", "/api/medical-record")).body.record.progress.weightHistory.length, 0);
    assert.equal((await api("doctor2", "PATCH", `/api/doctor/patients/${patient.id}/progress`, { progress })).status, 404);
    assert.equal((await api("doctor", "PATCH", `/api/doctor/patients/${patient.id}/progress`, {
      progress: { ...progress, indicators: { ...indicators, sleep: { value: 7, target: 0 } } },
    })).status, 400);
  });

  test("solicitud, confirmación y reprogramación notifican a la otra parte", async () => {
    const second = await api("patient", "POST", "/api/consultas", { date: future(6), time: "16:30", type: "Ajuste de plan" });
    assert.equal(second.status, 201);
    assert.ok(await hasNotification("doctor", "Nueva solicitud"));

    const confirm = await api("doctor", "PATCH", `/api/consultas/${ids.consulta}`, { status: "Confirmada" });
    assert.equal(confirm.status, 200);
    assert.equal(confirm.body.consulta.status, "Confirmada");
    assert.ok(await hasNotification("patient", "Consulta confirmada"));

    const reschedule = await api("doctor", "PATCH", `/api/consultas/${second.body.consulta.id}`, { date: future(8), time: "09:00" });
    assert.equal(reschedule.status, 200);
    assert.equal(reschedule.body.consulta.date, future(8));
    assert.equal(reschedule.body.consulta.rescheduledFrom.time, "16:30");
    assert.ok(await hasNotification("patient", "reprogramada"));

    const conflict = await api("doctor", "PATCH", `/api/consultas/${second.body.consulta.id}`, { date: future(5), time: "10:00" });
    assert.equal(conflict.status, 409);
  });

  test("cada rol solo ve y modifica lo suyo", async () => {
    assert.equal((await api("patient2", "GET", "/api/consultas")).body.consultas.length, 0);
    assert.equal((await api("doctor2", "GET", "/api/consultas")).body.consultas.length, 0);
    assert.equal((await api("patient", "PATCH", `/api/consultas/${ids.consulta}`, { status: "Completada" })).status, 403);
    assert.equal((await api("doctor2", "PATCH", `/api/consultas/${ids.consulta}`, { status: "Cancelada" })).status, 404);
    assert.equal((await api("admin", "GET", "/api/consultas")).body.consultas.length, 2);
    assert.equal((await api("admin", "POST", "/api/consultas", { date: future(3), time: "10:00" })).status, 403);
  });

  test("el nutriólogo agenda a sus pacientes y completar una consulta genera un movimiento", async () => {
    const foreign = await api("doctor", "POST", "/api/consultas", { patientId: ids.patient2, date: future(4), time: "11:00" });
    assert.equal(foreign.status, 400);
    const own = await api("doctor", "POST", "/api/consultas", { patientId: ids.patient, date: future(4), time: "11:00", type: "Control antropométrico" });
    assert.equal(own.status, 201);
    assert.equal(own.body.consulta.status, "Confirmada");
    assert.ok(await hasNotification("patient", "programó una consulta"));

    const done = await api("doctor", "PATCH", `/api/consultas/${ids.consulta}`, { status: "Completada" });
    assert.equal(done.status, 200);
    const finance = await api("super", "GET", "/api/finanzas");
    assert.equal(finance.status, 200);
    assert.equal(finance.body.movements.length, 1);
    assert.equal(finance.body.movements[0].status, "Pendiente");
    assert.equal(finance.body.monthly.length, 6);
    assert.equal((await api("admin", "GET", "/api/finanzas")).status, 403);

    const paid = await api("super", "PATCH", `/api/finanzas/${finance.body.movements[0].id}`, { status: "Pagado" });
    assert.equal(paid.body.movement.status, "Pagado");
    const manual = await api("super", "POST", "/api/finanzas", { concept: "Ajuste", amount: 100 });
    assert.equal(manual.status, 201);
  });

  test("planes nutricionales: solo el nutriólogo asigna y el paciente solo ve el suyo", async () => {
    const invalid = await api("doctor", "POST", "/api/planes", { patientId: ids.patient, name: "Plan", carbs: 50, protein: 30, fat: 30 });
    assert.equal(invalid.status, 400);
    const created = await api("doctor", "POST", "/api/planes", {
      patientId: ids.patient, name: "Plan hipocalórico", goal: "Pérdida de grasa", calories: 1800, carbs: 40, protein: 35, fat: 25,
    });
    assert.equal(created.status, 201);
    assert.ok(await hasNotification("patient", "nuevo plan"));
    assert.equal((await api("patient", "POST", "/api/planes", { patientId: ids.patient, name: "X" })).status, 403);
    assert.equal((await api("doctor", "POST", "/api/planes", { patientId: ids.patient2, name: "Ajeno" })).status, 400);

    assert.equal((await api("patient", "GET", "/api/planes")).body.plans.length, 1);
    assert.equal((await api("patient2", "GET", "/api/planes")).body.plans.length, 0);
    assert.equal((await api("admin", "GET", "/api/planes")).body.plans.length, 1);

    const update = await api("doctor", "PATCH", `/api/planes/${created.body.plan.id}`, { adherence: 85, status: "En ajuste" });
    assert.equal(update.body.plan.adherence, 85);
    assert.equal((await api("patient", "PATCH", `/api/planes/${created.body.plan.id}`, { adherence: 100 })).status, 404);
  });

  test("planes: el gasto basal se calcula en el servidor con Harris-Benedict", async () => {
    const hombre = await api("doctor", "POST", "/api/planes", {
      patientId: ids.patient, name: "Plan con GEB", carbs: 45, protein: 30, fat: 25,
      harrisBenedict: { sex: "hombre", weight: 80, height: 180, age: 30, geb: 1 },
    });
    assert.equal(hombre.status, 201);
    // 88.362 + 1071.76 + 863.82 - 170.31 = 1853.632
    assert.equal(hombre.body.plan.harrisBenedict.geb, 1853.6);
    const mujer = await api("doctor", "PATCH", `/api/planes/${hombre.body.plan.id}`, {
      harrisBenedict: { sex: "mujer", weight: 60, height: 165, age: 28 },
    });
    // 447.593 + 554.82 + 511.17 - 121.24 = 1392.343
    assert.equal(mujer.body.plan.harrisBenedict.geb, 1392.3);
    assert.equal((await api("doctor", "PATCH", `/api/planes/${hombre.body.plan.id}`, { harrisBenedict: { sex: "otro", weight: 60, height: 165, age: 28 } })).status, 400);
    await api("doctor", "DELETE", `/api/planes/${hombre.body.plan.id}`);
  });

  test("alimentos: el paciente solo ve los que su nutriólogo le asigna", async () => {
    assert.equal((await api("patient", "GET", "/api/alimentos")).body.foods.length, 0);
    const catalog = await api("doctor", "GET", "/api/alimentos");
    assert.equal(catalog.body.foods.length, 10);
    const food = catalog.body.foods[0];
    assert.equal((await api("patient", "POST", "/api/alimentos", { name: "Nuevo" })).status, 403);
    assert.equal((await api("doctor", "POST", `/api/alimentos/${food.id}/asignar`, { patientId: ids.patient2 })).status, 400);
    assert.equal((await api("doctor", "POST", `/api/alimentos/${food.id}/asignar`, { patientId: ids.patient, note: "En el desayuno" })).status, 204);
    const mine = await api("patient", "GET", "/api/alimentos");
    assert.equal(mine.body.foods.length, 1);
    assert.equal(mine.body.foods[0].note, "En el desayuno");
    assert.ok(await hasNotification("patient", "te asignó un alimento"));
    assert.equal((await api("patient2", "GET", "/api/alimentos")).body.foods.length, 0);
  });

  test("reportes cuentan correctamente administradores, nutriólogos y usuarios", async () => {
    const report = await api("admin", "GET", "/api/reportes/resumen");
    assert.equal(report.status, 200);
    assert.deepEqual(report.body.accounts, { administrators: 2, doctors: 2, users: 2, total: 6 });
    assert.equal(report.body.records.assigned, 1);
    assert.equal((await api("doctor", "GET", "/api/reportes/resumen")).status, 403);
  });

  test("notificaciones: marcar como leídas", async () => {
    const before = await notifications("patient");
    assert.ok(before.unread > 0);
    await api("patient", "PATCH", `/api/notificaciones/${before.notifications[0].id}/read`);
    assert.equal((await notifications("patient")).unread, before.unread - 1);
    assert.equal((await api("patient", "PATCH", "/api/notificaciones/read-all")).status, 204);
    assert.equal((await notifications("patient")).unread, 0);
  });

  test("bloqueos por intentos fallidos: mensaje según el rol, contadores y desbloqueo", async () => {
    const User = require("../models/User");
    const wrong = (email) => api("nobody", "POST", "/api/auth/login", { email, password: "Incorrecta#1234" });

    // Superusuario: nunca se bloquea, solo se le pide intentar de nuevo
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const result = await wrong("super@test.com");
      assert.equal(result.status, 401);
      assert.equal(result.body.message, "Inténtalo de nuevo.");
    }
    assert.equal((await User.findOne({ email: "super@test.com" })).loginLocked, false);

    // Administrador -> contacta al superusuario
    await wrong("admin@test.com");
    await wrong("admin@test.com");
    let locked = await wrong("admin@test.com");
    assert.equal(locked.status, 423);
    assert.equal(locked.body.message, "La cuenta se bloqueó tras 3 intentos fallidos. Contacta al superusuario para desbloquearla.");
    assert.equal((await wrong("admin@test.com")).body.message, locked.body.message);

    // Nutriólogo -> superusuario o administrador
    for (let i = 0; i < 2; i += 1) await wrong("doctor@test.com");
    locked = await wrong("doctor@test.com");
    assert.equal(locked.body.message, "La cuenta se bloqueó tras 3 intentos fallidos. Contacta al superusuario o administrador para desbloquearla.");

    // Paciente -> nutriólogo
    for (let i = 0; i < 2; i += 1) await wrong("patient@test.com");
    locked = await wrong("patient@test.com");
    assert.equal(locked.body.message, "La cuenta se bloqueó tras 3 intentos fallidos. Avisa a tu nutriólogo para que le pida al administrador desbloquearla.");

    // La colección pacientes refleja que la cuenta del paciente quedó bloqueada
    const Paciente = require("../models/Paciente");
    const blocked = await eventually(async () => {
      const found = await Paciente.findOne({ email: "patient@test.com" });
      return found && found.estado === "bloqueado" ? found : null;
    });
    assert.equal(blocked.estado, "bloqueado");

    // Contadores y reglas de desbloqueo
    assert.equal((await User.findById(ids.admin)).blockedCount, 1);
    assert.equal((await api("admin", "PATCH", `/api/users/${ids.admin}/unlock`)).status, 401);
  });

  test("desbloqueo: el paciente recupera la contraseña temporal y quien desbloquea ve los contadores", async () => {
    const User = require("../models/User");
    // El administrador está bloqueado: lo desbloquea el superusuario (no necesita contraseña temporal)
    const adminUnlock = await api("super", "PATCH", `/api/users/${ids.admin}/unlock`);
    assert.equal(adminUnlock.status, 200);
    assert.equal(adminUnlock.body.temporaryPassword, null);
    assert.equal(adminUnlock.body.user.blockedCount, 1);
    assert.equal(adminUnlock.body.user.unblockedCount, 1);

    // El administrador desbloquea al nutriólogo y al paciente; solo el paciente recibe contraseña temporal
    const relog = await api("admin", "POST", "/api/auth/login", { email: "admin@test.com", password: PASSWORD });
    assert.equal(relog.status, 200);
    cookies.admin = relog.headers.get("set-cookie").split(";")[0];
    const doctorUnlock = await api("admin", "PATCH", `/api/users/${ids.doctor}/unlock`);
    assert.equal(doctorUnlock.body.temporaryPassword, null);
    assert.equal(doctorUnlock.body.user.unblockedCount, 1);
    assert.equal((await api("admin", "PATCH", `/api/users/${ids.super}/unlock`)).status, 403);
    assert.equal((await api("admin", "PATCH", `/api/users/${ids.admin2}/unlock`)).status, 403);

    const patientUnlock = await api("admin", "PATCH", `/api/users/${ids.patient}/unlock`);
    assert.equal(patientUnlock.status, 200);
    assert.equal(patientUnlock.body.temporaryPassword, "Temporal#123");
    assert.equal(patientUnlock.body.user.mustChangePassword, true);
    const patientLogin = await api("patient", "POST", "/api/auth/login", { email: "patient@test.com", password: "Temporal#123" });
    assert.equal(patientLogin.status, 200);
    assert.equal(patientLogin.body.user.mustChangePassword, true);
    assert.equal((await api("patient", "POST", "/api/auth/login", { email: "patient@test.com", password: PASSWORD })).status, 401);
    // Restaura la sesión y contraseña original para las siguientes pruebas
    await User.updateOne({ email: "patient@test.com" }, { $set: { failedLoginAttempts: 0, mustChangePassword: false } });
    cookies.patient = patientLogin.headers.get("set-cookie").split(";")[0];
    const restore = await api("patient", "PUT", "/api/auth/password", { currentPassword: "Temporal#123", newPassword: PASSWORD });
    assert.equal(restore.status, 200);
    const again = await api("doctor", "POST", "/api/auth/login", { email: "doctor@test.com", password: PASSWORD });
    cookies.doctor = again.headers.get("set-cookie").split(";")[0];
  });

  test("el nutriólogo ve el bloqueo de su paciente pero no lo desbloquea: avisa a administración", async () => {
    const User = require("../models/User");
    for (let i = 0; i < 3; i += 1) {
      await api("nobody", "POST", "/api/auth/login", { email: "patient@test.com", password: "Incorrecta#1234" });
    }
    const list = await api("doctor", "GET", "/api/doctor/patients");
    const mine = list.body.patients.find((item) => item.userId === ids.patient);
    assert.equal(mine.loginLocked, true);
    assert.ok(mine.blockedCount >= 2);

    // No existe forma de que el nutriólogo desbloquee la cuenta
    assert.ok([404, 405].includes((await api("doctor", "PATCH", `/api/doctor/patients/${mine.id}/unlock`)).status));
    assert.equal((await User.findOne({ email: "patient@test.com" })).loginLocked, true);

    // Solo puede avisar a administración (y solo de sus propios pacientes)
    assert.equal((await api("doctor2", "POST", `/api/doctor/patients/${mine.id}/report-lock`)).status, 404);
    const reported = await api("doctor", "POST", `/api/doctor/patients/${mine.id}/report-lock`);
    assert.equal(reported.status, 200);
    assert.ok(await hasNotification("admin", "pide desbloquear una cuenta"));
    assert.ok(await hasNotification("super", "pide desbloquear una cuenta"));

    // Administración sí la desbloquea y el paciente recupera la contraseña temporal
    const unlocked = await api("super", "PATCH", `/api/users/${ids.patient}/unlock`);
    assert.equal(unlocked.status, 200);
    assert.equal(unlocked.body.temporaryPassword, "Temporal#123");
    assert.equal((await api("doctor", "POST", `/api/doctor/patients/${mine.id}/report-lock`)).status, 409);
    await User.updateOne({ email: "patient@test.com" }, { $set: { mustChangePassword: false } });
    const login = await api("patient", "POST", "/api/auth/login", { email: "patient@test.com", password: "Temporal#123" });
    cookies.patient = login.headers.get("set-cookie").split(";")[0];
    assert.equal((await api("patient", "PUT", "/api/auth/password", { currentPassword: "Temporal#123", newPassword: PASSWORD })).status, 200);
    // Un paciente no puede avisar en nombre de un nutriólogo
    assert.equal((await api("patient", "POST", `/api/doctor/patients/${mine.id}/report-lock`)).status, 403);
  });

  test("el nutriólogo guarda cambios clínicos aunque el formulario envíe todos los campos", async () => {
    const list = await api("doctor", "GET", "/api/doctor/patients");
    const mine = list.body.patients.find((item) => item.userId === ids.patient);
    const saved = await api("doctor", "PATCH", `/api/doctor/patients/${mine.id}`, {
      data: { nombreCompleto: "No editable", edad: "40", motivoPrincipal: "Control de peso", dolorEVA: "3" },
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.record.data.motivoPrincipal, "Control de peso");
    assert.notEqual(saved.body.record.data.nombreCompleto, "No editable");
    const tooLong = await api("doctor", "PATCH", `/api/doctor/patients/${mine.id}`, { data: { cuadroClinico: "palabra ".repeat(600) } });
    assert.equal(tooLong.status, 400);
    assert.match(tooLong.body.message, /demasiado largo/);
  });

  test("el nutriólogo crea a un paciente y se avisa a administradores y superusuario", async () => {
    const created = await api("doctor", "POST", "/api/doctor/patients", {
      name: "Paciente Creado Por Nutriólogo",
      email: "creado@test.com",
      phone: "5512345678",
      phoneCountryCode: "+52",
      data: { motivoPrincipal: "Quiero mejorar mi alimentación" },
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.temporaryPassword, "Temporal#123");
    assert.ok(await hasNotification("admin", "Un nutriólogo creó a un paciente"));
    assert.ok(await hasNotification("super", "Un nutriólogo creó a un paciente"));
    const notice = (await notifications("admin")).notifications.find((item) => item.title === "Un nutriólogo creó a un paciente");
    assert.match(notice.message, /creó al paciente Paciente Creado Por Nutriólogo/);
    const Paciente = require("../models/Paciente");
    const stored = await eventually(() => Paciente.findOne({ email: "creado@test.com" }));
    assert.equal(stored.origen, "alta_directa");
    assert.equal(stored.medicoAsignado.toString(), ids.doctor);
  });

  test("perfil del nutriólogo: cédula de 7 a 10 dígitos y teléfono de 10", async () => {
    const profile = { name: "Dr Prueba", avatar: "", professionalTitle: "", specialty: "", professionalBio: "", clinicAddress: "" };
    const send = (extra) => api("doctor2", "PATCH", "/api/auth/profile", { ...profile, phone: "5512345678", professionalLicense: "1234567", ...extra });
    assert.equal((await send({})).status, 200);
    assert.equal((await send({ professionalLicense: "1234567890" })).status, 200);
    assert.match((await send({ professionalLicense: "123456" })).body.message, /entre 7 y 10 dígitos/);
    assert.match((await send({ professionalLicense: "12345678901" })).body.message, /entre 7 y 10 dígitos/);
    assert.match((await send({ professionalLicense: "12AB567" })).body.message, /entre 7 y 10 dígitos/);
    assert.match((await send({ phone: "551234567" })).body.message, /10 dígitos/);
    assert.match((await send({ phone: "55123456789" })).body.message, /10 dígitos/);
  });

  test("eliminar cuentas: solo superusuario y administrador, con las reglas de jerarquía", async () => {
    assert.equal((await api("doctor", "DELETE", `/api/users/${ids.patient2}`)).status, 403);
    assert.equal((await api("patient", "DELETE", `/api/users/${ids.doctor}`)).status, 403);
    assert.equal((await api("admin", "DELETE", `/api/users/${ids.admin2}`)).status, 403);
    assert.equal((await api("admin", "DELETE", `/api/users/${ids.super}`)).status, 403);
    assert.equal((await api("admin", "DELETE", `/api/users/${ids.admin}`)).status, 403);

    assert.equal((await api("admin", "DELETE", `/api/users/${ids.patient2}`)).status, 204);
    assert.ok(await hasNotification("super", "Cuenta eliminada por un administrador"));

    // Al eliminar al nutriólogo sus pacientes quedan sin nutriólogo y conservan sus citas pendientes
    assert.equal((await api("admin", "DELETE", `/api/users/${ids.doctor}`)).status, 204);
    assert.ok(await hasNotification("patient", "nutriólogo ya no está disponible"));
    const records = await api("admin", "GET", "/api/admin/medical-records");
    assert.equal(records.body.doctors.length, 1);
    assert.equal(records.body.patients.length, 2);
    assert.ok(records.body.patients.every((item) => item.record.assignedDoctor === null));
    assert.ok((await api("patient", "GET", "/api/consultas")).body.consultas.length >= 1);

    // El superusuario sí puede eliminar administradores
    assert.equal((await api("super", "DELETE", `/api/users/${ids.admin2}`)).status, 204);
    assert.equal((await api("super", "DELETE", `/api/users/${ids.super}`)).status, 403);

    // Al eliminar a un paciente desaparece todo lo suyo
    assert.equal((await api("super", "DELETE", `/api/users/${ids.patient}`)).status, 204);
    const Consulta = require("../models/Consulta");
    const PlanNutricional = require("../models/PlanNutricional");
    assert.equal(await Consulta.countDocuments({ patient: ids.patient }), 0);
    const Paciente = require("../models/Paciente");
    assert.equal(await eventually(async () => ((await Paciente.countDocuments({ user: ids.patient })) === 0 ? 0 : null)), 0);
    assert.equal(await Paciente.countDocuments({ user: ids.patient2 }), 0);
    assert.equal(await PlanNutricional.countDocuments({ patient: ids.patient }), 0);
  });

  test("solicitudes: un registro queda pendiente hasta que administración lo completa y asigna nutriólogo", async () => {
    const registered = await api("nobody", "POST", "/api/auth/register", { name: "Nuevo Paciente", email: "nuevo@test.com", password: PASSWORD });
    assert.equal(registered.status, 201);
    assert.equal(registered.body.pending, true);
    assert.equal(registered.headers.get("set-cookie"), null);

    const early = await api("nobody", "POST", "/api/auth/login", { email: "nuevo@test.com", password: PASSWORD });
    assert.equal(early.status, 403);
    assert.match(early.body.message, /sigue en revisión/);
    assert.ok(await hasNotification("admin", "Nueva solicitud de registro"));
    assert.ok(await hasNotification("super", "Nueva solicitud de registro"));

    // La colección pacientes guarda solo pacientes: aquí aparece como pendiente
    const Paciente = require("../models/Paciente");
    const waiting = await eventually(() => Paciente.findOne({ email: "nuevo@test.com" }));
    assert.equal(waiting.estado, "pendiente");
    assert.equal(waiting.origen, "registro");
    assert.equal(waiting.medicoAsignado, null);

    assert.equal((await api("doctor2", "GET", "/api/solicitudes")).body.solicitudes.length, 0);
    const list = await api("admin", "GET", "/api/solicitudes");
    const pending = list.body.solicitudes.find((item) => item.applicant.email === "nuevo@test.com");
    assert.equal(pending.status, "Pendiente");
    assert.equal(pending.type, "registro");
    assert.equal((await api("doctor2", "PATCH", `/api/solicitudes/${pending.id}/complete`, { doctorId: ids.doctor2 })).status, 403);
    assert.equal((await api("admin", "PATCH", `/api/solicitudes/${pending.id}/complete`, {})).status, 400);

    const done = await api("admin", "PATCH", `/api/solicitudes/${pending.id}/complete`, { doctorId: ids.doctor2 });
    assert.equal(done.status, 200);
    assert.equal(done.body.solicitud.status, "Completada");
    assert.equal(done.body.solicitud.doctor.id, ids.doctor2);
    assert.equal((await api("admin", "PATCH", `/api/solicitudes/${pending.id}/complete`, { doctorId: ids.doctor2 })).status, 409);

    // Al aprobar el registro la cuenta queda con la contraseña temporal (la elegida al registrarse ya no sirve)
    assert.equal(done.body.temporaryPassword, "Temporal#123");
    assert.equal((await api("nobody", "POST", "/api/auth/login", { email: "nuevo@test.com", password: PASSWORD })).status, 401);
    const login = await api("nobody", "POST", "/api/auth/login", { email: "nuevo@test.com", password: "Temporal#123" });
    assert.equal(login.status, 200);
    assert.equal(login.body.user.mustChangePassword, true);
    cookies.nuevo = login.headers.get("set-cookie").split(";")[0];
    assert.equal((await api("nuevo", "PUT", "/api/auth/password", { currentPassword: "Temporal#123", newPassword: PASSWORD })).status, 200);
    const approved = await eventually(async () => {
      const found = await Paciente.findOne({ email: "nuevo@test.com" });
      return found && found.estado === "activo" ? found : null;
    });
    assert.equal(approved.medicoAsignado.toString(), ids.doctor2);
    assert.ok(approved.folio);
    assert.ok(await hasNotification("nuevo", "cuenta fue aprobada"));
    assert.ok(await hasNotification("doctor2", "Nuevo paciente asignado"));
    assert.equal((await api("nuevo", "GET", "/api/solicitudes")).body.solicitudes.length, 1);
    // El nutriólogo ve la solicitud completada de su paciente
    assert.equal((await api("doctor2", "GET", "/api/solicitudes")).body.solicitudes.length, 1);
  });

  test("solicitudes: un nutriólogo pide el alta de su paciente y administración la completa", async () => {
    const body = { name: "Paciente Del Doctor", email: "delmedico@test.com", phone: "5512345678", notes: "Control de peso" };
    assert.equal((await api("nuevo", "POST", "/api/solicitudes", body)).status, 403);
    assert.equal((await api("doctor2", "POST", "/api/solicitudes", { ...body, phone: "551234" })).status, 400);
    const created = await api("doctor2", "POST", "/api/solicitudes", body);
    assert.equal(created.status, 201);
    assert.equal(created.body.solicitud.type, "alta_medico");
    assert.equal((await api("doctor2", "POST", "/api/solicitudes", body)).status, 409);
    assert.equal((await api("doctor2", "POST", "/api/solicitudes", { ...body, email: "nuevo@test.com" })).status, 409);
    assert.ok(await hasNotification("super", "nutriólogo solicita dar de alta"));

    const completed = await api("super", "PATCH", `/api/solicitudes/${created.body.solicitud.id}/complete`, {});
    assert.equal(completed.status, 200);
    assert.equal(completed.body.temporaryPassword, "Temporal#123");
    assert.equal(completed.body.solicitud.doctor.id, ids.doctor2);

    const login = await api("nobody", "POST", "/api/auth/login", { email: "delmedico@test.com", password: "Temporal#123" });
    assert.equal(login.status, 200);
    assert.equal(login.body.user.mustChangePassword, true);
    const mine = await api("doctor2", "GET", "/api/doctor/patients");
    assert.ok(mine.body.patients.some((item) => item.email === "delmedico@test.com"));

    const Paciente = require("../models/Paciente");
    const User = require("../models/User");
    const fromDoctor = await eventually(async () => {
      const found = await Paciente.findOne({ email: "delmedico@test.com" });
      return found && found.origen === "alta_medico" ? found : null;
    });
    assert.equal(fromDoctor.estado, "activo");
    // La colección pacientes tiene exactamente a los usuarios con rol "usuario": ningún nutriólogo ni administrador
    const patientEmails = (await User.find({ role: "usuario" })).map((user) => user.email).sort();
    const stored = await eventually(async () => {
      const list = (await Paciente.find()).map((item) => item.email).sort();
      return JSON.stringify(list) === JSON.stringify(patientEmails) ? list : null;
    });
    assert.deepEqual(stored, patientEmails);
    assert.ok(!stored.some((email) => /^(admin|doctor|super)/.test(email)));
  });

  test("paciente y administración completan una solicitud de reasignación", async () => {
    const request = await api("nuevo", "POST", "/api/solicitudes", {
      type: "reasignacion",
      doctorId: ids.doctor,
      notes: "Solicita otro horario",
    });
    assert.equal(request.status, 201);
    assert.equal(request.body.solicitud.type, "reasignacion");
    assert.equal(request.body.solicitud.doctor.id, ids.doctor2);
    assert.equal(request.body.solicitud.requestedDoctor.id, ids.doctor);
    assert.equal((await api("nuevo", "POST", "/api/solicitudes", {
      type: "reasignacion",
      doctorId: ids.doctor,
    })).status, 409);
    assert.ok(await hasNotification("admin", "Solicitud de reasignación"));

    const completed = await api("admin", "PATCH", `/api/solicitudes/${request.body.solicitud.id}/complete`, {
      doctorId: ids.doctor,
    });
    assert.equal(completed.status, 200);
    assert.equal(completed.body.solicitud.status, "Completada");
    assert.equal(completed.body.solicitud.doctor.id, ids.doctor);
    assert.ok(await hasNotification("nuevo", "Tu nutriólogo fue reasignado"));
    assert.ok(await hasNotification("doctor", "Nuevo paciente asignado"));
  });
});
