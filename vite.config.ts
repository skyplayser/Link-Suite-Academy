import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// Aufbau wie dB Link: base './', weil Electron die Seite als Datei lädt.
const dir = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  root: dir("./src/renderer/"),
  base: "./",
  publicDir: dir("./public/"),
  build: { outDir: dir("./dist/"), emptyOutDir: true, target: "es2022", modulePreload: false },
});
