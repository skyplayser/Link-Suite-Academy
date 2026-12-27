// Ton: Songs laden, Decks abspielen, Zeitpunkt „was hört man gerade“ für die Wertung. EPL-2.0, Link-Suite.
import { parseAiff } from "../core/aiff";
import { gridOffset } from "../core/gridfix";
import { anyStart, beatAtTime, timeOfBeat, hasRun, type SongInfo } from "../core/song";
import { clickSound, demoSong, renderSong, songInfo, tock } from "../core/synth";
import { bridge } from "./bridge";

export interface Song { info: SongInfo; buffer: AudioBuffer }
/** Beat-Uhr: Beat zu einem Zeitpunkt (performance.now-Zeit); null = steht. */
export interface Clock { beat(perf: number): number | null; msPerBeat(): number }

export class Engine {
  readonly ctx = new AudioContext({ latencyHint: "interactive" });
  readonly out = this.ctx.createGain();
  private readonly songs = new Map<string, Promise<Song | null>>();
  private readonly decks = new Set<Deck>();
  private skew: number | null = null;
  readonly click: AudioBuffer;
  /** Bassdrum ohne hohe Anteile: löst die Klatsch-Erkennung nicht aus. */
  readonly soft: AudioBuffer;
  readonly tock: AudioBuffer;
  readonly tick: AudioBuffer;

  constructor(volume = 0.8) {
    const lim = this.ctx.createDynamicsCompressor();
    lim.threshold.value = -6; lim.ratio.value = 12;
    this.out.gain.value = volume;
    this.out.connect(lim).connect(this.ctx.destination);
    this.click = this.fromPcm(clickSound(44100), 44100);
    this.soft = this.fromPcm(clickSound(44100, true), 44100);
    this.tock = this.fromPcm(tock(44100, 880), 44100); this.tick = this.fromPcm(tock(44100, 520), 44100);
  }
  async ready(): Promise<void> { if (this.ctx.state !== "running") await this.ctx.resume(); this.heard(performance.now()); }

  /** Kontextzeit, die zum Zeitpunkt `perf` aus dem Lautsprecher kommt (Ausgabelatenz ist abgezogen). */
  heard(perf: number): number {
    const ts = this.ctx.getOutputTimestamp();
    const cur = ts.performanceTime && ts.contextTime !== undefined ? ts.contextTime - ts.performanceTime / 1000
      : this.ctx.currentTime - (this.ctx.outputLatency || this.ctx.baseLatency || 0) - performance.now() / 1000;
    this.skew = this.skew === null || Math.abs(cur - this.skew) > 0.03 ? cur : this.skew + (cur - this.skew) * 0.05;
    return perf / 1000 + this.skew;
  }

  /** Umkehrung für den Eingang: wann (performance.now) war zu hören, was bei Kontextzeit `t` aufgenommen wurde. */
  perfOf(t: number): number { this.heard(performance.now()); return (t - this.skew! - (this.ctx.outputLatency || this.ctx.baseLatency || 0)) * 1000; }
  /** Kontextzeit, zu der das Mikrofon aufnimmt, was bei `perf` passiert. Umkehrung von perfOf. */
  ctxOf(perf: number): number { return this.heard(perf) + (this.ctx.outputLatency || this.ctx.baseLatency || 0); }
  setVolume(v: number): void { this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }
  /** Ausgabegerät wählen („“ = Standard); false, wenn es nicht mehr da ist. */
  async setOutput(id: string): Promise<boolean> {
    const c = this.ctx as AudioContext & { setSinkId?: (id: string) => Promise<void> };
    try { await c.setSinkId?.(id); this.skew = null; return true; } catch { return false; }
  }

