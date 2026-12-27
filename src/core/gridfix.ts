// Prüft, ob das Beatgrid zur dekodierten Datei passt: MP3-Dekoder schneiden den Anfang unterschiedlich ab, dann liegt das
// Raster von rekordbox um einige ms daneben. Gemessen wird der Einsatz der Bassdrum rund um jeden Beat. EPL-2.0, Link-Suite.

/** Verschiebung des Rasters in Sekunden (Kick minus Raster); 0, wenn das Ergebnis nicht eindeutig ist. */
export function gridOffset(pcm: Float32Array, sr: number, grid: readonly number[]): number {
  const hop = Math.round(sr / 1000), max = 60;                 // 1 ms Schritte, ±60 ms
  const k = 1 - Math.exp((-2 * Math.PI * 150) / sr);
  const acc = new Float64Array(2 * max + 1);
  const from = Math.floor(grid.length * 0.2), to = Math.min(grid.length, from + 160);
  let used = 0;
  for (let gi = from; gi < to; gi++) {
    const start = Math.round((grid[gi]! - 0.09) * sr), n = hop * (2 * max + 60);
    if (start < 0 || start + n >= pcm.length) continue;
    let lp = 0, lp2 = 0;
    const env: number[] = [];
    for (let i = 0, e = 0, c = 0; i < n; i++) {
      lp += k * (pcm[start + i]! - lp); lp2 += k * (lp - lp2);
      e += lp2 * lp2;
      if (++c === hop) { env.push(Math.sqrt(e / hop)); e = 0; c = 0; }
    }
    // Hüllkurve startet 90 ms vor dem Beat; Index 90 = Rasterpunkt.
    for (let d = -max; d <= max; d++) {
      const cur = env[90 + d], old = env[90 + d - 8];
      if (cur !== undefined && old !== undefined) acc[d + max]! += Math.max(0, cur - old);
    }
    used++;
  }
  if (used < 16) return 0;
  let bi = 0, sum = 0;
  for (let i = 0; i < acc.length; i++) { sum += acc[i]!; if (acc[i]! > acc[bi]!) bi = i; }
  if (acc[bi]! < 3 * (sum / acc.length)) return 0;              // kein klarer Gipfel
  const off = bi - max - 10;                                    // Tiefpass und Anstieg verzögern den Gipfel um rund 10 ms
  return Math.abs(off) >= 15 ? off / 1000 : 0;
}
