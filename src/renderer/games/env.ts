// Umgebung, die jedes Spiel bekommt, und gemeinsame Bauteile der Takt-Spiele. EPL-2.0, Link-Suite.
import { L } from "../../core/i18n";
import { anyStart } from "../../core/song";
import { median, type Grade, type Level } from "../../core/timing";
import type { Clock, Deck, Engine, Song } from "../audio";
import type { LiveLink } from "../live";
import type { Midi } from "../midi";
import { h } from "../ui";

export interface Press { code: string; pad: number; t: number }
/** fit: wie weit man im Mittel daneben lag; nur bei Spielen, die durchgehend zum hörbaren Beat gehen. */
export interface Result { score: number; lines: string[]; tip: string; fit?: { ms: number; spread: number; n: number } }
export interface Env {
  root: HTMLElement; level: Level; eng: Engine; midi: Midi; calm: boolean;
  song: Song; songB: Song; live: LiveLink | null;
  /** Tempo der Spiele, die nur einen Puls brauchen. */
  bpm: number;
  /** Statt des Klicks läuft `song` als Puls mit. */
  music: boolean;
  /** Mikrofon hört Klatschen: nur weiche Klänge spielen. */
  mic: boolean;
  /** Persönlicher Versatz (ms) aus „Verzögerung messen“. */
  offset: number;
  frame(cb: (perf: number) => void): void;
  press(cb: (p: Press) => void): void;
  after(ms: number, cb: () => void): void;
  clean(cb: () => void): void;
  finish(r: Result): void;
  abort(msg: string): void;
}
/** Aufforderung auf dem großen Feld, passend zur Eingabe. */
export const tapWord = (env: Env): string => (env.mic ? L("Klatsch!", "Clap!") : L("Drück!", "Press!"));
export const isTap = (p: Press): boolean => p.code === "Space" || p.code === "Enter" || p.code === "clap" || p.code.startsWith("pad");
/** Ziffer 1–8 von Tastatur oder Pad, sonst 0. */
export const digit = (p: Press): number => p.pad || Number(/^(?:Digit|Numpad)([1-8])$/.exec(p.code)?.[1] ?? 0);

export const gradeText = (g: Grade): string => ({ perfect: L("Perfekt", "Perfect"), good: L("Gut", "Good"), ok: "Okay", miss: L("Daneben", "Missed") })[g];
/** Zahl mit fester Stellenzahl, im Deutschen mit Komma. */
export const num = (v: number, digits = 1): string => v.toFixed(digits).replace(".", L(",", "."));
export function errText(err: number): string {
  const n = Math.round(Math.abs(err));
  return n < 8 ? L("genau drauf", "spot on") : err < 0 ? L(`${n} ms zu früh`, `${n} ms early`) : L(`${n} ms zu spät`, `${n} ms late`);
}
export function tendency(errs: readonly number[]): { line: string; tip: string; shift: number; fit: { ms: number; spread: number; n: number } } {
  if (!errs.length) return { line: L("Kein Schlag getroffen", "No beat hit"), tip: L("Hör erst zu und zähl laut mit. Kommt gar nichts an, prüf in den Einstellungen Mikrofon, MIDI und Verzögerung.", "Listen first and count out loud. If nothing registers at all, check microphone, MIDI and delay in the settings."), shift: 0, fit: { ms: 0, spread: 0, n: 0 } };
  const m = median(errs), n = Math.round(Math.abs(m)), spread = median(errs.map(e => Math.abs(e - m)));
  const line = L(`Im Mittel ${errText(m)}, Streuung ±${Math.round(spread)} ms`, `On average ${errText(m)}, spread ±${Math.round(spread)} ms`);
  const tip = n > 45 && spread < 35 ? L("Du bist gleichmäßig, aber versetzt. Das liegt oft am Ton oder Gerät: Miss in den Einstellungen die Verzögerung neu.", "You are steady but offset. That is often the audio or device: measure the delay again in the settings.")
    : m > 20 ? L("Du reagierst auf den Schlag. Zähl mit, dann landest du zusammen mit dem Beat.", "You react to the beat. Count along and you will land together with the beat.")
    : m < -20 ? L("Du bist etwas voreilig. Lehn dich zurück und lass den Beat kommen.", "You are a little early. Lean back and let the beat come.")
    : spread > 35 ? L("Dein Mittel stimmt, die Schläge schwanken noch. Wipp mit dem Fuß mit, das macht ruhiger.", "Your average is right, but the hits vary. Tap your foot along, it steadies you.")
    : L("Sauberer Takt. Probier das nächste Level.", "Clean timing. Try the next level.");
  return { line, tip, shift: m, fit: { ms: m, spread, n: errs.length } };
}

