// Verzögerung von Hand: Tonausgabe, Mikrofon und MIDI einzeln einstellen und zum Klick prüfen. EPL-2.0, Link-Suite.
import { L } from "../core/i18n";
import { delayOf, extraDelay, setExtraDelay, setOutDelay, type InputKind, type Settings } from "../core/progress";
import { median } from "../core/timing";
import type { Engine } from "./audio";
import type { Mic } from "./mic";
import type { Midi } from "./midi";
import { btn, h, icon } from "./ui";

export interface DelayDeps { s: Settings; save: () => void; eng: () => Engine; mic: Mic; midi: Midi; tick: (f: () => void) => void; measure: () => void; micErr: () => string }
const LEN = 0.6, KEEP = 12;                                    // 100 BPM; gezeigt wird das Mittel der letzten zwölf Schläge

/** Bereich in den Einstellungen. `off` räumt beim Verlassen auf. */
export function delayPanel(d: DelayDeps): { el: HTMLElement; off: () => void } {
  const { s } = d, raw: Record<InputKind, number[]> = { key: [], pad: [], clap: [] }, paints: (() => void)[] = [], paint = () => paints.forEach(f => f());
  const row = (ic: string, id: string, name: string, sub: string, get: () => number, set: (v: number) => void) => {
    const inp = h("input", { type: "number", min: "-200", max: "1200", step: "1", "data-delay": id, "aria-label": `${name} (ms)`, on: { change: () => { const v = Math.round(Number(inp.value)); if (Number.isFinite(v) && inp.value !== "") put(v); else paint(); } } });
    const put = (v: number) => { set(v); d.save(); paint(); };
    const st = (n: number) => btn(`${n > 0 ? "+" : "−"}${Math.abs(n)}`, "", () => put(get() + n), { "aria-label": `${name} ${n > 0 ? "+" : "−"}${Math.abs(n)} ms` });
    paints.push(() => { inp.value = String(get()); });
    return h("div", { class: "setrow" }, h("div", { class: "row delay-name" }, icon(ic), h("div", null, name, h("small", null, sub))), h("div", { class: "row delay-ctl" }, st(-5), st(-1), inp, h("span", { class: "muted" }, "ms"), st(1), st(5)));
  };

  // Prüfen: Klick läuft, jeder Schlag zeigt, wie weit er mit der jetzigen Einstellung danebenliegt.
  const NAMES: Record<InputKind, string> = { key: L("Tastatur und Bildschirm", "Keyboard and screen"), pad: "MIDI", clap: L("Klatschen", "Clapping") };
  let t0 = 0, n = 0, timer = 0, claps = false, nodes: AudioBufferSourceNode[] = [];
  const marks = h("div", { class: "err-marks" }), info = h("p", { class: "muted", role: "status" }), list = h("div", { class: "stack delay-list" });
  const hit = (k: InputKind, t: number) => {
    if (!t0) return;
    const x = (d.eng().heard(t) - t0) / LEN - delayOf(s, k) / 1000 / LEN, near = Math.round(x);
    if (near < 0) return;
    const ms = (x - near) * LEN * 1000, m = h("i", { "data-g": Math.abs(ms) <= 25 ? "perfect" : "ok", vars: { left: `${50 + Math.max(-1, Math.min(1, ms / 150)) * 50}%` } });
    raw[k].push(ms + delayOf(s, k)); if (raw[k].length > KEEP) raw[k].shift();
    marks.append(m); while (marks.childElementCount > KEEP) marks.firstElementChild!.remove();
    paint();
  };
  const apply = (k: InputKind) => { const v = Math.round(median(raw[k])); if (k === "key") setOutDelay(s, v); else setExtraDelay(s, k, v - s.offsetMs); d.save(); paint(); };
  paints.push(() => list.replaceChildren(...(["key", "pad", "clap"] as const).filter(k => raw[k].length >= 4).map(k => {
    const off = Math.round(median(raw[k])) - delayOf(s, k);
    return h("div", { class: "row", "data-kind": k }, h("b", null, NAMES[k]), h("span", { class: "grow" }, Math.abs(off) < 3 ? L("passt genau", "spot on") : off < 0 ? L(`im Mittel ${-off} ms zu früh`, `${-off} ms early on average`) : L(`im Mittel ${off} ms zu spät`, `${off} ms late on average`)), Math.abs(off) >= 3 && btn(L("Ausgleichen", "Correct this"), "", () => apply(k)));
  })));
  const stop = () => { t0 = 0; clearInterval(timer); nodes.forEach(x => { try { x.stop(); } catch { /* fertig */ } }); nodes = []; go.textContent = L("Klick starten", "Start the click"); };
  const go = btn(L("Klick starten", "Start the click"), "primary", async () => {
    if (t0) { stop(); return; }
    const e = d.eng(); await e.ready();
    if (!go.isConnected) return;
    t0 = e.ctx.currentTime + 0.4; n = 0; marks.replaceChildren(); go.textContent = L("Klick stoppen", "Stop the click"); go.blur();
    // Mit Mikrofon ohne hohe Anteile, sonst hört es den Klick als Klatscher.
    const feed = () => { while (t0 + n * LEN < e.ctx.currentTime + 1.5) { nodes.push(e.oneShot(claps ? e.soft : e.click, t0 + n * LEN, n % 4 ? 0.7 : 1)); n++; } nodes = nodes.slice(-6); };
    feed(); timer = window.setInterval(feed, 400);
  });
  const mic = h("input", { type: "checkbox", class: "sw", on: { change: async () => { claps = mic.checked; info.textContent = ""; if (!claps) d.mic.stop(); else if (!await d.mic.start()) { claps = mic.checked = false; info.textContent = d.micErr(); } if (!mic.isConnected) d.mic.stop(); } } });
  const pad = h("button", { type: "button", class: "tap-pad small", tabindex: "-1", on: { pointerdown: (e: PointerEvent) => { e.preventDefault(); hit("key", e.timeStamp); } } }, h("b", null, L("Tipp!", "Tap!")));
  const kd = (e: KeyboardEvent) => { if (!t0 || e.code !== "Space" || e.repeat || e.target instanceof HTMLInputElement) return; e.preventDefault(); hit("key", e.timeStamp); };
  window.addEventListener("keydown", kd);
  const offs = [d.midi.onPad((_p, t) => hit("pad", t)), d.mic.onClap(t => { if (claps) hit("clap", t); }), () => window.removeEventListener("keydown", kd)];
  d.tick(() => { const f = t0 ? (d.eng().heard(performance.now()) - t0) / LEN : -1; pad.style.setProperty("--p", f >= 0 ? String(1 - (f % 1)) : "0"); });

  const el = h("div", null,
    h("p", { class: "muted" }, L("Am genauesten ist die Messung mit dem Mikrofon. Hier kannst du jeden Wert auch selbst einstellen. Ein höherer Wert gleicht mehr Verspätung aus.", "Measuring with the microphone is the most accurate. You can also set every value yourself here. A higher value makes up for more lateness.")),
    row("music", "out", L("Tonausgabe", "Sound output"), L("Gilt für alles. Mit Kabel meist 20 bis 100 ms, mit Bluetooth 150 bis 300 ms.", "Applies to everything. Usually 20 to 100 ms with a cable, 150 to 300 ms with Bluetooth."), () => s.offsetMs, v => setOutDelay(s, v)),
    row("mic", "mic", L("Toneingang (Mikrofon)", "Sound input (microphone)"), L("Kommt beim Klatschen zur Tonausgabe dazu.", "Added to the sound output when clapping."), () => extraDelay(s, "clap"), v => setExtraDelay(s, "clap", v)),
    row("pads", "midi", "MIDI", L("Kommt bei Pads zur Tonausgabe dazu. Minus, wenn Pads schneller ankommen als Tasten.", "Added to the sound output for pads. Negative if pads arrive faster than keys."), () => extraDelay(s, "pad"), v => setExtraDelay(s, "pad", v)),
    h("div", { class: "setrow" }, h("div", null, L("Automatisch messen", "Measure automatically"), h("small", null, L("Setzt alle Werte neu, dauert etwa 30 Sekunden", "Sets all values again, takes about 30 seconds"))), btn(L("Messen", "Measure"), "", d.measure)),
    h("div", { class: "srcbox delay-test" }, h("b", null, L("Zum Klick prüfen", "Check against the click")), h("small", { class: "muted" }, L("Starte den Klick und drück im Takt mit: Leertaste, das Feld hier oder ein Pad. Jede Änderung oben wirkt sofort.", "Start the click and press along: space bar, the field here or a pad. Every change above takes effect right away.")),
      h("div", { class: "row delay-go" }, pad, h("div", { class: "stack grow" }, h("div", { class: "row" }, go, h("label", { class: "row" }, mic, h("span", null, L("Auch klatschen", "Clap as well")))), h("div", { class: "err-scale" }, h("span", null, L("zu früh", "early")), marks, h("span", null, L("zu spät", "late"))))), list, info));
  paint();
  return { el, off: () => { stop(); d.mic.stop(); offs.forEach(f => f()); } };
}
