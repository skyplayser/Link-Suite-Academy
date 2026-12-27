// Startbildschirm im Suite-Stil (Aufbau wie VJ-Link, VD-Link, dB Link): Logo, Wege als Kacheln, rechts Ton, Bedienung,
// Sprache, Darstellung und der Hinweis auf den Launcher. EPL-2.0, Link-Suite.
import { L } from "../core/i18n";
import type { Settings } from "../core/progress";
import { bridge } from "./bridge";
import { defaultImages, playProgramIntro } from "./intro/program-intro.js";
import { showLauncherHint } from "./suite/launcher-hint.js";
import { btn, h, icon } from "./ui";

export interface StartDeps {
  s: Settings; version: string; save: () => void;
  /** Hauptknopf: Aufschrift, Untertitel, Ziel. */
  next: () => { title: string; sub: string; run: () => void };
  /** Kacheln: Symbol, Titel, Untertitel, Ziel. */
  tiles: () => [string, string, string, () => void][];
  /** Name des Ausgabegeräts, Testton. */
  output: () => Promise<string>; test: () => void;
  midi: () => string;
  /** Sprache oder Darstellung geändert: alles neu zeichnen. */
  redraw: () => void;
  soundSettings: () => void;
}

export class Start {
  readonly el = document.getElementById("start")!;
  private hint: ReturnType<typeof showLauncherHint> | null = null;
  private launcher: { installed: boolean } | null = null;
  private wait: Promise<unknown> | true = true;
  private midiLine: HTMLElement | null = null;
  private outLine: HTMLElement | null = null;

  constructor(private readonly d: StartDeps) {
    bridge.onLauncher(l => { this.launcher = l; this.hint?.update(l); });
    navigator.mediaDevices.addEventListener("devicechange", () => this.refresh());
    window.addEventListener("keydown", e => { if (e.key === "Escape" && this.open && !this.busy) this.hide(); });
  }
  get open(): boolean { return !this.el.hidden; }
  /** Die Startanimation läuft: Dann gehört jede Eingabe ihr. */
  get busy(): boolean { return document.documentElement.classList.contains("lsi-run"); }
  hide(): void { this.el.hidden = true; }
  focus(): void { this.el.querySelector<HTMLButtonElement>(".start-btn")?.focus(); }
  /** MIDI oder Ausgabegerät haben sich geändert. Baut nichts um, die Animation hält Verweise auf die Elemente. */
  refresh(): void {
    if (!this.open) return;
    if (this.midiLine) { const m = this.d.midi(); this.midiLine.textContent = m || L("Kein Controller gefunden", "No controller found"); this.midiLine.parentElement!.classList.toggle("ok", !!m); }
    void this.d.output().then(n => { if (this.outLine) this.outLine.textContent = n; });
  }

