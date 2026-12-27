// Spiele zum Song-Aufbau: hören, sehen, sortieren, vorausahnen. Laufen mit jedem Song, dessen Teile bekannt sind. EPL-2.0, Link-Suite.
import { L } from "../../core/i18n";
import { lastBeat, sections, type Part, type Section } from "../../core/song";
import { BARS, borders, choices, drops, firsts, KINDS, mixed, partHint, partName, slice, snippet, sure } from "../../core/structure";
import { drumBar } from "../../core/synth";
import { beatPoints } from "../../core/timing";
import type { Deck, Song } from "../audio";
import { btn, h } from "../ui";
import { digit, errText, isTap, TapStage, type Env } from "./env";
import { Wave } from "./wave";

const few = () => L("Dieser Song hat zu wenige erkannte Teile. Nimm einen anderen oder einen eingebauten.", "This song has too few recognised parts. Pick another one or a built-in one.");
const HEAR: readonly Section[] = ["intro", "verse", "build", "drop", "break"]; // Intro und Outro klingen oft gleich, darum nie beide als Antwort

/** Spielt Ausschnitte: immer nur einen, mit genauem Ende. */
class Player {
  private deck: Deck | null = null;
  private id = 0;
  constructor(private readonly env: Env) { env.clean(() => this.stop()); }
  /** Dauer in ms. */
  play(song: Song, from: number, beats: number): number {
    this.stop();
    const d = this.deck = this.env.eng.deck(song), my = ++this.id, end = Math.min(from + beats, lastBeat(song.info));
    d.start(from); d.mute(end, end + 64);
    const ms = (d.ctxOf(end) - this.env.eng.ctx.currentTime) * 1000;
    this.env.after(ms + 80, () => { if (my === this.id) this.stop(); });
    return ms;
  }
  beat(perf: number): number | null { return this.deck?.beat(perf) ?? null; }
  stop(): void { this.deck?.stop(); this.deck = null; this.id++; }
}
const coloured = (s: Song) => sections(s.info).map(p => ({ from: p.from, to: p.to, kind: p.kind, maybe: p.maybe, label: p.maybe ? "" : partName(p.kind, s.info.pop) }));

