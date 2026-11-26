const mongoose = require("mongoose");

const alimentoSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  category: { type: String, trim: true, maxlength: 60, default: "Proteínas" },
  portion: { type: String, trim: true, maxlength: 40, default: "100 g" },
  calories: { type: Number, min: 0, default: 0 },
  protein: { type: Number, min: 0, default: 0 },
  carbs: { type: Number, min: 0, default: 0 },
  fat: { type: Number, min: 0, default: 0 },
  fiber: { type: Number, min: 0, default: 0 },
  glycemicIndex: { type: String, trim: true, maxlength: 20, default: "Bajo" },
  tags: { type: [String], default: [] },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
}, { timestamps: true, collection: "alimentos" });

module.exports = mongoose.models.Alimento || mongoose.model("Alimento", alimentoSchema);
