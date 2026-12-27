// Lernstand: Sterne je Aufgabe, Punkte (XP), Serie in Tagen. Kommt aus einer Datei, wird also streng geprüft. EPL-2.0, Link-Suite.
import { cleanMaps, type PadMap } from "./midi";
import type { Music } from "./music";
export interface Settings { lang: "de" | "en"; theme: "auto" | "day" | "night"; offsetMs: number; padOffsetMs: number; calibrated: boolean; calmLight: boolean; goal: number; musicDir: string; ljHost: string; midiLights: boolean; pads: Record<string, PadMap>;
  midiIn: string; volume: number; outId: string; inId: string; mic: boolean; micSense: number; micOffsetMs: number; micCalibrated: boolean; cdjDrive: boolean; stage: 1 | 2 | 3;
  /** Startbildschirm zeigen; Startanimation (suite = wie in Link-Suite eingestellt); Hinweis „Link-Suite laden“ weggeklickt. */
  showStart: boolean; intro: "suite" | "on" | "off"; hideHint: boolean;
  /** Klatsch-Spiele: klatschen (mic) oder drücken (tap); auto = klatschen, sobald das Mikrofon eingerichtet ist. */
  clapBy: "auto" | "mic" | "tap";
  /** Musik im Lernweg und beim Üben: gemischt, nur Standard-Beat oder überall Songs, wo es geht. */
  music: Music;
  /** Einrichten (Ton, Verzögerung, Controller) gemacht oder bewusst übersprungen. */
  setupDone: boolean }
export interface Progress {
  v: 1; xp: number; days: Record<string, number>;
  /** Schlüssel: Schritt im Lernweg, z. B. „s1k1:2“, oder „spiel:level“ aus dem freien Üben → beste Punktzahl. */
  best: Record<string, number>;
  /** Abgeschlossene Schritte des Lernwegs. */
  done: string[];
  unlockAll: boolean;
}
export interface Store { settings: Settings; progress: Progress }

export const DEFAULTS: Store = {
  settings: { lang: "de", theme: "auto", offsetMs: 0, padOffsetMs: 0, calibrated: false, calmLight: false, goal: 30, musicDir: "", ljHost: "127.0.0.1:8080", midiLights: true, pads: {},
    midiIn: "", volume: 0.8, outId: "", inId: "", mic: false, micSense: 0.5, micOffsetMs: 0, micCalibrated: false, cdjDrive: false, stage: 1, showStart: true, intro: "suite", hideHint: false, clapBy: "auto", music: "mix", setupDone: false },
  progress: { v: 1, xp: 0, days: {}, best: {}, done: [], unlockAll: false },
};

const obj = (v: unknown): Record<string, unknown> => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 300) : "");
const nums = (v: unknown, key: RegExp, hi: number) =>
  Object.fromEntries(Object.entries(obj(v)).filter(([k, x]) => key.test(k) && typeof x === "number" && Number.isFinite(x)).slice(0, 5000).map(([k, x]) => [k, num(x, 0, hi, 0)]));

export function sanitize(v: unknown): Store {
  const s = obj(obj(v).settings), p = obj(obj(v).progress), d = DEFAULTS.settings;
  return {
    settings: {
      lang: s.lang === "en" ? "en" : "de", theme: s.theme === "day" || s.theme === "night" ? s.theme : "auto",
      offsetMs: num(s.offsetMs, -200, 1200, 0), padOffsetMs: num(s.padOffsetMs, -200, 1200, num(s.offsetMs, -200, 1200, 0)), calibrated: s.calibrated === true, calmLight: s.calmLight === true,
      goal: num(s.goal, 10, 200, d.goal), musicDir: typeof s.musicDir === "string" ? s.musicDir.slice(0, 1000) : "",
      ljHost: typeof s.ljHost === "string" && /^[\w.-]{1,100}:\d{2,5}$/.test(s.ljHost) ? s.ljHost : d.ljHost, midiLights: s.midiLights !== false, pads: cleanMaps(s.pads),
      midiIn: str(s.midiIn), volume: num(s.volume, 0, 1, d.volume), outId: str(s.outId), inId: str(s.inId), mic: s.mic === true, micSense: num(s.micSense, 0, 1, d.micSense),
      micOffsetMs: num(s.micOffsetMs, -200, 1200, 0), micCalibrated: s.micCalibrated === true, cdjDrive: s.cdjDrive === true, stage: s.stage === 2 || s.stage === 3 ? s.stage : 1,
      showStart: s.showStart !== false, intro: s.intro === "on" || s.intro === "off" ? s.intro : "suite", hideHint: s.hideHint === true, clapBy: s.clapBy === "mic" || s.clapBy === "tap" ? s.clapBy : "auto", music: s.music === "beat" || s.music === "songs" ? s.music : "mix", setupDone: s.setupDone === true,
    },
    progress: {
      v: 1, xp: num(p.xp, 0, 1e9, 0), days: nums(p.days, /^\d{4}-\d{2}-\d{2}$/, 1e6), best: nums(p.best, /^[\w:-]{1,60}$/, 100),
      done: Array.isArray(p.done) ? [...new Set(p.done.filter((x): x is string => typeof x === "string" && /^[\w:-]{1,60}$/.test(x)))].slice(0, 3000) : [],
      unlockAll: p.unlockAll === true,
    },
  };
}