interface Question { ask: string; wave?: Wave; /** Abspielkopf erst nach der Antwort zeigen, sonst verrät er die Stelle. */ secret?: boolean; /** Stellen in der Waveform, die man als Antwort auch direkt antippen kann. */ places?: { from: number; to: number }[]; song: Song; options: string[]; right: number; /** Ausschnitt abspielen; ohne = nur schauen. */ hear?: () => void; why: string; /** Auflösung; liefert ihre Dauer in ms. */ solve: () => number }
/** Fragerunde: Antworten 1–6, ↑ oder Pad 8 spielt noch einmal. */
function quiz(env: Env, pl: Player, rounds: number, make: (i: number) => Question, tip: string): void {
  const head = h("h2"), ask = h("p", { class: "lead" }), slot = h("div", { class: "wv-slot" }), msg = h("div", { class: "tap-msg", role: "status" }), sub = h("div", { class: "tap-sub" }), row = h("div", { class: "picks" });
  const again = btn(L("Noch einmal hören ↑", "Play again ↑"), "ghost", () => { if (open) q.hear?.(); }, { tabindex: "-1" });
  let i = 0, right = 0, open = false, q!: Question, bs: HTMLButtonElement[] = [];
  const next = () => {
    pl.stop(); q = make(i); open = true;
    head.textContent = L(`Frage ${i + 1} von ${rounds}`, `Question ${i + 1} of ${rounds}`); ask.textContent = q.ask; msg.textContent = sub.textContent = ""; msg.dataset.g = "";
    slot.replaceChildren(...(q.wave ? [q.wave.el] : [])); again.hidden = !q.hear;
    bs = q.options.map((t, k) => h("button", { type: "button", class: "pick", tabindex: "-1", on: { pointerdown: (e: PointerEvent) => { e.preventDefault(); answer(k); } } }, h("kbd", null, k + 1), t));
    row.style.setProperty("--n", String(bs.length)); q.places && q.wave?.marks(q.places.map((x, k) => ({ ...x, label: String(k + 1), click: () => answer(k) })));
    row.replaceChildren(...bs); env.midi.light(q.options.map((_, k) => k + 1)); q.hear?.();
  };
  const answer = (k: number) => {
    if (!open || k >= bs.length) return;
    open = false; const ok = k === q.right; if (ok) right++;
    bs.forEach((b, y) => { b.disabled = true; b.classList.toggle("right", y === q.right); b.classList.toggle("wrong", y === k && !ok); });
    msg.textContent = ok ? L("Richtig!", "Correct!") : L(`Das war: ${q.options[q.right]!}`, `It was: ${q.options[q.right]!}`); msg.dataset.g = ok ? "perfect" : "miss"; sub.textContent = q.why;
    env.after(Math.max(ok ? 1900 : 3600, q.solve()), () => {
      if (++i < rounds) next();
      else env.finish({ score: Math.round((right / rounds) * 100), lines: [L(`${right} von ${rounds} richtig`, `${right} of ${rounds} correct`)], tip });
    });
  };
  env.press(p => { const n = digit(p); if (p.code === "ArrowUp" || p.pad === 8) { if (open) q.hear?.(); } else if (n) answer(n - 1); });
  env.clean(() => env.midi.light([]));
  env.frame(t => q.wave?.head(open && q.secret ? null : pl.beat(t)));
  env.root.append(h("div", { class: "center-col wide" }, head, ask, slot, row, msg, sub, again));
  next();
}
/** Reihum aus einer gemischten Liste, nie zweimal hintereinander dasselbe. */
function deal<X>(list: readonly X[]): () => X {
  let pack: X[] = [], last: X | null = null;
  return () => { if (!pack.length) { pack = mixed(list); if (pack.length > 1 && pack[0] === last) pack.push(pack.shift()!); } return (last = pack.shift()!); };
}

/** Was hörst du? Level 1 mit Waveform, danach blind; Level 3 kurz und mit allen Antworten. */
export function which(env: Env): void {
  const s = env.song, pop = s.info.pop, parts = sure(s.info).filter(p => p.kind !== "outro"), beats = env.level === 3 ? 8 : 16;
  if (new Set(parts.map(p => p.kind)).size < 3) { env.abort(few()); return; }
  // Jede Art gleich oft fragen, nicht jeden Teil: Sonst wäre „Drop“ fast immer richtig.
  const pl = new Player(env), kind = deal([...new Set(parts.map(p => p.kind))]);
  quiz(env, pl, 6, () => {
    const k = kind(), p = mixed(parts.filter(x => x.kind === k))[0]!, at = snippet(p, beats), opt = choices(k, HEAR, [3, 4, 5][env.level - 1]!), w = env.level === 1 ? new Wave(s) : undefined;
    w?.marks([{ from: at, to: at + beats }]);
    return { ask: L("Welcher Teil läuft hier?", "Which part is playing?"), song: s, ...(w ? { wave: w } : {}), options: opt.map(x => partName(x, pop)), right: opt.indexOf(k), hear: () => { pl.play(s, at, beats); }, why: partHint(k, pop), solve: () => { w?.marks(coloured(s)); return 0; } };
  }, L("Frag dich immer zuerst: Läuft die Bassdrum? Ist der Bass da? Steigt etwas an? Damit hast du fast jeden Teil.", "Always ask first: is the kick running? Is the bass there? Is something rising? That gives you almost every part."));
}

