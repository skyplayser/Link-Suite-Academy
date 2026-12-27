// Eigene Musik: rekordbox-Bibliothek und USB-Sticks über die Analysedateien (ANLZ). Nur lesen, nie schreiben.
// Der Renderer bekommt Kennungen, keine freien Pfade: laden lässt sich nur, was hier gefunden wurde. EPL-2.0, Link-Suite.
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { alignPhrases, nameParts, parseDat, parsePhrases, toGrid } from "../core/anlz";
import type { SongInfo } from "../core/song";

export interface TrackRow { id: string; title: string; artist: string; bpm: number; phrases: boolean; from: "rekordbox" | "stick" }
interface Entry extends TrackRow { file: string; dat: string }

/** Formate, die Chromium dekodiert (ALAC in .m4a fällt erst beim Laden auf). */
const AUDIO = /\.(mp3|m4a|mp4|aac|wav|flac|ogg|aiff?)$/i;
const exists = (p: string) => fs.access(p).then(() => true, () => false);

export const rekordboxShare = (): string => (process.platform === "win32"
  ? path.join(process.env.APPDATA ?? os.homedir(), "Pioneer", "rekordbox", "share")
  : path.join(os.homedir(), "Library", "Pioneer", "rekordbox", "share"));

async function walk(dir: string, visit: (dir: string, files: string[]) => void, depth = 12): Promise<void> {
  const list = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  visit(dir, list.filter(e => e.isFile()).map(e => e.name));
  if (depth > 0) for (const e of list) if (e.isDirectory() && !e.name.startsWith(".")) await walk(path.join(dir, e.name), visit, depth - 1);
}

/** Eingesteckte Laufwerke mit rekordbox-Export. */
export async function findSticks(): Promise<string[]> {
  const roots = process.platform === "win32"
    ? [..."DEFGHIJKLMNOPQRSTUVWXYZ"].map(l => `${l}:\\`)
    : (await fs.readdir("/Volumes").catch(() => [] as string[])).map(n => path.join("/Volumes", n));
  const ok = await Promise.all(roots.map(r => exists(path.join(r, "PIONEER", "USBANLZ"))));
  return roots.filter((_, i) => ok[i]);
}

export class Library {
  private readonly byId = new Map<string, Entry>();
  get rows(): TrackRow[] {
    return [...this.byId.values()].map(({ file: _f, dat: _d, ...r }) => r).sort((a, b) => (a.artist + a.title).localeCompare(b.artist + b.title, "de"));
  }

  /** Alles neu einlesen; `progress` meldet die Zahl gelesener Analysedateien. */
  async scan(musicDir: string, progress: (n: number) => void, share = rekordboxShare(), sticks?: string[]): Promise<{ rekordbox: number; sticks: number; noFile: number }> {
    this.byId.clear();
    const res = { rekordbox: 0, sticks: 0, noFile: 0 };
    let read = 0;
    const tick = () => { if (++read % 200 === 0) progress(read); };
    for (const root of sticks ?? await findSticks()) res.sticks += await this.addAll(root, "stick", async p => {
      const f = path.resolve(root, "." + p.replace(/\\/g, "/"));
      return f.startsWith(path.resolve(root) + path.sep) && await exists(f) ? f : null;
    }, tick, () => res.noFile++);
    if (musicDir && await exists(path.join(share, "PIONEER", "USBANLZ"))) {
      // Die Bibliothek nennt nur Dateinamen: gleiche Namen an mehreren Orten sind nicht eindeutig und bleiben draußen.
      const files = new Map<string, string | null>();
      await walk(musicDir, (d, fl) => { for (const f of fl) if (AUDIO.test(f)) { const k = f.normalize("NFC"); files.set(k, files.has(k) ? null : path.join(d, f)); } });
      res.rekordbox = await this.addAll(share, "rekordbox", async p => files.get(p.split("/").at(-1)!.normalize("NFC")) ?? null, tick, () => res.noFile++);
    }
    progress(read);
    return res;
  }

  private async addAll(root: string, from: Entry["from"], locate: (p: string) => Promise<string | null>, tick: () => void, missing: () => void): Promise<number> {
    const dats: string[] = [];
    await walk(path.join(root, "PIONEER", "USBANLZ"), (d, fl) => { if (fl.includes("ANLZ0000.DAT")) dats.push(path.join(d, "ANLZ0000.DAT")); }, 6);
    let n = 0;
    const one = async (dat: string) => {
      tick();
      const p = await fs.readFile(dat).then(parseDat, () => null);
      if (!p || !AUDIO.test(p.path)) return;
      const g = toGrid(p.grid);
      if (!g) return;
      const file = await locate(p.path);
      if (!file) { missing(); return; }
      const ext = await fs.readFile(dat.replace(/DAT$/, "EXT")).then(parsePhrases, () => []);
      const id = "own:" + createHash("sha1").update(file).digest("hex").slice(0, 16);
      this.byId.set(id, { id, ...nameParts(p.path), bpm: Math.round(g.bpm * 10) / 10, phrases: ext.length > 2, from, file, dat });
      n++;
    };
    for (let i = 0; i < dats.length; i += 32) await Promise.all(dats.slice(i, i + 32).map(one));
    return n;
  }

  /** Audiodatei und Raster eines gefundenen Tracks. */
  async load(id: string): Promise<{ info: SongInfo; data: ArrayBuffer } | null> {
    const e = this.byId.get(id);
    if (!e) return null;
    const p = parseDat(await fs.readFile(e.dat)), g = p && toGrid(p.grid);
    if (!g) return null;
    const raw = await fs.readFile(e.dat.replace(/DAT$/, "EXT")).then(parsePhrases, () => []);
    const phrases = alignPhrases(raw.filter(x => x.beat < g.grid.length).map(x => ({ beat: x.beat + g.shift, kind: x.kind }))).filter(x => x.beat < g.shift + g.grid.length);
    if ((await fs.stat(e.file)).size > 400e6) return null;
    const b = await fs.readFile(e.file);
    return { info: { id, title: e.title, artist: e.artist, bpm: g.bpm, grid: g.grid, shift: g.shift, phrases }, data: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer };
  }
}