export const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Serie: Tage in Folge mit Punkten. Heute noch offen bricht sie nicht ab. */
export function streak(days: Record<string, number>, today: Date): number {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  let n = 0;
  if (!days[dayKey(d)]) d.setDate(d.getDate() - 1);
  while (days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/** Ergebnis eintragen; liefert die gewonnenen Punkte. Wiederholen lohnt sich, bringt aber weniger als eine neue Bestleistung. */
export function record(p: Progress, key: string, score: number, passed: boolean, stars: number, today: Date): number {
  const old = p.best[key] ?? -1;
  const xp = !passed ? 2 : old < 60 ? 10 + stars * 5 : score > old ? 10 : 5;
  p.best[key] = Math.max(old, score, 0);
  p.xp += xp;
  const k = dayKey(today);
  p.days[k] = (p.days[k] ?? 0) + xp;
  return xp;
}

export type InputKind = "key" | "pad" | "clap";
/** Verzögerung einer Eingabe setzen (key = Tastatur und Bildschirm). `both`: neu gemessen, dann rückt die andere Taste um denselben Betrag mit,
 *  denn geändert hat sich vor allem der Tonweg. Ohne `both` nur diese Eingabe, z. B. „Auf mein Timing einstellen“. */
export function setDelay(s: Settings, kind: InputKind, ms: number, both = false): void {
  const v = Math.round(Math.max(-200, Math.min(1200, ms)));
  if (kind === "clap") { s.micOffsetMs = v; s.micCalibrated = true; return; }
  const d = v - (kind === "pad" ? s.padOffsetMs : s.offsetMs);
  if (kind === "key") { s.offsetMs = v; if (both) s.padOffsetMs += d; } else { s.padOffsetMs = v; if (both) s.offsetMs += d; }
  s.calibrated = true;
}
/** Ganze Verzögerung einer Eingabe: vom Erklingen bis zum gemeldeten Schlag. */
export const delayOf = (s: Settings, k: InputKind): number => (k === "pad" ? s.padOffsetMs : k === "clap" ? s.micOffsetMs : s.offsetMs);
const fresh = (s: Settings) => !s.micCalibrated && !s.micOffsetMs; // Mikrofon noch nie eingestellt
/** Von Hand: Tonausgabe. Sie steckt in jeder Eingabe, also rücken Pads und Mikrofon mit. */
export function setOutDelay(s: Settings, ms: number): void {
  const lim = (x: number) => Math.round(Math.max(-200, Math.min(1200, x))), v = lim(ms), d = v - s.offsetMs;
  s.micOffsetMs = fresh(s) ? v : lim(s.micOffsetMs + d); s.padOffsetMs = lim(s.padOffsetMs + d); s.offsetMs = v; s.calibrated = true;
}
/** Von Hand: was Mikrofon oder MIDI zur Tonausgabe dazubringen. */
export const extraDelay = (s: Settings, k: "pad" | "clap"): number => (k === "clap" && fresh(s) ? 0 : delayOf(s, k) - s.offsetMs);
export const setExtraDelay = (s: Settings, k: "pad" | "clap", ms: number): void => setDelay(s, k, s.offsetMs + ms);
/** Gleichmäßig, aber versetzt: So weit (ms) lag jemand im Mittel daneben. 0 = kein Anlass oder zu ungleich, um das dem Gerät zuzuschreiben. */
export const steadyShift = (f: { ms: number; spread: number; n: number }): number => (f.n >= 7 && f.spread <= 25 && Math.abs(f.ms) >= 8 ? Math.round(f.ms) : 0);
