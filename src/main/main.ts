// Link-Suite Academy – Main-Prozess: Fenster, Lernstand, eigene Musik, CDJs. Aufbau wie dB Link (secureWindow, eine Instanz).
// Sicherheit: contextIsolation, sandbox, kein nodeIntegration, keine Navigation, kein window.open, schmale Preload-Brücke.
// Kein Internet, keine Telemetrie. EPL-2.0, Link-Suite.
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, session, shell, systemPreferences } from "electron";
import fs from "node:fs";
import path from "node:path";
import { sanitize, type Store } from "../core/progress";
import { trackFile, trackInfo, TRACKS } from "../core/tracks";
import { Library, findSticks } from "./library";
import { Live, now } from "./live";
import { detectLauncher } from "./suite/launcher-detect";

app.setName("Link-Suite Academy");
if (process.env.LINKACADEMY_DATA) app.setPath("userData", process.env.LINKACADEMY_DATA); // Tests: eigener Datenordner
const DEMO = process.argv.includes("--demo");
const DIST = path.join(__dirname, "..", "dist");
const FILE = () => path.join(app.getPath("userData"), "link-academy.json");

// Startanimation (Suite-Launcher design/intro-programm/EINBAU.md): einmal je Start, nicht nach einem Absturz, nicht in der Demo.
// `--no-intro` aus für diesen Start, `--intro=<ms>` Standbild, `--hint` zeigt den Launcher-Hinweis auch in Tests.
const arg = (n: string) => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? "";
const HOLD = arg("intro") && Number.isFinite(Number(arg("intro"))) ? Number(arg("intro")) : null;
const NO_INTRO = process.argv.includes("--no-intro") || process.argv.includes("--no-anim"), TEST = !!process.env.LINKACADEMY_DATA;
const SOURCE = "https://github.com/skyplayser/Link-Suite-Academy"; // Ort des Quellcodes im Programm (EPL-2.0 Abschnitt 3.1 a)
const LAUNCHER_PAGE = "https://link-suite.de/"; // feste Adresse, nie aus der Oberfläche
const lock = () => path.join(app.getPath("userData"), "running.lock");
let introGiven = false, crashed = false;
function intro(): { enabled: boolean; holdAt?: number } {
  if (introGiven) return { enabled: false };
  introGiven = true;
  if (HOLD !== null) return { enabled: true, holdAt: HOLD };
  let suite = true;
  try { suite = (JSON.parse(fs.readFileSync(path.join(app.getPath("appData"), "Link-Suite", "suite.json"), "utf8")) as { intro?: unknown }).intro !== false; } catch { /* kein Launcher: Standard an */ }
  const own = store.settings.intro;
  return { enabled: !NO_INTRO && !DEMO && !crashed && (own === "on" || (own === "suite" && suite)) };
}
/** Nur für Tests: `LINKACADEMY_FAKE_LAUNCHER=none` tut so, als fehlte der Launcher. */
const launcher = async (search: boolean) => (TEST && process.env.LINKACADEMY_FAKE_LAUNCHER === "none" ? { installed: false } : DEMO || (TEST && !process.argv.includes("--hint")) ? null : detectLauncher({ search }).then(l => ({ installed: l.installed }), () => null));

let win: BrowserWindow | null = null;
let store: Store;

/** Bis 0.1.0 hieß das Programm „Link-Academy“ und hatte einen eigenen Ordner. Der Lernstand zieht einmal um, das Original bleibt. */
function moveIn(): void {
  if (TEST && !process.env.LINKACADEMY_OLD) return;
  const old = path.join(process.env.LINKACADEMY_OLD ?? path.join(app.getPath("appData"), "Link-Academy"), "link-academy.json");
  try { fs.mkdirSync(path.dirname(FILE()), { recursive: true }); fs.copyFileSync(old, FILE(), fs.constants.COPYFILE_EXCL); } catch { /* kein alter Stand, oder schon umgezogen */ }
}
function loadStore(): Store {
  moveIn();
  let raw: string;
  try { raw = fs.readFileSync(FILE(), "utf8"); } catch {
    const s = sanitize({});
    s.settings.lang = app.getLocale().startsWith("de") ? "de" : "en";
    return s;
  }
  try { return sanitize(JSON.parse(raw)); } catch {
    try { fs.copyFileSync(FILE(), FILE() + ".kaputt"); } catch { /* dann eben ohne Sicherung */ }
    return sanitize({});
  }
}
function saveStore(): void {
  const tmp = FILE() + ".tmp";
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(store, null, 1));
  fs.renameSync(tmp, FILE());
}

