// Taktgefühl-Spiele nach der Recherche (docs/KONZEPT.md): Weniger Klick, Klatsch mit, Klatsch-Echo, Unterteilen,
// Passt der Schlag?, Zwei Rhythmen. EPL-2.0, Link-Suite.
import { L } from "../../core/i18n";
import { clamp, NoteJudge, TapJudge, type Grade } from "../../core/timing";
import { Pulse, SongPulse } from "../audio";
import { btn, h } from "../ui";
import { eachBeat, errText, gradeText, isTap, openClock, TapStage, tapWord, tendency, type Env } from "./env";

const range = (a: number, n: number) => Array.from({ length: n }, (_, i) => a + i);
const shuffle = <T>(v: readonly T[]): T[] => { const a = [...v]; for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k]!, a[i]!]; } return a; };
/** Klick ohne hohe Anteile, wenn das Mikrofon mithört. */
const click = (env: Env) => (env.mic ? env.eng.soft : env.eng.click);
function startPulse(env: Env): Pulse | SongPulse { const p = env.music ? new SongPulse(env.eng, env.song) : new Pulse(env.eng, env.bpm); env.clean(() => p.stop()); return p; }

/** Zeile aus Feldern: welche Noten dran sind (want) und wo man gerade ist (on). */
class Strip {
  readonly el = h("div", { class: "strip" });
  constructor(want: readonly boolean[] = []) { this.set(want); }
  set(want: readonly boolean[]): void { this.el.replaceChildren(...want.map(w => h("i", { class: w ? "want" : "" }))); }
  hide(v: boolean): void { this.el.classList.toggle("veil", v); }
  at(i: number): void { [...this.el.children].forEach((c, k) => c.classList.toggle("on", k === i)); }
}

/** Der Klick wird immer seltener, gedrückt wird weiter auf jeden Beat. */
export function fade(env: Env): void {
  const steps = [[1, 2, 4], [1, 4, 8], [1, 4, 8, 16]][env.level - 1]!, lead = 4, p = startPulse(env), k = click(env), heard = new Set<number>();
  let end = lead;
  const parts = steps.map(s => { const from = end; end += s === 16 ? 32 : 16; return { s, from, to: end }; });
  for (let i = 0; i < lead; i++) p.play(k, i, i ? 0.7 : 1);
  for (const x of parts) for (let b = x.from; b < x.to; b += x.s) { p.play(k, b, b % 4 ? 0.7 : 1); heard.add(b); }
  p.play(k, end);
  const j = new TapJudge(range(lead, end - lead), env.level);
  const onTap = (t: number) => { const r = j.tap(p.beat(t - env.offset), p.msPerBeat()); if (r) st.hit(r.grade, r.err); };
  const st = new TapStage(tapWord(env), onTap), head = h("h2");
  const label: Record<number, string> = { 1: L("Klick auf jedem Beat", "Click on every beat"), 2: L("Klick auf jedem 2. Beat", "Click on every 2nd beat"), 4: L("Klick nur auf der Eins", "Click on the One only"), 8: L("Klick alle 2 Takte", "Click every 2 bars"), 16: L("Klick alle 4 Takte", "Click every 4 bars") };
  env.root.append(h("div", { class: "center-col" }, head, st.el));
  env.press(x => { if (isTap(x)) onTap(x.t); });
  env.frame(perf => {
    const b = p.beat(perf), part = parts.find(x => b < x.to) ?? parts.at(-1)!, first = part === parts[0];
    head.textContent = label[part.s]!;
    st.draw(b, { guide: first && b >= 0, dots: first && b >= 0, progress: (b - lead) / (end - lead), wait: b < lead - 1.5 });
    st.el.classList.toggle("quiet", b >= lead && !heard.has(Math.floor(b)));
    if (b < lead - 0.4) st.say(b < 0 ? "" : String(lead - Math.floor(b)));
    if (b > end + 0.3) {
      const alone = j.score(t => !heard.has(t)), t = tendency(j.errors);
      env.finish({ score: alone, lines: [L(`Mit Klick: ${j.score(x => heard.has(x))} Punkte, ohne Klick: ${alone} Punkte`, `With click: ${j.score(x => heard.has(x))} points, without: ${alone} points`), t.line],
        tip: alone < 60 ? L("Zähl leise „1, 2, 3, 4“ weiter und beweg dich mit. Kommt der Klick zu früh oder zu spät, gleich dich sanft an.", "Keep counting “1, 2, 3, 4” quietly and move along. If the click comes early or late, adjust gently.") : t.tip });
    }
  });
}

