const mongoose = require("mongoose");
const Notificacion = require("../models/Notificacion");
const User = require("../models/User");

function toIdString(value) {
  if (!value) return null;
  const id = value._id ? value._id : value;
  return mongoose.isValidObjectId(id) ? id.toString() : null;
}

// Crea una notificación para cada destinatario. Nunca rompe la petición que la originó.
async function notify(recipients, { type = "general", title, message = "", link = "" }, { exclude } = {}) {
  try {
    const excluded = toIdString(exclude);
    const ids = [...new Set((Array.isArray(recipients) ? recipients : [recipients])
      .map(toIdString).filter((id) => id && id !== excluded))];
    if (ids.length === 0) return;
    await Notificacion.insertMany(ids.map((recipient) => ({ recipient, type, title, message, link })));
  } catch (error) {
    console.error("No se pudo crear la notificación:", error.message);
  }
}

// Notifica a todas las cuentas activas de ciertos roles (por ejemplo, administradores y superusuario)
async function notifyRoles(roles, payload, options = {}) {
  try {
    const users = await User.find({ role: { $in: roles }, isActive: { $ne: false } }).select("_id");
    await notify(users.map((user) => user._id), payload, options);
  } catch (error) {
    console.error("No se pudo notificar a los roles:", error.message);
  }
}

module.exports = { notify, notifyRoles };
