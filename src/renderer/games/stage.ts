// Kleine Bühne auf Canvas: Traverse mit Movingheads, Pult, Publikum. Szenen, Puls und Blitze wechseln höchstens dreimal je Sekunde. EPL-2.0, Link-Suite.
export type Scene = "warm" | "build" | "drop" | "break" | "black";
const COL = { red: [255, 59, 59], amber: [255, 176, 32], green: [61, 220, 132], cyan: [34, 200, 240], violet: [180, 92, 255], white: [255, 255, 255] } as const;
type C = readonly [number, number, number];

/** Gezeigte Szene je Bühne: Wer schnell hin und her schaltet, sieht trotzdem höchstens drei Wechsel je Sekunde. */
const shown = new WeakMap<HTMLCanvasElement, { scene: Scene; at: number }>();
export const HOLD = 334;
export function calmScene(last: { scene: Scene; at: number } | undefined, want: Scene, now: number): { scene: Scene; at: number } {
  return !last ? { scene: want, at: now - HOLD } : last.scene === want || now - last.at < HOLD ? last : { scene: want, at: now };
}

export function drawStage(cv: HTMLCanvasElement, wanted: Scene, beat: number, msPerBeat: number, calm: boolean, hand?: { dim: number; flash: number }): void {
  const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const st = calmScene(shown.get(cv), wanted, performance.now()), scene = st.scene; shown.set(cv, st);
  // Bei schnellen Songs nur jeder zweite Beat (≤ 3 je Sekunde); „Ruhiges Licht“ schaltet Puls und Blitze ab. Der DJ nickt immer mit.
  const every = msPerBeat < 340 ? 2 : 1;
  const g = cv.getContext("2d")!, f = beat - Math.floor(beat), nod = (1 - f) ** 2, pulse = calm || Math.floor(beat) % every ? 0 : hand ? nod * 0.3 : nod, n = 8, floor = H * 0.8, top = H * 0.12;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.globalCompositeOperation = "source-over";
  g.fillStyle = "#07080c"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#12151d"; g.fillRect(0, floor, W, H - floor);
  g.globalCompositeOperation = "lighter";
  const beam = (i: number, ang: number, c: C, a: number, wide = 0.07) => {
    if (a <= 0.01) return;
    const x = W * (0.08 + (0.84 * i) / (n - 1)), len = H * 0.95, x2 = x + Math.sin(ang) * len, y2 = top + Math.cos(ang) * len, w = len * wide;
    const gr = g.createLinearGradient(x, top, x2, y2);
    gr.addColorStop(0, `rgba(${c.join()},${0.75 * a})`); gr.addColorStop(1, `rgba(${c.join()},0)`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - 3, top); g.lineTo(x + 3, top); g.lineTo(x2 + w, y2); g.lineTo(x2 - w, y2); g.fill();
    g.fillStyle = `rgba(${c.join()},${a})`; g.beginPath(); g.arc(x, top, 5, 0, 7); g.fill();
  };
  const wash = (c: C, a: number) => { const gr = g.createRadialGradient(W / 2, floor, 0, W / 2, floor, W * 0.6); gr.addColorStop(0, `rgba(${c.join()},${a})`); gr.addColorStop(1, `rgba(${c.join()},0)`); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
  const move = calm ? 0.4 : 1;
  for (let i = 0; i < n; i++) {
    const s = i < n / 2 ? 1 : -1, c = [COL.red, COL.amber, COL.green, COL.cyan, COL.violet];
    if (scene === "warm") beam(i, s * 0.18 + Math.sin(beat * 0.12 + i) * 0.06 * move, COL.amber, 0.3 + 0.1 * pulse, 0.1);
    if (scene === "build") { const k = (beat % 16) / 16; beam(i, s * (0.7 - 0.6 * k), COL.cyan, 0.25 + 0.55 * k * (calm || Math.floor(beat) % 2 === i % 2 ? 1 : 0.45), 0.05); }
    if (scene === "drop") beam(i, Math.sin(beat * 0.8 * move + i * 0.8) * 0.6, c[(i + Math.floor(beat / 2)) % 5]!, 0.55 + 0.45 * pulse, 0.06);
    if (scene === "break" && i % 2) beam(i, s * 0.35 + Math.sin(beat * 0.1 + i) * 0.12 * move, i % 4 === 1 ? COL.violet : [70, 110, 255], 0.4, 0.13);
  }
  if (scene === "warm") wash(COL.amber, 0.16);
  if (scene === "build") wash(COL.cyan, 0.05 + 0.12 * ((beat % 16) / 16));
  if (scene === "break") wash([70, 110, 255], 0.2);
  if (scene === "drop") {
    wash(COL.violet, 0.16 + 0.12 * pulse);
    if (!calm && !hand && Math.floor(beat) % every === 0 && f < 0.12) { g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(0, 0, W, H); }
  }
  g.globalCompositeOperation = "source-over";
  if (hand) {                                                    // Live-Mix: Dimmer und Blitz von Hand
    g.fillStyle = `rgba(7,8,12,${1 - hand.dim})`; g.fillRect(0, 0, W, H);
    if (hand.flash && !calm) { g.fillStyle = `rgba(255,255,255,${0.45 * hand.flash})`; g.fillRect(0, 0, W, H); }
  }
  g.fillStyle = "#272C39"; g.fillRect(W * 0.04, top - 12, W * 0.92, 5);
  g.fillStyle = "#1A1E2A"; g.fillRect(W * 0.4, floor - H * 0.1, W * 0.2, H * 0.1);
  g.fillStyle = "#0b0d12"; g.beginPath(); g.arc(W / 2, floor - H * 0.16 - nod * 3, H * 0.028, 0, 7); g.fill(); g.fillRect(W / 2 - H * 0.035, floor - H * 0.135 - nod * 3, H * 0.07, H * 0.05);
  g.fillStyle = "#040507";
  for (let i = 0; i < 34; i++) { const x = (W * (i + 0.5)) / 34, y = H * 0.93 - ((i * 7919) % 13) - (scene === "drop" ? nod * 9 : nod * 3) * ((i % 3) / 2); g.beginPath(); g.arc(x, y, H * 0.026, 0, 7); g.fill(); g.fillRect(x - H * 0.034, y + H * 0.018, H * 0.068, H); }
}
