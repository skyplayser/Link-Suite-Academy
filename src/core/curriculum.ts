// Lernweg: ein Kurs hat drei Stufen (Anfänger, Fortgeschrittener, Profi), jede Stufe zehn Kategorien, jede Kategorie zehn Level
// dann „Und jetzt am echten Beat“ mit einem aufgenommenen Song, am Ende Review und Wiederholung. Weitere Kurse neben „Beats“ sind weitere Einträge in COURSES. EPL-2.0, Link-Suite.
import { T, type Txt } from "./i18n";
import { altSong } from "./tracks";
import type { Level } from "./timing";

export type GameId = "tap" | "silence" | "one" | "bpm" | "faster" | "match" | "phrase" | "drop" | "bass" | "light" | "pads" | "fade" | "clap" | "echo" | "split" | "fit" | "poly" | "mix" | "which" | "wave" | "next" | "parts" | "sort" | "count";
export type LessonStep = { id: string; kind: "lesson"; lesson: string };
/** song und bpm geben Genre und Tempo vor; ohne sie wählt der Benutzer. */
export type GameStep = { id: string; kind: "game"; game: GameId; level: Level; song?: string; bpm?: number; live?: boolean;
  /** Abschluss der Kategorie: „Und jetzt am echten Beat“ mit einem aufgenommenen Song. */
  real?: boolean };
/** review: Fragen zur Kategorie und zu früheren; repeat: die schwächsten Übungen noch einmal. */
export type EndStep = { id: string; kind: "review" } | { id: string; kind: "repeat" };
export type Step = LessonStep | GameStep | EndStep;
/** Eine Kategorie. cdj: nur sichtbar, wenn CDJ-Drive eingeschaltet ist; zählt nicht zum Fortschritt. */
export interface Unit { id: string; title: Txt; sub: Txt; color: string; cdj?: boolean; steps: Step[] }
export interface Stage { title: Txt; sub: Txt; units: Unit[] }
export interface Course { id: string; title: Txt; sub: Txt; stages: Stage[] }

/** Spiele, die nur einen Puls brauchen: Tempobereich [von, Vorschlag, bis] je Level. */
export const PULSE: Partial<Record<GameId, readonly (readonly [number, number, number])[]>> = {
  fade: [[70, 100, 130], [70, 100, 140], [60, 90, 140]], echo: [[60, 90, 120], [60, 90, 120], [55, 80, 110]], split: [[50, 80, 110], [50, 72, 95], [45, 60, 80]],
  fit: [[80, 110, 140], [70, 100, 140], [60, 90, 140]], poly: [[45, 70, 110], [50, 80, 120], [60, 100, 140]], sort: [[70, 95, 130], [70, 95, 130], [70, 90, 120]],
};

/** Aufgenommene Songs (tha, thb = Tech-House, poa, pob, poc = Pop, lia, lib = House, hi = Hip-Hop, dk = Techno, gl = Dance-Pop) haben ihr festes Tempo.
 *  Klar gebaut und zuerst dran: dk, hi, lia, lib, tha; danach poa, poc; zuletzt thb, pob, gl mit ungeraden Längen und Pausen. */
const SONG = { b: "demo:basic", hh: "demo:hinterhof", rg: "demo:hafenfest", pp: "demo:lampenfieber", ho: "demo:kesselhaus", te: "demo:nebelmaschine", tr: "demo:sonnenaufgang", db: "demo:tunnelblick",
  tha: "song:fader1", thb: "song:fader2", poa: "song:champion1", pob: "song:champion2", poc: "song:champion3", lia: "song:lights1", lib: "song:lights2", hi: "song:bars1", dk: "song:dark1", gl: "song:glitter1" } as const;
