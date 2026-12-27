// Link-Suite Academy – Oberfläche: Start mit Kategorien, Üben, Musik, CDJ-Drive, Einstellungen. EPL-2.0, Link-Suite.
import { COURSES, courseWith, nextStep, openSteps, reviewLessons, stepsOf, weakest, type EndStep, type GameId, type GameStep, type LessonStep, type Step, type Unit } from "../core/curriculum";
import { clapped, L, say, setLang, type Txt } from "../core/i18n";
import { LESSONS, type Art, type Quiz } from "../core/lessons";
import { dayKey, delayOf, record, setDelay, steadyShift, streak, type InputKind, type Store } from "../core/progress";
import { BASIC, SONGS, type SongDef } from "../core/synth";
import { mixable, tracksFor, type Music } from "../core/music";
import { TRACKS as ALL_TRACKS } from "../core/tracks";
import { sections } from "../core/song";
import { partName } from "../core/structure";
import { clamp, median, PASS, starsFor, type Level } from "../core/timing";
import type { TrackRow } from "../main/library";
import { Engine, type Song } from "./audio";
import { bridge } from "./bridge";
import { GAMES, type GameDef } from "./games";
import { isTap, type Env, type Press, type Result } from "./games/env";
import { LiveLink } from "./live";
import { Mic, audioDevices } from "./mic";
import { Midi } from "./midi";
import { delayPanel } from "./delay";
import { openSetup, type SetupStep } from "./setup";
import { Start } from "./start";
import { Wave } from "./games/wave";
import { btn, h, icon, stars } from "./ui";

type Tab = "path" | "train" | "music" | "drive";
type Sec = "audio" | "delay" | "midi" | "learn" | "ui" | "about";
/** demo = Standard-Beat, songs = Übungssongs, own = eigene Musik, live = CDJ-Drive. */
type Source = "demo" | "songs" | "own" | "live";

const { store, demo, version, tracks } = await bridge.init() as { store: Store; demo: boolean; version: string; tracks: string[] };
const TRACKS = ALL_TRACKS.filter(t => tracks.includes(t.id)); // Selbst gebaute Versionen haben keine Songdateien.
const S = store.settings, P = store.progress;
const save = () => void bridge.save(store);
let engine: Engine | null = null;
const eng = () => { if (!engine) { engine = new Engine(S.volume); if (S.outId) void engine.setOutput(S.outId); } return engine; };
const live = new LiveLink(eng), midi = new Midi(() => S, save), mic = new Mic(eng, () => S);
let tab: Tab = "path", source: Source | null = null, demoId = BASIC, songId: string | null = null, demoBpm: number | null = null, ownId: string | null = null, rows: TrackRow[] = [], scanned = "", query = "";
let refresh: () => void = () => {};                             // aktualisiert den offenen Tab bei Gerätewechsel
const tickers = new Set<() => void>(), leave: (() => void)[] = [];   // leave: Aufräumen beim Verlassen eines Tabs
const app = document.getElementById("app")!;
const dayMq = matchMedia("(prefers-color-scheme: light)");
const theme = () => { document.documentElement.dataset.theme = S.theme === "day" || (S.theme === "auto" && dayMq.matches) ? "day" : "night"; };
dayMq.addEventListener("change", theme);
const game = (id: GameId): GameDef => GAMES.find(g => g.id === id)!;
const calm = () => S.calmLight || matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------------------------------------------------------------- Rahmen
const headBtn = (ic: string, label: string, run: () => void) => h("button", { type: "button", class: "btn icon-btn", title: label, "aria-label": label, on: { click: run } }, icon(ic));
/** Wohin der Ton geht, so wie das System das Gerät nennt. */
async function outputName(): Promise<string> {
  const all = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(d => d.kind === "audiooutput"), d = all.find(x => x.deviceId === S.outId) ?? all.find(x => x.deviceId === "default") ?? all[0];
  return d?.label.replace(/^(Default|Standard) - /, "").replace(/ \((?:[0-9a-f]{4}:[0-9a-f]{4}|Built-in|Virtual|Bluetooth|DisplayPort)\)$/i, "") || L("Standard des Systems", "System default");
}
async function testSound(): Promise<void> { const e = eng(); await e.ready(); for (let i = 0; i < 4; i++) e.oneShot(e.click, e.ctx.currentTime + 0.1 + i * 0.5, i ? 0.7 : 1); }
const start = new Start({
  s: S, version, save, output: outputName, test: () => void testSound(), midi: () => midi.name, soundSettings: () => openSettings("audio"),
  redraw: () => { render(); start.show(); },
  next: () => { const n = nextIn(); return { title: P.done.length ? L("Weiterlernen", "Continue learning") : L("Loslegen", "Start learning"), sub: n ? `${say(course.stages[n.stage - 1]!.title)}, ${say(n.unit.title)}: ${stepName(n.step)}` : L("Alle Schritte geschafft", "All steps done"), run: () => { tab = "path"; if (n) { S.stage = n.stage; save(); } render(); if (n) startStep(n.step); } }; },
  tiles: () => [
    ["lesson", L("Lernweg", "Learning path"), L("30 Kategorien, 300 Level", "30 categories, 300 levels"), () => { tab = "path"; render(); }],
    ["pads", L("Frei üben", "Free practice"), L(`${GAMES.length} Spiele, jedes Genre und Tempo`, `${GAMES.length} games, any genre and tempo`), () => { tab = "train"; render(); }],
    ["music", L("Eigene Musik", "Your music"), L("rekordbox und USB-Sticks", "rekordbox and USB sticks"), () => { tab = "music"; render(); }],
    ["drive", "CDJ-Drive", S.cdjDrive ? L("Eingeschaltet", "Turned on") : L("Mit echten Playern üben", "Practise with real players"), () => { tab = "drive"; render(); }],
    ["bpm", L("Einrichten", "Setup"), S.calibrated ? L(`Ton, Verzögerung (${S.offsetMs} ms), Controller`, `Sound, delay (${S.offsetMs} ms), controller`) : L("Ton, Verzögerung, Controller", "Sound, delay, controller"), () => setup(() => {})],
    ["gear", L("Einstellungen", "Settings"), L("Ton, MIDI, Darstellung", "Sound, MIDI, appearance"), () => openSettings()],
  ],
});

// Pads bedienen auch Menüs, Lektionen und Ergebnisse: Knöpfe tragen ihre Pad-Nummer in data-nav (8 = weiter).
let navFrom = 0;
/** Kurze Pause, damit ein letzter Schlag aus dem Spiel nicht gleich den nächsten Knopf auslöst. */
const navPause = () => { navFrom = performance.now() + 700; };
function nav(n: number, sel = ""): void {
  if (!n || start.busy || performance.now() < navFrom || document.querySelector(".sheet-game")) return;
  const root = document.querySelector(".over,.modal-back") ?? (start.open ? start.el : app);
  [...root.querySelectorAll<HTMLButtonElement>(`${sel}[data-nav="${n}"]`)].find(b => !b.disabled && !b.hidden)?.click();
}
midi.onPad(p => nav(p));
window.addEventListener("keydown", e => { const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code)?.[1]; if (n && !e.repeat && !e.metaKey && !e.ctrlKey) nav(Number(n), ".opt"); });

function render(): void {
  setLang(S.lang); document.documentElement.lang = S.lang; theme();
  tickers.clear(); refresh = () => {}; midi.cancelLearn(); leave.splice(0).forEach(f => f());
  const names: [Tab, string][] = [["path", L("Lernen", "Learn")], ["train", L("Üben", "Practice")], ["music", L("Musik", "Music")], ["drive", "CDJ-Drive"]];
  const today = P.days[dayKey(new Date())] ?? 0, n = streak(P.days, new Date());
  const main = h("main");
  app.replaceChildren(h("header", { class: "top" },
    h("div", { class: "logo" }, h("img", { src: "./brand/logo-horizontal-on-dark.svg", alt: "Link-Suite Academy", class: "on-dark" }), h("img", { src: "./brand/logo-horizontal-on-light.svg", alt: "Link-Suite Academy", class: "on-light" })),
    h("nav", { class: "tabs" }, ...names.map(([k, t]) => h("button", { type: "button", class: k === tab ? "on" : "", "aria-current": k === tab ? "page" : null, on: { click: () => { tab = k; render(); } } }, t))),
    h("div", { class: "status" }, h("span", { class: "pill strong" }, icon("flame", "flame"), n === 1 ? L("1 Tag", "1 day") : L(`${n} Tage`, `${n} days`)), h("span", { class: "pill strong" }, L(`Heute ${today}/${S.goal} XP`, `Today ${today}/${S.goal} XP`)), h("span", { class: "pill" }, `${P.xp} XP`)),
    h("div", { class: "status-btns" }, headBtn(document.documentElement.dataset.theme === "day" ? "moon" : "sun", L("Tag oder Nacht", "Day or night"), () => { S.theme = document.documentElement.dataset.theme === "day" ? "night" : "day"; save(); render(); }), headBtn("play", L("Startbildschirm", "Start screen"), () => start.show()), headBtn("gear", L("Einstellungen", "Settings"), () => openSettings()))), main);
  ({ path: viewPath, train: viewTrain, music: viewMusic, drive: viewDrive })[tab](main);
}

const course = courseWith(COURSES[0]!, new Set(tracks));
/** Wird in diesem Spiel gerade geklatscht (Mikrofon) oder gedrückt? */
const clapsIn = (g: GameDef): boolean => (g.claps ? S.clapBy === "mic" || (S.clapBy === "auto" && (S.micCalibrated || S.mic)) : !!g.mic && S.mic);
/** Spieltext passend zur Eingabe: „Drück mit“ oder „Klatsch mit“. */
const said = (g: GameDef, t: Txt): string => (clapsIn(g) ? clapped(say(t)) : say(t));
const genreOf = (id: string) => say(SONGS.find(d => d.id === id)!.genre);
/** Läuft dieser Schritt mit einem Song? Wer übers Mikrofon klatscht, bekommt gemischt eher Beats: Musik aus Lautsprechern stört die Erkennung. */
const withSong = (s: GameStep): boolean => !!s.track && !s.live && (S.music === "songs" || (S.music === "mix" && !!s.songs && (!!s.real || !clapsIn(game(s.game)))));
const MUSIC = (): [Music, string][] => [["mix", L("Gemischt", "Mixed")], ["beat", L("Standard-Beat", "Standard beat")], ["songs", "Songs"]];
const stepName = (s: Step): string => (s.kind === "lesson" ? say(LESSONS.find(l => l.id === s.lesson)!.title) : s.kind === "review" ? "Review" : s.kind === "repeat" ? L("Wiederholung", "Repetition") : s.real && withSong(s) ? L("Und jetzt am ganzen Song", "And now on a full song") : said(game(s.game), game(s.game).name));
/** Was an diesem Schritt besonders ist. Beim BPM-Jäger wäre das Tempo die Lösung. */
const stepSub = (s: Step): string => (s.kind === "lesson" ? L("Lektion", "Lesson") : s.kind === "review" ? L("Was hast du behalten?", "What do you remember?") : s.kind === "repeat" ? L("Deine schwächsten Übungen", "Your weakest exercises") : s.live ? "live"
  : withSong(s) ? [s.real && said(game(s.game), game(s.game).name), `♪ ${TRACKS.find(t => t.id === s.track)!.title}`].filter(Boolean).join(" · ") : beatSub(s));
