const mongoose = require("mongoose");

const notificacionSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  type: { type: String, trim: true, maxlength: 40, default: "general" },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  message: { type: String, trim: true, maxlength: 400, default: "" },
  link: { type: String, trim: true, maxlength: 120, default: "" },
  readAt: { type: Date, default: null },
}, { timestamps: true, collection: "notificaciones" });

notificacionSchema.index({ recipient: 1, createdAt: -1 });

module.exports = mongoose.models.Notificacion || mongoose.model("Notificacion", notificacionSchema);
