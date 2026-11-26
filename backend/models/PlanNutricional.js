const mongoose = require("mongoose");

const planSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  goal: { type: String, trim: true, maxlength: 60, default: "Mantenimiento" },
  calories: { type: Number, min: 800, max: 6000, default: 2000 },
  // Distribución de macronutrientes en porcentaje (suman 100)
  carbs: { type: Number, min: 0, max: 100, default: 45 },
  protein: { type: Number, min: 0, max: 100, default: 30 },
  fat: { type: Number, min: 0, max: 100, default: 25 },
  meals: { type: String, trim: true, maxlength: 400, default: "" },
  notes: { type: String, trim: true, maxlength: 600, default: "" },
  status: { type: String, enum: ["Activo", "En ajuste", "Finalizado"], default: "Activo" },
  adherence: { type: Number, min: 0, max: 100, default: 0 },
  // Gasto energético basal (fórmula de Harris-Benedict revisada en 1984) con los datos usados
  harrisBenedict: {
    type: new mongoose.Schema({
      sex: { type: String, enum: ["hombre", "mujer"] },
      weight: Number, // kg
      height: Number, // cm
      age: Number, // años
      geb: Number, // kcal/día
    }, { _id: false }),
    default: null,
  },
  startDate: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
  endDate: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
}, { timestamps: true, collection: "planes_nutricionales" });

module.exports = mongoose.models.PlanNutricional || mongoose.model("PlanNutricional", planSchema);
