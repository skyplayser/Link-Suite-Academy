import { describe, expect, it } from "vitest";
import { clickLag, CLICKS, knockLag, ping } from "../src/core/latency";

const SR = 48000;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
function room(sec: number, noise: number, hum = 0): Float32Array { return Float32Array.from({ length: sec * SR }, (_, i) => rnd() * noise + hum * Math.sin((i / SR) * 2 * Math.PI * 50)); }
function add(pcm: Float32Array, s: Float32Array, at: number, gain: number): void { const o = Math.round(at * SR); for (let i = 0; i < s.length && o + i < pcm.length; i++) pcm[o + i]! += s[i]! * gain; }
const thud = Float32Array.from({ length: 1500 }, (_, i) => rnd() * Math.exp(-i / 250));

describe("Verzögerung messen", () => {
  it.each([[0.012, 0.3, 0], [0.043, 0.02, 0.05], [0.21, 0.05, 0], [0.9, 0.1, 0]])("Klicks nach %f s, Lautstärke %f, Brummen %f", (lag, gain, hum) => {
    const pcm = room(8, 0.0015, hum), c = ping(SR);
    for (const t of CLICKS) { add(pcm, c, 0.5 + t + lag, gain); add(pcm, c, 0.5 + t + lag + 0.023, gain * 0.4); } // mit Raumecho
    expect(Math.abs(clickLag(pcm, SR, 100, 100.5)! - lag)).toBeLessThan(0.003);
  });
  it("hört Klicks trotz einzelner lauter Störungen", () => {
    const pcm = room(8, 0.002), c = ping(SR);
    CLICKS.forEach((t, i) => i % 5 && add(pcm, c, 0.5 + t + 0.06, 0.1));
    add(pcm, thud, 1.7, 0.9); add(pcm, thud, 3.1, 0.9);
    expect(Math.abs(clickLag(pcm, SR, 0, 0.5)! - 0.06)).toBeLessThan(0.003);
  });
  it("meldet Stille, Rauschen und fremde Geräusche als nicht gehört", () => {
    expect(clickLag(new Float32Array(8 * SR), SR, 0, 0.5)).toBeNull();
    expect(clickLag(room(8, 0.05), SR, 0, 0.5)).toBeNull();
    const pcm = room(8, 0.002); for (let t = 0.2; t < 7.5; t += 0.5) add(pcm, thud, t, 0.4);
    expect(clickLag(pcm, SR, 0, 0.5)).toBeNull();
  });
  it("misst das Tippen, auch wenn das Mikrofon schneller ist als die Taste", () => {
    for (const lag of [0.025, -0.02]) {
      const pcm = room(8, 0.001), hits = [1, 1.7, 2.3, 3.1, 3.8, 4.4, 5.2, 6].map(t => 50 + t);
      hits.forEach((h, i) => { add(pcm, thud, h - 50 + lag + (i % 3) * 0.002, 0.05 + (i % 2) * 0.03); add(pcm, thud, h - 50 + lag + 0.11, 0.03); }); // Loslassen klickt auch
      expect(Math.abs(knockLag(pcm, SR, 50, hits)! - lag)).toBeLessThan(0.006);
    }
    expect(knockLag(room(8, 0.001), SR, 0, [1, 2, 3, 4, 5, 6])).toBeNull();
  });
  it("hört dumpfe, leise Gummi-Pads neben einem Lüfter", () => {
    const pad = Float32Array.from({ length: 2400 }, (_, i) => Math.sin((i / SR) * 2 * Math.PI * 170) * Math.exp(-i / 500));
    for (const lag of [0.02, 0.065]) {
      const pcm = room(9, 0.003, 0.004), hits = [1, 1.9, 2.8, 3.8, 4.7, 5.5, 6.6, 7.5];
      hits.forEach((h, i) => add(pcm, pad, h + lag, i % 3 ? 0.02 : 0.03));
      expect(Math.abs(knockLag(pcm, SR, 0, hits)! - lag)).toBeLessThan(0.008);
    }
  });
  it("rät nicht: Rauschen und unpassende Geräusche ergeben nichts", () => {
    for (let k = 0; k < 40; k++) expect(knockLag(room(9, 0.01), SR, 0, [1, 1.9, 2.8, 3.8, 4.7, 5.5, 6.6, 7.5])).toBeNull();
    const pcm = room(9, 0.002); for (let t = 0.3; t < 8.5; t += 0.37) add(pcm, thud, t, 0.1);
    expect(knockLag(pcm, SR, 0, [1, 1.9, 2.8, 3.8, 4.7, 5.5, 6.6, 7.5])).toBeNull();
  });
});
