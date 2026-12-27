import { describe, expect, it } from "vitest";
import { nameParts, parseDat, parsePhrases, toGrid } from "../src/core/anlz";
import { gridOffset } from "../src/core/gridfix";
import { DeckClock } from "../src/core/liveclock";
import { AKAI, cleanMaps, padOf, parseMidi } from "../src/core/midi";
import { buildBeat, parseAnnounce, parseBeat } from "../src/core/prodjlink";
import { DEFAULTS, record, sanitize, streak } from "../src/core/progress";
import { beatAtTime, lightWindow, phraseStarts, sections, timeOfBeat } from "../src/core/song";
import { drumLoop, renderSong, songInfo, SONGS } from "../src/core/synth";
import { bpmScore, grade, phaseDiff, starsFor, TapJudge, tapTempo } from "../src/core/timing";

describe("Wertung", () => {
  it("stuft Fehler nach Level ein", () => {
    expect(grade(40, 1)).toBe("perfect"); expect(grade(-40, 3)).toBe("good"); expect(grade(150, 1)).toBe("miss");
    expect([59, 60, 80, 93].map(starsFor)).toEqual([0, 1, 2, 3]);
  });
  it("wertet jeden Zielbeat einmal und zieht Zusatz-Tipps ab", () => {
    const j = new TapJudge([8, 9, 10, 11], 1);
    expect(j.tap(3, 500)).toBeNull();
    for (const b of [8.02, 9, 9.95, 11]) j.tap(b, 500);
    expect(j.score()).toBe(100);
    j.tap(11.1, 500);
    expect(j.extras).toBe(1); expect(j.score()).toBe(94);
    expect(new TapJudge([1, 2], 1).score()).toBe(0);
  });
  it("findet das Tempo aus Tipps, auch mit Zittern und Lücke", () => {
    const len = 60000 / 124, t = [0, 1, 2, 3, 5, 6, 7, 8, 9].map((b, i) => 1000 + b * len + (i % 2 ? 9 : -9));
    expect(tapTempo(t)!).toBeCloseTo(124, 0);
    expect(tapTempo([1, 2, 3])).toBeNull();
    expect(bpmScore(124.2, 124).score).toBe(100);
    expect(bpmScore(62, 124)).toEqual({ score: 70, octave: -1 });
    expect(bpmScore(150, 124).score).toBe(0);
  });
  it("Phasenlage läuft über die Beat-Grenze", () => {
    expect(phaseDiff(3.95, 8.05)).toBeCloseTo(0.1); expect(phaseDiff(4.05, 7.95)).toBeCloseTo(-0.1);
  });
});

describe("Songs", () => {
  it("Demo-Songs: Raster, Phrasen und Kick passen zusammen", () => {
    for (const d of SONGS) {
      const s = songInfo(d);
      expect(beatAtTime(s, timeOfBeat(s, 37.25))).toBeCloseTo(37.25);
      expect(phraseStarts(s).every(b => b % 16 === 0)).toBe(true);
      const w = lightWindow(s, 160);
      expect(sections(s).filter(x => x.from > w.from && x.from < w.to).length).toBeGreaterThanOrEqual(3);
    }
    const d = SONGS.find(x => x.id === "demo:kesselhaus")!, sr = 22050, pcm = renderSong(d, sr), s = songInfo(d);
    expect(pcm.every(Number.isFinite)).toBe(true);
    expect(pcm.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toBeGreaterThan(0.5);
    expect(gridOffset(pcm, sr, s.grid)).toBe(0);
    const off = gridOffset(pcm, sr, s.grid.map(t => t - 0.03));
    expect(off).toBeGreaterThan(0.02); expect(off).toBeLessThan(0.04);
    expect(drumLoop(120, 4, sr).length).toBeGreaterThan(2 * sr);
  });
});

describe("Pro DJ Link", () => {
  it("liest Beat-Pakete und verwirft Unsinn", () => {
    const b = buildBeat({ device: 2, name: "CDJ-3000", trackBpm: 128, pitch: 1.03, bar: 3 });
    const p = parseBeat(b)!;
    expect(p).toMatchObject({ device: 2, name: "CDJ-3000", bar: 3, trackBpm: 128 });
    expect(p.bpm).toBeCloseTo(131.84, 1);
    for (let i = 0; i < 0x60; i++) expect(parseBeat(b.subarray(0, i))).toBeNull();
    for (let i = 0; i < 3000; i++) { const x = b.slice(); x[i % 96] = (i * 37) & 255; const q = parseBeat(x); if (q) expect(q.bpm).toBeLessThanOrEqual(400); }
    expect(parseAnnounce(b)).toBeNull();
  });
  it("Uhr glättet Zittern, hält die Eins und stoppt", () => {
    const c = new DeckClock(), len = 500;
    for (let i = 0; i < 40; i++) c.beat(10_000 + i * len + (i % 2 ? 6 : -6), 120, (i % 4) + 1);
    const t = 10_000 + 39 * len, b = c.beatAt(t)!;
    expect(Math.abs(phaseDiff(0, b)) * len).toBeLessThan(8);
    expect(((Math.round(b) % 4) + 4) % 4).toBe(3);
    expect(c.beatAt(t + 5000)).toBeNull();
  });
});

const tag = (id: string, head: number[], body: number[]) => {
  const h = 12 + head.length, l = h + body.length, u = (n: number) => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255];
  return [...[...id].map(c => c.charCodeAt(0)), ...u(h), ...u(l), ...head, ...body];
};
const file = (...t: number[][]) => Uint8Array.from([...tag("PMAI", Array(16).fill(0), []), ...t.flat()]);
const w = (n: number) => [n >> 8, n & 255];

