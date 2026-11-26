const mongoose = require("mongoose");

const consultaSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  // Nutriólogo a cargo. Es null cuando el paciente aún no tiene nutriólogo asignado.
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  time: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
  type: { type: String, trim: true, maxlength: 80, default: "Seguimiento nutricional" },
  reason: { type: String, trim: true, maxlength: 600, default: "" },
  status: {
    type: String,
    enum: ["Pendiente", "Confirmada", "Completada", "Cancelada"],
    default: "Pendiente",
  },
  requestedBy: { type: String, enum: ["paciente", "medico"], default: "paciente" },
  rescheduledFrom: {
    type: new mongoose.Schema({ date: String, time: String }, { _id: false }),
    default: null,
  },
}, { timestamps: true, collection: "consultas" });

consultaSchema.index({ doctor: 1, date: 1, time: 1 });

module.exports = mongoose.models.Consulta || mongoose.model("Consulta", consultaSchema);
