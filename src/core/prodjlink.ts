// Pro DJ Link, nur hören: Beat-Pakete (UDP 50001) und Gerätemeldungen (UDP 50000), beides Rundruf der Player.
// Offsets nach Deep Symmetry „dysentery“ und beat-link 8.0.0 (Beat.java); kein Code übernommen. Gerätemeldung wie
// suite-net ts/src/parse/prodjlink.ts. Link-Suite Academy tritt dem Netz nie bei und sendet nichts. EPL-2.0, Link-Suite.
export const PORT_ANNOUNCE = 50000, PORT_BEAT = 50001;
const MAGIC = [0x51, 0x73, 0x70, 0x74, 0x31, 0x57, 0x6d, 0x4a, 0x4f, 0x4c]; // „Qspt1WmJOL“
const magicOk = (b: Uint8Array) => MAGIC.every((v, i) => b[i] === v);
const text = (b: Uint8Array, at: number, n: number) => {
  let s = "";
  for (let i = at; i < at + n && b[i]; i++) if (b[i]! >= 32 && b[i]! < 127) s += String.fromCharCode(b[i]!);
  return s.trim();
};

export interface BeatPacket { device: number; name: string; bpm: number; trackBpm: number; pitch: number; bar: 1 | 2 | 3 | 4 }

/** Beat-Paket (Typ 0x28, 96 Bytes) eines Players; Mixer (ab 33) senden keine brauchbare Eins und fallen weg. */
export function parseBeat(b: Uint8Array): BeatPacket | null {
  if (b.length < 0x60 || b[0x0a] !== 0x28 || !magicOk(b)) return null;
  const device = b[0x21]!, bar = b[0x5c]!;
  if (device < 1 || device > 6 || bar < 1 || bar > 4) return null;
  const pitch = ((b[0x55]! << 16) | (b[0x56]! << 8) | b[0x57]!) / 0x100000, raw = (b[0x5a]! << 8) | b[0x5b]!;
  const bpm = (raw / 100) * pitch;
  if (raw === 0xffff || bpm < 20 || bpm > 400) return null;
  return { device, name: text(b, 0x0b, 20), bpm, trackBpm: raw / 100, pitch, bar: bar as 1 | 2 | 3 | 4 };
}

export interface Announce { device: number; name: string; mixer: boolean }
export function parseAnnounce(b: Uint8Array): Announce | null {
  if (b.length !== 0x36 || b[0x0a] !== 0x06 || !magicOk(b) || !b[0x24]) return null;
  return { device: b[0x24]!, name: text(b, 0x0c, 20), mixer: b[0x34] === 2 || b[0x24] === 0x21 };
}

/** Beat-Paket bauen – nur für Demo-Player im Programm und Tests, geht nie ins Netz. */
export function buildBeat(p: { device: number; name: string; trackBpm: number; pitch: number; bar: number }): Uint8Array {
  const b = new Uint8Array(0x60);
  b.set(MAGIC); b[0x0a] = 0x28;
  [...p.name.slice(0, 20)].forEach((c, i) => { b[0x0b + i] = c.charCodeAt(0); });
  b[0x1f] = 1; b[0x21] = p.device; b[0x23] = 0x3c;
  const pi = Math.round(p.pitch * 0x100000), bpm = Math.round(p.trackBpm * 100);
  b[0x55] = pi >> 16; b[0x56] = (pi >> 8) & 255; b[0x57] = pi & 255;
  b[0x5a] = bpm >> 8; b[0x5b] = bpm & 255; b[0x5c] = p.bar; b[0x5f] = p.device;
  return b;
}
