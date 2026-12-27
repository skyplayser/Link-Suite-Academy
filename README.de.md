<p align="center">
  <img src="docs/images/link-suite-academy-icon-256.png" width="128" alt="Logo von Link-Suite Academy">
</p>

<h1 align="center">Link-Suite Academy</h1>

<p align="center">
  <b>Takt, Auflegen und Licht spielerisch lernen.</b><br>
  300 kurze Level, 24 Minispiele, ein Weg vom ersten Beat bis zur eigenen Lichtshow.
</p>

<p align="center">
  <a href="#download"><img alt="Download" src="https://img.shields.io/badge/Download-Link--Suite%20launcher-FF5C93?style=for-the-badge"></a>
</p>

<p align="center">
  <img alt="Version 0.1.0 alpha" src="https://img.shields.io/badge/version-0.1.0%20alpha-FFB020">
  <img alt="Getestet auf einem Mac" src="https://img.shields.io/badge/getestet-ein%20Mac-3DDC84">
  <img alt="Kostenlos" src="https://img.shields.io/badge/Preis-kostenlos-B45CFF">
  <a href="https://github.com/skyplayser/Link-Suite-Academy/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/skyplayser/Link-Suite-Academy/total?label=Downloads&color=22C8F0"></a>
  <a href="LICENSE"><img alt="EPL-2.0" src="https://img.shields.io/badge/license-EPL--2.0-FF5C93"></a>
</p>

<p align="center">
  <a href="https://link-suite.de/link-suite-academy/">Website</a> &nbsp;·&nbsp;
  <a href="#download">Download</a> &nbsp;·&nbsp;
  <a href="#link-suite">Link-Suite</a> &nbsp;·&nbsp;
  <a href="https://discord.gg/N6DMca4Bjk">Discord</a> &nbsp;·&nbsp;
  <a href="README.md">English</a>
</p>

<p align="center">
  <img src="docs/images/start-de.png" alt="Startbildschirm von Link-Suite Academy mit Lernweg, freiem Üben, eigener Musik und Einrichten">
</p>

Du willst Takte zählen, die Eins hören, zwei Songs angleichen und den Drop mit dem richtigen Licht treffen. **Genau das übt
Link-Suite Academy, immer ein paar Minuten am Stück.** Drück, klatsch oder tipp mit und sieh auf die Millisekunde, wie gut du den Beat triffst.

Es läuft ganz für sich, mit eingebauten Beats. Du brauchst keine Geräte.

