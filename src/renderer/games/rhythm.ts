// Takt-Spiele: Beat-Tipper, Stille Takte, Finde die Eins, BPM-Jäger, Schneller/langsamer, Pad-Takt. EPL-2.0, Link-Suite.
import { L } from "../../core/i18n";
import { phraseStarts, grooveStart, lastBeat } from "../../core/song";
import { drumLoop } from "../../core/synth";
import { bpmScore, clamp, mean, TapJudge, tapTempo } from "../../core/timing";
import { btn, h } from "../ui";
import { digit, eachBeat, isTap, num, openClock, TapStage, tapWord, tendency, type Env } from "./env";

const range = (a: number, n: number, step = 1) => Array.from({ length: n }, (_, i) => a + i * step);

function countIn(first: number, beat: number): string {
  const left = first - Math.floor(beat);
  return left > 4 ? L("Hör zu …", "Listen …") : left >= 1 ? String(left) : "";
}

export function tap(env: Env): void {
  const count = [32, 48, 64][env.level - 1]!, c = openClock(env, count, 8);
  if (!c) return;
  const j = new TapJudge(range(c.first, count), env.level);
  const onTap = (t: number) => {
    const b = c.clock.beat(t - env.offset);
    const r = b === null ? null : j.tap(b, c.clock.msPerBeat());
    if (r) st.hit(r.grade, r.err);
  };
  const st = new TapStage(tapWord(env), onTap);
  env.root.append(st.el);
  env.press(p => { if (isTap(p)) onTap(p.t); });
  eachBeat(env, c.clock, b => {
    const inGame = b - c.first;
    st.draw(b, { guide: env.level === 1 || inGame < (env.level === 2 ? 8 : 0), dots: env.level < 3, progress: inGame / count, wait: inGame < -1.5 });
    if (inGame < -0.4) st.say(countIn(c.first, b));
    if (inGame > count) { const t = tendency(j.errors); env.finish({ score: j.score(), lines: [L(`${j.errors.length} von ${count} Beats erwischt`, `Hit ${j.errors.length} of ${count} beats`), t.line], tip: t.tip, fit: t.fit }); }
  });
}

export function silence(env: Env): void {
  const on = 8, off = [8, 16, 24][env.level - 1]!, rounds = 2, count = rounds * (on + off) + 4;
  const c = openClock(env, count, 8);
  if (!c?.deck) return;
  const quiet = (n: number) => { const x = n - c.first; return x < rounds * (on + off) && x % (on + off) >= on; };
  for (let r = 0; r < rounds; r++) { const a = c.first + r * (on + off) + on; c.deck.mute(a, a + off); }
  const j = new TapJudge(range(c.first, count), env.level);
  const onTap = (t: number) => { const b = c.clock.beat(t - env.offset), r = b === null ? null : j.tap(b, c.clock.msPerBeat()); if (r) st.hit(r.grade, r.err); };
  const st = new TapStage(tapWord(env), onTap);
  env.root.append(st.el);
  env.press(p => { if (isTap(p)) onTap(p.t); });
  eachBeat(env, c.clock, b => {
    const n = Math.floor(b), x = b - c.first, still = x >= 0 && quiet(n);
    st.draw(b, { guide: !still && x < on, dots: !still, progress: x / count, wait: x < -1.5 });
    st.el.classList.toggle("quiet", still);
    if (x < -0.4) st.say(countIn(c.first, b));
    if (x > count) {
      const t = tendency(j.errors), s = j.score(quiet);
      env.finish({ score: s, lines: [L(`In der Stille: ${s} Punkte`, `During silence: ${s} points`), t.line], tip: s < 60 ? L("Zähl in der Stille leise „1, 2, 3, 4“ weiter und wipp mit. Nicht aufhören, auch wenn es sich falsch anfühlt.", "Keep counting “1, 2, 3, 4” quietly in the silence and nod along. Do not stop, even if it feels wrong.") : t.tip });
    }
  });
}

