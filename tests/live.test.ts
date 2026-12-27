// Netz-Teil über Loopback auf eigenen Testports, nie auf 50000/50001.
import dgram from "node:dgram";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { buildBeat } from "../src/core/prodjlink";
import { Library } from "../src/main/library";
import { Live, type LiveMsg } from "../src/main/live";

let live: Live | undefined;
afterEach(() => live?.stop());
const until = async (f: () => boolean) => { for (let i = 0; i < 400 && !f(); i++) await new Promise(r => setTimeout(r, 10)); expect(f()).toBe(true); };

it("hört Beat-Pakete mit, wenn LJ Link nicht läuft, und gibt die Ports frei", async () => {
  const got: LiveMsg[] = [], ports = { announce: 47691, beat: 47692 };
  live = new Live(m => got.push(m), () => "127.0.0.1:47693", ports);
  live.start();
  await until(() => live!.mode === "direct");
  const s = dgram.createSocket("udp4");
  s.send(buildBeat({ device: 1, name: "CDJ-2000NXS2", trackBpm: 124, pitch: 1, bar: 1 }), ports.beat, "127.0.0.1");
  await until(() => got.some(m => m.t === "beat"));
  expect(live.devices).toEqual([{ device: 1, name: "CDJ-2000NXS2", mixer: false }]);
  live.stop();
  await new Promise<void>((res, rej) => { const x = dgram.createSocket("udp4"); x.once("error", rej); x.bind(ports.beat, () => x.close(() => res())); });
  s.close();
});

it("meldet blockiert, wenn ein anderes Programm den Beat-Port hält", async () => {
  const s = dgram.createSocket("udp4");
  await new Promise<void>(r => s.bind(47692, () => r()));
  live = new Live(() => {}, () => "127.0.0.1:47693", { announce: 47691, beat: 47692 });
  live.start();
  await until(() => live!.mode === "blocked");
  s.close();
});

it("Stick: Pfade außerhalb des Sticks werden nicht geladen", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "linkacademy-")), stick = path.join(root, "stick");
  const u32 = (n: number) => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255], w16 = (n: number) => [n >> 8, n & 255];
  const dat = (p: string) => {
    const pp = [...p].flatMap(c => w16(c.charCodeAt(0))), q = Array.from({ length: 128 }, (_, i) => [...w16((i % 4) + 1), ...w16(12400), ...u32(100 + i * 484)]).flat();
    return Uint8Array.from([..."PMAI"].map(c => c.charCodeAt(0)).concat(u32(28), Array(20).fill(0),
      [..."PPTH"].map(c => c.charCodeAt(0)), u32(16), u32(16 + pp.length), u32(pp.length), pp, [..."PQTZ"].map(c => c.charCodeAt(0)), u32(24), u32(24 + q.length), u32(0), u32(0x80000), u32(128), q));
  };
  for (const [i, p] of ["/Contents/A/B/Lied.mp3", "/../geheim.mp3"].entries()) {
    const d = path.join(stick, "PIONEER", "USBANLZ", `P${i}`, "X");
    await mkdir(d, { recursive: true }); await writeFile(path.join(d, "ANLZ0000.DAT"), dat(p));
  }
  await mkdir(path.join(stick, "Contents/A/B"), { recursive: true });
  await writeFile(path.join(stick, "Contents/A/B/Lied.mp3"), "x"); await writeFile(path.join(root, "geheim.mp3"), "x");
  const lib = new Library(), r = await lib.scan("", () => {}, path.join(root, "nix"), [stick]);
  expect(r).toEqual({ rekordbox: 0, sticks: 1, noFile: 1 });
  expect(lib.rows).toMatchObject([{ title: "Lied", artist: "A", from: "stick", bpm: 124 }]);
  expect((await lib.load(lib.rows[0]!.id))!.info.grid.length).toBe(128);
  expect(await lib.load("own:gibtsnicht")).toBeNull();
  await rm(root, { recursive: true });
});