const COLORS = ["--sA", "--sB", "--sC", "--sD", "--sE"];
let stageNo = 0, unitNo = 0;
/** „Und jetzt am echten Beat“: Abschluss je Kategorie, nach Stufen. */
const REAL = [
  ["tap1 tha", "one1 lia", "bpm1 lib", "silence1 dk", "clap2 lib", "clap2 tha", "parts1 dk", "which1 hi", "light1 lia", "count1 dk"],
  ["tap2 dk", "silence2 dk", "clap3 lia", "one2 poc", "tap2 gl", "count2 tha", "bpm2 poc", "next2 dk", "parts2 lia", "light2 lia"],
  ["mix1 poa", "light3 dk", "silence3 gl", "clap3 lib", "tap3 gl", "bpm3 gl", "count3 pob", "parts3 gl", "mix3 pob", "mix3 gl"],
];
/** Kategorie aus Kurzschrift: „tap1 ho124“ = Beat-Tipper, Level 1, House mit 124 BPM; „fade2 90“ = nur ein Puls mit 90 BPM. */
function unit(de: string, en: string, subDe: string, subEn: string, lesson: string, games: string): Unit {
  const id = `s${stageNo}k${++unitNo}`;
  const real = REAL[stageNo - 1]![unitNo - 1]!;
  const steps: Step[] = [{ id: `l:${lesson}`, kind: "lesson", lesson }, ...[...games.split(","), real].map((x, i, all): Step => {
    const m = /^([a-z]+)([123])(?: ([a-z]*)(\d+)?)?$/.exec(x.trim());
    if (!m) throw new Error(`Lernweg: ${x}`);
    const song = m[3] ? SONG[m[3] as keyof typeof SONG] : undefined;
    const last = i === all.length - 1;
    return { id: last ? `${id}:song` : `${id}:${i + 2}`, kind: "game", game: m[1] as GameId, level: Number(m[2]) as Level, ...(last ? { real: true } : {}), ...(song ? { song } : {}), ...(m[4] ? { bpm: Number(m[4]) } : {}) };
  }), { id: `${id}:review`, kind: "review" }, { id: `${id}:repeat`, kind: "repeat" }];
  return { id, title: T(de, en), sub: T(subDe, subEn), color: COLORS[(unitNo - 1) % 5]!, steps };
}
const stage = (title: Txt, sub: Txt, units: () => Unit[]): Stage => { stageNo++; unitNo = 0; return { title, sub, units: units() }; };

/** Lernweg ohne die Songs, deren Datei fehlt: gleiche Übung und gleiche Schrittnummer, nur mit eingebautem Beat. */
export const courseWith = (c: Course, have: ReadonlySet<string>): Course => ({ ...c, stages: c.stages.map(st => ({ ...st, units: st.units.map(u => ({ ...u, steps: u.steps.map((s): Step => {
  if (s.kind !== "game" || !s.song?.startsWith("song:") || have.has(s.song)) return s;
  const { real: _real, ...rest } = s;
  return { ...rest, song: altSong(s.song) };
}) })) })) });

