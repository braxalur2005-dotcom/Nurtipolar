const path = require("node:path");
const fs = require("node:fs");
const dns = require("node:dns");
const crypto = require("node:crypto");
const { promisify } = require("node:util");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const express = require("express");
const mongoose = require("mongoose");
const User = require("./models/User");
const MedicalRecord = require("./models/MedicalRecord");
const Consulta = require("./models/Consulta");
const Notificacion = require("./models/Notificacion");
const PlanNutricional = require("./models/PlanNutricional");
const AsignacionAlimento = require("./models/AsignacionAlimento");
const Solicitud = require("./models/Solicitud");
const { registerClinicalRoutes } = require("./routes/clinical");
const { registerSolicitudesRoutes } = require("./routes/solicitudes");
const { sendMail } = require("./services/mailer");
const { syncPaciente } = require("./services/pacientes");
const { initializeDatabase } = require("./services/database");
const { notify, notifyRoles } = require("./services/notify");

const scrypt = promisify(crypto.scrypt);
const app = express();
const SESSION_COOKIE = "polar_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7;
const MAX_FAILED_LOGIN_ATTEMPTS = 3;
const SUPERUSER_ROLE = "superusuario";
const ASSIGNABLE_ROLES = new Set(["administrador", "medico", "usuario"]);
const TEMPORARY_PASSWORD = "Temporal#123";
// A quién debe acudir cada rol cuando su cuenta se bloquea
const CONTACT_FOR_LOCKED_ROLE = {
  administrador: "al superusuario",
  medico: "al superusuario o administrador",
  usuario: "al nutriólogo",
};
function lockedMessage(role) {
  // El nutriólogo no desbloquea cuentas: solo avisa a administración, que es quien las desbloquea
  if (role === "usuario") {
    return "La cuenta se bloqueó tras 3 intentos fallidos. Avisa a tu nutriólogo para que le pida al administrador desbloquearla.";
  }
  const contact = CONTACT_FOR_LOCKED_ROLE[role] || "al superusuario";
  return `La cuenta se bloqueó tras 3 intentos fallidos. Contacta ${contact} para desbloquearla.`;
}
function blockedAccountMessage(role) {
  if (role === "usuario") {
    return "Esta cuenta está bloqueada. Avisa a tu nutriólogo para que lo comunique al administrador.";
  }
  const contact = CONTACT_FOR_LOCKED_ROLE[role] || "al superusuario";
  return `Esta cuenta está bloqueada. Contacta ${contact}.`;
}
// Quién puede desbloquear la cuenta de quién
function canUnlockRole(actorRole, targetRole) {
  if (actorRole === SUPERUSER_ROLE) return targetRole !== SUPERUSER_ROLE;
  if (actorRole === "administrador") return ["medico", "usuario"].includes(targetRole);
  return false;
}
// Al desbloquear a un paciente su contraseña vuelve a la temporal y debe cambiarla al entrar
async function resetToTemporaryPassword(user) {
  const credentials = await hashPassword(TEMPORARY_PASSWORD);
  user.passwordSalt = credentials.salt;
  user.passwordHash = credentials.hash;
  user.mustChangePassword = true;
}
const ROLE_LABELS = { superusuario: "superusuario", administrador: "administrador", medico: "nutriólogo", usuario: "paciente" };
const PHONE_COUNTRY_CODES = new Set([
  "+1", "+7", "+27", "+30", "+31", "+32", "+33", "+34", "+36", "+39", "+40",
  "+41", "+43", "+44", "+45", "+46", "+47", "+48", "+49", "+51", "+52", "+53",
  "+54", "+55", "+56", "+57", "+58", "+591", "+592", "+593", "+595", "+598",
  "+501", "+502", "+503", "+504", "+505", "+506", "+507", "+509", "+60", "+61",
  "+62", "+63", "+64", "+65", "+66", "+81", "+82", "+84", "+86", "+90", "+91",
  "+971",
]);
const MAX_MEDICAL_FIELD_WORDS = 500;
const MAX_MEDICAL_FIELD_CHARACTERS = 25000;
const PROGRESS_INDICATOR_MAXIMUMS = {
  hydration: 20,
  protein: 500,
  fiber: 300,
  activity: 10000,
  sleep: 24,
  adherence: 100,
};
const PROGRESS_INDICATORS = Object.keys(PROGRESS_INDICATOR_MAXIMUMS);
const MEDICAL_RECORD_FIELDS = [
  "nombreCompleto", "fechaNacimiento", "edad", "sexualmenteActivo", "estadoCivil",
  "ocupacion", "escolaridad", "residencia", "grupoSanguineo", "alergias",
  "reaccionAlergica", "motivoPrincipal", "tipoAtencion", "tiempoEvolucion",
  "medicoReferente", "cuadroClinico", "dolorEVA", "tratamientosPrevios",
  "diabetesFamiliar", "hipertensionFamiliar", "cardiopatiasFamiliar",
  "cancerFamiliar", "enfermedadRenalFamiliar", "trastornosPsiquiatricosFamiliar",
  "notasHeredofamiliares", "patologiasCronicas", "cirugiasHospitalizaciones",
  "traumatismos", "transfusiones", "medicamentosHabituales", "cardiovascular",
  "respiratorio", "digestivo", "neurologico", "conclusionPlan",
];
const MEDICAL_TEXT_FIELDS = new Set([
  "nombreCompleto", "ocupacion", "residencia", "reaccionAlergica",
  "motivoPrincipal", "tiempoEvolucion", "medicoReferente", "cuadroClinico",
  "tratamientosPrevios", "notasHeredofamiliares", "patologiasCronicas",
  "cirugiasHospitalizaciones", "traumatismos", "transfusiones",
  "medicamentosHabituales", "cardiovascular", "respiratorio", "digestivo",
  "neurologico", "conclusionPlan",
]);
const DOCTOR_EDITABLE_MEDICAL_FIELDS = new Set([
  "motivoPrincipal", "tipoAtencion", "tiempoEvolucion", "medicoReferente",
  "cuadroClinico", "dolorEVA", "tratamientosPrevios", "patologiasCronicas",
  "cirugiasHospitalizaciones", "traumatismos", "transfusiones",
  "medicamentosHabituales", "cardiovascular", "respiratorio", "digestivo",
  "neurologico", "conclusionPlan",
]);
function countWords(value) {
  const trimmedValue = value.trim();
  return trimmedValue ? trimmedValue.split(/\s+/).length : 0;
}

if (process.env.MONGO_DNS_SERVER) {
  dns.setServers([process.env.MONGO_DNS_SERVER]);
}

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET debe tener al menos 32 caracteres en backend/.env");
  }
  return secret;
}

function getSuperuserEmail() {
  const email = process.env.SUPERUSER_EMAIL;
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    throw new Error("SUPERUSER_EMAIL debe contener el correo de la cuenta del superusuario en backend/.env");
  }
  return email.trim().toLowerCase();
}

async function connectToMongoDB() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error("MONGO_URI no está definida en backend/.env");
  }
  if (/<[^>]+>/.test(mongoUri)) {
    throw new Error("MONGO_URI todavía contiene valores de ejemplo. Reemplázalos por los datos reales de tu base de datos en backend/.env");
  }
  if (!/^mongodb(?:\+srv)?:\/\//.test(mongoUri)) {
    throw new Error("MONGO_URI debe comenzar con mongodb:// o mongodb+srv://");
  }

  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
  } catch (error) {
    if (error.code === "ECONNREFUSED" && error.syscall === "querySrv") {
      throw new Error("El DNS configurado rechazó la consulta SRV de MongoDB. Revisa la conectividad DNS o define MONGO_DNS_SERVER en backend/.env si tu red permite usar otro resolvedor.");
    }
    throw error;
  }
  console.log("Conexión exitosa a MongoDB");
}