export function one(env: Env): void {
  const bars = [8, 12, 16][env.level - 1]!, need = bars * 4 + 12;
  // Zufälliger Einstieg, damit der erste hörbare Beat nicht die Eins verrät.
  const c = openClock(env, need, 8, grooveStart(env.song.info, need + 12) + Math.floor(Math.random() * 4));
  if (!c) return;
  const j = new TapJudge(range(c.first, bars, 4), env.level);
  const onTap = (t: number) => {
    const b = c.clock.beat(t - env.offset);
    if (b === null || b < c.first - 1) return;
    const r = j.tap(b, c.clock.msPerBeat());
    if (r) { st.hit(r.grade, r.err); return; }
    j.extras += 2;
    const n = (((Math.round(b) % 4) + 4) % 4) + 1;
    st.say(L(`Das war die ${n}`, `That was the ${n}`), L("Achte auf Becken und Akkordwechsel", "Listen for crashes and chord changes"), "miss");
  };
  const st = new TapStage(L("Eins!", "One!"), onTap);
  env.root.append(st.el);
  env.press(p => { if (isTap(p)) onTap(p.t); });
  let go = false;
  eachBeat(env, c.clock, b => {
    const x = b - c.first;
    st.draw(b, { guide: false, dots: env.level === 1 && x < 8 && x > -8, progress: x / (bars * 4), wait: x < -1.5 });
    if (x < -1) st.say(L("Hör zu und such die Eins …", "Listen and find the One …"));
    else if (!go) { go = true; st.say(L("Los: nur auf die Eins!", "Go: only on the One!")); }
    if (x > bars * 4 - 3) {
      const t = tendency(j.errors);
      env.finish({ fit: t.fit, score: j.score(), lines: [L(`${j.errors.length} von ${bars} Einsen getroffen`, `Hit ${j.errors.length} of ${bars} Ones`), L(`${j.extras / 2 | 0}-mal auf einem anderen Beat`, `${j.extras / 2 | 0} on another beat`)], tip: j.extras > 3 ? L("Die Klatsche liegt auf 2 und 4. Der Beat vor einer Klatsche ist die 1 oder die 3, und der Akkord wechselt auf der 1.", "The clap sits on 2 and 4. The beat before a clap is the 1 or the 3 – and the chord changes on the 1.") : t.tip });
    }
  });
}

export function bpm(env: Env): void {
  const rounds = env.live ? 1 : 3, scores: number[] = [], lines: string[] = [];
  let octave = false;
  const round = (i: number) => {
    let truth: () => number, stop = () => {};
    if (env.live) { const c = openClock(env, 0, 0); if (!c) return; truth = () => 60000 / c.clock.msPerBeat(); }
    else {
      const d = env.eng.deck(env.song), from = grooveStart(env.song.info, 64);
      d.setRate(1 + (Math.random() - 0.5) * 0.16);              // jede Runde ein anderes Tempo
      d.start(from, undefined, [from, from + 64]);
      truth = () => d.bpm; stop = () => d.stop();
    }
    const times: number[] = [];
    const val = h("div", { class: "bignum" }, "–"), info = h("p", { class: "muted" }, L("Tipp im Takt mit, mindestens 8-mal.", "Tap along in time, at least 8 times."));
    const done = btn(L("Fertig", "Done"), "primary big", () => submit(), { disabled: true });
    const onTap = (t: number) => {
      if (times.length && t - times.at(-1)! > 2500) times.length = 0; // Pause: neu anfangen
      times.push(t);
      const e = tapTempo(times);
      done.disabled = times.length < 8;
      val.textContent = e && env.level === 1 && times.length >= 8 ? num(e) : `${times.length}×`;
    };
    const pad = h("button", { type: "button", class: "tap-pad small", tabindex: "-1", on: { pointerdown: (e: PointerEvent) => { e.preventDefault(); onTap(e.timeStamp); } } }, h("b", null, L("Tipp!", "Tap!")));
    tapHandler = p => { if ((p.code === "Enter" || p.pad === 8) && !done.disabled) submit(); else if (isTap(p)) onTap(p.t); };
    const submit = () => {
      const est = tapTempo(times), tr = truth();
      if (!est) return;
      const r = bpmScore(est, tr);
      if (r.octave) octave = true;
      scores.push(r.score);
      lines.push(L(`Runde ${i + 1}: ${num(est)} getippt, richtig ${num(tr)} BPM`, `Round ${i + 1}: tapped ${num(est)}, correct ${num(tr)} BPM`));
      stop(); tapHandler = () => {};
      info.textContent = lines.at(-1)!; val.textContent = String(r.score); done.remove(); pad.remove();
      env.after(1800, () => {
        if (i + 1 < rounds) round(i + 1);
        else env.finish({ score: Math.round(mean(scores)), lines, tip: octave ? L("Du hast das halbe oder doppelte Tempo getippt. Zähl jeden Beat, nicht jeden zweiten und nicht die Hi-Hats dazwischen.", "You tapped half or double tempo. Count every beat, not every second one and not the hi-hats between.") : L("Je länger du tippst, desto genauer wird es. 16 Tipps sind ein guter Wert.", "The longer you tap, the more accurate it gets. 16 taps is a good number.") });
      });
    };
    env.root.replaceChildren(h("div", { class: "center-col" }, h("h2", null, L(`Runde ${i + 1} von ${rounds}`, `Round ${i + 1} of ${rounds}`)), val, info, pad, done));
  };
  let tapHandler: (p: Parameters<Parameters<Env["press"]>[0]>[0]) => void = () => {};
  env.press(p => tapHandler(p));
  round(0);
}