/** Mitklatschen zum Song: jeder Beat, nur 2 und 4, oder genau dazwischen. */
export function clap(env: Env): void {
  const count = [32, 48, 48][env.level - 1]!, c = openClock(env, count, 8);
  if (!c) return;
  const targets = range(c.first, count).filter(b => env.level !== 2 || b % 2 === 1).map(b => (env.level === 3 ? b + 0.5 : b)), j = new NoteJudge(targets, env.level);
  const strip = new Strip(range(0, 8).map(i => (env.level === 1 ? i % 2 === 0 : env.level === 2 ? i % 4 === 2 : i % 2 === 1)));
  const onTap = (t: number) => { const b = c.clock.beat(t - env.offset), r = b === null ? null : j.tap(b, c.clock.msPerBeat()); if (r) st.hit(r.grade, r.err); };
  const st = new TapStage(tapWord(env), env.mic ? () => {} : onTap);
  const what = [L("Auf jeden Beat", "On every beat"), L("Nur auf 2 und 4, wie die Snare", "Only on 2 and 4, like the snare"), L("Genau zwischen die Beats", "Right between the beats")][env.level - 1]!;
  env.root.append(h("div", { class: "center-col" }, h("h2", null, what), strip.el, st.el));
  env.press(p => { if (isTap(p)) onTap(p.t); });
  eachBeat(env, c.clock, b => {
    const x = b - c.first, left = c.first - Math.floor(b);
    st.draw(b, { guide: env.level === 1 && x < 8, dots: true, progress: x / count, wait: x < -1.5 });
    strip.at(Math.floor((((b % 4) + 4) % 4) * 2));
    if (x < -0.6) st.say(left > 4 ? L("Hör zu …", "Listen …") : String(left));
    if (x > count + 0.4) {
      const t = tendency(j.errors);
      env.finish({ fit: t.fit, score: j.score(), lines: [L(`${j.hits} von ${targets.length} getroffen, ${j.extras}-mal daneben`, `Hit ${j.hits} of ${targets.length}, ${j.extras} off`), t.line], tip: env.level === 3 && j.score() < 60 ? L("Sag „1 und 2 und“ mit. Dran bist du nur auf „und“, der Fuß tippt auf die Zahlen.", "Say “1 and 2 and”. You play only on the “and” while your foot taps the numbers.") : env.mic && Math.abs(t.shift) > 45 ? L("Alles gleichmäßig versetzt? Dann miss in den Einstellungen die Verzögerung neu.", "Everything shifted evenly? Then measure the delay again in the settings.") : t.tip });
    }
  });
}

