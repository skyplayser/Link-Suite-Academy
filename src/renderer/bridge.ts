// Typen der Preload-Brücke (window.academy). EPL-2.0, Link-Suite.
import type { Store } from "../core/progress";
import type { SongInfo } from "../core/song";
import type { TrackRow } from "../main/library";
import type { LiveMsg } from "../main/live";

export interface Bridge {
  init(): Promise<{ store: Store; demo: boolean; version: string }>;
  save(s: Store): Promise<void>;
  clock(): Promise<number>;
  live(cmd: "start" | "stop" | "demo"): Promise<void>;
  onLive(cb: (m: LiveMsg) => void): void;
  /** Mikrofon-Freigabe des Betriebssystems (macOS fragt beim ersten Mal). */
  mic(): Promise<boolean>;
  sticks(): Promise<string[]>;
  pickMusic(): Promise<string | null>;
  scan(): Promise<{ found: { rekordbox: number; sticks: number; noFile: number }; rows: TrackRow[] } | null>;
  onScan(cb: (n: number) => void): void;
  /** Startanimation in diesem Start zeigen? holdAt: Standbild zum Prüfen. */
  intro(): Promise<{ enabled: boolean; holdAt?: number }>;
  /** Ist der Launcher Link-Suite installiert? null = unbekannt oder nicht fragen. */
  launcher(): Promise<{ installed: boolean } | null>;
  onLauncher(cb: (l: { installed: boolean } | null) => void): void;
  launcherPage(): Promise<void>;
  load(id: string): Promise<{ info: SongInfo; data: ArrayBuffer } | null>;
}
export const bridge = (window as unknown as { academy: Bridge }).academy;
