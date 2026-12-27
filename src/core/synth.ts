// Eigene Übungssongs, komplett im Programm erzeugt (keine fremde Musik, keine Samples). EPL-2.0, Link-Suite.
import { T, type Txt } from "./i18n";
import type { Phrase, Section, SongInfo } from "./song";

export interface SongDef {
  id: string; title: string; artist: string; bpm: number; seed: number;
  /** Grundton als MIDI-Note (Bass) und Akkordfolge in Halbtönen über dem Grundton, je Takt. */
  root: number; chords: readonly (readonly number[])[];
  /** Abschnitte in Takten. */
  form: readonly (readonly [Section, number])[];
  bass: "off" | "roll" | "long" | "sub" | "none";
  lead: readonly number[];
  genre: Txt; style: Style;
  /** Üblicher Tempobereich des Genres in BPM. */
  range: readonly [number, number];
}
export type Style = "four" | "hiphop" | "dembow" | "dnb";
/** Schläge je Takt in Beats: Bassdrum, Snare/Klatsche, Hi-Hat. */
const DRUMS: Record<Style, { k: readonly number[]; s: readonly number[]; h: readonly number[] }> = {
  four: { k: [0, 1, 2, 3], s: [1, 3], h: [0.5, 1.5, 2.5, 3.5] },
  hiphop: { k: [0, 1.75, 2.5], s: [1, 3], h: [0, 0.58, 1, 1.58, 2, 2.58, 3, 3.58] },
  dembow: { k: [0, 1, 2, 3], s: [0.75, 1.5, 2.75, 3.5], h: [0.5, 1, 2.5, 3] },
  dnb: { k: [0, 2.5], s: [1, 3], h: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] },
};

const MIN = [0, 3, 7], MAJ = [0, 4, 7];
const ch = (o: number, q: readonly number[]) => q.map(n => n + o);
export const BASIC = "demo:basic";
export const SONGS: readonly SongDef[] = [
  { id: BASIC, title: T("Einfacher Beat", "Basic beat").de, artist: "Link-Suite Academy", genre: T("Einfacher Beat", "Basic beat"), style: "four", range: [70, 180], bpm: 120, seed: 2, root: 33, bass: "none",
    chords: [ch(0, MIN), ch(0, MIN), ch(-4, MAJ), ch(-2, MAJ)], lead: [12, 15, 19, 15, 12, 15, 19, 15],
    // Zum Zählenlernen: Jeder Teil hat 8 oder 16 Takte, keine halben Phrasen.
    form: [["intro", 8], ["verse", 8], ["build", 8], ["drop", 16], ["break", 8], ["build", 8], ["drop", 16], ["outro", 8]] },
  { id: "demo:hinterhof", title: "Hinterhof", artist: "Link-Suite Academy", genre: T("Hip-Hop", "Hip-hop"), style: "hiphop", range: [78, 104], bpm: 90, seed: 23, root: 31, bass: "sub",
    chords: [ch(0, MIN), ch(-4, MAJ), ch(0, MIN), ch(-2, MAJ)], lead: [12, 15, 12, 19, 22, 19, 15, 12],
    form: [["intro", 4], ["verse", 16], ["build", 4], ["drop", 16], ["break", 8], ["drop", 16], ["outro", 4]] },
  { id: "demo:hafenfest", title: "Hafenfest", artist: "Link-Suite Academy", genre: T("Reggaeton", "Reggaeton"), style: "dembow", range: [86, 106], bpm: 96, seed: 29, root: 33, bass: "sub",
    chords: [ch(0, MIN), ch(-4, MAJ), ch(3, MAJ), ch(-2, MAJ)], lead: [12, 19, 15, 12, 22, 19, 15, 19],
    form: [["intro", 8], ["verse", 8], ["build", 4], ["drop", 16], ["break", 8], ["build", 4], ["drop", 16], ["outro", 8]] },
  { id: "demo:lampenfieber", title: "Lampenfieber", artist: "Link-Suite Academy", genre: T("Pop / Disco", "Pop / disco"), style: "four", range: [100, 124], bpm: 112, seed: 3, root: 33, bass: "long",
    chords: [ch(0, MIN), ch(-4, MAJ), ch(3, MAJ), ch(-2, MAJ)], lead: [12, 15, 19, 15, 22, 19, 15, 12],
    form: [["intro", 8], ["verse", 8], ["build", 4], ["drop", 16], ["break", 8], ["build", 4], ["drop", 16], ["outro", 8]] },
  { id: "demo:kesselhaus", title: "Kesselhaus", artist: "Link-Suite Academy", genre: T("House", "House"), style: "four", range: [116, 130], bpm: 124, seed: 7, root: 31, bass: "off",
    chords: [ch(0, MIN), ch(0, MIN), ch(-4, MAJ), ch(-2, MAJ)], lead: [12, 12, 19, 12, 15, 12, 22, 19],
    form: [["intro", 8], ["build", 8], ["drop", 16], ["break", 8], ["build", 8], ["drop", 16], ["outro", 8]] },
  { id: "demo:nebelmaschine", title: "Nebelmaschine", artist: "Link-Suite Academy", genre: T("Techno", "Techno"), style: "four", range: [126, 150], bpm: 130, seed: 11, root: 29, bass: "roll",
    chords: [ch(0, MIN), ch(0, MIN), ch(1, MAJ), ch(0, MIN)], lead: [12, 24, 13, 12, 19, 12, 13, 24],
    form: [["intro", 8], ["verse", 8], ["build", 8], ["drop", 16], ["break", 8], ["build", 4], ["drop", 16], ["outro", 8]] },
  { id: "demo:sonnenaufgang", title: "Sonnenaufgang", artist: "Link-Suite Academy", genre: T("Trance", "Trance"), style: "four", range: [130, 146], bpm: 138, seed: 19, root: 33, bass: "roll",
    chords: [ch(0, MIN), ch(-4, MAJ), ch(-2, MAJ), ch(3, MAJ)], lead: [24, 19, 15, 24, 27, 24, 19, 15],
    form: [["intro", 8], ["build", 8], ["drop", 16], ["break", 16], ["build", 8], ["drop", 16], ["outro", 8]] },
  { id: "demo:tunnelblick", title: "Tunnelblick", artist: "Link-Suite Academy", genre: T("Drum and Bass", "Drum and bass"), style: "dnb", range: [164, 180], bpm: 174, seed: 31, root: 29, bass: "sub",
    chords: [ch(0, MIN), ch(0, MIN), ch(-4, MAJ), ch(3, MAJ)], lead: [24, 19, 15, 19, 27, 24, 19, 15],
    form: [["intro", 8], ["verse", 8], ["build", 8], ["drop", 32], ["break", 16], ["build", 8], ["drop", 32], ["outro", 8]] },
];

