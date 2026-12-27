// Bewertung von Tastendrücken: Zeitfenster, Punkte, Tempo aus Tipps, Phasenlage zweier Decks. Reine Logik, getestet.
// EPL-2.0, Link-Suite.
export type Level = 1 | 2 | 3;
export type Grade = "perfect" | "good" | "ok" | "miss";

/** Zeitfenster in ms (Betrag des Fehlers) für perfekt / gut / ok. */
export const WINDOWS: Record<Level, readonly [number, number, number]> = { 1: [45, 90, 140], 2: [35, 70, 110], 3: [25, 50, 85] };
export const POINTS: Record<Grade, number> = { perfect: 1, good: 0.8, ok: 0.5, miss: 0 };

export function grade(errMs: number, level: Level): Grade {
  const e = Math.abs(errMs), [p, g, o] = WINDOWS[level];
  return e <= p ? "perfect" : e <= g ? "good" : e <= o ? "ok" : "miss";
}

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const PASS = 60;
export const starsFor = (score: number): 0 | 1 | 2 | 3 => (score >= 93 ? 3 : score >= 80 ? 2 : score >= PASS ? 1 : 0);

export function median(v: readonly number[]): number {
  if (!v.length) return 0;
  const s = [...v].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
export const mean = (v: readonly number[]): number => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);

/** Tipps gegen Zielbeats (ganze Zahlen) werten; jeder Zielbeat zählt höchstens einmal. */
export class TapJudge {
  private readonly hit = new Map<number, { err: number; grade: Grade }>();
  extras = 0;
  constructor(readonly targets: readonly number[], private readonly level: Level) { this.set = new Set(targets); }
  private readonly set: Set<number>;

  /** beat = Position des Tipps in Beats; msPerBeat = Länge eines Beats. null: Tipp außerhalb der Wertung. */
  tap(beat: number, msPerBeat: number): { target: number; err: number; grade: Grade } | null {
    const target = Math.round(beat), err = (beat - target) * msPerBeat;
    if (!this.set.has(target)) return null;
    const g = grade(err, this.level), old = this.hit.get(target);
    if (old && old.grade !== "miss") { this.extras++; return { target, err, grade: "miss" }; }
    this.hit.set(target, { err, grade: g });
    return { target, err, grade: g };
  }
  get errors(): number[] { return [...this.hit.values()].map(h => h.err); }
  /** 0–100; `only` wertet nur einen Teil der Zielbeats (z. B. die stillen Takte). */
  score(only?: (target: number) => boolean): number {
    const t = only ? this.targets.filter(only) : this.targets;
    if (!t.length) return 0;
    const sum = t.reduce((a, b) => a + (this.hit.has(b) ? POINTS[this.hit.get(b)!.grade] : 0), 0);
    return Math.round(clamp((sum - this.extras * 0.25) / t.length, 0, 1) * 100);
  }
}

/** Tempo aus Tipp-Zeiten (ms) über eine Ausgleichsgerade; null unter 4 Tipps. */
export function tapTempo(times: readonly number[]): number | null {
  const n = times.length;
  if (n < 4) return null;
  // Ausgelassene Tipps: Beat-Nummer aus dem mittleren Abstand runden statt stur zu zählen.
  const step = median(times.slice(1).map((t, i) => t - times[i]!));
  if (step <= 0) return null;
  const x = [0];
  for (let i = 1; i < n; i++) x.push(x[i - 1]! + Math.max(1, Math.round((times[i]! - times[i - 1]!) / step)));
  const mx = mean(x), my = mean(times);
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (x[i]! - mx) * (times[i]! - my); den += (x[i]! - mx) ** 2; }
  return num > 0 ? 60000 / (num / den) : null;
}

/** Punkte für eine BPM-Schätzung: bis 0,5 % voll, danach linear auf 0 bei 8 %. `octave`: halbes/doppeltes Tempo getippt. */
export function bpmScore(est: number, truth: number): { score: number; octave: -1 | 0 | 1 } {
  const rel = (e: number) => Math.abs(e - truth) / truth;
  const pts = (e: number) => Math.round(clamp(1 - (rel(e) - 0.005) / 0.075, 0, 1) * 100);
  if (rel(est * 2) < 0.08) return { score: Math.round(pts(est * 2) * 0.7), octave: -1 };
  if (rel(est / 2) < 0.08) return { score: Math.round(pts(est / 2) * 0.7), octave: 1 };
  return { score: pts(est), octave: 0 };
}

/** Phasenlage b gegen a in Beats, −0,5 … 0,5 (positiv: b ist voraus). */
export function phaseDiff(a: number, b: number): number {
  const d = b - a;
  return d - Math.round(d);
}

/** Punkte nach Abstand in Beats zu einem Zeitpunkt, der Musik-Gefühl statt Millisekunden prüft (Phrase, Übergang). */
export function beatPoints(errBeats: number): number {
  const e = Math.abs(errBeats);
  return e <= 0.25 ? 1 : e <= 0.5 ? 0.85 : e <= 1 ? 0.65 : e <= 2 ? 0.35 : 0;
}

/** Wertung für beliebige Rhythmen: Zielpunkte dürfen zwischen den Beats liegen. Das Fenster schrumpft bei dichten Noten. */
export class NoteJudge {
  private readonly hit = new Map<number, { err: number; grade: Grade }>();
  extras = 0;
  constructor(readonly targets: readonly number[], private readonly level: Level) {}
  tap(beat: number, msPerBeat: number): { target: number; err: number; grade: Grade } | null {
    if (!this.targets.length || beat < this.targets[0]! - 0.5 || beat > this.targets.at(-1)! + 0.5) return null;
    let bi = -1, bd = Infinity;
    this.targets.forEach((t, i) => { const d = Math.abs(beat - t); if (d < bd && !this.hit.has(i)) { bd = d; bi = i; } });
    if (bi < 0) { this.extras++; return { target: beat, err: 0, grade: "miss" }; }
    const t = this.targets[bi]!, gap = Math.min(t - (this.targets[bi - 1] ?? -Infinity), (this.targets[bi + 1] ?? Infinity) - t) * msPerBeat;
    const err = (beat - t) * msPerBeat, g = Math.abs(err) > gap * 0.45 ? "miss" : grade(err, this.level);
    if (g === "miss") { this.extras++; return { target: t, err, grade: g }; }
    this.hit.set(bi, { err, grade: g });
    return { target: t, err, grade: g };
  }
  get errors(): number[] { return [...this.hit.values()].map(h => h.err); }
  get hits(): number { return this.hit.size; }
  score(from = -Infinity, to = Infinity): number {
    const idx = this.targets.flatMap((t, i) => (t >= from && t < to ? [i] : []));
    if (!idx.length) return 0;
    const sum = idx.reduce((a, i) => a + (this.hit.has(i) ? POINTS[this.hit.get(i)!.grade] : 0), 0);
    return Math.round(clamp((sum - this.extras * 0.25) / idx.length, 0, 1) * 100);
  }
}
