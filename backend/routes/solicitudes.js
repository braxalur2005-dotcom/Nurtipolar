// Solicitudes de alta de pacientes: vinculan al paciente, al nutriólogo y a administración.
const mongoose = require("mongoose");
const User = require("../models/User");
const MedicalRecord = require("../models/MedicalRecord");
const Solicitud = require("../models/Solicitud");
const Consulta = require("../models/Consulta");
const { notify, notifyRoles } = require("../services/notify");
const { sendMail } = require("../services/mailer");
const { syncPaciente } = require("../services/pacientes");

const idOf = (value) => (value ? (value._id || value).toString() : null);
const brief = (user) => (user && user.name ? { id: idOf(user), name: user.name, email: user.email || "" } : null);

function publicSolicitud(item) {
  return {
    id: item._id.toString(),
    type: item.type,
    status: item.status,
    applicant: { name: item.applicant.name, email: item.applicant.email, phone: item.applicant.phone || "" },
    requestedBy: brief(item.requestedBy),
    doctor: brief(item.doctor),
    requestedDoctor: brief(item.requestedDoctor),
    completedBy: brief(item.completedBy),
    completedAt: item.completedAt,
    notes: item.notes,
    createdAt: item.createdAt,
  };
}

function registerSolicitudesRoutes(app, deps) {
  const {
    requireAuthenticatedUser, requirePasswordChanged, requireAccountManager,
    getOrCreateMedicalRecord, hashPassword, TEMPORARY_PASSWORD,
  } = deps;
  const auth = [requireAuthenticatedUser, requirePasswordChanged];
  const populate = (query) => query
    .populate("requestedBy", "name email")
    .populate("doctor", "name email")
    .populate("requestedDoctor", "name email")
    .populate("completedBy", "name email");

  app.get("/api/solicitudes", ...auth, async (request, response, next) => {
    try {
      const { role, _id } = request.user;
      let filter;
      if (role === "administrador" || role === "superusuario") filter = {};
      else if (role === "medico") filter = { $or: [{ requestedBy: _id }, { doctor: _id }, { requestedDoctor: _id }] };
      else if (role === "usuario") filter = { user: _id };
      else return response.status(403).json({ message: "Tu rol no tiene acceso a las solicitudes." });
      const items = await populate(Solicitud.find(filter).sort({ status: -1, createdAt: -1 }).limit(300));
      return response.json({ solicitudes: items.map(publicSolicitud) });
    } catch (error) {
      return next(error);
    }
  });

  // Nutriólogos solicitan altas o reasignaciones; pacientes solicitan su reasignación.
  app.post("/api/solicitudes", ...auth, async (request, response, next) => {
    const body = request.body || {};
    if (body.type === "reasignacion") {
      if (!["medico", "usuario"].includes(request.user.role)) {
        return response.status(403).json({ message: "Solo un paciente o nutriólogo puede solicitar una reasignación." });
      }
      const patientId = request.user.role === "usuario" ? request.user._id : body.patientId;
      const requestedDoctorId = typeof body.doctorId === "string" ? body.doctorId : "";
      const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 600) : "";
      if (!mongoose.isValidObjectId(patientId) || !mongoose.isValidObjectId(requestedDoctorId)) {
        return response.status(400).json({ message: "Selecciona un paciente y un nutriólogo válidos." });
      }
      try {
        const patient = await User.findOne({ _id: patientId, role: "usuario" }).select("name email phone");
        if (!patient) {
          return response.status(404).json({ message: "No se encontró la cuenta del paciente." });
        }
        let record = await MedicalRecord.findOne({ owner: patient._id });
        if (!record && request.user.role === "usuario") {
          record = await getOrCreateMedicalRecord(patient._id);
        }
        if (!record) {
          return response.status(404).json({ message: "No se encontró el expediente del paciente." });
        }
        if (request.user.role === "medico" && (!record.assignedDoctor || record.assignedDoctor.toString() !== request.user._id.toString())) {
          return response.status(403).json({ message: "Solo puedes solicitar la reasignación de tus propios pacientes." });
        }
        if (request.user.role === "usuario" && patient._id.toString() !== request.user._id.toString()) {
          return response.status(403).json({ message: "Solo puedes solicitar tu propia reasignación." });
        }
        const targetDoctor = await User.findOne({
          _id: requestedDoctorId,
          role: "medico",
          isActive: { $ne: false },
        }).select("name");
        if (!targetDoctor) {
          return response.status(400).json({ message: "El nutriólogo seleccionado no está disponible." });
        }
        if (record.assignedDoctor && record.assignedDoctor.toString() === targetDoctor._id.toString()) {
          return response.status(400).json({ message: "Selecciona un nutriólogo distinto al actual." });
        }
        if (await Solicitud.exists({ type: "reasignacion", user: patient._id, status: "Pendiente" })) {
          return response.status(409).json({ message: "Ya existe una solicitud de reasignación pendiente para este paciente." });
        }
        const item = await Solicitud.create({
          type: "reasignacion",
          applicant: { name: patient.name, email: patient.email, phone: patient.phone || "" },
          user: patient._id,
          requestedBy: request.user._id,
          doctor: record.assignedDoctor || null,
          requestedDoctor: targetDoctor._id,
          notes,
        });
        await notifyRoles(["administrador", "superusuario"], {
          type: "solicitud",
          title: "Solicitud de reasignación de paciente",
          message: `${request.user.name} solicita reasignar a ${patient.name} con ${targetDoctor.name}.`,
          link: "/solicitudes",
        });
        if (request.user.role === "usuario" && record.assignedDoctor) {
          await notify(record.assignedDoctor, {
            type: "solicitud",
            title: "Tu paciente solicitó una reasignación",
            message: `${patient.name} pidió cambiar de nutriólogo.`,
            link: "/solicitudes",
          });
        }
        return response.status(201).json({ solicitud: publicSolicitud(await populate(Solicitud.findById(item._id))) });
      } catch (error) {
        return next(error);
      }
    }

    if (request.user.role !== "medico") {
      return response.status(403).json({ message: "Solo un nutriólogo puede solicitar el alta de un paciente." });
    }
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 600) : "";
    if (!name || name.length > 80 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (phone && !/^\d{10}$/.test(phone))) {
      return response.status(400).json({ message: "Revisa el nombre, el correo y el teléfono (10 dígitos) del paciente." });
    }
    try {
      if (await User.exists({ email })) {
        return response.status(409).json({ message: "Ya existe una cuenta con ese correo electrónico." });
      }
      if (await Solicitud.exists({ "applicant.email": email, status: "Pendiente" })) {
        return response.status(409).json({ message: "Ya hay una solicitud pendiente con ese correo." });
      }
      const item = await Solicitud.create({
        type: "alta_medico", applicant: { name, email, phone }, requestedBy: request.user._id, notes,
      });
      await notifyRoles(["administrador", "superusuario"], {
        type: "solicitud",
        title: "Un nutriólogo solicita dar de alta a un paciente",
        message: `${request.user.name} pidió agregar a ${name} (${email}).`,
        link: "/solicitudes",
      });
      return response.status(201).json({ solicitud: publicSolicitud(await populate(Solicitud.findById(item._id))) });
    } catch (error) {
      return next(error);
    }
  });

  // Administración completa la solicitud: activa o crea la cuenta y asigna al nutriólogo
  app.patch("/api/solicitudes/:id/complete", ...auth, requireAccountManager, async (request, response, next) => {
    if (!mongoose.isValidObjectId(request.params.id)) {
      return response.status(400).json({ message: "Selecciona una solicitud válida." });
    }
    try {
      const item = await Solicitud.findById(request.params.id);
      if (!item) return response.status(404).json({ message: "No se encontró la solicitud." });
      if (item.status === "Completada") return response.status(409).json({ message: "Esta solicitud ya está completada." });

      const doctorId = request.body && request.body.doctorId ? request.body.doctorId : idOf(item.requestedBy);
      const doctor = mongoose.isValidObjectId(doctorId)
        ? await User.findOne({ _id: doctorId, role: "medico", isActive: { $ne: false } })
        : null;
      if (!doctor) return response.status(400).json({ message: "Elige un nutriólogo activo para asignar al paciente." });

      if (item.type === "reasignacion") {
        const patient = item.user ? await User.findOne({ _id: item.user, role: "usuario" }) : null;
        const record = patient ? await MedicalRecord.findOne({ owner: patient._id }) : null;
        if (!patient || !record) return response.status(404).json({ message: "No se encontró la cuenta o el expediente del paciente." });
        if (idOf(record.assignedDoctor) !== idOf(item.doctor)) {
          return response.status(409).json({ message: "La asignación del paciente cambió. Revisa la solicitud antes de completarla." });
        }
        if (record.assignedDoctor && record.assignedDoctor.toString() === doctor._id.toString()) {
          return response.status(409).json({ message: "El paciente ya está asignado a este nutriólogo." });
        }
        const previousDoctorId = record.assignedDoctor;
        record.assignedDoctor = doctor._id;
        await record.save();
        await Consulta.updateMany(
          { patient: patient._id, doctor: previousDoctorId, status: { $in: ["Pendiente", "Confirmada"] } },
          { $set: { doctor: doctor._id } },
        );
        item.status = "Completada";
        item.doctor = doctor._id;
        item.completedBy = request.user._id;
        item.completedAt = new Date();
        await item.save();
        await syncPaciente(patient._id);
        await notify(patient._id, {
          type: "solicitud",
          title: "Tu nutriólogo fue reasignado",
          message: `Tu nuevo nutriólogo es ${doctor.name}.`,
          link: "/consultas",
        });
        await notify(doctor._id, {
          type: "solicitud",
          title: "Nuevo paciente asignado",
          message: `${request.user.name} completó la reasignación de ${patient.name}.`,
          link: "/pacientes",
        }, { exclude: request.user._id });
        if (previousDoctorId && idOf(previousDoctorId) !== doctor._id.toString()) {
          await notify(previousDoctorId, {
            type: "solicitud",
            title: "Paciente reasignado",
            message: `${patient.name} fue reasignado a otro nutriólogo.`,
            link: "/solicitudes",
          });
        }
        const saved = await populate(Solicitud.findById(item._id));
        return response.json({ solicitud: publicSolicitud(saved) });
      }

      let patient;
      let temporaryPassword = null;
      if (item.type === "registro") {
        patient = await User.findById(item.user);
        if (!patient) return response.status(404).json({ message: "La cuenta de esta solicitud ya no existe." });
        // Al aprobar un registro, la cuenta queda con la contraseña temporal y debe cambiarla al entrar
        const credentials = await hashPassword(TEMPORARY_PASSWORD);
        patient.passwordSalt = credentials.salt;
        patient.passwordHash = credentials.hash;
        patient.mustChangePassword = true;
        patient.accountStatus = "activa";
        await patient.save();
        temporaryPassword = TEMPORARY_PASSWORD;
      } else {
        if (await User.exists({ email: item.applicant.email })) {
          return response.status(409).json({ message: "Ya existe una cuenta con el correo de este paciente." });
        }
        const credentials = await hashPassword(TEMPORARY_PASSWORD);
        patient = await User.create({
          name: item.applicant.name,
          email: item.applicant.email,
          phone: item.applicant.phone,
          passwordSalt: credentials.salt,
          passwordHash: credentials.hash,
          mustChangePassword: true,
        });
        temporaryPassword = TEMPORARY_PASSWORD;
      }

      const record = await getOrCreateMedicalRecord(patient._id);
      record.assignedDoctor = doctor._id;
      await record.save();
      await Consulta.updateMany(
        { patient: patient._id, doctor: null, status: { $in: ["Pendiente", "Confirmada"] } },
        { $set: { doctor: doctor._id } },
      );

      item.status = "Completada";
      item.user = patient._id;
      item.doctor = doctor._id;
      item.completedBy = request.user._id;
      item.completedAt = new Date();
      await item.save();
      await syncPaciente(patient._id);

      await notify(patient._id, {
        type: "solicitud",
        title: "¡Tu cuenta fue aprobada!",
        message: `Tu nutriólogo asignado es ${doctor.name}. Entra con la contraseña temporal ${TEMPORARY_PASSWORD} y cámbiala.`,
        link: "/consultas",
      });
      await notify(doctor._id, {
        type: "solicitud",
        title: "Nuevo paciente asignado",
        message: `${request.user.name} completó la solicitud de ${patient.name} y te lo asignó.`,
        link: "/pacientes",
      }, { exclude: request.user._id });
      if (item.requestedBy && idOf(item.requestedBy) !== doctor._id.toString()) {
        await notify(item.requestedBy, {
          type: "solicitud",
          title: "Tu solicitud fue completada",
          message: `La cuenta de ${patient.name} ya fue creada.`,
          link: "/solicitudes",
        });
      }
      await sendMail({
        to: patient.email,
        subject: "Tu cuenta de Polar fue aprobada",
        text: temporaryPassword
          ? `Hola ${patient.name},\n\nTu cuenta fue creada y tu nutriólogo es ${doctor.name}.\nEntra con tu correo y la contraseña temporal ${temporaryPassword}; el sistema te pedirá cambiarla.\n\nPolar`
          : `Hola ${patient.name},\n\nTu solicitud fue aprobada y tu nutriólogo es ${doctor.name}.\nYa puedes iniciar sesión.\n\nPolar`,
      });

      const saved = await populate(Solicitud.findById(item._id));
      return response.json({ solicitud: publicSolicitud(saved), temporaryPassword });
    } catch (error) {
      if (error && error.code === 11000) {
        return response.status(409).json({ message: "Ya existe una cuenta con ese correo electrónico." });
      }
      return next(error);
    }
  });
}

module.exports = { registerSolicitudesRoutes };