describe("rekordbox", () => {
  it("liest Pfad und Beatgrid", () => {
    const beats = Array.from({ length: 128 }, (_, i) => [...w(((i + 2) % 4) + 1), ...w(12400), 0, 0, ...w(100 + i * 484)]).flat();
    const d = parseDat(file(tag("PPTH", [0, 0, 0, 0], [..."?/a.mp3"].flatMap(c => w(c.charCodeAt(0)))), tag("PQTZ", [0, 0, 0, 0, 0, 8, 0, 0, 0, 0, 0, 128], beats)))!;
    expect(d.path).toBe("?/a.mp3");
    const g = toGrid(d.grid)!;
    expect(g.shift).toBe(2); expect(g.bpm).toBe(124); expect(g.grid[1]).toBeCloseTo(0.584);
    expect(toGrid(d.grid.map((x, i) => (i === 50 ? { ...x, bar: 3 } : x)))).toBeNull();
    expect(parseDat(new Uint8Array(50))).toBeNull();
  });
  it("liest Phrasen offen und verschleiert", () => {
    const e = (i: number, beat: number, k: number) => [...w(i), ...w(beat), ...w(k), ...Array(18).fill(0)];
    const plain = tag("PSSI", [0, 0, 0, 24, ...w(3), ...w(1), ...Array(12).fill(0)], [...e(1, 1, 1), ...e(2, 33, 2), ...e(3, 65, 5)]);
    const want = [{ beat: 0, kind: "intro" }, { beat: 32, kind: "build" }, { beat: 64, kind: "drop" }];
    expect(parsePhrases(file(plain))).toEqual(want);
    const M = [0xcb, 0xe1, 0xee, 0xfa, 0xe5, 0xee, 0xad, 0xee, 0xe9, 0xd2, 0xe9, 0xeb, 0xe1, 0xe9, 0xf3, 0xe8, 0xe9, 0xf4, 0xe1];
    expect(parsePhrases(file(plain.map((v, i) => (i < 18 ? v : v ^ ((M[(i - 18) % 19]! + 3) & 255)))))).toEqual(want);
  });
  it("macht aus Dateinamen Titel", () => {
    expect(nameParts("?/52 - Martin Beispiel - Tiere.flac")).toEqual({ artist: "Martin Beispiel", title: "Tiere" });
    expect(nameParts("/Contents/Band/Album/01 Lied.mp3")).toEqual({ artist: "Band", title: "Lied" });
  });
});

describe("MIDI", () => {
  it("liest Pads und Regler", () => {
    expect(parseMidi([0x99, 36, 100])).toEqual({ t: "on", note: 36, ch: 9, vel: 100 });
    expect(parseMidi([0x99, 36, 0])!.t).toBe("off");
    expect(parseMidi([0xb0, 70, 127])).toEqual({ t: "cc", cc: 70, ch: 0, val: 1 });
    expect(parseMidi([0xb0, 123, 0])).toBeNull(); expect(parseMidi([0xf8])).toBeNull();
    expect([36, 40, 99].map(n => padOf(AKAI, n))).toEqual([1, 5, 0]);
    expect(cleanMaps({ a: { ch: 0, notes: [1] }, b: AKAI })).toEqual({ b: AKAI });
  });
});