/** Muster in Sechzehnteln eines Takts. */
const CALLS: readonly (readonly (readonly number[])[])[] = [
  [[0, 4, 8, 12], [0, 4, 6, 8, 12], [0, 4, 8, 10, 12], [0, 8, 12], [0, 2, 4, 8, 12], [0, 4, 8, 12, 14]],
  [[0, 6, 8, 12], [0, 4, 6, 10, 12], [0, 6, 12], [0, 2, 6, 8, 12], [0, 4, 10, 14], [0, 6, 10, 12], [0, 2, 4, 10, 12]],
  [[0, 3, 6, 8, 12], [0, 3, 6, 10, 12], [0, 4, 7, 8, 12], [0, 2, 3, 8, 10, 11], [0, 6, 7, 8, 14], [0, 3, 8, 11, 12]],
];
/** Ein Takt wird vorgespielt, im nächsten antwortest du. */
export function echo(env: Env): void {
  const calls = shuffle(CALLS[env.level - 1]!).slice(0, 6), lead = 4, p = startPulse(env), end = lead + calls.length * 8;
  for (let b = 0; b <= end; b++) p.play(env.eng.soft, b, b % 4 ? 0.45 : 0.75);
  calls.forEach((c, r) => c.forEach(s => p.play(env.eng.tock, lead + r * 8 + s / 4)));
  const j = new NoteJudge(calls.flatMap((c, r) => c.map(s => lead + r * 8 + 4 + s / 4)), env.level);
  const mine = (b: number) => { const x = (b - lead) % 8; return b > lead && (x > 3.6 || x < 0.2) && b < end + 0.2; };
  const onTap = (t: number) => {
    const b = p.beat(t - env.offset);
    if (!mine(b)) return;
    const r = j.tap(b, p.msPerBeat());
    if (r) st.hit(r.grade, r.err);
  };
  const st = new TapStage(tapWord(env), env.mic ? () => {} : onTap), head = h("h2"), strip = new Strip();
  env.root.append(h("div", { class: "center-col" }, head, strip.el, st.el));
  env.press(x => { if (isTap(x)) onTap(x.t); });
  let shown = -1;
  env.frame(perf => {
    const b = p.beat(perf), x = b - lead, r = clamp(Math.floor(x / 8), 0, calls.length - 1), ans = x >= 0 && x % 8 >= 4;
    if (r !== shown) { shown = r; strip.set(range(0, 16).map(i => calls[r]!.includes(i))); }
    // Level 1 zeigt das Muster immer, Level 2 nur beim Vorspielen, Level 3 gar nicht.
    strip.hide(x < 0 || env.level === 3 || (env.level === 2 && ans));
    strip.at(x < 0 ? -1 : Math.floor((x % 4) * 4));
    head.textContent = x < 0 ? L("Gleich geht’s los", "Get ready") : ans ? L(`Du bist dran (${r + 1} von ${calls.length})`, `Your turn (${r + 1} of ${calls.length})`) : L("Hör zu", "Listen");
    st.draw(b, { guide: false, dots: b >= 0, progress: x / (end - lead), wait: !ans && (x < 0 || x % 8 < 3.5) });
    if (b > end + 0.4) { const t = tendency(j.errors); env.finish({ score: j.score(), lines: [L(`${j.hits} von ${j.targets.length} Schlägen getroffen, ${j.extras} zu viel`, `Hit ${j.hits} of ${j.targets.length} notes, ${j.extras} too many`), t.line], tip: j.score() < 60 ? L("Sing das Muster beim Zuhören leise mit („da, da-da, da“) und spiel dann, was du gesungen hast.", "Quietly sing the pattern while listening (“da, da-da, da”), then play what you sang.") : t.tip }); }
  });
}

