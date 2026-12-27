// Womit geübt wird: Standard-Beat (selbst erzeugt) oder einer der Übungssongs. Hier steht, welcher Song für welches Spiel taugt. EPL-2.0, Link-Suite.
import type { GameId, GameStep } from "./curriculum";
import { hasRun, lastBeat, lightWindow, phraseStarts, sections, type SongInfo } from "./song";
import { borders, drops, firsts, sure } from "./structure";
import type { Level } from "./timing";
import { trackInfo, TRACKS, type TrackDef } from "./tracks";

/** Wahl für den Lernweg: mix = Beats und Songs im Wechsel, wie vorgesehen. */
export type Music = "mix" | "beat" | "songs";
/** Spiele, die nur einen Puls brauchen: Tempobereich [von, Vorschlag, bis] je Level. */
export const PULSE: Partial<Record<GameId, readonly (readonly [number, number, number])[]>> = {
  fade: [[70, 100, 130], [70, 100, 140], [60, 90, 140]], echo: [[60, 90, 120], [60, 90, 120], [55, 80, 110]], split: [[50, 80, 110], [50, 72, 95], [45, 60, 80]],
  fit: [[80, 110, 140], [70, 100, 140], [60, 90, 140]], poly: [[45, 70, 110], [50, 80, 120], [60, 100, 140]], sort: [[70, 95, 130], [70, 95, 130], [70, 90, 120]],
};
/** So viele Beats muss der Beat am Stück durchlaufen (Länge des Spiels samt Vorlauf). */
const NEED: Partial<Record<GameId, readonly [number, number, number]>> = { tap: [48, 64, 80], silence: [52, 68, 84], clap: [48, 64, 64], one: [56, 72, 88], bpm: [63, 63, 63], match: [63, 63, 63], bass: [60, 76, 76] };
/** Pad-Takt läuft in den ersten Drop hinein: nur Songs, in denen der Beat auch davor hörbar bleibt (gemessen). */
const PADS = new Set(["fader1", "fader2", "champion3", "lights1", "lights2", "dark1", "glitter1"].map(x => `song:${x}`));
/** Neue Teile kommen nur nach 4 oder 8 Takten, so wie es das Spiel erklärt. */
const even = (s: SongInfo, from: number, to: number): boolean => { const p = phraseStarts(s).slice(from, to); return p.every((b, i) => !i || b - p[i - 1]! === 16 || b - p[i - 1]! === 32); };
const INFO = new Map(TRACKS.map(t => [t.id, trackInfo(t)]));

/** Taugt dieser Song für das Spiel auf diesem Level? */
export function fits(game: GameId, level: Level, id: string): boolean {
  const s = INFO.get(id);
  if (!s) return false;
  const need = NEED[game]?.[level - 1], pulse = PULSE[game]?.[level - 1], kinds = () => new Set(sure(s).map(p => p.kind)).size;
  if (need) return hasRun(s, need);
  if (pulse) return (game === "echo" || game === "split" || (game === "poly" && level < 3)) && s.bpm >= pulse[0] && s.bpm <= pulse[2];
  switch (game) {
    case "phrase": { const n = [3, 5, 7][level - 1]!; return phraseStarts(s).length >= n + 3 && even(s, 1, n + 3); }
    case "drop": return even(s, 0, 99) && phraseStarts(s).filter(b => b >= 32 && b + 16 < lastBeat(s)).length >= 4;
    case "pads": return PADS.has(id);
    case "which": case "wave": return kinds() >= 4;
    case "parts": return firsts(s, 6).length >= 4;
    case "next": return borders(s).length >= 3;
    case "count": return drops(s, level === 3 ? 24 : 32).length >= 1;
    case "light": case "mix": { const w = lightWindow(s, 160); return sections(s).filter(p => p.from > w.from && p.from < w.to).length >= 3; }
    default: return false;                                     // faster, sort, fade, fit: Dort geht es gerade um den nackten Klang.
  }
}
export const tracksFor = (game: GameId, level: Level, have: readonly TrackDef[] = TRACKS): TrackDef[] => have.filter(t => fits(game, level, t.id));
/** Songs, die sich mit `bpm` ohne hörbares Verbiegen mischen lassen (bis 6 % Tempo-Unterschied, wie am Pitch-Fader üblich). */
export const mixable = (id: string, bpm: number, have: readonly TrackDef[] = TRACKS): TrackDef[] => have.filter(t => t.id !== id && Math.abs(t.bpm / bpm - 1) <= 0.06);

/** Welche Songs zu welchem eingebauten Genre passen. */
const KIN: Record<string, readonly string[]> = { hinterhof: ["bars"], hafenfest: ["champion", "bars"], lampenfieber: ["champion", "glitter"], kesselhaus: ["lights", "fader"], nebelmaschine: ["dark", "fader"], sonnenaufgang: ["dark", "glitter"], tunnelblick: ["dark", "bars"] };
const family = (id: string) => id.replace(/^\w+:|\d+$/g, "");
/** Sucht für jedes Level den passenden Song: nah am Tempo, verwandtes Genre, möglichst abwechslungsreich.
 *  Danach steht fest, wo der Lernweg von sich aus einen Song spielt: am Anfang jeder zweite Schritt, später fast immer. */
export function spread(stages: readonly (readonly GameStep[][])[]): void {
  const used = new Map<string, number>(), last: string[] = [];
  const note = (id: string) => { used.set(id, (used.get(id) ?? 0) + 1); last.push(id); if (last.length > 3) last.shift(); };
  stages.forEach((units, st) => units.forEach((steps, un) => {
    let since = st;                                            // Stufe 2 und 3 fangen gleich mit einem Song an
    steps.forEach((s, i) => {
      if (s.track) { note(s.track); s.songs = true; since = 0; return; }
      const far = (t: TrackDef) => (s.bpm ? Math.abs(Math.log2(t.bpm / s.bpm)) : 0);
      const cost = (t: TrackDef) => far(t) * 4 + (KIN[family(s.song ?? "")]?.includes(family(t.id)) ? 0 : 0.5) + (used.get(t.id) ?? 0) * 0.12 + (last.includes(t.id) ? 1.2 : 0) + (steps[i + 1]?.track === t.id ? 1.2 : 0);
      const t = tracksFor(s.game, s.level).sort((a, b) => cost(a) - cost(b) || a.id.localeCompare(b.id))[0];
      if (!t) return;
      s.track = t.id;
      // Die allerersten vier Level bleiben beim einfachen Beat; sehr schnelle oder langsame Level auch, dort ist das Tempo die Übung.
      const turn = st === 0 ? since >= 1 && (un > 0 || i >= 4) : st === 1 ? since < 3 : since < 5;
      if (turn && far(t) <= 0.32) { s.songs = true; note(t.id); since = st === 0 ? 0 : since + 1; } else since = st === 0 ? since + 1 : 0;
    });
  }));
}
