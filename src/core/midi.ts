// MIDI-Controller: Nachrichten lesen, Pads zuordnen. Voreinstellung für Akai LPD8 und verwandte Pads, sonst anlernen.
// EPL-2.0, Link-Suite.
export type MidiEvent = { t: "on" | "off"; note: number; ch: number; vel: number } | { t: "cc"; cc: number; ch: number; val: number };

export function parseMidi(d: ArrayLike<number>): MidiEvent | null {
  const st = d[0], a = d[1], b = d[2];
  if (st === undefined || a === undefined || b === undefined || a > 127 || b > 127) return null;
  const ch = st & 15;
  switch (st & 0xf0) {
    case 0x90: return b ? { t: "on", note: a, ch, vel: b } : { t: "off", note: a, ch, vel: 0 };
    case 0x80: return { t: "off", note: a, ch, vel: b };
    case 0xb0: return a < 120 ? { t: "cc", cc: a, ch, val: b / 127 } : null; // ab 120: Kanalbefehle, keine Regler
  }
  return null;
}

export interface PadMap { ch: number; notes: number[] }
/** Werkseinstellung der Akai-Pads: Pad 1–8 = Noten 36–43. Eigene Programme am Gerät weichen ab → anlernen. */
export const AKAI: PadMap = { ch: 9, notes: [36, 37, 38, 39, 40, 41, 42, 43] };

export const cleanMaps = (v: unknown): Record<string, PadMap> => {
  const out: Record<string, PadMap> = {};
  if (typeof v !== "object" || v === null) return out;
  const byte = (n: unknown, hi: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= hi;
  for (const [k, m] of Object.entries(v).slice(0, 32)) {
    const x = m as PadMap | null;
    if (k.length <= 120 && x && Array.isArray(x.notes) && x.notes.length === 8 && x.notes.every(n => byte(n, 127)) && byte(x.ch, 15)) out[k] = { ch: x.ch, notes: [...x.notes] };
  }
  return out;
};

/** Pad-Nummer 1–8 zu einer Note, sonst 0. */
export const padOf = (m: PadMap, note: number): number => m.notes.indexOf(note) + 1;
