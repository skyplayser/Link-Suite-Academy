// Beat-Uhr eines Players aus einzelnen Beat-Meldungen: glättet das Netz-Zittern und zählt so, dass die Eins % 4 === 0 ist.
// EPL-2.0, Link-Suite.
export class DeckClock {
  bpm = 0;
  /** Zeitpunkt des letzten Beats (geglättet) und seine Nummer. */
  private t = 0;
  private n = 0;
  private ok = false;

  /** Beat gemeldet: Zeit in ms, Tempo, Platz im Takt (1–4). */
  beat(at: number, bpm: number, bar: number): void {
    const len = 60000 / bpm, k = Math.round((at - this.t) / len), err = at - (this.t + k * len);
    if (!this.ok || k < 0 || k > 8 || Math.abs(err) > 80) { this.t = at; this.n += Math.max(1, Math.min(8, k || 1)); this.ok = true; }
    else if (k > 0) { this.t = at - err * 0.7; this.n += k; }   // 30 % des Fehlers übernehmen
    this.bpm = bpm;
    const off = (((bar - 1 - this.n) % 4) + 4) % 4;             // Eins ausrichten, Zähler läuft nie zurück
    this.n += off;
  }
  /** Läuft, solange der letzte Beat höchstens zwei Schläge (plus Reserve) her ist. */
  playing(now: number): boolean { return this.ok && now - this.t < (2 * 60000) / this.bpm + 150; }
  beatAt(now: number): number | null { return this.playing(now) ? this.n + (now - this.t) / (60000 / this.bpm) : null; }
}
