// Songs mit Beatgrid und Phrasen. Beat-Nummern sind so verschoben, dass jede „Eins“ durch 4 teilbar ist. EPL-2.0, Link-Suite.
export type Section = "intro" | "verse" | "build" | "drop" | "break" | "outro";
/** maybe: Name noch nicht bestätigt; wird angezeigt, aber nicht abgefragt. */
export interface Phrase { beat: number; kind: Section; maybe?: boolean }
export interface SongInfo {
  id: string; title: string; artist: string; bpm: number;
  /** Zeitpunkte der Beats in Sekunden. */
  grid: number[];
  /** Beat-Nummer des ersten Gitterpunkts (0–3), damit Eins % 4 === 0. */
  shift: number;
  /** Phrasenanfänge, aufsteigend; leer = keine Phrasenanalyse. */
  phrases: Phrase[];
  /** Beat, ab dem der Beat durchgehend kräftig läuft, falls bekannt. */
  groove?: number;
  /** Strecken [von, bis) in Beats, auf denen der Beat ohne Pause durchläuft, falls gemessen. */
  runs?: readonly (readonly [number, number])[];
  /** Pop: Der Drop heißt Refrain. */
  pop?: boolean;
}

export const lastBeat = (s: SongInfo): number => s.shift + s.grid.length - 1;

export function timeOfBeat(s: SongInfo, beat: number): number {
  const g = s.grid, x = beat - s.shift, n = g.length;
  const i = Math.max(0, Math.min(n - 2, Math.floor(x)));
  return g[i]! + (x - i) * (g[i + 1]! - g[i]!);
}

export function beatAtTime(s: SongInfo, t: number): number {
  const g = s.grid;
  let lo = 0, hi = g.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (g[m]! <= t) lo = m; else hi = m; }
  return s.shift + lo + (t - g[lo]!) / (g[lo + 1]! - g[lo]!);
}

export function phraseAt(s: SongInfo, beat: number): Phrase | null {
  let r: Phrase | null = null;
  for (const p of s.phrases) { if (p.beat <= beat) r = p; else break; }
  return r;
}

/** Abschnitte für Anzeige und Licht: gleiche Nachbarn zusammengefasst, mit Ende. */
export interface Part { from: number; to: number; kind: Section; maybe?: boolean }
export function sections(s: SongInfo): Part[] {
  const out: Part[] = [];
  for (const p of s.phrases) {
    const l = out.at(-1);
    if (l && l.kind === p.kind && !l.maybe === !p.maybe) continue;
    if (l) l.to = p.beat;
    out.push({ from: p.beat, to: lastBeat(s), kind: p.kind, ...(p.maybe ? { maybe: true } : {}) });
  }
  return out;
}

/** Phrasenanfänge zum Üben: jede Phrase, lange Phrasen zusätzlich alle 32 Beats (8 Takte). Nur Punkte auf einer Eins. */
export function phraseStarts(s: SongInfo): number[] {
  const out: number[] = [];
  s.phrases.forEach((p, i) => {
    const end = s.phrases[i + 1]?.beat ?? lastBeat(s);
    for (let b = p.beat; b < end && (b === p.beat || end - b >= 16); b += 32) if (b % 4 === 0) out.push(b);
  });
  return out;
}

/** Alle Stellen (alle 4 Takte), ab denen der Beat `need` Beats lang durchläuft. Leer, wenn das nicht gemessen ist. */
export const runStarts = (s: SongInfo, need: number): number[] => (s.runs ?? []).flatMap(([a, b]) => { const out: number[] = []; for (let x = a; x + need < Math.min(b + 1, lastBeat(s)); x += 16) out.push(x); return out; });
export const hasRun = (s: SongInfo, need: number): boolean => runStarts(s, need).length > 0;
/** Wie grooveStart, aber jedes Mal woanders im Song, damit man ihn nicht auswendig lernt. */
export function anyStart(s: SongInfo, need: number, r: () => number = Math.random): number {
  const all = runStarts(s, need);
  return all.length ? all[Math.floor(r() * all.length)]! : grooveStart(s, need);
}

/** Startpunkt mit deutlichem Beat: erster Drop oder Strophe mit genug Platz, sonst nach 16 Takten. */
export function grooveStart(s: SongInfo, need: number): number {
  const end = lastBeat(s), all = runStarts(s, need);
  if (all.length) return s.groove !== undefined && all.includes(s.groove) ? s.groove : all[0]!;
  if (s.groove !== undefined && s.groove + need < end) return s.groove;
  const c = s.phrases.find(p => (p.kind === "drop" || p.kind === "verse") && p.beat % 4 === 0 && p.beat + need < end);
  if (c) return c.beat;
  return Math.max(4, Math.min(64, Math.floor((end - need) / 4) * 4));
}

/** Ausschnitt für das Lichtspiel: Fenster von `len` Beats mit den meisten Szenenwechseln, ohne unbestätigte Teile. */
export function lightWindow(s: SongInfo, len: number): { from: number; to: number } {
  const sec = sections(s), end = lastBeat(s), stop = (from: number) => Math.min(end - 1, from + len, ...sec.filter(x => x.maybe && x.to > from).map(x => x.from));
  let best = { from: sec[0]?.from ?? 4, n: -1 };
  for (const a of sec) {
    const from = Math.max(sec[0]!.from, a.to - 32);
    if (from + 48 > end || stop(from) - from < 47) continue;
    const n = sec.filter(x => x.from > from && x.from < Math.min(from + len, stop(from) + 1) - 8).length;
    if (n > best.n) best = { from: Math.ceil(from / 4) * 4, n };
  }
  return { from: best.from, to: stop(best.from) };
}
