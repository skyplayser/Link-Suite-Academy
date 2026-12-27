// CDJs live: zuerst LJ Link fragen (WebSocket), sonst die Rundrufe der Player mithören. Sendet nie ins DJ-Netz.
// LJ Link (beat-link) braucht 50000/50001 exklusiv: Solange wir selbst hören, suchen wir weiter nach LJ Link und geben die
// Ports sofort frei, wenn es da ist. EPL-2.0, Link-Suite.
import dgram from "node:dgram";
import { parseLjMessage, type LjMessage } from "../core/ljlink";
import { buildBeat, parseAnnounce, parseBeat, PORT_ANNOUNCE, PORT_BEAT, type BeatPacket } from "../core/prodjlink";

export type LiveMode = "off" | "search" | "ljlink" | "direct" | "demo" | "blocked";
export interface Device { device: number; name: string; mixer: boolean }
export type LiveMsg =
  | { t: "status"; mode: LiveMode; devices: Device[] }
  | ({ t: "beat"; at: number } & BeatPacket)
  | { t: "lj"; at: number; m: LjMessage }
  | { t: "grid"; deck: number; times: number[]; bars: number[] };

export const now = (): number => performance.timeOrigin + performance.now();

export class Live {
  mode: LiveMode = "off";
  private readonly seen = new Map<number, Device & { at: number }>();
  private socks: dgram.Socket[] = [];
  private ws: WebSocket | null = null;
  private timer?: NodeJS.Timeout;
  private demo: NodeJS.Timeout[] = [];
  private readonly grids = new Map<number, string>();
  private gen = 0;

  constructor(private readonly send: (m: LiveMsg) => void, private readonly host: () => string,
    private readonly ports = { announce: PORT_ANNOUNCE, beat: PORT_BEAT }) {}

  get devices(): Device[] { return [...this.seen.values()].map(({ device, name, mixer }) => ({ device, name, mixer })).sort((a, b) => a.device - b.device); }
  private set(mode: LiveMode): void { this.mode = mode; this.status(); }
  private status(): void { this.send({ t: "status", mode: this.mode, devices: this.devices }); }

  start(): void {
    if (this.mode !== "off") return;
    const g = ++this.gen;
    this.set("search");
    const loop = async () => {
      if (g !== this.gen) return;
      if (!this.ws && !await this.tryLj(g) && g === this.gen && !this.socks.length) await this.listen(g);
      if (g !== this.gen) return;
      const t = now();
      let gone = false;
      for (const [k, d] of this.seen) if (t - d.at > 10_000) { this.seen.delete(k); gone = true; }
      if (gone) this.status();
      this.timer = setTimeout(() => void loop(), 3000);
    };
    void loop();
  }

  stop(): void {
    this.gen++;
    clearTimeout(this.timer);
    this.demo.forEach(clearInterval); this.demo = [];
    this.closeUdp();
    const w = this.ws; this.ws = null; w?.close();
    this.seen.clear(); this.grids.clear();
    this.set("off");
  }

  private closeUdp(): void { for (const s of this.socks) try { s.close(); } catch { /* schon zu */ } this.socks = []; }

  private tryLj(g: number): Promise<boolean> {
    return new Promise(done => {
      let ws: WebSocket, open = false;
      try { ws = new WebSocket(`ws://${this.host()}/vjlink`); } catch { done(false); return; }
      const t = setTimeout(() => { if (!open) { ws.close(); done(false); } }, 1500);
      ws.onopen = () => {
        clearTimeout(t); open = true;
        if (g !== this.gen) { ws.close(); done(false); return; }
        this.ws = ws; this.closeUdp(); this.seen.clear(); this.set("ljlink"); done(true);
      };
      ws.onmessage = e => { if (this.ws === ws && typeof e.data === "string") this.onLj(e.data); };
      ws.onerror = () => { clearTimeout(t); if (!open) done(false); };
      ws.onclose = () => { if (this.ws === ws) { this.ws = null; this.grids.clear(); this.seen.clear(); if (g === this.gen) this.set("search"); } };
    });
  }

