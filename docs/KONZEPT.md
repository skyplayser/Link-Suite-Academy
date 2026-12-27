# Link-Suite Academy – Konzept

> Stand: 27.12.2026 · Version 0.1 · Teil der Link-Suite

Link-Suite Academy bringt Anfängern spielerisch Takt, Auflegen und Licht bei: kurze Lektionen, 24 Minispiele, ein Lernweg mit
Sternen, Punkten und Serie. Es läuft für sich allein mit eigenen Beats. Eigene Musik aus rekordbox, MIDI-Controller,
Mikrofon und echte CDJs sind freiwillig.

## Grundsätze

- **Immer Stand-alone.** CDJs spielen nur mit, wenn „CDJ-Drive“ eingeschaltet ist (ab Werk aus). Läuft dann kein Player,
  springt der einfache Beat ein.
- **Hört nur zu.** Link-Suite Academy sendet nichts an CDJs oder Mixer und tritt dem Pro-DJ-Link-Netz nicht bei.
- **Liest nur.** rekordbox-Dateien und Sticks werden nie verändert. Die verschlüsselte `master.db` bleibt unberührt.
- **Mikrofon nur auf Wunsch**, nur während eines Spiels, beim Messen der Verzögerung oder in den Einstellungen. Es wird kein Ton gespeichert.
- Kein Konto, kein Internet, keine Telemetrie. Der Lernstand liegt nur auf diesem Rechner.
- Deutsch und Englisch, Tag und Nacht. Szenenwechsel, Puls und Blitze höchstens dreimal je Sekunde, Blitze und Puls abschaltbar („Ruhiges Licht“).

## Lernweg

Ein einziger Weg, der nach unten schwerer wird: 3 Stufen mit je 10 Kategorien, jede mit 10 Leveln (eine Lektion, neun Spiele).
Genre und Tempo gibt der Lernweg vor. Alles steht in `src/core/curriculum.ts`; ein weiterer Kurs neben „Beats“ wäre ein
Eintrag in `COURSES`.

| Stufe | Inhalt | Kategorien |
|---|---|---|
| Anfänger | Basics | Den Beat fühlen · Takt und Eins · Tempo hören · Ohne Musik weiter · Rhythmen nachmachen · Beats teilen · So ist ein Song gebaut · Genres erkennen · Erstes Licht · Bereit für mehr |
| Fortgeschrittener | Komplexe Übungen | Genauer werden · Die innere Uhr · Offbeat · Drei gegen zwei · Finger an die Pads · CDJ und Mixer · Beatmatching · Der Übergang · Ein Set aufbauen · Licht planen |
| Profi | Live-Licht zum Beat mischen | Licht von Hand · Blackout und Akzente · Metronom im Kopf · Groove · Vier gegen drei · Beatmatch nach Gehör · Schnelle Übergänge · Dein erstes Set · Eine Show fahren · Meisterprüfung |

Jede Kategorie endet mit zwei weiteren Schritten:

- **Und jetzt am ganzen Song:** Nach den zehn Leveln wendet man das Gelernte an einem ganzen Übungssong an.
- **Review:** Rückblick auf die Lektion, dann ihre Fragen und bis zu drei aus früheren Kategorien. Falsche Fragen kommen noch einmal.
- **Wiederholung:** die zwei Übungen der Kategorie mit den wenigsten Punkten.

Die Leiste oben springt zu jeder Stufe, und jede Stufe ist von Anfang an offen. Innerhalb einer Stufe geht es der Reihe nach.
„CDJ-Drive“ kommt am Ende dazu, wenn es eingeschaltet ist, und zählt nicht mit. Ab 60 Punkten ist ein Schritt geschafft
(1 Stern), ab 80 gibt es 2, ab 93 Punkten 3 Sterne.

## Die Minispiele