/** „demo:kesselhaus@126.5:soft“ → Song mit eigenem Tempo; soft = ohne Klatsche und Hi-Hats, damit das Mikrofon nur dich hört. */
export function demoSong(id: string): { def: SongDef; soft: boolean } | null {
  const m = /^(demo:[a-z]+)(?:@(\d{2,3}(?:\.\d+)?))?(:soft)?$/.exec(id), d = m && SONGS.find(s => s.id === m[1]);
  if (!d) return null;
  const bpm = m[2] ? Math.max(50, Math.min(220, Number(m[2]))) : d.bpm;
  return { def: { ...d, id, bpm }, soft: !!m[3] };
}

/** Vorlauf vor dem ersten Beat in Sekunden. */
const LEAD_IN = 0.1;

export function songInfo(d: SongDef): SongInfo {
  const bars = d.form.reduce((a, [, n]) => a + n, 0), spb = 60 / d.bpm;
  const phrases: Phrase[] = [];
  let bar = 0;
  for (const [kind, n] of d.form) { phrases.push({ beat: bar * 4, kind }); bar += n; }
  return { id: d.id, title: d.title, artist: d.artist, bpm: d.bpm, shift: 0, phrases,
    grid: Array.from({ length: bars * 4 + 1 }, (_, i) => LEAD_IN + i * spb) };
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
function rng(seed: number): () => number {                      // xorshift32, damit jeder Song immer gleich klingt
  let s = seed * 2654435761 >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 2 ** 31 - 1; };
}

