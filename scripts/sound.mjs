// Misst, ob bei einem normalen Start wirklich Ton herauskommt: startet die gebaute App OHNE Stummschaltung (eigener
// Datenordner), beginnt „Beat-Tipper“ und liest Zustand, Pegel und Ausgabegerät. Es ist dabei etwa 6 s Musik zu hören.
// Aufruf: node scripts/sound.mjs. EPL-2.0, Link-Suite.
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import electron from "electron";

const data = await mkdtemp(path.join(tmpdir(), "linkacademy-ton-"));
await writeFile(path.join(data, "link-academy.json"), JSON.stringify({ settings: { setupDone: true } })); // Einrichten überspringen
const app = spawn(electron, [".", "--remote-debugging-port=9341", "--no-intro"], { env: { ...process.env, LINKACADEMY_DATA: data }, stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0, bad = false;
const wait = new Map();
const cmd = (method, params = {}) => new Promise((res, rej) => { wait.set(++id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
const js = async code => { const r = await cmd("Runtime.evaluate", { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
const click = async (sel, text) => {
  const p = await js(`const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>x.textContent.includes(${JSON.stringify(text)}));if(!e)return null;e.scrollIntoView({block:"center"});await new Promise(r=>setTimeout(r,80));const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}`);
  if (!p) throw new Error(`nicht da: ${sel} ${text}`);
  for (const type of ["mousePressed", "mouseReleased"]) await cmd("Input.dispatchMouseEvent", { type, ...p, button: "left", clickCount: 1 });
  await sleep(300);
};
try {
  let page;
  for (let i = 0; i < 60 && !page; i++) { await sleep(250); page = await fetch("http://127.0.0.1:9341/json").then(r => r.json()).then(l => l.find(x => x.type === "page")).catch(() => null); }
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; });
  ws.onmessage = m => { const d = JSON.parse(m.data), w = wait.get(d.id); if (w) { wait.delete(d.id); d.error ? w.rej(new Error(d.error.message)) : w.res(d.result); } };
  // Messpunkt direkt vor dem Lautsprecher: jede Verbindung zum Ausgang läuft zusätzlich in einen Pegelmesser.
  await cmd("Page.enable");
  await cmd("Page.addScriptToEvaluateOnNewDocument", { source: `const c0=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...a){if(d instanceof AudioDestinationNode){const m=this.context.createAnalyser();m.fftSize=2048;c0.call(this,m);window.__ton={m,ctx:this.context}}return c0.call(this,d,...a)};` });
  await cmd("Page.reload"); await sleep(1500);
  await js(`[...document.querySelectorAll(".start-btn")].find(b=>/Frei üben|Free practice/.test(b.textContent))?.click()`);
  await sleep(300);
  await click(".tabs button", "Üben"); await click(".card, .gcard, button", "Beat-Tipper"); await click(".btn", "Los geht’s");
  await sleep(1500);
  const r = await js(`const {m,ctx}=window.__ton,b=new Float32Array(2048);let pk=0,sum=0,n=0;const t=performance.now(),c0=ctx.currentTime;while(performance.now()-t<4000){m.getFloatTimeDomainData(b);for(const x of b){pk=Math.max(pk,Math.abs(x));sum+=x*x;n++}await new Promise(r=>setTimeout(r,40))}
    const dev=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==="audiooutput").map(d=>d.label||d.deviceId);
    return {zustand:ctx.state,laeuft:+(ctx.currentTime-c0).toFixed(2),spitzeDb:+(20*Math.log10(pk)).toFixed(1),mittelDb:+(10*Math.log10(sum/n)).toFixed(1),latenzMs:Math.round((ctx.outputLatency||0)*1000),geraete:dev}`);
  console.log(JSON.stringify(r, null, 1));
  bad = r.zustand !== "running" || r.laeuft < 3 || !(r.spitzeDb > -30);
  console.log(bad ? "FAIL kein Ton" : "ok   Ton kommt aus der App");
} catch (e) { bad = true; console.log("FAIL", e.message); }
app.kill(); await sleep(400);
await rm(data, { recursive: true, force: true }).catch(() => {});
process.exit(bad ? 1 : 0);
