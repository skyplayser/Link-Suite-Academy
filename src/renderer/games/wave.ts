// RGB-Waveform eines Songs: Bass rot, Mitten grün, Höhen blau. Teile lassen sich einfärben, beschriften und anklicken. EPL-2.0, Link-Suite.
import { lastBeat, timeOfBeat, type Section } from "../../core/song";
import type { Song } from "../audio";
import { h } from "../ui";

const STEP = 1 / 8;                                             // Messwert je Achtelbeat, beim Zeichnen zusammengefasst
interface Levels { all: Float32Array; low: Float32Array; mid: Float32Array; high: Float32Array }
const cache = new WeakMap<AudioBuffer, Levels>();
/** Pegel gesamt, Bass (bis 200 Hz), Mitten und Höhen (ab 2,5 kHz), je Band auf die lauteste Stelle im Song bezogen. */
function levels(s: Song): Levels {
  let r = cache.get(s.buffer);
  if (r) return r;
  const x = s.buffer.getChannelData(0), sr = s.buffer.sampleRate, first = s.info.shift, n = Math.floor((lastBeat(s.info) - first) / STEP);
  const k = 1 - Math.exp((-2 * Math.PI * 200) / sr), q = 1 - Math.exp((-2 * Math.PI * 2500) / sr), out = [0, 1, 2, 3].map(() => new Float32Array(n)) as [Float32Array, Float32Array, Float32Array, Float32Array];
  let a = 0, b = 0, c = 0, d = 0, i = Math.max(0, Math.round(timeOfBeat(s.info, first) * sr));
  for (let col = 0; col < n; col++) {
    const end = Math.min(x.length, Math.round(timeOfBeat(s.info, first + (col + 1) * STEP) * sr)), m = Math.max(1, end - i);
    let e0 = 0, e1 = 0, e2 = 0, e3 = 0;
    for (; i < end; i++) { const y = x[i]!; a += k * (y - a); b += k * (a - b); c += q * (y - c); d += q * (c - d); const mid = d - b, hi = y - d; e0 += y * y; e1 += b * b; e2 += mid * mid; e3 += hi * hi; }
    out[0][col] = Math.sqrt(e0 / m); out[1][col] = Math.sqrt(e1 / m); out[2][col] = Math.sqrt(e2 / m); out[3][col] = Math.sqrt(e3 / m);
  }
  for (const v of out) { const top = Float32Array.from(v).sort()[Math.floor(n * 0.985)]! || 1e-6; for (let c2 = 0; c2 < n; c2++) v[c2] = Math.min(1, v[c2]! / top); }
  cache.set(s.buffer, (r = { all: out[0], low: out[1], mid: out[2], high: out[3] }));
  return r;
}

export interface Mark { from: number; to: number; label?: string; kind?: Section; maybe?: boolean; click?: () => void }
export class Wave {
  readonly el: HTMLElement;
  private readonly cv = h("canvas", { "aria-hidden": "true" });
  private readonly layer = h("div", { class: "wv-marks" });
  private readonly headEl = h("i", { class: "head", hidden: true });
  private hideFrom = Infinity;
  /** Gesuchte Stellen: alles andere wird abgedunkelt. */
  private lit: readonly Mark[] = [];
  /** from/to: gezeigter Ausschnitt in Beats, ohne Angabe der ganze Song. */
  constructor(private readonly song: Song, small = false, private readonly from = song.info.shift, private readonly to = lastBeat(song.info)) {
    this.el = h("div", { class: `wave${small ? " small" : ""}` }, this.cv, this.layer, this.headEl);
    requestAnimationFrame(() => this.draw());
  }
  private x(beat: number): number { return Math.max(0, Math.min(1, (beat - this.from) / (this.to - this.from))) * 100; }
  /** Ab diesem Beat nichts zeigen (Infinity = alles). */
  hide(beat: number): void { this.hideFrom = beat; this.draw(); }
  /** Marken ohne Art sind gesuchte Stellen: heller Rahmen, der Rest des Songs tritt zurück. */
  marks(list: readonly Mark[]): void {
    this.lit = list.filter(m => !m.kind); this.draw();
    this.layer.replaceChildren(...list.map(m => h(m.click ? "button" : "span", { ...(m.click ? { type: "button", tabindex: "-1", on: { click: m.click } } : {}), class: `wv-mark${m.kind ? ` k-${m.kind}` : " focus"}${m.maybe ? " maybe" : ""}`, "data-from": m.from, vars: { left: `${this.x(m.from)}%`, width: `${this.x(m.to) - this.x(m.from)}%` } }, m.label && h("b", { title: m.label }, m.label.replace(/ \(.*\)/, "")))));
    // Passt ein Name nicht über seinen Teil, steht er hochkant statt abgeschnitten.
    requestAnimationFrame(() => { for (const b of this.layer.querySelectorAll<HTMLElement>(".wv-mark:not(.focus)>b")) b.classList.toggle("tall", b.offsetWidth > b.parentElement!.clientWidth); });
  }
  head(beat: number | null): void { this.headEl.hidden = beat === null || beat < this.from || beat > this.to; if (beat !== null) this.headEl.style.left = `${this.x(beat)}%`; }
  private draw(): void {
    if (!this.el.isConnected) return;
    const v = levels(this.song), o = this.song.info.shift, a = Math.max(0, Math.floor((this.from - o) / STEP)), n = Math.min(v.all.length, Math.ceil((this.to - o) / STEP)) - a, per = Math.max(1, Math.ceil(n / 1400)), W = Math.ceil(n / per), H = 160;
    this.cv.width = W; this.cv.height = H;
    const g = this.cv.getContext("2d")!;
    // RGB wie in rekordbox: Bass rot, Mitten grün, Höhen blau; jede Säule bekommt die Mischfarbe.
    for (let c = 0; c < W; c++) {
      const beat = o + (a + c * per) * STEP;
      if (beat >= this.hideFrom) break;
      g.globalAlpha = !this.lit.length || this.lit.some(m => beat >= m.from && beat < m.to) ? 1 : 0.22;
      let h0 = 0, r = 0, gr = 0, b = 0;
      for (let i = a + c * per; i < Math.min(a + n, a + (c + 1) * per); i++) { h0 = Math.max(h0, v.all[i]!); r = Math.max(r, v.low[i]!); gr = Math.max(gr, v.mid[i]! * 0.8); b = Math.max(b, v.high[i]! * 0.9); }
      const top = Math.max(r, gr, b, 1e-3), col = (x: number) => Math.round(40 + 215 * (x / top) ** 1.5), y = Math.max(2, h0 * H * 0.94);
      g.fillStyle = `rgb(${col(r)},${col(gr)},${col(b)})`; g.fillRect(c, (H - y) / 2, 1, y);
    }
  }
}
