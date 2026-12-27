// Verzögerung messen: Das Mikrofon hört die Klicks der App und das Tippen auf Taste oder Pad.
//   Klicks  → Ausgabe + Mikrofon (so spät kommt ein Klatscher an, der genau im Takt ist)
//   Tippen  → Mikrofon − Taste
//   Differenz der beiden → Ausgabe + Taste (so spät kommt ein Tastendruck an, der genau im Takt ist)
// Alles rechnet mit Zeiten; das Taktgefühl des Benutzers spielt keine Rolle. EPL-2.0, Link-Suite.
import { tock } from "./synth";
import { median } from "./timing";

/** Abstände der Klicks in Sekunden. Ungleichmäßig, damit auch 1 s Verzögerung (Bluetooth) eindeutig bleibt. */
const GAPS = [0.4, 0.52, 0.36, 0.61, 0.44, 0.57, 0.39, 0.48, 0.55];
export const CLICKS: readonly number[] = GAPS.reduce<number[]>((a, g) => [...a, a.at(-1)! + g], [0]);
export const MAX_LAG = 1.2;
/** Heller, kurzer Klick: kommt auch aus kleinen Lautsprechern und Kopfhörern gut im Mikrofon an. */
export const ping = (sr: number): Float32Array => tock(sr, 2000).map(v => v * 1.3);

const STEP = 0.0005, W = 12; // Hüllkurve alle 0,5 ms, Anstieg über 6 ms

/** Anstieg der Lautstärke je Zeitschritt: Mittel der nächsten 6 ms minus Mittel der letzten 6 ms, ohne Brummen. */
function rise(pcm: Float32Array, sr: number, hz = 800): Float32Array {
  const n = Math.floor(pcm.length / (sr * STEP)), env = new Float32Array(n), k = 1 - Math.exp((-2 * Math.PI * hz) / sr);
  let lp = 0, lp2 = 0, i = 0;
  for (let b = 0; b < n; b++) {
    const end = Math.floor((b + 1) * sr * STEP);
    let s = 0, c = 0;
    for (; i < end; i++, c++) { lp += k * (pcm[i]! - lp); const u = pcm[i]! - lp; lp2 += k * (u - lp2); const v = u - lp2; s += v * v; }
    env[b] = Math.sqrt(s / Math.max(1, c));
  }
  const sum = new Float64Array(n + 1), out = new Float32Array(n);
  for (let b = 0; b < n; b++) sum[b + 1] = sum[b]! + env[b]!;
  for (let b = W; b + W <= n; b++) out[b] = (sum[b + W]! - 2 * sum[b]! + sum[b - W]!) / W;
  return out;
}
const noise = (r: Float32Array) => median(Array.from(r, Math.abs)) + 1e-6;

/** Verzögerung (Sekunden) zwischen gespielten und gehörten Klicks; `at` = Zeit von pcm[0], `t0` = Zeit des ersten Klicks. null = nicht sicher gehört. */
export function clickLag(pcm: Float32Array, sr: number, at: number, t0: number): number | null {
  const r = rise(pcm, sr), n = Math.round(MAX_LAG / STEP), base = CLICKS.map(c => (t0 + c - at) / STEP);
  let best = 0, lag = -1;
  for (let l = 0; l < n; l++) { const s = median(base.map(b => r[Math.round(b + l)] ?? 0)); if (s > best) { best = s; lag = l; } }
  if (lag < 0 || best < 6 * noise(r)) return null;
  // Mindestens 7 von 10 Klicks müssen genau dort ansteigen, sonst war es Zufall.
  const hit = base.filter(b => { let m = 0; for (let d = -4; d <= 4; d++) m = Math.max(m, r[Math.round(b + lag + d)] ?? 0); return m > best * 0.4; }).length;
  return hit >= 7 ? lag * STEP : null;
}

/** Wie viel später das Mikrofon ein Tippen meldet als die Taste (Sekunden, auch negativ). null = zu leise oder zu ungleich.
 *  Alle Anschläge werden übereinandergelegt, so hebt sich auch leises Tippen vom Raum ab. Tasten klicken hell, Gummi-Pads klingen dumpf: beides wird versucht. */
export function knockLag(pcm: Float32Array, sr: number, at: number, hits: readonly number[]): number | null {
  let best: { lag: number; clear: number } | null = null;
  for (const hz of [800, 150]) { const k = knocks(rise(pcm, sr, hz), at, hits); if (k && (!best || k.clear > best.clear * 1.5)) best = k; }
  return best?.lag ?? null;
}
const BACK = Math.round(0.06 / STEP), SPAN = BACK + Math.round(0.2 / STEP);
function knocks(r: Float32Array, at: number, hits: readonly number[]): { lag: number; clear: number } | null {
  const from = hits.map(h => Math.round((h - at) / STEP) - BACK).filter(a => a >= 0 && a + SPAN <= r.length);
  if (from.length < 6) return null;
  const sum = Float32Array.from({ length: SPAN }, (_, i) => median(from.map(a => { let m = -Infinity; for (let d = -6; d <= 6; d++) m = Math.max(m, r[a + i + d] ?? 0); return m; })));
  // Vergleich: dasselbe an Stellen, an denen niemand getippt hat (je 0,2 bis 0,3 s vor dem Anschlag).
  const quiet = median(Array.from({ length: 80 }, (_, i) => median(from.map(a => { let m = 0; for (let d = -6; d <= 6; d++) m = Math.max(m, r[a - 280 + i * 2 + d] ?? 0); return m; })))) + 1e-6;
  let top = 0; for (const v of sum) top = Math.max(top, v);
  if (top < 3 * quiet) return null;
  let i = 0; while (sum[i]! < top * 0.5) i++;
  // Feinlage je Anschlag: Spitze des ersten kräftigen Anstiegs in der Nähe.
  const lags = from.map(a => { let p = a + i; for (let j = a + i; j <= a + i + 36; j++) if ((r[j] ?? 0) > (r[p] ?? 0)) p = j; return { t: (p - a - BACK) * STEP, v: r[p] ?? 0 }; }).filter(x => x.v > quiet).map(x => x.t);
  if (lags.length < 6) return null;
  const m = median(lags);
  return median(lags.map(x => Math.abs(x - m))) <= 0.008 ? { lag: m, clear: top / quiet } : null;
}