export const COURSES: readonly Course[] = [
  { id: "beats", title: T("Beats", "Beats"), sub: T("Taktgefühl verbessern", "Improve your sense of rhythm"), stages: [
    stage(T("Anfänger", "Beginner"), T("Basics", "Basics"), () => [
      unit("Den Beat fühlen", "Feel the beat", "Mitdrücken und mitklatschen", "Tap and clap along", "beat", "tap1 b100, clap1 b90, tap1 b120, tap1 pp112, clap1 pp108, tap1 ho120, clap1 ho124, tap1 te128, tap1 b140"),
      unit("Takt und Eins", "Bars and the One", "Bis vier zählen und die Eins finden", "Count to four and find the One", "takt", "one1 b100, pads1 b100, one1 pp110, tap1 hh88, one1 ho122, pads1 ho120, clap1 rg96, one1 te128, pads1 te128"),
      unit("Tempo hören", "Hearing tempo", "BPM schätzen, schneller oder langsamer", "Estimate BPM, faster or slower", "tempo", "bpm1 b, faster1, tap1 hh84, bpm1 pp, tap1 te132, faster1, bpm1 ho, tap1 db166, bpm1 te"),
      unit("Ohne Musik weiter", "Carry on without music", "Übungen für die innere Uhr", "Exercises for your inner clock", "train", "silence1 b100, fade1 90, silence1 pp112, fade1 100, fit1 90, silence1 ho122, fade1 115, fit1 105, silence1 te128"),
      unit("Rhythmen nachmachen", "Copying rhythms", "Hören, merken, klatschen", "Listen, remember, clap", "muster", "echo1 80, clap1 hh90, sort1 90, clap2 b100, echo1 92, sort1 105, clap2 pp110, echo1 104, echo1 114"),
      unit("Beats teilen", "Dividing beats", "Achtel spielen, der Puls bleibt", "Play eighths while the pulse stays", "teilen", "split1 65, clap2 b110, split1 75, echo1 95, split1 85, clap2 ho120, split1 95, fit1 115, split1 108"),
      unit("So ist ein Song gebaut", "How a song is built", "Phrasen hören und mitzählen", "Hear and count phrases", "phrase", "phrase1 b120, which1 b120, wave1 b120, phrase1 pp112, parts1 lia, count1 b120, phrase1 ho124, which1 dk, phrase1 tr138"),
      unit("Genres erkennen", "Recognising genres", "Von Hip-Hop bis Drum and Bass", "From hip-hop to drum and bass", "genres", "tap1 hh92, clap2 rg94, one1 poa, tap1 tr138, bpm1 hi, tap1 tha, phrase1 hh90, tap1 db172, one1 lib"),
      unit("Erstes Licht", "First light", "Die passende Szene zum Songteil", "The right scene for each part", "light", "light1 b120, wave1 dk, light1 dk, which1 ho126, light1 ho124, count1 lia, light1 te130, light1 tha, light1 tr138"),
      unit("Bereit für mehr", "Ready for more", "Alles aus der ersten Stufe", "Everything from the first stage", "ueben", "tap2 b115, silence1 tr138, parts1 poa, sort1 118, next1 pp112, echo1 118, phrase1 db174, light1 db174, tap2 te130"),
    ]),
    stage(T("Fortgeschrittener", "Advanced"), T("Komplexe Übungen", "Complex exercises"), () => [
      unit("Genauer werden", "Getting tighter", "Engere Zeitfenster, jedes Tempo", "Tighter timing at any tempo", "timing", "tap2 b110, one2 ho122, tap2 ho124, clap2 ho126, fit2 95, tap2 hh90, one2 te132, tap2 tr140, tap2 db172"),
      unit("Die innere Uhr", "The inner clock", "Längere Stille, seltener Klick", "Longer silence, fewer clicks", "uhr", "silence2 b110, fade2 105, fit2 100, silence2 ho124, fade2 90, silence2 hh92, fit2 125, fade2 78, silence2 te132"),
      unit("Offbeat", "Offbeat", "Genau zwischen die Beats", "Right between the beats", "offbeat", "clap3 b95, split2 65, clap3 pp108, sort2 90, clap3 ho120, split2 75, echo2 95, clap2 te136, clap3 te128"),
      unit("Drei gegen zwei", "Three against two", "Zwei Hände, zwei Rhythmen", "Two hands, two rhythms", "poly", "poly1 55, split2 70, poly1 65, echo2 88, poly1 75, split2 82, poly1 88, poly1 100, poly2 65"),
      unit("Finger an die Pads", "Fingers on the pads", "Pads und Regler zusammen", "Pads and knob together", "pads", "pads1 ho124, pads2 b100, sort2 105, pads2 hh90, pads2 pp112, split2 86, tap2 rg102, pads2 ho124, pads2 te130"),
      unit("CDJ und Mixer", "CDJ and mixer", "Songs auf die Phrase starten", "Start songs on the phrase", "gear", "drop1 b120, bpm2 ho, count2 b120, phrase2 b120, drop1 ho124, wave2 te130, drop1 te130, count2 dk, drop1 tr138"),
      unit("Beatmatching", "Beatmatching", "Tempo angleichen und anschubsen", "Match the tempo and nudge", "match", "match1 b120, faster2, match1 pp112, match1 ho124, bpm2 pp, match1 te130, match1 hh92, match2 b120, match2 ho124"),
      unit("Der Übergang", "The transition", "Bass tauschen auf die Eins", "Swap the bass on the One", "mix", "bass1 b120, phrase2 pp112, bass1 pp112, drop2 b120, bass1 ho124, match2 te130, bass1 te130, bass1 tr138, bass2 ho122"),
      unit("Ein Set aufbauen", "Building a set", "Energie, Tonart, Reihenfolge", "Energy, key, order", "set", "phrase2 ho124, which2 poc, drop2 ho124, next2 poc, bass2 pp112, parts2 hi, phrase2 te132, drop2 te130, bass2 te130"),
      unit("Licht planen", "Planning light", "Eine Phrase vorausdenken", "Think one phrase ahead", "lichtplan", "light2 b120, wave2 lia, light2 poa, next2 ho124, light2 ho124, light2 rg96, count2 lib, light2 te132, light2 db174"),
    ]),
    stage(T("Profi", "Pro"), T("Live-Licht zum Beat mischen", "Mix live light to the beat"), () => [
      unit("Licht von Hand", "Light by hand", "Szene, Dimmer und Blitz führen", "Ride scene, dimmer and flash", "live", "mix1 b120, light2 tr138, mix1 pp112, pads3 b100, mix1 tha, light3 b120, mix1 rg96, mix1 te130, mix1 lia"),
      unit("Blackout und Akzente", "Blackouts and accents", "Dunkelheit gezielt setzen", "Use darkness on purpose", "akzent", "light3 pp112, count3 b120, light3 ho124, pads3 pp112, light3 pob, count3 thb, mix2 b120, light3 tr138, mix2 dk"),
      unit("Metronom im Kopf", "Metronome in your head", "Bis zu 24 Beats Stille", "Up to 24 beats of silence", "kopf", "silence3 b110, fade3 110, fit3 105, silence3 ho124, fade3 92, fit3 82, silence3 hh90, fade3 72, silence3 te134"),
      unit("Groove", "Groove", "Sechzehntel und schwere Muster", "Sixteenths and hard patterns", "groove", "echo3 72, split3 52, sort3 80, echo3 84, split3 60, tap3 ho126, sort3 100, split3 70, clap3 db168"),
      unit("Vier gegen drei", "Four against three", "Die Königsdisziplin der Hände", "The supreme test for two hands", "vierdrei", "poly2 80, poly2 95, split3 64, poly2 112, poly3 62, echo3 90, poly3 76, tap3 te138, poly3 92"),
      unit("Beatmatch nach Gehör", "Beatmatching by ear", "Ohne Anzeige, nur hören", "No display, just listening", "gehoer", "match2 pp112, faster3, match3 b120, bpm3 te, match3 ho124, faster3, match3 te130, bpm3 db, match3 tr138"),
      unit("Schnelle Übergänge", "Quick transitions", "Einstarten ohne Hilfe", "Drop in without help", "quick", "drop3 b120, bass2 tr138, drop3 ho124, phrase3 te132, bass3 ho124, drop3 te132, bass3 te130, phrase3 tr138, drop3 db174"),
      unit("Dein erstes Set", "Your first set", "Alles hintereinander, wie im Club", "One after another, like in a club", "booth", "phrase3 pp112, match3 pp114, parts3 pob, mix2 ho124, drop3 pp116, next3 ho126, bass3 tr138, mix2 te130, light3 db174"),
      unit("Eine Show fahren", "Running a show", "Licht live zu jedem Genre", "Live light for any genre", "show", "mix2 tr138, wave3 gl, mix2 tha, count3 gl, mix3 b120, which3 poc, mix3 poa, light3 hi, mix3 ho124"),
      unit("Meisterprüfung", "Final exam", "Ohne Netz und doppelten Boden", "No safety net", "meister", "tap3 db176, silence3 db172, poly3 112, parts3 db174, match3 db174, next3 tr138, bass3 db174, pads3 db172, mix3 te132"),
      { id: "cdj", title: T("CDJ-Drive", "CDJ Drive"), sub: T("Freiwillig: üben an echten Playern", "Optional: practise on real players"), color: "--dim", cdj: true, steps: [{ id: "l:cdj", kind: "lesson", lesson: "cdj" }, { id: "g:tap:1:live", kind: "game", game: "tap", level: 1, live: true }, { id: "g:match:1:live", kind: "game", game: "match", level: 1, live: true }] },
    ]),
  ] },
];