> [!WARNING]
> **Das ist eine öffentliche Alpha (0.1.0).** Getestet auf einem Mac, mit Bots, die jedes Level spielen. Echte Touchscreens, CDJs,
> Windows und weitere MIDI-Controller sind noch nicht getestet. Das Programm ist nicht signiert. Schreib uns auf
> [Discord](https://discord.gg/N6DMca4Bjk), was dir auffällt.

## Das steckt drin

| | |
|---|---|
| **🛤️ Ein Lernweg** | Drei Stufen (Anfänger, Fortgeschrittener, Profi) mit je 10 Kategorien und 10 Leveln pro Kategorie. Jede Kategorie endet mit einem ganzen Übungssong (mit KI erzeugt), einem Review und deinen schwächsten Übungen. |
| **🥁 24 Minispiele** | Beat drücken, die Eins finden, BPM ertippen, durch die Stille zählen, Rhythmen nachspielen, drei gegen zwei. |
| **🎚️ Auflegen** | Beatmatchen mit Anzeige und nach Gehör, auf die Phrase einstarten, Bass tauschen, Waveforms lesen, einen Song sortieren. |
| **💡 Licht** | Die passende Szene zum Song, Dimmer führen, auf die Eins blitzen, Blackout vor dem Drop. |
| **🎹 Drei Wege zu spielen** | Jedes Spiel geht mit der Tastatur, am Bildschirm (Touch oder Maus) oder mit einem MIDI-Controller wie dem Akai Professional LPD8. Taktspiele hören auch dein Klatschen. |
| **⏱️ Faire Wertung** | Beim Einrichten misst Link-Suite Academy die Verzögerung von Lautsprecher und Mikrofon. So stört die Technik deine Wertung möglichst wenig. Jeden Wert kannst du auch von Hand einstellen. |
| **🎶 Beat oder Song** | Üb mit dem Standard-Beat, mit zehn Übungssongs (mit KI erzeugt) oder gemischt. Umstellen kannst du in jedem Level. |
| **🎵 Eigene Musik** | Auf Wunsch übst du mit Songs aus deiner rekordbox-Sammlung oder vom USB-Stick. |
| **💿 CDJ-Drive** | Auf Wunsch kommt der Beat von echten CDJs im Netzwerk. Link-Suite Academy hört nur zu. |

<p align="center">
  <img src="docs/images/lernweg-de.png" width="98%" alt="Lernweg mit Leveln und Sternen">
  <img src="docs/images/licht-de.png" width="49%" alt="Lichtspiel: Szenen, Dimmer und Blitz zum Song">
  <img src="docs/images/beatmatch-de.png" width="49%" alt="Beatmatch mit zwei Decks">
  <img src="docs/images/waveform-de.png" width="49%" alt="Waveform lesen">
  <img src="docs/images/pads-de.png" width="49%" alt="Pad-Takt mit acht Pads und Regler">
</p>

**Achtung, Blitzlicht:** Die Lichtspiele zeigen Blitze und schnelle Helligkeitswechsel. Das kann bei Menschen mit lichtempfindlicher Epilepsie Anfälle auslösen. Blitze sind auf 3 je Sekunde begrenzt; auch das ist keine Garantie. „Ruhiges Licht“ in den Einstellungen schaltet Blitze und Pulsieren ab. Wenn dir schwindlig wird oder du schlecht siehst, hör sofort auf.

## Download

Installieren und aktualisieren geht am einfachsten mit **[Link-Suite](https://link-suite.de/launcher/)** für macOS und Windows.
Von Hand: [Releases](https://github.com/skyplayser/Link-Suite-Academy/releases) und die [Anleitung](docs/INSTALLATION.md).

## Datenschutz

Kein Konto, kein Internet, keine Telemetrie. Lernstand und Einstellungen liegen nur auf deinem Computer, in `link-academy.json`
(macOS: `~/Library/Application Support/Link-Suite Academy`, Windows: `%APPDATA%\Link-Suite Academy`). Lösch den Ordner, dann ist alles weg. Hattest du schon 0.1.0, lösch auch den alten Ordner `Link-Academy` daneben. Das
Mikrofon ist freiwillig. Es ist nur an, während du ein Spiel mit Klatschen spielst, die Verzögerung misst oder es in den Einstellungen
testest. Der Ton bleibt kurz im Arbeitsspeicher und wird dann verworfen; gespeichert wird kein Ton. Link-Suite Academy sendet nichts an Player und verändert keine
rekordbox-Daten.

## Link-Suite

Link-Suite Academy gehört zur [Link-Suite](https://link-suite.de/), kostenlosen Programmen für DJs, Licht und Visuals. Mit dem, was du
hier lernst, bist du bereit für [LJ Link](https://link-suite.de/lj-link/), das den Beat deiner Decks ans Lichtpult bringt, oder für
[VD-Link](https://link-suite.de/vd-link/), das deine Lichtshow in 3D zeigt.

## Aus dem Quelltext

Node.js 22 oder neuer:

```sh
npm install
npm start          # bauen und starten
npm run check      # Typprüfung und Tests
npm run levels -- arten   # ein Bot spielt alle 24 Spiele auf 3 Leveln und prüft die Darstellung
npm run e2e        # spielt die Oberfläche durch
npm run demo       # mit zwei gedachten CDJs; speichert keinen Lernstand
npm run suite      # gemeinsame Bausteine aus dem Suite-Launcher holen (läuft bei jedem Build mit)
```

`src/core/` enthält die Logik ohne Electron (Wertung, Lernweg, Songaufbau, MIDI, rekordbox-Dateien, Pro DJ Link), `src/main/` Fenster
und Dateien, `src/renderer/` Oberfläche, Ton und Spiele. Mehr in [docs/KONZEPT.md](docs/KONZEPT.md) und [CONTRIBUTING.md](CONTRIBUTING.md).
Für Tests: `LINKACADEMY_DATA` setzt einen eigenen Datenordner, `--no-intro` startet ohne Startanimation.

## Lizenz und Marken

[EPL-2.0](LICENSE), fremde Bestandteile in [THIRD_PARTY.md](THIRD_PARTY.md). Die Übungssongs sind mit KI erzeugt und stehen nicht unter
der EPL-2.0. Sie liegen nur den fertigen Installern bei, nicht diesem Quellcode; eine selbst gebaute Version nimmt stattdessen die
eingebauten Beats.

Link-Suite Academy ist ein unabhängiges Projekt und kein offizielles Produkt von AlphaTheta / Pioneer DJ, inMusic / Akai Professional,
ElevenLabs, Apple oder Microsoft. Es wird von ihnen weder unterstützt noch geprüft. rekordbox und PRO DJ LINK sind Marken oder
eingetragene Marken der AlphaTheta Corporation. Alle anderen Produktnamen und Marken gehören ihren jeweiligen Inhabern und werden nur
genannt, um die Kompatibilität zu beschreiben.

Link-Suite Academy ist kostenlos. Da es verschenkt wird, haften wir nach den gesetzlichen Regeln nur für Vorsatz und grobe Fahrlässigkeit, für
Mängel nur, wenn wir sie arglistig verschwiegen haben (§§ 521, 524 BGB); die Haftung nach dem Produkthaftungsgesetz bleibt unberührt.

[Impressum](https://link-suite.de/impressum/) · [Datenschutz](https://link-suite.de/datenschutz/)
