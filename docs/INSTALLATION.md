# Link-Academy installieren / Installing Link-Academy

**Am einfachsten mit Link-Suite / Easiest with Link-Suite:** <https://link-suite.de/en/launcher/>

Von Hand / by hand: Datei unter / file under [Releases](https://github.com/skyplayser/Link-Academy/releases) → **Assets**

| System | Datei / File |
|---|---|
| Mac, Apple-Chip (M1 …) | `Link-Academy-macos-arm64.dmg` |
| Mac, Intel | `Link-Academy-macos-intel.dmg` |
| Windows 10/11, 64 Bit | `Link-Academy-windows.exe` |

Link-Academy ist nicht bei Apple oder Microsoft signiert. Beide Systeme warnen deshalb beim ersten Start.
Link-Academy is not signed with Apple or Microsoft, so both systems warn on the first start.

## Deutsch

**macOS (ab 13)**

1. DMG öffnen, **Link-Academy** in den Ordner **Programme** ziehen und starten. macOS meldet, dass es nicht geöffnet werden kann: **Fertig**.
2. **Systemeinstellungen → Datenschutz & Sicherheit**, ganz unten bei „Link-Academy wurde blockiert“: **Trotzdem öffnen**.
3. Beim Einrichten fragt macOS nach dem **Mikrofon**. Es misst die Verzögerung deiner Geräte und hört dein Klatschen. Ohne geht es auch.
4. Nach dem **lokalen Netzwerk** fragt macOS nur, wenn du „CDJ-Drive“ einschaltest.

**Windows**

1. `Link-Academy-windows.exe` starten. Bei „Der Computer wurde durch Windows geschützt“: **Weitere Informationen → Trotzdem ausführen**.
2. Nach der Installation liegt Link-Academy im Startmenü und auf dem Desktop. Administratorrechte sind nicht nötig.

## English

**macOS (13 or newer)**

1. Open the DMG, drag **Link-Academy** to **Applications** and start it. macOS says it cannot be opened: **Done**.
2. **System Settings → Privacy & Security**, at the bottom next to “Link-Academy was blocked”: **Open Anyway**.
3. During setup macOS asks for the **microphone**. It measures the delay of your devices and hears your claps. It also works without.
4. macOS asks for the **local network** only when you switch on “CDJ-Drive”.

**Windows**

1. Start `Link-Academy-windows.exe`. If “Windows protected your PC” appears: **More info → Run anyway**.
2. Link-Academy is then in the Start menu and on the desktop. No administrator rights needed.

## Meldung „beschädigt“ / “Damaged” message (macOS)

```bash
xattr -cr /Applications/Link-Academy.app
```