export function faster(env: Env): void {
  const rounds = 8;
  let diff = [0.08, 0.055, 0.035][env.level - 1]!, right = 0, best = 1, i = 0, up = false, open = false, id = 0;
  const msg = h("div", { class: "tap-msg", role: "status" }), sub = h("div", { class: "tap-sub" }), head = h("h2"), row = h("div", { class: "ab" }, h("i", null, "A"), h("i", null, "B"));
  const ask = [btn(L("← B ist langsamer", "← B is slower"), "big answer", () => answer(false)), btn(L("B ist schneller →", "B is faster →"), "big answer", () => answer(true))];
  const again = btn(L("Noch einmal hören ↑", "Play again ↑"), "ghost", () => { if (!judged) play(); });
  let judged = false, base = 120;
  let nodes: AudioBufferSourceNode[] = [];
  env.clean(() => nodes.forEach(n => { try { n.stop(); } catch { /* fertig */ } }));
  const play = () => {
    const my = ++id, t0 = env.eng.ctx.currentTime + 0.25, b2 = base * (up ? 1 + diff : 1 / (1 + diff)), n = 6, la = n * 60 / base, lb = n * 60 / b2;
    nodes.forEach(x => { try { x.stop(); } catch { /* fertig */ } });
    nodes = [env.eng.oneShot(env.eng.fromPcm(drumLoop(base, n), 44100), t0), env.eng.oneShot(env.eng.fromPcm(drumLoop(b2, n), 44100), t0 + la + 0.7)];
    const show = (k: number) => { if (my === id) row.childNodes.forEach((x, y) => (x as HTMLElement).classList.toggle("on", y === k)); };
    show(0); env.after((la + 0.8) * 1000, () => show(1)); env.after((la + lb + 1) * 1000, () => show(-1));
    env.after((la + 1.2) * 1000, () => { if (my === id && !judged) { open = true; ask.forEach(b => (b.disabled = false)); } });
  };
  const next = () => {
    base = 100 + Math.random() * 35; up = Math.random() < 0.5; open = judged = false; ask.forEach(b => (b.disabled = true));
    head.textContent = L(`Runde ${i + 1} von ${rounds}`, `Round ${i + 1} of ${rounds}`); msg.textContent = L("Hör A, dann B", "Listen to A, then B"); msg.dataset.g = ""; sub.textContent = "";
    play();
  };
  const answer = (v: boolean) => {
    if (!open) return;
    open = false; judged = true; ask.forEach(b => (b.disabled = true));
    const ok = v === up, pct = (diff * 100).toFixed(1).replace(".", L(",", "."));
    if (ok) { right++; best = Math.min(best, diff); }
    msg.textContent = ok ? L("Richtig!", "Correct!") : L("Leider nein", "Not quite"); msg.dataset.g = ok ? "perfect" : "miss";
    sub.textContent = L(`B war ${pct} % ${up ? "schneller" : "langsamer"}`, `B was ${pct} % ${up ? "faster" : "slower"}`);
    diff = clamp(diff * (ok ? 0.75 : 1.4), 0.01, 0.12);
    env.after(1500, () => {
      if (++i < rounds) next();
      else env.finish({ score: Math.round((right / rounds) * 100), lines: [L(`${right} von ${rounds} richtig`, `${right} of ${rounds} correct`), best < 1 ? L(`Feinster erkannter Unterschied: ${(best * 100).toFixed(1).replace(".", ",")} %`, `Smallest difference heard: ${(best * 100).toFixed(1)} %`) : ""].filter(Boolean), tip: L("Nick bei A mit und behalte das Tempo im Körper. Fühlt sich B gehetzt an, ist es schneller.", "Nod along to A and keep the tempo in your body. If B feels rushed, it is faster.") });
    });
  };
  env.press(p => { if (p.code === "ArrowLeft" || p.pad === 1) answer(false); if (p.code === "ArrowRight" || p.pad === 2) answer(true); if ((p.code === "ArrowUp" || p.pad === 8) && !judged) play(); });
  env.root.append(h("div", { class: "center-col" }, head, row, msg, sub, h("div", { class: "row" }, ...ask), again));
  next();
}

