// CDJs im Renderer: Beat-Uhren je Player, Phrasen über LJ Link. EPL-2.0, Link-Suite.
import { DeckClock } from "../core/liveclock";
import type { LjDeck } from "../core/ljlink";
import type { Section } from "../core/song";
import type { Device, LiveMode, LiveMsg } from "../main/live";
import type { Clock, Engine } from "./audio";
import { bridge } from "./bridge";

interface Player { clock: DeckClock; bpm: number; name: string; title: string; lj?: LjDeck; pos?: { ms: number; v: number; at: number }; grid?: { t: number[]; shift: number } }
const KIND: Record<string, Section> = { intro: "intro", up: "build", chorus: "drop", down: "break", outro: "outro" };

export class LiveLink {
  mode: LiveMode = "off";
  devices: Device[] = [];
  readonly players = new Map<number, Player>();
  private master: number | null = null;
  /** Vom Benutzer gewählter Player; null = automatisch. */
  picked: number | null = null;
  phraseStart: number | null = null;
  section: Section | null = null;
  /** Main-Uhr minus performance.now(). */
  private skew = performance.timeOrigin;
  changed: () => void = () => {};
  /** Demo-Player hörbar machen (sie haben selbst keinen Ton). */
  sound = true;

  constructor(private readonly engine: () => Engine) { bridge.onLive(m => this.on(m)); void this.sync(); }

  private async sync(): Promise<void> {
    let best = Infinity;
    for (let i = 0; i < 12; i++) {
      const a = performance.now(), t = await bridge.clock(), b = performance.now();
      if (b - a < best) { best = b - a; this.skew = t - (a + b) / 2; }
    }
  }
  private player(n: number): Player {
    let p = this.players.get(n);
    if (!p) this.players.set(n, (p = { clock: new DeckClock(), bpm: 0, name: "Player", title: "" }));
    return p;
  }

  private on(m: LiveMsg): void {
    if (m.t === "status") {
      if (m.mode !== this.mode) { this.players.clear(); this.master = this.phraseStart = this.section = null; }
      this.mode = m.mode; this.devices = m.devices;
      this.changed();
    } else if (m.t === "beat") {
      const p = this.player(m.device), fresh = !p.bpm;
      p.clock.beat(m.at, m.bpm, m.bar); p.bpm = m.bpm; p.name = m.name;
      if (this.mode === "demo" && this.sound && m.device === this.main) { const e = this.engine(); if (e.ctx.state === "running") e.oneShot(e.click, undefined, m.bar === 1 ? 1 : 0.6); }
      if (fresh) this.changed();
    } else if (m.t === "grid") {
      const b0 = m.bars[0];
      this.player(m.deck).grid = { t: m.times, shift: b0 && b0 >= 1 && b0 <= 4 ? b0 - 1 : 0 };
    } else {
      const x = m.m;
      if (x.t === "deck") {
        const p = this.player(x.deck.deck), title = [x.deck.artist, x.deck.title].filter(Boolean).join(" – "), diff = p.title !== title;
        p.lj = x.deck; p.bpm = x.deck.bpm; p.name = x.deck.model ?? "Player"; p.title = title;
        if (x.deck.master) this.master = x.deck.deck;
        if (diff) this.changed();
      } else if (x.t === "pos") this.player(x.deck).pos = { ms: x.ms, v: x.v, at: m.at };
      else if (x.t === "gone") { this.players.delete(x.deck); this.changed(); }
      else if (x.t === "tempo") {
        if (x.masterDeck !== undefined) this.master = x.masterDeck;
        const b = this.master !== null ? this.beatOf(this.master, m.at) : null;
        this.phraseStart = b !== null && x.phraseBeat ? Math.floor(b + 0.02) - (x.phraseBeat - 1) : null;
        const ph = this.master !== null ? this.players.get(this.master)?.lj?.phrase : undefined;
        this.section = ph ? KIND[ph]! : null;
      }
    }
  }

  private beatOf(n: number, at: number): number | null {
    const p = this.players.get(n);
    if (!p) return null;
    if (this.mode !== "ljlink") return p.clock.beatAt(at);
    if (!p.grid || !p.pos || !p.lj?.playing || p.pos.v <= 0 || at - p.pos.at > 2000) return null;
    const t = p.grid.t, ms = p.pos.ms + p.pos.v * (at - p.pos.at);
    let lo = 0, hi = t.length - 1;
    while (hi - lo > 1) { const c = (lo + hi) >> 1; if (t[c]! <= ms) lo = c; else hi = c; }
    return p.grid.shift + lo + (ms - t[lo]!) / (t[lo + 1]! - t[lo]!);
  }
  beat(n: number, perf: number): number | null { return this.beatOf(n, perf + this.skew); }
  playing(): number[] { const t = performance.now(); return [...this.players.keys()].filter(n => this.beat(n, t) !== null).sort((a, b) => a - b); }
  /** Player, nach dem geübt wird. */
  get main(): number | null {
    const on = this.playing();
    if (this.picked !== null && on.includes(this.picked)) return this.picked;
    if (this.mode === "ljlink" && this.master !== null && on.includes(this.master)) return this.master;
    return on[0] ?? null;
  }
  get hasPhrases(): boolean { return this.mode === "ljlink" && this.phraseStart !== null && this.section !== null; }
  clock(n: number): Clock { return { beat: p => this.beat(n, p), msPerBeat: () => 60000 / (this.players.get(n)?.bpm || 120) }; }
}