  show(): void {
    const d = this.d, s = d.s, n = d.next();
    const go = (f: () => void) => () => { this.hide(); f(); };
    const tile = (ic: string, t: string, sub: string, run: () => void, cls = "") => h("button", { type: "button", class: `start-btn ${cls}`, "data-nav": cls ? 8 : null, on: { click: go(run) } }, icon(ic), h("span", { class: "start-btxt" }, h("b", null, t), h("small", null, sub)));
    const seg = <T extends string>(val: T, opts: [T, string][], set: (v: T) => void) => h("div", { class: "seg" }, ...opts.map(([v, t]) => h("button", { type: "button", class: v === val ? "on" : "", "aria-pressed": String(v === val), on: { click: () => { set(v); d.save(); d.redraw(); } } }, t)));
    const day = document.documentElement.dataset.theme === "day";
    this.outLine = h("b", { class: "start-out" }, "…"); this.midiLine = h("span");
    const slot = h("div", { class: "lsh-slot" }), box = h("input", { type: "checkbox", class: "chk", checked: s.showStart, on: { change: () => { s.showStart = box.checked; d.save(); } } });
    this.el.replaceChildren(
      h("div", { class: "start-card" },
        h("div", { class: "start-left" },
          h("div", { class: "start-logo" }, h("img", { src: "./brand/logo-horizontal-on-dark.svg", alt: "Link-Suite Academy", class: "on-dark" }), h("img", { src: "./brand/logo-horizontal-on-light.svg", alt: "Link-Suite Academy", class: "on-light" })),
          h("p", { class: "start-tag" }, L("Takt, Auflegen und Licht spielerisch lernen.", "Learn beat, DJing and lighting through play.")),
          h("div", { class: "start-grid" }, tile("play", n.title, n.sub, n.run, "primary"), ...d.tiles().map(([a, b, c, f]) => tile(a, b, c, f)))),
        h("div", { class: "start-right" },
          h("div", { class: "start-net" }, h("h3", null, L("Ton kommt aus", "Sound comes from")), this.outLine,
            h("div", { class: "row" }, btn(L("Ton testen", "Test sound"), "", d.test), h("button", { type: "button", class: "linkish", on: { click: go(d.soundSettings) } }, L("Anderes Gerät wählen", "Choose another device")))),
          h("div", { class: "start-net" }, h("h3", null, L("Bedienung", "Controls")),
            h("div", { class: "live ok" }, icon("keyboard"), h("span", null, L("Tastatur", "Keyboard"))),
            h("div", { class: "live ok" }, icon("touch"), h("span", null, L("Bildschirm: Touch oder Maus", "Screen: touch or mouse"))),
            h("div", { class: "live" }, icon("pads"), h("span", null, "MIDI: "), this.midiLine)),
          h("div", { class: "start-extra" },
            h("div", { class: "start-lang" }, icon("globe"), h("span", null, L("Sprache", "Language")), seg(s.lang, [["de", "Deutsch"], ["en", "English"]], v => { s.lang = v; })),
            h("div", { class: "start-lang" }, icon(day ? "sun" : "moon"), h("span", null, L("Darstellung", "Appearance")), seg(day ? "day" : "night", [["day", L("Tag", "Day")], ["night", L("Nacht", "Night")]], v => { s.theme = v; })),
            slot))),
      h("div", { class: "start-foot" }, h("label", { class: "start-check" }, box, L("Beim Start zeigen", "Show at startup")), h("span", null, `Link-Suite Academy ${d.version} · ${L("Teil der Link-Suite", "Part of the Link-Suite")} · EPL-2.0`)));
    this.el.hidden = false;
    this.refresh();
    const after = this.wait; this.wait = true;
    void (this.launcher ? Promise.resolve(this.launcher) : bridge.launcher()).then(l => {
      this.launcher = l;
      if (slot.isConnected) this.hint = showLauncherHint({ host: slot, launcher: l, iconSrc: "./suite/link-suite-icon.svg", lang: s.lang, hidden: s.hideHint, compact: true, after, onGet: () => void bridge.launcherPage(), onHide: () => { s.hideHint = true; d.save(); } });
    });
  }

  /** Startanimation der Suite. Landet auf dem Logo im Startbildschirm oder, wenn der aus ist, in der Kopfzeile. */
  async intro(): Promise<void> {
    const layer = document.getElementById("lsi")!, o = await bridge.intro();
    if (!o.enabled) { layer.remove(); if (this.open) this.focus(); return; }
    let done = () => {};
    this.wait = new Promise<void>(r => { done = r; });
    if (this.open) this.show();                               // Hinweiskarte wartet jetzt auf das Ende
    await document.fonts.ready;
    await Promise.all([...document.images].map(i => i.decode().catch(() => {})));
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const theme = document.documentElement.dataset.theme === "day" ? "light" : "dark", all = (q: string) => [...this.el.querySelectorAll(q)];
    await playProgramIntro({
      layer, app: "la", theme, enabled: true, holdAt: o.holdAt ?? null, images: defaultImages("./intro/icons/", theme, "la"),
      logoTarget: () => (this.open ? this.el.querySelector(".start-logo") : document.querySelector("header .logo")),
      revealTargets: () => (this.open ? all(".start-tag, .start-grid .start-btn, .start-right > *") : []),
      text: k => ({ skip: L("Überspringen:", "Skip:"), key: L("Taste", "key"), or: L("oder Klick", "or click") })[k],
    }).done;
    done();
    this.focus(); setTimeout(() => { if (this.open) this.focus(); }, 80); // nach dem Klick zum Überspringen fiele der Fokus auf <body>
  }
}
