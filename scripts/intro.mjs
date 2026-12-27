// Prüft die Startanimation in der gebauten App: Standbilder (Tag und Nacht), Ablauf bis zum Ende, Überspringen, Aus-Schalter.
// Bilder in docs/screenshots/intro-*.png. Aufruf: npm run build && node scripts/intro.mjs. EPL-2.0, Link-Suite.
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import electron from "electron";

const SHOTS = path.resolve("docs/screenshots"), sleep = ms => new Promise(r => setTimeout(r, ms));
await mkdir(SHOTS, { recursive: true });
let port = 9360, failed = 0;
async function run(name, settings, args, f, env = {}) {
  const p = port++, data = await mkdtemp(path.join(tmpdir(), "linkacademy-intro-"));
  await writeFile(path.join(data, "link-academy.json"), JSON.stringify({ settings }));
  const app = spawn(electron, [".", `--remote-debugging-port=${p}`, "--mute-audio", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", ...args], { env: { ...process.env, LINKACADEMY_DATA: data, ...env }, stdio: "ignore" });
  const say = (c, info) => { console.log(`${c ? "ok  " : "FAIL"} ${name} ${info}`); if (!c) failed++; };
  try {
    let ws;
    for (let i = 0; !ws; i++) {
      if (i > 100) throw new Error("App startet nicht");
      await sleep(100);
      const t = (await fetch(`http://127.0.0.1:${p}/json`).then(r => r.json()).catch(() => [])).find(x => x.type === "page" && x.url.includes("index.html"));
      if (t) { ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; }); }
    }
    let id = 0; const wait = new Map(), errors = [];
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)(m.result); wait.delete(m.id); } if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description); if (m.method === "Log.entryAdded" && m.params.entry.level === "error") errors.push(m.params.entry.text); };
    const cmd = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    const js = async x => { for (let i = 0; i < 20; i++) { const r = await cmd("Runtime.evaluate", { expression: x, awaitPromise: true, returnByValue: true }); if (r?.result?.value !== undefined) return r.result.value; await sleep(50); } }; // die Seite lädt noch
    await cmd("Runtime.enable"); await cmd("Log.enable");
    await f({ cmd, js, say, shot: async n => writeFile(path.join(SHOTS, `${n}.png`), Buffer.from((await cmd("Page.captureScreenshot", { format: "png" })).data, "base64")) });
    if (errors.length) say(false, errors.join("\n"));
  } catch (e) { say(false, e.stack); }
  app.kill(); await sleep(500); await rm(data, { recursive: true, force: true });
}
const STATE = `(async()=>{while(!document.getElementById("start")||document.readyState!=="complete")await new Promise(r=>setTimeout(r,20));return JSON.stringify({layer:!!document.getElementById("lsi"),run:document.documentElement.classList.contains("lsi-run"),focus:document.activeElement?.className||document.activeElement?.tagName,start:!document.getElementById("start").hidden,theme:document.documentElement.dataset.theme})})()`;
const stills = [["night", 700], ["night", 1500], ["night", 2300], ["night", 3000], ["day", 1500], ["day", 2300]];
await Promise.all([
  ...stills.map(([theme, ms]) => run(`Standbild ${ms} ms ${theme}`, { theme, lang: "de" }, [`--intro=${ms}`], async t => { await sleep(3500); await t.shot(`intro-${theme}-${ms}`); const s = JSON.parse(await t.js(STATE)); t.say(s.layer && s.theme === theme, JSON.stringify(s)); })),
  run("Ablauf bis zum Ende", { theme: "night", lang: "de", intro: "on" }, [], async t => { const a = JSON.parse(await t.js(STATE)); await sleep(9000); const s = JSON.parse(await t.js(STATE)); t.say(!s.layer && !s.run && s.start && /start-btn/.test(s.focus), `${JSON.stringify(a)} → ${JSON.stringify(s)}`); await t.shot("intro-ende"); }),
  run("Überspringen mit Taste", { theme: "night", lang: "de", intro: "on" }, [], async t => { for (let i = 0; i < 60 && !JSON.parse(await t.js(STATE)).run; i++) await sleep(50); await sleep(600); const a = JSON.parse(await t.js(STATE)); await t.cmd("Input.dispatchKeyEvent", { type: "rawKeyDown", code: "Space", key: " " }); await t.cmd("Input.dispatchKeyEvent", { type: "keyUp", code: "Space", key: " " }); await sleep(1200); const s = JSON.parse(await t.js(STATE)); t.say(a.run && !s.layer && s.start && !(await t.js(`!!document.querySelector(".over")`)) && /start-btn/.test(s.focus), `${JSON.stringify(a)} → ${JSON.stringify(s)}`); }),
  run("Startbildschirm aus", { theme: "night", lang: "de", intro: "on", showStart: false }, [], async t => { await sleep(8000); const s = JSON.parse(await t.js(STATE)); t.say(!s.layer && !s.start, JSON.stringify(s)); }),
  run("Hinweis „Link-Suite laden“", { theme: "night", lang: "de", intro: "off" }, [], async t => { await sleep(1500); await t.shot("start-hinweis"); t.say(await t.js(`!!document.querySelector(".lsh-slot")?.children.length&&document.querySelector(".lsh-slot").getBoundingClientRect().height>20`), ""); }, { LINKACADEMY_FAKE_LAUNCHER: "none" }),
  run("Animation aus", { theme: "night", lang: "de", intro: "off" }, [], async t => { await sleep(700); const s = JSON.parse(await t.js(STATE)); t.say(!s.layer && s.start && /start-btn/.test(s.focus), JSON.stringify(s)); }),
]);
process.exit(failed ? 1 : 0);
