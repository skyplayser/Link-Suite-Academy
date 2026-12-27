// AudioWorklet: Mikrofon → Klatsch-Erkennung. Meldet nur Zeitpunkt und Pegel. Ton nur während
// „Verzögerung messen“ (rec), er bleibt im Speicher der App. EPL-2.0, Link-Suite.
import { ClapDetector } from "../core/clap";

declare const sampleRate: number, currentTime: number;
declare class AudioWorkletProcessor { readonly port: MessagePort }
declare function registerProcessor(name: string, c: unknown): void;

registerProcessor("clap", class extends AudioWorkletProcessor {
  private readonly det = new ClapDetector(sampleRate);
  private seen = 0;
  private blocks = 0;
  private rec: Float32Array[] | null = null;
  private from = 0;
  constructor() { super(); this.port.onmessage = e => { if (typeof e.data === "number") this.det.sense = e.data; else this.rec = e.data.rec ? [] : null; }; }
  process(inputs: Float32Array[][]): boolean {
    const x = inputs[0]?.[0];
    if (!x) return true;
    for (const p of this.det.push(x)) this.port.postMessage({ clap: currentTime + (p - this.seen) / sampleRate });
    this.seen += x.length;
    if (this.rec) {
      if (!this.rec.length) this.from = currentTime;
      if (this.rec.push(x.slice()) === 16) { const pcm = new Float32Array(16 * x.length); this.rec.forEach((b, i) => pcm.set(b, i * x.length)); this.port.postMessage({ pcm, at: this.from }); this.rec = []; }
    }
    if (++this.blocks % 12 === 0) { this.port.postMessage({ level: this.det.peak }); this.det.peak = 0; }
    return true;
  }
});
