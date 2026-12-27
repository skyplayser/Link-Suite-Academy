// Klatschen erkennen: hohe Frequenzen, die plötzlich deutlich über dem Hintergrund liegen. Bässe aus den Lautsprechern
// fallen durch den Hochpass. Kein Ton wird gespeichert. EPL-2.0, Link-Suite.
const BLOCK = 64;

export class ClapDetector {
  private readonly k: number;
  private lp1 = 0; private lp2 = 0;
  private sum = 0; private n = 0;
  private pos = 0;
  private bg = 0.001;
  private quiet = 0;
  /** Lautester Block seit der letzten Abfrage (Anzeige). */
  peak = 0;
  constructor(private readonly sr: number, public sense = 0.5) { this.k = 1 - Math.exp((-2 * Math.PI * 1500) / sr); }

  /** Samples verarbeiten; liefert die Positionen (Sample-Zähler) erkannter Klatscher. */
  push(x: Float32Array): number[] {
    const out: number[] = [], floor = 0.09 * 10 ** (-1.6 * this.sense), rest = (0.11 * this.sr) / BLOCK;
    for (let i = 0; i < x.length; i++) {
      const v = x[i]!;
      this.lp1 += this.k * (v - this.lp1); const a = v - this.lp1;
      this.lp2 += this.k * (a - this.lp2); const b = a - this.lp2;
      this.sum += b * b; this.pos++;
      if (++this.n < BLOCK) continue;
      const rms = Math.sqrt(this.sum / BLOCK);
      this.sum = 0; this.n = 0; this.peak = Math.max(this.peak, rms);
      if (this.quiet > 0) this.quiet--;
      else if (rms > floor && rms > this.bg * 5) { out.push(this.pos - BLOCK); this.quiet = rest; }
      this.bg += (rms - this.bg) * (rms > this.bg ? 0.004 : 0.03);   // Hintergrund steigt langsam, fällt schneller
    }
    return out;
  }
}
