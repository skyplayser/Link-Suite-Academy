// Bündelt Main-Prozess und Preload (TypeScript) als CommonJS, wie dB Link.
import { build } from "esbuild";

await build({
  entryPoints: { main: "src/main/main.ts", preload: "src/main/preload.ts" },
  outdir: "dist-electron", outExtension: { ".js": ".cjs" },
  bundle: true, platform: "node", format: "cjs", target: "node22", external: ["electron"], sourcemap: true, logLevel: "info",
});
// AudioWorklet als eigene Datei (Vite kopiert public/ nach dist/).
await build({ entryPoints: { "clap-worklet": "src/renderer/worklet.ts" }, outdir: "public", bundle: true, platform: "browser", format: "esm", target: "es2022", logLevel: "info" });
