const mongoose = require("mongoose");

const measurementSchema = new mongoose.Schema({
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  weight: { type: Number, required: true, min: 20, max: 400 },
}, { _id: false });

const indicatorSchema = new mongoose.Schema({
  value: { type: Number, required: true, min: 0 },
  target: { type: Number, required: true, min: 0 },
}, { _id: false });

const progressSchema = new mongoose.Schema({
  weightHistory: { type: [measurementSchema], default: [] },
  heightCm: { type: Number, min: 100, max: 250, default: null },
  targetWeight: { type: Number, min: 20, max: 400, default: null },
  indicators: {
    hydration: { type: indicatorSchema, default: undefined },
    protein: { type: indicatorSchema, default: undefined },
    fiber: { type: indicatorSchema, default: undefined },
    activity: { type: indicatorSchema, default: undefined },
    sleep: { type: indicatorSchema, default: undefined },
    adherence: { type: indicatorSchema, default: undefined },
  },
}, { _id: false });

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
  progress: { type: progressSchema, default: () => ({}) },
  completedAt: { type: Date, default: null },
}, { timestamps: true });

// Al guardar un expediente se actualiza el paciente (folio y nutriólogo asignado)
medicalRecordSchema.post("save", (doc) => require("../services/pacientes").syncPaciente(doc.owner));
medicalRecordSchema.post("findOneAndDelete", (doc) => {
  if (doc) require("../services/pacientes").syncPaciente(doc.owner);
});

module.exports = mongoose.models.MedicalRecord
  || mongoose.model("MedicalRecord", medicalRecordSchema);
