# GeminIsland Dash — Audit, Fixes & Upgrade Roadmap (`TODO.md`)

> Baseline audited at commit `bd988c6` (`main`).
> Runtime checks at baseline: `node --check client/*.js client/voxel/*.js` (0 errors), `bun test src/runner_course.test.ts` (33/33 passing), i18n parity 344 `de` / 344 `en` keys.

## Google AI Studio Runtime Constraints (Keep in Mind for Every Change)

- **Entrypoint & Build**: AI Studio runs `npm run dev` (`tsx server.ts` on `0.0.0.0:3000`) and builds with `npm run build` (`vite build` → `dist/`). Do not break single-port HTTP + WebSocket serving or `allowedHosts: true` in `vite.config.ts`.
- **Iframe Preview Compatibility (Especially iPad Safari ITP)**:
  - Keep session tokens working cleanly with both `HttpOnly; Partitioned` cookies **and** explicit token headers/body fallback because Safari ITP inside cross-origin iframes drops third-party/partitioned cookies on reload.
  - Ensure `navigator.clipboard`, Web Audio (`"interrupted"` state), `visualViewport`, and `<dialog>` backdrop dismissal all work gracefully inside iframes without throwing.
  - Keep WebGL2 memory tight (dispose Character Builder's second `WebGLRenderer`, share materials/instance geometry) so iPad Safari iframe tabs don't crash or reload.
- **No Unbounded Disk/State Assumptions**: Avoid relying solely on `/tmp` persistence; use atomic temp-file-then-rename writes when persisting locally and keep state recoverable in-memory.
- **Optional Gemini API Features (`@google/genai`)**: Keep all AI-assisted features strictly server-side behind `process.env.GEMINI_API_KEY`, with clean deterministic fallbacks when the key is absent.

---

## Wave 1 — P0 Stability, Soft-Locks & iPad Playability

### Physics, Climb Towers & Bosses
- [x] **Fix `jungle-2` & `jungle-3` soft-lock** (`src/runner_course.ts`): `j_cp1` shifts to `F = 64.5` while `j_sh1` stays at `F = 36.0 ± 4.2` (15.45 m horizontal + 4.8 m vertical gap with no pad — physically impossible).
- [x] **Fix all four Level 3 climb tower summits** (`src/runner_course.ts`): `effectiveRise` grows `+5–6 m` without scaling Phase 4/5 balconies, elevators, wall-jump chimneys, or launch pads (`jungle-3`, `ruins-3`, `lava_volcano-3`, `ice_cave-3`).
- [x] **Fix 2D climb solid-block collision ordering** (`client/voxel/runner_engine.js`, `src/runner_course.ts`): run top-down surface landing / elevator catch before horizontal solid-box push-out so falling players aren't ejected off ledges and rising Y-elevators.
- [x] **Make all four 2D climb TNT crates reachable** (`src/runner_course.ts`): remove lateral offsets (`-2.8 m`, `+2.5 m`, `-2.4 m`, `+2.2 m`) that exceed the `1.435 m` trigger reach in locked `lx → 0` 2D mode.
- [x] **Align 2D climb seesaws, dart traps, pendulums & pistons** to the 2D climb plane instead of operating perpendicular into/out of the side-view camera.
- [x] **Fix supersonic world bosses** (`client/worlds.js`, `src/runner_course.ts`): convert `enemy.speed` from raw angular frequency `5.0–6.4 rad/s` (40–57 m/s!) to real `m/s` (`ω = speed / patrolSpan`).
- [x] **Fix double-multiplied regular enemy speeds** (`src/runner_course.ts`): remove redundant `speedScale` multiplication (`1.45 * eSpd * speedScale` reaches `19.7 m/s` on Level 7).
- [x] **Fix `releaseJumpInput` double-cut & special launch lock** (`client/voxel/runner_engine.js`, `client/app.js`):
  - Add `if (!jumpHeld) return;` guard in `releaseJumpInput()`.
  - Set `launchLockTimer` on vine launch (`vy = 16.4`), enemy stomp (`vy = 14.2`), TNT hop (`vy = 11.8`), and Boing (`vy = 13.8`).
  - Stop `mobileJumpBtn` `pointerup` from bubbling into `window.pointerup` (73% jump velocity loss on iPad).

### iPad Controls, Audio & Settings Menu
- [x] **Fix multi-touch `pointerId` tracking** (`client/app.js`): track individual `pointerId` + `setPointerCapture` + `lostpointercapture` on Joystick, Sprint, Jump, Slap, and Camera Drag; remove blanket `window.pointerup` cancelling Sprint/Jump when lifting another finger; remove `pointerleave` cancel on Sprint.
- [x] **Fix Settings menu hidden labels on iPad** (`public/styles.css`): override `.hud-settings-menu .hud-btn-text { display: inline; }` inside `@media (max-width: 1120px)` and fix `.game-hud` z-index stacking context so Settings dropdown never renders behind banners/modals.
- [x] **Fix iPadOS Safari AudioContext `"interrupted"` state & music switching** (`client/voxel/sound_fx.js`): resume `"interrupted"` as well as `"suspended"`, and restart `musicTimer` in `setWorldMusicSlot()` when switching worlds.

### Grading, Mistake Review & Debug Integrity
- [x] **Fix blank Mistake Review on Choice Walls & Sentence Bridges** (`client/app.js`, `src/german_curriculum.ts`): `getPublicStations()` strips `correctOrder`/`correctAnswer`/`explanationDe`, and `app.js` checks nonexistent `task.correctOption`. Return safe review metadata or fall back cleanly so every mistake shows the right answer + explanation.
- [x] **Fix Mastery Trial grading inflation** (`client/app.js`): keep first-attempt answers separate from retried Mastery Trial answers before submitting so scores reflect real first-try accuracy instead of forcing `10/10, 3★`. Stop highlighting the correct button green during a wrong Mastery Trial retry. Do not default failed `submitCourseCompletion` network calls to `passed = true, stars = 3`.
- [x] **Block Debug runs from Classroom Podium** (`client/app.js`): check `!isDebugRun` in `handleFinishComplete` before calling `classroomCtrl.recordRoundFinish(...)`, and reload course when disabling debug mode mid-run.

### Automated Verification
- [x] Add **2D climb tower reachability tests** and **max enemy/boss speed tests** (`<= 14 m/s`) in `src/runner_course.test.ts`.
- [x] Add regression tests for first-attempt grading and Mistake Review fallback.

---

## Wave 2 — High-Impact Bugs, iPad UX, Performance & Hardening

### Choice Walls, Sentence Bridges, Wall-Jump & Gameplay Polish
- [x] Prevent **double-jumping over Choice Walls** (`wall.height > 4.6 m` or blocking gate ceiling) and block **phase-through on `hitCooldown > 0`**.
- [x] Fix **Sentence Bridge** floating `facePlane` when `topMesh` depresses, prevent jumping the entire chasm without solving, and soften accidental edge-brush resets (require deliberate center-zone step or brief grace period).
- [x] Fix **wall-jump kick override** (respect `launchLockTimer` in air `accel`), clamp `remDy` during wall-slide, move wall-slide particles outside substep loops, and preserve exact wall-jump normal.
- [x] Fix **2D climb vine steer axis** (inverted to depth axis), **moving platform jump momentum loss**, **ice bunny-hop exploit**, **airborne `0.36 m` snap**, **boost pad masking final laser**, **TNT crate over-tall Y trigger + advancing `courseTime` + zero defusal i-frames**, **stamina `0 → 0.41` stutter loop**, **sky dome world-space normalization**, **dead `"normal"` vine garland filter**, **stacked duplicate stars** (`runner_course.ts`), **Jungle-3 boss pillar clipping**, and **`resetRunProgress` null-deref / missing resets**.
- [x] Fix **`setsna_supermoto` front-wheel teleport snap**, **Wave/Victory leg-kick**, **wing sculpting asymmetry**, and **Character Builder unsaved-draft leak + Randomize unequipping `specialSkin`**.

### Classroom, Multiplayer & Security Hardening
- [x] Fix `server.ts`: wrap `decodeURIComponent` in `try/catch`; enforce trailing `path.sep` on static path-traversal check.
- [x] Harden `src/classroom_hub.ts`: verify/rate-limit `addLoungeBonus` (no warm-up point farming), sanity-check `recordRoundFinish` elapsed time/stars, atomic temp-file writes, clean student removal on `/api/classroom/leave`.
- [x] Scope multiplayer peers by **`worldLevelId`** (not just grammar level `1..7`), sync **`specialSkin`** in `APPEARANCE_KEYS` (`client/multiplayer_client.js` & `src/multiplayer_hub.ts`), stop partial `upsertPeer` wiping names/avatars, pass real `room` in `getLocalMultiplayerPose`, block `applyNetworkSlap` inside Question/Math modals, align client/server cooldowns, verify spectator/host/energy on `power_cast`.
- [x] Fix Classroom UX bugs: pass `{ useWorldTheme: false }` consistently on non-world callers, let Teacher Host transition properly out of Title Screen after creating a room, fix QR `?join=` wiping errors/active host session, persist early-finisher state across Safari refreshes, fix clock-skew reset, guard `submitGateAnswer` against double-submit race.
- [x] Clean up dead legacy Meadow Island files (`meadow_engine.js`, `interactive_games.js`, `interiors_and_transit.js`, `vehicle_physics.js`, `villagers.js`, `grammar_stations.js`) when ready to slim down repo & build.

### iPad UI/UX Overhaul (`public/styles.css`, `index.html`, `client/app.js`)
- [x] Detect iPads properly with `(any-pointer: coarse)` + `navigator.maxTouchPoints > 0` (fixes 11" & 12.9"/13" iPad Pro with Magic Keyboard), accept `pointerType === "pen"` (Apple Pencil), and add **Controls: Auto / Touch / Keyboard** toggle.
- [x] Add **Auto-Sprint on outer joystick ring** + Sprint Hold/Toggle option + ergonomic right-thumb arc (`>= 44×44 px` touch targets everywhere, `>= 18 px` spacing, `touch-action: none`, `-webkit-tap-highlight-color: transparent`).
- [x] Morph joystick / control hints for **2D Climb Towers** (`Links / Rechts + SPRUNG`) and hide desktop key labels in Touch mode.
- [x] Switch `#world-canvas` to `100% / 100dvh`; use `calc(env(safe-area-inset-*) + 12px)`; raise all inputs/selects to `>= 16px` (prevent Safari auto-zoom); add `visualViewport` keyboard avoidance.
- [x] Fix layout & z-index collisions: stack `.host-round-bar` and `.spectator-top-bar` via flex/grid; make `.spec-runner-tabs` horizontally scrollable; collapse `.spectator-lounge-dock` by default for teacher host; scope `.title-card` 54vw split to landscape; fix `.world-level-grid` 768px breakpoint; relocate `.vocab-banner` and `.debug-badge`.
- [x] Replace `innerHTML` thrashing (`250 ms` spectator bar, `4.5 s` classroom dialog, host bar) with HTML render-cache guards / targeted DOM updates so iPad taps aren't dropped mid-frame.
- [x] Add Safari backdrop-dismiss fallback on `#classroom-dialog`; guard `:hover` styles with `@media (hover: hover) and (pointer: fine)`; add `apple-touch-icon` + 192/512px PWA manifest icons (inline SVG data URIs).

### iPad WebGL & Memory Performance
- [x] Share `texPack.deckMat` across static platforms instead of cloning per platform.
- [ ] Instance/merge stars, palm trees (31 meshes/tree → instanced), corridor walls, 2D climb backdrop, and spikes; set `matrixAutoUpdate = false` on static geometry. *(Partial: `starInst` InstancedMesh and `matrixAutoUpdate = false` done; palm/corridor/backdrop/spike instancing left for future pass.)*
- [x] Dispose `RoomEnvironment`, PMREM render target, and all engine meshes in `dispose()`.
- [x] Dispose Character Builder's second `WebGLRenderer` on `close()`.
- [x] Remove duplicate startup `loadCourseLevel()` and double/triple `CanvasTexture` rebuilds on load.
- [x] Add adaptive iPad quality tier (cap DPR to `1.5`, lightweight shadows / eco toggle).

---

## Wave 3 — Learning Depth, Curriculum Quality & Gameplay Upgrade

### Fix Existing Curriculum & Math Issues
- [x] Fix `src/math_quiz.ts`: fix `(0 × b)` decomposition hint when `a ∈ {7, 8, 9}` and unlock Level 7 difficulty (currently clamped at 6).
- [x] Fix `src/german_curriculum.ts`: tighten ambiguous prompts (`l1-t3`, `l6-t3`), add `acceptedOrders` multi-order grading (`l4-t10`, `l5-t10`, `l6-t10`), fix bilingual `hintDe`/`hintEn` split in Choice Walls & Sentence Bridges.
- [x] **Deduplicate the 5 identical world quizzes** (`ice_cave-1 === jungle-2`, `lava-1 === ice-2`, `ruins-1 === ice-3`, `ruins-2 === lava-2`, `ruins-3 === lava-3`) with `WORLD_QUIZ_VARIANTS` (50 new biome-themed tasks) wired via `server.ts`.
- [x] Scope **Blitz Lounge** to the active round level and show concise rule explanations on misses.

### New German & Math Task Types
- [x] **Morphological Cloze + Umlaut Quick-Bar** (`ä ö ü ß` + common endings `-e -en -er -es -em`).
- [x] **"Fehlerdetektiv" (Error Spotting)**: tap the single wrong word and choose the correction.
- [x] **Sentence Transformation**: drag/tap verb tokens to illustrate German *Satzklammer* (Präsens → Perfekt, Hauptsatz → `weil`-Nebensatz).
- [x] **3-Lane Sorting Gauntlet**: `SORTING_GAUNTLET_SETS` + Fehler-Tresor 3-Spuren quick-drill (`der/die/das`, `Akkusativ/Dativ`, `haben/sein`).
- [x] **Visual Preposition / Case Matcher**: inline SVG spatial diagrams (direction vs location).
- [x] **Micro-Dialogue Completion**: 2-turn contextual NPC/boss exchange.
- [x] **Leitner Spaced-Repetition "Fehler-Tresor"**: resurface missed grammar rules automatically.
- [x] **Touch-Native Math Formats**: number-line estimation slider, visual fraction/area tiles, and in-world physics word problems.

### Gameplay Upgrade
- [x] Upgrade **World Bosses** into 3-phase Grammar Bosses (locked arena, HUD boss bar using `bossNameKey`, biome attack patterns + floating 3D grammar weakpoint shields).
- [x] Replace out-of-place **blue Ice Lanes** inside Lava Volcano, Jungle, and Ruins with biome-native mechanics (bouncy mushrooms/mud, thermal updrafts/magma crusts, glyph pressure plates/sandstorms).
- [ ] Align world metadata lengths/checkpoints with actual generated courses (or tighten marathons to crisp 2–3 min rounds) + add optional personal-best ghost runner & time-trial medals. *(Partial: ghost runner & time-trial medals implemented; `worlds.js` `length`/`checkpoints` remain informational/not yet enforced in `runner_course.ts`.)*

---

## Wave 4 — SAMR Modification (M) & Redefinition (R)

### Authentic Modification (M)
- [x] **Semantic World-Shaping Gates**: linguistic choices visibly change 3D physics/geometry (`applySemanticGateEffect` hook on engine).
- [x] **Diagnostic Adaptive Scaffolding**: tag items by grammar sub-skill, `getIsomorphicTaskForSkill`, and color-coded Kasus cues.
- [x] **Live Teacher Misconception Heatmap + "Freeze & Teach" Broadcast**: persist per-task `evaluation.results` in `ClassroomHub`, show class accuracy % and top wrong distractors per gate, and let the teacher pause all iPads to discuss a tricky sentence together.
- [x] **Cooperative Classroom Mode (Default)**: let early finishers cast helpful powers (`Shield`, `Hint Ping`, `Bridge Stabilizer`, `Speed Tailwind`) and contribute to a shared Class Star Goal (teacher toggle back to Arcade Chaos Mode).

### Authentic Redefinition (R)
- [x] **Student-Authored "Baumeister" Challenge Studio**: students create biome mini-gauntlets with custom Choice Walls / Cloze / Sentence Bridges, share via 6-char code, and inspect live peer-stumble analytics.
- [x] **Collaborative Multi-Runner Syntax Relays**: `SyntaxRelayPlate` / `evaluateSyntaxRelayState` hook for parallel-lane co-op drawbridges with single-player fallback.
- [x] **Multimodal Listening & Speaking Gates**: audio-first *Hörverstehen* Choice Walls (Web Speech / TTS with 0.8×/1.0× replay) and optional Speak-to-Unlock barriers (with quiet-classroom tap fallback).
- [x] **Server-Side AI Topic-Pack Generator (`@google/genai`)**: teachers enter a classroom topic + CEFR level (`A1–B1`) to generate a structured, teacher-reviewed pack of biome-themed grammar tasks & German explanations (strictly guarded behind `GEMINI_API_KEY`).