| Spiel | Aufgabe | Klatschen | Eigene Musik | CDJ-Drive |
|---|---|---|---|---|
| Beat-Tipper | auf jeden Beat drücken | ja | ja | ja |
| Stille Takte | weiterdrücken, wenn die Musik aussetzt | ja | ja | – |
| Finde die Eins | nur auf den ersten Beat im Takt | ja | ja | ja |
| BPM-Jäger | Tempo ertippen | ja | ja | ja |
| Schneller oder langsamer? | zwei Tempi vergleichen | – | – | – |
| Pad-Takt | Pads 5–8 laufen als Takt, unten mitdrücken, zum Drop den Regler hochdrehen | ja | mit Phrasen | ja |
| Klatsch mit / Drück mit | jeder Beat, 2 und 4, oder dazwischen | ja | ja | ja |
| Weniger Klick | Klick wird seltener, Beat halten | ja | – | – |
| Klatsch-Echo / Drück-Echo | einen Takt nachspielen | ja | – | – |
| Unterteilen | Viertel, Achtel, Triolen, Sechzehntel | ja | – | – |
| Passt der Schlag? | im Stillen zählen, letzten Ton beurteilen | – | – | – |
| Zwei Rhythmen | 3 gegen 2, auf Level 3 dann 4 gegen 3 | – | – | – |
| Phrasen-Zähler | drücken, wenn eine neue Phrase beginnt | ja | mit Phrasen | mit LJ Link |
| Einstarten | Deck B genau auf die Phrase starten | – | mit Phrasen | – |
| Beatmatch | Deck B mit Tempo und Anschubsen angleichen | – | ja | zwei Player |
| Bass-Tausch | B rein, Bass tauschen, A raus | – | mit Phrasen | – |
| Licht zum Song | passende Lichtszene drücken | – | mit Phrasen | mit LJ Link |
| Live-Licht-Mix | Szene, Dimmer und Blitz gleichzeitig | als Blitz | mit Phrasen | mit LJ Link |

## Warum genau diese Übungen

Kurze Recherche im Dezember 2026. Was gut belegt ist und was nur gängige Übungspraxis ist, steht getrennt.

