// Prepara la base de datos al arrancar: crea cada colección (aunque todavía esté vacía),
// sincroniza sus índices y carga el catálogo inicial de alimentos.
// Así todas las secciones de la plataforma aparecen ordenadas en MongoDB Atlas
// (Data Explorer > Cluster1 > Browse Collections > base de datos de la conexión; "test" si la URI no indica otra).

const User = require("../models/User");
const Paciente = require("../models/Paciente");
const MedicalRecord = require("../models/MedicalRecord");
const Solicitud = require("../models/Solicitud");
const Consulta = require("../models/Consulta");
const Notificacion = require("../models/Notificacion");
const PlanNutricional = require("../models/PlanNutricional");
const Alimento = require("../models/Alimento");
const AsignacionAlimento = require("../models/AsignacionAlimento");
const Movimiento = require("../models/Movimiento");
const { ensureFoodCatalog } = require("../routes/clinical");
const { backfillPacientes } = require("./pacientes");

// Orden = el mismo en que se documentan en backend/DATABASE.md
const COLLECTIONS = [
  { model: User, section: "Cuentas y roles (Usuarios, Perfil, Login)" },
  { model: Paciente, section: "Pacientes (solo cuentas de pacientes)" },
  { model: MedicalRecord, section: "Expediente médico" },
  { model: Solicitud, section: "Solicitudes de alta de pacientes" },
  { model: Consulta, section: "Consultas y Calendario" },
  { model: Notificacion, section: "Campanita de notificaciones" },
  { model: PlanNutricional, section: "Planes nutricionales" },
  { model: Alimento, section: "Catálogo de alimentos" },
  { model: AsignacionAlimento, section: "Alimentos asignados a cada paciente" },
  { model: Movimiento, section: "Finanzas" },
];

async function initializeDatabase() {
  for (const { model } of COLLECTIONS) {
    try {
      await model.createCollection();
    } catch (error) {
      // 48 = la colección ya existe: es lo normal a partir del segundo arranque
      if (error.code !== 48 && error.codeName !== "NamespaceExists") throw error;
    }
    await model.syncIndexes();
  }
  await ensureFoodCatalog();
  // Agrega a la colección pacientes a quienes ya existían como pacientes
  await backfillPacientes();

  const summary = [];
  for (const { model, section } of COLLECTIONS) {
    summary.push({
      colección: model.collection.collectionName,
      sección: section,
      documentos: await model.estimatedDocumentCount(),
    });
  }
  return summary;
}

module.exports = { initializeDatabase, COLLECTIONS };