const beatSub = (s: GameStep): string => [s.song && genreOf(s.song), s.bpm && `${s.bpm} BPM`, !s.bpm && `Level ${s.level}`].filter(Boolean).join(" · ");
const placeOf = (id: string): { stage: 1 | 2 | 3; unit: Unit } => { for (const [i, st] of course.stages.entries()) for (const u of st.units) if (u.steps.some(x => x.id === id)) return { stage: (i + 1) as 1 | 2 | 3, unit: u }; throw new Error(id); };

/** Nächster offener Schritt: erst die Stufe, in der man gerade lernt, dann die schwereren, zuletzt übersprungene leichtere. */
const nextIn = (): { stage: 1 | 2 | 3; unit: Unit; step: Step } | null => {
  for (const n of ([1, 2, 3] as (1 | 2 | 3)[]).sort((a, b) => Number(a < S.stage) - Number(b < S.stage) || a - b)) { const step = nextStep(course.stages[n - 1]!.units, P.done); if (step) return { stage: n, unit: placeOf(step.id).unit, step }; }
  return null;
};
const setup = (then: () => void, at?: SetupStep, only?: boolean) => openSetup({ s: S, save, eng, mic, midi, overlay, isOpen: c => closeOver === c, test: () => void testSound(), tick: f => { tickers.clear(); tickers.add(f); }, navPause, micErr: MIC_ERR, manual: calibrate, byHand: () => openSettings("delay"),
  midiPanel: el => { refreshers = []; midiPanel(el); refresh = () => refreshers.forEach(f => f()); } }, then, at, only);
/** Vor der ersten Lektion oder dem ersten Spiel einmal einrichten. */
const ready = (run: () => void) => { if (S.setupDone || demo) run(); else setup(run); };
const startStep = (s: Step) => ready(() => {
  const st = placeOf(s.id).stage;
  if (st !== S.stage) { S.stage = st; save(); }
  if (s.kind === "lesson") openLesson(s); else if (s.kind === "game") openGame(game(s.game), s.level, s); else if (s.kind === "review") openReview(s); else openRepeat(s);
});
const share = (steps: Step[]) => { const n = steps.filter(s => P.done.includes(s.id)).length; return { n, all: steps.length, pct: steps.length ? Math.round((n / steps.length) * 100) : 0 }; };
const bar = (pct: number) => { const i = h("i"); i.style.width = `${pct}%`; return h("div", { class: "prog" }, i); };

