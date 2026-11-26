const mongoose = require("mongoose");

// Un alimento del catálogo que el nutriólogo le asigna a un paciente concreto
const asignacionSchema = new mongoose.Schema({
  food: { type: mongoose.Schema.Types.ObjectId, ref: "Alimento", required: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  note: { type: String, trim: true, maxlength: 240, default: "" },
}, { timestamps: true, collection: "alimentos_asignados" });

asignacionSchema.index({ food: 1, patient: 1 }, { unique: true });

module.exports = mongoose.models.AsignacionAlimento
  || mongoose.model("AsignacionAlimento", asignacionSchema);
