// Aufgenommene Übungssongs: Ein Song braucht nur eine Datei in public/songs/<name>.opus und einen Eintrag hier.
// Die Musik ist mit ElevenLabs Music erzeugt und steht NICHT unter der EPL-2.0, siehe THIRD_PARTY.md. EPL-2.0 gilt nur für diesen Code.
import { T, type Txt } from "./i18n";
import type { Section, SongInfo } from "./song";

export interface TrackDef {
  id: string; title: string; artist: string; genre: Txt; bpm: number;
  /** Erster Beat in Sekunden, am ungefilterten Ton gemessen. */
  offset: number;
  /** Nutzbare Länge in Takten, ohne Nachhall und Ausblenden. */
  bars: number;
  /** Takt, ab dem der Beat durchgehend kräftig läuft (für die Takt-Spiele). */
  groove: number;
  /** Strecken [von, bis) in Takten, auf denen der Beat durchläuft: je Takt am Ton gemessen, einzelne Takte mit Trommelwirbel zählen mit. */
  runs: readonly (readonly [number, number])[];
  /** Ab Takt x liegt der Kick um so viele Sekunden später als das gerade Raster (Eigenheit mancher erzeugter Songs). */
  late?: readonly [number, number];
  /** Pop: Der Drop heißt hier Refrain. */
  pop?: boolean;
  /** Teile: Anfang in Takten, Art. Beliebige Längen. Grenzen gemessen und mit der rekordbox-Phrasenanalyse verglichen, Namen von Hand zugeordnet. „?“ = Name noch nicht gegengehört: wird gezeigt, aber nie abgefragt. */
  parts: readonly (readonly [number, Section, "?"?])[];
}
const TECH = T("Tech-House", "Tech house"), POP = T("Pop mit Gesang", "Pop with vocals"), HOUSE = T("House mit Gesang", "House with vocals"), BY = "ElevenLabs Music";
export const TRACKS: readonly TrackDef[] = [
  { id: "song:fader1", title: "Push The Fader 1", artist: BY, genre: TECH, bpm: 128, offset: 0.002, bars: 61, groove: 24,
    runs: [[0, 18], [24, 42], [48, 61]],
    parts: [[0, "intro"], [8, "verse"], [16, "build"], [24, "drop"], [32, "drop"], [42, "build"], [48, "drop"]] },
  { id: "song:fader2", title: "Push The Fader 2", artist: BY, genre: TECH, bpm: 128, offset: 0.001, bars: 54, groove: 38,
    runs: [[0, 32], [38, 54]],
    parts: [[0, "intro"], [8, "verse"], [16, "build"], [24, "drop"], [32, "build"], [38, "drop"]] },
  { id: "song:champion1", title: "Tobias The Champion 1", artist: BY, genre: POP, bpm: 100, offset: 0.001, bars: 84, groove: 68, pop: true,
    runs: [[0, 16], [20, 40], [44, 56], [68, 84]],
    parts: [[0, "intro"], [8, "verse"], [16, "build"], [20, "drop"], [28, "verse"], [36, "break"], [40, "build"], [44, "drop"], [56, "break"], [64, "build"], [68, "drop"]] },
  { id: "song:champion2", title: "Tobias The Champion 2", artist: BY, genre: POP, bpm: 100, offset: 0.001, bars: 86, groove: 21, pop: true,
    runs: [[0, 16], [21, 41], [46, 57], [75, 86]],
    parts: [[0, "intro"], [8, "verse"], [16, "build"], [21, "drop"], [33, "verse"], [41, "build"], [46, "drop"], [58, "break"], [66, "verse"], [74, "drop"]] },
  { id: "song:champion3", title: "Tobias The Champion 3", artist: BY, genre: POP, bpm: 100, offset: 0.001, bars: 84, groove: 44, pop: true,
    runs: [[0, 12], [20, 40], [44, 60], [68, 84]],
    parts: [[0, "intro"], [12, "verse"], [16, "build"], [20, "break"], [28, "drop"], [36, "verse"], [40, "build"], [44, "break"], [52, "drop"], [60, "break"], [68, "drop"]] },
  { id: "song:lights1", title: "Lights On Four 1", artist: BY, genre: HOUSE, bpm: 120, offset: 0.001, bars: 59, groove: 0,
    runs: [[0, 16], [20, 32], [48, 59]],
    parts: [[0, "intro"], [8, "verse"], [16, "build"], [20, "drop"], [32, "break"], [36, "verse"], [40, "build"], [48, "drop"]] },
  { id: "song:lights2", title: "Lights On Four 2", artist: BY, genre: HOUSE, bpm: 120, offset: 0.001, bars: 58, groove: 0,
    runs: [[0, 16], [20, 32], [46, 58]],
    parts: [[0, "intro"], [8, "verse"], [16, "build"], [20, "drop"], [32, "break"], [36, "verse"], [44, "build"], [46, "drop"]] },
  { id: "song:bars1", title: "Count The Bars", artist: BY, genre: T("Hip-Hop mit Rap", "Hip-hop with rap"), bpm: 90, offset: 0.001, bars: 79, groove: 8, pop: true,
    runs: [[0, 23], [28, 44], [64, 79]],
    parts: [[0, "intro"], [8, "verse"], [24, "build"], [28, "drop"], [36, "verse"], [44, "build"], [48, "drop"], [56, "break"], [60, "build"], [64, "drop"], [72, "outro"]] },
  { id: "song:dark1", title: "Hold The Dark", artist: BY, genre: T("Techno", "Techno"), bpm: 135, offset: 0.001, bars: 110, groove: 8, late: [88, 0.012],
    runs: [[0, 56], [88, 104]],
    parts: [[0, "intro"], [16, "verse"], [32, "build"], [40, "drop"], [56, "break"], [72, "build"], [88, "drop"], [104, "outro"]] },
  { id: "song:glitter1", title: "Glitter Don’t Quit", artist: BY, genre: T("Dance-Pop mit Gesang", "Dance pop with vocals"), bpm: 125, offset: 0.001, bars: 97, groove: 0, pop: true,
    runs: [[0, 22], [25, 53], [81, 97]],
    parts: [[0, "intro"], [8, "verse"], [20, "build"], [25, "drop"], [41, "verse"], [53, "build"], [58, "drop"], [65, "break"], [73, "build"], [81, "drop"]] },
];
/** Der Quellcode enthält die Songdateien nicht (Lizenz). Fehlt eine, übt der Lernweg mit dem eingebauten Beat desselben Genres. */
const ALT: Record<string, string> = { fader: "demo:kesselhaus", champion: "demo:lampenfieber", lights: "demo:kesselhaus", bars: "demo:hinterhof", dark: "demo:nebelmaschine", glitter: "demo:lampenfieber" };
export const altSong = (id: string): string => ALT[id.replace(/^song:|\d+$/g, "")] ?? "demo:basic";
export const trackFile = (d: TrackDef): string => `${d.id.slice(5)}.opus`;
export function trackInfo(d: TrackDef): SongInfo {
  return { id: d.id, title: d.title, artist: d.artist, bpm: d.bpm, shift: 0, groove: d.groove * 4, runs: d.runs.map(([a, b]) => [a * 4, b * 4] as const), ...(d.pop ? { pop: true } : {}),
    grid: Array.from({ length: d.bars * 4 + 1 }, (_, i) => d.offset + (i * 60) / d.bpm + (d.late && i >= d.late[0] * 4 ? d.late[1] : 0)),
    phrases: d.parts.map(([bar, kind, q]) => ({ beat: bar * 4, kind, ...(q ? { maybe: true } : {}) })) };
}
