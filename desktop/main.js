// Dietas Adriel · aplicación de escritorio (Windows)
// Carga la misma web (softwaredietasag.web.app) dentro de una ventana propia.
// - Con internet: usa siempre la versión más reciente de la web y guarda una copia.
// - Sin internet: abre la última copia guardada. Firestore guarda los cambios en el
//   equipo y los sube solos cuando vuelve la conexión.
const { app, BrowserWindow, protocol, net, shell, Menu } = require("electron");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const SITE = "https://softwaredietasag.web.app/";
const CACHE_HOSTS = new Set([
  "cdnjs.cloudflare.com",
  "cdn.jsdelivr.net",
  "raw.githubusercontent.com",
  "fonts.googleapis.com",
  "fonts.gstatic.com",
]);

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

if (!app.requestSingleInstanceLock()) app.quit();

const dataDir = () => app.getPath("userData");
const cdnDir = () => {
  const d = path.join(dataDir(), "cdn");
  fs.mkdirSync(d, { recursive: true });
  return d;
};

// Librerías externas (Firebase, PDF, tipografías): se guardan la primera vez y después funcionan sin internet.
function cacheable(u) {
  if (CACHE_HOSTS.has(u.hostname)) return true;
  return u.hostname === "www.gstatic.com" && u.pathname.startsWith("/firebasejs/");
}

async function cdnResponse(req) {
  const key = crypto.createHash("sha1").update(req.url).digest("hex");
  const file = path.join(cdnDir(), key);
  const metaFile = file + ".json";
  const make = (buf, type) =>
    new Response(buf, { headers: { "content-type": type || "application/octet-stream", "access-control-allow-origin": "*" } });
  if (fs.existsSync(file)) {
    let type = "";
    try { type = JSON.parse(fs.readFileSync(metaFile, "utf8")).type; } catch {}
    return make(fs.readFileSync(file), type);
  }
  try {
    const r = await net.fetch(req.url, { bypassCustomProtocolHandlers: true });
    if (r.ok) {
      const buf = Buffer.from(await r.arrayBuffer());
      const type = r.headers.get("content-type") || "";
      fs.writeFileSync(file, buf);
      fs.writeFileSync(metaFile, JSON.stringify({ type }));
      return make(buf, type);
    }
    return r;
  } catch {
    return new Response("Sin conexión", { status: 504 });
  }
}

const htmlResponse = (text) =>
  new Response(text, { headers: { "content-type": "text/html; charset=utf-8" } });

async function serveIndex() {
  const saved = path.join(dataDir(), "index-guardado.html");
  try {
    const r = await net.fetch(SITE + "index.html?v=" + Date.now(), {
      bypassCustomProtocolHandlers: true,
      signal: AbortSignal.timeout(5000),
    });
    if (r.ok) {
      const t = await r.text();
      if (t.includes("<html") && t.length > 50000) {
        fs.writeFileSync(saved, t);
        return htmlResponse(t);
      }
    }
  } catch {}
  if (fs.existsSync(saved)) return htmlResponse(fs.readFileSync(saved, "utf8"));
  return htmlResponse(fs.readFileSync(path.join(__dirname, "app", "index.html"), "utf8"));
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#f6f5f1",
    autoHideMenuBar: true,
    title: "Dietas Adriel",
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("app://") || url.startsWith("blob:") || url === "about:blank") {
      return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true } };
    }
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith("app://")) {
      e.preventDefault();
      if (/^https?:/.test(url)) shell.openExternal(url);
    }
  });
  win.loadURL("app://local/index.html");
}

app.whenReady().then(() => {
  protocol.handle("app", (req) => {
    const u = new URL(req.url);
    if (u.pathname === "/" || u.pathname === "/index.html") return serveIndex();
    return new Response("No encontrado", { status: 404 });
  });
  protocol.handle("https", (req) => {
    const u = new URL(req.url);
    if (cacheable(u)) return cdnResponse(req);
    return net.fetch(req, { bypassCustomProtocolHandlers: true });
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: "editMenu" }, { role: "viewMenu" }]));
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on("second-instance", () => {
  const w = BrowserWindow.getAllWindows()[0];
  if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
});
app.on("window-all-closed", () => app.quit());