/** Viertel, Achtel, Triolen, Sechzehntel im Wechsel über demselben Puls. */
export function split(env: Env): void {
  const plan = [[1, 2, 1, 2], [1, 2, 3, 2, 3, 1], [1, 2, 3, 4, 3, 4, 2]][env.level - 1]!, len = 8, lead = 4, p = startPulse(env), k = click(env), end = lead + plan.length * len, notes: number[] = [];
  const name: Record<number, string> = { 1: L("1 Schlag je Beat", "1 note per beat"), 2: L("2 Schläge je Beat: „1 und 2 und“", "2 notes per beat: “1 and 2 and”"), 3: L("3 Schläge je Beat: „1-la-li“", "3 notes per beat: “1-la-li”"), 4: L("4 Schläge je Beat: „1-e-und-e“", "4 notes per beat: “1-e-and-a”") };
  for (let b = 0; b <= end; b++) p.play(k, b, b % 4 ? 0.7 : 1);
  plan.forEach((n, i) => { for (let s = 0; s < len * n; s++) { const b = lead + i * len + s / n; notes.push(b); if (env.level === 1 && s % n) p.play(env.eng.tick, b, 0.35); } });
  const j = new NoteJudge(notes, env.level), onTap = (t: number) => { const r = j.tap(p.beat(t - env.offset), p.msPerBeat()); if (r) st.hit(r.grade, r.err); };
  const st = new TapStage(tapWord(env), onTap), head = h("h2"), nextUp = h("p", { class: "muted" }), strip = new Strip();
  env.root.append(h("div", { class: "center-col" }, head, nextUp, strip.el, st.el));
  env.press(x => { if (isTap(x)) onTap(x.t); });
  let cur = -1;
  env.frame(perf => {
    const b = p.beat(perf), x = b - lead, i = clamp(Math.floor(x / len), 0, plan.length - 1), n = plan[i]!;
    if (i !== cur) { cur = i; head.textContent = name[n]!; strip.set(range(0, n).map(() => true)); }
    const left = Math.ceil((i + 1) * len - x), nx = plan[i + 1];
    nextUp.textContent = x < 0 ? (b < 0 ? " " : L(`Los in ${lead - Math.floor(b)}`, `Go in ${lead - Math.floor(b)}`)) : nx && left <= 4 ? L(`In ${left}: ${name[nx]}`, `In ${left}: ${name[nx]}`) : " ";
    strip.at(x < 0 ? -1 : Math.floor((x % 1) * n));
    st.draw(b, { guide: true, dots: b >= 0, progress: x / (end - lead), wait: x < -1.5 });
    if (b > end + 0.3) {
      const by = [...new Set(plan)].sort().map(q => { const s = plan.flatMap((v, y) => (v === q ? [lead + y * len] : [])), hits = s.reduce((a, f) => a + j.score(f - 0.05, f + len - 0.05), 0) / s.length; return `${q}×: ${Math.round(hits)}`; });
      const s = j.score(), t = tendency(j.errors);
      env.finish({ score: s, lines: [L(`Punkte je Unterteilung – ${by.join(", ")}`, `Points per subdivision – ${by.join(", ")}`), t.line], tip: s < 60 ? L("Sprich die Silben laut mit und nimm zwei Finger im Wechsel. Stell das Tempo ruhig niedriger.", "Say the syllables out loud and alternate two fingers. Feel free to lower the tempo.") : t.tip });
    }
  });
}

