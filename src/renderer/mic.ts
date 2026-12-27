// Mikrofon: Klatscher als Eingabe. Nur an, wenn der Benutzer es einschaltet. EPL-2.0, Link-Suite.
import type { Settings } from "../core/progress";
import type { Engine } from "./audio";
import { bridge } from "./bridge";

export class Mic {
  private stream: MediaStream | null = null;
  private node: AudioWorkletNode | null = null;
  private src: MediaStreamAudioSourceNode | null = null;
  private loaded: Promise<void> | null = null;
  private readonly subs = new Set<(perf: number) => void>();
  private parts: { pcm: Float32Array; at: number }[] | null = null;
  level = 0;
  constructor(private readonly engine: () => Engine, private readonly settings: () => Settings) {}

  get on(): boolean { return !!this.stream; }
  /** Einschalten; liefert false, wenn der Zugriff fehlt oder kein Eingang da ist. */
  async start(): Promise<boolean> {
    this.stop();
    if (!await bridge.mic()) return false;
    const e = this.engine(), id = this.settings().inId;
    const ask = (deviceId?: string) => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) } });
    try {
      const st = await ask(id).catch(err => { if (!id) throw err; return ask(); }); // gewähltes Gerät weg → Standard
      await e.ready();
      await (this.loaded ??= e.ctx.audioWorklet.addModule("./clap-worklet.js"));
      this.stream = st;
      this.src = e.ctx.createMediaStreamSource(st);
      this.node = new AudioWorkletNode(e.ctx, "clap");
      const mute = e.ctx.createGain(); mute.gain.value = 0;     // muss am Ausgang hängen, sonst rechnet es nicht
      this.src.connect(this.node).connect(mute).connect(e.ctx.destination);
      this.node.port.onmessage = m => {
        if (m.data.pcm) this.parts?.push(m.data);
        else if (typeof m.data.level === "number") this.level = m.data.level;
        else for (const f of [...this.subs]) f(e.perfOf(m.data.clap));
      };
      this.sense();
      st.getAudioTracks()[0]!.onended = () => this.stop();
      return true;
    } catch { this.stop(); return false; }
  }
  stop(): void {
    this.stream?.getTracks().forEach(t => t.stop());
    this.src?.disconnect(); this.node?.disconnect();
    this.stream = this.src = this.node = null; this.level = 0;
  }
  /** Ton mitschneiden, nur zum Messen der Verzögerung. Der Rückgabewert beendet und liefert die Aufnahme; `at` = Kontextzeit des ersten Werts. */
  record(): () => { pcm: Float32Array; sr: number; at: number } | null {
    const mine: { pcm: Float32Array; at: number }[] = [], sr = this.engine().ctx.sampleRate;
    this.parts = mine; this.node?.port.postMessage({ rec: true });
    return () => {
      if (this.parts === mine) { this.parts = null; this.node?.port.postMessage({ rec: false }); }
      if (!mine.length) return null;
      const at = mine[0]!.at, end = mine.at(-1)!, pcm = new Float32Array(Math.round((end.at - at) * sr) + end.pcm.length);
      for (const p of mine) pcm.set(p.pcm, Math.round((p.at - at) * sr));   // Aussetzer bleiben Lücken und verschieben nichts
      return { pcm, sr, at };
    };
  }
  sense(): void { this.node?.port.postMessage(this.settings().micSense); }
  onClap(f: (perf: number) => void): () => void { this.subs.add(f); return () => this.subs.delete(f); }
}

export async function audioDevices(): Promise<{ ins: MediaDeviceInfo[]; outs: MediaDeviceInfo[] }> {
  const all = await navigator.mediaDevices.enumerateDevices().catch(() => []);
  const pick = (k: string) => all.filter(d => d.kind === k && d.deviceId && d.deviceId !== "default" && d.deviceId !== "communications");
  return { ins: pick("audioinput"), outs: pick("audiooutput") };
}