function kick(sr: number, soft = false): Float32Array {
  const o = new Float32Array(Math.round(sr * 0.32));
  for (let i = 0, ph = 0; i < o.length; i++) {
    const t = i / sr;
    ph += (2 * Math.PI * (47 + 130 * Math.exp(-t * 32))) / sr;
    o[i] = Math.sin(ph) * Math.exp(-t * 9) * Math.min(1, (o.length - i) / 400) + (soft ? 0 : 0.35) * Math.sin(2 * Math.PI * 1900 * t) * Math.exp(-t * 500);
    if (soft) o[i]! *= Math.min(1, i / (sr * 0.003));
  }
  return o;
}
function noise(sr: number, sec: number, decay: number, hp: number, r: () => number, bursts = 1): Float32Array {
  const o = new Float32Array(Math.round(sr * sec)), k = 1 - Math.exp((-2 * Math.PI * hp) / sr);
  for (let i = 0, lp = 0; i < o.length; i++) {
    const t = i / sr, x = r();
    lp += k * (x - lp);
    let e = Math.exp(-t * decay);
    for (let b = 1; b < bursts; b++) if (t < b * 0.011) { e *= 0.4 + 0.6 * Math.exp(-((t % 0.011) * 300)); break; }
    o[i] = (x - lp) * e;
  }
  return o;
}
/** Sägezahn-Stapel mit Tiefpass; cut fällt von cut auf cut·0,3 ab, wenn pluck. */
function saw(sr: number, sec: number, notes: readonly number[], cut: number, pluck: boolean, detune: number): Float32Array {
  const o = new Float32Array(Math.round(sr * sec));
  const osc = notes.flatMap(n => [-detune, 0, detune].map((d, i) => ({ p: (i * 0.37 + n * 0.13) % 1, f: hz(n + d) / sr })));
  let a = 0, b = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    let x = 0;
    for (const v of osc) { v.p = (v.p + v.f) % 1; x += 2 * v.p - 1; }
    const c = pluck ? cut * (0.3 + 0.7 * Math.exp(-t * 14)) : cut, k = 1 - Math.exp((-2 * Math.PI * c) / sr);
    a += k * (x / osc.length - a); b += k * (a - b);
    o[i] = b * Math.min(1, i / (sr * (pluck ? 0.002 : 0.04))) * Math.min(1, (o.length - i) / (sr * (pluck ? 0.01 : 0.05))) * (pluck ? Math.exp(-t * 5) : 1);
  }
  return o;
}

const mix = (out: Float32Array, s: Float32Array, at: number, g: number) => {
  const n = Math.min(s.length, out.length - at);
  for (let i = Math.max(0, -at); i < n; i++) out[at + i]! += s[i]! * g;
};

/** Song als Mono-PCM. */
export function renderSong(d: SongDef, sr = 44100, soft = false): Float32Array {
  const info = songInfo(d), spb = 60 / d.bpm, r = rng(d.seed);
  const out = new Float32Array(Math.ceil((info.grid.at(-1)! + 2.5) * sr));
  const D = DRUMS[d.style], K = kick(sr, soft), C = noise(sr, 0.28, 17, 900, r, 3), H = noise(sr, 0.09, 55, 7000, r), O = noise(sr, 0.2, 18, 6000, r), X = noise(sr, 2.2, 1.9, 3500, r), S = noise(sr, 0.13, 30, 1400, r);
  const memo = new Map<string, Float32Array>();
  const get = (k: string, f: () => Float32Array) => { let v = memo.get(k); if (!v) memo.set(k, (v = f())); return v; };
  const at = (beat: number) => Math.round((LEAD_IN + beat * spb) * sr);
  let bar0 = 0;
  for (const [kind, bars] of d.form) {
    const hot = kind === "drop";
    if (!soft && bar0 > 0 && (hot || kind === "break" || kind === "outro")) mix(out, X, at(bar0 * 4), hot ? 0.34 : 0.2);
    for (let b = 0; b < bars; b++) {
      const bar = bar0 + b, chord = d.chords[bar % d.chords.length]!, first = bar * 4, last = b === bars - 1;
      const late = b >= bars / 2, root = d.root + chord[0]!;
      const drums = kind === "drop" || kind === "verse" || kind === "intro" || kind === "outro" || (kind === "build" && !last);
      const bassOn = hot || kind === "verse" || (kind === "outro" && !late), hats = hot || kind === "verse" || (kind === "intro" && late) || (kind === "outro" && !late);
      if (drums) for (const x of D.k) mix(out, K, at(first + x), 0.85);
      if (!soft) {
        if (hot || kind === "verse") for (const x of D.s) mix(out, C, at(first + x), 0.42);
        if (hats) for (const x of D.h) mix(out, d.style === "four" ? O : H, at(first + x), d.style === "four" ? 0.26 : 0.3);
        if (hot && d.style === "four" && d.bass !== "none") for (let x = 0; x < 4; x += 0.25) if (x % 1 !== 0.5) mix(out, H, at(first + x), 0.15);
        if (kind === "build" && b >= bars - 2) for (let x = 0; x < 4; x += last ? 0.25 : 0.5) mix(out, S, at(first + x), 0.16 + 0.05 * Math.floor(x) + (last ? 0.1 : 0));
      }
      if (bassOn) {
        const [len, on] = d.bass === "off" ? [0.42, [0.5, 1.5, 2.5, 3.5]] : d.bass === "roll" ? [0.22, [0.25, 0.5, 0.75, 1.25, 1.5, 1.75, 2.25, 2.5, 2.75, 3.25, 3.5, 3.75]]
          : d.bass === "long" ? [0.8, [1.5, 2, 3]] : d.bass === "sub" ? [d.style === "dnb" ? 1.4 : 0.9, D.k.filter(x => x % 1 !== 0 || x === 0)] : [0, []];
        for (const x of on) mix(out, get(`b${root}`, () => saw(sr, spb * len, [root, root + 12], d.bass === "sub" ? 300 : 420, true, 0.03)), at(first + x), 0.64);
      }
      // Flächen: im Break laut, im Drop unter den Drums, im Aufbau heller werdend.
      const pad = kind === "break" ? 0.42 : kind === "build" ? 0.2 + 0.2 * (b / bars) : hot ? 0.2 : kind === "verse" ? 0.13 : 0;
      if (pad) {
        const cut = kind === "build" ? 500 + 2600 * (b / bars) : kind === "break" ? 1100 : 1700;
        mix(out, get(`p${chord.join()}${Math.round(cut)}`, () => saw(sr, spb * 4, chord.map(n => d.root + 24 + n), cut, false, 0.09)), at(first), pad);
      }
      if (!soft && (hot || (kind === "break" && late))) for (let e = 0; e < 8; e++) {
        const n = d.root + 24 + d.lead[(e + (bar % 2) * 3) % 8]!;
        mix(out, get(`m${n}`, () => saw(sr, spb * 0.45, [n], 3200, true, 0.06)), at(first + e / 2), hot ? 0.3 : 0.2);
      }
    }
    if (kind === "build" && !soft) {                                     // Rauschen steigt bis zum Drop
      const a = at(bar0 * 4), n = at((bar0 + bars) * 4) - a;
      for (let i = 0, lp = 0; i < n; i++) { const p = i / n, x = r(); lp += (0.02 + 0.3 * p * p) * (x - lp); out[a + i]! += (x - lp) * 0.12 * p * p; }
    }
    bar0 += bars;
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i]! * 0.95) * 0.8;
  return out;
}

