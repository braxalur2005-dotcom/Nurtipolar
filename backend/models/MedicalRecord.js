const mongoose = require("mongoose");

const medicalRecordSchema = new mongoose.Schema({
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    unique: true,
  },
  assignedDoctor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  folio: { type: String, required: true, unique: true },
  data: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  completedAt: { type: Date, default: null },
}, { timestamps: true });

// Al guardar un expediente se actualiza el paciente (folio y nutriólogo asignado)
medicalRecordSchema.post("save", (doc) => require("../services/pacientes").syncPaciente(doc.owner));
medicalRecordSchema.post("findOneAndDelete", (doc) => {
  if (doc) require("../services/pacientes").syncPaciente(doc.owner);
});

module.exports = mongoose.models.MedicalRecord
  || mongoose.model("MedicalRecord", medicalRecordSchema);