/** Vier Klicks, ein stiller Takt, ein Ton: zu früh, genau oder zu spät? */
export function fit(env: Env): void {
  const kinds = shuffle([-1, -1, -1, 0, 0, 0, 1, 1, 1]), rounds = kinds.length;
  let i = 0, right = 0, diff = [0.3, 0.22, 0.16][env.level - 1]!, best = 1, bpm = env.bpm, p: Pulse | null = null, open = false, asked = false;
  env.clean(() => p?.stop());
  const head = h("h2"), dots = [1, 2, 3, 4].map(n => h("i", null, n)), msg = h("div", { class: "tap-msg", role: "status" }), sub = h("div", { class: "tap-sub" });
  const names = [L("← Zu früh", "← Too early"), L("↓ Passt", "↓ On time"), L("Zu spät →", "Too late →")], ask = names.map((n, k) => btn(n, "big answer", () => answer(k - 1)));
  const again = btn(L("Noch einmal hören ↑", "Play again ↑"), "ghost", () => { if (open || !asked) play(); });
  const play = () => {
    p?.stop(); p = new Pulse(env.eng, bpm, 0.4); open = asked = false; ask.forEach(b => (b.disabled = true));
    for (let b = 0; b < 4; b++) p.play(env.eng.click, b, b ? 0.7 : 1);
    p.play(env.eng.tock, 8 + kinds[i]! * diff);
  };
  const next = () => { bpm = env.bpm * (0.92 + Math.random() * 0.16); head.textContent = L(`Runde ${i + 1} von ${rounds}`, `Round ${i + 1} of ${rounds}`); sub.textContent = ""; play(); };
  const answer = (v: number) => {
    if (!open) return;
    open = false; ask.forEach(b => (b.disabled = true));
    const k = kinds[i]!, ok = v === k, ms = Math.round((diff * 60000) / bpm);
    if (ok) { right++; if (k) best = Math.min(best, diff); }
    msg.textContent = ok ? L("Richtig!", "Correct!") : L("Leider nein", "Not quite"); msg.dataset.g = ok ? "perfect" : "miss";
    sub.textContent = k ? L(`Der Ton kam ${ms} ms ${k < 0 ? "zu früh" : "zu spät"}`, `The tone was ${ms} ms ${k < 0 ? "early" : "late"}`) : L("Der Ton saß genau auf der Eins", "The tone was right on the One");
    diff = clamp(diff * (ok ? 0.85 : 1.25), 0.05, 0.35);
    env.after(1600, () => {
      if (++i < rounds) next();
      else env.finish({ score: Math.round((right / rounds) * 100), lines: [L(`${right} von ${rounds} richtig`, `${right} of ${rounds} correct`), ...(best < 1 ? [L(`Feinster erkannter Versatz: ${Math.round((best * 60000) / env.bpm)} ms`, `Smallest offset heard: ${Math.round((best * 60000) / env.bpm)} ms`)] : [])], tip: L("Wipp im stillen Takt mit Fuß oder Finger weiter. Wer sich mitbewegt, hört genauer, ob der Schlag passt.", "Keep tapping your foot or finger in the silent bar. Moving along makes it easier to hear whether the note fits.") });
    });
  };
  env.press(x => { const k = ["ArrowLeft", "ArrowDown", "ArrowRight"].indexOf(x.code); if (k >= 0) answer(k - 1); else if (x.pad >= 1 && x.pad <= 3) answer(x.pad - 2); else if ((x.code === "ArrowUp" || x.pad === 8) && (open || !asked)) play(); });
  env.root.append(h("div", { class: "center-col" }, head, h("div", { class: "dots" }, ...dots), msg, sub, h("div", { class: "row" }, ...ask), again));
  next();
  env.frame(perf => {
    if (!p) return;
    const b = p.beat(perf), n = Math.floor(b);
    dots.forEach((d, k) => { d.classList.toggle("on", n === k && b - n < 0.6); d.classList.toggle("off", b >= 4); });
    if (i < rounds && !asked && b < 8.4) { msg.dataset.g = ""; msg.textContent = b < 0 ? "" : b < 4 ? L("Hör zu", "Listen") : b < 7.5 ? L("Still weiterzählen …", "Keep counting silently …") : msg.textContent; }
    // Je Ton genau einmal fragen: Wer schnell zweimal drückt, verbraucht keine zweite Runde.
    if (!asked && b >= 8.4) { open = asked = true; ask.forEach(x => (x.disabled = false)); msg.dataset.g = ""; msg.textContent = L("Wie war der letzte Ton?", "How was the last tone?"); }
  });
}

