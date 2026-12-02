const { spawnSync } = require("node:child_process");
const path = require("node:path");

const target = process.argv[2];
const apiVariable = target === "desktop" ? "DESKTOP_API_URL" : "MOBILE_API_URL";
if (!["desktop", "mobile"].includes(target)) {
  console.error("Indica el destino: desktop o mobile.");
  process.exit(1);
}

const apiUrl = process.env[apiVariable];
if (!apiUrl) {
  console.error(`Define ${apiVariable} con la URL HTTPS del backend antes de compilar.`);
  process.exit(1);
}

let parsedApiUrl;
try {
  parsedApiUrl = new URL(apiUrl);
} catch {
  console.error(`${apiVariable} no contiene una URL válida.`);
  process.exit(1);
}
if (parsedApiUrl.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(parsedApiUrl.hostname)) {
  console.error(`${apiVariable} debe usar HTTPS para una URL pública.`);
  process.exit(1);
}

const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const result = spawnSync(npmCommand, ["run", "build"], {
  cwd: path.join(__dirname, "..", "frontend"),
  env: {
    ...process.env,
    PUBLIC_URL: ".",
    REACT_APP_API_URL: parsedApiUrl.origin,
    REACT_APP_ROUTER_BASENAME: "/",
  },
  stdio: "inherit",
  shell: process.platform === "win32",
});

if (result.error) {
  console.error(`No se pudo iniciar la compilación: ${result.error.message}`);
  process.exit(1);
}
process.exit(result.status === null ? 1 : result.status);
