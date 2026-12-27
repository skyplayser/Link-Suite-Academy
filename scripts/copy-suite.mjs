// Kopiert die gemeinsamen Bausteine der Link-Suite (Startanimation, Hinweis „Link-Suite laden“) in Link-Suite Academy, wie dB Link.
// Quelle: Suite-Launcher design/. Nicht hier anpassen, sondern dort, dann `npm run suite`.
// Fehlt die Quelle, bleiben die vorhandenen Kopien. EPL-2.0, Link-Suite.
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const SRC = process.env.LINKACADEMY_SUITE_SRC ?? path.resolve("../Suite-Launcher/design");
const TEXT = [
  ["intro-programm/program-intro.js", "src/renderer/intro"], ["intro-programm/program-intro.d.ts", "src/renderer/intro"], ["intro-programm/program-intro.css", "src/renderer/intro"],
  ["launcher-hinweis/launcher-hint.js", "src/renderer/suite"], ["launcher-hinweis/launcher-hint.d.ts", "src/renderer/suite"], ["launcher-hinweis/launcher-hint.css", "src/renderer/suite"],
  ["launcher-hinweis/launcher-detect.ts", "src/main/suite"],
];
const ICONS = ["suite-symbol.svg", "suite-logo-dark.svg", "suite-logo-light.svg", "la-logo-dark.svg", "la-logo-light.svg", "lj-icon.svg", "ljl-icon.png", "vj-icon.svg", "vd-icon.svg", "net-icon.svg", "cr-icon.svg", "pl-icon.svg", "db-icon.svg", "la-icon.svg"];

try { await stat(path.join(SRC, TEXT[0][0])); } catch { console.log(`Suite-Bausteine: ${SRC} fehlt, vorhandene Kopien bleiben.`); process.exit(0); }
for (const [f, dir] of TEXT) {
  const src = path.join(SRC, f), note = `Kopie von Suite-Launcher/design/${f} (Stand ${(await stat(src)).mtime.toISOString()}), unverändert, siehe scripts/copy-suite.mjs`;
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, path.basename(f)), (f.endsWith(".css") ? `/* ${note} */\n` : `// ${note}\n`) + await readFile(src, "utf8"));
}
await mkdir("public/intro/icons", { recursive: true }); await mkdir("public/suite", { recursive: true });
for (const f of ICONS) await copyFile(path.join(SRC, "intro-programm/icons", f), path.join("public/intro/icons", f));
await copyFile(path.join(SRC, "launcher-hinweis/icons/link-suite-icon.svg"), "public/suite/link-suite-icon.svg");
console.log(`Suite-Bausteine: ${TEXT.length} Dateien und ${ICONS.length + 1} Bilder kopiert.`);
