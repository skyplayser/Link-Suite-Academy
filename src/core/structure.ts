// Song-Aufbau als Übung: welche Teile, Ausschnitte und Grenzen sich als Frage eignen. Unbestätigte Teile bleiben draußen. EPL-2.0, Link-Suite.
import { L } from "./i18n";
import { sections, type Part, type Section, type SongInfo } from "./song";

export const KINDS: readonly Section[] = ["intro", "verse", "build", "drop", "break", "outro"];
export const partName = (k: Section, pop = false): string => ({ intro: "Intro", verse: L("Strophe", "Verse"), build: "Build-up", drop: pop ? L("Refrain (Drop)", "Chorus (drop)") : "Drop", break: "Break", outro: "Outro" })[k];
/** Woran man den Teil erkennt. */
export const partHint = (k: Section, pop = false): string => ({
  intro: L("Wenig los: meist nur Beat, noch kaum Melodie oder Gesang.", "Not much going on: mostly just the beat, hardly any melody or vocals."),
  verse: L("Der Song läuft ruhig, meist mit Beat, Bass und Gesang. Noch nicht alles ist da.", "The song runs steadily, mostly with beat, bass and vocals. Not everything is there yet."),
  build: L("Die Spannung steigt: Wirbel und Rauschen werden dichter, der Bass verschwindet meist, spätestens kurz vor dem Drop.", "Tension rises: rolls and noise get denser, and the bass usually disappears, at the latest just before the drop."),
  drop: pop ? L("Alles ist da: volle Drums, Bass und die Hauptmelodie. Der Teil zum Mitsingen.", "Everything is there: full drums, bass and the main melody. The part to sing along to.") : L("Alles ist da: volle Bassdrum, Bass und Hauptmelodie.", "Everything is there: full kick, bass and main melody."),
  break: L("Der Song nimmt sich zurück: Meist macht die Bassdrum Pause, Flächen, Melodie oder Gesang stehen vorn.", "The song pulls back: the kick usually takes a rest, and pads, melody or vocals are up front."),
  outro: L("Teile fallen weg, bis fast nur noch der Beat läuft.", "Parts drop away until almost only the beat is left."),
})[k];

type Rnd = () => number;
export const mixed = <X>(v: readonly X[], r: Rnd = Math.random): X[] => v.map(x => [r(), x] as const).sort((a, b) => a[0] - b[0]).map(x => x[1]);

/** Bestätigte Teile, die auf einer Eins beginnen und mindestens `min` Beats lang sind. */
export const sure = (s: SongInfo, min = 16): Part[] => sections(s).filter(p => !p.maybe && p.from % 4 === 0 && p.to - p.from >= min);

/** Typischer Ausschnitt eines Teils: Build-up vom Ende, Intro und Outro vom Anfang, sonst irgendwo darin. */
export function snippet(p: Part, beats: number, r: Rnd = Math.random): number {
  const room = Math.max(0, Math.floor((p.to - p.from - beats) / 4));
  return p.from + 4 * (p.kind === "build" ? room : p.kind === "intro" || p.kind === "outro" ? 0 : Math.floor(r() * (room + 1)));
}

/** Antworten: die richtige und `n − 1` andere in fester Reihenfolge, damit jede Taste ihren Platz behält. */
export function choices(right: Section, pool: readonly Section[], n: number, r: Rnd = Math.random): Section[] {
  const keep = new Set([right, ...mixed(pool.filter(k => k !== right), r).slice(0, n - 1)]);
  return KINDS.filter(k => keep.has(k));
}

/** Von jeder Art der erste Teil, in der Reihenfolge des Songs: So ist die Lösung beim Sortieren eindeutig. */
export function firsts(s: SongInfo, n: number): Part[] {
  const seen = new Set<Section>();
  return sure(s).filter(p => !seen.has(p.kind) && !!seen.add(p.kind)).slice(0, n);
}

/** Grenzen zwischen zwei bestätigten Teilen. */
export function borders(s: SongInfo): { at: number; before: Part; after: Part }[] {
  const all = sections(s);
  return all.flatMap((p, i) => { const q = all[i + 1]; return q && !p.maybe && !q.maybe && q.from % 4 === 0 && p.to - p.from >= 16 && q.to - q.from >= 8 ? [{ at: q.from, before: p, after: q }] : []; });
}

/** Drops nach Build-up oder Break, mit mindestens `lead` Beats davor. Der Teil davor darf unbestätigt sein, der Drop nicht. */
export function drops(s: SongInfo, lead = 16): number[] {
  const all = sections(s);
  return all.filter((p, i) => p.kind === "drop" && !p.maybe && p.from % 4 === 0 && p.from >= lead && i > 0 && (all[i - 1]!.kind === "build" || all[i - 1]!.kind === "break")).map(p => p.from);
}

/** Ein Schlag im Takt: Sechzehntel 0–15 und Klang (k Bassdrum, s Snare, h Hi-Hat, o offene Hi-Hat, t Holz). */
export type Hit = readonly [number, "k" | "s" | "h" | "o" | "t"];
const bar = (k: string, s: string, h: string, o = "", t = ""): Hit[] => ([[k, "k"], [s, "s"], [h, "h"], [o, "o"], [t, "t"]] as const).flatMap(([x, v]) => x.split(" ").filter(Boolean).map(n => [Number(n), v] as const));
/** Takte zum Sortieren je Level. Alle vier Beats eines Takts klingen verschieden, sonst gäbe es mehrere Lösungen. */
export const BARS: readonly (readonly Hit[][])[] = [
  [bar("0", "4", "", "", "8 14"), bar("0 8", "4 12", "", "10", "14"), bar("0 8 10", "4 12", "14"), bar("0 4 8 12", "4", "10", "14")],
  [bar("0 10", "4 12", "0 2 4 6 8 10 12", "14"), bar("0 7 8 11", "4 12", "2 6 10 14", "", "15"), bar("0 4 8 12", "4 12", "0 1 6 11", "2 14"), bar("0 3 10", "4 12", "0 2 4 6 8 10 12 14 15")],
  [bar("0 4 8 12", "3 6 11 14", "2 7 9 10", "", "15"), bar("0 10", "4 7 12", "0 2 4 6 8 10 12 14", "", "9"), bar("0 3 6 10", "4 12 15", "2 6 8 10 14"), bar("0 7 10 13", "4 9 12", "0 2 4 6 8 11 14")],
];
/** Schläge eines Beats (0–3), auf den Beat bezogen. */
export const slice = (hits: readonly Hit[], beat: number): Hit[] => hits.filter(([n]) => n >> 2 === beat).map(([n, v]) => [n - beat * 4, v] as const);