describe("Lernstand", () => {
  it("übersteht kaputte Dateien", () => {
    expect(sanitize(null)).toEqual(DEFAULTS);
    expect(sanitize({ settings: { offsetMs: "x", ljHost: "a b/c" }, progress: { xp: -5, best: { "tap:1": 400, "../x": 1 }, done: [1, "u1-a", "u1-a"] } }).progress)
      .toMatchObject({ xp: 0, best: { "tap:1": 100 }, done: ["u1-a"] });
  });
  it("zählt Serie und Punkte", () => {
    const d = new Date(2026, 11, 27, 9);
    expect(streak({ "2026-12-26": 5, "2026-12-25": 5, "2026-12-23": 5 }, d)).toBe(2);
    const p = structuredClone(DEFAULTS.progress);
    expect(record(p, "tap:1", 85, true, 2, d)).toBe(20);
    expect(record(p, "tap:1", 70, true, 1, d)).toBe(5);
    expect(record(p, "tap:1", 20, false, 0, d)).toBe(2);
    expect(p.best["tap:1"]).toBe(85); expect(p.days["2026-12-27"]).toBe(27);
  });
});

import { COURSES, nextStep, openSteps, reviewLessons, stepsOf, weakest } from "../src/core/curriculum";
import { fits, PULSE } from "../src/core/music";
import { LESSONS } from "../src/core/lessons";
import { parseAiff } from "../src/core/aiff";
import { TRACKS } from "../src/core/tracks";
describe("Lernweg", () => {
  const stages = COURSES.flatMap(c => c.stages), all = stages.flatMap(s => s.units.flatMap(u => u.steps));
  const [a, b, c] = stages.map(s => s.units) as [typeof stages[0]["units"], typeof stages[0]["units"], typeof stages[0]["units"]];
  it("hat drei Stufen mit je 10 Kategorien, je 10 Level, dann echter Beat, Review und Wiederholung", () => {
    expect(stages.length).toBe(3);
    for (const s of stages) {
      const units = s.units.filter(u => !u.cdj);
      expect(units.length).toBe(10);
      for (const u of units) { expect(u.steps.filter(x => x.kind === "lesson" || x.kind === "game").length).toBe(11); expect(u.steps.at(-3)).toMatchObject({ real: true, id: `${u.id}:song` }); expect(u.steps.slice(-2).map(x => x.kind)).toEqual(["review", "repeat"]); }
    }
  });
  it("ist vollständig: eindeutige Schritte, vorhandene Lektionen, beide Sprachen", () => {
    const ids = all.map(s => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(sanitize({ progress: { done: ids, best: Object.fromEntries(ids.map(i => [i, 70])) } }).progress).toMatchObject({ done: ids, best: { [ids.at(-1)!]: 70 } });
    expect(LESSONS.map(l => l.id).sort()).toEqual(all.flatMap(s => (s.kind === "lesson" ? [s.lesson] : [])).sort());
    for (const l of LESSONS) { expect(l.quiz.length).toBe(3); for (const q of l.quiz) { expect(q.a[q.right]).toBeDefined(); expect(q.a.every(a => a.de && a.en)).toBe(true); expect(new Set(q.a.map(a => a.de)).size).toBe(q.a.length); } }
  });
  it("gibt nur Genres und Tempi vor, die es gibt", () => {
    for (const s of all) if (s.kind === "game" && !s.live) {
      const p = PULSE[s.game]?.[s.level - 1], d = SONGS.find(x => x.id === s.song);
      if (p) { expect(s.song, s.id).toBeUndefined(); expect(s.bpm!, s.id).toBeGreaterThanOrEqual(p[0]); expect(s.bpm!, s.id).toBeLessThanOrEqual(p[2]); }
      else if (s.game === "faster") expect(s.song).toBeUndefined();
      else { expect(d, s.id).toBeDefined(); if (s.bpm !== undefined) { expect(s.bpm!, s.id).toBeGreaterThanOrEqual(d!.range[0]); expect(s.bpm!, s.id).toBeLessThanOrEqual(d!.range[1]); } }
    }
  });
  it("spielt oft Songs: in jeder Stufe, nur passende, nie dreimal nacheinander denselben", () => {
    const g = stages.map(s => stepsOf(s.units).filter(x => x.kind === "game")), n = g.map(x => x.filter(s => s.songs).length);
    expect(n[0]).toBeGreaterThanOrEqual(45); expect(n[1]).toBeGreaterThanOrEqual(65); expect(n[2]).toBeGreaterThanOrEqual(60);
    expect(g.flat().filter(s => s.track).length).toBeGreaterThan(250);
    for (const s of g.flat()) { if (s.track) expect(fits(s.game, s.level, s.track), `${s.id} ${s.track}`).toBe(true); if (s.songs || s.real) expect(s.track, s.id).toBeDefined(); expect(s.song ?? "").not.toMatch(/^song:/); }
    for (const x of g) { const l = x.filter(s => s.songs).map(s => s.track); l.forEach((t, i) => expect(i > 1 && t === l[i - 1] && t === l[i - 2]).toBe(false)); }
    for (const s of stepsOf(a.slice(0, 1)).slice(1, 5)) expect(s).not.toHaveProperty("songs");   // ganz am Anfang nur der einfache Beat
    expect(sanitize({}).settings.music).toBe("mix"); expect(sanitize({ settings: { music: "songs" } }).settings.music).toBe("songs"); expect(sanitize({ settings: { music: 1 } }).settings.music).toBe("mix");
  });
  it("wird von Stufe zu Stufe schwerer", () => {
    const avg = (u: typeof a) => { const g = stepsOf(u).flatMap(s => (s.kind === "game" ? [s.level] : [])); return g.reduce((x, y) => x + y, 0) / g.length; };
    expect(avg(a)).toBeLessThan(1.2); expect(avg(b)).toBeGreaterThan(1.5); expect(avg(c)).toBeGreaterThan(2.4);
  });
  it("schaltet je Stufe der Reihe nach frei", () => {
    expect([...openSteps(a, [], false)]).toEqual(["l:beat"]);
    expect(openSteps(a, ["l:beat"], false).has("s1k1:2")).toBe(true);
    expect([...openSteps(b, [], false)]).toEqual(["l:timing"]);
    expect(openSteps(c, [], false).has("g:match:1:live")).toBe(true); expect(openSteps(c, [], true).has("s3k10:10")).toBe(true);
    expect(nextStep(a, ["l:beat"])!.id).toBe("s1k1:2");
    expect(nextStep(c, stepsOf(c).map(s => s.id))).toBeNull();
  });
  it("wiederholt die schwächsten Übungen und fragt auch Früheres ab", () => {
    const u = a[1]!, best = Object.fromEntries(u.steps.map(s => [s.id, 90])); best["s1k2:4"] = 61; best["s1k2:7"] = 70;
    expect(weakest(u, best).map(s => s.id)).toEqual(["s1k2:4", "s1k2:7"]);
    expect(reviewLessons(COURSES[0]!, a[0]!)).toEqual({ own: ["beat"], before: [] });
    expect(reviewLessons(COURSES[0]!, b[1]!).before.length).toBe(11);
  });
  it("liest AIFF mit 16 Bit", () => {
    const b = new Uint8Array([..."FORM\0\0\0\x36AIFFCOMM\0\0\0\x12\0\x01\0\0\0\x02\0\x10\x40\x0e\xac\x44\0\0\0\0\0\0SSND\0\0\0\x0c\0\0\0\0\0\0\0\0\x40\0\xc0\0"].map(c => c.charCodeAt(0)));
    const a = parseAiff(b.buffer)!;
    expect(a.sr).toBe(44100); expect([...a.ch[0]!]).toEqual([0.5, -0.5]);
    expect(parseAiff(new ArrayBuffer(100))).toBeNull();
  });
});

import { ClapDetector } from "../src/core/clap";
import { demoSong } from "../src/core/synth";
import { NoteJudge } from "../src/core/timing";
describe("Klatschen und Genres", () => {
  const sr = 44100, noise = (n: number, a: number) => Float32Array.from({ length: n }, (_, i) => Math.sin(i * i * 0.37 + i) * a);
  const clapAt = (buf: Float32Array, sec: number, amp = 0.4) => noise(3000, amp).forEach((v, i) => { buf[Math.round(sec * sr) + i]! += v * Math.exp(-i / 600); });
  it("erkennt Klatscher auf wenige ms genau, auch über weichem Beat", () => {
    const s = demoSong("demo:kesselhaus@120:soft")!, pcm = renderSong(s.def, sr, s.soft).slice(40 * sr, 60 * sr).map(v => v * 0.25);
    expect(new ClapDetector(sr, 0.5).push(pcm.slice())).toEqual([]);
    const at = [1, 1.5, 2.02, 2.6, 3.4, 7];
    at.forEach(t => clapAt(pcm, t));
    const got = new ClapDetector(sr, 0.5).push(pcm).map(p => p / sr);
    expect(got.length).toBe(at.length);
    got.forEach((t, i) => expect(Math.abs(t - at[i]!)).toBeLessThan(0.006));
  });
  it("Empfindlichkeit wirkt", () => {
    const b = noise(sr, 0.0005); clapAt(b, 0.5, 0.03);
    expect(new ClapDetector(sr, 0).push(b.slice()).length).toBe(0); expect(new ClapDetector(sr, 1).push(b.slice()).length).toBe(1);
  });
  it("Demo-Songs nehmen jedes Tempo und Genre an", () => {
    expect(demoSong("demo:hinterhof@84.5")!.def.bpm).toBe(84.5);
    expect(demoSong("demo:gibtsnicht")).toBeNull(); expect(demoSong("demo:basic@9999")).toBeNull();
    for (const d of SONGS) { expect(d.bpm).toBeGreaterThanOrEqual(d.range[0]); expect(d.bpm).toBeLessThanOrEqual(d.range[1]); expect(renderSong(d, 8000).every(Number.isFinite)).toBe(true); }
  });
  it("wertet Noten zwischen den Beats", () => {
    const j = new NoteJudge([0, 0.5, 1, 1.5], 1);
    for (const b of [0.02, 0.5, 1.03]) j.tap(b, 500);
    expect(j.hits).toBe(3); expect(j.score()).toBe(75);
    expect(j.tap(0.25, 500)!.grade).toBe("miss"); expect(j.extras).toBe(1);
  });
});

import { clapped } from "../src/core/i18n";
describe("Drücken oder klatschen", () => {
  it("stellt Spieltexte aufs Klatschen um, Knöpfe bleiben", () => {
    expect(["Drück mit", "Drück-Echo", "Such die Eins und drück dann alle vier Beats.", "wie oft du je Beat drückst.", "Drück „Fertig“, wenn du dir sicher bist.", "Finde das Tempo durch Mittippen."].map(clapped))
      .toEqual(["Klatsch mit", "Klatsch-Echo", "Such die Eins und klatsch dann alle vier Beats.", "wie oft du je Beat klatschst.", "Drück „Fertig“, wenn du dir sicher bist.", "Finde das Tempo durch Mitklatschen."]);
    expect(["Press Along", "Just keep pressing.", "Press “Done” when you are sure."].map(clapped)).toEqual(["Clap Along", "Just keep clapping.", "Press “Done” when you are sure."]);
  });
  it("merkt sich die Eingabe", () => { expect(sanitize({}).settings.clapBy).toBe("auto"); expect(sanitize({ settings: { clapBy: "tap" } }).settings.clapBy).toBe("tap"); expect(sanitize({ settings: { clapBy: "x" } }).settings.clapBy).toBe("auto"); });
});

import { DEFAULTS as DEF, extraDelay, setDelay, setExtraDelay, setOutDelay, steadyShift } from "../src/core/progress";
describe("Verzögerung je Eingabe", () => {
  it("Messen rückt Tasten und Pads gemeinsam, das eigene Timing nur die benutzte Eingabe", () => {
    const s = structuredClone(DEF.settings);
    setDelay(s, "key", 90, true); expect([s.offsetMs, s.padOffsetMs, s.calibrated]).toEqual([90, 90, true]);
    setDelay(s, "pad", 90 - 35); expect([s.offsetMs, s.padOffsetMs]).toEqual([90, 55]);
    setDelay(s, "key", 100, true); expect([s.offsetMs, s.padOffsetMs]).toEqual([100, 65]);
    setDelay(s, "clap", 131.4); expect([s.offsetMs, s.micOffsetMs]).toEqual([100, 131]);
    expect(sanitize({ settings: { offsetMs: 128 } }).settings.padOffsetMs).toBe(128);
  });
  it("Von Hand: Tonausgabe rückt alles, Mikrofon und MIDI zählen dazu", () => {
    const s = structuredClone(DEF.settings), v = () => [s.offsetMs, extraDelay(s, "clap"), extraDelay(s, "pad")];
    expect(v()).toEqual([0, 0, 0]); setOutDelay(s, 80); expect(v()).toEqual([80, 0, 0]); expect([s.micOffsetMs, s.padOffsetMs]).toEqual([80, 80]); expect(s.micCalibrated).toBe(false);
    setExtraDelay(s, "clap", 25); setExtraDelay(s, "pad", -10); setOutDelay(s, 100.4); expect(v()).toEqual([100, 25, -10]); expect(s.calibrated && s.micCalibrated).toBe(true);
    setOutDelay(s, 5000); expect(s.offsetMs).toBe(1200);
  });
  it("bietet den Ausgleich nur an, wenn jemand gleichmäßig versetzt ist", () => {
    expect(steadyShift({ ms: -34.6, spread: 12, n: 32 })).toBe(-35); expect(steadyShift({ ms: -34, spread: 40, n: 32 })).toBe(0);
    expect(steadyShift({ ms: 4, spread: 5, n: 32 })).toBe(0); expect(steadyShift({ ms: -34, spread: 12, n: 4 })).toBe(0);
  });
});
