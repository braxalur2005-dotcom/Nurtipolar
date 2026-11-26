const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, trim: true, maxlength: 30, default: "" },
  avatar: { type: String, default: "" },
  professionalTitle: { type: String, trim: true, maxlength: 100, default: "" },
  specialty: { type: String, trim: true, maxlength: 100, default: "" },
  professionalLicense: { type: String, trim: true, maxlength: 50, default: "" },
  professionalBio: { type: String, trim: true, maxlength: 1200, default: "" },
  clinicAddress: { type: String, trim: true, maxlength: 240, default: "" },
  role: {
    type: String,
    enum: ["superusuario", "administrador", "medico", "usuario"],
    default: "usuario",
  },
  isActive: { type: Boolean, default: true },
  failedLoginAttempts: { type: Number, default: 0, min: 0 },
  loginLocked: { type: Boolean, default: false },
  // "pendiente" = se registró por su cuenta y administración aún no aprueba su solicitud
  accountStatus: { type: String, enum: ["activa", "pendiente"], default: "activa" },
  // Cuántas veces se ha bloqueado y desbloqueado la cuenta (por intentos fallidos o a mano)
  blockedCount: { type: Number, default: 0, min: 0 },
  unblockedCount: { type: Number, default: 0, min: 0 },
  mustChangePassword: { type: Boolean, default: false },
  passwordSalt: { type: String, required: true, select: false },
  passwordHash: { type: String, required: true, select: false },
}, { timestamps: true });

// Mantiene la colección "pacientes" al día cuando cambia una cuenta (ver services/pacientes.js)
userSchema.post("save", (doc) => {
  const pacientes = require("../services/pacientes");
  if (doc.role === "usuario") pacientes.syncPaciente(doc._id);
  else pacientes.removePaciente(doc._id);
});
userSchema.post("updateOne", function afterUpdate() {
  const id = this.getFilter()._id;
  if (id) require("../services/pacientes").syncPaciente(id);
});
userSchema.post("deleteOne", function afterDelete() {
  const id = this.getFilter()._id;
  if (id) require("../services/pacientes").removePaciente(id);
});

module.exports = mongoose.models.User || mongoose.model("User", userSchema);