export const stepsOf = (units: readonly Unit[]): Step[] => units.filter(u => !u.cdj).flatMap(u => u.steps);
/** Innerhalb einer Stufe geht es der Reihe nach; jede Stufe ist von Anfang an offen. CDJ-Schritte sind immer offen. */
export function openSteps(units: readonly Unit[], done: readonly string[], unlockAll: boolean): Set<string> {
  const open = new Set<string>(), d = new Set(done);
  let free = true;
  for (const u of units) for (const s of u.steps) {
    if (unlockAll || u.cdj || free || d.has(s.id)) open.add(s.id);
    if (!u.cdj && !d.has(s.id)) free = false;
  }
  return open;
}
export const nextStep = (units: readonly Unit[], done: readonly string[]): Step | null => { const d = new Set(done); return stepsOf(units).find(s => !d.has(s.id)) ?? null; };

/** Wiederholung: die `n` Übungen der Kategorie mit den wenigsten Punkten; bei Gleichstand die späteren, also schwereren. */
export function weakest(u: Unit, best: Record<string, number>, n = 2): GameStep[] {
  return u.steps.filter((s): s is GameStep => s.kind === "game").map((s, i) => ({ s, i, p: best[s.id] ?? 0 })).sort((a, b) => a.p - b.p || b.i - a.i).slice(0, n).map(x => x.s);
}
/** Review: alle Fragen der eigenen Lektionen, dazu `extra` aus früheren Kategorien derselben oder vorheriger Stufen. */
export function reviewLessons(course: Course, u: Unit): { own: string[]; before: string[] } {
  const ids = (x: Unit) => x.steps.flatMap(s => (s.kind === "lesson" ? [s.lesson] : [])), all = course.stages.flatMap(s => s.units).filter(x => !x.cdj);
  return { own: ids(u), before: all.slice(0, Math.max(0, all.indexOf(u))).flatMap(ids) };
}
