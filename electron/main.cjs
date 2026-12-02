const { app, BrowserWindow, dialog } = require("electron");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const DEV_URL = "http://localhost:3000/Nurtipolar/";
const APP_HOST = "127.0.0.1";
const APP_PORT = 43127;
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

let staticServer;
let mainWindow;

function serveBuild() {
  const buildDirectory = path.join(app.getAppPath(), "frontend", "build");
  const indexFile = path.join(buildDirectory, "index.html");
  if (!fs.existsSync(indexFile)) {
    throw new Error("No se encontró la versión compilada de frontend/build.");
  }

  staticServer = http.createServer((request, response) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url, `http://${APP_HOST}`).pathname);
    } catch {
      response.writeHead(400).end("Solicitud inválida.");
      return;
    }
    const root = path.resolve(buildDirectory);
    const requestedFile = path.resolve(root, `.${pathname}`);
    if (requestedFile !== root && !requestedFile.startsWith(`${root}${path.sep}`)) {
      response.writeHead(403).end("Acceso denegado.");
      return;
    }

    fs.stat(requestedFile, (statError, stats) => {
      const fileToServe = !statError && stats.isFile()
        ? requestedFile
        : path.extname(pathname) ? null : indexFile;
      if (!fileToServe) {
        response.writeHead(404).end("No se encontró el archivo.");
        return;
      }
      response.setHeader("Content-Type", MIME_TYPES[path.extname(fileToServe)] || "application/octet-stream");
      fs.createReadStream(fileToServe).pipe(response);
    });
  });

  return new Promise((resolve, reject) => {
    staticServer.once("error", reject);
    staticServer.listen(APP_PORT, APP_HOST, resolve);
  });
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 900,
    minHeight: 640,
    backgroundColor: "#00150f",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  if (!app.isPackaged && process.argv.includes("--dev")) {
    await mainWindow.loadURL(DEV_URL);
    mainWindow.webContents.openDevTools({ mode: "detach" });
    return;
  }
  await serveBuild();
  await mainWindow.loadURL(`http://${APP_HOST}:${APP_PORT}/`);
}

app.whenReady().then(() => createWindow()).catch((error) => {
  dialog.showErrorBox("No se pudo iniciar NutriPolar", error.message);
  app.quit();
});

app.on("before-quit", () => {
  if (staticServer) staticServer.close();
});

app.on("window-all-closed", () => {
  mainWindow = null;
  if (process.platform !== "darwin") app.quit();
});
