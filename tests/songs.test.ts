import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COURSES, courseWith, stepsOf } from "../src/core/curriculum";
import { grooveStart, lastBeat, lightWindow, phraseAt, sections, type SongInfo } from "../src/core/song";
import { alignPhrases } from "../src/core/anlz";
import { BARS, borders, choices, drops, firsts, KINDS, slice, snippet, sure } from "../src/core/structure";
import { drumBar, songInfo, SONGS } from "../src/core/synth";
import { trackFile, trackInfo, TRACKS } from "../src/core/tracks";

const all: SongInfo[] = [...TRACKS.map(trackInfo), ...SONGS.map(songInfo)];
describe("Übungssongs", () => {
  it("haben Datei, eindeutige Namen und Teile in aufsteigender Reihenfolge", () => {
    expect(new Set(TRACKS.map(t => t.id)).size).toBe(TRACKS.length); expect(new Set(TRACKS.map(t => t.title)).size).toBe(TRACKS.length);
    for (const d of TRACKS) {
      if (existsSync("public/songs/fader1.opus")) expect(existsSync(`public/songs/${trackFile(d)}`), d.id).toBe(true); // im Quellcode fehlen die Songs
      expect(d.id).toMatch(/^song:[a-z]+\d$/);
      expect(d.parts[0]![0]).toBe(0); d.parts.forEach(([b], i) => expect(b).toBeGreaterThan(d.parts[i - 1]?.[0] ?? -1)); expect(d.parts.at(-1)![0]).toBeLessThan(d.bars);
      expect(grooveStart(trackInfo(d), 48)).toBe(d.groove * 4);
    }
  });
  it("fragen nie nach unbestätigten Teilen", () => {
    for (const s of all) {
      const bad = sections(s).filter(p => p.maybe), hits = (a: number, b: number) => bad.some(p => a < p.to && b > p.from);
      for (const p of sure(s)) for (const n of [8, 16]) for (const r of [0, 0.5, 0.999]) { const at = snippet(p, n, () => r); expect(at % 4).toBe(0); expect(at).toBeGreaterThanOrEqual(p.from); expect(at + n, `${s.id} ${p.kind}`).toBeLessThanOrEqual(p.to); expect(hits(at, at + n)).toBe(false); }
      for (const b of borders(s)) { expect(hits(b.at - 8, b.at + 8)).toBe(false); expect(b.before.to).toBe(b.at); }
      for (const d of drops(s)) expect(phraseAt(s, d)).toMatchObject({ beat: d, kind: "drop" });
      const w = lightWindow(s, 160); expect(hits(w.from, w.to), s.id).toBe(false); expect(w.to).toBeLessThan(lastBeat(s)); expect(w.to - w.from).toBeGreaterThanOrEqual(47);
    }
  });
  it.each([["mit Songs", true], ["ohne Songdateien", false]])("reichen für jedes Spiel im Lernweg, das sie benutzt (%s)", (_n, have) => {
    const C = COURSES.map(c => courseWith(c, new Set(have ? TRACKS.map(t => t.id) : [])));
    if (!have) expect(JSON.stringify(C)).not.toContain("song:");
    expect(C.flatMap(c => c.stages.flatMap(x => stepsOf(x.units))).map(s => s.id)).toEqual(COURSES.flatMap(c => c.stages.flatMap(x => stepsOf(x.units))).map(s => s.id));
    for (const s of C.flatMap(c => c.stages.flatMap(x => stepsOf(x.units)))) if (s.kind === "game" && s.song) {
      const i = all.find(x => x.id === s.song)!, kinds = new Set(sure(i).map(p => p.kind)).size;
      if (s.game === "which" || s.game === "wave") expect(kinds, s.id).toBeGreaterThanOrEqual(4);
      if (s.game === "parts") expect(firsts(i, 6).length, s.id).toBeGreaterThanOrEqual(4);
      if (s.game === "next") expect(borders(i).length, s.id).toBeGreaterThanOrEqual(3);
      if (s.game === "count") expect(drops(i, s.level === 3 ? 24 : 32).length, s.id).toBeGreaterThanOrEqual(1);
      if (s.game === "light" || s.game === "mix") { const w = lightWindow(i, 160); expect(sections(i).filter(p => p.from > w.from && p.from < w.to).length, s.id).toBeGreaterThanOrEqual(3); }
    }
  });
  it("Takt-Spiele im Lernweg haben ab dem Startpunkt genug durchlaufenden Beat", () => {
    const need: Record<string, number[]> = { tap: [48, 64, 80], silence: [52, 68, 84], clap: [48, 64, 64], one: [56, 72, 88] };
    for (const s of COURSES.flatMap(c => c.stages.flatMap(x => stepsOf(x.units)))) if (s.kind === "game" && need[s.game]) {
      const d = TRACKS.find(t => t.id === s.song); if (d) expect(grooveStart(trackInfo(d), need[s.game]![s.level - 1]!), `${s.id} ${s.game} ${d.id}`).toBe(d.groove * 4);
    }
    expect(new Set(COURSES.flatMap(c => c.stages.flatMap(x => stepsOf(x.units))).flatMap(s => (s.kind === "game" && s.song?.startsWith("song:") ? [s.song] : []))).size).toBe(TRACKS.length);
  });
  it("gleicht einen später liegenden Kick im Raster aus", () => {
    const d = TRACKS.find(t => t.late)!, g = trackInfo(d).grid, at = d.late![0] * 4, spb = 60 / d.bpm;
    expect(g[at]! - g[at - 1]!).toBeCloseTo(spb + d.late![1], 6); expect(g[at + 1]! - g[at]!).toBeCloseTo(spb, 6); expect(g[at - 1]! - g[at - 2]!).toBeCloseTo(spb, 6);
  });
  it("Antworten enthalten immer die richtige, in fester Reihenfolge und ohne Doppelte", () => {
    for (const k of KINDS) for (let n = 3; n <= 5; n++) { const c = choices(k, KINDS, n); expect(c.length).toBe(n); expect(c).toContain(k); expect(c).toEqual(KINDS.filter(x => c.includes(x))); }
  });
  it("Beat sortieren hat nur eine Lösung: Alle vier Schnipsel klingen verschieden", () => {
    for (const lv of BARS) for (const b of lv) {
      const s = [0, 1, 2, 3].map(i => slice(b, i)); expect(new Set(s.map(x => JSON.stringify([...x].sort()))).size, JSON.stringify(b)).toBe(4);
      for (const x of s) { expect(x.length).toBeGreaterThan(0); expect(drumBar(100, x, 1, 8000).some(v => Math.abs(v) > 0.05)).toBe(true); }
    }
  });
  it("rückt rekordbox-Phrasen auf die Eins, wenn sie alle einen Beat zu früh liegen", () => {
    const p = (...b: number[]) => b.map(beat => ({ beat, kind: "drop" as const })), at = (x: { beat: number }[]) => x.map(q => q.beat);
    expect(at(alignPhrases(p(0, 79, 95, 127, 159)))).toEqual([0, 80, 96, 128, 160]);
    expect(at(alignPhrases(p(0, 32, 64, 95)))).toEqual([0, 32, 64, 95]); expect(at(alignPhrases(p(1, 64, 96, 128)))).toEqual([1, 64, 96, 128]); expect(alignPhrases([])).toEqual([]);
  });
});
