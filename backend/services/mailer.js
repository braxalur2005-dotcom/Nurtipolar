// Envío de correos (opcional). Para activarlo:
//   1) npm install nodemailer
//   2) define en backend/.env: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS y SMTP_FROM
// Si no está configurado, la plataforma funciona igual: solo deja un aviso en la consola.

let transporter = null;

function getTransporter() {
  if (transporter !== null) return transporter;
  transporter = false;
  if (!process.env.SMTP_HOST) return transporter;
  try {
    // eslint-disable-next-line global-require, import/no-unresolved
    const nodemailer = require("nodemailer");
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  } catch (error) {
    console.warn("Correo desactivado: instala nodemailer (npm install nodemailer).");
  }
  return transporter;
}

async function sendMail({ to, subject, text }) {
  const mailer = getTransporter();
  if (!mailer) {
    console.log(`[correo sin enviar — SMTP no configurado] Para: ${to} | Asunto: ${subject}`);
    return false;
  }
  try {
    await mailer.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to, subject, text });
    return true;
  } catch (error) {
    console.error("No se pudo enviar el correo:", error.message);
    return false;
  }
}

module.exports = { sendMail };