/** Kurzer Trommel-Takt für Tempo-Vergleiche: gleiche Klänge bei jedem Tempo, das Tempo ist nur am Abstand hörbar. */
export function drumLoop(bpm: number, beats: number, sr = 44100): Float32Array {
  const spb = 60 / bpm, r = rng(5), out = new Float32Array(Math.ceil(beats * spb * sr + sr * 0.35));
  const K = kick(sr), O = noise(sr, 0.12, 30, 6000, r), C = noise(sr, 0.25, 18, 900, r, 3);
  for (let b = 0; b < beats; b++) {
    mix(out, K, Math.round(b * spb * sr), 0.75);
    mix(out, O, Math.round((b + 0.5) * spb * sr), 0.2);
    if (b % 2) mix(out, C, Math.round(b * spb * sr), 0.3);
  }
  return out;
}
/** Trommeln nach Noten: [Sechzehntel, Klang]. Gleicher Klang klingt immer gleich, egal auf welchem Beat. */
export function drumBar(bpm: number, hits: readonly (readonly [number, "k" | "s" | "h" | "o" | "t"])[], beats: number, sr = 44100): Float32Array {
  const step = (15 / bpm) * sr, r = rng(5), out = new Float32Array(Math.ceil(beats * 4 * step + sr * 0.3));
  const V = { k: kick(sr), s: noise(sr, 0.25, 18, 900, r, 3), h: noise(sr, 0.09, 55, 7000, r), o: noise(sr, 0.24, 14, 6000, r), t: tock(sr, 700) }, G = { k: 0.75, s: 0.34, h: 0.24, o: 0.24, t: 0.4 };
  for (const [n, v] of hits) mix(out, V[v], Math.round(n * step), G[v]);
  return out;
}
/** Kurzer Klick (Kalibrierung, Demo-Player). */
export const clickSound = (sr = 44100, soft = false): Float32Array => kick(sr, soft).map(v => v * 0.7);
/** Kurzer Holzton für vorgespielte Rhythmen. */
export function tock(sr = 44100, hz = 880): Float32Array {
  return Float32Array.from({ length: Math.round(sr * 0.12) }, (_, i) => Math.sin((2 * Math.PI * hz * i) / sr) * Math.exp((-i / sr) * 45) * Math.min(1, i / (sr * 0.001)) * 0.7);
}