/** Pad-Takt: Die Pads 5–8 laufen als Takt von links nach rechts, unten drückst du mit, zum Drop drehst du den Regler hoch. */
export function pads(env: Env): void {
  const info = env.song.info, drop = env.live ? null : info.phrases.find(p => p.kind === "drop" && p.beat % 4 === 0 && p.beat >= 40 && p.beat + 24 < lastBeat(info))?.beat ?? phraseStarts(info).find(b => b >= 48) ?? 64;
  const before = 32, after = 16, c = openClock(env, before + after, 8, drop === null ? undefined : drop - before - 8);
  if (!c) return;
  const count = before + after, D = drop;
  /** Welches Pad auf welchem Platz im Takt (0–3) dran ist. */
  const plan: Record<number, number> = env.level === 1 ? { 0: 1 } : env.level === 2 ? { 0: 1, 2: 2 } : { 0: 1, 1: 2, 2: 3, 3: 4 };
  const j = new TapJudge(range(c.first, count).filter(b => plan[b % 4]), env.level);
  const cell = (n: number) => h("button", { type: "button", class: "mpad", tabindex: "-1", on: { pointerdown: (e: PointerEvent) => { e.preventDefault(); if (n <= 4) hit(n, e.timeStamp); } } }, h("b", null, n));
  const top = [5, 6, 7, 8].map(cell); top[0]!.classList.add("one");
  const low = [1, 2, 3, 4].map(cell);
  low.forEach((x, i) => { if (!Object.values(plan).includes(i + 1)) x.classList.add("idle"); });
  const msg = h("div", { class: "tap-msg", role: "status" }), sub = h("div", { class: "tap-sub" }), prog = h("i");
  const slider = h("input", { type: "range", min: "0", max: "100", value: "0", class: "vslider", "aria-label": L("Regler", "Knob"), on: { input: () => setKnob(Number(slider.value) / 100) } });
  const want = h("div", { class: "knob-want" });
  let knob = 0;
  const errs: number[] = [];
  const setKnob = (v: number) => { knob = clamp(v, 0, 1); slider.value = String(Math.round(knob * 100)); };
  env.clean(env.midi.onKnob(v => setKnob(v)));
  const key = (e: KeyboardEvent) => { if (e.code === "ArrowUp" || e.code === "ArrowDown") { e.preventDefault(); setKnob(knob + (e.code === "ArrowUp" ? 0.06 : -0.06)); } };
  window.addEventListener("keydown", key); env.clean(() => window.removeEventListener("keydown", key));
  const hit = (n: number, t: number) => {
    const b = c.clock.beat(t - env.offset);
    if (b === null || b < c.first - 0.5) return;
    const r = plan[((Math.round(b) % 4) + 4) % 4] === n ? j.tap(b, c.clock.msPerBeat()) : null, x = low[n - 1];
    if (!r) j.extras += 2;
    const g = r?.grade ?? "miss";
    if (x) { x.dataset.g = ""; void x.offsetWidth; x.dataset.g = g; }
    msg.dataset.g = g;
    msg.textContent = r ? { perfect: L("Perfekt", "Perfect"), good: L("Gut", "Good"), ok: "Okay", miss: L("Daneben", "Missed") }[g] : L("Falscher Moment", "Wrong moment");
  };
  env.press(p => { const n = digit(p) || (p.pad === 0 && isTap(p) ? 1 : 0); if (n >= 1 && n <= 4) hit(n, p.t); });
  env.clean(() => env.midi.light([]));
  env.root.append(h("div", { class: "pads-stage" }, h("div", { class: "prog" }, prog), h("div", { class: "pads-row" },
    h("div", { class: "mpads" }, h("small", null, L("Der Takt läuft mit", "The bar runs along")), ...top, h("small", null, L("Hier drückst du", "You press here")), ...low), D === null ? null : h("div", { class: "knob" }, h("span", null, L("Regler", "Knob")), h("div", { class: "vwrap" }, want, slider), h("small", null, "↑ ↓"))), msg, sub));
  const ideal = (b: number) => clamp((b - (D! - 16)) / 16, 0, 1);
  eachBeat(env, c.clock, b => {
    const n = ((Math.floor(b) % 4) + 4) % 4, f = b - Math.floor(b), x = b - c.first;
    top.forEach((t, i) => t.classList.toggle("on", i === n && f < 0.7));
    env.midi.light(f < 0.7 ? [5 + n] : []);
    prog.style.width = `${clamp(x / count, 0, 1) * 100}%`;
    if (x < -0.4) { msg.textContent = countIn(c.first, b); sub.textContent = env.level === 1 ? L("Pad 1 auf jede Eins", "Pad 1 on every One") : env.level === 2 ? L("Pad 1 auf die 1, Pad 2 auf die 3", "Pad 1 on the 1, pad 2 on the 3") : L("Pads 1 bis 4 der Reihe nach", "Pads 1 to 4 in order"); }
    if (D !== null) {
      const ramp = b >= D - 16;
      want.style.height = `${(ramp ? ideal(b) : 0) * 100}%`;
      c.deck!.setTone(ramp ? 0.25 + 0.75 * knob : 1);
      if (ramp && b < D) { errs.push(Math.abs(knob - ideal(b))); sub.textContent = L(`Regler hochdrehen: Drop in ${Math.ceil(D - b)}`, `Turn it up: drop in ${Math.ceil(D - b)}`); }
      else if (b >= D && b < D + 1) errs.push(...(knob >= 0.9 ? [] : [1 - knob]));
      else if (b >= D + 1) sub.textContent = knob >= 0.9 ? L("Drop! Weiter im Takt", "Drop! Keep going") : L("Regler ganz auf!", "Knob all the way up!");
    }
    if (x > count) {
      const ps = j.score(), ks = Math.round(clamp(1.1 - mean(errs) * 2.2, 0, 1) * 100);
      env.finish({ score: D === null ? ps : Math.round(ps * 0.7 + ks * 0.3), lines: [L(`Pads: ${ps} Punkte`, `Pads: ${ps} points`), ...(D === null ? [] : [L(`Regler zum Drop: ${ks} Punkte`, `Knob to the drop: ${ks} points`)])],
        tip: D !== null && ks < 60 ? L("Dreh über die ganzen vier Takte gleichmäßig, damit der Regler genau zum Drop oben ist.", "Turn evenly over all four bars so the knob is fully up right on the drop.") : tendency(j.errors).tip });
    }
  });
}
