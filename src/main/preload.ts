// Schmale Brücke: nur benannte Funktionen, Argumente prüft der Main-Prozess. EPL-2.0, Link-Suite.
import { contextBridge, ipcRenderer } from "electron";

const on = (ch: string) => (cb: (v: unknown) => void) => { ipcRenderer.on(ch, (_e, v) => cb(v)); };
contextBridge.exposeInMainWorld("academy", {
  init: () => ipcRenderer.invoke("init"),
  save: (v: unknown) => ipcRenderer.invoke("save", v),
  clock: () => ipcRenderer.invoke("clock"),
  live: (cmd: string) => ipcRenderer.invoke("live", String(cmd)),
  onLive: on("live"),
  mic: () => ipcRenderer.invoke("mic"),
  sticks: () => ipcRenderer.invoke("lib:sticks"),
  pickMusic: () => ipcRenderer.invoke("lib:pick"),
  scan: () => ipcRenderer.invoke("lib:scan"),
  onScan: on("scan"),
  intro: () => ipcRenderer.invoke("intro"),
  launcher: () => ipcRenderer.invoke("launcher"),
  onLauncher: on("launcher"),
  launcherPage: () => ipcRenderer.invoke("launcher:page"),
  load: (id: string) => ipcRenderer.invoke("lib:load", String(id)),
});
