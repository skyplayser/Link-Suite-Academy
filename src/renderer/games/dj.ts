// Auflege-Spiele: Beatmatch, Phrasen-Zähler, Einstarten, Bass-Tausch. EPL-2.0, Link-Suite.
import { L } from "../../core/i18n";
import { anyStart, grooveStart, lastBeat, phraseStarts } from "../../core/song";
import { beatPoints, clamp, mean, phaseDiff } from "../../core/timing";
import type { Clock } from "../audio";
import { btn, h } from "../ui";
import { digit, eachBeat, errText, isTap, num, openClock, TapStage, type Env } from "./env";

const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v * 100).toFixed(2)} %`.replace(".", L(",", "."));
const mod4 = (b: number) => ((Math.floor(b) % 4) + 4) % 4;

/** Anzeige eines Decks: Name, Tempo, Takt-Punkte. */
function deckCard(name: string, title: string) {
  const bpm = h("b", { class: "mono" }), dots = [0, 1, 2, 3].map(() => h("i")), el = h("div", { class: "deck" }, h("div", { class: "deck-head" }, h("span", { class: "deck-n" }, name), h("span", { class: "deck-t" }, title), bpm), h("div", { class: "dots small" }, ...dots));
  return { el, draw: (beat: number | null, tempo: string) => { bpm.textContent = tempo; const on = beat !== null && beat - Math.floor(beat) < 0.5 ? mod4(beat!) : -1; dots.forEach((d, i) => d.classList.toggle("on", i === on)); } };
}

export function match(env: Env): void {
  const tol = [40, 30, 25][env.level - 1]!, hold = [16, 24, 32][env.level - 1]!, limit = 150;
  let A: Clock, B: Clock, nameA: string, nameB: string, ctl: HTMLElement | null = null, rateB = 1, nativeB = 0;
  if (env.live) {
    const on = env.live.playing();
    if (on.length < 2) { env.abort(L("Dafür müssen zwei Player laufen. Starte auf beiden CDJs einen Song und schalte SYNC aus.", "Two players need to be running. Start a song on both CDJs and turn SYNC off.")); return; }
    const [a, b] = [on[0]!, on[1]!];
    A = env.live.clock(a); B = env.live.clock(b); nameA = `CDJ ${a}`; nameB = `CDJ ${b}`;
  } else {
    // Deck B ist schon mit leicht falschem Tempo erzeugt (main.ts, deckB).
    const sb = env.songB, a = env.eng.deck(env.song, -0.35), b = env.eng.deck(sb, 0.35);
    const ga = anyStart(env.song.info, 63), gb = anyStart(sb.info, 63), t0 = env.eng.ctx.currentTime + 0.15;
    a.start(ga, t0, [ga, ga + 64]);
    b.start(gb, t0 + (0.15 + Math.random() * 0.6) * (a.msPerBeat() / 1000), [gb, gb + 64]);
    a.setVol(0.8); b.setVol(0.8);
    A = a; B = b; nameA = "Deck A"; nameB = "Deck B"; nativeB = sb.info.bpm;
    const out = h("span", { class: "mono" }, pct(0)), pitch = h("input", { type: "range", min: "-800", max: "800", step: "2", value: "0", class: "pitch", "aria-label": L("Tempo Deck B", "Tempo deck B") });
    let bend = 0;
    const apply = () => b.setRate(rateB * (1 + bend));
    const setPitch = (v: number) => { rateB = 1 + clamp(v, -800, 800) / 10000; pitch.value = String(clamp(v, -800, 800)); out.textContent = pct(rateB - 1); apply(); };
    const nudge = (d: number) => { bend = d; apply(); };
    pitch.addEventListener("input", () => setPitch(Number(pitch.value)));
    const nb = (t: string, d: number) => h("button", { type: "button", class: "btn big hold-btn", on: { pointerdown: (e: PointerEvent) => { e.preventDefault(); nudge(d); }, pointerup: () => nudge(0), pointerleave: () => nudge(0), pointercancel: () => nudge(0), contextmenu: (e: Event) => e.preventDefault() } }, t);
    const step = (n: number, t: string) => btn(t, "ghost", () => setPitch(Number(pitch.value) + n));
    ctl = h("div", { class: "match-ctl" }, h("label", null, L("Tempo Deck B", "Tempo deck B"), " ", out), h("div", { class: "row" }, step(-10, `−${num(0.1)}`), step(-2, `−${num(0.02, 2)}`), pitch, step(2, `+${num(0.02, 2)}`), step(10, `+${num(0.1)}`)),
      h("div", { class: "row" }, nb(L("◀ bremsen", "◀ slow"), -0.03), nb(L("anschieben ▶", "push ▶"), 0.03)));
    const kd = (e: KeyboardEvent) => {
      if (!/^Arrow/.test(e.code)) return;
      e.preventDefault();
      if (e.code === "ArrowLeft") nudge(-0.03); else if (e.code === "ArrowRight") nudge(0.03);
      else setPitch(Number(pitch.value) + (e.code === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 20 : 4));
    };
    const ku = (e: KeyboardEvent) => { if (e.code === "ArrowLeft" || e.code === "ArrowRight") nudge(0); };
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
    // Controller: Pads 1/2 anschubsen, solange sie gedrückt sind; 3/4 feines Tempo; Regler ±5 % (Mitte = 0).
    env.press(p => { if (p.pad === 1) nudge(-0.03); else if (p.pad === 2) nudge(0.03); else if (p.pad === 3 || p.pad === 4) setPitch(Number(pitch.value) + (p.pad === 3 ? -4 : 4)); });
    env.clean(env.midi.onRelease(p => { if (p === 1 || p === 2) nudge(0); })); env.clean(env.midi.onKnob(v => setPitch(Math.round((v - 0.5) * 1000))));
    env.clean(() => { window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); });
  }
  const ca = deckCard(nameA, ""), cb = deckCard(nameB, ""), needle = h("i"), meter = h("div", { class: "phase" }, h("span", null, L("B zu spät", "B late")), h("div", { class: "phase-bar" }, h("em"), needle), h("span", null, L("B zu früh", "B early")));
  const msg = h("div", { class: "tap-msg", role: "status" }), sub = h("div", { class: "tap-sub" }), prog = h("i");
  env.root.append(h("div", { class: "center-col wide" }, h("div", { class: "decks" }, ca.el, cb.el), env.level < 3 ? meter : null, h("div", { class: "hold" }, h("span", null, L(`Halte ${hold} Beats`, `Hold for ${hold} beats`)), h("div", { class: "prog" }, prog)), msg, sub, ctl));
  let since: number | null = null, best = 0, smooth: number | null = null;
  const t0 = performance.now();
  eachBeat(env, A, (a, perf) => {
    const b = B.beat(perf);
    if (b === null) { since = null; ca.draw(a, ""); cb.draw(null, "–"); return; }
    const d = phaseDiff(a, b);
    // Über den Umbruch bei einem halben Beat hinweg nicht mitteln.
    smooth = smooth === null || Math.abs(d - smooth) > 0.4 ? d : smooth + (d - smooth) * 0.15;
    const ms = smooth * A.msPerBeat(), ba = 60000 / A.msPerBeat(), bb = env.live ? 60000 / B.msPerBeat() : nativeB * rateB, ok = Math.abs(ms) <= tol;
    ca.draw(a, env.level < 3 ? ba.toFixed(1) : "?"); cb.draw(b, env.level < 3 ? bb.toFixed(1) : "?");
    needle.style.left = `${50 + clamp(smooth, -0.5, 0.5) * 100}%`; needle.classList.toggle("ok", ok);
    since = ok ? since ?? perf : null;
    const held = since === null ? 0 : (perf - since) / A.msPerBeat(), sec = (perf - t0) / 1000;
    best = Math.max(best, held);
    prog.style.width = `${clamp(held / hold, 0, 1) * 100}%`;
    msg.textContent = ok ? L("Sitzt! Halten …", "Locked! Hold it …") : ""; msg.dataset.g = "perfect";
    const r = ba / bb - 1;
    sub.textContent = env.level > 1 ? L(`noch ${Math.max(0, Math.ceil(limit - sec))} s`, `${Math.max(0, Math.ceil(limit - sec))} s left`)
      : Math.abs(r) > 0.0008 ? (r > 0 ? L("B ist zu langsam: Tempo hoch", "B is too slow: tempo up") : L("B ist zu schnell: Tempo runter", "B is too fast: tempo down"))
      : ok ? "" : smooth < 0 ? L("Tempo passt. B hängt hinterher: anschieben ▶", "Tempo fits. B is behind: push ▶") : L("Tempo passt. B ist voraus: bremsen ◀", "Tempo fits. B is ahead: slow ◀");
    if (held >= hold) env.finish({ score: Math.round(100 - clamp((sec - 35) / (limit - 35), 0, 1) * 40), lines: [L(`Geschafft in ${Math.round(sec)} Sekunden`, `Done in ${Math.round(sec)} seconds`), L(`Restfehler ${Math.round(Math.abs(ms))} ms`, `Remaining error ${Math.round(Math.abs(ms))} ms`)], tip: sec < 60 ? L("Stark. Probier das nächste Level mit weniger Anzeige.", "Strong. Try the next level with fewer displays.") : L("Erst nur das Tempo angleichen, bis nichts mehr wandert. Danach einmal anschubsen.", "First match only the tempo until nothing drifts. Then nudge once.") });
    else if (sec > limit) env.finish({ score: Math.round((best / hold) * 55), lines: [L(`Längste Strecke im Takt: ${Math.floor(best)} von ${hold} Beats`, `Longest stretch in sync: ${Math.floor(best)} of ${hold} beats`)], tip: L("Wandert B immer in dieselbe Richtung weg, stimmt das Tempo noch nicht. Stell in kleinen Schritten nach.", "If B always drifts the same way, the tempo is not right yet. Adjust in small steps.") });
  });
}

export function phrase(env: Env): void {
  const phrases = [3, 5, 7][env.level - 1]!, all = env.live ? [] : phraseStarts(env.song.info);
  let targets: number[] = [], from = 0, end = 0, clock: Clock;
  if (env.live) {
    const c = openClock(env, 0, 0);
    if (!c) return;
    clock = c.clock; from = Math.floor(clock.beat(performance.now()) ?? 0);
  } else {
    const i = Math.max(0, Math.min(1, all.length - phrases - 2)), s = all[i]!;
    targets = all.filter(b => b > s + 4 && b <= (all[i + phrases] ?? lastBeat(env.song.info) - 8));
    end = (targets.at(-1) ?? s) + 6;
    clock = env.eng.deck(env.song).start(s);
    from = s;
  }
  const taps: { b: number; used: boolean }[] = [], done = new Map<number, number | null>();
  const onTap = (t: number) => { const b = clock.beat(t - env.offset); if (b !== null) { taps.push({ b, used: false }); st.say(L("Gemerkt …", "Noted …")); } };
  const st = new TapStage(L("Neue Phrase!", "New phrase!"), onTap), blocks = h("div", { class: "bars" }, ...Array.from({ length: 8 }, () => h("i")));
  env.root.append(st.el); st.el.prepend(blocks);
  env.press(p => { if (isTap(p)) onTap(p.t); });
  st.say(env.mic ? L("Klatsch, wenn eine neue Phrase beginnt", "Clap when a new phrase starts") : L("Drück, wenn eine neue Phrase beginnt", "Press when a new phrase starts"));
  let last = from;
  eachBeat(env, clock, b => {
    const ps = env.live?.phraseStart ?? null;
    if (env.live && ps !== null && ps > from + 4 && !targets.includes(ps) && Math.abs(b - ps) < 8) targets.push(ps);
    const prev = targets.filter(t => t <= b).at(-1) ?? from;
    // Stufe 1 zeigt die Takte der ersten Phrase, danach zählt man selbst.
    const show = env.level === 1 && prev === from && !env.live, bar = Math.floor((b - prev) / 4);
    blocks.classList.toggle("off", !show); [...blocks.children].forEach((x, i) => x.classList.toggle("on", show && i <= bar));
    st.draw(b, { guide: false, dots: env.level < 3, progress: env.live ? done.size / phrases : (b - from) / (end - from) });
    for (const t of targets) if (!done.has(t) && b > t + 2.2) {
      const near = taps.filter(x => !x.used && Math.abs(x.b - t) <= 2).sort((x, y) => Math.abs(x.b - t) - Math.abs(y.b - t))[0];
      if (near) near.used = true;
      const e = near ? near.b - t : null, p = e === null ? 0 : beatPoints(e);
      done.set(t, e); last = t;
      if (e === null) st.say(L("Verpasst", "Missed"), L("Hier begann eine neue Phrase", "A new phrase started here"), "miss");
      else st.hit(p === 1 ? "perfect" : p >= 0.65 ? "good" : "ok", e * clock.msPerBeat());
    }
    if (env.live ? done.size >= phrases || b - last > 200 : b > end) {
      const extra = taps.filter(x => !x.used).length, pts = [...done.values()].map(e => (e === null ? 0 : beatPoints(e)));
      env.finish({ score: Math.round(clamp((pts.reduce((x, y) => x + y, 0) - extra * 0.34) / Math.max(1, pts.length), 0, 1) * 100), lines: [L(`${pts.filter(Boolean).length} von ${pts.length} Phrasen erkannt`, `${pts.filter(Boolean).length} of ${pts.length} phrases found`), ...(extra ? [L(`${extra}-mal ohne neue Phrase gedrückt`, `${extra} presses without a new phrase`)] : [])],
        tip: L("Zähl die Takte mit: „1-2-3-4, 2-2-3-4, 3-2-3-4 …“ bis 8. Vor einer neuen Phrase kommt oft ein kleiner Trommelwirbel.", "Count the bars: “1-2-3-4, 2-2-3-4, 3-2-3-4 …” up to 8. There is often a little drum fill before a new phrase.") });
    }
  });
}

export function drop(env: Env): void {
  const rounds = 3, scores: number[] = [], lines: string[] = [], a0 = env.song.info, bSong = env.songB;
  const starts = phraseStarts(a0).filter(b => b >= 32 && b + 16 < lastBeat(a0)), bAt = grooveStart(bSong.info, 32);
  const ca = deckCard("Deck A", a0.title), cb = deckCard("Deck B", bSong.info.title), msg = h("div", { class: "tap-msg", role: "status" }), sub = h("div", { class: "tap-sub" }), head = h("h2"), blocks = h("div", { class: "bars" }, ...Array.from({ length: 4 }, () => h("i")));
  const play = h("button", { type: "button", class: "play-btn", tabindex: "-1", on: { pointerdown: (e: PointerEvent) => { e.preventDefault(); press(e.timeStamp); } } }, "PLAY ▶");
  env.root.append(h("div", { class: "center-col wide" }, head, h("div", { class: "decks" }, ca.el, cb.el), blocks, msg, sub, play));
  let i = 0, P = 0, A = env.eng.deck(env.song), B: typeof A | null = null, waiting = false;
  const next = () => {
    A.stop(); B?.stop(); B = null;
    P = starts[Math.floor(Math.random() * starts.length)]!;
    // Level 3 beginnt an zufälliger Stelle, aber nie vor einer früheren Phrase: Sonst wäre auch die ein richtiger Einsatz.
    const gap = P - (phraseStarts(a0).filter(b => b < P).at(-1) ?? 0), lead = env.level === 3 ? Math.max(8, Math.min(16 + 4 * Math.floor(Math.random() * 4), gap - 4)) : 16;
    A = env.eng.deck(env.song).start(P - lead);
    waiting = true; head.textContent = L(`Einsatz ${i + 1} von ${rounds}`, `Entry ${i + 1} of ${rounds}`); msg.textContent = ""; sub.textContent = L("Starte Deck B genau zur neuen Phrase", "Start deck B right on the new phrase"); play.classList.remove("on");
  };
  const press = (t: number) => {
    const at = A.beat(t - env.offset);
    if (!waiting || at === null) return;
    waiting = false; play.classList.add("on");
    const err = at - P, ms = err * A.msPerBeat(), e = Math.abs(ms);
    // Deck B startet genau mit dem gemessenen Versatz: Man hört den eigenen Fehler.
    B = env.eng.deck(bSong); B.setRate(A.bpm / bSong.info.bpm);
    const tc = env.eng.ctx.currentTime + 0.01;
    B.start(bAt + (A.beatAtCtx(tc) - P - err), tc); A.setBass(false);
    const off = Math.round(err), s = e <= 30 ? 100 : e <= 60 ? 88 : e <= 110 ? 65 : Math.abs(err - off) * A.msPerBeat() <= 80 && Math.abs(off) <= 4 ? 30 : 0;
    settle(s, Math.abs(err) > 0.6 ? L(`${Math.abs(off)} Beats ${err < 0 ? "zu früh" : "zu spät"}`, `${Math.abs(off)} beats ${err < 0 ? "early" : "late"}`) : errText(ms));
  };
  const settle = (s: number, text: string) => {
    scores.push(s); lines.push(L(`Einsatz ${i + 1}: ${text}`, `Entry ${i + 1}: ${text}`));
    msg.textContent = s >= 88 ? L("Sauber eingestartet!", "Clean entry!") : s >= 60 ? L("Fast", "Close") : L("Hörst du den Galopp?", "Hear the gallop?"); msg.dataset.g = s >= 88 ? "perfect" : s >= 60 ? "good" : "miss"; sub.textContent = text;
    env.after(A.msPerBeat() * 12, () => {
      if (++i < rounds) next();
      else env.finish({ score: Math.round(mean(scores)), lines, tip: scores.some(x => x === 30) ? L("Dein Timing war gut, aber auf dem falschen Beat. Zähl den letzten Takt laut: „4-2-3-4“, dann PLAY.", "Your timing was fine but on the wrong beat. Count the last bar out loud, then PLAY.") : L("Leg den Finger vorher auf PLAY und zähl die letzten vier Beats mit.", "Rest your finger on PLAY beforehand and count the last four beats.") });
    });
  };
  env.press(p => { if (isTap(p)) press(p.t); });
  next();
  env.frame(perf => {
    const b = A.beat(perf);
    if (b === null) return;
    ca.draw(b, A.bpm.toFixed(1)); cb.draw(B?.beat(perf) ?? null, A.bpm.toFixed(1));
    const left = P - b;
    [...blocks.children].forEach((x, n) => x.classList.toggle("on", env.level < 3 && waiting && left <= 16 - n * 4)); blocks.classList.toggle("off", env.level === 3);
    if (waiting && env.level === 1 && left <= 4 && left > 0) msg.textContent = String(Math.ceil(left));
    if (waiting && left < -4) { waiting = false; settle(0, L("nicht gestartet", "not started")); }
  });
}

export function bass(env: Env): void {
  const gap = env.level === 1 ? 16 : 32, rounds = 2, pts: number[] = [], lines: string[] = [];
  const names = [L("B reinholen", "Bring B in"), L("Bass tauschen", "Swap bass"), L("A rausziehen", "Take A out")];
  let r = 0, hitN: (n: number, t: number) => void = () => {};
  env.press(p => { const n = digit(p); if (n >= 1 && n <= 3) hitN(n, p.t); });
  const round = () => {
    const sa = r % 2 ? env.songB : env.song, sb = r % 2 ? env.song : env.songB;
    const need = gap * 2 + 12, P = Math.max(16, grooveStart(sa.info, need)), pb = Math.max(8, grooveStart(sb.info, need));
    const A = env.eng.deck(sa), B = env.eng.deck(sb);
    A.start(P - 16);
    B.setRate(A.bpm / sb.info.bpm); B.setVol(0, 0.001); B.setBass(false, 0.001);
    B.start(pb - 4, A.ctxOf(P - 4));
    const acts = [P, P + gap, P + gap * 2], state = [false, false, false];
    const lane = (n: string, t: string) => { const v = h("i", { class: "lane-vol" }), b = h("i", { class: "lane-bass" }, "BASS"); return { el: h("div", { class: "lane" }, h("span", { class: "deck-n" }, n), h("span", { class: "deck-t" }, t), v, b), set: (vol: boolean, low: boolean) => { v.classList.toggle("on", vol); v.textContent = vol ? L("LÄUFT", "PLAYING") : L("AUS", "OFF"); b.classList.toggle("on", vol && low); } }; };
    const la = lane("A", sa.info.title), lb = lane("B", sb.info.title), msg = h("div", { class: "tap-msg", role: "status" }), sub = h("div", { class: "tap-sub" }), prog = h("i"), dots = [1, 2, 3, 4].map(n => h("i", null, n));
    const bs = names.map((n, i) => h("button", { type: "button", class: "btn big answer act", tabindex: "-1", on: { pointerdown: (e: PointerEvent) => { e.preventDefault(); hitN(i + 1, e.timeStamp); } } }, h("kbd", null, i + 1), n));
    env.root.replaceChildren(h("div", { class: "center-col wide" }, h("h2", null, L(`Übergang ${r + 1} von ${rounds}`, `Transition ${r + 1} of ${rounds}`)), la.el, lb.el, h("div", { class: "prog" }, prog), h("div", { class: "dots" }, ...dots), msg, sub, h("div", { class: "row" }, ...bs)));
    const paint = () => { la.set(!state[2], !state[1]); lb.set(state[0]!, state[1]!); bs.forEach((b, i) => { b.classList.toggle("done", state[i]); b.classList.toggle("next", i === state.indexOf(false)); }); };
    const act = (i: number) => { state[i] = true; if (i === 0) B.setVol(1, 0.1); if (i === 1) { A.setBass(false); B.setBass(true); } if (i === 2) A.setVol(0, 0.4); paint(); };
    const judge = (i: number, e: number | null) => {
      const s = e === null ? 0 : beatPoints(e);
      pts.push(s);
      msg.textContent = e === null ? L("Verpasst", "Missed") : s === 1 ? L("Genau auf den Punkt", "Right on point") : s >= 0.65 ? L("Gut", "Good") : L("Neben der Phrase", "Off the phrase"); msg.dataset.g = s === 1 ? "perfect" : s >= 0.65 ? "good" : "miss";
      lines.push(`${names[i]}: ${e === null ? L("verpasst", "missed") : Math.abs(e) < 0.25 ? L("genau", "on point") : L(`${Math.abs(e).toFixed(1).replace(".", ",")} Beats ${e < 0 ? "zu früh" : "zu spät"}`, `${Math.abs(e).toFixed(1)} beats ${e < 0 ? "early" : "late"}`)}`);
      act(i);
    };
    hitN = (n, t) => {
      const i = state.indexOf(false), b = A.beat(t - env.offset);
      if (i < 0 || b === null) return;
      if (n !== i + 1) { sub.textContent = L(`Jetzt ist „${names[i]}“ dran (Taste ${i + 1})`, `“${names[i]}” is next (key ${i + 1})`); return; }
      if (b < acts[i]! - 8) { sub.textContent = L("Noch zu früh, warte auf die nächste Phrase", "Too early, wait for the next phrase"); return; }
      judge(i, b - acts[i]!);
    };
    paint();
    let over = false;
    env.frame(perf => {
      const b = A.beat(perf);
      if (over || b === null) return;
      const i = state.indexOf(false), m = mod4(b), end = acts[2]! + 8;
      dots.forEach((d, k) => d.classList.toggle("on", k === m && b - Math.floor(b) < 0.6));
      prog.style.width = `${clamp((b - (P - 16)) / (end - P + 16), 0, 1) * 100}%`;
      if (i >= 0) {
        const left = acts[i]! - b;
        if (env.level === 1 || (env.level === 2 && left <= 16)) sub.textContent = L(`${names[i]} in ${Math.max(0, Math.ceil(left))} Beats`, `${names[i]} in ${Math.max(0, Math.ceil(left))} beats`);
        else if (env.level > 1 && left > 16) sub.textContent = L(`Als Nächstes: ${names[i]}, 8 Takte nach dem letzten Schritt`, `Next: ${names[i]}, 8 bars after the last step`);
        if (left < -3) judge(i, null);
      }
      if (b > end) {
        over = true; hitN = () => {}; A.stop(); B.setVol(0, 0.6);
        env.after(800, () => { B.stop(); if (++r < rounds) round(); else env.finish({ score: Math.round(mean(pts) * 100), lines, tip: L("Alle drei Schritte liegen auf einer Eins. Zähl die Takte zwischen den Schritten mit, dann brauchst du keine Anzeige.", "All three steps land on a One. Count the bars between the steps and you will not need a display.") }); });
      }
    });
  };
  round();
}