  fromPcm(pcm: Float32Array, sr: number): AudioBuffer {
    const b = this.ctx.createBuffer(1, pcm.length, sr);
    b.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0);
    return b;
  }
  oneShot(b: AudioBuffer, at = this.ctx.currentTime, gain = 1, rate = 1): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain;
    s.connect(g).connect(this.out);
    s.start(Math.max(at, this.ctx.currentTime));
    return s;
  }

  load(id: string): Promise<Song | null> {
    let p = this.songs.get(id);
    if (!p) {
      p = this.fetch(id).catch(() => null);
      this.songs.set(id, p);
      void p.then(s => { if (!s) this.songs.delete(id); });
      // Speicher: höchstens zwei eigene und zwei mitgelieferte Songs gleichzeitig halten (dekodiert je rund 100 MB).
      for (const [pre, max] of [["own:", 2], ["song:", 2], ["demo:", 6]] as const) for (const k of [...this.songs.keys()].filter(k => k.startsWith(pre)).slice(0, -max)) this.songs.delete(k);
    }
    return p;
  }
  private async fetch(id: string): Promise<Song | null> {
    const d = demoSong(id);
    if (d) { await new Promise(r => setTimeout(r, 20)); return { info: songInfo(d.def), buffer: this.fromPcm(renderSong(d.def, 44100, d.soft), 44100) }; }
    const r = await bridge.load(id);
    if (!r) return null;
    const a = parseAiff(r.data);
    let buffer: AudioBuffer;
    if (a) { buffer = this.ctx.createBuffer(a.ch.length, a.ch[0]!.length, a.sr); a.ch.forEach((c, i) => buffer.copyToChannel(c as Float32Array<ArrayBuffer>, i)); }
    else buffer = await this.ctx.decodeAudioData(r.data);
    if (id.startsWith("song:")) return { info: r.info, buffer };                    // Raster ist gemessen, nichts nachstellen
    const grid = r.info.grid.filter(t => t < buffer.duration);
    const off = gridOffset(buffer.getChannelData(0), buffer.sampleRate, grid);
    return { info: { ...r.info, grid: grid.map(t => t + off) }, buffer };
  }

  /** Derselbe Song im Tempo `bpm`, wie am Pitch-Fader: gleiche Daten mit anderer Abtastrate. */
  retune(song: Song, bpm: number): Song {
    const b = song.buffer, sr = Math.round((b.sampleRate * bpm) / song.info.bpm), k = sr / b.sampleRate, out = this.ctx.createBuffer(b.numberOfChannels, b.length, sr);
    for (let i = 0; i < b.numberOfChannels; i++) out.copyToChannel(b.getChannelData(i), i);
    return { info: { ...song.info, bpm: song.info.bpm * k, grid: song.info.grid.map(t => t / k) }, buffer: out };
  }
  deck(song: Song, pan = 0): Deck { const d = new Deck(this, song, pan); this.decks.add(d); return d; }
  stopAll(): void { for (const d of this.decks) d.stop(); this.decks.clear(); }
}

/** Gleichmäßiger Puls ohne Song: Beat 0 zur Kontextzeit t0. Klänge werden einzeln auf Beats gelegt. */
export class Pulse implements Clock {
  readonly t0: number;
  private readonly nodes: AudioBufferSourceNode[] = [];
  constructor(private readonly eng: Engine, readonly bpm: number, delay = 0.3) { this.t0 = eng.ctx.currentTime + delay; }
  beat(perf: number): number { return ((this.eng.heard(perf) - this.t0) * this.bpm) / 60; }
  msPerBeat(): number { return 60000 / this.bpm; }
  play(b: AudioBuffer, beat: number, gain = 1): void { this.nodes.push(this.eng.oneShot(b, this.t0 + (beat * 60) / this.bpm, gain)); }
  stop(): void { for (const n of this.nodes) try { n.stop(); } catch { /* fertig */ } }
}

/** Puls mit Musik: Ein Übungssong läuft als Schleife mit, seine Beats sind der Puls. Gleiche Bedienung wie Pulse. */
export class SongPulse implements Clock {
  private readonly deck: Deck;
  private readonly t0: number;
  readonly bpm: number;
  private readonly nodes: AudioBufferSourceNode[] = [];
  constructor(private readonly eng: Engine, song: Song, delay = 0.3) {
    this.t0 = eng.ctx.currentTime + delay; this.bpm = song.info.bpm; this.deck = eng.deck(song);
    // Die längste durchgehende Strecke in ganzen 4-Takt-Blöcken, höchstens 16 Takte: An der Nahtstelle geht der Beat ohne Lücke weiter.
    const need = [64, 48, 32].find(n => hasRun(song.info, n)) ?? 32, a = anyStart(song.info, need);
    this.deck.setVol(0.6, 0.001); this.deck.start(a, this.t0, [a, a + need]);
  }
  beat(perf: number): number { return ((this.eng.heard(perf) - this.t0) * this.bpm) / 60; }
  msPerBeat(): number { return 60000 / this.bpm; }
  /** Das Metronom tritt zurück, der Song gibt den Beat vor. Die Töne, um die es geht, liegen darüber. */
  play(b: AudioBuffer, beat: number, gain = 1): void { const metro = b === this.eng.click || b === this.eng.soft; this.nodes.push(this.eng.oneShot(b, this.t0 + (beat * 60) / this.bpm, metro ? gain * 0.25 : Math.min(1.4, gain * 1.4))); }
  stop(): void { this.deck.stop(); for (const n of this.nodes) try { n.stop(); } catch { /* fertig */ } }
}

