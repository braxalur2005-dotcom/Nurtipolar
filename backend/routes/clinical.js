// Consultas, notificaciones, planes nutricionales, alimentos asignados, finanzas y reportes.
// Todo se guarda en MongoDB y las acciones de un rol generan notificaciones para el rol relacionado.

const mongoose = require("mongoose");
const User = require("../models/User");
const MedicalRecord = require("../models/MedicalRecord");
const Consulta = require("../models/Consulta");
const Notificacion = require("../models/Notificacion");
const PlanNutricional = require("../models/PlanNutricional");
const Alimento = require("../models/Alimento");
const AsignacionAlimento = require("../models/AsignacionAlimento");
const Movimiento = require("../models/Movimiento");
const foodsSeed = require("../data/foodsSeed");
const { notify, notifyRoles } = require("../services/notify");

const CONSULTA_PRICE = Number(process.env.CONSULTA_PRICE) || 650;
const PLAN_PRICE = Number(process.env.PLAN_PRICE) || 1500;
const MONTH_LABELS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function isValidDate(value) {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function todayString(offsetDays = 0) {
  const date = new Date(Date.now() + offsetDays * 86400000);
  return date.toISOString().slice(0, 10);
}
function formatDate(value) {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}
function formatTime(value) {
  const [hours, minutes] = value.split(":").map(Number);
  return `${String(hours % 12 || 12).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`;
}
function cleanText(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function idOf(value) {
  if (!value) return null;
  return (value._id || value).toString();
}
function brief(user) {
  return user && user.name ? { id: idOf(user), name: user.name, email: user.email || "" } : null;
}

function publicConsulta(consulta) {
  return {
    id: consulta._id.toString(),
    patient: brief(consulta.patient),
    doctor: brief(consulta.doctor),
    date: consulta.date,
    time: consulta.time,
    type: consulta.type,
    reason: consulta.reason,
    status: consulta.status,
    requestedBy: consulta.requestedBy,
    rescheduledFrom: consulta.rescheduledFrom && consulta.rescheduledFrom.date
      ? { date: consulta.rescheduledFrom.date, time: consulta.rescheduledFrom.time }
      : null,
    createdAt: consulta.createdAt,
    updatedAt: consulta.updatedAt,
  };
}

function publicPlan(plan) {
  return {
    id: plan._id.toString(),
    patient: brief(plan.patient),
    doctor: brief(plan.doctor),
    name: plan.name,
    goal: plan.goal,
    calories: plan.calories,
    carbs: plan.carbs,
    protein: plan.protein,
    fat: plan.fat,
    meals: plan.meals,
    notes: plan.notes,
    status: plan.status,
    adherence: plan.adherence,
    harrisBenedict: plan.harrisBenedict && plan.harrisBenedict.geb ? {
      sex: plan.harrisBenedict.sex,
      weight: plan.harrisBenedict.weight,
      height: plan.harrisBenedict.height,
      age: plan.harrisBenedict.age,
      geb: plan.harrisBenedict.geb,
    } : null,
    startDate: plan.startDate || "",
    endDate: plan.endDate || "",
    createdAt: plan.createdAt,
  };
}

function publicFood(food, extra = {}) {
  return {
    id: food._id.toString(),
    name: food.name,
    category: food.category,
    portion: food.portion,
    calories: food.calories,
    protein: food.protein,
    carbs: food.carbs,
    fat: food.fat,
    fiber: food.fiber,
    glycemicIndex: food.glycemicIndex,
    tags: food.tags || [],
    ...extra,
  };
}

function publicMovimiento(movimiento) {
  return {
    id: movimiento._id.toString(),
    date: movimiento.date,
    concept: movimiento.concept,
    person: movimiento.person,
    type: movimiento.type,
    amount: movimiento.amount,
    status: movimiento.status,
    automatic: Boolean(movimiento.consulta || movimiento.plan),
  };
}

function publicNotificacion(item) {
  return {
    id: item._id.toString(),
    type: item.type,
    title: item.title,
    message: item.message,
    link: item.link,
    read: Boolean(item.readAt),
    createdAt: item.createdAt,
  };
}

async function ensureFoodCatalog() {
  if (await Alimento.estimatedDocumentCount() === 0) {
    try {
      await Alimento.insertMany(foodsSeed);
    } catch (error) {
      console.error("No se pudo cargar el catálogo inicial de alimentos:", error.message);
    }
  }
}

// Fórmula de Harris-Benedict (revisada en 1984). Peso en kg, altura en cm y edad en años.
//   Hombres: GEB = 88.362 + (13.397 × peso) + (4.799 × altura) − (5.677 × edad)
//   Mujeres: GEB = 447.593 + (9.247 × peso) + (3.098 × altura) − (4.330 × edad)
function calculateGeb({ sex, weight, height, age }) {
  if (sex === "hombre") return 88.362 + 13.397 * weight + 4.799 * height - 5.677 * age;
  return 447.593 + 9.247 * weight + 3.098 * height - 4.33 * age;
}

function numberInRange(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
}

function registerClinicalRoutes(app, { requireAuthenticatedUser, requirePasswordChanged, requireSuperuser, requireAccountManager }) {
  const auth = [requireAuthenticatedUser, requirePasswordChanged];

  const isMyPatient = async (doctorId, patientId) => {
    if (!mongoose.isValidObjectId(patientId)) return false;
    return Boolean(await MedicalRecord.exists({ owner: patientId, assignedDoctor: doctorId }));
  };
  const hasDoctorConflict = (doctorId, date, time, excludeId) => Consulta.exists({
    doctor: doctorId,
    date,
    time,
    status: { $in: ["Pendiente", "Confirmada"] },
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  });
  const populateConsulta = (query) => query.populate("patient", "name email").populate("doctor", "name email");

  // ---------------------------------------------------------------- Notificaciones
  app.get("/api/notificaciones", ...auth, async (request, response, next) => {
    try {
      const [items, unread] = await Promise.all([
        Notificacion.find({ recipient: request.user._id }).sort({ createdAt: -1 }).limit(40),
        Notificacion.countDocuments({ recipient: request.user._id, readAt: null }),
      ]);
      return response.json({ notifications: items.map(publicNotificacion), unread });
    } catch (error) {
      return next(error);
    }
  });

  app.patch("/api/notificaciones/read-all", ...auth, async (request, response, next) => {
    try {
      await Notificacion.updateMany({ recipient: request.user._id, readAt: null }, { $set: { readAt: new Date() } });
      return response.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  app.patch("/api/notificaciones/:id/read", ...auth, async (request, response, next) => {
    if (!mongoose.isValidObjectId(request.params.id)) {
      return response.status(400).json({ message: "Selecciona una notificación válida." });
    }
    try {
      await Notificacion.updateOne(
        { _id: request.params.id, recipient: request.user._id, readAt: null },
        { $set: { readAt: new Date() } },
      );
      return response.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  // ---------------------------------------------------------------- Consultas
  app.get("/api/consultas", ...auth, async (request, response, next) => {
    try {
      const { role, _id } = request.user;
      const filter = role === "usuario" ? { patient: _id } : role === "medico" ? { doctor: _id } : {};
      const consultas = await populateConsulta(Consulta.find(filter).sort({ date: 1, time: 1 }).limit(1000));
      return response.json({ consultas: consultas.map(publicConsulta) });
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/consultas", ...auth, async (request, response, next) => {
    const { role } = request.user;
    if (!["usuario", "medico"].includes(role)) {
      return response.status(403).json({ message: "Tu rol no puede agendar consultas." });
    }
    const body = request.body || {};
    if (!isValidDate(body.date) || typeof body.time !== "string" || !TIME_RE.test(body.time)) {
      return response.status(400).json({ message: "Elige una fecha y una hora válidas." });
    }
    if (body.date < todayString(-1)) {
      return response.status(400).json({ message: "La fecha no puede estar en el pasado." });
    }
    const type = cleanText(body.type, 80) || "Seguimiento nutricional";
    const reason = cleanText(body.reason, 600);
    try {
      if (role === "usuario") {
        const record = await MedicalRecord.findOne({ owner: request.user._id });
        const doctorId = record && record.assignedDoctor ? record.assignedDoctor : null;
        const consulta = await Consulta.create({
          patient: request.user._id, doctor: doctorId, date: body.date, time: body.time,
          type, reason, status: "Pendiente", requestedBy: "paciente",
        });
        const message = `${request.user.name} solicitó una consulta el ${formatDate(body.date)} a las ${formatTime(body.time)}.`;
        if (doctorId) {
          await notify(doctorId, { type: "consulta", title: "Nueva solicitud de consulta", message, link: "/consultas" });
        } else {
          await notifyRoles(["administrador", "superusuario"], {
            type: "consulta",
            title: "Solicitud de consulta sin nutriólogo",
            message: `${message} Asígnale un nutriólogo para que pueda atenderla.`,
            link: "/expediente-medico",
          });
        }
        const saved = await populateConsulta(Consulta.findById(consulta._id));
        return response.status(201).json({ consulta: publicConsulta(saved) });
      }

      if (!(await isMyPatient(request.user._id, body.patientId))) {
        return response.status(400).json({ message: "Elige a uno de tus pacientes." });
      }
      if (await hasDoctorConflict(request.user._id, body.date, body.time)) {
        return response.status(409).json({ message: "Ya tienes una consulta en ese día y horario." });
      }
      const consulta = await Consulta.create({
        patient: body.patientId, doctor: request.user._id, date: body.date, time: body.time,
        type, reason, status: "Confirmada", requestedBy: "medico",
      });
      await notify(body.patientId, {
        type: "consulta",
        title: "Tu nutriólogo programó una consulta",
        message: `${request.user.name} agendó tu consulta el ${formatDate(body.date)} a las ${formatTime(body.time)}.`,
        link: "/consultas",
      });
      const saved = await populateConsulta(Consulta.findById(consulta._id));
      return response.status(201).json({ consulta: publicConsulta(saved) });
    } catch (error) {
      return next(error);
    }
  });

  app.patch("/api/consultas/:id", ...auth, async (request, response, next) => {
    if (!mongoose.isValidObjectId(request.params.id)) {
      return response.status(400).json({ message: "Selecciona una consulta válida." });
    }
    const { role, _id: userId } = request.user;
    const body = request.body || {};
    try {
      const consulta = await populateConsulta(Consulta.findById(request.params.id));
      if (!consulta) return response.status(404).json({ message: "No se encontró la consulta." });

      if (role === "usuario") {
        if (idOf(consulta.patient) !== userId.toString()) {
          return response.status(404).json({ message: "No se encontró la consulta." });
        }
        if (body.status !== "Cancelada" || !["Pendiente", "Confirmada"].includes(consulta.status)) {
          return response.status(403).json({ message: "Solo puedes cancelar una consulta pendiente o confirmada." });
        }
        consulta.status = "Cancelada";
        await consulta.save();
        if (consulta.doctor) {
          await notify(consulta.doctor, {
            type: "consulta",
            title: "Consulta cancelada por el paciente",
            message: `${request.user.name} canceló su consulta del ${formatDate(consulta.date)} a las ${formatTime(consulta.time)}.`,
            link: "/consultas",
          });
        }
        return response.json({ consulta: publicConsulta(consulta) });
      }

      if (role !== "medico" || !consulta.doctor || idOf(consulta.doctor) !== userId.toString()) {
        return response.status(404).json({ message: "No se encontró la consulta." });
      }
      if (["Completada", "Cancelada"].includes(consulta.status)) {
        return response.status(409).json({ message: "Esta consulta ya está cerrada." });
      }

      const patientId = idOf(consulta.patient);
      const wantsReschedule = (body.date !== undefined || body.time !== undefined)
        && ((body.date || consulta.date) !== consulta.date || (body.time || consulta.time) !== consulta.time);
      if (body.type !== undefined) consulta.type = cleanText(body.type, 80) || consulta.type;
      if (body.reason !== undefined) consulta.reason = cleanText(body.reason, 600);

      if (wantsReschedule) {
        const date = body.date || consulta.date;
        const time = body.time || consulta.time;
        if (!isValidDate(date) || !TIME_RE.test(time)) {
          return response.status(400).json({ message: "Elige una fecha y una hora válidas." });
        }
        if (date < todayString(-1)) return response.status(400).json({ message: "La fecha no puede estar en el pasado." });
        if (await hasDoctorConflict(userId, date, time, consulta._id)) {
          return response.status(409).json({ message: "Ya tienes una consulta en ese día y horario." });
        }
        consulta.rescheduledFrom = { date: consulta.date, time: consulta.time };
        consulta.date = date;
        consulta.time = time;
        consulta.status = "Confirmada";
        await consulta.save();
        await notify(patientId, {
          type: "consulta",
          title: "Tu consulta fue reprogramada",
          message: `${request.user.name} cambió tu consulta al ${formatDate(date)} a las ${formatTime(time)}.`,
          link: "/consultas",
        });
        return response.json({ consulta: publicConsulta(consulta) });
      }

      const nextStatus = body.status;
      if (nextStatus === "Confirmada" && consulta.status === "Pendiente") {
        if (await Consulta.exists({
          _id: { $ne: consulta._id }, doctor: userId, date: consulta.date, time: consulta.time, status: "Confirmada",
        })) {
          return response.status(409).json({ message: "Ya tienes una consulta confirmada en ese horario. Reprograma esta cita." });
        }
        consulta.status = "Confirmada";
        await consulta.save();
        await notify(patientId, {
          type: "consulta",
          title: "Consulta confirmada",
          message: `${request.user.name} confirmó tu consulta del ${formatDate(consulta.date)} a las ${formatTime(consulta.time)}.`,
          link: "/consultas",
        });
      } else if (nextStatus === "Completada" && consulta.status === "Confirmada") {
        consulta.status = "Completada";
        await consulta.save();
        await Movimiento.updateOne(
          { consulta: consulta._id },
          {
            $setOnInsert: {
              date: todayString(), concept: `Consulta: ${consulta.type}`, person: consulta.patient.name,
              type: "Consulta", amount: CONSULTA_PRICE, status: "Pendiente", consulta: consulta._id,
            },
          },
          { upsert: true },
        );
        await notify(patientId, {
          type: "consulta",
          title: "Consulta completada",
          message: `Tu consulta del ${formatDate(consulta.date)} fue marcada como completada.`,
          link: "/consultas",
        });
      } else if (nextStatus === "Cancelada") {
        consulta.status = "Cancelada";
        await consulta.save();
        await notify(patientId, {
          type: "consulta",
          title: "Consulta cancelada",
          message: `${request.user.name} canceló tu consulta del ${formatDate(consulta.date)} a las ${formatTime(consulta.time)}.`,
          link: "/consultas",
        });
      } else if (nextStatus !== undefined) {
        return response.status(400).json({ message: "Ese cambio de estado no es válido para esta consulta." });
      } else {
        await consulta.save();
      }
      return response.json({ consulta: publicConsulta(consulta) });
    } catch (error) {
      return next(error);
    }
  });

  // ---------------------------------------------------------------- Planes nutricionales
  const populatePlan = (query) => query.populate("patient", "name email").populate("doctor", "name email");

  app.get("/api/planes", ...auth, async (request, response, next) => {
    try {
      const { role, _id } = request.user;
      const filter = role === "usuario" ? { patient: _id } : role === "medico" ? { doctor: _id } : {};
      const plans = await populatePlan(PlanNutricional.find(filter).sort({ createdAt: -1 }).limit(500));
      return response.json({ plans: plans.map(publicPlan) });
    } catch (error) {
      return next(error);
    }
  });

  function readPlanFields(body, current = {}) {
    const fields = {};
    if (body.name !== undefined) {
      fields.name = cleanText(body.name, 120);
      if (!fields.name) return { error: "Escribe el nombre del plan." };
    }
    if (body.goal !== undefined) fields.goal = cleanText(body.goal, 60) || "Mantenimiento";
    if (body.meals !== undefined) fields.meals = cleanText(body.meals, 400);
    if (body.notes !== undefined) fields.notes = cleanText(body.notes, 600);
    if (body.calories !== undefined) {
      fields.calories = numberInRange(body.calories, 800, 6000);
      if (fields.calories === null) return { error: "Las calorías deben estar entre 800 y 6000." };
    }
    for (const macro of ["carbs", "protein", "fat"]) {
      if (body[macro] !== undefined) {
        fields[macro] = numberInRange(body[macro], 0, 100);
        if (fields[macro] === null) return { error: "Cada macronutriente debe estar entre 0% y 100%." };
      }
    }
    if (["carbs", "protein", "fat"].some((macro) => body[macro] !== undefined)) {
      const sum = ["carbs", "protein", "fat"].reduce(
        (total, macro) => total + (fields[macro] ?? current[macro] ?? 0), 0,
      );
      if (Math.round(sum) !== 100) return { error: "Carbohidratos, proteínas y grasas deben sumar 100%." };
    }
    if (body.adherence !== undefined) {
      fields.adherence = numberInRange(body.adherence, 0, 100);
      if (fields.adherence === null) return { error: "La adherencia debe estar entre 0% y 100%." };
    }
    if (body.status !== undefined) {
      if (!["Activo", "En ajuste", "Finalizado"].includes(body.status)) return { error: "Estado de plan no válido." };
      fields.status = body.status;
    }
    if (body.harrisBenedict !== undefined) {
      if (body.harrisBenedict === null) {
        fields.harrisBenedict = null;
      } else {
        const input = body.harrisBenedict;
        const weight = numberInRange(input.weight, 20, 400);
        const height = numberInRange(input.height, 90, 250);
        const age = numberInRange(input.age, 1, 120);
        if (!["hombre", "mujer"].includes(input.sex) || weight === null || height === null || age === null) {
          return { error: "Revisa los datos de la fórmula de Harris-Benedict (sexo, peso en kg, altura en cm y edad)." };
        }
        // El gasto basal siempre lo calcula el servidor con la fórmula
        fields.harrisBenedict = { sex: input.sex, weight, height, age, geb: Math.round(calculateGeb({ sex: input.sex, weight, height, age }) * 10) / 10 };
      }
    }
    for (const dateField of ["startDate", "endDate"]) {
      if (body[dateField] !== undefined) {
        if (!isValidDate(body[dateField])) return { error: "Revisa las fechas del plan." };
        fields[dateField] = body[dateField];
      }
    }
    const start = fields.startDate || current.startDate;
    const end = fields.endDate || current.endDate;
    if (start && end && end < start) return { error: "La fecha final no puede ser anterior a la inicial." };
    return { fields };
  }

  app.post("/api/planes", ...auth, async (request, response, next) => {
    if (request.user.role !== "medico") {
      return response.status(403).json({ message: "Solo el nutriólogo puede asignar planes nutricionales." });
    }
    const body = request.body || {};
    try {
      if (!(await isMyPatient(request.user._id, body.patientId))) {
        return response.status(400).json({ message: "Elige a uno de tus pacientes." });
      }
      const defaults = {
        goal: "Mantenimiento", calories: 2000, carbs: 45, protein: 30, fat: 25,
        startDate: todayString(), endDate: todayString(30),
      };
      const { fields, error } = readPlanFields({ ...defaults, ...body, name: body.name }, {});
      if (error) return response.status(400).json({ message: error });
      if (!fields.name) return response.status(400).json({ message: "Escribe el nombre del plan." });
      const plan = await PlanNutricional.create({
        ...fields, patient: body.patientId, doctor: request.user._id, adherence: fields.adherence ?? 0,
      });
      await Movimiento.updateOne(
        { plan: plan._id },
        {
          $setOnInsert: {
            date: todayString(), concept: `Plan: ${plan.name}`, person: "", type: "Plan",
            amount: PLAN_PRICE, status: "Pendiente", plan: plan._id,
          },
        },
        { upsert: true },
      );
      await notify(body.patientId, {
        type: "plan",
        title: "Tienes un nuevo plan nutricional",
        message: `${request.user.name} te asignó el plan “${plan.name}” (${plan.goal}).`,
        link: "/planes-nutricionales",
      });
      const saved = await populatePlan(PlanNutricional.findById(plan._id));
      await Movimiento.updateOne({ plan: plan._id }, { $set: { person: saved.patient.name } });
      return response.status(201).json({ plan: publicPlan(saved) });
    } catch (error) {
      return next(error);
    }
  });

  app.patch("/api/planes/:id", ...auth, async (request, response, next) => {
    if (!mongoose.isValidObjectId(request.params.id)) {
      return response.status(400).json({ message: "Selecciona un plan válido." });
    }
    try {
      const plan = await PlanNutricional.findOne({ _id: request.params.id, doctor: request.user._id });
      if (request.user.role !== "medico" || !plan) {
        return response.status(404).json({ message: "No se encontró el plan." });
      }
      const { fields, error } = readPlanFields(request.body || {}, plan);
      if (error) return response.status(400).json({ message: error });
      plan.set(fields);
      await plan.save();
      await notify(plan.patient, {
        type: "plan",
        title: "Tu plan nutricional se actualizó",
        message: `${request.user.name} actualizó tu plan “${plan.name}”.`,
        link: "/planes-nutricionales",
      });
      const saved = await populatePlan(PlanNutricional.findById(plan._id));
      return response.json({ plan: publicPlan(saved) });
    } catch (err) {
      return next(err);
    }
  });

  app.delete("/api/planes/:id", ...auth, async (request, response, next) => {
    if (!mongoose.isValidObjectId(request.params.id)) {
      return response.status(400).json({ message: "Selecciona un plan válido." });
    }
    try {
      const plan = request.user.role === "medico"
        ? await PlanNutricional.findOneAndDelete({ _id: request.params.id, doctor: request.user._id })
        : null;
      if (!plan) return response.status(404).json({ message: "No se encontró el plan." });
      await notify(plan.patient, {
        type: "plan", title: "Tu plan nutricional fue retirado",
        message: `${request.user.name} retiró el plan “${plan.name}”.`, link: "/planes-nutricionales",
      });
      return response.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  // ---------------------------------------------------------------- Alimentos
  app.get("/api/alimentos", ...auth, async (request, response, next) => {
    try {
      await ensureFoodCatalog();
      const { role, _id } = request.user;
      if (role === "usuario") {
        const assignments = await AsignacionAlimento.find({ patient: _id })
          .populate("food").populate("doctor", "name").sort({ createdAt: -1 });
        return response.json({
          foods: assignments.filter((item) => item.food).map((item) => publicFood(item.food, {
            note: item.note, assignedBy: item.doctor ? item.doctor.name : "", assignedAt: item.createdAt,
          })),
        });
      }
      const foods = await Alimento.find().sort({ name: 1 });
      let assignedMap = new Map();
      if (role === "medico") {
        const assignments = await AsignacionAlimento.find({ doctor: _id }).populate("patient", "name");
        assignedMap = assignments.reduce((map, item) => {
          if (!item.patient) return map;
          const key = item.food.toString();
          map.set(key, [...(map.get(key) || []), { id: idOf(item.patient), name: item.patient.name, note: item.note }]);
          return map;
        }, new Map());
      }
      return response.json({
        foods: foods.map((food) => publicFood(food, { assignedTo: assignedMap.get(food._id.toString()) || [] })),
      });
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/alimentos", ...auth, async (request, response, next) => {
    if (!["medico", "administrador", "superusuario"].includes(request.user.role)) {
      return response.status(403).json({ message: "Solo el personal puede agregar alimentos al catálogo." });
    }
    const body = request.body || {};
    const name = cleanText(body.name, 120);
    if (!name) return response.status(400).json({ message: "Escribe el nombre del alimento." });
    const nutrients = {};
    for (const key of ["calories", "protein", "carbs", "fat", "fiber"]) {
      const value = body[key] === undefined || body[key] === "" ? 0 : numberInRange(body[key], 0, 5000);
      if (value === null) return response.status(400).json({ message: "Revisa los valores nutricionales." });
      nutrients[key] = value;
    }
    try {
      const food = await Alimento.create({
        name,
        category: cleanText(body.category, 60) || "Proteínas",
        portion: cleanText(body.portion, 40) || "100 g",
        glycemicIndex: cleanText(body.glycemicIndex, 20) || "Bajo",
        tags: (Array.isArray(body.tags) ? body.tags : [])
          .map((tag) => cleanText(tag, 30)).filter(Boolean).slice(0, 6),
        createdBy: request.user._id,
        ...nutrients,
      });
      return response.status(201).json({ food: publicFood(food, { assignedTo: [] }) });
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/alimentos/:id/asignar", ...auth, async (request, response, next) => {
    if (request.user.role !== "medico") {
      return response.status(403).json({ message: "Solo el nutriólogo puede asignar alimentos." });
    }
    const { patientId, note } = request.body || {};
    if (!mongoose.isValidObjectId(request.params.id)) {
      return response.status(400).json({ message: "Selecciona un alimento válido." });
    }
    try {
      const food = await Alimento.findById(request.params.id);
      if (!food) return response.status(404).json({ message: "No se encontró el alimento." });
      if (!(await isMyPatient(request.user._id, patientId))) {
        return response.status(400).json({ message: "Elige a uno de tus pacientes." });
      }
      const result = await AsignacionAlimento.updateOne(
        { food: food._id, patient: patientId },
        { $set: { doctor: request.user._id, note: cleanText(note, 240) } },
        { upsert: true },
      );
      if (result.upsertedCount) {
        await notify(patientId, {
          type: "alimento",
          title: "Tu nutriólogo te asignó un alimento",
          message: `${request.user.name} agregó “${food.name}” a tu catálogo de alimentos.`,
          link: "/alimentos",
        });
      }
      return response.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  app.delete("/api/alimentos/:id/asignar/:patientId", ...auth, async (request, response, next) => {
    if (request.user.role !== "medico") {
      return response.status(403).json({ message: "Solo el nutriólogo puede retirar alimentos." });
    }
    if (!mongoose.isValidObjectId(request.params.id) || !mongoose.isValidObjectId(request.params.patientId)) {
      return response.status(400).json({ message: "Selecciona un alimento y un paciente válidos." });
    }
    try {
      await AsignacionAlimento.deleteOne({
        food: request.params.id, patient: request.params.patientId, doctor: request.user._id,
      });
      return response.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  // ---------------------------------------------------------------- Finanzas (solo superusuario)
  app.get("/api/finanzas", ...auth, requireSuperuser, async (request, response, next) => {
    try {
      const movements = await Movimiento.find().sort({ date: -1, createdAt: -1 }).limit(100);
      const now = new Date();
      const months = Array.from({ length: 6 }, (_, index) => {
        const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (5 - index), 1));
        return { key: date.toISOString().slice(0, 7), label: MONTH_LABELS[date.getUTCMonth()], amount: 0 };
      });
      const paid = await Movimiento.find({ status: "Pagado", date: { $gte: `${months[0].key}-01` } }).select("date amount");
      for (const item of paid) {
        const month = months.find(({ key }) => key === item.date.slice(0, 7));
        if (month) month.amount += item.amount;
      }
      const [totals] = await Movimiento.aggregate([
        { $group: {
          _id: null,
          collected: { $sum: { $cond: [{ $eq: ["$status", "Pagado"] }, "$amount", 0] } },
          pending: { $sum: { $cond: [{ $eq: ["$status", "Pendiente"] }, "$amount", 0] } },
          count: { $sum: 1 },
        } },
      ]);
      return response.json({
        movements: movements.map(publicMovimiento),
        monthly: months,
        totals: {
          monthIncome: months[months.length - 1].amount,
          collected: totals ? totals.collected : 0,
          pending: totals ? totals.pending : 0,
          count: totals ? totals.count : 0,
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/finanzas", ...auth, requireSuperuser, async (request, response, next) => {
    const body = request.body || {};
    const concept = cleanText(body.concept, 160);
    const amount = numberInRange(body.amount, 0.01, 10000000);
    const date = body.date || todayString();
    if (!concept || amount === null || !isValidDate(date)) {
      return response.status(400).json({ message: "Escribe un concepto, un monto y una fecha válidos." });
    }
    try {
      const movimiento = await Movimiento.create({
        date, concept, amount,
        person: cleanText(body.person, 80),
        type: ["Consulta", "Plan", "Otro"].includes(body.type) ? body.type : "Otro",
        status: body.status === "Pagado" ? "Pagado" : "Pendiente",
        createdBy: request.user._id,
      });
      return response.status(201).json({ movement: publicMovimiento(movimiento) });
    } catch (error) {
      return next(error);
    }
  });

  app.patch("/api/finanzas/:id", ...auth, requireSuperuser, async (request, response, next) => {
    if (!mongoose.isValidObjectId(request.params.id)) {
      return response.status(400).json({ message: "Selecciona un movimiento válido." });
    }
    const body = request.body || {};
    try {
      const movimiento = await Movimiento.findById(request.params.id);
      if (!movimiento) return response.status(404).json({ message: "No se encontró el movimiento." });
      if (body.status !== undefined) {
        if (!["Pagado", "Pendiente"].includes(body.status)) {
          return response.status(400).json({ message: "Estado no válido." });
        }
        movimiento.status = body.status;
      }
      if (body.amount !== undefined) {
        const amount = numberInRange(body.amount, 0.01, 10000000);
        if (amount === null) return response.status(400).json({ message: "Monto no válido." });
        movimiento.amount = amount;
      }
      await movimiento.save();
      return response.json({ movement: publicMovimiento(movimiento) });
    } catch (error) {
      return next(error);
    }
  });

  // ---------------------------------------------------------------- Reportes
  app.get("/api/reportes/resumen", ...auth, requireAccountManager, async (request, response, next) => {
    try {
      const [roleCounts, consultaCounts, plansActive] = await Promise.all([
        User.aggregate([{ $group: { _id: "$role", total: { $sum: 1 } } }]),
        Consulta.aggregate([{ $group: { _id: "$status", total: { $sum: 1 } } }]),
        PlanNutricional.countDocuments({ status: { $ne: "Finalizado" } }),
      ]);
      const byRole = Object.fromEntries(roleCounts.map((item) => [item._id, item.total]));
      const patientIds = (await User.find({ role: "usuario" }).select("_id")).map((user) => user._id);
      const [records, completed, assigned] = await Promise.all([
        MedicalRecord.countDocuments({ owner: { $in: patientIds } }),
        MedicalRecord.countDocuments({ owner: { $in: patientIds }, completedAt: { $ne: null } }),
        MedicalRecord.countDocuments({ owner: { $in: patientIds }, assignedDoctor: { $ne: null } }),
      ]);
      return response.json({
        accounts: {
          administrators: byRole.administrador || 0,
          doctors: byRole.medico || 0,
          users: byRole.usuario || 0,
          total: (byRole.administrador || 0) + (byRole.medico || 0) + (byRole.usuario || 0),
        },
        records: { total: records, completed, assigned },
        consultas: Object.fromEntries(consultaCounts.map((item) => [item._id, item.total])),
        activePlans: plansActive,
      });
    } catch (error) {
      return next(error);
    }
  });
}

module.exports = { registerClinicalRoutes, ensureFoodCatalog, calculateGeb };
