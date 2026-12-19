# GeminIsland Dash

3D-Voxel-Hindernisparcours mit deutschem Grammatik-Training, Wall-Jump-Passagen, Checkpoints, 2D-Klettertürmen, TNT-Mathe-Kisten und Klassenzimmer-Multiplayer.

---

## Welten-System

Das Welten-System ist datengetrieben in `client/worlds.js` definiert (`WORLDS`). Aktuell sind vier Start-Welten mit jeweils drei Leveln und einem Boss im jeweils letzten Level hinterlegt:

- **Dschungel** (`jungle`) – Grün-goldene Tropenstrecke mit Pendeln, Spinnern, Bumpern & Sprungfeldern (`jungle_percussion`)
- **Eishöhle** (`ice_cave`) – Rutschige Eis-Sektionen, Wippen, Schwebebalken & dichterer blauer Nebel (`ice_chimes`)
- **Lavavulkan** (`lava_volcano`) – Stachel-, Laser- und Bröckelplattformen über Magma (`lava_bass`)
- **Ruinen** (`ruins`) – Antike Engpässe, Stempel-Kolben, Laser-Schranken & Sandstein-Tempel (`ruins_mystic`)

Fortschritt (freigeschaltete Welten/Level und Bestzeiten) wird automatisch in `localStorage` unter `geminisland_worlds_progress_v1` gespeichert.

### Neue Welt hinzufügen

1. **Welt in `client/worlds.js` anlegen:**
   Füge ein neues Objekt in das `WORLDS`-Array ein:
   ```js
   {
     id: "sky_citadel",
     nameKey: "world_sky_citadel_name",
     descKey: "world_sky_citadel_desc",
     palette: {
       trackMain: "#6366f1",
       trackTrim: "#e0e7ff",
       trackAlt: "#312e81",
       hazardColor: "#f43f5e",
       accentColor: "#fde047",
     },
     obstacleSet: ["moving", "balance_beam", "jumppad", "laser_trap"],
     environment: {
       skyTop: "#1e1b4b",
       skyHorizon: "#a5b4fc",
       fogColor: "#c7d2fe",
       waterColor: "#4338ca",
       fogNear: 55,
       fogFar: 260,
     },
     musicSlot: "ruins_mystic",
     levels: [
       {
         id: "sky_citadel-1",
         index: 1,
         nameKey: "world_sky_citadel_lvl1",
         grammarLevel: 3, // Grammatik-Station 1–7 aus src/german_curriculum.ts
         length: 320,
         checkpoints: 4,
         difficulty: 4,
         boss: null, // Optional: Boss-Objekt im letzten Level
       },
     ],
   }
   ```
2. **Übersetzungen in `client/i18n.js` ergänzen:**
   Trage die verwendeten `nameKey`-/`descKey`-Schlüssel sowohl unter `de` als auch unter `en` in `client/i18n.js` ein.
3. **Optional neuen Musik-Slot in `client/voxel/sound_fx.js` anlegen:**
   Ergänze in `WORLD_MUSIC_PATTERNS` ein eigenes Web-Audio-Motiv für deinen `musicSlot`.

---

## Debug- / Developer-Modus

### Aktivieren & Deaktivieren
- Klicke einfach auf den **Werkzeug-Button (`Debug`)** auf dem Startbildschirm oder das Werkzeug-Symbol oben rechts im HUD (alternativ weiterhin `Strg + Shift + D`).
- Gib das Entwickler-Passwort ein und bestätige.
  - Die Prüfung erfolgt ausschließlich clientseitig in `verifyDebugPassword` (`client/worlds.js`).
  - Weder das Passwort noch der Debug-Status werden im Spielstand oder in `localStorage` gespeichert.
- Oben/unten erscheint das sichtbare **`DEBUG-MODUS`**-Badge. Über **„Beenden“** im Badge oder im Debug-Panel lässt sich der Debug-Modus jederzeit wieder ausschalten; danach gilt wieder ausschließlich der reguläre Fortschritt.

### Funktionen im Debug-Panel
- **Sofort in jede Welt springen:** Direkt über die Schnellwahl-Buttons (*Dschungel*, *Eishöhle*, *Lavavulkan*, *Ruinen*) oder die Welt-/Level-Auswahl. Alle Welten und Level sind temporär freigeschaltet, ohne den echten `localStorage`-Fortschritt zu überschreiben.
- **Unverwundbarkeit:** Deaktiviert Sturz-, Monster-, Hindernis- und TNT-Zurücksetzungen.
- **Geschwindigkeit:** Laufgeschwindigkeit stufenlos von `0.5x` bis `3.0x` anpassen.
- **Checkpoint setzen:** Speichert die aktuelle Spielerposition sofort als Respawn-Punkt.
- **Level überspringen:** Beendet den aktuellen Lauf sofort als Debug-Clear.
- **Freiflug-Kamera:** Funktioniert direkt vom Startbildschirm und im Lauf (`WASD`/Pfeile bewegen, `Leertaste`/`E` hoch, `C`/`Q` runter, `Shift` Turbo, Maus ziehen zum Umschauen).
- **FPS & Hitboxen:** Zeigt Live-FPS an und blendet Wireframe-Hitboxen für Spieler, Gegner/Bosse, Hindernisse, Wall-Jump-Wände und Zielzone ein.
- **Bestzeiten-Schutz:** Läufe, die im Debug-Modus gestartet oder von ihm beeinflusst wurden (inkl. Level-Überspringen), zählen **nicht** für `bestTimes` und schalten keine regulären Level dauerhaft frei.

---

## Tests & Build

```bash
npx tsx --test src/runner_course.test.ts
npm run build
```
