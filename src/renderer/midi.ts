// MIDI-Controller über Web MIDI: Pads und Regler hören, Pads auf Wunsch leuchten lassen (Note an das eigene Gerät).
// EPL-2.0, Link-Suite.
import { AKAI, padOf, parseMidi, type PadMap } from "../core/midi";
import type { Settings } from "../core/progress";

export type PadCb = (pad: number, perf: number) => void;

export class Midi {
  private access: MIDIAccess | null = null;
  private readonly pads = new Set<PadCb>();
  private readonly ups = new Set<(pad: number) => void>();
  private readonly knobs = new Set<(v: number, cc: number) => void>();
  private active: MIDIInput | null = null;
  private ch = 9;
  private learning: { notes: number[]; ch: number; done: (ok: boolean) => void; step: (n: number) => void } | null = null;
  private lit = new Set<number>();
  /** Das System hat den Zugriff auf MIDI verweigert. */
  denied = false;
  changed: () => void = () => {};

  constructor(private readonly settings: () => Settings, private readonly save: () => void) {}

  async open(): Promise<void> {
    try { this.access = await navigator.requestMIDIAccess(); } catch { this.denied = true; this.changed(); return; }
    this.access.onstatechange = () => { this.attach(); this.changed(); };
    this.attach();
  }
  private attach(): void {
    for (const i of this.access?.inputs.values() ?? []) i.onmidimessage = e => this.on(i, e);
    if (this.active?.state === "disconnected") this.active = null;
  }
  get inputs(): string[] { return [...this.access?.inputs.values() ?? []].filter(i => i.state === "connected").map(i => i.name ?? "MIDI"); }
  get name(): string { const only = this.settings().midiIn; return only && this.inputs.includes(only) ? only : this.active?.name ?? this.inputs[0] ?? ""; }
  private get map(): PadMap { return this.settings().pads[this.name] ?? AKAI; }
  get learned(): boolean { return this.name in this.settings().pads; }

  private on(i: MIDIInput, e: MIDIMessageEvent): void {
    const m = e.data && parseMidi(e.data), only = this.settings().midiIn;
    if (!m || (only && i.name !== only && this.inputs.includes(only))) return; // gewähltes Gerät weg → alle hören
    if (this.active !== i) { this.active = i; this.changed(); }
    if (m.t === "cc") { for (const f of [...this.knobs]) f(m.val, m.cc); return; }
    if (m.t === "off") { const p = padOf(this.map, m.note); for (const f of [...this.ups]) f(p); return; }
    this.ch = m.ch;
    if (this.learning) {
      const l = this.learning;
      if (l.notes.includes(m.note)) return;
      l.notes.push(m.note); l.ch = m.ch;
      if (l.notes.length < 8) { l.step(l.notes.length); return; }
      this.settings().pads[this.name] = { ch: l.ch, notes: l.notes };
      this.learning = null; this.save(); l.done(true);
      return;
    }
    const pad = padOf(this.map, m.note);
    for (const f of [...this.pads]) f(pad, e.timeStamp || performance.now());
  }
  onPad(f: PadCb): () => void { this.pads.add(f); return () => this.pads.delete(f); }
  onRelease(f: (pad: number) => void): () => void { this.ups.add(f); return () => this.ups.delete(f); }
  onKnob(f: (v: number, cc: number) => void): () => void { this.knobs.add(f); return () => this.knobs.delete(f); }

  /** Pads 1–8 der Reihe nach drücken lassen. */
  learn(step: (n: number) => void): Promise<boolean> {
    this.learning?.done(false);
    return new Promise(done => { this.learning = { notes: [], ch: 9, done, step }; step(0); });
  }
  cancelLearn(): void { this.learning?.done(false); this.learning = null; }
  forget(): void { delete this.settings().pads[this.name]; this.save(); this.changed(); }

  /** Genau diese Pads (1–8) leuchten lassen. */
  light(pads: readonly number[]): void {
    if (!this.settings().midiLights || !this.active) return;
    const out = [...this.access?.outputs.values() ?? []].find(o => o.name === this.active!.name && o.state === "connected");
    if (!out) return;
    const want = new Set(pads), m = this.map, ch = this.learned ? m.ch : this.ch;
    try {
      for (const p of this.lit) if (!want.has(p)) out.send([0x80 | ch, m.notes[p - 1]!, 0]);
      for (const p of want) if (!this.lit.has(p)) out.send([0x90 | ch, m.notes[p - 1]!, 127]);
      this.lit = want;
    } catch { /* Gerät gerade abgezogen */ }
  }
}
