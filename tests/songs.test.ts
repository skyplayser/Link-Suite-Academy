import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COURSES, courseWith, stepsOf } from "../src/core/curriculum";
import { anyStart, grooveStart, hasRun, lastBeat, phraseStarts, runStarts, lightWindow, phraseAt, sections, type SongInfo } from "../src/core/song";
import { alignPhrases } from "../src/core/anlz";
import { BARS, borders, choices, drops, firsts, KINDS, slice, snippet, sure } from "../src/core/structure";
import { drumBar, songInfo, SONGS } from "../src/core/synth";
import { mixable, tracksFor } from "../src/core/music";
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
    for (const s of C.flatMap(c => c.stages.flatMap(x => stepsOf(x.units)))) if (s.kind === "game") for (const id of [s.song, s.track]) if (id && !["echo", "split", "poly"].includes(s.game)) {
      const i = all.find(x => x.id === id)!, kinds = new Set(sure(i).map(p => p.kind)).size;
      if (s.game === "which" || s.game === "wave") expect(kinds, s.id).toBeGreaterThanOrEqual(4);
      if (s.game === "parts") expect(firsts(i, 6).length, s.id).toBeGreaterThanOrEqual(4);
      if (s.game === "next") expect(borders(i).length, s.id).toBeGreaterThanOrEqual(3);
      if (s.game === "count") expect(drops(i, s.level === 3 ? 24 : 32).length, s.id).toBeGreaterThanOrEqual(1);
      if (s.game === "light" || s.game === "mix") { const w = lightWindow(i, 160); expect(sections(i).filter(p => p.from > w.from && p.from < w.to).length, s.id).toBeGreaterThanOrEqual(3); }
      if (s.game === "phrase") expect(phraseStarts(i).length, s.id).toBeGreaterThanOrEqual([3, 5, 7][s.level - 1]! + 1);
      if (s.game === "drop") expect(phraseStarts(i).filter(b => b >= 32 && b + 16 < lastBeat(i)).length, s.id).toBeGreaterThanOrEqual(1);
      if (s.game === "pads" && id === s.track) { const d = i.phrases.find(p => p.kind === "drop" && p.beat % 4 === 0 && p.beat >= 40 && p.beat + 24 < lastBeat(i)); expect(d, s.id).toBeDefined(); }
    }
  });
  it("Takt-Spiele starten nur dort, wo der Beat lange genug durchläuft, und nicht immer an derselben Stelle", () => {
    const need: Record<string, number[]> = { tap: [48, 64, 80], silence: [52, 68, 84], clap: [48, 64, 64], one: [56, 72, 88] };
    for (const [g, n] of Object.entries(need)) for (const l of [1, 2, 3] as const) for (const t of tracksFor(g as "tap", l)) {
      const i = trackInfo(t), at = new Set([0, 0.3, 0.6, 0.999].map(r => anyStart(i, n[l - 1]!, () => r)));
      for (const b of at) { expect(b % 16 === 0 || i.runs!.some(r => (b - r[0]) % 16 === 0)).toBe(true); expect(i.runs!.some(([x, y]) => b >= x && b + n[l - 1]! <= y), `${t.id} ${b}`).toBe(true); expect(b + n[l - 1]!).toBeLessThan(lastBeat(i)); }
      if (l === 1 && g === "tap") expect(at.size, `${g} ${t.id}`).toBeGreaterThan(1);
    }
    for (const t of TRACKS) { expect(hasRun(trackInfo(t), 32), t.id).toBe(true); for (const [a, b] of t.runs) { expect(b).toBeGreaterThan(a); expect(b).toBeLessThanOrEqual(t.bars); } }
    expect(runStarts(songInfo(SONGS[0]!), 48)).toEqual([]);
  });
  it("Deck B: passende Partner gibt es für alle außer dem Hip-Hop-Song", () => { for (const t of TRACKS) { const m = mixable(t.id, t.bpm); expect(m.map(x => x.id)).not.toContain(t.id); expect(m.length > 0, t.id).toBe(t.id !== "song:bars1"); } });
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