/** Waveform lesen. Level 1: markierten Teil benennen. Ab Level 2: hören und die passende Stelle finden. */
export function wave(env: Env): void {
  const s = env.song, pop = s.info.pop, parts = sure(s.info), kinds = [...new Set(parts.map(p => p.kind))].filter(k => k !== "outro");
  if (kinds.length < 3) { env.abort(few()); return; }
  const pl = new Player(env), beats = env.level === 3 ? 8 : 16, kind = deal(env.level === 1 ? [...new Set(parts.map(p => p.kind))] : kinds);
  const tip = L("Rot ist der Bass, Grün sind die Mitten, Blau die Höhen. Fehlt das Rot, ist es meist Break oder Build-up. Ist alles hoch und kräftig, läuft der Drop.", "Red is the bass, green the mids, blue the highs. If the red is missing, it is usually a break or build-up. If everything is tall and strong, it is the drop.");
  quiz(env, pl, 6, () => {
    const k = kind(), w = new Wave(s), one = (x: Section): Part => mixed(parts.filter(p => p.kind === x))[0]!, p = one(k);
    if (env.level === 1) {
      const opt = choices(k, KINDS, 3);
      w.marks([{ from: p.from, to: p.to, label: "?" }]);
      return { ask: L("Schau hin: Welcher Teil ist markiert?", "Look: which part is highlighted?"), song: s, wave: w, options: opt.map(x => partName(x, pop)), right: opt.indexOf(k), why: partHint(k, pop), solve: () => { w.marks(coloured(s)); return pl.play(s, snippet(p, 8), 8) + 300; } };
    }
    const places = [p, ...mixed(kinds.filter(x => x !== k)).slice(0, env.level === 2 ? 2 : 4).map(one)].sort((a, b) => a.from - b.from), at = snippet(p, beats);
    return { places: places.map(x => ({ from: x.from, to: x.to })), ask: L("Hör zu: Welche Stelle ist das?", "Listen: which place is this?"), song: s, wave: w, secret: true, options: places.map((_, i) => L(`Stelle ${i + 1}`, `Place ${i + 1}`)), right: places.indexOf(p), hear: () => { pl.play(s, at, beats); }, why: `${partName(k, pop)}: ${partHint(k, pop)}`, solve: () => { w.marks(coloured(s)); return 0; } };
  }, tip);
}

/** Was kommt als Nächstes? Der Song stoppt genau an der Grenze, danach hört man die Auflösung. */
export function next(env: Env): void {
  const s = env.song, pop = s.info.pop, all = borders(s.info), pool: Section[] = ["verse", "build", "drop", "break", "outro"], beats = env.level === 3 ? 8 : 16;
  if (all.length < 2) { env.abort(few()); return; }
  const pl = new Player(env), pick = deal(all);
  quiz(env, pl, 5, () => {
    const b = pick(), k = b.after.kind, opt = choices(k, pool, [3, 4, 5][env.level - 1]!), w = env.level < 3 ? new Wave(s) : undefined;
    if (env.level === 2) w!.hide(b.at);
    w?.marks([{ from: b.at - beats, to: b.at }]);
    return { ask: L("Gleich stoppt der Song. Was kommt danach?", "The song is about to stop. What comes next?"), song: s, ...(w ? { wave: w } : {}), options: opt.map(x => partName(x, pop)), right: opt.indexOf(k), hear: () => { pl.play(s, b.at - beats, beats); },
      why: L(`Auf ${partName(b.before.kind, pop)} folgt hier ${partName(k, pop)}.`, `Here ${partName(b.before.kind, pop)} is followed by ${partName(k, pop)}.`), solve: () => { w?.hide(Infinity); w?.marks(coloured(s)); return pl.play(s, b.at - 4, 12) + 300; } };
  }, L("Steigt die Spannung und fehlt der Bass, kommt fast immer der Drop. Nach einem langen Drop kommt meist Ruhe.", "If tension rises and the bass is gone, the drop almost always follows. After a long drop it usually calms down."));
}

interface Card { play: () => number; name: string; pic?: () => HTMLElement; kind?: Section }
/**
 * Karten sortieren: mit Maus oder Finger an den Platz ziehen, auch zurück und untereinander tauschen; antippen hört an.
 * Ohne Ziehen: Zahl hört an, Enter oder Pad 8 legt auf den nächsten freien Platz, Rücktaste oder Pad 7 nimmt zurück.
 * Erst wenn alles liegt, wird mit Enter, Pad 8 oder „Prüfen“ gewertet. `cards` stehen in der richtigen Reihenfolge.
 */