/** Schlankes Menü in der gewählten Sprache statt Electrons englischem Standardmenü. Kein „Neu laden“: Das bräche jede Übung ab. */
function buildMenu(): void {
  const de = store.settings.lang === "de", t = (d: string, e: string) => (de ? d : e);
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === "darwin" ? [{ label: app.name, submenu: [
      { role: "about" as const, label: t("Über Link-Suite Academy", "About Link-Suite Academy") }, { type: "separator" as const },
      { role: "hide" as const, label: t("Link-Suite Academy ausblenden", "Hide Link-Suite Academy") }, { role: "hideOthers" as const, label: t("Andere ausblenden", "Hide Others") }, { role: "unhide" as const, label: t("Alle einblenden", "Show All") }, { type: "separator" as const },
      { role: "quit" as const, label: t("Link-Suite Academy beenden", "Quit Link-Suite Academy") }] }] : []),
    { label: t("Bearbeiten", "Edit"), submenu: [{ role: "undo", label: t("Widerrufen", "Undo") }, { role: "redo", label: t("Wiederholen", "Redo") }, { type: "separator" }, { role: "cut", label: t("Ausschneiden", "Cut") }, { role: "copy", label: t("Kopieren", "Copy") }, { role: "paste", label: t("Einsetzen", "Paste") }, { role: "selectAll", label: t("Alles auswählen", "Select All") }] },
    { label: t("Ansicht", "View"), submenu: [{ role: "togglefullscreen", label: t("Vollbild", "Full Screen") }, { type: "separator" }, { role: "resetZoom", label: t("Originalgröße", "Actual Size") }, { role: "zoomIn", label: t("Vergrößern", "Zoom In") }, { role: "zoomOut", label: t("Verkleinern", "Zoom Out") }] },
  ]));
}

const send = (ch: string, v: unknown) => { if (win && !win.isDestroyed()) win.webContents.send(ch, v); };
const library = new Library();
// Tests lauschen nie auf den echten Ports der Suite und der CDJs.
const live = process.env.LINKACADEMY_DATA ? new Live(m => send("live", m), () => "127.0.0.1:47693", { announce: 47691, beat: 47692 }) : new Live(m => send("live", m), () => store.settings.ljHost);
let scanning = false;

function createWindow(): void {
  const th = store.settings.theme, day = th === "day" || (th === "auto" && !nativeTheme.shouldUseDarkColors);
  win = new BrowserWindow({
    width: 1240, height: 860, minWidth: 900, minHeight: 660, title: "Link-Suite Academy", show: !TEST, autoHideMenuBar: true, backgroundColor: day ? "#EEF1F5" : "#0C0E13",
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false, autoplayPolicy: "no-user-gesture-required" }, // Ton auch, wenn nur ein MIDI-Pad gedrückt wurde
  });
  if (TEST) win.showInactive();                                // Probeläufe holen sich nicht den Fokus
  win.webContents.on("will-navigate", e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.on("focus", () => { void launcher(false).then(l => { if (l) send("launcher", l); }); }); // gerade installiert: Hinweis verschwindet
  win.on("closed", () => { win = null; live.stop(); });
  void win.loadFile(path.join(DIST, "index.html"), { query: { theme: day ? "day" : "night" } });
}

