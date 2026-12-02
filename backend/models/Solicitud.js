const mongoose = require("mongoose");

// Solicitudes para dar de alta o reasignar a un paciente:
//  - "registro": la persona se registró sola y espera que administración la apruebe y le asigne nutriólogo.
//  - "alta_medico": un nutriólogo pide que se agregue la cuenta de uno de sus pacientes.
//  - "reasignacion": un paciente o nutriólogo solicita cambiar al nutriólogo tratante.
const solicitudSchema = new mongoose.Schema({
  type: { type: String, enum: ["registro", "alta_medico", "reasignacion"], required: true },
  status: { type: String, enum: ["Pendiente", "Completada"], default: "Pendiente" },
  applicant: {
    type: new mongoose.Schema({
      name: { type: String, required: true, trim: true, maxlength: 80 },
      email: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
      phone: { type: String, trim: true, maxlength: 10, default: "" },
    }, { _id: false }),
    required: true,
  },
  // Cuenta del paciente: ya existe en "registro"; se crea al completar una "alta_medico"
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  // Usuario o nutriólogo que inició la solicitud
  requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  // Nutriólogo que quedó a cargo del paciente al completar la solicitud
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  // Nutriólogo preferido en una solicitud de reasignación
  requestedDoctor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  notes: { type: String, trim: true, maxlength: 600, default: "" },
  completedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  completedAt: { type: Date, default: null },
}, { timestamps: true, collection: "solicitudes" });

solicitudSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.models.Solicitud || mongoose.model("Solicitud", solicitudSchema);