/** Ein Deck: spielt einen Song ab einem Beat, mit Tempo, Lautstärke und Bass-Regler. */
export class Deck implements Clock {
  private src: AudioBufferSourceNode | null = null;
  private readonly vol: GainNode;
  private readonly low: BiquadFilterNode;
  private readonly gate: GainNode;
  private readonly tone: BiquadFilterNode;
  private at = 0;
  private pos = 0;
  rate = 1;
  private loop: { a: number; b: number } | null = null;
  readonly info: SongInfo;

  constructor(private readonly eng: Engine, readonly song: Song, pan: number) {
    const c = eng.ctx;
    this.info = song.info;
    this.gate = c.createGain(); this.low = c.createBiquadFilter(); this.vol = c.createGain();
    this.low.type = "lowshelf"; this.low.frequency.value = 220; this.low.gain.value = 0;
    this.tone = c.createBiquadFilter(); this.tone.type = "lowpass"; this.tone.frequency.value = 20000;
    const p = c.createStereoPanner(); p.pan.value = pan;
    this.gate.connect(this.low).connect(this.tone).connect(this.vol).connect(p).connect(eng.out);
  }

  /** Ab `beat` spielen; `when` = Kontextzeit (Standard: gleich). `loopFrom/loopTo` in Beats für endloses Üben. */
  start(beat: number, when = this.eng.ctx.currentTime + 0.12, loop?: [number, number]): this {
    const s = this.eng.ctx.createBufferSource();
    s.buffer = this.song.buffer; s.playbackRate.value = this.rate;
    this.at = when; this.pos = timeOfBeat(this.info, beat);
    if (this.pos < 0) { this.at -= this.pos / this.rate; this.pos = 0; }
    if (loop) { this.loop = { a: timeOfBeat(this.info, loop[0]), b: timeOfBeat(this.info, loop[1]) }; s.loop = true; s.loopStart = this.loop.a; s.loopEnd = this.loop.b; }
    s.connect(this.gate);
    s.start(this.at, this.pos);
    this.src = s;
    return this;
  }
  stop(): void { try { this.src?.stop(); } catch { /* nie gestartet */ } this.src = null; this.vol.disconnect(); }

  setRate(r: number): void {
    if (this.src) {
      const t = Math.max(this.at, this.eng.ctx.currentTime + 0.003);
      this.pos += (t - this.at) * this.rate; this.at = t;
      this.src.playbackRate.setValueAtTime(r, t);
    }
    this.rate = r;
  }
  private secAt(ctxT: number): number {
    let p = this.pos + (ctxT - this.at) * this.rate;
    if (this.loop && p > this.loop.b) p = this.loop.a + ((p - this.loop.a) % (this.loop.b - this.loop.a));
    return p;
  }
  beatAtCtx(t: number): number { return beatAtTime(this.info, this.secAt(t)); }
  beat(perf: number): number | null { return this.src ? this.beatAtCtx(this.eng.heard(perf)) : null; }
  get bpm(): number { return this.info.bpm * this.rate; }
  msPerBeat(): number { return 60000 / this.bpm; }
  /** Kontextzeit, zu der ein Beat klingt (ohne Schleife). */
  ctxOf(beat: number): number { return this.at + (timeOfBeat(this.info, beat) - this.pos) / this.rate; }

  private ramp(p: AudioParam, v: number, sec: number, when = this.eng.ctx.currentTime): void {
    p.cancelScheduledValues(when); p.setValueAtTime(p.value, when); p.linearRampToValueAtTime(v, when + sec);
  }
  setVol(v: number, sec = 0.03): void { this.ramp(this.vol.gain, v, sec); }
  setBass(on: boolean, sec = 0.04): void { this.ramp(this.low.gain, on ? 0 : -40, sec); }
  /** Filter: 0 = dumpf, 1 = ganz offen. */
  setTone(v: number): void { this.tone.frequency.setTargetAtTime(350 * 57 ** v, this.eng.ctx.currentTime, 0.02); }
  /** Stille von Beat a bis b (kurz davor aus- und wieder eingeblendet). */
  mute(a: number, b: number): void {
    const g = this.gate.gain, t0 = this.ctxOf(a - 0.12), t1 = this.ctxOf(b - 0.04);
    g.setValueAtTime(1, t0); g.linearRampToValueAtTime(0, t0 + 0.03);
    g.setValueAtTime(0, t1); g.linearRampToValueAtTime(1, t1 + 0.01);
  }
}