async function disconnectFromMongoDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log("Conexión con MongoDB cerrada");
  }
}

function signSession(userId) {
  const payload = Buffer.from(JSON.stringify({
    userId,
    expiresAt: Date.now() + SESSION_DURATION_SECONDS * 1000,
  })).toString("base64url");
  const signature = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

function verifySession(token) {
  if (typeof token !== "string") return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;

  const expectedSignature = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest();
  let receivedSignature;
  try {
    receivedSignature = Buffer.from(signature, "base64url");
  } catch {
    return null;
  }
  if (
    receivedSignature.length !== expectedSignature.length
    || !crypto.timingSafeEqual(receivedSignature, expectedSignature)
  ) {
    return null;
  }

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof session.userId !== "string" || session.expiresAt <= Date.now()) return null;
    return session;
  } catch {
    return null;
  }
}

function sessionCookieOptions() {
  const sameSite = process.env.COOKIE_SAME_SITE || "lax";
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || sameSite === "none",
    sameSite,
    path: "/",
    maxAge: SESSION_DURATION_SECONDS * 1000,
  };
}

function getCookie(request, name) {
  const cookies = request.headers.cookie || "";
  const entry = cookies.split(";").map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${name}=`));
  return entry ? entry.slice(name.length + 1) : null;
}

function publicUser(user, { includeAvatar = false } = {}) {
  const result = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone || "",
    role: user.role || "usuario",
    isActive: user.isActive !== false,
        loginLocked: user.loginLocked === true,
    mustChangePassword: user.mustChangePassword === true,
    blockedCount: user.blockedCount || 0,
    unblockedCount: user.unblockedCount || 0,
  };
  if (includeAvatar) {
    result.avatar = user.avatar || "";
    if (user.role === "medico") {
      result.professionalTitle = user.professionalTitle || "";
      result.specialty = user.specialty || "";
      result.professionalLicense = user.professionalLicense || "";
      result.professionalBio = user.professionalBio || "";
      result.clinicAddress = user.clinicAddress || "";
    }
  }
  return result;
}

function validateAvatar(value) {
  if (value === "") return { avatar: "" };
  if (typeof value !== "string") return { error: "Selecciona una imagen válida." };

  const match = value.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) return { error: "La foto debe ser PNG, JPG o WebP." };

  const image = Buffer.from(match[2], "base64");
  if (image.length > 1024 * 1024) {
    return { error: "La foto no puede superar 1 MB." };
  }
  const isPng = match[1] === "png"
    && image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isJpeg = match[1] === "jpeg"
    && image[0] === 255 && image[1] === 216 && image[2] === 255;
  const isWebp = match[1] === "webp"
    && image.toString("ascii", 0, 4) === "RIFF"
    && image.toString("ascii", 8, 12) === "WEBP";
  if (!isPng && !isJpeg && !isWebp) {
    return { error: "El archivo no contiene una imagen válida." };
  }
  return { avatar: value };
}

function publicMedicalRecord(record, { includeProgress = true } = {}) {
  return {
    id: record._id.toString(),
    folio: record.folio,
    data: record.data,
    ...(includeProgress ? { progress: record.progress || {} } : {}),
    completedAt: record.completedAt,
    updatedAt: record.updatedAt,
    assignedDoctor: record.assignedDoctor
      ? {
        id: record.assignedDoctor._id
          ? record.assignedDoctor._id.toString()
          : record.assignedDoctor.toString(),
        name: record.assignedDoctor.name,
        email: record.assignedDoctor.email,
        phone: record.assignedDoctor.phone || "",
        avatar: record.assignedDoctor.avatar || "",
        professionalTitle: record.assignedDoctor.professionalTitle || "",
        specialty: record.assignedDoctor.specialty || "",
        professionalLicense: record.assignedDoctor.professionalLicense || "",
        professionalBio: record.assignedDoctor.professionalBio || "",
        clinicAddress: record.assignedDoctor.clinicAddress || "",
      }
      : null,
  };
}

function validatePatientProgress(progress) {
  if (!progress || typeof progress !== "object" || Array.isArray(progress)) {
    return { error: "Los datos de seguimiento nutricional no son válidos." };
  }
  const { date, weight, heightCm, targetWeight, indicators } = progress;
  const parsedDate = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Date(`${date}T00:00:00.000Z`) : null;
  const validDate = parsedDate
    && Number.isFinite(parsedDate.getTime())
    && parsedDate.toISOString().slice(0, 10) === date
    && date <= new Date().toISOString().slice(0, 10);
  if (
    !validDate
    || !Number.isFinite(weight) || weight < 20 || weight > 400
    || !Number.isFinite(heightCm) || heightCm < 100 || heightCm > 250
    || !Number.isFinite(targetWeight) || targetWeight < 20 || targetWeight > 400
    || !indicators || typeof indicators !== "object" || Array.isArray(indicators)
    || Object.keys(indicators).length !== PROGRESS_INDICATORS.length
    || PROGRESS_INDICATORS.some((key) => {
      const indicator = indicators[key];
      return !indicator || typeof indicator !== "object" || Array.isArray(indicator)
        || !Number.isFinite(indicator.value) || indicator.value < 0
        || indicator.value > PROGRESS_INDICATOR_MAXIMUMS[key]
        || !Number.isFinite(indicator.target) || indicator.target <= 0
        || indicator.target > PROGRESS_INDICATOR_MAXIMUMS[key];
    })
  ) {
    return { error: "Revisa la fecha, el peso, la estatura, el objetivo y los seis indicadores nutricionales." };
  }
  return {
    data: {
      date,
      weight,
      heightCm,
      targetWeight,
      indicators: Object.fromEntries(PROGRESS_INDICATORS.map((key) => [
        key,
        { value: indicators[key].value, target: indicators[key].target },
      ])),
    },
  };
}

async function requireAuthenticatedUser(request, response, next) {
  const session = verifySession(getCookie(request, SESSION_COOKIE));
  if (!session) {
    return response.status(401).json({ message: "Inicia sesión para continuar." });
  }

  try {
    const user = await User.findById(session.userId);
    if (!user || user.isActive === false || user.loginLocked === true) {
      response.clearCookie(SESSION_COOKIE, sessionCookieOptions());
      return response.status(401).json({ message: "Inicia sesión para continuar." });
    }
    request.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireSuperuser(request, response, next) {
  if (request.user.role !== SUPERUSER_ROLE) {
    return response.status(403).json({ message: "No tienes permisos para administrar usuarios." });
  }
  return next();
}

function requireAccountManager(request, response, next) {
  if (!["superusuario", "administrador"].includes(request.user.role)) {
    return response.status(403).json({ message: "No tienes permisos para administrar cuentas." });
  }
  return next();
}

function requirePasswordChanged(request, response, next) {
  if (request.user.mustChangePassword) {
    return response.status(403).json({
      message: "Cambia tu contraseña temporal para continuar.",
      code: "PASSWORD_CHANGE_REQUIRED",
    });
  }
  return next();
}

function requirePersonalMedicalRecord(request, response, next) {
  // Solo los pacientes (rol "usuario") tienen expediente propio. El nutriólogo, el administrador
  // y el superusuario consultan los expedientes de otras personas, no tienen uno personal.
  if (["superusuario", "administrador", "medico"].includes(request.user.role)) {
    return response.status(403).json({ message: "Este rol no tiene un expediente médico personal." });
  }
  return next();
}

function requireDoctor(request, response, next) {
  if (request.user.role !== "medico") {
    return response.status(403).json({ message: "Solo el nutriólogo asignado puede administrar sus pacientes." });
  }
  return next();
}

function validateDoctorMedicalData(data, allowedFields, { ignoreUnknown = false } = {}) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { error: "Los datos clínicos no son válidos." };
  }
  const sanitizedData = {};
    for (const [field, value] of Object.entries(data)) {
    // El expediente completo se envía junto, pero el nutriólogo solo modifica sus campos clínicos
    if (ignoreUnknown && !allowedFields.has(field)) continue;
    const isTextField = MEDICAL_TEXT_FIELDS.has(field);
    if (!allowedFields.has(field) || typeof value !== "string") {
      return { error: "Revisa los campos clínicos e inténtalo de nuevo." };
    }
    if (value.length > (isTextField ? MAX_MEDICAL_FIELD_CHARACTERS : 2500)
      || (isTextField && countWords(value) > MAX_MEDICAL_FIELD_WORDS)) {
      return { error: `El campo “${field}” es demasiado largo (máximo ${MAX_MEDICAL_FIELD_WORDS} palabras).` };
    }
    sanitizedData[field] = value.trim();
  }
  return { data: sanitizedData };
}

function publicDoctorPatient(record) {
  const patient = record.owner;
  return {
    id: record._id.toString(),
    userId: patient._id.toString(),
    folio: record.folio,
    name: patient.name,
    email: patient.email,
    phone: patient.phone || "",
    isActive: patient.isActive !== false,
    age: Number(record.data.edad) || null,
    dateOfBirth: record.data.fechaNacimiento || null,
    progress: record.progress || {},
    loginLocked: patient.loginLocked === true,
    blockedCount: patient.blockedCount || 0,
    unblockedCount: patient.unblockedCount || 0,
    reason: record.data.motivoPrincipal || "",
    assignedDoctor: record.assignedDoctor
      ? {
        id: record.assignedDoctor._id.toString(),
        name: record.assignedDoctor.name,
      }
      : null,
    updatedAt: record.updatedAt,
  };
}

function passwordPolicyError(password) {
  if (password.length < 12 || password.length > 16) {
    return "La contraseña debe tener entre 12 y 16 caracteres.";
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password)) {
    return "Incluye al menos una letra mayúscula y una minúscula.";
  }
  if (!/[0-9]/.test(password)) {
    return "Incluye al menos un número.";
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return "Incluye al menos un carácter especial.";
  }
  for (let index = 1; index < password.length; index += 1) {
    const previousCharacter = password[index - 1];
    const currentCharacter = password[index];
    if (
      /^[0-9]$/.test(previousCharacter)
      && /^[0-9]$/.test(currentCharacter)
      && Math.abs(Number(currentCharacter) - Number(previousCharacter)) === 1
    ) {
      return "No incluyas números consecutivos (por ejemplo, 12 o 21).";
    }
  }
  return "";
}

async function getOrCreateMedicalRecord(userId) {
  const record = await MedicalRecord.findOne({ owner: userId });
  if (record) return record;

  try {
    return await MedicalRecord.create({
      owner: userId,
      folio: `POL-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(5).toString("hex").toUpperCase()}`,
    });
  } catch (error) {
    if (error && error.code === 11000) {
      const existingRecord = await MedicalRecord.findOne({ owner: userId });
      if (existingRecord) return existingRecord;
    }
    throw error;
  }
}

async function hashPassword(password, salt = crypto.randomBytes(16)) {
  const hash = await scrypt(password, salt, 64);
  return { salt: salt.toString("hex"), hash: hash.toString("hex") };
}

async function passwordMatches(password, saltHex, hashHex) {
  const { hash } = await hashPassword(password, Buffer.from(saltHex, "hex"));
  const expected = Buffer.from(hashHex, "hex");
  const actual = Buffer.from(hash, "hex");
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

app.use((request, response, next) => {
  const allowedOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:3000")
    .split(",").map((origin) => origin.trim());
  const origin = request.headers.origin;

  if (origin && allowedOrigins.includes(origin)) {
    response.setHeader("Access-Control-Allow-Origin", origin);
    response.setHeader("Access-Control-Allow-Credentials", "true");
    response.setHeader("Vary", "Origin");
    response.setHeader("Access-Control-Allow-Headers", "Content-Type");
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  }
  if (request.method === "OPTIONS") return response.sendStatus(204);
  next();
});
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (request, response) => {
  return response.json({ status: "ok" });
});

app.post("/api/auth/register", async (request, response, next) => {
  const { name, email, password } = request.body || {};
  if (
    typeof name !== "string" || !name.trim() || name.trim().length > 80
    || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    || typeof password !== "string" || password.length < 8 || password.length > 128
  ) {
    return response.status(400).json({ message: "Revisa el nombre, correo y contraseña (mínimo 8 caracteres)." });
  }

  try {
    const normalizedEmail = email.trim().toLowerCase();
    const credentials = await hashPassword(password);
        const isSuperuserAccount = normalizedEmail === getSuperuserEmail();
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordSalt: credentials.salt,
      passwordHash: credentials.hash,
      accountStatus: isSuperuserAccount ? "activa" : "pendiente",
    });
    if (isSuperuserAccount) {
      response.cookie(SESSION_COOKIE, signSession(user._id.toString()), sessionCookieOptions());
      return response.status(201).json({ user: publicUser(user, { includeAvatar: true }) });
    }
    // Registro de paciente: queda como solicitud pendiente para que administración lo agregue y le asigne nutriólogo
    await Solicitud.create({ type: "registro", applicant: { name: user.name, email: user.email }, user: user._id });
    await notifyRoles(["administrador", SUPERUSER_ROLE], {
      type: "solicitud",
      title: "Nueva solicitud de registro",
      message: `${user.name} (${user.email}) se registró y espera que lo agregues y le asignes un nutriólogo.`,
      link: "/solicitudes",
    });
    await sendMail({
      to: user.email,
      subject: "Recibimos tu solicitud en Polar",
      text: `Hola ${user.name},\n\n¡Gracias por escogernos! Tu solicitud ya está con el administrador. Te escribiremos cuando tu cuenta esté lista y tengas un nutriólogo asignado.\n\nPolar`,
    });
    return response.status(201).json({
      pending: true,
      message: "Se envió tu solicitud al administrador. Se te enviará un correo con más información.",
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return response.status(409).json({ message: "Ya existe una cuenta con ese correo electrónico." });
    }
    return next(error);
  }
});

app.post("/api/auth/login", async (request, response, next) => {
  const { email, password } = request.body || {};
  if (typeof email !== "string" || typeof password !== "string") {
    return response.status(400).json({ message: "Ingresa tu correo electrónico y contraseña." });
  }

  try {
    const user = await User.findOne({ email: email.trim().toLowerCase() })
      .select("+passwordSalt +passwordHash");
        if (!user) {
      return response.status(401).json({ message: "Vuelve a intentarlo." });
    }
    // La cuenta del superusuario nunca se bloquea: ante un error solo se pide intentar de nuevo
    if (user.role === SUPERUSER_ROLE || user.email === getSuperuserEmail()) {
      if (!(await passwordMatches(password, user.passwordSalt, user.passwordHash))) {
        return response.status(401).json({ message: "Inténtalo de nuevo." });
      }
      if (user.loginLocked || user.failedLoginAttempts > 0) {
        await User.updateOne({ _id: user._id }, { $set: { loginLocked: false, failedLoginAttempts: 0 } });
      }
      response.cookie(SESSION_COOKIE, signSession(user._id.toString()), sessionCookieOptions());
      return response.json({ user: publicUser(user, { includeAvatar: true }) });
    }
    if (user.loginLocked === true) {
      return response.status(423).json({ message: lockedMessage(user.role) });
    }
    if (!(await passwordMatches(password, user.passwordSalt, user.passwordHash))) {
      const updatedUser = await User.findOneAndUpdate(
        { _id: user._id, loginLocked: { $ne: true } },
        { $inc: { failedLoginAttempts: 1 } },
        { new: true },
      ).select("failedLoginAttempts loginLocked");
      if (!updatedUser || updatedUser.failedLoginAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
        if (updatedUser) {
                    const locked = await User.updateOne(
            { _id: user._id, loginLocked: { $ne: true } },
            { $set: { loginLocked: true }, $inc: { blockedCount: 1 } },
          );
          if (locked.modifiedCount > 0) {
            // Avisa a quien puede desbloquearla (se verá al iniciar sesión)
            const lockNotice = {
              type: "cuenta",
              title: "Cuenta bloqueada por intentos fallidos",
              message: `La cuenta de ${user.name} (${ROLE_LABELS[user.role]}) se bloqueó tras 3 intentos fallidos.`,
            };
            if (user.role === "usuario") {
              const record = await MedicalRecord.findOne({ owner: user._id }).select("assignedDoctor");
              if (record && record.assignedDoctor) {
                await notify(record.assignedDoctor, { ...lockNotice, link: "/pacientes" });
              }
              await notifyRoles(["administrador", SUPERUSER_ROLE], { ...lockNotice, link: "/usuarios" });
            } else if (user.role === "medico") {
              await notifyRoles(["administrador", SUPERUSER_ROLE], { ...lockNotice, link: "/usuarios" });
            } else {
              await notifyRoles([SUPERUSER_ROLE], { ...lockNotice, link: "/usuarios" });
            }
          }
        }
        console.warn("Cuenta bloqueada tras intentos fallidos:", user._id.toString());
        return response.status(423).json({ message: lockedMessage(user.role) });
      }
      const remainingAttempts = MAX_FAILED_LOGIN_ATTEMPTS - updatedUser.failedLoginAttempts;
      return response.status(401).json({
        message: `Vuelve a intentarlo. Te quedan ${remainingAttempts} ${remainingAttempts === 1 ? "intento" : "intentos"}.`,
      });
    }
        if (user.accountStatus === "pendiente") {
      return response.status(403).json({
        message: "Tu solicitud de registro sigue en revisión. Te enviaremos un correo con más información cuando esté lista.",
      });
    }
    if (user.isActive === false) {
      return response.status(403).json({ message: blockedAccountMessage(user.role) });
    }
    const resetResult = await User.updateOne(
      { _id: user._id, loginLocked: { $ne: true } },
      { $set: { failedLoginAttempts: 0 } },
    );
        if (resetResult.matchedCount === 0) {
      return response.status(423).json({ message: lockedMessage(user.role) });
    }
    response.cookie(SESSION_COOKIE, signSession(user._id.toString()), sessionCookieOptions());
    return response.json({ user: publicUser(user, { includeAvatar: true }) });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/auth/me", async (request, response, next) => {
  const session = verifySession(getCookie(request, SESSION_COOKIE));
  if (!session) return response.status(401).json({ message: "No hay una sesión activa." });

  try {
    const user = await User.findById(session.userId);
    if (!user || user.isActive === false || user.loginLocked === true) {
      response.clearCookie(SESSION_COOKIE, sessionCookieOptions());
      return response.status(401).json({ message: "No hay una sesión activa." });
    }
    return response.json({ user: publicUser(user, { includeAvatar: true }) });
  } catch (error) {
    return next(error);
  }
});

app.patch("/api/auth/profile", requireAuthenticatedUser, requirePasswordChanged, async (request, response, next) => {
  const {
    name,
    avatar,
    phone,
    professionalTitle,
    specialty,
    professionalLicense,
    professionalBio,
    clinicAddress,
  } = request.body || {};
  if (
    typeof name !== "string" || !name.trim() || name.trim().length > 80
    || typeof avatar !== "string"
  ) {
    return response.status(400).json({ message: "Ingresa un nombre válido y una foto de perfil permitida." });
  }
  const validatedAvatar = validateAvatar(avatar);
  if (validatedAvatar.error) {
    return response.status(400).json({ message: validatedAvatar.error });
  }
  const doctorProfileFields = {
    phone: { value: phone, maxLength: 30, label: "teléfono profesional" },
    professionalTitle: { value: professionalTitle, maxLength: 100, label: "título profesional" },
    specialty: { value: specialty, maxLength: 100, label: "especialidad" },
    professionalLicense: { value: professionalLicense, maxLength: 50, label: "cédula profesional" },
    professionalBio: { value: professionalBio, maxLength: 1200, label: "semblanza profesional" },
    clinicAddress: { value: clinicAddress, maxLength: 240, label: "dirección del consultorio" },
  };
    if (request.user.role === "medico") {
    for (const { value, maxLength, label } of Object.values(doctorProfileFields)) {
      if (typeof value !== "string" || value.trim().length > maxLength) {
        return response.status(400).json({ message: `Revisa el campo de ${label}.` });
      }
    }
    if (phone.trim() && !/^\d{10}$/.test(phone.trim())) {
      return response.status(400).json({ message: "El teléfono debe tener exactamente 10 dígitos." });
    }
    if (professionalLicense.trim() && !/^\d{7,10}$/.test(professionalLicense.trim())) {
      return response.status(400).json({ message: "La cédula profesional debe tener entre 7 y 10 dígitos." });
    }
  } else if (Object.values(doctorProfileFields).some(({ value }) => value !== undefined)) {
    return response.status(403).json({ message: "Solo los nutriólogos pueden actualizar su perfil profesional." });
  }

  try {
    request.user.name = name.trim();
    request.user.avatar = validatedAvatar.avatar;
    if (request.user.role === "medico") {
      for (const field of Object.keys(doctorProfileFields)) {
        request.user[field] = doctorProfileFields[field].value.trim();
      }
    }
    await request.user.save();
    return response.json({ user: publicUser(request.user, { includeAvatar: true }) });
  } catch (error) {
    return next(error);
  }
});

app.put("/api/auth/password", requireAuthenticatedUser, async (request, response, next) => {
  const { currentPassword, newPassword } = request.body || {};
  if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
    return response.status(400).json({ message: "Ingresa tu contraseña actual y la nueva contraseña." });
  }
  const policyError = passwordPolicyError(newPassword);
  if (policyError) return response.status(400).json({ message: policyError });
  if (currentPassword === newPassword) {
    return response.status(400).json({ message: "La nueva contraseña debe ser diferente a la actual." });
  }

  try {
    const user = await User.findById(request.user._id).select("+passwordSalt +passwordHash");
    if (!user || !(await passwordMatches(currentPassword, user.passwordSalt, user.passwordHash))) {
      return response.status(401).json({ message: "La contraseña actual es incorrecta." });
    }
    const credentials = await hashPassword(newPassword);
    user.passwordSalt = credentials.salt;
    user.passwordHash = credentials.hash;
    user.mustChangePassword = false;
    await user.save();
    return response.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/auth/logout", (request, response) => {
  response.clearCookie(SESSION_COOKIE, sessionCookieOptions());
  response.status(204).end();
});

app.get("/api/users", requireAuthenticatedUser, requirePasswordChanged, requireAccountManager, async (request, response, next) => {
  try {
    const filter = request.user.role === "administrador"
      ? { role: { $in: ["medico", "usuario"] } }
      : {};
    const users = await User.find(filter)
      .select("name email role isActive loginLocked mustChangePassword blockedCount unblockedCount createdAt")
      .sort({ createdAt: -1 });
    return response.json({ users: users.map(publicUser) });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/users", requireAuthenticatedUser, requirePasswordChanged, requireAccountManager, async (request, response, next) => {
  const { name, email, role } = request.body || {};
  const allowedRoles = request.user.role === SUPERUSER_ROLE
    ? ASSIGNABLE_ROLES
    : new Set(["medico", "usuario"]);
  if (
    typeof name !== "string" || !name.trim() || name.trim().length > 80
    || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    || !allowedRoles.has(role)
  ) {
    return response.status(400).json({ message: "Revisa los datos y selecciona un rol permitido para la cuenta." });
  }

  try {
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail === getSuperuserEmail()) {
      return response.status(409).json({ message: "El correo del superusuario está reservado." });
    }

    const credentials = await hashPassword(TEMPORARY_PASSWORD);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      role,
      isActive: true,
      mustChangePassword: true,
      passwordSalt: credentials.salt,
      passwordHash: credentials.hash,
    });
    if (request.user.role === "administrador") {
      await notifyRoles([SUPERUSER_ROLE], {
        type: "cuenta",
        title: "Cuenta creada por un administrador",
        message: `${request.user.name} creó la cuenta de ${user.name} (${ROLE_LABELS[user.role]}).`,
        link: "/usuarios",
      });
    }
    return response.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (error && error.code === 11000) {
      return response.status(409).json({ message: "Ya existe una cuenta con ese correo electrónico." });
    }
    return next(error);
  }
});

app.patch("/api/users/:id/role", requireAuthenticatedUser, requirePasswordChanged, requireSuperuser, async (request, response, next) => {
  const { role } = request.body || {};
  if (!mongoose.isValidObjectId(request.params.id) || !ASSIGNABLE_ROLES.has(role)) {
    return response.status(400).json({ message: "Selecciona un usuario y un rol permitido." });
  }

  try {
    const user = await User.findById(request.params.id);
    if (!user) return response.status(404).json({ message: "No se encontró el usuario." });
    if (user.role === SUPERUSER_ROLE || user.email === getSuperuserEmail()) {
      return response.status(403).json({ message: "El rol del superusuario no se puede modificar." });
    }

    user.role = role;
    await user.save();
    await notify(user._id, {
      type: "cuenta",
      title: "Tu rol cambió",
      message: `${request.user.name} cambió tu rol a ${ROLE_LABELS[role]}.`,
      link: "/",
    });
    return response.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

app.patch("/api/users/:id/status", requireAuthenticatedUser, requirePasswordChanged, requireAccountManager, async (request, response, next) => {
  const { isActive } = request.body || {};
  if (!mongoose.isValidObjectId(request.params.id) || typeof isActive !== "boolean") {
    return response.status(400).json({ message: "Selecciona una cuenta y un estado válido." });
  }

  try {
    const user = await User.findById(request.params.id);
    if (!user) return response.status(404).json({ message: "No se encontró el usuario." });
    if (request.user.role === "administrador" && !["usuario", "medico"].includes(user.role)) {
      return response.status(403).json({ message: "El administrador solo puede bloquear o desbloquear cuentas de usuarios y nutriólogos." });
    }
    if (user.role === SUPERUSER_ROLE || user.email === getSuperuserEmail()) {
      return response.status(403).json({ message: "La cuenta del superusuario no se puede bloquear." });
    }
        if (user.isActive !== isActive) {
      if (isActive) user.unblockedCount = (user.unblockedCount || 0) + 1;
      else user.blockedCount = (user.blockedCount || 0) + 1;
    }
    user.isActive = isActive;
    await user.save();
    await notify(user._id, {
      type: "cuenta",
      title: isActive ? "Tu cuenta fue reactivada" : "Tu cuenta fue bloqueada",
      message: `${request.user.name} ${isActive ? "reactivó" : "bloqueó"} tu cuenta.`,
      link: "/",
    });
    if (request.user.role === "administrador") {
      await notifyRoles([SUPERUSER_ROLE], {
        type: "cuenta",
        title: isActive ? "Cuenta reactivada por un administrador" : "Cuenta bloqueada por un administrador",
        message: `${request.user.name} ${isActive ? "reactivó" : "bloqueó"} la cuenta de ${user.name} (${ROLE_LABELS[user.role]}).`,
        link: "/usuarios",
      });
    }
    return response.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

app.patch("/api/users/:id/unlock", requireAuthenticatedUser, requirePasswordChanged, requireAccountManager, async (request, response, next) => {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ message: "Selecciona una cuenta válida." });
  }
  try {
    const user = await User.findById(request.params.id);
    if (!user) return response.status(404).json({ message: "No se encontró el usuario." });
    if (user.role === SUPERUSER_ROLE || user.email === getSuperuserEmail()) {
      return response.status(403).json({ message: "La cuenta del superusuario nunca se bloquea." });
    }
    if (!canUnlockRole(request.user.role, user.role)) {
      return response.status(403).json({ message: "El administrador solo puede desbloquear cuentas de usuarios y nutriólogos." });
    }
    const wasLocked = user.loginLocked === true;
    user.failedLoginAttempts = 0;
    user.loginLocked = false;
    if (wasLocked) user.unblockedCount = (user.unblockedCount || 0) + 1;
    // A los pacientes se les regresa la contraseña temporal para que la cambien al entrar
    const passwordReset = wasLocked && user.role === "usuario";
    if (passwordReset) await resetToTemporaryPassword(user);
    await user.save();
    await notify(user._id, {
      type: "cuenta",
      title: "Tu cuenta fue desbloqueada",
      message: passwordReset
        ? `${request.user.name} desbloqueó tu cuenta. Entra con la contraseña temporal y cámbiala.`
        : `${request.user.name} desbloqueó tu cuenta.`,
      link: "/",
    });
    return response.json({
      user: publicUser(user),
      temporaryPassword: passwordReset ? TEMPORARY_PASSWORD : null,
    });
  } catch (error) {
    return next(error);
  }
});
app.delete("/api/users/:id", requireAuthenticatedUser, requirePasswordChanged, requireAccountManager, async (request, response, next) => {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ message: "Selecciona una cuenta válida." });
  }
  try {
    const user = await User.findById(request.params.id);
    if (!user) return response.status(404).json({ message: "No se encontró el usuario." });
    if (user._id.equals(request.user._id)) {
      return response.status(403).json({ message: "No puedes eliminar tu propia cuenta." });
    }
    if (user.role === SUPERUSER_ROLE || user.email === getSuperuserEmail()) {
      return response.status(403).json({ message: "La cuenta del superusuario no se puede eliminar." });
    }
    if (request.user.role === "administrador" && !["usuario", "medico"].includes(user.role)) {
      return response.status(403).json({ message: "El administrador solo puede eliminar cuentas de usuarios y nutriólogos." });
    }

    const userId = user._id;
    if (user.role === "usuario") {
      const record = await MedicalRecord.findOne({ owner: userId });
      if (record && record.assignedDoctor) {
        await notify(record.assignedDoctor, {
          type: "cuenta",
          title: "Un paciente fue eliminado",
          message: `La cuenta de ${user.name} y su expediente fueron eliminados por ${request.user.name}.`,
          link: "/pacientes",
        });
      }
      await Promise.all([
        MedicalRecord.deleteOne({ owner: userId }),
        Consulta.deleteMany({ patient: userId }),
        PlanNutricional.deleteMany({ patient: userId }),
        AsignacionAlimento.deleteMany({ patient: userId }),
      ]);
    } else if (user.role === "medico") {
      const records = await MedicalRecord.find({ assignedDoctor: userId }).select("owner");
      const patientIds = records.map((record) => record.owner);
      await Promise.all([
        MedicalRecord.updateMany({ assignedDoctor: userId }, { $set: { assignedDoctor: null } }),
        Consulta.updateMany(
          { doctor: userId, status: { $in: ["Pendiente", "Confirmada"] } },
          { $set: { doctor: null, status: "Pendiente" } },
        ),
        Consulta.updateMany({ doctor: userId }, { $set: { doctor: null } }),
        PlanNutricional.updateMany({ doctor: userId }, { $set: { doctor: null } }),
        AsignacionAlimento.updateMany({ doctor: userId }, { $set: { doctor: null } }),
      ]);
      // Los pacientes que atendía este nutriólogo quedan sin nutriólogo asignado
      await Promise.all(patientIds.map((patientId) => syncPaciente(patientId)));
      await notify(patientIds, {
        type: "cuenta",
        title: "Tu nutriólogo ya no está disponible",
        message: "Un administrador te asignará un nuevo nutriólogo. Tus consultas pendientes se conservan.",
        link: "/consultas",
      });
      await notifyRoles(["administrador", SUPERUSER_ROLE], {
        type: "cuenta",
        title: "Pacientes sin nutriólogo",
        message: `${patientIds.length} paciente(s) de ${user.name} quedaron sin nutriólogo asignado.`,
        link: "/expediente-medico",
      }, { exclude: request.user._id });
    }
    await Notificacion.deleteMany({ recipient: userId });
    await User.deleteOne({ _id: userId });

    if (request.user.role === "administrador") {
      await notifyRoles([SUPERUSER_ROLE], {
        type: "cuenta",
        title: "Cuenta eliminada por un administrador",
        message: `${request.user.name} eliminó la cuenta de ${user.name} (${ROLE_LABELS[user.role]}).`,
        link: "/usuarios",
      });
    }
    return response.status(204).end();
  } catch (error) {
    return next(error);
  }
});
app.get("/api/doctor/patients", requireAuthenticatedUser, requirePasswordChanged, requireDoctor, async (request, response, next) => {
  try {
    const records = await MedicalRecord.find({ assignedDoctor: request.user._id })
      .populate("owner", "name email phone isActive loginLocked blockedCount unblockedCount")
      .populate("assignedDoctor", "name")
      .sort({ updatedAt: -1 });
    return response.json({ patients: records.map(publicDoctorPatient) });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/doctor/patients", requireAuthenticatedUser, requirePasswordChanged, requireDoctor, async (request, response, next) => {
  const { name, email, phone, phoneCountryCode, data } = request.body || {};
  if (
    typeof name !== "string" || !name.trim() || name.trim().length > 80
    || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    || typeof phone !== "string" || !/^\d{10}$/.test(phone)
    || typeof phoneCountryCode !== "string" || !PHONE_COUNTRY_CODES.has(phoneCountryCode)
  ) {
    return response.status(400).json({ message: "Ingresa nombre, correo y un teléfono de 10 dígitos con una región válida." });
  }
  const formattedPhone = `${phoneCountryCode} ${phone}`;
  const validatedData = validateDoctorMedicalData(data, new Set(MEDICAL_RECORD_FIELDS));
  if (validatedData.error) return response.status(400).json({ message: validatedData.error });
  if (!validatedData.data.motivoPrincipal?.trim()) {
    return response.status(400).json({ message: "El motivo de consulta es obligatorio." });
  }

  let createdPatient = null;
  try {
    const normalizedEmail = email.trim().toLowerCase();
    let patient = await User.findOne({ email: normalizedEmail });
    if (patient && patient.role !== "usuario") {
      return response.status(409).json({ message: "El correo ya está asociado a una cuenta que no es de paciente." });
    }
    if (patient && patient.isActive === false) {
      return response.status(409).json({ message: "La cuenta de este paciente está bloqueada." });
    }
    let existingRecord = null;
    if (patient) {
      existingRecord = await MedicalRecord.findOne({ owner: patient._id });
      if (existingRecord && existingRecord.assignedDoctor) {
        return response.status(409).json({ message: "Este paciente ya tiene un expediente registrado." });
      }
    }
    if (!patient) {
      const credentials = await hashPassword(TEMPORARY_PASSWORD);
      patient = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        phone: formattedPhone,
        role: "usuario",
        isActive: true,
        mustChangePassword: true,
        passwordSalt: credentials.salt,
        passwordHash: credentials.hash,
      });
      createdPatient = patient;
    } else {
      patient.name = name.trim();
      patient.phone = formattedPhone;
      await patient.save();
    }
    const medicalRecord = existingRecord || new MedicalRecord({
      owner: patient._id,
      assignedDoctor: request.user._id,
      folio: `POL-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(5).toString("hex").toUpperCase()}`,
      data: {},
    });
    medicalRecord.assignedDoctor = request.user._id;
    medicalRecord.data = {
      ...medicalRecord.data,
      ...validatedData.data,
      nombreCompleto: name.trim(),
    };
    await medicalRecord.save();
    const record = await MedicalRecord.findById(medicalRecord._id)
      .populate("owner", "name email phone isActive loginLocked blockedCount unblockedCount")
      .populate("assignedDoctor", "name email phone avatar professionalTitle specialty professionalLicense professionalBio clinicAddress");
    await notifyRoles(["administrador", SUPERUSER_ROLE], {
      type: "expediente",
      title: "Un nutriólogo creó a un paciente",
      message: `${request.user.name} creó al paciente ${patient.name} (${patient.email}) y quedó asignado a su cargo.`,
      link: "/expediente-medico",
    });
    return response.status(201).json({
      patient: publicDoctorPatient(record),
      record: publicMedicalRecord(record),
      temporaryPassword: createdPatient ? TEMPORARY_PASSWORD : null,
    });
  } catch (error) {
    if (createdPatient) await User.deleteOne({ _id: createdPatient._id });
    if (error && error.code === 11000) {
      return response.status(409).json({ message: "Ya existe una cuenta o expediente con esos datos." });
    }
    return next(error);
  }
});

app.get("/api/doctor/patients/:id", requireAuthenticatedUser, requirePasswordChanged, requireDoctor, async (request, response, next) => {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ message: "Selecciona un expediente válido." });
  }
  try {
    const record = await MedicalRecord.findOne({
      _id: request.params.id,
      assignedDoctor: request.user._id,
    }).populate("owner", "name email phone isActive loginLocked blockedCount unblockedCount")
      .populate("assignedDoctor", "name email phone avatar professionalTitle specialty professionalLicense professionalBio clinicAddress");
    if (!record) return response.status(404).json({ message: "No se encontró el expediente asignado a este nutriólogo." });
    return response.json({
      patient: publicDoctorPatient(record),
      record: publicMedicalRecord(record),
    });
  } catch (error) {
    return next(error);
  }
});

// El nutriólogo NO desbloquea cuentas: avisa a administración y superusuario, que son quienes pueden hacerlo
app.post("/api/doctor/patients/:id/report-lock", requireAuthenticatedUser, requirePasswordChanged, requireDoctor, async (request, response, next) => {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ message: "Selecciona un expediente válido." });
  }
  try {
    const record = await MedicalRecord.findOne({ _id: request.params.id, assignedDoctor: request.user._id });
    if (!record) return response.status(404).json({ message: "No se encontró el expediente asignado a este nutriólogo." });
    const patient = await User.findById(record.owner);
    if (!patient || patient.role !== "usuario") {
      return response.status(404).json({ message: "No se encontró la cuenta del paciente." });
    }
    if (patient.loginLocked !== true) {
      return response.status(409).json({ message: "La cuenta de este paciente no está bloqueada." });
    }
    await notifyRoles(["administrador", SUPERUSER_ROLE], {
      type: "cuenta",
      title: "Un nutriólogo pide desbloquear una cuenta",
      message: `${request.user.name} avisa que la cuenta de su paciente ${patient.name} está bloqueada y pide desbloquearla.`,
      link: "/usuarios",
    });
    return response.json({ notified: true });
  } catch (error) {
    return next(error);
  }
});

app.patch("/api/doctor/patients/:id", requireAuthenticatedUser, requirePasswordChanged, requireDoctor, async (request, response, next) => {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ message: "Selecciona un expediente válido." });
  }
  const validatedData = validateDoctorMedicalData(
        request.body?.data,
    DOCTOR_EDITABLE_MEDICAL_FIELDS,
    { ignoreUnknown: true },
  );
  if (validatedData.error) return response.status(400).json({ message: validatedData.error });

  try {
    const record = await MedicalRecord.findOne({
      _id: request.params.id,
      assignedDoctor: request.user._id,
    });
    if (!record) return response.status(404).json({ message: "No se encontró el expediente asignado a este nutriólogo." });
    record.data = { ...record.data, ...validatedData.data };
    await record.save();
    const updatedRecord = await MedicalRecord.findById(record._id)
      .populate("owner", "name email phone isActive loginLocked blockedCount unblockedCount")
      .populate("assignedDoctor", "name");
    return response.json({
      patient: publicDoctorPatient(updatedRecord),
      record: publicMedicalRecord(updatedRecord),
    });
  } catch (error) {
    return next(error);
  }
});

app.patch("/api/doctor/patients/:id/progress", requireAuthenticatedUser, requirePasswordChanged, requireDoctor, async (request, response, next) => {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ message: "Selecciona un expediente válido." });
  }
  const validatedProgress = validatePatientProgress(request.body?.progress);
  if (validatedProgress.error) {
    return response.status(400).json({ message: validatedProgress.error });
  }

  try {
    const record = await MedicalRecord.findOne({
      _id: request.params.id,
      assignedDoctor: request.user._id,
    });
    if (!record) return response.status(404).json({ message: "No se encontró el expediente asignado a este nutriólogo." });
    record.progress.weightHistory.push({
      date: validatedProgress.data.date,
      weight: validatedProgress.data.weight,
    });
    record.progress.heightCm = validatedProgress.data.heightCm;
    record.progress.targetWeight = validatedProgress.data.targetWeight;
    record.progress.indicators = validatedProgress.data.indicators;
    await record.save();
    const updatedRecord = await MedicalRecord.findById(record._id)
      .populate("owner", "name email phone isActive loginLocked blockedCount unblockedCount")
      .populate("assignedDoctor", "name");
    return response.json({
      patient: publicDoctorPatient(updatedRecord),
      record: publicMedicalRecord(updatedRecord),
    });
  } catch (error) {
    return next(error);
  }
});

app.delete("/api/doctor/patients/:id", requireAuthenticatedUser, requirePasswordChanged, requireDoctor, async (request, response, next) => {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ message: "Selecciona un expediente válido." });
  }
  try {
    const record = await MedicalRecord.findOneAndDelete({
      _id: request.params.id,
      assignedDoctor: request.user._id,
    });
    if (!record) return response.status(404).json({ message: "No se encontró el expediente asignado a este nutriólogo." });
    return response.status(204).end();
  } catch (error) {
    return next(error);
  }
});

app.get("/api/admin/medical-records", requireAuthenticatedUser, requirePasswordChanged, requireAccountManager, async (request, response, next) => {
  try {
    const patients = await User.find({ role: "usuario" })
      .select("name email role isActive accountStatus mustChangePassword createdAt")
      .sort({ name: 1 });
    const records = await MedicalRecord.find({
      owner: { $in: patients.map((patient) => patient._id) },
    }).populate("assignedDoctor", "name email");
    const recordsByOwner = new Map(
      records.map((record) => [record.owner.toString(), publicMedicalRecord(record, { includeProgress: false })]),
    );
    const doctors = await User.find({ role: "medico" })
      .select("name email isActive")
      .sort({ name: 1 });
    return response.json({
      doctors: doctors.map((doctor) => ({
        id: doctor._id.toString(),
        name: doctor.name,
        email: doctor.email,
        isActive: doctor.isActive !== false,
      })),
      patients: patients.map((patient) => ({
        user: { ...publicUser(patient), accountStatus: patient.accountStatus || "activa" },
        record: recordsByOwner.get(patient._id.toString()) || null,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

app.patch("/api/admin/medical-records/:id/doctor", requireAuthenticatedUser, requirePasswordChanged, requireAccountManager, async (request, response, next) => {
  const { doctorId } = request.body || {};
  if (
    !mongoose.isValidObjectId(request.params.id)
    || (doctorId !== null && !mongoose.isValidObjectId(doctorId))
  ) {
    return response.status(400).json({ message: "Selecciona un expediente y un nutriólogo válido." });
  }

  try {
    let record = await MedicalRecord.findById(request.params.id);
    if (!record) {
      const patient = await User.findOne({
        _id: request.params.id,
        role: "usuario",
        accountStatus: { $ne: "pendiente" },
      });
      if (!patient) return response.status(404).json({ message: "No se encontró un expediente asignable." });
      record = await getOrCreateMedicalRecord(patient._id);
    }
    if (!record) return response.status(404).json({ message: "No se encontró el expediente." });
    if (doctorId !== null) {
      const doctor = await User.findOne({ _id: doctorId, role: "medico", isActive: true });
      if (!doctor) return response.status(400).json({ message: "El nutriólogo seleccionado no está disponible." });
    }
    const previousDoctorId = record.assignedDoctor;
    if (previousDoctorId && doctorId && previousDoctorId.toString() === doctorId) {
      return response.status(409).json({ message: "El paciente ya está asignado a este nutriólogo." });
    }
    record.assignedDoctor = doctorId;
    await record.save();
    const patientUser = await User.findById(record.owner).select("name");
    if (doctorId) {
      // Las solicitudes de cita que esperaban nutriólogo pasan a su agenda
      await Consulta.updateMany(
        {
          patient: record.owner,
          doctor: previousDoctorId ? { $in: [null, previousDoctorId] } : null,
          status: { $in: ["Pendiente", "Confirmada"] },
        },
        { $set: { doctor: doctorId } },
      );
      await notify(doctorId, {
        type: "expediente",
        title: "Nuevo paciente asignado",
        message: `${request.user.name} te asignó a ${patientUser ? patientUser.name : "un paciente"}.`,
        link: "/pacientes",
      });
      await notify(record.owner, {
        type: "expediente",
        title: previousDoctorId ? "Tu nutriólogo fue reasignado" : "Ya tienes nutriólogo asignado",
        message: previousDoctorId
          ? "Un administrador actualizó tu nutriólogo tratante."
          : "Un administrador te asignó un nutriólogo. Ya puedes solicitarle consultas.",
        link: "/consultas",
      });
      if (previousDoctorId && previousDoctorId.toString() !== doctorId) {
        await notify(previousDoctorId, {
          type: "expediente",
          title: "Paciente reasignado",
          message: `${patientUser ? patientUser.name : "Un paciente"} fue asignado a otro nutriólogo.`,
          link: "/pacientes",
        });
      }
    }
    const updatedRecord = await MedicalRecord.findById(record._id)
      .populate("assignedDoctor", "name email");
    return response.json({ record: publicMedicalRecord(updatedRecord) });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/solicitudes/doctors", requireAuthenticatedUser, requirePasswordChanged, async (request, response, next) => {
  if (!["medico", "usuario"].includes(request.user.role)) {
    return response.status(403).json({ message: "Tu rol no puede solicitar una reasignación." });
  }
  try {
    const filter = { role: "medico", isActive: { $ne: false }, _id: { $ne: request.user._id } };
    if (request.user.role === "usuario") {
      const record = await MedicalRecord.findOne({ owner: request.user._id }).select("assignedDoctor");
      if (record && record.assignedDoctor) filter._id = { $ne: record.assignedDoctor };
    }
    const doctors = await User.find(filter)
      .select("name email")
      .sort({ name: 1 });
    return response.json({
      doctors: doctors.map((doctor) => ({
        id: doctor._id.toString(),
        name: doctor.name,
        email: doctor.email,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/medical-record", requireAuthenticatedUser, requirePasswordChanged, requirePersonalMedicalRecord, async (request, response, next) => {
  try {
    const record = await getOrCreateMedicalRecord(request.user._id);
    await record.populate("assignedDoctor", "name email phone avatar professionalTitle specialty professionalLicense professionalBio clinicAddress");
    return response.json({ record: publicMedicalRecord(record) });
  } catch (error) {
    return next(error);
  }
});

app.put("/api/medical-record", requireAuthenticatedUser, requirePasswordChanged, requirePersonalMedicalRecord, async (request, response, next) => {
  const { data, completed } = request.body || {};
  if (
    !data
    || typeof data !== "object"
    || Array.isArray(data)
    || (completed !== undefined && typeof completed !== "boolean")
  ) {
    return response.status(400).json({ message: "Los datos del expediente no son válidos." });
  }

  const allowedFields = new Set(MEDICAL_RECORD_FIELDS);
  const sanitizedData = {};
  for (const [field, value] of Object.entries(data)) {
    const isTextField = MEDICAL_TEXT_FIELDS.has(field);
    if (
      !allowedFields.has(field)
      || typeof value !== "string"
      || value.length > (isTextField ? MAX_MEDICAL_FIELD_CHARACTERS : 2500)
      || (isTextField && countWords(value) > MAX_MEDICAL_FIELD_WORDS)
    ) {
      return response.status(400).json({ message: "Revisa los campos del expediente e inténtalo de nuevo." });
    }
    sanitizedData[field] = value;
  }

  try {
    const record = await getOrCreateMedicalRecord(request.user._id);
    record.data = sanitizedData;
    if (completed) record.completedAt = new Date();
    await record.save();
    if (completed && record.assignedDoctor) {
      await notify(record.assignedDoctor, {
        type: "expediente",
        title: "Expediente completado",
        message: `${request.user.name} terminó de llenar su expediente médico.`,
        link: "/pacientes",
      });
    }
    return response.json({ record: publicMedicalRecord(record) });
  } catch (error) {
    return next(error);
  }
});

registerSolicitudesRoutes(app, {
  requireAuthenticatedUser,
  requirePasswordChanged,
  requireAccountManager,
  getOrCreateMedicalRecord,
  hashPassword,
  TEMPORARY_PASSWORD,
});
registerClinicalRoutes(app, {
  requireAuthenticatedUser,
  requirePasswordChanged,
  requireSuperuser,
  requireAccountManager,
});
app.use("/api", (request, response) => {
  return response.status(404).json({ message: "La ruta solicitada de la API no existe." });
});

const frontendBuildPath = path.join(__dirname, "..", "frontend", "build");
const frontendIndexPath = path.join(frontendBuildPath, "index.html");
if (fs.existsSync(frontendIndexPath)) {
  app.use(express.static(frontendBuildPath));
  app.get(/.*/, (request, response, next) => {
    if (!request.accepts("html")) return next();
    return response.sendFile(frontendIndexPath);
  });
}

app.use((error, request, response, next) => {
  if (response.headersSent) return next(error);
  console.error("Error en la API:", error);
  return response.status(500).json({ message: "Ocurrió un error en el servidor." });
});

async function start() {
  getSessionSecret();
  await connectToMongoDB();
  // Crea todas las colecciones de la plataforma (ver backend/DATABASE.md) si aún no existen
  const collections = await initializeDatabase();
  console.log(`Base de datos "${mongoose.connection.name}" lista: ${collections.map((item) => item.colección).join(", ")}`);
  const superuserEmail = getSuperuserEmail();
  const superuser = await User.findOne({ email: superuserEmail });
  if (!superuser) {
    throw new Error("No existe la cuenta indicada en SUPERUSER_EMAIL; revisa el correo del superusuario en backend/.env");
  }
  await User.updateMany(
    { role: SUPERUSER_ROLE, email: { $ne: superuserEmail } },
    { $set: { role: "usuario" } },
  );
  superuser.role = SUPERUSER_ROLE;
  await superuser.save();
  const port = Number(process.env.PORT) || 5000;
  const server = app.listen(port, () => {
    console.log(`API de Polar escuchando en el puerto ${port}`);
  });
  return server;
}

if (require.main === module) {
  start().then((server) => {
    for (const signal of ["SIGINT", "SIGTERM"]) {
      process.once(signal, () => {
        server.close(() => {
          disconnectFromMongoDB().catch((error) => {
            console.error("No se pudo cerrar MongoDB:", error.message);
            process.exitCode = 1;
          });
        });
      });
    }
  }).catch((error) => {
    console.error("No se pudo iniciar la API:", error.message);
    const servers = error.reason && error.reason.servers;
    if (servers) {
      for (const [host, server] of servers) {
        if (server.error) {
          console.error(`${host}: ${server.error.message}`);
        }
      }
    }
    process.exitCode = 1;
  });
}

module.exports = { app, connectToMongoDB, disconnectFromMongoDB, start };