/** Ein langer Weg: Anfänger, Fortgeschrittener, Profi untereinander. Je weiter unten, desto schwerer. */
function viewPath(root: HTMLElement): void {
  const next = nextIn(), box = h("div", { class: "path" }), heads: HTMLElement[] = [];
  const chips = course.stages.map((st, i) => h("button", { type: "button", "data-stage": i + 1, on: { click: () => heads[i]!.scrollIntoView({ block: "start" }) } }, h("b", null, say(st.title)), bar(share(stepsOf(st.units)).pct)));
  const top = h("div", { class: "pathbar" }, h("div", { class: "stages", role: "group", "aria-label": L("Zur Stufe springen", "Jump to stage") }, ...chips),
    next && h("div", { class: "row" }, btn(P.done.length ? L("Weiterlernen", "Continue") : L("Loslegen", "Start"), "primary big", () => startStep(next.step), { "data-nav": 8 }), h("span", { class: "muted" }, `${say(next.unit.title)}: ${stepName(next.step)}`)));
  // Umschalten ändert nur die Beschriftung der Schritte, die Stelle im Weg bleibt.
  const labs: (() => void)[] = [], music = h("div", { class: "seg", "data-music": "", role: "group", "aria-label": L("Musik im Lernweg", "Music in the learning path") }, ...MUSIC().map(([k, t]) => h("button", { type: "button", "data-v": k, on: { click: () => { S.music = k; save(); paintMusic(); labs.forEach(f => f()); } } }, t)));
  const paintMusic = () => [...music.children].forEach(b => { const on = (b as HTMLElement).dataset.v === S.music; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
  paintMusic();
  if (TRACKS.length) { const r = h("div", { class: "row music-row" }, icon("music"), h("span", null, L("Musik", "Music")), music); (top.querySelector(":scope>.row") ?? top).append(r); }
  if (S.setupDone && !S.calibrated) box.append(h("div", { class: "note row" }, h("span", { class: "grow" }, L("Die Verzögerung ist für deine Geräte noch nicht gemessen. Ohne Messung wirken Treffer oft zu spät.", "The delay of your devices has not been measured yet. Without it, hits often seem late.")), btn(L("Jetzt messen", "Measure now"), "", () => setup(render, "delay", true))));
  let k = 0;
  for (const [si, st] of course.stages.entries()) {
    const units = st.units.filter(u => !u.cdj || S.cdjDrive), open = openSteps(units, P.done, P.unlockAll), all = share(stepsOf(units));
    const head = h("header", { class: "stage-title", "data-stage-head": si + 1 }, h("small", null, L(`Stufe ${si + 1} von 3`, `Stage ${si + 1} of 3`)), h("h1", null, say(st.title)), h("p", { class: "lead" }, say(st.sub)), h("span", { class: "pill strong" }, L(`${all.n} von ${all.all} geschafft`, `${all.n} of ${all.all} done`)));
    heads.push(head); box.append(head);
    for (const [ui, u] of units.entries()) {
      const got = share(u.steps);
      box.append(h("section", { class: `unit${open.has(u.steps[0]!.id) ? "" : " locked"}`, "data-unit": u.id }, h("div", { class: "unit-head", vars: { "--c": `var(${u.color})` } }, h("div", null, h("b", null, u.cdj ? say(u.title) : `${ui + 1}. ${say(u.title)}`), h("small", null, say(u.sub))), h("span", { class: "pill" }, got.n === got.all ? icon("check") : `${got.n}/${got.all}`)),
        h("div", { class: "steps" }, ...u.steps.map(s => {
          const done = P.done.includes(s.id), ok = open.has(s.id), end = s.kind === "review" || s.kind === "repeat", x = end ? 0 : Math.round(Math.sin(k++ * 0.9) * 90), lab = h("span", { class: "lab" });
          const name = () => lab.replaceChildren(stepName(s), h("small", null, stepSub(s))); name(); if (s.kind === "game" && s.track) labs.push(name);
          return h("button", { type: "button", class: `step${done ? " done" : ""}${end ? " end" : ""}${s.kind === "game" && s.real ? " real" : ""}`, disabled: !ok, "data-step": s.id, vars: { "--x": `${x}px` }, on: { click: () => startStep(s) } },
            s.id === next?.step.id && h("span", { class: "go" }, L("LOS", "START")),
            h("span", { class: "bub", vars: { "--c": `var(${u.color})` } }, icon(!ok ? "lock" : s.kind === "game" ? s.game : s.kind)), lab, done && s.kind === "game" && stars(starsFor(P.best[s.id] ?? 0)));
        }))));
    }
  }
  root.append(top, box);
  // Oben steht immer, in welcher Stufe man gerade scrollt.
  const mark = () => { const y = root.getBoundingClientRect().top + top.offsetHeight + 80; let at = 0; heads.forEach((x, i) => { if (x.getBoundingClientRect().top <= y) at = i; }); chips.forEach((c, i) => { c.classList.toggle("on", i === at); c.setAttribute("aria-current", String(i === at)); }); };
  root.addEventListener("scroll", mark, { passive: true });
  requestAnimationFrame(() => { heads.forEach(x => { x.style.scrollMarginTop = `${top.offsetHeight + 12}px`; }); if (next && (P.done.length || S.stage > 1)) root.querySelector(`[data-step="${next.step.id}"]`)?.scrollIntoView({ block: "center" }); mark(); });
}

function viewTrain(root: HTMLElement): void {
  root.append(h("div", { class: "wrap" }, h("div", null, h("h1", null, L("Alle Spiele", "All games")), h("p", { class: "muted" }, L("Frei üben, auf jedem Level und mit jeder Musik.", "Practise freely, at any level and with any music."))),
    h("div", { class: "grid" }, ...GAMES.map(g => h("button", { type: "button", class: "gcard", "data-game": g.id, vars: { "--c": `var(${g.color})` }, on: { click: () => ready(() => openGame(g, 1, null)) } }, icon(g.id), h("b", null, said(g, g.name)), h("p", null, said(g, g.goal)),
      h("span", { class: "lv" }, ...[1, 2, 3].map(l => stars(starsFor(P.best[`${g.id}:${l}`] ?? 0)))))))));
}

function viewMusic(root: HTMLElement): void {
  const list = h("div", { class: "tracks" }), info = h("p", { class: "muted" }, scanned || L("Noch nicht eingelesen.", "Not scanned yet."));
  const paint = () => {
    const q = query.toLowerCase(), hit = rows.filter(r => `${r.artist} ${r.title}`.toLowerCase().includes(q));
    list.hidden = !rows.length;
    list.replaceChildren(h("table", null, h("thead", null, h("tr", null, h("th", null, L("Titel", "Title")), h("th", null, "Artist"), h("th", { class: "n" }, "BPM"), h("th", null, L("Phrasen", "Phrases")), h("th", null, L("Quelle", "Source")))),
      h("tbody", null, ...hit.slice(0, 300).map(r => h("tr", { class: r.id === ownId ? "sel" : "", on: { click: () => { ownId = r.id; source = "own"; paint(); } } }, h("td", null, r.title), h("td", null, r.artist), h("td", { class: "n" }, r.bpm.toFixed(1)), h("td", null, r.phrases ? "✓" : "–"), h("td", null, r.from === "stick" ? "USB" : "rekordbox"))))));
    if (hit.length > 300) list.append(h("p", { class: "muted", }, L(`${hit.length - 300} weitere, bitte suchen.`, `${hit.length - 300} more, please search.`)));
  };
  const scanBtn = btn(L("Einlesen", "Scan"), "primary", async () => {
    scanBtn.disabled = true;
    const r = await bridge.scan().catch(() => null);
    scanBtn.disabled = false;
    if (!r) { info.textContent = L("Einlesen ist fehlgeschlagen.", "Scanning failed."); return; }
    rows = r.rows;
    if (!rows.some(x => x.id === ownId)) { ownId = null; if (source === "own" && !rows.length) source = null; }
    scanned = rows.length ? L(`${rows.length} Songs bereit (${r.found.rekordbox} aus rekordbox, ${r.found.sticks} von USB-Sticks). Zu ${r.found.noFile} Analysen fehlt die Datei im Musikordner.`, `${rows.length} songs ready (${r.found.rekordbox} from rekordbox, ${r.found.sticks} from USB sticks). ${r.found.noFile} analyses have no matching file in the music folder.`)
      : L("Keine Songs gefunden. Wähle den Ordner, in dem deine Musikdateien liegen, oder steck einen rekordbox-Stick ein.", "No songs found. Choose the folder that holds your music files, or plug in a rekordbox stick.");
    info.textContent = scanned; paint();
  });
  const dir = h("span", { class: "mono" }, S.musicDir || L("noch keiner gewählt", "none chosen yet"));
  onScan = n => { info.textContent = L(`${n} Analysedateien gelesen …`, `${n} analysis files read …`); };
  const search = h("input", { type: "search", placeholder: L("Suchen", "Search"), value: query, on: { input: () => { query = search.value; paint(); } } });
  root.append(h("div", { class: "wrap" }, h("div", null, h("h1", null, L("Eigene Musik", "Your music")), h("p", { class: "muted" }, L("Link-Suite Academy liest Beatgrids und Phrasen, die rekordbox schon berechnet hat. Es verändert nichts.", "Link-Suite Academy reads the beat grids and phrases rekordbox has already analysed. It changes nothing."))),
    h("div", { class: "card stack" }, h("div", { class: "row" }, h("span", null, L("Musikordner:", "Music folder:")), dir, btn(L("Ordner wählen", "Choose folder"), "", async () => { const d = await bridge.pickMusic(); if (d) { S.musicDir = d; dir.textContent = d; scanBtn.click(); } }), scanBtn), info,
      h("small", { class: "muted" }, L("USB-Sticks mit rekordbox-Export am Computer werden beim Einlesen von selbst gefunden. Steckt der Stick im CDJ, geh auf „CDJ-Drive“.", "USB sticks with a rekordbox export plugged into the computer are found automatically. If the stick is in a CDJ, go to “CDJ-Drive”."))),
    songsBox(),
    h("div", { class: "row" }, search, h("span", { class: "muted" }, L("Klick einen Song an, um damit zu üben.", "Click a song to practise with it."))), list));
  paint();
}
/** Übungssongs zum Reinhören: Waveform mit Teilen, ein Klick spielt den Teil. */
function songsBox(): HTMLElement {
  const rows = TRACKS.map(d => {
    const slot = h("div", { class: "stack", hidden: true }), b = btn(L("Teile anhören", "Listen to the parts"), "", async () => {
      if (!slot.hidden) { slot.hidden = true; engine?.stopAll(); return; }
      b.disabled = true;
      const e = eng(); await e.ready();
      const s = await e.load(d.id); b.disabled = false;
      if (!slot.isConnected) return;
      slot.hidden = false;
      if (!s) { slot.replaceChildren(h("div", { class: "note err" }, L("Die Songdatei fehlt. Installiere Link-Suite Academy neu.", "The song file is missing. Reinstall Link-Suite Academy."))); return; }
      const w = new Wave(s), list = sections(s.info), now = h("p", { class: "muted", role: "status" }, L("Klick einen Teil an.", "Click a part."));
      let deck: ReturnType<Engine["deck"]> | null = null;
      const names = list.map(p => partName(p.kind, d.pop) + (p.maybe ? " ?" : ""));
      const play = (i: number) => { e.stopAll(); deck = e.deck(s).start(list[i]!.from); };
      w.marks(list.map((p, i) => ({ ...p, label: names[i]!, click: () => play(i) })));
      const chips = list.map((p, i) => h("button", { type: "button", class: `chip k-${p.kind}${p.maybe ? " maybe" : ""}`, on: { click: () => play(i) } }, names[i]!, h("small", null, `${Math.floor((p.from * 60) / d.bpm / 60)}:${String(Math.floor(((p.from * 60) / d.bpm) % 60)).padStart(2, "0")}`)));
      slot.replaceChildren(w.el, h("div", { class: "chips" }, ...chips), h("div", { class: "row" }, now, btn(L("Stopp", "Stop"), "ghost", () => { e.stopAll(); deck = null; w.head(null); now.textContent = L("Klick einen Teil an.", "Click a part."); chips.forEach(c => c.classList.remove("on")); })),
        ...(list.some(p => p.maybe) ? [h("small", { class: "muted" }, L("Teile mit „?“ sind noch nicht bestätigt und kommen in keinem Ratespiel vor.", "Parts marked “?” are not confirmed yet and never appear in the guessing games."))] : []));
      tickers.add(() => { const x = deck?.beat(performance.now()) ?? null; if (x === null || !slot.isConnected) return; w.head(x); const i = list.findIndex(p => x >= p.from && x < p.to); chips.forEach((c, k) => c.classList.toggle("on", k === i)); if (i >= 0) now.textContent = L(`Läuft: ${names[i]!}, Takt ${Math.floor((x - list[i]!.from) / 4) + 1}`, `Playing: ${names[i]!}, bar ${Math.floor((x - list[i]!.from) / 4) + 1}`); });
    });
    return h("div", { class: "stack", "data-track": d.id }, h("div", { class: "row" }, icon("music"), h("b", { class: "grow" }, d.title, h("small", { class: "muted" }, ` ${say(d.genre)} · ${d.bpm} BPM`)), b), slot);
  });
  leave.push(() => engine?.stopAll());
  return h("div", { class: "card stack songs" }, h("h2", null, L("Übungssongs", "Practice songs")), h("p", { class: "muted" }, L("Hör dir an, wie ein Song aufgebaut ist. Mit diesen Songs spielst du auch im Lernweg. Die Musik ist mit KI erzeugt (ElevenLabs Music).", "Listen to how a song is built. The learning path uses these songs too. The music is AI-generated (ElevenLabs Music).")), ...rows);
}
let onScan: (n: number) => void = () => {};
bridge.onScan(n => onScan(n));

const modeText = () => ({
  off: L("Aus", "Off"), search: L("Suche …", "Searching …"), ljlink: L("Verbunden über LJ Link", "Connected via LJ Link"), direct: L("Hört die CDJs direkt mit", "Listening to the CDJs directly"),
  demo: L("Demo-Player laufen", "Demo players running"), blocked: L("Port 50001 ist belegt", "Port 50001 is in use"),
})[live.mode];

function viewDrive(root: HTMLElement): void {
  const cdj = h("div", { class: "stack" });
  const paint = () => {
    tickers.clear();
    if (!S.cdjDrive) { cdj.replaceChildren(); return; }
    const nums = [...live.players.keys()].sort((a, b) => a - b);
    const hint = live.mode === "blocked" ? L("Ein anderes Programm (z. B. rekordbox) benutzt den Port. Beende es, Link-Suite Academy versucht es alle 3 Sekunden wieder.", "Another program (e.g. rekordbox) uses the port. Quit it; Link-Suite Academy retries every 3 seconds.")
      : live.mode === "direct" && !nums.length ? L("Noch kein Beat. Starte einen in rekordbox analysierten Song und prüf das Netzwerkkabel.", "No beat yet. Start a song analysed in rekordbox and check the network cable.")
      : live.mode === "direct" ? L("Für Phrasen und Titel starte LJ Link auf diesem Computer. Link-Suite Academy wechselt dann von selbst.", "For phrases and titles, start LJ Link on this computer. Link-Suite Academy switches over by itself.")
      : live.mode === "ljlink" && !nums.length ? L("LJ Link läuft, meldet aber noch keinen Player.", "LJ Link is running but reports no player yet.") : live.mode === "demo" ? L("Zwei gedachte Player zum Ausprobieren. Ihr Tempo lässt sich nicht ändern.", "Two imaginary players to try things out. Their tempo cannot be changed.") : "";
    const diff = h("p", { class: "mono" }), names = live.devices.filter(d => !live.players.has(d.device)).map(d => `${d.name} (${d.device})`);
    cdj.replaceChildren(h("div", { class: "row" }, h("span", { class: `pill ${nums.length ? "ok" : live.mode === "blocked" ? "err" : "strong"}` }, h("i", { class: "dot" }), modeText()), live.mode === "demo" ? btn(L("Echte CDJs suchen", "Find real CDJs"), "", () => void bridge.live("start")) : btn(L("Demo-Player", "Demo players"), "ghost", () => void bridge.live("demo"))),
      ...(hint ? [h("div", { class: "note" }, hint)] : []), ...(names.length ? [h("small", { class: "muted" }, L("Im Netz: ", "On the network: ") + names.join(", "))] : []),
      ...nums.map(n => {
        const p = live.players.get(n)!, bpm = h("b"), dots = [0, 1, 2, 3].map(() => h("i")), row = h("button", { type: "button", class: "lplayer", on: { click: () => { live.picked = live.picked === n ? null : n; } } }, h("span", { class: "grow" }, `${p.name} ${n}`, p.title && h("small", { class: "muted" }, ` ${p.title}`)), h("span", { class: "dots small" }, ...dots), bpm);
        tickers.add(() => { const b = live.beat(n, performance.now()), k = b !== null && b % 1 < 0.5 ? ((Math.floor(b) % 4) + 4) % 4 : -1; dots.forEach((d, i) => d.classList.toggle("on", i === k)); bpm.textContent = b === null ? L("steht", "stopped") : p.bpm.toFixed(1); row.classList.toggle("on", live.main === n); });
        return row;
      }), diff, ...(nums.length ? [h("small", { class: "muted" }, L("Umrandet: Mit diesem Player übst du. Klick einen anderen an, um zu wechseln.", "Outlined: the player you practise with. Click another one to switch."))] : []));
    tickers.add(() => { const on2 = live.playing(), t = performance.now(); if (on2.length < 2) { diff.textContent = ""; return; } const a = live.beat(on2[0]!, t)!, b = live.beat(on2[1]!, t)!, d = b - a; diff.textContent = L(`Versatz ${on2[0]} ↔ ${on2[1]}: `, `Offset ${on2[0]} ↔ ${on2[1]}: `) + `${Math.round((d - Math.round(d)) * live.clock(on2[0]!).msPerBeat())} ms`; });
  };
  refresh = paint;
  const sw = h("input", { type: "checkbox", class: "sw", id: "drive", checked: S.cdjDrive, on: { change: () => { S.cdjDrive = sw.checked; if (!S.cdjDrive && source === "live") source = "demo"; save(); void bridge.live(S.cdjDrive ? "start" : "stop"); paint(); } } });
  root.append(h("div", { class: "wrap" }, h("div", null, h("h1", null, "CDJ-Drive"), h("p", { class: "muted" }, L("Link-Suite Academy läuft ganz für sich. Mit CDJ-Drive übst du zusätzlich zum Beat deiner echten Player (Pro DJ Link).", "Link-Suite Academy works entirely on its own. With CDJ-Drive you can also practise to the beat of your real players (Pro DJ Link)."))),
    h("div", { class: "card stack" }, h("label", { class: "row drive-sw" }, sw, h("b", null, L("CDJ-Drive einschalten", "Turn on CDJ-Drive"))), cdj),
    h("small", { class: "muted" }, L("Link-Suite Academy hört nur mit. Es sendet nichts an die Player und verstellt nichts. Läuft kein Player, übst du einfach mit dem eingebauten Beat.", "Link-Suite Academy only listens. It sends nothing to the players and changes nothing. If no player is running, you simply practise with the built-in beat."))));
  paint();
}

/** MIDI: Gerät wählen, Pads testen und anlernen. */
function midiPanel(mid: HTMLElement): void {
  mid.classList.add("stack");
  const paint = () => {
    const cells = [5, 6, 7, 8, 1, 2, 3, 4].map(n => h("button", { type: "button", class: "mpad", tabindex: "-1", "data-pad": n }, h("b", null, n))), msg = h("p", { class: "muted" }, L("Drück ein Pad zum Testen.", "Press a pad to test.")), knob = h("i");
    off.splice(0).forEach(f => f());
    off.push(midi.onPad(p => { msg.textContent = p ? `Pad ${p}` : L("Dieses Pad ist noch keinem Platz zugeordnet. Lern die Pads an.", "This pad is not assigned yet. Teach the pads."); const c = cells.find(x => x.dataset.pad === String(p)); if (c) { c.dataset.g = ""; void c.offsetWidth; c.dataset.g = "perfect"; } }), midi.onKnob((v, cc) => { knob.style.width = `${v * 100}%`; msg.textContent = L(`Regler ${cc}`, `Knob ${cc}`); }));
    mid.replaceChildren(...(midi.inputs.length ? [h("div", { class: "row" }, h("select", { "aria-label": L("MIDI-Gerät", "MIDI device"), on: { change: (e: Event) => { S.midiIn = (e.target as HTMLSelectElement).value; save(); paint(); } } }, h("option", { value: "", selected: !S.midiIn }, L("Automatisch: ", "Automatic: ") + midi.name), ...midi.inputs.map(n => h("option", { value: n, selected: n === S.midiIn }, n))), h("span", { class: "muted" }, midi.learned ? L("angelernt", "taught") : L("Akai-Voreinstellung (Noten 36–43)", "Akai preset (notes 36–43)"))),
      h("div", { class: "mpads" }, ...cells), h("div", { class: "prog" }, knob), msg,
      h("div", { class: "row" }, btn(L("Pads anlernen", "Teach pads"), "", async () => { const ok = await midi.learn(n => { msg.textContent = L(`Drück Pad ${n + 1}`, `Press pad ${n + 1}`); cells.forEach(c => c.classList.toggle("on", c.dataset.pad === String(n + 1))); }); if (ok) paint(); }), midi.learned && btn(L("Zurücksetzen", "Reset"), "ghost", () => midi.forget())),
      h("label", { class: "row" }, h("input", { type: "checkbox", class: "sw", checked: S.midiLights, on: { change: (e: Event) => { S.midiLights = (e.target as HTMLInputElement).checked; save(); } } }), L("Pads am Gerät mitblinken lassen", "Light the pads on the device"))]
      : [midi.denied ? h("div", { class: "note err" }, L("Das System hat den Zugriff auf MIDI verweigert. Starte Link-Suite Academy neu.", "The system refused access to MIDI. Restart Link-Suite Academy.")) : h("p", { class: "muted" }, L("Kein MIDI-Controller gefunden. Steck ihn per USB an, er erscheint dann von selbst.", "No MIDI controller found. Plug it in via USB and it appears by itself."))]));
  };
  const off: (() => void)[] = [];
  leave.push(() => off.splice(0).forEach(f => f()));
  refreshers.push(paint); paint();
}
let refreshers: (() => void)[] = [];

/** Einstellungen als Fenster mit Bereichen links, wie in den anderen Programmen der Suite. */
function openSettings(sec: Sec = "audio"): void {
  setLang(S.lang); // gerade umgestellt: Die Bereichsnamen entstehen vor dem nächsten render()
  const names: [Sec, string][] = [["audio", L("Ton und Mikrofon", "Sound and microphone")], ["delay", L("Verzögerung", "Delay")], ["midi", "MIDI"], ["learn", L("Üben", "Practice")], ["ui", L("Oberfläche", "Interface")], ["about", L("Über", "About")]];
  const o = overlay(L("Einstellungen", "Settings"), (body, x) => h("div", { class: "modal-back" }, h("div", { class: "set-box" },
    h("nav", { class: "set-nav" }, h("b", null, L("Einstellungen", "Settings")), ...names.map(([k, t]) => h("button", { type: "button", class: k === sec ? "on" : "", "aria-current": k === sec ? "page" : null, "data-sec": k, on: { click: () => openSettings(k) } }, t))),
    h("div", { class: "set-main" }, h("div", { class: "set-head" }, h("h2", null, names.find(n => n[0] === sec)![1]), x), body))));
  o.body.className = "set-sec";
  const back = () => openSettings(sec);
  const row = (t: string, sub: string, ctl: Node) => h("div", { class: "setrow" }, h("div", null, t, h("small", null, sub)), ctl);
  const seg = <T extends string>(val: T, opts: [T, string][], set: (v: T) => void) => h("div", { class: "seg" }, ...opts.map(([v, t]) => h("button", { type: "button", class: v === val ? "on" : "", on: { click: () => { set(v); save(); back(); } } }, t)));
  const sw = (v: boolean, set: (v: boolean) => void) => h("input", { type: "checkbox", class: "sw", checked: v, on: { change: (e: Event) => { set((e.target as HTMLInputElement).checked); save(); } } });
  refreshers = [];
  const audio = h("div"), mid = h("div");
  const paintAudio = async () => {
    const { ins, outs } = await audioDevices();
    if (!audio.isConnected) return;
    const pick = (label: string, list: MediaDeviceInfo[], val: string, set: (id: string) => void) => h("select", { "aria-label": label, on: { change: (e: Event) => { set((e.target as HTMLSelectElement).value); save(); } } }, h("option", { value: "", selected: !val }, L("Standard des Systems", "System default")),
      ...(val && !list.some(d => d.deviceId === val) ? [h("option", { value: val, selected: true }, L("Gewähltes Gerät (nicht angeschlossen)", "Chosen device (not connected)"))] : []), ...list.map((d, i) => h("option", { value: d.deviceId, selected: d.deviceId === val }, d.label || L(`Gerät ${i + 1}`, `Device ${i + 1}`))));
    const vol = h("input", { type: "range", min: "0", max: "100", value: String(Math.round(S.volume * 100)), "aria-label": L("Lautstärke", "Volume"), on: { input: () => { S.volume = Number(vol.value) / 100; engine?.setVolume(S.volume); }, change: save } });
    const test = btn(L("Ton testen", "Test sound"), "", () => void testSound());
    const lv = h("i"), heard = h("small", { role: "status" }), sense = h("input", { type: "range", min: "0", max: "100", value: String(Math.round(S.micSense * 100)), "aria-label": L("Empfindlichkeit", "Sensitivity"), on: { input: () => { S.micSense = Number(sense.value) / 100; mic.sense(); }, change: save } });
    let claps = 0;
    offClap(); offClap = mic.onClap(() => { heard.textContent = L(`Klatscher erkannt: ${++claps}`, `Claps detected: ${claps}`); });
    audio.replaceChildren(
      row(L("Ausgabe", "Output"), L("Lautsprecher oder Kopfhörer, am besten mit Kabel", "Speakers or headphones, ideally wired"), h("div", { class: "row" }, pick(L("Ausgabe", "Output"), outs, S.outId, id => { S.outId = id; S.calibrated = S.micCalibrated = false; void eng().setOutput(id).then(ok => { if (!ok) { S.outId = ""; save(); void paintAudio(); } }); }), test)),
      row(L("Lautstärke", "Volume"), "", vol),
      row(L("Mikrofon zum Klatschen", "Microphone for clapping"), L("Hört nur auf Klatscher und speichert keinen Ton. Es ist nur hier, während eines Spiels und beim Messen an.", "Only listens for claps and stores no audio. It is on only here, during a game and while measuring."), sw(S.mic, v => { S.mic = v; void micOn(v); })),
      ...(S.mic ? [row(L("Eingang", "Input"), "", pick(L("Eingang", "Input"), ins, S.inId, id => { S.inId = id; S.calibrated = S.micCalibrated = false; void micOn(true); })),
        row(L("Empfindlichkeit", "Sensitivity"), L("Höher erkennt auch leises Klatschen, reagiert aber eher auf andere Geräusche.", "Higher also catches soft claps but reacts more to other sounds."), sense),
        h("div", { class: "setrow" }, h("div", { class: "grow" }, L("Klatsch zum Testen", "Clap to test"), h("div", { class: "prog level" }, lv), heard)),
      ] : []),
      row(L("Verzögerung", "Delay"), S.calibrated ? delays() : L("Für diese Geräte noch nicht gemessen", "Not measured for these devices yet"), h("div", { class: "row" }, btn(L("Messen", "Measure"), "", () => setup(back, "delay", true)), btn(L("Von Hand", "By hand"), "", () => openSettings("delay")))));
    if (micErr) audio.append(h("div", { class: "note err", role: "alert" }, micErr));
    tickers.clear(); tickers.add(() => { lv.style.width = `${clamp(Math.sqrt(mic.level) * 180, 0, 100)}%`; });
  };
  let offClap = () => {}, micErr = "";
  const micOn = async (v: boolean) => {
    micErr = "";
    if (!v) mic.stop();
    else if (!await mic.start()) { S.mic = false; save(); micErr = MIC_ERR(); }
    if (!audio.isConnected) { mic.stop(); return; }
    void paintAudio();
  };
  if (sec === "audio") {
    leave.push(() => { offClap(); mic.stop(); navigator.mediaDevices.removeEventListener("devicechange", dev); });
    const dev = () => void paintAudio();
    navigator.mediaDevices.addEventListener("devicechange", dev);
    o.body.append(audio);
    if (S.mic) void micOn(true); else void paintAudio();
  } else if (sec === "delay") {
    const p = delayPanel({ s: S, save, eng, mic, midi, tick: f => { tickers.clear(); tickers.add(f); }, measure: () => setup(back, "delay", true), micErr: MIC_ERR });
    o.onClose(p.off); o.body.append(p.el);
  } else if (sec === "midi") {
    o.body.append(h("p", { class: "muted" }, L("Akai LPD8 und ähnliche Pads gehen in allen Spielen als Eingabe. In Menüs heißt Pad 8 immer „weiter“.", "Akai LPD8 and similar pads work as input in every game. In menus, pad 8 always means “continue”.")), mid,
      row(L("Verzögerung der Pads", "Delay of the pads"), L("Messen oder von Hand einstellen", "Measure or set by hand"), btn(L("Einstellen", "Adjust"), "", () => openSettings("delay"))));
    midiPanel(mid);
  } else if (sec === "learn") o.body.append(
    TRACKS.length ? row(L("Musik", "Music"), L("Gemischt: Beats und Songs im Wechsel. Songs: überall, wo es geht. In jedem Level kannst du es umstellen.", "Mixed: beats and songs take turns. Songs: wherever possible. You can switch in every level."), seg(S.music, MUSIC(), v => { S.music = v; })) : "",
    row(L("Tagesziel", "Daily goal"), L("Punkte pro Tag", "Points per day"), seg(String(S.goal), [["20", "20"], ["30", "30"], ["50", "50"], ["100", "100"]], v => { S.goal = Number(v); })),
    row(L("Alle Schritte freischalten", "Unlock all steps"), L("Für alle, die schon Vorwissen haben", "For those with prior knowledge"), sw(P.unlockAll, v => { P.unlockAll = v; })));
  else if (sec === "ui") o.body.append(
    row(L("Sprache", "Language"), "", seg(S.lang, [["de", "Deutsch"], ["en", "English"]], v => { S.lang = v; })),
    row(L("Darstellung", "Appearance"), "", seg(S.theme, [["auto", "Auto"], ["night", L("Nacht", "Night")], ["day", L("Tag", "Day")]], v => { S.theme = v; })),
    row(L("Startbildschirm", "Start screen"), L("Beim Start zeigen", "Show at startup"), sw(S.showStart, v => { S.showStart = v; })),
    row(L("Startanimation", "Start animation"), L("„Wie die Suite“ übernimmt die Einstellung aus Link-Suite", "“Like the suite” follows the setting in Link-Suite"), seg(S.intro, [["suite", L("Wie die Suite", "Like the suite")], ["on", L("An", "On")], ["off", L("Aus", "Off")]], v => { S.intro = v; })),
    row(L("Ruhiges Licht", "Calm light"), L("Keine Blitze, kein Pulsieren, langsamere Bewegung", "No flashes, no pulsing, slower movement"), sw(S.calmLight, v => { S.calmLight = v; })));
  else o.body.append(h("div", { class: "stack about" }, h("b", null, `Link-Suite Academy ${version}`), h("p", null, L("Teil der Link-Suite. Kostenlos und quelloffen (EPL-2.0). Kein Internet nötig, keine Statistik, dein Lernstand bleibt auf diesem Computer.", "Part of the Link-Suite. Free of charge and open source (EPL-2.0). No internet needed, no statistics, your progress stays on this computer.")),
    h("p", { class: "muted" }, L("Quellcode: github.com/skyplayser/Link-Suite-Academy (EPL-2.0). Lizenztexte, auch von Electron und Chromium, liegen dem Programm bei.", "Source code: github.com/skyplayser/Link-Suite-Academy (EPL-2.0). Licence texts, including Electron and Chromium, ship with the program.") + (TRACKS.length ? L(" Die Übungssongs sind mit KI erzeugt (ElevenLabs Music) und stehen nicht unter der EPL-2.0.", " The practice songs are AI-generated (ElevenLabs Music) and not covered by the EPL-2.0.") : "")),
    h("p", { class: "muted" }, L("Unabhängiges Projekt, kein offizielles Produkt von AlphaTheta / Pioneer DJ oder inMusic / Akai Professional. rekordbox und PRO DJ LINK sind Marken oder eingetragene Marken der AlphaTheta Corporation. Alle anderen Namen gehören ihren Inhabern und beschreiben nur, womit Link-Suite Academy zusammenarbeitet.", "Independent project, not an official product of AlphaTheta / Pioneer DJ or inMusic / Akai Professional. rekordbox and PRO DJ LINK are trademarks or registered trademarks of AlphaTheta Corporation. All other names belong to their owners and only describe what Link-Suite Academy works with."))));
  refresh = () => refreshers.forEach(f => f());
}
const MIC_ERR = () => L("Kein Zugriff auf das Mikrofon. Erlaube es in den Systemeinstellungen unter Datenschutz und prüf, ob ein Eingang angeschlossen ist.", "No access to the microphone. Allow it in your system’s privacy settings and check that an input is connected.");

// ---------------------------------------------------------------- Vollbild-Ebene
let closeOver: (() => void) | null = null;
interface OverBox { body: HTMLElement; close: () => void; onClose: (f: () => void) => void; rename: (t: string) => void;
  /** Kopfzeile und Fußleiste während eines Spiels: was zu tun ist, Knopf „Von vorn“, Bedienung. Ohne Angabe leer. */
  playing: (p?: { goal: string; again: () => void; foot: Node[] }) => void }
function overlay(title: string, frame?: (body: HTMLElement, x: HTMLElement) => HTMLElement): OverBox {
  closeOver?.();
  const off: (() => void)[] = [], body = h("div", { class: "over-body" }), name = h("b", null, title), goal = h("span", { class: "over-goal" }), foot = h("div", { class: "over-foot", hidden: true }), re = h("span", { class: "over-tools" });
  const close = () => { if (closeOver !== close) return; closeOver = null; off.forEach(f => f()); el.remove(); app.inert = false; render(); };
  const x = h("button", { type: "button", class: "btn icon-btn close-btn", "aria-label": L("Schließen", "Close"), on: { click: close } }, icon("close"));
  const el = frame ? frame(body, x) : h("div", { class: "over" }, h("div", { class: "over-head" }, name, goal, re, x), body, foot);
  el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", title);
  const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
  window.addEventListener("keydown", esc); off.push(() => window.removeEventListener("keydown", esc));
  app.inert = true; document.body.append(el); closeOver = close;
  return { body, close, onClose: f => off.push(f), rename: t => { name.textContent = t; el.setAttribute("aria-label", t); },
    playing: p => { goal.textContent = p?.goal ?? ""; foot.hidden = !p; foot.replaceChildren(...(p?.foot ?? [])); re.replaceChildren(...(p ? [h("button", { type: "button", class: "btn", tabindex: "-1", on: { click: p.again } }, icon("repeat"), L("Von vorn", "Restart"))] : [])); } };
}

function complete(s: Step | null, key: string, score: number): { xp: number; passed: boolean } {
  const passed = score >= PASS, xp = record(P, key, score, passed, starsFor(score), new Date());
  if (s && passed && !P.done.includes(s.id)) P.done.push(s.id);
  save();
  return { xp, passed };
}

const ARTS: Record<Art, [number, string][]> = {
  beat: [80, 80, 80, 80].map(v => [v, "--sA"]), bar: [[90, "--sB"], [50, "--sD"], [50, "--sD"], [50, "--sD"], [90, "--sB"], [50, "--sD"], [50, "--sD"], [50, "--sD"]],
  phrase: [[25, "--sB"], [40, "--sD"], [60, "--sD"], [90, "--sA"], [90, "--sA"], [35, "--sE"], [90, "--sA"], [25, "--sB"]], decks: [[70, "--sC"], [70, "--sC"], [30, "--dim"], [70, "--sD"], [70, "--sD"]], pitch: [[20, "--dim"], [40, "--dim"], [60, "--accent"], [80, "--dim"]],
  eq: [[90, "--sA"], [55, "--sB"], [40, "--sD"]], light: [[60, "--sA"], [80, "--sB"], [90, "--sC"], [80, "--sD"], [60, "--sE"]], usb: [[30, "--dim"], [90, "--sD"], [30, "--dim"]], ear: [[20, "--sC"], [45, "--sC"], [80, "--sC"], [45, "--sC"], [20, "--sC"]],
};

/** Eine Frage mit Auflösung. `next` bekommt, ob sie beim ersten Versuch richtig war. */
function askQuiz(body: HTMLElement, pct: number, q: Quiz, next: (ok: boolean) => void): void {
  let ok = false;
  const why = h("div", { class: "tipbox", role: "status", hidden: true }), go = btn(L("Weiter", "Next"), "primary big", () => next(ok), { hidden: true, "data-nav": 8 });
  const opts = q.a.map((a, k) => h("button", { type: "button", class: "opt", "data-nav": k + 1, on: { click: () => {
    opts.forEach((x, y) => { x.disabled = true; if (y === q.right) x.classList.add("right"); });
    ok = k === q.right; if (!ok) opts[k]!.classList.add("wrong");
    why.textContent = `${ok ? L("Richtig!", "Correct!") : L("Nicht ganz.", "Not quite.")} ${say(q.why)}`; why.hidden = go.hidden = false; go.focus();
  } } }, say(a)));
  body.replaceChildren(h("div", { class: "sheet" }, bar(pct), h("h1", null, say(q.q)), h("div", { class: "opts" }, ...opts), why, go));
}

function openLesson(s: LessonStep): void {
  const l = LESSONS.find(x => x.id === s.lesson)!, o = overlay(say(l.title)), total = l.cards.length + l.quiz.length;
  let right = 0;
  const show = (i: number) => {
    if (i === 0) right = 0;
    if (i < l.cards.length) {
      const c = l.cards[i]!, go = btn(L("Weiter", "Next"), "primary big", () => show(i + 1), { "data-nav": 8 });
      o.body.replaceChildren(h("div", { class: "sheet" }, bar((i / total) * 100), h("div", { class: "lcard" }, h("div", { class: "art", "aria-hidden": "true" }, ...ARTS[c.art].map(([v, col]) => h("i", { vars: { height: `${v}%`, "--c": `var(${col})` } }))), h("h1", null, say(c.title)), h("p", null, say(c.text))), go));
      go.focus();
    } else if (i < total) askQuiz(o.body, (i / total) * 100, l.quiz[i - l.cards.length]!, ok => { if (ok) right++; show(i + 1); });
    else {
      const score = Math.round((right / l.quiz.length) * 100), r = complete(s, s.id, score);
      showResult(o, { score, lines: [L(`${right} von ${l.quiz.length} Fragen richtig`, `${right} of ${l.quiz.length} questions correct`)], tip: r.passed ? L("Jetzt ausprobieren: Das nächste Spiel wartet.", "Now try it out: the next game is waiting.") : L("Lies die Karten noch einmal durch, dann klappt es.", "Read the cards once more and you will get it.") }, r.xp, () => show(0));
    }
  };
  show(0);
}

const shuffled = <X>(v: readonly X[]): X[] => v.map(x => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(x => x[1]);
/** Review am Ende einer Kategorie: kurzer Rückblick, dann Fragen dazu und drei aus früheren Kategorien. Falsches kommt noch einmal. */
function openReview(s: EndStep): void {
  const u = placeOf(s.id).unit, o = overlay(`Review: ${say(u.title)}`), from = reviewLessons(course, u), of = (id: string) => LESSONS.find(l => l.id === id)!;
  const quiz = () => {
    const own = from.own.flatMap(id => of(id).quiz), old = shuffled(from.before.filter(id => P.done.includes(`l:${id}`))).slice(0, 3).map(id => shuffled(of(id).quiz)[0]!);
    const queue = shuffled([...own, ...old]), n = queue.length;
    let right = 0, i = 0;
    const show = () => {
      if (i < queue.length) { const first = i < n; askQuiz(o.body, (i / queue.length) * 100, queue[i]!, ok => { if (ok && first) right++; if (!ok) queue.push(queue[i]!); i++; show(); }); return; }
      const score = Math.round((right / n) * 100), r = complete(s, s.id, score);
      showResult(o, { score, lines: [L(`${right} von ${n} beim ersten Mal richtig`, `${right} of ${n} right first time`)], tip: r.passed ? L("Zum Schluss kommen noch deine schwächsten Übungen dran.", "To finish, you repeat your weakest exercises.") : L("Schau dir den Rückblick noch einmal an und versuch es dann erneut.", "Look at the recap again, then have another go.") }, r.xp, recap);
    };
    show();
  };
  const recap = () => {
    const go = btn(L("Fragen starten", "Start the questions"), "primary big", quiz, { "data-nav": 8 });
    o.body.replaceChildren(h("div", { class: "sheet" }, h("h1", null, L("Das hast du gelernt", "What you have learned")), ...from.own.flatMap(id => of(id).cards).map(c => h("div", { class: "tipbox" }, h("b", null, say(c.title)), h("p", null, say(c.text)))),
      h("ul", { class: "recap" }, ...u.steps.filter((x): x is GameStep => x.kind === "game").map(x => h("li", null, h("span", { class: "grow" }, stepName(x), h("small", null, stepSub(x))), stars(starsFor(P.best[x.id] ?? 0))))), go));
    go.focus({ preventScroll: true }); o.body.scrollTop = 0;
  };
  recap();
}

/** Wiederholung: die zwei schwächsten Übungen der Kategorie, danach ist die Kategorie fertig. */
function openRepeat(s: EndStep): void {
  const { unit: u, stage: st } = placeOf(s.id), picks = weakest(u, P.best), was = picks.map(p => P.best[p.id] ?? 0), got: number[] = [];
  const play = (i: number) => openGame(game(picks[i]!.game), picks[i]!.level, picks[i]!, { label: L(`Wiederholung ${i + 1} von ${picks.length}`, `Repetition ${i + 1} of ${picks.length}`), then: score => {
    got[i] = score;
    if (i + 1 < picks.length) { play(i + 1); return; }
    const avg = Math.round(got.reduce((a, b) => a + b, 0) / got.length), r = complete(s, s.id, avg), last = course.stages[st - 1]!.units.filter(x => !x.cdj).at(-1) === u;
    showResult(overlay(L("Kategorie geschafft", "Category complete")), { score: avg, lines: picks.map((p, k) => `${stepName(p)}: ${was[k]} → ${got[k]}`), tip: last ? L(`Du hast die Stufe „${say(course.stages[st - 1]!.title)}“ geschafft!`, `You have completed the “${say(course.stages[st - 1]!.title)}” stage!`) : L(`„${say(u.title)}“ ist fertig. Weiter geht es mit der nächsten Kategorie.`, `“${say(u.title)}” is done. On to the next category.`) }, r.xp, () => openRepeat(s));
  } });
  const o = overlay(L(`Wiederholung: ${say(u.title)}`, `Repetition: ${say(u.title)}`)), go = btn(L("Los geht’s", "Let’s go"), "primary big", () => play(0), { "data-nav": 8 });
  o.body.replaceChildren(h("div", { class: "sheet" }, h("h1", null, L("Noch einmal, aber besser", "Once more, but better")), h("p", { class: "lead" }, L("Das sind deine schwächsten Übungen in dieser Kategorie. Spiel sie noch einmal, dann ist die Kategorie fertig.", "These are your weakest exercises in this category. Play them again to complete it.")),
    h("ul", { class: "recap" }, ...picks.map((p, i) => h("li", null, icon(p.game), h("span", { class: "grow" }, stepName(p), h("small", null, stepSub(p))), h("b", null, was[i]), stars(starsFor(was[i]!))))), go));
  go.focus();
}

type Over = OverBox;
/** Gleichmäßig, aber versetzt: Das eigene Timing als Nullpunkt übernehmen. */
function fitBox(ms: number, kind: InputKind): HTMLElement {
  const n = Math.abs(ms), box = h("div", { class: "tipbox fit" }), what = { key: L("Tastatur und Bildschirm", "keyboard and screen"), pad: "Pads", clap: L("Klatschen", "clapping") }[kind];
  box.append(h("p", null, ms < 0 ? L(`Du warst gleichmäßig ${n} ms zu früh. Fühlst du dich im Takt? Dann liegt es am Gerät, und Link-Suite Academy stellt sich auf dich ein.`, `You were steadily ${n} ms early. Does it feel on the beat to you? Then it is the device, and Link-Suite Academy adjusts to you.`)
    : L(`Du warst gleichmäßig ${n} ms zu spät. Fühlst du dich im Takt? Dann liegt es am Gerät, und Link-Suite Academy stellt sich auf dich ein.`, `You were steadily ${n} ms late. Does it feel on the beat to you? Then it is the device, and Link-Suite Academy adjusts to you.`)),
  btn(L("Auf mein Timing einstellen", "Adjust to my timing"), "", () => { setDelay(S, kind, delayOf(S, kind) + ms); save(); box.replaceChildren(h("p", { role: "status" }, L(`Eingestellt für ${what}. Gilt ab dem nächsten Spiel.`, `Adjusted for ${what}. Applies from the next game.`))); }, { "data-nav": 4 }));
  return box;
}
const delays = (): string => [`${S.offsetMs} ms ${L("Tasten", "keys")}`, `${S.padOffsetMs} ms Pads`, ...(S.micCalibrated ? [`${S.micOffsetMs} ms ${L("Klatschen", "clapping")}`] : [])].join(", ");

/** `then`: womit „Weiter“ weitergeht; ohne Angabe mit dem nächsten Schritt im Lernweg, null = kein Weiter. */
function showResult(o: Over, r: Result, xp: number, again: () => void, then?: (() => void) | null, kind: InputKind = "key", label = L("Weiter", "Continue")): void {
  const n = starsFor(r.score), ok = r.score >= PASS, nx = nextIn(), cont = then === undefined ? nx && (() => { tab = "path"; startStep(nx.step); }) : then;
  const go = cont && ok ? btn(label, "primary big", cont, { "data-nav": 8 }) : null, rep = btn(L("Noch einmal", "Try again"), `big${go ? "" : " primary"}`, again, { "data-nav": go ? 1 : 8 });
  const off = r.fit ? steadyShift(r.fit) : 0, tip = r.tip;
  navPause();
  o.body.replaceChildren(h("div", { class: "sheet center result" }, h("h1", null, ok ? (n === 3 ? L("Stark!", "Excellent!") : L("Geschafft!", "Done!")) : L("Fast. Noch einmal?", "Almost. Try again?")), stars(n), h("div", { class: "bignum", "aria-label": L(`${r.score} von 100 Punkten`, `${r.score} of 100 points`) }, r.score), h("small", { class: "muted" }, ok ? L("von 100 Punkten", "out of 100 points") : L(`von 100 Punkten, ab ${PASS} geschafft`, `out of 100 points, ${PASS} to pass`)), h("span", { class: "pill strong xp" }, `+${xp} XP`),
    h("ul", null, ...r.lines.map(x => h("li", null, x))), off ? fitBox(off, kind) : tip && h("div", { class: "tipbox" }, tip), h("div", { class: "row" }, rep, go, btn(L("Schließen", "Close"), "ghost big", o.close)), go && then === undefined && nx ? h("small", { class: "muted" }, L("Als Nächstes: ", "Up next: ") + stepName(nx.step)) : null));
  // Kurz warten, sonst löst ein letzter Tipp mit der Leertaste gleich den Knopf aus.
  setTimeout(() => (go ?? rep).focus(), 700);
}

/** Warum ein Spiel gerade nicht mit dem CDJ geht; leer = geht. Dann springt der eingebaute Beat ein. */
const canLive = (g: GameDef): string => {
  if (g.live === "no") return L("Dieses Spiel nutzt immer Musik aus Link-Suite Academy.", "This game always uses music from Link-Suite Academy.");
  const n = live.playing().length;
  if (!n) return L("Kein CDJ läuft gerade.", "No CDJ is running right now.");
  if (g.live === "two" && n < 2) return L("Dafür müssten zwei Player laufen.", "This would need two players running.");
  if (g.live === "phrase" && !live.hasPhrases) return L("Phrasen kommen nur über LJ Link und nur bei Songs mit Phrasenanalyse.", "Phrases only come via LJ Link and only for songs with phrase analysis.");
  return "";
};
/** Song für Deck B: ein anderes Genre, erzeugt im Tempo von A (für Beatmatch 1,5 bis 4 % daneben). */
function deckB(a: Song, tune: boolean): string {
  const bpm = a.info.bpm, base = a.info.id.split("@")[0]!, near = (d: SongDef) => (bpm >= d.range[0] && bpm <= d.range[1] ? 0 : Math.min(Math.abs(bpm - d.range[0]), Math.abs(bpm - d.range[1])));
  const d = SONGS.filter(x => x.id !== base).sort((x, y) => near(x) - near(y) || Number(x.id === BASIC) - Number(y.id === BASIC) || Math.abs(x.bpm - bpm) - Math.abs(y.bpm - bpm))[0]!;
  return `${d.id}@${(bpm * (tune ? 1 + (Math.random() < 0.5 ? -1 : 1) * (0.015 + Math.random() * 0.025) : 1)).toFixed(2)}`;
}
/** Deck B zu einem Übungssong: ein anderer Song in ähnlichem Tempo, wenn es einen gibt, sonst ein Beat. */
async function partner(e: Engine, a: Song, tune: boolean, rec: boolean): Promise<Song> {
  const all = rec ? mixable(a.info.id, a.info.bpm, TRACKS) : [], t = all[Math.floor(Math.random() * all.length)], b = t && await e.load(t.id);
  if (!b) return await e.load(deckB(a, tune)) ?? a;
  return tune ? e.retune(b, a.info.bpm * (1 + (Math.random() < 0.5 ? -1 : 1) * (0.015 + Math.random() * 0.025))) : b;
}
const pulseBpm = new Map<string, number>();                    // gemerktes Tempo je Spiel und Level

/** `seq`: Teil einer Wiederholung; `then` bekommt die Punkte, sobald die Übung geschafft ist. */
function openGame(g: GameDef, level: Level, step: GameStep | null, seq?: { label: string; then: (score: number) => void }): void {
  const goalOf = () => (lv === 3 && g.goal3) || g.goal;
  const title = () => `${seq ? `${seq.label}: ` : step ? `${say(placeOf(step.id).unit.title)}: ` : ""}${said(g, g.name)}`;
  const o = overlay(title()), song0 = !g.pulse && !g.self;
  let lv = level, stopGame = () => {};
  /** Vorschlag: im Lernweg wie dort gezeigt, beim freien Üben mit Song, außer beim Klatschen übers Mikrofon. */
  const preset = (): Source => ((step ? withSong(step) : S.music === "songs" || (S.music === "mix" && !clapsIn(g))) ? "songs" : "demo");
  let want: Source | null = step?.live ? "live" : source === "own" || source === "live" || !step ? source : null, src: Source = "demo", track = step?.track ?? songId, heard = "";
  const songs = () => tracksFor(g.id, lv, TRACKS);
  o.onClose(() => stopGame());
  const tempo = (label: string, lo: number, hi: number, val: number, set: (v: number) => void) => {
    const out = h("b", { class: "mono" }, `${Math.round(val)} BPM`), sl = h("input", { type: "range", class: "tempo", min: String(lo), max: String(hi), value: String(Math.round(val)), "aria-label": label, on: { input: () => { out.textContent = `${sl.value} BPM`; set(Number(sl.value)); } } });
    return h("div", { class: "row" }, h("span", null, label), sl, out);
  };
  const intro = (err = "") => {
    stopGame(); stopGame = () => {}; o.rename(title()); o.playing();
    const byMic = clapsIn(g);
    src = want ?? preset();
    if (!step?.live && ((src === "own" && !g.own) || (src === "live" && (g.live === "no" || !S.cdjDrive)) || (!song0 && (src === "own" || src === "live")))) src = preset();
    const list = songs(); if (src === "songs" && !list.length) src = "demo";
    const pool = rows.filter(r => !g.phrases || r.phrases), cur = pool.find(r => r.id === ownId) ?? null, def = SONGS.find(d => d.id === demoId) ?? SONGS[0]!;
    const why = song0 && src === "own" && !pool.length ? L("Lies zuerst deine Musik unter „Musik“ ein.", "Scan your music under “Music” first.") : "", gone = song0 && src === "live" ? canLive(g) : "";
    const go = btn(L("Los geht’s", "Let’s go"), "primary big", () => void begin(), { disabled: !!why, "data-nav": 8 });
    const seg = (k: Source, t: string, on: boolean) => on && h("button", { type: "button", class: k === src ? "on" : "", "aria-pressed": String(k === src), "data-src": k, on: { click: () => { want = k; if (k === "own" || k === "live") source = k; else if (step) source = null; else source = k; intro(); } } }, t);
    const chosen = list.find(t => t.id === track);
    const pick = src === "songs" ? [h("label", { class: "row" }, h("span", null, "Song"), h("select", { "data-song": "", on: { change: (e: Event) => { track = (e.target as HTMLSelectElement).value || null; if (!step) songId = track; intro(); } } }, h("option", { value: "", selected: !chosen }, L("Zufällig", "Random")), ...list.map(t => h("option", { value: t.id, selected: t === chosen }, `${t.title} – ${say(t.genre)}`)))),
        // Beim BPM-Jäger wäre die Tempo-Anzeige die Lösung.
        chosen && g.id !== "bpm" ? h("small", { class: "muted" }, L(`Festes Tempo: ${chosen.bpm} BPM`, `Fixed tempo: ${chosen.bpm} BPM`)) : null]
      : src === "demo" && step ? [h("div", { class: "row" }, icon("music"), h("b", null, beatSub(step)))]
      : src === "demo" && song0 ? [h("label", { class: "row" }, h("span", null, "Genre"), h("select", { on: { change: (e: Event) => { demoId = (e.target as HTMLSelectElement).value; demoBpm = null; intro(); } } }, ...SONGS.map(d => h("option", { value: d.id, selected: d === def }, d.id === BASIC ? say(d.genre) : `${say(d.genre)} – ${d.title}`)))),
        g.id === "bpm" ? null : tempo("Tempo", def.range[0], def.range[1], demoBpm ?? def.bpm, v => { demoBpm = v; })]
      : src === "own" && pool.length ? [h("div", { class: "row" }, h("span", { class: "grow" }, cur ? `${cur.artist ? cur.artist + " – " : ""}${cur.title}` : L("Zufälliger Song", "Random song")), btn(L("Anderer Song", "Another song"), "", () => { ownId = pool[Math.floor(Math.random() * pool.length)]!.id; intro(); }))]
      : src === "live" ? [h("div", { class: `note${gone ? " warn" : ""}` }, gone ? `${gone} ${L("Du übst solange mit dem einfachen Beat.", "You will practise with the basic beat for now.")}` : L("Der Ton kommt aus deiner Anlage.", "The sound comes from your speakers."))] : [];
    const pt = g.pulse?.[lv - 1], pk = `${g.id}:${lv}`;
    const micSw = g.mic && !g.claps ? h("input", { type: "checkbox", class: "sw", checked: S.mic, on: { change: async () => { S.mic = micSw!.checked; if (S.mic) { const ok = await mic.start(); mic.stop(); S.mic = ok; save(); if (closeOver === o.close) intro(ok ? "" : MIC_ERR()); } else { save(); intro(); } } } }) : null;
    const by = async (v: "mic" | "tap") => { S.clapBy = v; let ok = true; if (v === "mic") { ok = await mic.start(); mic.stop(); if (!ok) S.clapBy = "tap"; } save(); if (closeOver === o.close) intro(ok ? "" : MIC_ERR()); };
    const micRow = g.mic && h("div", { class: "stack micbox" }, micSw ? h("label", { class: "row" }, micSw, icon("mic"), h("span", null, L("Klatschen übers Mikrofon", "Clap via microphone")))
      : h("div", { class: "row" }, h("span", null, L("Eingabe", "Input")), h("div", { class: "seg", "data-by": byMic ? "mic" : "tap" }, h("button", { type: "button", class: byMic ? "on" : "", "aria-pressed": String(byMic), on: { click: () => void by("mic") } }, L("Klatschen (Mikrofon)", "Clap (microphone)")), h("button", { type: "button", class: byMic ? "" : "on", "aria-pressed": String(!byMic), on: { click: () => void by("tap") } }, L("Drücken (Taste, Pad, Bildschirm)", "Press (key, pad, screen)")))),
      byMic && h("small", { class: "muted" }, src !== "demo" ? L("Nimm Kopfhörer, sonst hört das Mikrofon auch die Musik.", "Use headphones, otherwise the microphone hears the music too.") : L("Der Beat spielt jetzt ohne Snare und Hi-Hats, damit nur dein Klatschen zählt. Mit Kopfhörern geht es am besten.", "The beat now plays without snare and hi-hats so only your claps count. Headphones work best.")),
      byMic && !S.micCalibrated && h("div", { class: "row" }, h("small", { class: "grow" }, L("Die Verzögerung deines Mikrofons ist noch nicht gemessen.", "The delay of your microphone has not been measured yet.")), btn(L("Verzögerung messen", "Measure the delay"), "", () => setup(() => openGame(g, lv, step, seq), "delay", true))));
    o.body.replaceChildren(h("div", { class: "sheet" }, h("div", { class: "row" }, h("div", { class: "bigicon", vars: { "--c": `var(${g.color})` } }, icon(g.id)), h("div", { class: "grow" }, step?.real && src === "songs" && h("span", { class: "pill strong realtag" }, icon("music"), L("Und jetzt am ganzen Song", "And now on a full song")), h("h1", null, said(g, g.name), step && h("span", { class: "pill strong lvl" }, `Level ${lv}`)), h("p", { class: "lead" }, said(g, goalOf())))),
      h("ol", null, ...g.how.filter(x => !x.at || x.at.includes(lv)).map(x => h("li", null, said(g, x)))), h("div", { class: "ways", role: "group", "aria-label": L("Bedienung", "Controls") }, ...(g.claps && byMic ? [h("div", null, icon("mic"), h("b", null, L("Klatschen", "Clapping")), h("span", null, L("Klatsch in die Hände, das Mikrofon hört mit", "Clap your hands, the microphone listens")))] : ([["keyboard", L("Tastatur", "Keyboard"), g.keys.key], ["touch", L("Bildschirm", "Screen"), g.keys.screen], ["pads", "MIDI", g.keys.midi]] as const).map(([ic, t, x]) => h("div", null, icon(ic), h("b", null, t), h("span", null, say(x)))))),
      h("div", { class: "srcbox" }, step ? null : h("div", { class: "row" }, h("span", null, "Level"), h("div", { class: "seg" }, ...([1, 2, 3] as Level[]).map(n => h("button", { type: "button", class: n === lv ? "on" : "", on: { click: () => { lv = n; intro(); } } }, n)))),
        !step?.live && (list.length || (song0 && (g.own || (S.cdjDrive && g.live !== "no")))) ? h("div", { class: "row" }, h("span", null, L("Musik", "Music")), h("div", { class: "seg" }, seg("demo", song0 ? L("Standard-Beat", "Standard beat") : L("Nur Klick", "Click only"), true), seg("songs", "Songs", !!list.length), seg("own", L("Eigene Musik", "Your music"), song0 && g.own), seg("live", "CDJ-Drive", song0 && S.cdjDrive && g.live !== "no"))) : null,
        ...(song0 || src === "songs" || (pt && step) ? pick : []), pt && !step && src === "demo" ? tempo("Tempo", pt[0], pt[2], pulseBpm.get(pk) ?? pt[1], v => { pulseBpm.set(pk, v); }) : null, micRow,
        !list.length && !g.self && TRACKS.length && step && S.music === "songs" ? h("small", { class: "muted" }, L("Hier zählt nur der Klick, deshalb läuft kein Song.", "Only the click matters here, so no song is playing.")) : null,
        g.self ? h("span", { class: "muted" }, L("Die Beats erzeugt Link-Suite Academy selbst.", "Link-Suite Academy generates the beats itself.")) : null, why && h("div", { class: "note warn" }, why), err && h("div", { class: "note err", role: "alert" }, err)),
      (g.id === "light" || g.id === "mix") && !calm() && h("div", { class: "note warn" }, L("Dieses Spiel zeigt Blitze und schnelle Lichtwechsel. Sie können bei lichtempfindlichen Menschen Anfälle auslösen. „Ruhiges Licht“ in den Einstellungen schaltet die Blitze ab.", "This game shows flashes and fast light changes. They can trigger seizures in photosensitive people. “Calm light” in the settings turns the flashes off.")), go));
    if (song0 && src === "live") { const t = setInterval(() => { if (canLive(g) !== gone) intro(); }, 1000); stopGame = () => clearInterval(t); }
    if (!why) go.focus({ preventScroll: true });
  };
  const begin = async () => {
    stopGame(); stopGame = () => {};
    const e = eng(), viaCdj = song0 && src === "live" && !canLive(g), useMic = clapsIn(g);
    o.body.replaceChildren(h("p", { class: "lead" }, L("Einen Moment …", "One moment …")));
    await e.ready();
    if (useMic && !await mic.start()) { if (g.claps) S.clapBy = "tap"; else S.mic = false; save(); if (closeOver === o.close) intro(MIC_ERR()); return; }
    const pool = rows.filter(r => !g.phrases || r.phrases), soft = useMic ? ":soft" : "";
    // „Zufällig“ nimmt nie zweimal hintereinander denselben Song.
    const list = songs(), rest = list.filter(t => t.id !== heard), rec = src === "songs" ? list.find(t => t.id === track) ?? rest[Math.floor(Math.random() * rest.length)] ?? list[0] : undefined;
    if (rec) heard = rec.id;
    const beat = step ? `${step.song ?? BASIC}${step.bpm && step.song ? `@${step.bpm}` : ""}` : `${SONGS.some(d => d.id === demoId) ? demoId : BASIC}${demoBpm && g.id !== "bpm" ? `@${demoBpm}` : ""}`;
    let id = src === "live" ? BASIC + soft : rec ? rec.id : beat + soft;
    if (song0 && src === "own") { ownId = pool.some(r => r.id === ownId) ? ownId : pool[Math.floor(Math.random() * pool.length)]?.id ?? null; id = ownId ?? id; }
    const song = await e.load(song0 || rec ? id : BASIC);
    if (!song || song.info.grid.length < 64) { mic.stop(); if (closeOver === o.close) intro(L("Dieser Song lässt sich nicht abspielen (z. B. ALAC oder beschädigt). Nimm einen anderen.", "This song cannot be played (e.g. ALAC or damaged). Pick another one.")); return; }
    const songB = g.two && !viaCdj ? await partner(e, song, g.two === "off", !!rec) : song;
    if (closeOver !== o.close) { mic.stop(); return; }          // inzwischen geschlossen
    if (viaCdj && canLive(g)) { mic.stop(); intro(); return; }
    run(song, songB, viaCdj, useMic, !!rec);
  };
  const run = (song: Song, songB: Song, viaCdj: boolean, useMic: boolean, music: boolean) => {
    const off: (() => void)[] = [], frames: ((t: number) => void)[] = [], timers = new Set<number>(), root = h("div", { class: "sheet-game" });
    let alive = true;
    const used = { pad: 0, clap: 0 };
    const stop = () => { if (!alive) return; alive = false; o.playing(); off.forEach(f => f()); timers.forEach(clearTimeout); eng().stopAll(); mic.stop(); };
    stopGame = stop;
    const env: Env = {
      root: root as HTMLElement, level: lv, eng: eng(), midi, calm: calm(), song, songB, music: music && !song0, live: viaCdj ? live : null, offset: S.offsetMs, mic: useMic, bpm: music && !song0 ? song.info.bpm : step?.bpm ?? pulseBpm.get(`${g.id}:${lv}`) ?? g.pulse?.[lv - 1]?.[1] ?? 100,
      frame: cb => { frames.push(cb); },
      press: cb => {
        const kd = (e: KeyboardEvent) => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !alive) return; if (e.code === "Space" || e.code === "Enter") { if (e.target instanceof HTMLButtonElement && e.target.matches(".btn")) return; e.preventDefault(); } cb({ code: e.code, pad: 0, t: e.timeStamp }); };
        if (!(g.claps && useMic)) { window.addEventListener("keydown", kd); off.push(() => window.removeEventListener("keydown", kd), midi.onPad((pad, t) => { if (!alive) return; used.pad++; cb({ code: `pad${pad}`, pad, t: t - S.padOffsetMs + S.offsetMs } satisfies Press); })); }
        // Klatscher: Verzögerung des Mikrofons abziehen; den persönlichen Versatz zieht das Spiel selbst wieder ab.
        if (useMic) off.push(mic.onClap(t => { if (!alive) return; used.clap++; cb({ code: "clap", pad: 0, t: t - S.micOffsetMs + S.offsetMs }); }));
      },
      after: (ms, cb) => { const t = window.setTimeout(() => { timers.delete(t); if (alive) cb(); }, ms); timers.add(t); },
      clean: cb => { off.push(cb); },
      finish: r => { if (!alive) return; stop(); // Ein CDJ-Schritt zählt nur, wenn wirklich ein Player lief.
        const score = clamp(r.score, 0, 100), free = `${g.id}:${lv}`, c = complete(step?.live && !viaCdj ? null : step, step?.id ?? free, score);
        if (step) { P.best[free] = Math.max(P.best[free] ?? 0, score); save(); }                                    // Sterne auch unter „Üben“
        showResult(o, { ...r, fit: viaCdj || src === "own" ? undefined : r.fit, tip: score >= 93 ? L("Das sitzt. Hier gibt es nichts mehr zu verbessern.", "Nailed it. Nothing left to improve here.") : r.tip }, c.xp, () => intro(), seq ? () => seq.then(score) : step ? undefined : lv < 3 ? () => { lv = (lv + 1) as Level; intro(); } : null, used.clap > 4 ? "clap" : used.pad > 4 ? "pad" : "key", step || seq ? undefined : L("Nächstes Level", "Next level")); },
      abort: m => { if (!alive) return; stop(); queueMicrotask(() => intro(m)); },
    };
    o.body.replaceChildren(root);
    const way = (ic: string, t: string) => h("span", null, icon(ic), t);
    o.playing({ goal: `Level ${lv} · ${said(g, goalOf())}`, again: () => { stop(); void begin(); }, foot: g.claps && useMic ? [way("mic", L("In die Hände klatschen", "Clap your hands"))] : [...(useMic ? [way("mic", L("Klatschen", "Clap"))] : []), way("keyboard", say(g.keys.key)), way("touch", say(g.keys.screen)), ...(midi.name ? [way("pads", say(g.keys.midi))] : [])] });
    (document.activeElement as HTMLElement | null)?.blur();
    const loop = () => { if (!alive) return; const t = performance.now(); for (const f of frames) if (alive) f(t); requestAnimationFrame(loop); };
    dispatchEvent(new CustomEvent("academy-game", { detail: { env, id: g.id } })); // Probeläufe (scripts/level.mjs) spielen hierüber mit
    g.run(env);
    requestAnimationFrame(loop);
  };
  intro();
}

/** Ohne Mikrofon: 16 Klicks mittippen, der mittlere Versatz wird künftig abgezogen. */
function calibrate(then: () => void): void {
  const o = overlay(L("Selbst mittippen", "Tap along")), n = 20, len = 0.55, errs: number[] = []; navPause();
  let raf = 0, t0 = 0, pads = 0;
  const nodes: AudioBufferSourceNode[] = [];
  o.onClose(() => { cancelAnimationFrame(raf); nodes.forEach(x => { try { x.stop(); } catch { /* fertig */ } }); window.removeEventListener("keydown", kd); offPad(); setTimeout(() => { if (!closeOver) then(); }); });
  const onTap = (t: number) => { if (!t0) return; const x = (eng().heard(t) - t0) / len, k = Math.round(x); if (k >= 4 && k < n) { errs.push((x - k) * len * 1000); count.textContent = `${errs.length}/16`; } };
  const kd = (e: KeyboardEvent) => { if (t0 && e.code === "Space" && !e.repeat) { e.preventDefault(); onTap(e.timeStamp); } };
  const offPad = midi.onPad((_p, t) => { if (t0) pads++; onTap(t); }), count = h("div", { class: "bignum" }, "0/16");
  window.addEventListener("keydown", kd);
  const pad = h("button", { type: "button", class: "tap-pad small", tabindex: "-1", on: { pointerdown: (e: PointerEvent) => { e.preventDefault(); onTap(e.timeStamp); } } }, h("b", null, L("Tipp!", "Tap!")));
  const go = btn(L("Starten", "Start"), "primary big", async () => {
    const e = eng(); await e.ready();
    if (closeOver !== o.close) return;
    errs.length = 0; pads = 0; go.hidden = true; go.blur();
    t0 = e.ctx.currentTime + 0.4;
    for (let i = 0; i < n; i++) nodes.push(e.oneShot(e.click, t0 + i * len, i % 4 ? 0.7 : 1));
    const tick = () => {
      if (e.ctx.currentTime < t0 + n * len + 0.4) { raf = requestAnimationFrame(tick); return; }
      t0 = 0;
      const m = median(errs), spread = median(errs.map(x => Math.abs(x - m)));
      if (errs.length < 10 || spread > 45) { text.textContent = L("Das war noch zu ungleichmäßig. Hör erst vier Klicks zu und mach dann mit.", "That was too uneven. Listen to four clicks first, then join in."); go.hidden = false; return; }
      const off = Math.round(m);
      setDelay(S, pads > errs.length / 2 ? "pad" : "key", m, true);
      save();
      text.textContent = L(`Fertig: ${off} ms Versatz werden ab jetzt abgezogen.`, `Done: an offset of ${off} ms is now subtracted.`);
      navPause(); pad.remove(); o.body.querySelector(".sheet")!.append(btn(L("Fertig", "Done"), "primary big", o.close, { "data-nav": 8 }));
    };
    tick();
  }, { "data-nav": 8 });
  const text = h("p", { class: "lead", role: "status" }, L("Du hörst 20 Klicks. Tipp ab dem fünften genau mit: Leertaste, Maus oder Pad, so wie du auch spielen willst.", "You will hear 20 clicks. Tap along from the fifth: space bar, mouse or pad, the way you want to play."));
  o.body.replaceChildren(h("div", { class: "sheet center" }, text, count, pad, go));
  go.focus();
}

const midiSeen = () => { document.body.classList.toggle("has-midi", !!midi.name); start.refresh(); };
live.changed = () => refresh(); midi.changed = () => { midiSeen(); refresh(); };
// Die Tonuhr in jedem Bild abgleichen: Sonst hängt der Zusammenhang mit Tastendrücken nach dem Start bis zu 30 ms daneben.
const tickLoop = () => { if (engine?.ctx.state === "running") engine.heard(performance.now()); for (const f of tickers) f(); requestAnimationFrame(tickLoop); };
void midi.open().then(midiSeen);
render();
if (S.showStart) start.show();
void start.intro();
requestAnimationFrame(tickLoop);
if (demo) { S.cdjDrive = true; void bridge.live("demo"); } else if (S.cdjDrive) void bridge.live("start");
