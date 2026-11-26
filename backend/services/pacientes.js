// Mantiene la colección "pacientes" sincronizada con las cuentas de rol "usuario".
// Nunca interrumpe la petición que la originó: si algo falla solo deja un aviso en la consola.

function loadModels() {
  return {
    User: require("../models/User"),
    MedicalRecord: require("../models/MedicalRecord"),
    Paciente: require("../models/Paciente"),
    Solicitud: require("../models/Solicitud"),
  };
}

async function removePaciente(userId) {
  try {
    if (!userId) return;
    await loadModels().Paciente.deleteOne({ user: userId });
  } catch (error) {
    console.error("No se pudo quitar al paciente:", error.message);
  }
}

// Crea o actualiza el paciente de una cuenta; si la cuenta ya no es de un paciente, lo quita.
async function syncPaciente(userId) {
  try {
    if (!userId) return null;
    const { User, MedicalRecord, Paciente, Solicitud } = loadModels();
    const user = await User.findById(userId).select("name email phone role isActive loginLocked accountStatus createdAt");
    if (!user || user.role !== "usuario") {
      await Paciente.deleteOne({ user: userId });
      return null;
    }
    const [record, solicitud] = await Promise.all([
      MedicalRecord.findOne({ owner: user._id }).select("folio assignedDoctor"),
      Solicitud.findOne({ user: user._id }).sort({ createdAt: -1 }).select("type"),
    ]);
    let estado = "activo";
    if (user.accountStatus === "pendiente") estado = "pendiente";
    else if (user.isActive === false || user.loginLocked === true) estado = "bloqueado";
    return await Paciente.findOneAndUpdate(
      { user: user._id },
      {
        $set: {
          name: user.name,
          email: user.email,
          phone: user.phone || "",
          folio: record ? record.folio : "",
          expediente: record ? record._id : null,
          medicoAsignado: record && record.assignedDoctor ? record.assignedDoctor : null,
          estado,
          origen: solicitud ? solicitud.type : "alta_directa",
          solicitud: solicitud ? solicitud._id : null,
          registradoEl: user.createdAt,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  } catch (error) {
    console.error("No se pudo sincronizar al paciente:", error.message);
    return null;
  }
}

// Al arrancar: agrega a los pacientes que ya existían y quita registros que ya no corresponden
async function backfillPacientes() {
  const { User, Paciente } = loadModels();
  const patients = await User.find({ role: "usuario" }).select("_id");
  for (const patient of patients) await syncPaciente(patient._id);
  await Paciente.deleteMany({ user: { $nin: patients.map((patient) => patient._id) } });
}

module.exports = { syncPaciente, removePaciente, backfillPacientes };
