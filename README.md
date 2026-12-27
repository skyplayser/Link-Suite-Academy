<p align="center">
  <img src="docs/images/link-suite-academy-icon-256.png" width="128" alt="Link-Suite Academy logo">
</p>

<h1 align="center">Link-Suite Academy</h1>

<p align="center">
  <b>Learn beat, DJing and lighting through play.</b><br>
  300 short levels, 24 mini games, one path from your first beat to your own light show.
</p>

<p align="center">
  <a href="#download"><img alt="Download" src="https://img.shields.io/badge/Download-Link--Suite%20launcher-FF5C93?style=for-the-badge"></a>
</p>

<p align="center">
  <img alt="Version 0.1.2 alpha" src="https://img.shields.io/badge/version-0.1.2%20alpha-FFB020">
  <img alt="Tested on one Mac" src="https://img.shields.io/badge/tested-one%20Mac-3DDC84">
  <img alt="Free" src="https://img.shields.io/badge/price-free-B45CFF">
  <a href="https://github.com/skyplayser/Link-Suite-Academy/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/skyplayser/Link-Suite-Academy/total?label=Downloads&color=22C8F0"></a>
  <a href="LICENSE"><img alt="EPL-2.0" src="https://img.shields.io/badge/license-EPL--2.0-FF5C93"></a>
</p>

<p align="center">
  <a href="https://link-suite.de/en/link-suite-academy/">Website</a> &nbsp;·&nbsp;
  <a href="#download">Download</a> &nbsp;·&nbsp;
  <a href="#link-suite">Link-Suite</a> &nbsp;·&nbsp;
  <a href="https://discord.gg/N6DMca4Bjk">Discord</a> &nbsp;·&nbsp;
  <a href="README.de.md">Deutsch</a>
</p>

<p align="center">
  <img src="docs/images/start-en.png" alt="Link-Suite Academy start screen with learning path, free practice, your music and setup">
</p>

You want to count bars, hear the One, beatmatch two tracks and hit the drop with the right light. **Link-Suite Academy trains
exactly that, a few minutes at a time.** Press, clap or tap along and see to the millisecond how well you hit the beat.

It runs entirely on its own with built-in beats. You do not need any equipment.

> [!WARNING]
> **This is a public alpha (0.1.2).** It has been tested on one Mac, with bots that play every level. Real touchscreens,
> CDJs, Windows and other MIDI controllers are still untested. The app is not signed or notarized. Tell us what you find on
> [Discord](https://discord.gg/N6DMca4Bjk).

## Highlights

| | |
|---|---|
| **🛤️ One learning path** | Three stages (beginner, advanced, pro) with 10 categories each and 10 levels per category. Every category ends on a full practice song (AI-generated), with a review and a repeat of your weakest exercises. |
| **🥁 24 mini games** | Tap the beat, find the One, hunt the BPM, count through silence, echo rhythms, two against three. |
| **🎚️ DJing** | Beatmatch by display and by ear, start on the phrase, swap the bass, read waveforms, put a song in order. |
| **💡 Lighting** | Pick the scene that fits the song, ride the dimmer, flash on the One, blackout before the drop. |
| **🎹 Three ways to play** | Every game works with the keyboard, on screen (touch or mouse) or with a MIDI controller such as the Akai Professional LPD8. Rhythm games also listen to your claps. |
| **⏱️ Fair timing** | The setup measures the delay of your speakers and microphone, so your gear affects your score as little as possible. You can also set every value by hand. |
| **🎶 Beat or song** | Practise with the standard beat, with ten practice songs (AI-generated) or a mix. You can switch in every level. |
| **🎵 Your own music** | Optionally practise with tracks from your rekordbox library or a USB stick. |
| **💿 CDJ-Drive** | Optionally take the beat from real CDJs on the network. Link-Suite Academy only listens. |

<p align="center">
  <img src="docs/images/lernweg-en.png" width="98%" alt="Learning path with levels and stars">
  <img src="docs/images/licht-en.png" width="49%" alt="Light game: scenes, dimmer and flash for the song">
  <img src="docs/images/beatmatch-en.png" width="49%" alt="Beatmatch game with two decks">
  <img src="docs/images/waveform-en.png" width="49%" alt="Reading a waveform">
  <img src="docs/images/pads-en.png" width="49%" alt="Pad game with eight pads and a knob">
</p>

**Flashing light:** the light games show flashes and fast changes in brightness. These can trigger seizures in people with photosensitive epilepsy. Flashes are limited to 3 per second; even that is no guarantee. “Calm light” in the settings turns off flashes and pulsing. If you feel dizzy or your vision changes, stop at once.

## Download

Install and update Link-Suite Academy with the **[Link-Suite launcher](https://link-suite.de/en/launcher/)** for macOS and Windows.
By hand: [Releases](https://github.com/skyplayser/Link-Suite-Academy/releases) and the [installation guide](docs/INSTALLATION.md).

## Privacy

No account, no internet, no telemetry. Your progress and settings stay on your computer, in `link-academy.json` (macOS:
`~/Library/Application Support/Link-Suite Academy`, Windows: `%APPDATA%\Link-Suite Academy`). Delete the folder to remove everything. If you had 0.1.0, also delete the old `Link-Academy` folder next to it. The
microphone is optional. It is only on while you play a game by clapping, measure the delay or test it in the settings. Sound is held
briefly in memory and then discarded; no audio is stored. Link-Suite Academy sends nothing to players and never changes rekordbox data.

## Link-Suite

Link-Suite Academy is part of the [Link-Suite](https://link-suite.de/en/), free tools for DJs, lighting and visuals. With what you
learn here you are ready for [LJ Link](https://link-suite.de/en/lj-link/), which brings the beat of your decks to the lighting desk,
or [VD-Link](https://link-suite.de/en/vd-link/), which shows your light show in 3D.

## Build from source

Node.js 22 or newer:

```sh
npm install
npm start          # build and start
npm run check      # type check and tests
npm run levels -- arten   # a bot plays all 24 games on 3 levels and checks the layout
npm run e2e        # plays through the interface
```

`src/core/` holds the logic without Electron (scoring, learning path, song structure, MIDI, rekordbox files, Pro DJ Link),
`src/main/` the window and files, `src/renderer/` the interface, sound and games. The concept (German) is in
[docs/KONZEPT.md](docs/KONZEPT.md). See also [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence and trademarks

[EPL-2.0](LICENSE), third-party parts in [THIRD_PARTY.md](THIRD_PARTY.md). The practice songs were generated with AI and are not
covered by the EPL-2.0. They only ship with the finished installers, not with this source code; a version you build yourself uses the
built-in beats instead.

Link-Suite Academy is an independent project and not an official product of AlphaTheta / Pioneer DJ, inMusic / Akai Professional, ElevenLabs,
Apple or Microsoft. It is neither endorsed nor tested by them. rekordbox and PRO DJ LINK are trademarks or registered trademarks of
AlphaTheta Corporation. All other product names and trademarks belong to their respective owners and are only used to describe
compatibility.

Link-Suite Academy is free of charge. Under German law we are therefore only liable for intent and gross negligence, and for defects only if
we fraudulently concealed them; liability under the Product Liability Act remains unaffected.

[Legal notice](https://link-suite.de/en/impressum/) · [Privacy](https://link-suite.de/en/datenschutz/)