  private onLj(raw: string): void {
    const m = parseLjMessage(raw), at = now();
    if (!m) return;
    if (m.t === "deck") {
      const d = m.deck, old = this.seen.get(d.deck);
      this.seen.set(d.deck, { device: d.deck, name: d.model ?? "Player", mixer: false, at });
      if (!old) this.status();
      if (d.beats && this.grids.get(d.deck) !== d.beats) { this.grids.set(d.deck, d.beats); void this.loadGrid(d.deck, d.beats); }
    }
    if (m.t === "gone") { this.seen.delete(m.deck); this.grids.delete(m.deck); this.status(); }
    this.send({ t: "lj", at, m });
  }

  /** Beatgrid eines Decks von LJ Link; Pfad ist schon auf /api/… geprüft. */
  private async loadGrid(deck: number, p: string): Promise<void> {
    try {
      const r = await fetch(`http://${this.host()}${p}`, { signal: AbortSignal.timeout(5000), redirect: "error" });
      const j = await r.json() as { t?: unknown; b?: unknown };
      const ok = (v: unknown): v is number[] => Array.isArray(v) && v.length > 1 && v.length < 50_000 && v.every(x => typeof x === "number" && Number.isFinite(x));
      if (this.grids.get(deck) === p && ok(j.t)) this.send({ t: "grid", deck, times: j.t, bars: ok(j.b) ? j.b : [] });
    } catch { this.grids.delete(deck); }                        // beim nächsten Deck-Stand neu versuchen
  }

  private async listen(g: number): Promise<void> {
    const open = (port: number, on: (b: Uint8Array) => void) => new Promise<dgram.Socket | null>(res => {
      const s = dgram.createSocket({ type: "udp4", reuseAddr: true });
      s.once("error", () => { try { s.close(); } catch { /* zu */ } res(null); });
      s.on("message", b => on(b));
      s.bind(port, "0.0.0.0", () => { s.on("error", () => { /* später: Schleife bindet neu */ }); res(s); });
    });
    const beat = await open(this.ports.beat, b => this.onBeat(b));
    const ann = await open(this.ports.announce, b => this.onAnnounce(b));
    this.socks = [beat, ann].filter(s => s !== null);
    if (g !== this.gen) { this.closeUdp(); return; }
    if (!beat) this.closeUdp();                                 // ohne Beat-Port nutzt der andere nichts
    const mode = beat ? "direct" : "blocked";
    if (this.mode !== mode) this.set(mode);
  }

  private onBeat(b: Uint8Array): void {
    const at = now(), p = parseBeat(b);
    if (!p) return;
    const old = this.seen.get(p.device);
    this.seen.set(p.device, { device: p.device, name: p.name, mixer: false, at });
    if (!old) this.status();
    this.send({ t: "beat", at, ...p });
  }
  private onAnnounce(b: Uint8Array): void {
    const a = parseAnnounce(b);
    if (!a) return;
    const old = this.seen.get(a.device);
    this.seen.set(a.device, { ...a, at: now() });
    if (!old) this.status();
  }

  /** Zwei gedachte Player zum Ausprobieren: laufen durch denselben Paket-Leser, gehen nie ins Netz. */
  startDemo(): void {
    this.stop();
    const g = this.gen;
    this.mode = "demo";
    [{ device: 1, trackBpm: 124, pitch: 1 }, { device: 2, trackBpm: 126, pitch: 1 }].forEach((d, i) => {
      let n = 0;
      const t0 = now() + 300 + i * 170, len = 60000 / (d.trackBpm * d.pitch);
      this.demo.push(setInterval(() => {
        if (g !== this.gen || now() < t0 + n * len) return;
        this.onBeat(buildBeat({ ...d, name: "Demo-Player", bar: (n % 4) + 1 }));
        n++;
      }, 2));
    });
    this.status();
  }
}