/** Uhr und erster Zielbeat (eine Eins): CDJ live oder ein Deck, das gerade gestartet wurde. */
export function openClock(env: Env, need: number, lead: number, from?: number): { clock: Clock; first: number; deck: Deck | null } | null {
  if (env.live) {
    const n = env.live.main, b = n === null ? null : env.live.beat(n, performance.now());
    if (n === null || b === null) { env.abort(L("Kein Player läuft. Starte einen Song am CDJ.", "No player is running. Start a song on the CDJ.")); return null; }
    return { clock: env.live.clock(n), first: Math.ceil((b + lead) / 4) * 4, deck: null };
  }
  const start = from ?? anyStart(env.song.info, need + lead + 8), deck = env.eng.deck(env.song);
  deck.start(start);
  return { clock: deck, first: Math.ceil((start + lead) / 4) * 4, deck };
}
/** Meldet den Beat je Bild und bricht ab, wenn der Player länger als 4 s steht. */
export function eachBeat(env: Env, clock: Clock, cb: (beat: number, perf: number) => void): void {
  let lost = 0;
  env.frame(perf => {
    const b = clock.beat(perf);
    if (b !== null) { lost = 0; cb(b, perf); return; }
    lost ||= perf;
    if (perf - lost > 4000) env.abort(L("Der Player steht. Starte den Song und versuch es noch einmal.", "The player stopped. Start the song and try again."));
  });
}

/** Großes Feld zum Drücken mit Takt-Punkten, Rückmeldung und Skala für früh/spät. */
export class TapStage {
  readonly el: HTMLElement;
  private readonly pad: HTMLButtonElement;
  private readonly dots: HTMLElement[];
  private readonly msg = h("div", { class: "tap-msg", role: "status" });
  private readonly sub = h("div", { class: "tap-sub" });
  private readonly bar = h("i");
  private readonly marks = h("div", { class: "err-marks" });
  private readonly word = h("b");
  constructor(private readonly label: string, onTap: (t: number) => void) {
    this.word.textContent = label;
    this.pad = h("button", { type: "button", class: "tap-pad", tabindex: "-1", on: { pointerdown: (e: PointerEvent) => { e.preventDefault(); onTap(e.timeStamp); } } }, h("span", { class: "ring" }), this.word);
    this.dots = [1, 2, 3, 4].map(n => h("i", null, n));
    this.el = h("div", { class: "tap-stage" }, h("div", { class: "prog" }, this.bar), h("div", { class: "dots" }, ...this.dots), this.pad, this.msg, this.sub,
      h("div", { class: "err-scale" }, h("span", null, L("zu früh", "early")), this.marks, h("span", null, L("zu spät", "late"))));
  }
  /** beat für die Anzeige; guide zeigt Puls, dots die Zählung, wait: noch nicht drücken, nur zuhören. */
  draw(beat: number, o: { guide: boolean; dots: boolean; progress: number; wait?: boolean }): void {
    const t = o.wait ? L("Hör zu", "Listen") : this.label;
    if (this.word.textContent !== t) { this.word.textContent = t; this.el.classList.toggle("wait", !!o.wait); }
    const f = beat - Math.floor(beat), n = ((Math.floor(beat) % 4) + 4) % 4;
    this.pad.style.setProperty("--p", o.guide ? String(1 - f) : "0");
    this.dots.forEach((d, i) => { d.classList.toggle("on", o.dots && i === n && f < 0.6); d.classList.toggle("off", !o.dots); });
    this.bar.style.width = `${Math.max(0, Math.min(1, o.progress)) * 100}%`;
  }
  say(msg: string, sub = "", cls = ""): void { this.msg.textContent = msg; this.msg.dataset.g = cls; this.sub.textContent = sub; }
  hit(g: Grade, err: number): void {
    this.say(gradeText(g), errText(err), g);
    this.pad.dataset.g = ""; void this.pad.offsetWidth; this.pad.dataset.g = g;
    const m = h("i", { "data-g": g, vars: { left: `${50 + Math.max(-1, Math.min(1, err / 150)) * 50}%` } });
    this.marks.append(m);
    while (this.marks.childElementCount > 14) this.marks.firstElementChild!.remove();
  }
}
