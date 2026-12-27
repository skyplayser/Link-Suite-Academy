// Licht zum Song: passende Szene drücken, auf Level 3 Blackout vor dem Drop. Als Live-Mix zusätzlich Dimmer und Blitz.
// EPL-2.0, Link-Suite.
import { L } from "../../core/i18n";
import { lightWindow, phraseAt, sections, type Section } from "../../core/song";
import { partName } from "../../core/structure";
import { clamp, TapJudge } from "../../core/timing";
import type { Clock } from "../audio";
import { h } from "../ui";
import { digit, eachBeat, gradeText, openClock, type Env } from "./env";
import { drawStage, type Scene } from "./stage";

const FIT: Record<Section, Scene> = { intro: "warm", verse: "warm", outro: "warm", build: "build", drop: "drop", break: "break" };
const ORDER: Scene[] = ["warm", "build", "drop", "break", "black"];

/** Gewünschte Helligkeit je Abschnitt; der Aufbau steigt bis zum Drop. */
const DIM: Record<Section, number> = { intro: 0.6, verse: 0.6, outro: 0.6, build: 1, drop: 1, break: 0.4 };
export const light = (env: Env): void => play(env, false);
export const mix = (env: Env): void => play(env, true);

function play(env: Env, live: boolean): void {
  const name: Record<Scene, string> = { warm: L("Warm", "Warm"), build: "Build-up", drop: "Drop", break: "Break", black: "Blackout" };
  const part = (k: Section) => partName(k, env.song.info.pop);
  let clock: Clock, from: number, to: number;
  const info = env.song.info;
  if (env.live) {
    const c = openClock(env, 0, 0);
    if (!c) return;
    clock = c.clock; from = Math.ceil(clock.beat(performance.now()) ?? 0) + 4; to = from + 192;
  } else { ({ from, to } = lightWindow(info, 160)); clock = env.eng.deck(env.song).start(from); }
  let scene: Scene = "black", cur: Section | null = null, since = from, okB = 0, allB = 0, last: number | null = null, opening = true, darkAt: number | null = null, reacted = true;
  const react: number[] = [], drops: boolean[] = [];
  // Live-Mix: Dimmer (0–1), Blitz auf die Eins im Drop.
  let dim = live ? 0.6 : 1, flashAt = -Infinity, dimSum = 0, dimN = 0;
  const flashes = new TapJudge(live ? Array.from({ length: Math.ceil((to - from) / 4) }, (_, i) => Math.ceil(from / 4) * 4 + i * 4) : [], env.level), ones = new Set<number>();
  const slider = h("input", { type: "range", min: "0", max: "100", value: "60", class: "vslider", "aria-label": "Dimmer", on: { input: () => setDim(Number(slider.value) / 100) } }), wantEl = h("div", { class: "knob-want" });
  const setDim = (v: number) => { dim = clamp(v, 0, 1); slider.value = String(Math.round(dim * 100)); };
  const flash = (t: number) => {
    const b = clock.beat(t - env.offset);
    if (b === null) return;
    // Nie mehr als 3 Blitze je Sekunde zeigen, egal wie schnell gedrückt wird.
    if (t - flashAt >= 334) flashAt = t;
    if (cur !== "drop") return;
    const g = flashes.tap(b, clock.msPerBeat())?.grade ?? "miss";
    if (g === "miss") flashes.extras++;
    msg.textContent = `${L("Blitz", "Flash")}: ${gradeText(g)}`; msg.dataset.g = g;
  };
  const cv = h("canvas", { class: "stage-cv", role: "img", "aria-label": L("Bühne", "Stage") }), msg = h("div", { class: "tap-msg", role: "status" }), sub = h("div", { class: "tap-sub" }), line = h("div", { class: "song-line" }), head = h("i", { class: "head" });
  const bs = ORDER.map((s, i) => h("button", { type: "button", class: `scene s-${s}`, tabindex: "-1", on: { pointerdown: (e: PointerEvent) => { e.preventDefault(); set(i); } } }, h("kbd", null, i + 1), name[s]));
  const set = (i: number) => {
    scene = ORDER[i]!; bs.forEach((b, k) => b.classList.toggle("on", k === i)); env.midi.light([i + 1]);
    const b = clock.beat(performance.now());
    if (scene === "black" && b !== null) darkAt = b;
    if (b !== null && cur && FIT[cur] === scene && !reacted) { reacted = true; if (!opening) react.push(b - since); msg.textContent = b - since < 1 ? L("Genau auf die Eins!", "Right on the One!") : L("Passt!", "Fits!"); msg.dataset.g = b - since < 1 ? "perfect" : "good"; }
  };
  env.press(p => { const n = digit(p); if (n >= 1 && n <= 5) set(n - 1); else if (live && (p.pad >= 6 || p.code === "Space" || p.code === "clap")) flash(p.t); });
  if (live) {
    env.clean(env.midi.onKnob(v => setDim(v)));
    const kd = (e: KeyboardEvent) => { if (e.code === "ArrowUp" || e.code === "ArrowDown") { e.preventDefault(); setDim(dim + (e.code === "ArrowUp" ? 0.05 : -0.05)); } };
    window.addEventListener("keydown", kd); env.clean(() => window.removeEventListener("keydown", kd));
  }
  env.clean(() => env.midi.light([]));
  // Level 1 zeigt den ganzen Ablauf, Level 2 nur, was schon war.
  if (!env.live && env.level < 3) line.append(...sections(info).filter(s => s.to > from && s.from < to).map(s => h("span", { class: `sec s-${FIT[s.kind]}`, "data-from": s.from, vars: { left: `${((Math.max(from, s.from) - from) / (to - from)) * 100}%`, width: `${((Math.min(to, s.to) - Math.max(from, s.from)) / (to - from)) * 100}%` } }, part(s.kind))), head);
  env.root.append(h("div", { class: "light-stage" }, live ? h("div", { class: "mix-row" }, cv, h("div", { class: "knob" }, h("span", null, "Dimmer"), h("div", { class: "vwrap" }, env.level < 3 ? wantEl : null, slider), h("small", null, "↑ ↓"))) : cv, line, msg, sub, h("div", { class: "scenes" }, ...bs),
    live ? h("button", { type: "button", class: "btn big flash", tabindex: "-1", on: { pointerdown: (e: PointerEvent) => { e.preventDefault(); flash(e.timeStamp); } } }, L("Blitz", "Flash"), h("kbd", null, L("Leertaste", "Space"))) : null));
  sub.textContent = live ? L("Szene wechseln, Dimmer führen und im Drop auf jede Eins blitzen", "Change scenes, ride the dimmer and flash on every One in the drop") : env.level === 3 ? L("Szene passend zum Teil, dazu ein kurzer Blackout direkt vor jedem Drop", "Scene to match the part, plus a short blackout right before each drop") : L("Welche Szene passt zu dem, was du hörst?", "Which scene fits what you hear?");
  eachBeat(env, clock, b => {
    drawStage(cv, scene, b, clock.msPerBeat(), env.calm, live ? { dim, flash: clamp(1 - (performance.now() - flashAt) / 160, 0, 1) } : undefined);
    if (b < from) { last = b; return; }
    const now = env.live ? env.live.section : phraseAt(info, b)?.kind ?? null;
    if (now && now !== cur) {
      if (cur !== null && now === "drop") drops.push(darkAt !== null && b - darkAt <= 5);
      // Die allererste Szene ist kein Wechsel: Erst hören, dann drücken, ohne Abzug.
      opening = cur === null || (opening && FIT[cur] === FIT[now]);
      const same = cur !== null && FIT[cur] === FIT[now];
      cur = now;
      if (!same) { since = env.live ? b : phraseAt(info, b)!.beat; reacted = FIT[now] === scene; if (reacted && !opening) react.push(0); }
    }
    const next = env.live ? null : info.phrases.find(p => p.beat > b);
    // Blackout kurz vor dem Drop zählt als richtig; nach einem Wechsel gibt es zwei Beats Zeit.
    const darkOk = scene === "black" && next?.kind === "drop" && next.beat - b <= 4;
    if (cur && last !== null) { const d = clamp(b - last, 0, 1); allB += d; if (FIT[cur] === scene || darkOk || b - since < 2) okB += d; }
    if (live && cur) {
      const end = next?.beat, len = end !== undefined ? end - since : 32, want = cur === "build" ? clamp(0.35 + 0.65 * ((b - since) / Math.max(8, len)), 0, 1) : DIM[cur];
      wantEl.style.height = `${want * 100}%`;
      // Nach einem Wechsel zwei Beats Zeit; ein Blackout vor dem Drop darf dunkel sein.
      if (b - since >= 2 && !darkOk) { dimSum += clamp(1 - (Math.abs(dim - want) - 0.12) * 2.5, 0, 1); dimN++; }
      const n = Math.floor(b);
      if (cur === "drop" && n % 4 === 0 && b < to - 1) ones.add(n);
    }
    last = b;
    head.style.left = `${clamp((b - from) / (to - from), 0, 1) * 100}%`;
    if (env.level === 2) for (const s of line.querySelectorAll<HTMLElement>(".sec")) s.classList.toggle("hide", Number(s.dataset.from) > b);
    if (b >= to) {
      const fit = Math.round((okB / Math.max(1, allB)) * 100), dark = drops.filter(Boolean).length, score = env.level === 3 && drops.length ? Math.round(fit * 0.8 + (dark / drops.length) * 20) : fit;
      const avg = react.length ? react.reduce((x, y) => x + y, 0) / react.length : 0;
      if (live) {
        const onOne = react.length ? Math.round((react.filter(x => x < 1).length / react.length) * 100) : 100, fl = ones.size ? flashes.score(t => ones.has(t)) : null, dm = Math.round((dimSum / Math.max(1, dimN)) * 100);
        const total = fl === null ? Math.round((fit * 0.4 + onOne * 0.2 + dm * 0.2) / 0.8) : Math.round(fit * 0.4 + onOne * 0.2 + fl * 0.2 + dm * 0.2);
        const weak = Math.min(fit, onOne, dm, fl ?? 100);
        env.finish({ score: total, lines: [L(`Passende Szene: ${fit}`, `Right scene: ${fit}`), L(`Wechsel auf der Eins: ${onOne}`, `Changes on the One: ${onOne}`), L(`Dimmer: ${dm}`, `Dimmer: ${dm}`), ...(fl === null ? [] : [L(`Blitze im Takt: ${fl}`, `Flashes in time: ${fl}`)])],
          tip: weak >= 80 ? L("Das ist schon ein echtes Live-Licht. Probier ein anderes Genre oder das nächste Level.", "That is real live lighting. Try another genre or the next level.") : weak === dm ? L("Führ den Dimmer im Aufbau gleichmäßig hoch, damit er zum Drop ganz offen ist, und nimm ihn im Break zurück.", "Raise the dimmer evenly through the build so it is fully open at the drop, and pull it back in the break.") : weak === fl ? L("Im Drop gehört der Blitz auf die Eins. Ein Finger bleibt auf der Leertaste und zählt mit.", "In the drop the flash belongs on the One. Keep one finger on the space bar and count along.") : L("Zähl die 8 Takte mit und leg den Finger vorher auf die nächste Szene.", "Count the 8 bars and rest your finger on the next scene beforehand.") });
        return;
      }
      env.finish({ score, lines: [L(`${fit} % der Zeit die passende Szene`, `Right scene ${fit} % of the time`), L(`Wechsel im Mittel ${avg.toFixed(1).replace(".", ",")} Beats nach der Eins`, `Changes on average ${avg.toFixed(1)} beats after the One`), ...(env.level === 3 && drops.length ? [L(`Blackout vor dem Drop: ${dark} von ${drops.length}`, `Blackout before the drop: ${dark} of ${drops.length}`)] : [])],
        tip: avg > 2 ? L("Zähl die 8 Takte mit, dann drückst du auf den Wechsel statt danach.", "Count the 8 bars and you will press on the change instead of after it.") : L("Gutes Gespür. Probier es mit eigener Musik, da ist der Aufbau weniger brav.", "Good feel. Try it with your own music, where the structure is less tidy.") });
    }
  });
}