/** Links und rechts verschiedene Rhythmen: 3 gegen 2, auf Level 3 dann 4 gegen 3. */
export function poly(env: Env): void {
  const per = env.level === 3 ? 3 : 2, n = per + 1, lead = per * 2, both = env.level === 1 ? 8 : 12, alone = 4, p = startPulse(env), eng = env.eng;
  const A = lead, B = A + alone * per, C = B + alone * per, end = C + both * per, mute = env.level === 1 ? Infinity : end - 8 * per; // danach nur noch die Eins hörbar
  const left = range(A, end - A).filter(b => b < B || b >= C), right = range(0, (alone + both) * n).map(i => B + (i * per) / n);
  for (let b = 0; b < lead; b++) p.play(eng.click, b, b % per ? 0.6 : 1);
  for (const b of left) if (b < mute) p.play(eng.tick, b, 0.8); else if ((b - A) % per === 0) p.play(eng.click, b, 0.8);
  for (const b of right) if (b < mute) p.play(eng.tock, b, 0.6);
  const js = [new NoteJudge(left, env.level), new NoteJudge(right, env.level)], strips = [new Strip(range(0, per).map(() => true)), new Strip(range(0, n).map(() => true))];
  const head = h("h2"), msg = h("div", { class: "tap-msg", role: "status" }), sub = h("div", { class: "tap-sub" }), prog = h("i");
  const hit = (k: number, t: number) => {
    const r = js[k]!.tap(p.beat(t - env.offset), p.msPerBeat()), x = pads[k]!;
    if (!r) return;
    const g: Grade = r.grade;
    x.dataset.g = ""; void x.offsetWidth; x.dataset.g = g; msg.textContent = gradeText(g); msg.dataset.g = g; sub.textContent = g === "miss" ? "" : errText(r.err);
  };
  const pads = [L("Links", "Left"), L("Rechts", "Right")].map((t, k) => h("button", { type: "button", class: "mpad wide", tabindex: "-1", on: { pointerdown: (e: PointerEvent) => { e.preventDefault(); hit(k, e.timeStamp); } } }, h("b", null, t), h("kbd", null, k ? "J" : "F")));
  env.press(x => { if (x.code === "KeyF" || x.code === "ArrowLeft" || x.pad === 1) hit(0, x.t); if (x.code === "KeyJ" || x.code === "ArrowRight" || x.pad === 2) hit(1, x.t); });
  env.root.append(h("div", { class: "center-col" }, h("div", { class: "prog" }, prog), head, h("div", { class: "lanes" }, h("span", null, L(`Links: ${per}`, `Left: ${per}`)), strips[0]!.el, h("span", null, L(`Rechts: ${n}`, `Right: ${n}`)), strips[1]!.el), h("div", { class: "row" }, ...pads), msg, sub));
  env.frame(perf => {
    const b = p.beat(perf), f = b < 0 ? 0 : (b % per) / per, l = b < B || b >= C, r = b >= B;
    head.textContent = b < A ? L("Hör den Puls", "Listen to the pulse") : b < B ? L("Nur links: auf jeden Schlag", "Left only: on every beat") : b < C ? L(`Nur rechts: ${n} Schläge in derselben Zeit`, `Right only: ${n} notes in the same time`) : b < mute ? L("Beide zusammen", "Both together") : L("Beide, jetzt ohne Hilfe", "Both, now without help");
    strips[0]!.at(b < 0 ? -1 : Math.floor(f * per)); strips[1]!.at(b < 0 ? -1 : Math.floor(f * n + 1e-6));
    strips[0]!.hide(!l); strips[1]!.hide(!r); pads[0]!.classList.toggle("idle", !l); pads[1]!.classList.toggle("idle", !r);
    prog.style.width = `${clamp((b - A) / (end - A), 0, 1) * 100}%`;
    if (b > end + 0.3) {
      const [x, y] = js.map(j => j.score()) as [number, number];
      env.finish({ score: Math.round((x + y) / 2), lines: [L(`Links: ${x} Punkte, rechts: ${y} Punkte`, `Left: ${x} points, right: ${y} points`), L(`Beide zusammen: ${Math.round((js[0]!.score(C) + js[1]!.score(C)) / 2)} Punkte`, `Both together: ${Math.round((js[0]!.score(C) + js[1]!.score(C)) / 2)} points`)],
        tip: per === 2 ? L("Hör beide als eine Melodie: zusammen, rechts, links, rechts. Stell das Tempo erst niedrig.", "Hear both as one melody: together, right, left, right. Start with a low tempo.") : L("Zusammen fällt nur der erste Schlag jeder Runde. Üb jede Hand allein, bis sie von selbst läuft.", "Only the first note of each round falls together. Practise each hand alone until it runs by itself.") });
    }
  });
}
