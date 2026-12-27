// Einrichten vor der ersten Lektion: Ton wählen, Verzögerung mit dem Mikrofon messen, Controller prüfen. EPL-2.0, Link-Suite.
import { L } from "../core/i18n";
import { CLICKS, clickLag, knockLag, MAX_LAG, ping } from "../core/latency";
import { setDelay, type Settings } from "../core/progress";
import type { Engine } from "./audio";
import type { Midi } from "./midi";
import { audioDevices, type Mic } from "./mic";
import { btn, h, icon } from "./ui";

export type SetupStep = "sound" | "delay" | "midi";
export interface SetupDeps {
  s: Settings; save: () => void; eng: () => Engine; mic: Mic; midi: Midi;
  overlay: (title: string) => { body: HTMLElement; close: () => void; onClose: (f: () => void) => void };
  /** Lief dieses Fenster noch, als etwas fertig wurde? */
  isOpen: (close: () => void) => boolean;
  test: () => void; tick: (f: () => void) => void; navPause: () => void; micErr: () => string;
  /** Selbst mittippen statt messen; danach geht es mit `then` weiter. */
  manual: (then: () => void) => void;
  /** Werte von Hand einstellen (Einstellungen, Verzögerung). */
  byHand: () => void;
  midiPanel: (el: HTMLElement) => void;
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
/** `only`: nur diesen einen Schritt zeigen (aus den Einstellungen). `then` läuft, wenn alles gemacht oder übersprungen ist. */
export function openSetup(d: SetupDeps, then: () => void, at: SetupStep = "sound", only = false): void {
  const { s } = d, o = d.overlay(only ? L("Verzögerung messen", "Measure the delay") : L("Einrichten", "Setup"));
  const steps = (): SetupStep[] => (only ? [at] : ["sound", "delay", ...(d.midi.name ? ["midi" as const] : [])]);
  const alive = () => d.isOpen(o.close);
  let off: (() => void)[] = [];
  const leave = () => { off.forEach(f => f()); off = []; };
  o.onClose(() => { leave(); d.mic.stop(); });
  const finish = () => { if (!only) { s.setupDone = true; d.save(); } o.close(); then(); };
  const next = (from: SetupStep) => { const l = steps(), n = l[l.indexOf(from) + 1]; d.navPause(); if (n) show(n); else finish(); };
  const page = (k: SetupStep, title: string, lead: string, ...kids: (Node | null)[]) => {
    const l = steps(), i = l.indexOf(k), bar = h("i"); bar.style.width = `${(i / l.length) * 100}%`;
    o.body.replaceChildren(h("div", { class: "sheet setup", "data-setup": k }, only ? null : h("div", { class: "row" }, h("div", { class: "prog grow" }, bar), h("small", { class: "muted" }, L(`Schritt ${i + 1} von ${l.length}`, `Step ${i + 1} of ${l.length}`))),
      h("h1", null, title), h("p", { class: "lead" }, lead), ...kids));
  };
  const skip = (k: SetupStep) => (only ? null : btn(L("Überspringen", "Skip"), "ghost big", () => next(k)));
  const pick = (label: string, list: MediaDeviceInfo[], val: string, set: (id: string) => void) => h("label", { class: "row" }, h("span", null, label), h("select", { on: { change: (e: Event) => { set((e.target as HTMLSelectElement).value); s.calibrated = s.micCalibrated = false; d.save(); } } },
    h("option", { value: "", selected: !val }, L("Standard des Systems", "System default")), ...list.map((x, i) => h("option", { value: x.deviceId, selected: x.deviceId === val }, x.label || L(`Gerät ${i + 1}`, `Device ${i + 1}`)))));

  const sound = async () => {
    const { outs } = await audioDevices();
    if (!alive()) return;
    const go = btn(L("Ja, ich höre die Klicks", "Yes, I can hear the clicks"), "primary big", () => next("sound"), { "data-nav": 8 });
    const vol = h("input", { type: "range", class: "tempo", min: "0", max: "100", value: String(Math.round(s.volume * 100)), "aria-label": L("Lautstärke", "Volume"), on: { input: () => { s.volume = Number(vol.value) / 100; d.eng().setVolume(s.volume); }, change: d.save } });
    page("sound", L("Hörst du etwas?", "Can you hear it?"), L("Wähl aus, wo der Ton herauskommen soll, und spiel vier Klicks ab.", "Choose where the sound should come from and play four clicks."),
      h("div", { class: "srcbox" }, pick(L("Ausgabe", "Output"), outs, s.outId, id => { s.outId = id; void d.eng().setOutput(id).then(() => d.test()); }), h("div", { class: "row" }, h("span", null, L("Lautstärke", "Volume")), vol), h("div", { class: "row" }, btn(L("Ton testen", "Test sound"), "big", d.test))),
      h("div", { class: "row" }, go, skip("sound")));
    go.focus();
  };

  const delay = async (err = "") => {
    leave(); d.mic.stop();
    const { ins } = await audioDevices();
    if (!alive()) return;
    const go = btn(L("Messen", "Measure"), "primary big", () => void measure(), { "data-nav": 8 });
    page("delay", L("Verzögerung messen", "Measure the delay"), L("Ton und Tasten brauchen einen Moment. Link-Suite Academy misst das mit dem Mikrofon und zieht es ab, damit nur dein Taktgefühl zählt.", "Sound and keys need a moment. Link-Suite Academy measures that with the microphone and subtracts it, so only your timing counts."),
      h("ol", null, h("li", null, L("Das Mikrofon hört zehn Klicks aus deinem Lautsprecher. Mit Kopfhörern: Halt eine Muschel direkt ans Mikrofon.", "The microphone listens to ten clicks from your speaker. With headphones: hold one ear cup right against the microphone.")),
        h("li", null, L("Dann tippst du 8-mal fest auf deine Taste oder dein Pad. Der Takt ist dabei egal.", "Then you tap your key or pad firmly 8 times. Timing does not matter here."))),
      h("div", { class: "srcbox" }, pick(L("Mikrofon", "Microphone"), ins, s.inId, id => { s.inId = id; }), h("small", { class: "muted" }, L("Bei Bluetooth-Kopfhörern wähl hier das Mikrofon des Computers, nicht das des Kopfhörers. Die Aufnahme wird nur im Speicher ausgewertet und sofort verworfen.", "With Bluetooth headphones, choose the computer’s microphone here, not the one in the headphones. The recording is only analysed in memory and discarded right away."))),
      err ? h("div", { class: "note err", role: "alert" }, err) : null,
      h("div", { class: "row" }, go, btn(L("Ohne Mikrofon: selbst mittippen", "Without a microphone: tap along"), "big", () => d.manual(() => openSetup(d, then, "delay", only))), only ? btn(L("Von Hand einstellen", "Set by hand"), "ghost big", d.byHand) : null, skip("delay")));
    if (s.calibrated && !err) o.body.querySelector(".srcbox")!.append(h("div", { class: "note" }, L(`Eingestellt: ${s.offsetMs} ms für Tasten, ${s.padOffsetMs} ms für Pads${s.micCalibrated ? `, ${s.micOffsetMs} ms fürs Klatschen` : ""}. Du kannst jederzeit neu messen.`, `Set: ${s.offsetMs} ms for keys, ${s.padOffsetMs} ms for pads${s.micCalibrated ? `, ${s.micOffsetMs} ms for clapping` : ""}. You can measure again at any time.`)),
      h("div", { class: "row" }, btn(only ? L("Fertig", "Done") : L("Weiter", "Next"), "big", () => next("delay"))));
    go.focus();
  };

  const measure = async () => {
    const e = d.eng(), lv = h("i"), text = h("p", { class: "lead", role: "status" }, L("Gleich kommen zehn Klicks. Sei kurz leise.", "Ten clicks are coming. Stay quiet for a moment."));
    await e.ready();
    if (!await d.mic.start()) { if (alive()) void delay(d.micErr()); return; }
    if (!alive()) { d.mic.stop(); return; }
    page("delay", L("1. Hören", "1. Listening"), "", text, h("div", { class: "prog level" }, lv));
    d.tick(() => { lv.style.width = `${Math.min(100, Math.sqrt(d.mic.level) * 180)}%`; });
    await sleep(700);
    if (!alive()) return;
    const stop = d.mic.record(), snd = e.fromPcm(ping(44100), 44100), t0 = e.ctx.currentTime + 0.4, nodes = CLICKS.map(t => e.oneShot(snd, t0 + t));
    off.push(() => nodes.forEach(n => { try { n.stop(); } catch { /* fertig */ } }));
    while (alive() && e.ctx.currentTime < t0 + CLICKS.at(-1)! + MAX_LAG + 0.1) await sleep(50);
    const rec = stop();
    if (!alive()) return;
    const lag = rec && clickLag(rec.pcm, rec.sr, rec.at, t0);
    if (lag === null) { void delay(L("Das Mikrofon hat die Klicks nicht sicher gehört. Mach lauter, geh näher an den Lautsprecher oder wähl ein anderes Mikrofon.", "The microphone could not hear the clicks reliably. Turn it up, move closer to the speaker or choose another microphone.")); return; }
    // Genau der Weg, den im Spiel auch ein Klatscher nimmt.
    knock((e.heard(e.perfOf(t0 + lag)) - t0) * 1000);
  };

  const knock = (micMs: number) => {
    const e = d.eng(), hits: number[] = [], lv = h("i"), count = h("div", { class: "bignum" }, "0/8"), stop = d.mic.record();
    let over = false, pads = 0;
    const end = async (skipped = false) => {
      if (over) return;
      over = true; await sleep(450);
      const rec = stop();
      leave(); d.mic.stop();
      if (!alive()) return;
      const k = skipped || !rec ? null : knockLag(rec.pcm, rec.sr, rec.at, hits.map(t => e.ctxOf(t)));
      setDelay(s, "clap", micMs); d.navPause();
      if (k === null) { unheard(micMs, skipped); return; }
      setDelay(s, pads > 4 ? "pad" : "key", micMs - k * 1000, true); // Ausgabe + Taste
      d.save(); result();
    };
    const hit = (t: number, pad = false) => { if (over || (hits.length && t - hits.at(-1)! < 350)) return; hits.push(t); if (pad) pads++; count.textContent = `${hits.length}/8`; if (hits.length >= 8) void end(); };
    const kd = (ev: KeyboardEvent) => { if (ev.repeat || ev.key === "Escape" || ev.key === "Tab" || ev.metaKey || ev.ctrlKey) return; ev.preventDefault(); hit(ev.timeStamp); };
    window.addEventListener("keydown", kd);
    off.push(() => window.removeEventListener("keydown", kd), d.midi.onPad((_p, t) => hit(t, true)), () => { stop(); });
    page("delay", L("2. Tippen", "2. Tapping"), L("Tipp 8-mal fest, etwa einmal pro Sekunde. Nimm das, womit du spielen willst: Leertaste, Pad oder das Feld hier. Das Mikrofon muss den Anschlag hören, der Balken soll bei jedem Tipp ausschlagen.", "Tap firmly 8 times, about once a second. Use what you want to play with: space bar, pad or the field here. The microphone has to hear the tap, the bar should jump each time."),
      h("div", { class: "prog level" }, lv),
      h("div", { class: "center" }, count, h("button", { type: "button", class: "tap-pad small", tabindex: "-1", on: { pointerdown: (ev: PointerEvent) => { ev.preventDefault(); hit(ev.timeStamp); } } }, h("b", null, L("Tipp!", "Tap!")))),
      h("div", { class: "row" }, btn(L("Geht nicht, lieber mittippen", "Not possible, tap along instead"), "ghost", () => void end(true), { tabindex: "-1" })));
    d.tick(() => { lv.style.width = `${Math.min(100, Math.sqrt(d.mic.level) * 180)}%`; });
    (document.activeElement as HTMLElement | null)?.blur();
  };

  /** Anschläge nicht gehört: nichts schätzen und als gemessen ausgeben, sondern im Takt mittippen lassen. */
  const unheard = (micMs: number, skipped: boolean) => {
    // Bis dahin ein grober Startwert: Mikrofonwege brauchen meist 20 bis 70 ms. „calibrated“ bleibt aus, der Hinweis im Lernweg bleibt.
    setDelay(s, "key", micMs - 45, true); s.calibrated = false; d.save();
    const go = btn(L("Mittippen (20 Sekunden)", "Tap along (20 seconds)"), "primary big", () => d.manual(() => openSetup(d, then, "delay", only)), { "data-nav": 8 });
    page("delay", skipped ? L("Dann nach Gehör", "Then by ear") : L("Dein Tippen war zu leise", "Your tapping was too quiet"), L("Fürs Klatschen ist alles gemessen. Für Tasten und Pads tippst du jetzt einfach 16 Klicks im Takt mit. Das passt sich auch an dein eigenes Timing an.", "Clapping is measured. For keys and pads, simply tap along to 16 clicks now. This also adapts to your own timing."),
      h("div", { class: "row" }, go, btn(L("Noch einmal messen", "Measure again"), "big", () => void delay()), skip("delay")));
    setTimeout(() => go.focus(), 700);
  };

  const result = () => {
    const go = btn(only ? L("Fertig", "Done") : L("Weiter", "Next"), "primary big", () => next("delay"), { "data-nav": 8 });
    page("delay", L("Eingestellt", "All set"), L("Diese Zeiten werden ab jetzt abgezogen:", "These delays are subtracted from now on:"),
      h("div", { class: "ways three-ways" }, ...([["keyboard", L("Tasten", "Keys"), s.offsetMs], ["pads", "Pads", s.padOffsetMs], ["mic", L("Klatschen", "Clapping"), s.micOffsetMs]] as const).map(([ic, t, v]) => h("div", null, icon(ic), h("b", null, t), h("span", { class: "bignum" }, `${v} ms`)))),
      s.offsetMs > 150 ? h("div", { class: "note warn" }, L("Das ist viel, typisch für Bluetooth. Es wird ausgeglichen, mit Kabel übst du aber leichter.", "That is a lot, typical of Bluetooth. It is compensated, but practising with a cable is easier.")) : null,
      h("p", { class: "muted" }, L("Fühlt es sich im Spiel trotzdem versetzt an, kannst du nach dem Spiel „Auf mein Timing einstellen“ wählen.", "If it still feels off in a game, choose “Adjust to my timing” after the game.")),
      h("div", { class: "row" }, go, btn(L("Noch einmal messen", "Measure again"), "ghost big", () => void delay()), only ? btn(L("Von Hand anpassen", "Adjust by hand"), "ghost big", d.byHand) : null));
    setTimeout(() => go.focus(), 700);
  };

  const midi = () => {
    const panel = h("div");
    page("midi", L(`${d.midi.name} erkannt`, `${d.midi.name} found`), L("Drück nacheinander Pad 1 bis 8 und dreh an einem Regler. Leuchtet hier ein falsches Feld, lern die Pads einmal an.", "Press pads 1 to 8 one after another and turn a knob. If the wrong field lights up here, teach the pads once.")
      , panel, h("div", { class: "row" }, btn(L("Fertig", "Done"), "primary big", () => next("midi"))));
    d.midiPanel(panel);
  };
  const show = (k: SetupStep) => { leave(); if (k === "sound") void sound(); else if (k === "delay") void delay(); else midi(); };
  show(at);
}