function sorter(env: Env, title: string, cards: Card[], stop: () => void, ref: { play: () => number; times: number } | null, solved: (order: number[]) => number, done: (right: number) => void): void {
  const n = cards.length;
  let shuffled = mixed(cards.map((_, i) => i));
  if (shuffled.every((x, i) => x === i)) shuffled = [...shuffled.slice(1), shuffled[0]!];
  /** Karte je Platz (−1 = frei) und die Plätze in der Reihenfolge des Ablegens, für „Zurück“. */
  const at: number[] = cards.map(() => -1);
  let last: number[] = [], cur = -1, over = false, left = ref?.times ?? 0;
  const heard = new Set<number>(), full = () => at.every(k => k >= 0);
  const msg = h("div", { class: "tap-msg", role: "status" }, ""), sub = h("div", { class: "tap-sub" });
  const cs = shuffled.map((c, k) => h("button", { type: "button", class: "scard", tabindex: "-1", "data-k": k, on: { pointerdown: (e: PointerEvent) => grab(e, k) } }, h("kbd", null, k + 1), cards[c]!.pic?.()));
  const homes = cs.map(c => h("div", { class: "shome" }, c)), slots = cards.map((_, i) => h("div", { class: "sslot" }, h("small", null, `${i + 1}.`)));
  const put = btn("", "primary big", () => enter(), { tabindex: "-1", disabled: true }), back = btn(L("Zurück (⌫)", "Undo (⌫)"), "big", () => undo(), { tabindex: "-1", disabled: true });
  const refBtn = ref && btn(L("Ganzen Takt hören ↑", "Hear the whole bar ↑"), "big", () => playRef(), { tabindex: "-1" });
  const paint = () => {
    cs.forEach((b, k) => { const i = at.indexOf(k), to = i < 0 ? homes[k]! : slots[i]!; if (b.parentElement !== to) to.append(b); b.classList.toggle("on", k === cur); b.classList.toggle("heard", heard.has(k)); b.disabled = over; });
    slots.forEach((x, i) => x.classList.toggle("now", !over && i === at.indexOf(-1)));
    put.textContent = full() ? L("Prüfen (Enter)", "Check (Enter)") : L("Als Nächste ablegen (Enter)", "Place next (Enter)");
    put.disabled = over || (!full() && cur < 0); back.disabled = over || !last.length; if (refBtn) refBtn.disabled = over || left <= 0;
    if (!over) sub.textContent = full() ? L("Alles gelegt. Du kannst noch tauschen oder prüfen.", "All placed. You can still swap cards, or check.") : L("Tipp eine Karte an, um sie zu hören, und zieh sie an ihren Platz.", "Tap a card to hear it, then drag it into place.");
  };
  const playRef = () => { if (!ref || left <= 0 || over) return; left--; stop(); ref.play(); paint(); };
  const hear = (k: number) => { if (over || k >= n) return; cur = at.includes(k) ? -1 : k; heard.add(k); stop(); cards[shuffled[k]!]!.play(); paint(); };
  /** Legt Karte k auf Platz i, −1 = zurück nach oben. Liegt dort schon eine, tauschen beide. */
  const move = (k: number, i: number) => {
    const from = at.indexOf(k), other = i < 0 ? -1 : at[i]!;
    if (over || from === i) return;
    if (from >= 0) { at[from] = other; if (other < 0) last = last.filter(x => x !== from); }
    if (i >= 0) { at[i] = k; if (!last.includes(i)) last.push(i); }
    cur = -1;
    // Die letzte Karte hat nur noch einen Platz.
    if (from < 0 && other < 0 && at.filter(x => x < 0).length === 1) { const e = at.indexOf(-1); at[e] = cs.findIndex((_, x) => !at.includes(x)); last.push(e); }
    paint();
  };
  const undo = () => {
    if (over || !last.length) return;
    // Die selbst gefüllte letzte Karte geht zusammen mit der davor zurück, sonst läge sie gleich wieder da.
    for (let t = full() && last.length > 1 ? 2 : 1; t; t--) at[last.pop()!] = -1;
    cur = -1; paint();
  };
  const enter = () => { if (over) return; if (full()) check(); else if (cur >= 0) move(cur, at.indexOf(-1)); };
  const grab = (e: PointerEvent, k: number) => {
    e.preventDefault();
    if (over || e.button > 0 || cs.some(c => c.classList.contains("drag"))) return;
    hear(k);
    const el = cs[k]!, x0 = e.clientX, y0 = e.clientY, id = e.pointerId;
    let on = false;
    const z = (el as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1; // große Fenster zeigen das Spiel vergrößert
    const hit = (ev: PointerEvent) => slots.findIndex(x => { const r = x.getBoundingClientRect(); return ev.clientX >= r.left - 6 && ev.clientX <= r.right + 6 && ev.clientY >= r.top - 24 && ev.clientY <= r.bottom + 24; });
    const drag = (ev: PointerEvent) => {
      if (ev.pointerId !== id || over) return;
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (!on && Math.hypot(dx, dy) < 8) return;
      on = true; el.classList.add("drag"); el.style.transform = `translate(${dx / z}px,${dy / z}px)`;
      const i = hit(ev); slots.forEach((x, q) => x.classList.toggle("aim", q === i));
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      el.removeEventListener("pointermove", drag); el.removeEventListener("pointerup", end); el.removeEventListener("pointercancel", end);
      el.classList.remove("drag"); el.style.transform = ""; slots.forEach(x => x.classList.remove("aim"));
      if (on && ev.type === "pointerup") move(k, hit(ev));
    };
    el.setPointerCapture(id); el.addEventListener("pointermove", drag); el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  };
  const check = () => {
    over = true; stop(); paint();
    const order = at.map(k => shuffled[k]!), right = order.filter((c, i) => c === i).length;
    slots.forEach((x, i) => { x.classList.add(order[i] === i ? "right" : "wrong"); x.append(h("span", null, cards[order[i]!]!.name)); });
    msg.textContent = right === n ? L("Alles richtig!", "All correct!") : L(`${right} von ${n} richtig`, `${right} of ${n} correct`); msg.dataset.g = right === n ? "perfect" : right ? "ok" : "miss";
    sub.textContent = right === n ? "" : L("Richtig wäre: ", "Correct order: ") + cards.map((c, i) => `${shuffled.indexOf(i) + 1}${c.kind ? ` ${c.name}` : ""}`).join(" → ");
    env.after(Math.max(right === n ? 1800 : 4200, solved(order)), () => done(right));
  };
  handlers.set(env, p => {
    const d = digit(p);
    if (p.code === "Enter" || p.pad === 8) enter(); else if (p.code === "Backspace" || p.pad === 7) undo(); else if (ref && (p.code === "ArrowUp" || p.pad === 6)) playRef(); else if (d) hear(d - 1);
  });
  env.root.replaceChildren(h("div", { class: "center-col wide sorter" }, h("h2", null, title), h("div", { class: "scards", vars: { "--n": n } }, ...homes), h("div", { class: "scards", vars: { "--n": n } }, ...slots), msg, sub, h("div", { class: "row" }, refBtn, back, put)));
  paint(); if (ref) playRef();
}
const handlers = new WeakMap<Env, (p: Parameters<Parameters<Env["press"]>[0]>[0]) => void>();

/** Song sortieren: zwei Songs, Teile in die Reihenfolge bringen. Level 1 zeigt kleine Waveforms. */
export function parts(env: Env): void {
  const pl = new Player(env), max = [4, 4, 6][env.level - 1]!, beats = env.level === 3 ? 8 : 16, list = [env.song, env.songB].map(s => ({ s, p: firsts(s.info, max) })).filter(x => x.p.length >= 3);
  if (list[0]?.s !== env.song) { env.abort(few()); return; }
  let right = 0, all = 0;
  env.press(p => handlers.get(env)?.(p));
  const round = (i: number) => {
    const { s, p } = list[i]!;
    sorter(env, L(`Song ${i + 1} von ${list.length}: Was kommt zuerst?`, `Song ${i + 1} of ${list.length}: what comes first?`), p.map(x => { const at = snippet(x, beats); return { name: partName(x.kind, s.info.pop), kind: x.kind, play: () => pl.play(s, at, beats), ...(env.level === 1 ? { pic: () => new Wave(s, true, at, at + beats).el } : {}) }; }), () => pl.stop(), null, () => 0, r => {
      right += r; all += p.length;
      if (i + 1 < list.length) round(i + 1);
      else env.finish({ score: Math.round((right / all) * 100), lines: [L(`${right} von ${all} Teilen am richtigen Platz`, `${right} of ${all} parts in the right place`)], tip: L("Fast jeder Song: Intro, Strophe, Build-up, Drop, Break, Outro. Such zuerst Build-up und Drop, die gehören zusammen.", "Almost every song: intro, verse, build-up, drop, break, outro. Find the build-up and drop first, they belong together.") });
    });
  };
  round(0);
}

/** Beat sortieren: ein Takt, in vier Beats zerschnitten. */
export function sort(env: Env): void {
  const rounds = 3, pack = mixed(BARS[env.level - 1]!).slice(0, rounds), spb = 60 / env.bpm;
  let node: AudioBufferSourceNode | null = null, right = 0;
  const stop = () => { try { node?.stop(); } catch { /* fertig */ } node = null; }, play = (pcm: Float32Array) => { stop(); node = env.eng.oneShot(env.eng.fromPcm(pcm, 44100), env.eng.ctx.currentTime + 0.06); return (pcm.length / 44100) * 1000; };
  env.clean(stop); env.press(p => handlers.get(env)?.(p));
  const round = (i: number) => {
    const hits = pack[i]!, whole = (order: number[], times: number) => drumBar(env.bpm, Array.from({ length: times }, (_, t) => order.flatMap((c, k) => slice(hits, c).map(([n, v]) => [n + k * 4 + t * 16, v] as const))).flat(), 4 * times);
    sorter(env, L(`Takt ${i + 1} von ${rounds}`, `Bar ${i + 1} of ${rounds}`), [0, 1, 2, 3].map(c => ({ name: `Beat ${c + 1}`, play: () => play(drumBar(env.bpm, slice(hits, c), 1)) })), stop,
      { play: () => play(whole([0, 1, 2, 3], 2)), times: [99, 4, 2][env.level - 1]! },
      // Auflösung: erst der eigene Takt, dann der richtige.
      order => { const ok = order.every((c, k) => c === k); play(whole(order, 1)); if (!ok) env.after(4 * spb * 1000 + 500, () => play(whole([0, 1, 2, 3], 1))); return (ok ? 4 : 8) * spb * 1000 + 900; },
      r => { right += r; if (i + 1 < rounds) round(i + 1); else env.finish({ score: Math.round((right / (rounds * 4)) * 100), lines: [L(`${right} von ${rounds * 4} Beats am richtigen Platz`, `${right} of ${rounds * 4} beats in the right place`)], tip: L("Die Snare sitzt meist auf 2 und 4, die kräftigste Bassdrum auf der Eins. Damit stehen drei Karten schnell fest.", "The snare usually sits on 2 and 4, the strongest kick on the One. That settles three cards quickly.") }); });
  };
  round(0);
}

/** Auf den Drop: im Build-up mitzählen und genau auf die erste Eins des Drops drücken. */
export function count(env: Env): void {
  const lead = [32, 32, 24][env.level - 1]!, of = (s: Song) => drops(s.info, lead).map(at => ({ s, at })), a = of(env.song), b = of(env.songB), rounds = 4;
  if (!a.length) { env.abort(few()); return; }
  // Beide Songs abwechselnd, damit man zählt und nicht auswendig lernt.
  const list = Array.from({ length: rounds }, (_, i) => (i % 2 && b.length ? b[(i >> 1) % b.length]! : a[(b.length ? i >> 1 : i) % a.length]!));
  let i = 0, pts = 0, deck: Deck, at = 0, tapped: number | null = null, shown = false;
  const errs: number[] = [], bars = h("div", { class: "bars" }, ...Array.from({ length: lead / 4 }, () => h("i"))), head = h("h2");
  const tap = (t: number) => {
    const x = deck.beat(t - env.offset);
    if (x === null || tapped !== null || shown) return;
    if (x < at - 8) { st.say(L("Noch nicht!", "Not yet!"), L("Der Drop ist noch mehr als zwei Takte weg", "The drop is still more than two bars away")); return; }
    tapped = x - at; if (tapped < -1) st.say(L("Gemerkt …", "Noted …"));
  };
  const st = new TapStage("Drop!", tap);
  const go = () => {
    const r = list[i]!; at = r.at; tapped = null; shown = false;
    head.textContent = L(`Drop ${i + 1} von ${rounds}`, `Drop ${i + 1} of ${rounds}`); st.say(L("Drück auf die erste Eins des Drops", "Press on the first One of the drop"), env.level === 3 ? L("Die letzten zwei Takte sind still. Zähl weiter!", "The last two bars are silent. Keep counting!") : "");
    deck = env.eng.deck(r.s).start(at - lead); if (env.level === 3) deck.mute(at - 8, at);
  };
  env.press(p => { if (isTap(p)) tap(p.t); });
  env.root.append(st.el); st.el.prepend(head, bars);
  env.frame(t => {
    const x = deck.beat(t);
    if (x === null) return;
    const gone = Math.floor((x - (at - lead)) / 4);
    bars.classList.toggle("off", env.level > 1); [...bars.children].forEach((e, k) => e.classList.toggle("on", k <= gone));
    st.draw(x, { guide: false, dots: env.level < 3, progress: (x - (at - lead)) / (lead + 8) });
    if (!shown && (x > at + 4 || (tapped !== null && x > Math.max(at, at + tapped) + 0.5))) {
      shown = true;
      const e = tapped, p = e === null ? 0 : Math.abs(e) <= 0.12 ? 1 : beatPoints(e) * 0.95; pts += p;
      if (e === null) st.say(L("Verpasst", "Missed"), L("Hier war der Drop", "That was the drop"), "miss");
      else { errs.push(e); const ms = e * deck.msPerBeat(); st.hit(p === 1 ? "perfect" : p >= 0.65 ? "good" : p > 0 ? "ok" : "miss", ms); if (Math.abs(e) > 1) st.say(L("Daneben", "Missed"), L(`${Math.round(Math.abs(e))} Beats ${e < 0 ? "zu früh" : "zu spät"}`, `${Math.round(Math.abs(e))} beats ${e < 0 ? "early" : "late"}`), "miss"); }
    }
    if (shown && x > at + 7) {
      deck.stop();
      if (++i < rounds) { go(); return; }
      const best = errs.length ? errs.reduce((m, e) => (Math.abs(e) < Math.abs(m) ? e : m)) : null;
      env.finish({ score: Math.round((pts / rounds) * 100), lines: [L(`${errs.filter(e => Math.abs(e) <= 0.5).length} von ${rounds} Drops getroffen`, `${errs.filter(e => Math.abs(e) <= 0.5).length} of ${rounds} drops hit`), ...(best !== null && Math.abs(best) < 1 ? [L(`Bester Treffer: ${errText(best * deck.msPerBeat())}`, `Best hit: ${errText(best * deck.msPerBeat())}`)] : [])],
        tip: L("Zähl Takte, nicht Geräusche: „1-2-3-4, 2-2-3-4 …“. Eine kurze Stille oder ein einzelner Kick davor ist noch nicht der Drop.", "Count bars, not sounds: “1-2-3-4, 2-2-3-4 …”. A short silence or a single kick before it is not the drop yet.") });
    }
  });
  go();
}
