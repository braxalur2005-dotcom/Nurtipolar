const mongoose = require("mongoose");

const movimientoSchema = new mongoose.Schema({
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  concept: { type: String, required: true, trim: true, maxlength: 160 },
  person: { type: String, trim: true, maxlength: 80, default: "" },
  type: { type: String, enum: ["Consulta", "Plan", "Otro"], default: "Otro" },
  amount: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["Pagado", "Pendiente"], default: "Pendiente" },
  // Movimientos generados automáticamente por una consulta o plan (evita duplicados)
  consulta: { type: mongoose.Schema.Types.ObjectId, ref: "Consulta", default: null },
  plan: { type: mongoose.Schema.Types.ObjectId, ref: "PlanNutricional", default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
}, { timestamps: true, collection: "movimientos_financieros" });

movimientoSchema.index({ consulta: 1 }, { unique: true, partialFilterExpression: { consulta: { $type: "objectId" } } });
movimientoSchema.index({ plan: 1 }, { unique: true, partialFilterExpression: { plan: { $type: "objectId" } } });

module.exports = mongoose.models.Movimiento || mongoose.model("Movimiento", movimientoSchema);
