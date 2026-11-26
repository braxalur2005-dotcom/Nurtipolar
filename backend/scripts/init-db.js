// Crea (si hace falta) todas las colecciones de Polar en la base de datos de MONGO_URI
// y muestra un resumen. Uso:  npm run db:init
require("dotenv").config({ quiet: true });
const mongoose = require("mongoose");
const { initializeDatabase } = require("../services/database");

(async () => {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    console.error("Falta MONGO_URI en backend/.env");
    process.exit(1);
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  const { host, name } = mongoose.connection;
  console.log(`\nServidor: ${host}\nBase de datos: ${name}\n`);
  console.table(await initializeDatabase());
  console.log(`Listo. En Atlas: Cluster1 > Browse Collections > ${name}\n`);
  await mongoose.disconnect();
})().catch((error) => {
  console.error("No se pudo preparar la base de datos:", error.message);
  process.exit(1);
});
