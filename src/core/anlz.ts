// rekordbox-Analysedateien (ANLZ0000.DAT / .EXT) lesen: Dateipfad (PPTH), Beatgrid (PQTZ), Phrasen (PSSI).
// Format nach Deep Symmetry „dysentery“ (anlz.adoc); kein Code übernommen. Nur lesen. EPL-2.0, Link-Suite.
import type { Phrase, Section } from "./song";

export interface GridBeat { bar: number; bpm: number; t: number }

const u16 = (b: Uint8Array, o: number) => (b[o]! << 8) | b[o + 1]!;
const u32 = (b: Uint8Array, o: number) => ((b[o]! << 24) | (b[o + 1]! << 16) | (b[o + 2]! << 8) | b[o + 3]!) >>> 0;

function* tags(b: Uint8Array): Generator<{ id: string; b: Uint8Array; head: number }> {
  if (b.length < 28 || String.fromCharCode(...b.subarray(0, 4)) !== "PMAI") return;
  for (let o = u32(b, 4); o + 12 <= b.length;) {
    const head = u32(b, o + 4), len = u32(b, o + 8);
    if (len < 12 || head > len || o + len > b.length) return;
    yield { id: String.fromCharCode(...b.subarray(o, o + 4)), b: b.subarray(o, o + len), head };
    o += len;
  }
}

/** .DAT: Pfad („/Contents/…“ auf Sticks, „?/Datei“ in der Bibliothek) und Beatgrid. */
export function parseDat(buf: Uint8Array): { path: string; grid: GridBeat[] } | null {
  let path = "";
  const grid: GridBeat[] = [];
  for (const { id, b, head } of tags(buf)) {
    if (id === "PPTH" && head >= 16) for (let o = head; o + 1 < b.length; o += 2) { const c = u16(b, o); if (!c) break; path += String.fromCharCode(c); }
    if (id === "PQTZ" && head >= 24) {
      const n = Math.min(u32(b, 20), Math.floor((b.length - head) / 8));
      for (let i = 0; i < n; i++) { const o = head + i * 8; grid.push({ bar: u16(b, o), bpm: u16(b, o + 2) / 100, t: u32(b, o + 4) / 1000 }); }
    }
  }
  return path ? { path, grid } : null;
}

const MASK = [0xcb, 0xe1, 0xee, 0xfa, 0xe5, 0xee, 0xad, 0xee, 0xe9, 0xd2, 0xe9, 0xeb, 0xe1, 0xe9, 0xf3, 0xe8, 0xe9, 0xf4, 0xe1];

function sectionOf(mood: number, kind: number): Section | null {
  if (mood === 1) return ({ 1: "intro", 2: "build", 3: "break", 5: "drop", 6: "outro" } as Record<number, Section>)[kind] ?? null;
  if (kind === 1) return "intro";
  if (kind >= 2 && kind <= 7) return "verse";
  return ({ 8: "break", 9: "drop", 10: "outro" } as Record<number, Section>)[kind] ?? null;
}

/** .EXT: Phrasen; `beat` ist hier 0-basiert im Beatgrid. Leer, wenn keine Phrasenanalyse da ist. */
export function parsePhrases(buf: Uint8Array): Phrase[] {
  for (const { id, b: raw, head } of tags(buf)) {
    if (id !== "PSSI" || head < 32 || u32(raw, 12) !== 24) continue;
    const n = u16(raw, 16), b = raw.slice();
    let mood = u16(b, 18);
    if (mood < 1 || mood > 3) {                                 // seit rekordbox 6 verschleiert
      for (let i = 18; i < b.length; i++) b[i]! ^= (MASK[(i - 18) % 19]! + n) & 255;
      mood = u16(b, 18);
      if (mood < 1 || mood > 3) return [];
    }
    const out: Phrase[] = [];
    for (let i = 0; i < n && head + i * 24 + 6 <= b.length; i++) {
      const o = head + i * 24, kind = sectionOf(mood, u16(b, o + 4)), beat = u16(b, o + 2) - 1;
      if (!kind || beat < 0 || (out.length && beat <= out.at(-1)!.beat)) return [];
      out.push({ beat, kind });
    }
    return out;
  }
  return [];
}

/** Gitter prüfen und in Songform bringen; null, wenn zu kurz oder die Takte nicht durchlaufen. */
export function toGrid(g: readonly GridBeat[]): { grid: number[]; shift: number; bpm: number } | null {
  if (g.length < 96) return null;
  for (let i = 0; i < g.length; i++) {
    if (g[i]!.bar < 1 || g[i]!.bar > 4) return null;
    if (i && (g[i]!.bar !== (g[i - 1]!.bar % 4) + 1 || g[i]!.t <= g[i - 1]!.t)) return null;
  }
  const bpm = g[g.length >> 1]!.bpm;
  return bpm >= 50 && bpm <= 220 ? { grid: g.map(x => x.t), shift: g[0]!.bar - 1, bpm } : null;
}

/** „03 - Artist - Titel.mp3“ → Titel und Artist, so gut es der Dateiname hergibt. */
export function nameParts(path: string): { title: string; artist: string } {
  const seg = path.split(/[\\/]/), file = seg.at(-1)!.replace(/\.[a-z0-9]{2,5}$/i, "");
  const clean = file.replace(/^\d{1,3}(\s*[-.]\s*|\s+)(?=\S)/, "");
  const m = /^(.+?)\s+-\s+(.+)$/.exec(clean);
  if (m) return { artist: m[1]!.trim(), title: m[2]!.trim() };
  const i = seg.indexOf("Contents");
  const folder = i >= 0 && seg.length > i + 2 ? seg[i + 1]! : "";
  return { title: clean.trim() || file, artist: folder === "UnknownArtist" ? "" : folder };
}

/** Beginnt ein Song exakt bei 0,000 s, zählt rekordbox seine Phrasen einen Beat zu früh: Dann liegen fast alle auf der Vier statt der Eins. */
export function alignPhrases(p: readonly Phrase[]): Phrase[] {
  const rest = p.filter(x => x.beat > 0), late = rest.filter(x => x.beat % 4 === 3).length;
  return rest.length >= 3 && late > rest.length * 0.7 ? p.map(x => (x.beat > 0 ? { ...x, beat: x.beat + 1 } : x)) : [...p];
}