| Idee | Beleg | Spiel |
|---|---|---|
| Wer sich zum Takt bewegt, beurteilt das Timing genauer, auch ohne Musikausbildung | Studie: Manning & Schutz, [McMaster University](https://dailynews.mcmaster.ca/?p=7341) | Passt der Schlag? |
| Klatschen im Takt hängt mit anderen Rhythmus-Fähigkeiten zusammen | Studie: [Bonacina u. a. 2021](https://brainvolts.northwestern.edu/wp-content/uploads/boxtrx/bonacinaetal_2021_PM.pdf) | Klatsch mit, Klatsch-Echo |
| Mittippen als Lernspiel ist machbar, die Ergebnisse sind ermutigend | Machbarkeitsstudie: [Rhythm Workers](https://pmc.ncbi.nlm.nih.gov/articles/PMC5447290) | Beat-Tipper |
| Wie Menschen mit einem Takt mitgehen | Übersicht: [Repp & Su 2013](https://link.springer.com/article/10.3758/s13423-012-0371-2) | Zeitfenster, „Verzögerung messen“ |
| Klick ausdünnen oder aussetzen lassen | Übungspraxis, keine Studie: [Soundbrenner](https://www.soundbrenner.com/blogs/articles/5-metronome-exercises-build-internal-clock) | Weniger Klick, Stille Takte |
| Unterteilen, 3 gegen 2 | Übungspraxis; einen Beleg für den Nutzen haben wir nicht gefunden | Unterteilen, Zwei Rhythmen |

Ausgewertet wurden Suchergebnisse und Zusammenfassungen, nicht jede Arbeit im Volltext.

## Musik wählen

Oben im Lernweg (und in den Einstellungen unter „Üben“) steht **Gemischt**, **Standard-Beat** oder **Songs**. Gemischt ist voreingestellt:
Die ersten Level laufen mit dem einfachen Beat, danach kommt in Stufe 1 etwa jedes zweite Level mit einem Übungssong, später die meisten.
Von 300 Leveln spielen so 187 einen Song, mit „Songs“ sind es 263. In den übrigen geht es um den nackten Klang (Weniger Klick, Passt der
Schlag?, Schneller oder langsamer?, Beat sortieren) oder um ein Tempo, das kein Song hat. Auf der Startseite jedes Levels lässt sich die Musik
für dieses Level umstellen und ein anderer Song wählen. Der Fortschritt zählt immer gleich.

Welcher Song für welches Spiel taugt und welcher zu welchem Level gehört, steht in `src/core/music.ts`. Die Takt-Spiele starten nur dort, wo
der Beat lange genug durchläuft (`runs` in `tracks.ts`), jedes Mal woanders. Beim Auflegen ist Deck B ein zweiter Song in ähnlichem Tempo
(bis 6 % Unterschied), sonst ein eingebauter Beat. Drück-Echo, Unterteilen und Zwei Rhythmen legen den Song unter den Puls.
Wer übers Mikrofon klatscht, bekommt bei „Gemischt“ eher Beats, weil Musik aus Lautsprechern die Erkennung stört.

## Eingebaute Beats

Alle Songs erzeugt das Programm selbst (`src/core/synth.ts`), ohne Samples und ohne fremde Musik: einfacher Beat (70–180 BPM),
Hip-Hop (78–104), Reggaeton (86–106), Pop/Disco (100–124), House (116–130), Techno (126–150), Trance (130–146) und
Drum and Bass (164–180). Unter „Üben“ sind Genre und Tempo frei wählbar. Ist das Mikrofon an, fehlen Snare und Hi-Hats, damit
nur das eigene Klatschen zählt.

## Eingabe und Ton

- **Drei gleichwertige Wege.** Jedes Spiel und jeder Schritt im Lernweg geht ganz mit Tastatur, Bildschirm (Touch oder Maus) oder
  MIDI-Controller. In Menüs ist Pad 8 „weiter“; nach einem Spiel nehmen Menüs 0,7 Sekunden lang keine Pads an, damit der letzte
  Schlag nichts auslöst.
- **MIDI.** Voreinstellung für Akai-Pads: Noten 36–43 auf Kanal 10. Andere Controller lernt man mit „Pads
  anlernen“ an. Ob Pads am Gerät mitleuchten, hängt vom Modell ab.
- **Mikrofon.** Hochpass bei 1,5 kHz, dann plötzlicher Pegelsprung (`src/core/clap.ts`).
- **Klatschen oder drücken.** Bei „Klatsch mit“ und „Klatsch-Echo“ wählt man die Eingabe vor dem Start. Mit Mikrofon zählen nur
  Klatscher; sonst heißen die Spiele „Drück mit“ und „Drück-Echo“ und nehmen Taste, Pad und Bildschirm. Ist das Mikrofon
  eingerichtet, ist Klatschen voreingestellt.
- **Verzögerung messen** (`src/renderer/setup.ts`, `src/core/latency.ts`). Das Mikrofon hört zehn ungleichmäßig verteilte Klicks:
  Das ergibt Ausgabe plus Eingang. Dann hört es, wann ein kräftiger Anschlag klingt und wann die Taste ankommt: Das ergibt
  Eingang minus Taste. Die Differenz ist der Wert für Tasten und Pads. Niemand muss dabei im Takt sein. Die acht Anschläge werden
  übereinandergelegt, damit auch leise Gummi-Pads zu hören sind. Reicht das nicht, wird nichts geschätzt, sondern man tippt 16 Klicks
  im Takt mit. (Die Eingangslatenz, die Chromium meldet, taugt dafür nicht: 2,7 ms, wo macOS für ein eingebautes Mikrofon 62 ms nennt.)
- **Von Hand einstellen** (`src/renderer/delay.ts`, Einstellungen → Verzögerung). Tonausgabe, Toneingang und MIDI haben je einen Wert.
  Die Tonausgabe steckt in jeder Eingabe, Mikrofon und MIDI kommen dazu. Ein mitlaufender Klick zeigt sofort, wie weit man daneben liegt,
  und „Ausgleichen“ übernimmt das Mittel der letzten zwölf Schläge.
- **Eigenes Timing.** Tasten, Pads und Klatschen haben je einen eigenen Wert. Wer in Beat-Tipper, Finde die Eins oder Klatsch mit
  gleichmäßig versetzt liegt (Streuung bis 25 ms, ab 8 ms), bekommt „Auf mein Timing einstellen“ angeboten. Nur bei eingebauten
  Beats, denn bei eigener Musik kann auch das Beatgrid versetzt sein. Wer Ausgabegerät oder Mikrofon wechselt, wird an eine neue
  Messung erinnert.
- **Audio-Ausgabe und -Eingang** sind in den Einstellungen wählbar.

## Eigene Musik

| Quelle | Woher | Was |
|---|---|---|
| rekordbox-Bibliothek | `~/Library/Pioneer/rekordbox/share/PIONEER/USBANLZ` (Windows: `%APPDATA%\Pioneer\…`) + gewählter Musikordner | Die Analysedateien nennen nur den Dateinamen; der Musikordner liefert die Datei dazu |
| USB-Stick | `PIONEER/USBANLZ` auf dem Stick | Die Analysedateien nennen den ganzen Pfad |

Aus den Analysedateien kommen Beatgrid (`PQTZ`) und Phrasen (`PSSI`).

## CDJ-Drive

- **LJ Link läuft** (`ws://127.0.0.1:8080/vjlink`): Tempo, Eins, Phrasen und Titel. Das schließt Sticks ein, die in den CDJs stecken.
- **Ohne LJ Link:** Link-Suite Academy hört die Beat-Pakete auf UDP 50001 und die Gerätemeldungen auf 50000 mit. Das reicht für
  Beat, Eins, Tempo und Beatmatching, aber nicht für Phrasen.
- LJ Link braucht beide Ports für sich allein. Link-Suite Academy fragt es deshalb zuerst und gibt die Ports frei, sobald LJ Link startet.

## Später

Weitere Kurse neben „Beats“, Lichtszenen per Art-Net an VD-Link, Harmonic Mixing und Suite-Chat.

## Song-Aufbau und Übungssongs

Sechs Spiele zum Aufbau eines Songs (`src/renderer/games/songs.ts`, Fragen in `src/core/structure.ts`): „Was hörst du?“ (ab Level 2
ohne Bild), „Waveform lesen“, „Was kommt jetzt?“, „Song sortieren“, „Beat sortieren“ und „Auf den Drop“. Außer „Beat sortieren“ laufen
sie mit eingebauten Beats, Übungssongs und eigener Musik mit rekordbox-Phrasen.

Die Songdateien liegen nur den Installern bei, nicht dem Quellcode (`.gitignore`). Fehlen sie, nimmt der Lernweg die eingebauten Beats
(`courseWith` in `src/core/curriculum.ts`).

**Neuer Übungssong:** Datei nach `public/songs/<name>.opus`, Eintrag in `src/core/tracks.ts` (Tempo, erster Beat, durchlaufende Strecken, Teile in Takten).
Umwandeln: `ffmpeg -i song.wav -map_metadata -1 -metadata comment="AI-generated with ElevenLabs Music" -af volume=-7dB -c:a libopus -b:a 128k public/songs/<name>.opus`, Ziel rund −19 LUFS
wie die eingebauten Beats. `npm run e2e -- songs` prüft, ob die Kicks nach dem Umwandeln noch auf dem Raster liegen.

- Zehn Songs: zweimal Tech-House, dreimal Pop, zweimal House, Techno, Hip-Hop, Dance-Pop. Klar gebaute kommen im Lernweg zuerst, solche mit
  ungeraden Längen und Pausen erst bei den Profis.
- Liegt der Kick ab einer Stelle später als das Raster, gleicht `late` das aus („Hold The Dark“ ab Takt 88: 12 ms).
- Teile dürfen beliebig lang sein. Ein „?“ heißt: Name nicht gegengehört. Solche Teile werden angezeigt, aber nie abgefragt, und das
  Lichtspiel wählt seinen Ausschnitt so, dass keiner darin liegt.
- Intro und Outro klingen oft gleich, darum stehen sie nie zusammen als Antwort zur Wahl, wenn nur gehört wird.
- Sortiert wird per Drag and Drop (Maus und Finger), auch für künftige Aufgaben dieser Art. Tastatur und Pads bleiben gleichwertig.
- Beim Sortieren kommt von jeder Art nur der erste Teil vor, sonst gäbe es mehrere richtige Lösungen.
- Songs mit fester Aufnahme haben ein festes Tempo. Phrasen-Zähler, Einstarten, Bass-Tausch, Beatmatch und Pad-Takt nutzen sie nicht,
  weil ihre Phrasen nicht immer 8 Takte haben.