const handle = (ch: string, f: (...a: unknown[]) => unknown) => ipcMain.handle(ch, (e, ...a) => {
  if (!win || e.sender !== win.webContents) throw new Error("unknown sender");
  return f(...a);
});

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on("window-all-closed", () => app.quit());
  app.on("will-quit", () => { try { fs.unlinkSync(lock()); } catch { /* schon weg */ } });
  if (TEST && process.platform === "darwin") app.setActivationPolicy("accessory");
  void app.whenReady().then(() => {
    store = loadStore();
    crashed = fs.existsSync(lock());
    try { fs.mkdirSync(path.dirname(lock()), { recursive: true }); fs.writeFileSync(lock(), ""); } catch { /* dann eben ohne Merker */ }
    session.defaultSession.setSpellCheckerEnabled(false);          // sonst lädt Electron unter Windows Wörterbücher aus dem Internet
    // Freigaben: MIDI (ohne SysEx), Mikrofon fürs Klatschen (nie Kamera), Wahl des Ausgabegeräts.
    session.defaultSession.setPermissionRequestHandler((_w, p, cb, d) => {
      const media = (d as { mediaTypes?: string[] }).mediaTypes ?? [];
      // Chromium fragt für jeden MIDI-Zugriff „midiSysex“ an, auch ohne SysEx. Die Oberfläche fordert nie SysEx an.
      cb((p as string) === "midi" || (p as string) === "midiSysex" || (p as string) === "speaker-selection" || (p === "media" && media.length > 0 && media.every(m => m === "audio")));
    });
    session.defaultSession.setPermissionCheckHandler((_w, p, _o, d) => (p as string) === "midi" || (p as string) === "midiSysex" || (p as string) === "speaker-selection" || (p === "media" && d.mediaType !== "video"));

    handle("mic", () => (process.platform !== "darwin" || process.argv.includes("--use-fake-device-for-media-stream") ? true : systemPreferences.askForMediaAccess("microphone")));
    handle("init", () => ({ store, demo: DEMO, version: app.getVersion(), tracks: TRACKS.filter(d => fs.existsSync(path.join(DIST, "songs", trackFile(d)))).map(d => d.id) }));
    handle("save", v => { const lang = store.settings.lang; store = sanitize(v); if (store.settings.lang !== lang) buildMenu(); if (!DEMO) saveStore(); });
    handle("intro", intro);
    handle("launcher", () => launcher(true));
    handle("launcher:page", () => shell.openExternal(LAUNCHER_PAGE));
    handle("clock", () => now());
    handle("live", cmd => { if (cmd === "start") { if (live.mode === "demo") live.stop(); live.start(); } else if (cmd === "demo") live.startDemo(); else live.stop(); });
    handle("lib:sticks", () => findSticks());
    handle("lib:pick", async () => {
      const r = await dialog.showOpenDialog(win!, { properties: ["openDirectory"], defaultPath: store.settings.musicDir || app.getPath("music") });
      if (r.canceled || !r.filePaths[0]) return null;
      store.settings.musicDir = r.filePaths[0];
      saveStore();
      return store.settings.musicDir;
    });
    handle("lib:scan", async () => {
      if (scanning) return null;
      scanning = true;
      try { return { found: await library.scan(store.settings.musicDir, n => send("scan", n)), rows: library.rows }; } finally { scanning = false; }
    });
    handle("lib:load", async id => {
      if (typeof id !== "string") return null;
      const d = TRACKS.find(t => t.id === id);                                     // mitgelieferte Übungssongs: nur die aus der Liste
      if (!d) return library.load(id);
      const b = await fs.promises.readFile(path.join(DIST, "songs", trackFile(d))).catch(() => null);
      return b && { info: trackInfo(d), data: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) };
    });
    // Gepackte Programme haben ihr Symbol im Bundle, beim Start aus dem Quelltext setzen wir es hier.
    if (process.platform === "darwin" && !app.isPackaged) app.dock?.setIcon(path.join(app.getAppPath(), "build/icon.png"));
    app.setAboutPanelOptions({ applicationName: "Link-Suite Academy", applicationVersion: app.getVersion(), copyright: "© 2026 Philipp Spruck / NEXTPHILM · Eclipse Public License 2.0", credits: `Source code / Quellcode: ${SOURCE}`, website: SOURCE });
    buildMenu();
    createWindow();
    app.on("activate", () => { if (!win) createWindow(); });
  });
}
