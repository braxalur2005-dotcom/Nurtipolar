const mongoose = require("mongoose");

// Colección SOLO de pacientes (cuentas con rol "usuario"). Se mantiene sola a partir de
// users, medicalrecords y solicitudes (ver services/pacientes.js); no se edita a mano.
const pacienteSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  phone: { type: String, trim: true, default: "" },
  folio: { type: String, trim: true, default: "" },
  expediente: { type: mongoose.Schema.Types.ObjectId, ref: "MedicalRecord", default: null },
  medicoAsignado: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  // pendiente = esperando que administración apruebe su solicitud; bloqueado = cuenta bloqueada
  estado: { type: String, enum: ["pendiente", "activo", "bloqueado"], default: "activo", index: true },
  // registro = se registró solo; alta_medico = un nutriólogo pidió su alta; alta_directa = lo abrió un nutriólogo
  origen: { type: String, enum: ["registro", "alta_medico", "alta_directa"], default: "alta_directa" },
  solicitud: { type: mongoose.Schema.Types.ObjectId, ref: "Solicitud", default: null },
  registradoEl: { type: Date },
}, { timestamps: true, collection: "pacientes" });

module.exports = mongoose.models.Paciente || mongoose.model("Paciente", pacienteSchema);
