# Link-Suite Academy – Lizenzen Dritter

Link-Suite Academy steht unter der Eclipse Public License 2.0 (`LICENSE`). Es bindet keine Laufzeit-Bibliotheken ein.
Der Quellcode steht unter <https://github.com/skyplayser/Link-Suite-Academy> bereit / The source code is available there.

| Was | Herkunft | Lizenz |
|---|---|---|
| Electron 45.3.1 | electronjs.org | MIT (+ Chromium-Lizenzen, liegen dem Programm bei) |
| Leser für die LJ-Link-Verbindung (`src/core/ljlink.ts`) | VJ-Link, Link-Suite | EPL-2.0 |
| Design-Tokens und Bausteine (`src/renderer/tokens.css`, `app.css`) | dB Link, Link-Suite | EPL-2.0 |
| Startanimation, Hinweis „Link-Suite laden“ (`src/renderer/intro/`, `src/renderer/suite/`, `src/main/suite/`) | Suite-Launcher, Link-Suite | EPL-2.0 |
| Eingebaute Beats und Klänge | im Programm erzeugt, keine Samples | EPL-2.0 |
| Übungssongs (`public/songs/*.opus`, 10 Aufnahmen: „Push The Fader“ 1 und 2, „Tobias The Champion“ 1 bis 3, „Lights On Four“ 1 und 2, „Hold The Dark“, „Count The Bars“, „Glitter Don’t Quit“) | mit ElevenLabs Music erzeugt (KI) | **nicht EPL-2.0**, siehe unten |
| Symbole und Logo | eigene Zeichnung; Schrift im Logo als Umriss: Inter Display | EPL-2.0; Inter: SIL OFL 1.1 |
| Paket- und Dateiformate (Pro DJ Link, ANLZ) | Beschreibung von Deep Symmetry („dysentery“, beat-link); nur gelesen, kein Code übernommen | – |

**Übungssongs.** Die Übungssongs sind mit ElevenLabs Music erzeugt (KI) und nicht Teil der EPL-2.0-Lizenz. Sie liegen nur den fertigen
Installern bei, nicht dem Quellcode. Du darfst sie in Link-Suite Academy benutzen, aber nicht herauslösen, einzeln weitergeben oder als
Musiksammlung anbieten. Bedingungen: <https://elevenlabs.io/music-terms> (Fassung vom 9. Oktober 2026).

Nur zur Entwicklung, nicht im Programm: vitest (MIT), Vite (MIT), esbuild (MIT), TypeScript (Apache-2.0), electron-builder (MIT),
`@types/*` (MIT).
