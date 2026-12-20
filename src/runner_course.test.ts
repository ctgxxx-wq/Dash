import test from "node:test";
import assert from "node:assert/strict";
import {
  LEVEL_DIFFICULTY_PROFILES,
  buildRunnerCourse,
  evaluateChoiceWallCollisions,
  evaluateCourseGates,
  evaluateEnemyCollisions,
  evaluateObstacleCollisions,
  evaluateSolidBlockCollisions,
  evaluateWallCollisions,
  evaluateWordSwitchStep,
  findGrabbableVine,
  getActiveClimbZone,
  getCrushingSlabStateAt,
  getDartTrapStateAt,
  getEnemyStateAt,
  getFlameJetStateAt,
  getIcicleTrapStateAt,
  getLaserTrapStateAt,
  getPistonStateAt,
  getPlatformTransformAt,
  getSeesawAngle,
  getSpikeTrapStateAt,
  getVineTipPositionAt,
  sampleCourseSurfaceAt,
  sampleCourseTrackProgress,
} from "./runner_course";
import { ClassroomHub } from "./classroom_hub";
import { MultiplayerHub } from "./multiplayer_hub";
import {
  signClassroomSessionCookie,
  verifyClassroomSessionCookie,
} from "./security";
import {
  checkMathQuizAnswer,
  generateFractionTileChallenge,
  generateMathQuizQuestion,
  generateNumberLineChallenge,
} from "./math_quiz";
import { encodeQrMatrix, renderQrSvg } from "./qr_svg";
import {
  GERMAN_GRAMMAR_STATIONS,
  KASUS_CUE_COLORS,
  LEITNER_INTERVALS_MS,
  MICRO_DIALOGUE_TASKS,
  PREPOSITION_SVG_TASKS,
  SORTING_GAUNTLET_SETS,
  TOTAL_GRAMMAR_LEVELS,
  VOCAB_ORBS_BY_LEVEL,
  WORLD_QUIZ_VARIANTS,
  createLeitnerState,
  evaluateStationSubmission,
  evaluateTaskAnswer,
  evaluateWorldTaskAnswer,
  getIsomorphicTaskForSkill,
  getKasusCueColor,
  getLeitnerDueIds,
  getPublicStations,
  getPublicWorldLevelStation,
  getTaskSkillTag,
  getWorldLevelTasks,
  recordLeitnerResult,
} from "./german_curriculum";
import {
  WORLDS,
  WORLD_PROGRESS_STORAGE_KEY,
  buildWorldCourseOptions,
  createDefaultWorldProgress,
  getBestTime,
  getNextWorldLevel,
  getWorldById,
  getWorldLevel,
  isWorldLevelUnlocked,
  isWorldUnlocked,
  loadWorldProgress,
  recordWorldLevelClear,
  saveWorldProgress,
  SETSNA_SUPERMOTO_SKIN_ID,
  loadUnlockedSkins,
  saveUnlockedSkins,
  verifyDebugPassword,
  verifySkinUnlockCode,
} from "../client/worlds.js";

test("all 7 winding courses build 10 gates, turns, ramps, jump pads, crumbling stones, and Crash-style enemies", () => {
  assert.equal(TOTAL_GRAMMAR_LEVELS, 7);
  assert.equal(GERMAN_GRAMMAR_STATIONS.length, 7);

  for (let lvl = 1; lvl <= 7; lvl++) {
    const station = GERMAN_GRAMMAR_STATIONS.find((s) => s.level === lvl);
    assert.ok(station && station.tasks.length >= 10, `Curriculum level ${lvl} must have >= 10 tasks`);

    const course = buildRunnerCourse(lvl);
    assert.equal(course.level, lvl);
    assert.equal(course.gates.length, 10, `Level ${lvl} must have 10 question gates`);
    assert.ok(course.platforms.length >= 24, `Level ${lvl} should have multi-segment 10-gate course`);
    assert.ok(course.totalLength >= 380, `Level ${lvl} should have 3x expanded track length (>= 380m)`);
    assert.ok(course.obstacles.length >= 8, `Level ${lvl} should have >= 8 obstacles`);
    assert.ok(course.enemies.length >= 8, `Level ${lvl} must include >= 8 monsters`);
    assert.ok(course.climbZones.length >= 1, `Level ${lvl} must include >= 1 vertical 2D climb zone`);

    // Must feature turns (yaw != 0), ramps, jump pads, narrow choke bridges, and crumbling platforms
    assert.ok(
      course.platforms.some((p) => Math.abs(p.yaw || 0) > 0.2),
      `Level ${lvl} must include left/right turns`,
    );
    assert.ok(
      course.platforms.some((p) => p.kind === "ramp"),
      `Level ${lvl} must include sloped ramps`,
    );
    assert.ok(
      course.platforms.some((p) => p.kind === "crumbling"),
      `Level ${lvl} must include crumbling stepping platforms`,
    );
    assert.ok(
      course.platforms.some((p) => p.kind === "static" && p.width <= 10.0),
      `Level ${lvl} must include 20-player narrow choke bridges (Engstellen <= 10m vs 22m roads)`,
    );
    assert.ok(
      course.platforms.some((p) => p.kind === "static" && p.width >= 20.0),
      `Level ${lvl} must include ultra-wide main roads (>= 20m) for 20 students`,
    );
    assert.ok(
      course.climbZones.some((z) => z.corridorWidth >= 10.0),
      `Level ${lvl} 2D climb ledges must be wide enough (>= 10m) for 20 students`,
    );
    assert.ok(
      course.obstacles.some((o) => o.kind === "jumppad"),
      `Level ${lvl} must include jump pads`,
    );

    // Every platform, gate, and finish stays inside [-820, 820] (within MultiplayerHub [-900, 900])
    for (const p of course.platforms) {
      assert.ok(
        Math.abs(p.x) <= 820 && Math.abs(p.z) <= 820,
        `Level ${lvl} platform ${p.id} out of bounds: (${p.x}, ${p.z})`,
      );
    }

    // Every pendulum must clear the track floor by at least 0.3m at lowest arc
    for (const obs of course.obstacles) {
      if (obs.kind === "pendulum") {
        const clear = (obs.pivotHeight || 0) - (obs.armLength || 0) - (obs.hammerRadius || 0);
        assert.ok(clear >= 0.3, `Level ${lvl} pendulum ${obs.id} clearance ${clear.toFixed(2)}m too low`);
      }
    }

    // Spawn must sit solidly on a wide 20-player starting platform
    const spawnSurface = sampleCourseSurfaceAt(
      course,
      course.spawn.x,
      course.spawn.y,
      course.spawn.z,
      0.4,
      0,
    );
    assert.ok(spawnSurface, `Level ${lvl} spawn must be on solid ground`);
    assert.ok(spawnSurface.platform.width >= 14, `Level ${lvl} spawn platform must be wide (>= 14m) for 20 students`);

    // Every question gate and the finish podium must rest on solid platforms, and have ordered progressPct
    let prevPct = 0;
    for (const gate of course.gates) {
      const surf = sampleCourseSurfaceAt(course, gate.x, gate.y, gate.z, 0.4, 0);
      assert.ok(surf, `Level ${lvl} gate ${gate.index} must rest on platform`);
      assert.ok(
        gate.progressPct > prevPct && gate.progressPct < 1,
        `Level ${lvl} gate ${gate.index} progressPct valid`,
      );
      prevPct = gate.progressPct;
    }
    const finSurf = sampleCourseSurfaceAt(
      course,
      course.finish.x,
      course.finish.y,
      course.finish.z,
      0.4,
      0,
    );
    assert.ok(finSurf, `Level ${lvl} finish podium must rest on platform`);

    // Level must include >= 5 escalating countdown TNT crates and Vocab & Tip orbs resting on solid platforms
    assert.ok(course.tntCrates.length >= 5, `Level ${lvl} must include >= 5 TNT crates`);
    const expectedTntSec = LEVEL_DIFFICULTY_PROFILES[lvl].tntCountdownSec;
    for (const crate of course.tntCrates) {
      assert.equal(
        crate.countdownSec,
        expectedTntSec,
        `Level ${lvl} TNT crate ${crate.id} must have ${expectedTntSec}s countdown`,
      );
      const crateSurf = sampleCourseSurfaceAt(course, crate.x, crate.y, crate.z, 0.35, 0);
      assert.ok(crateSurf, `Level ${lvl} TNT crate ${crate.id} must rest on solid platform`);
    }

    assert.ok(course.vocabOrbs.length >= 3, `Level ${lvl} must include >= 3 vocab & tip orbs`);
    for (const orb of course.vocabOrbs) {
      assert.ok(orb.termDe.length > 0 && orb.tipDe.length > 0 && orb.tipEn.length > 0);
      const orbSurf = sampleCourseSurfaceAt(course, orb.x, orb.y - 1.2, orb.z, 0.35, 0);
      assert.ok(orbSurf, `Level ${lvl} vocab orb ${orb.id} must hover over a solid platform`);
    }
  }
});

test("crumbling platforms vanish when marked collapsed in collapsedPlatformIds", () => {
  const course = buildRunnerCourse(1);
  const crumb = course.platforms.find((p) => p.kind === "crumbling");
  assert.ok(crumb, "Level 1 must include crumbling stepping stones");

  const solidHit = sampleCourseSurfaceAt(course, crumb.x, crumb.y + 0.1, crumb.z, 0.4, 0);
  assert.ok(solidHit, "Crumbling stone supports player initially");

  const collapsed = new Set<string>([crumb.id]);
  const missingHit = sampleCourseSurfaceAt(course, crumb.x, crumb.y + 0.1, crumb.z, 0.4, 0, collapsed);
  assert.equal(missingHit, null, "Collapsed crumbling stone must not support player");
});

test("Crash-style patrolling enemies bounce when stomped from above and knock back on side impact", () => {
  const course = buildRunnerCourse(1);
  const enemy = course.enemies[0];
  assert.ok(enemy, "Course must have enemies");

  const es0 = getEnemyStateAt(enemy, 0);
  const es1 = getEnemyStateAt(enemy, 0.75);
  assert.ok(Math.hypot(es1.x - es0.x, es1.z - es0.z) > 0.05, "Enemy must patrol along its track");

  // Stomping downward from slightly above bounces upward
  const stompHit = evaluateEnemyCollisions(
    course,
    es0.x,
    es0.y + 0.85,
    es0.z,
    -5.0,
    0.38,
    1.7,
    0,
  );
  assert.equal(stompHit?.enemyId, enemy.id);
  assert.equal(stompHit?.interaction, "stomp");
  assert.ok(stompHit && stompHit.bounceVy >= 12);

  // Side collision knocks runner away
  const sideHit = evaluateEnemyCollisions(
    course,
    es0.x + 0.35,
    es0.y + 0.1,
    es0.z,
    0,
    0.38,
    1.7,
    0,
  );
  assert.equal(sideHit?.enemyId, enemy.id);
  assert.equal(sideHit?.interaction, "hit");
  assert.ok(sideHit && sideHit.knockVy > 5);
});

test("lateral moving bridges oscillate perpendicular to rotated track heading and carry surface velocity", () => {
  const course = buildRunnerCourse(1);
  const mov = course.platforms.find((p) => p.kind === "moving" && p.moveAxis === "lateral");
  assert.ok(mov, "Course should include lateral moving platforms");
  assert.equal(mov.moveAxis, "lateral");

  const t0 = getPlatformTransformAt(mov, 0);
  const t1 = getPlatformTransformAt(mov, 0.6);
  const distMoved = Math.hypot(t1.x - t0.x, t1.z - t0.z);
  assert.ok(distMoved > 0.05, "Lateral bridge should oscillate");
  assert.ok(Math.hypot(t1.x - mov.x, t1.z - mov.z) <= (mov.moveAmp || 0) + 1e-6);

  const surf = sampleCourseSurfaceAt(course, t1.x, t1.y, t1.z, 0.38, 0.6);
  assert.ok(surf);
  assert.equal(surf.platform.id, mov.id);
  assert.equal(surf.carryVx, t1.vx);
  assert.equal(surf.carryVz, t1.vz);
});

test("rotated ramps interpolate elevation smoothly along heading and polyline progress tracks turns", () => {
  const course = buildRunnerCourse(1);
  const ramp = course.platforms.find((p) => p.kind === "ramp" && Math.abs(p.yaw || 0) > 0.5);
  assert.ok(ramp, "Level 1 should have a turned ramp");

  const yaw = ramp.yaw || 0;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const entrySurf = sampleCourseSurfaceAt(
    course,
    ramp.x - fx * (ramp.length * 0.4),
    (ramp.yStart ?? 0) + 0.2,
    ramp.z - fz * (ramp.length * 0.4),
    0.35,
    0,
  );
  const exitSurf = sampleCourseSurfaceAt(
    course,
    ramp.x + fx * (ramp.length * 0.4),
    (ramp.yEnd ?? 0) + 0.2,
    ramp.z + fz * (ramp.length * 0.4),
    0.35,
    0,
  );
  assert.ok(entrySurf && exitSurf);
  assert.ok(exitSurf.surfaceY > entrySurf.surfaceY + 0.5, "Ramp exit must be higher than entry");

  const startProg = sampleCourseTrackProgress(course, course.spawn.x, course.spawn.z);
  const endProg = sampleCourseTrackProgress(course, course.finish.x, course.finish.z);
  assert.ok(startProg.progressPct <= 0.08);
  assert.ok(endProg.progressPct >= 0.92);
});

test("cannot finish level until all 10 rotated question gates are answered", () => {
  const course = buildRunnerCourse(1);
  const answered = new Set<string>();

  const gate0 = course.gates[0];
  const checkAtGate0 = evaluateCourseGates(course, gate0.z, gate0.x, answered, gate0.y);
  assert.equal(checkAtGate0.triggeredGate?.index, 0);
  assert.equal(checkAtGate0.canCrossFinish, false);

  // Even at finish coordinates, finish is locked if only 9/10 answered
  for (let i = 0; i < 9; i++) {
    answered.add(course.gates[i].taskId);
  }
  const partialCheck = evaluateCourseGates(
    course,
    course.finish.z,
    course.finish.x,
    answered,
    course.finish.y,
  );
  assert.equal(partialCheck.canCrossFinish, false);
  assert.equal(partialCheck.reachedFinish, false);

  // Answering all 10 unlocks finish arch
  answered.add(course.gates[9].taskId);
  const completeCheck = evaluateCourseGates(
    course,
    course.finish.z,
    course.finish.x,
    answered,
    course.finish.y,
  );
  assert.equal(completeCheck.canCrossFinish, true);
  assert.equal(completeCheck.reachedFinish, true);
});

test("obstacle collision detects jump pads, boost pads, and hazard knockback", () => {
  const course = buildRunnerCourse(1);

  const jpad = course.obstacles.find((o) => o.kind === "jumppad");
  assert.ok(jpad, "Level 1 must have a jump pad");
  const jpadHit = evaluateObstacleCollisions(course, jpad.x, jpad.y, jpad.z, 0.4, 1.6, 0);
  assert.equal(jpadHit?.kind, "jumppad");
  assert.equal(jpadHit?.isHazard, false);
  assert.ok(jpadHit && jpadHit.knockVy >= 15, "Jump pad launches upward");

  const boost = course.obstacles.find((o) => o.kind === "boost");
  assert.ok(boost);
  const boostHit = evaluateObstacleCollisions(course, boost.x, boost.y, boost.z, 0.38, 1.8, 0);
  assert.equal(boostHit?.kind, "boost");
  assert.equal(boostHit?.isHazard, false);

  const spinner = course.obstacles.find((o) => o.kind === "spinner");
  assert.ok(spinner);
  const spinHit = evaluateObstacleCollisions(course, spinner.x, spinner.y, spinner.z, 0.38, 1.8, 0);
  assert.equal(spinHit?.kind, "spinner");
  assert.equal(spinHit?.isHazard, true);
  assert.ok(spinHit && spinHit.knockVy > 0);
});

test("ClassroomHub host can toggle slapEnabled setting with valid hostToken", () => {
  const events: Array<{ code: string; payload: unknown }> = [];
  const hub = new ClassroomHub({
    onRoomEvent: (code, payload) => events.push({ code, payload }),
  });

  const created = hub.createRoom("Klasse Test", { slapEnabled: false });
  assert.equal(created.room.slapEnabled, false);
  assert.equal(hub.isSlapEnabled(created.room.code), false);

  const badUpdate = hub.updateRoomSettings(created.room.code, "wrong-token", { slapEnabled: true });
  assert.equal(badUpdate.ok, false);
  if (!badUpdate.ok) assert.equal(badUpdate.status, 403);
  assert.equal(hub.isSlapEnabled(created.room.code), false);

  const goodUpdate = hub.updateRoomSettings(created.room.code, created.hostToken, { slapEnabled: true });
  assert.equal(goodUpdate.ok, true);
  if (goodUpdate.ok) assert.equal(goodUpdate.room.slapEnabled, true);
  assert.equal(hub.isSlapEnabled(created.room.code), true);
  assert.ok(
    events.some(
      (ev) =>
        ev.code === created.room.code &&
        (ev.payload as { type?: string; slapEnabled?: boolean })?.type === "mp_room_settings" &&
        (ev.payload as { slapEnabled?: boolean })?.slapEnabled === true,
    ),
  );
});

test("Math quiz generator produces 4 distinct options, German hintDe, and verifiable correct answer", () => {
  for (let lvl = 1; lvl <= 7; lvl++) {
    const q = generateMathQuizQuestion(lvl);
    assert.ok(q.prompt.includes("= ?"));
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.options.includes(q.correctAnswer));
    assert.ok(q.hint.length > 3 && q.hintDe.length > 3, `Level ${lvl} math question must include DE & EN hints`);
    assert.equal(checkMathQuizAnswer(q, q.correctAnswer), true);
    const wrong = q.options.find((opt) => opt !== q.correctAnswer)!;
    assert.equal(checkMathQuizAnswer(q, wrong), false);
  }
});

test("Public grammar stations and answer checks expose German hints and explanations for all 70 tasks", () => {
  const pub = getPublicStations();
  assert.equal(pub.length, 7);
  for (const st of pub) {
    assert.ok((VOCAB_ORBS_BY_LEVEL[st.level] || []).length >= 3);
    assert.equal(st.tasks.length, 10);
    for (const task of st.tasks) {
      assert.ok(task.promptHintDe.length > 4, `Missing German hint on ${task.id}`);
      const evalRes = evaluateTaskAnswer(st.id, task.id, "__wrong__");
      assert.equal(evalRes.ok, true);
      if (evalRes.ok) {
        assert.ok(evalRes.explanationDe.length > 6, `Missing German explanation on ${task.id}`);
      }
    }
  }
});

test("QR SVG encoder generates valid finder squares and SVG markup for iPad join URLs", () => {
  const sampleUrl = "https://ais-pre-example-classroom-host.run.app/?join=K7M4P2";
  const mat = encodeQrMatrix(sampleUrl);
  assert.ok(mat.size >= 21);
  // Top-left finder corner (0,0)..(6,6) outer ring dark
  assert.equal(mat.modules[0], 1);
  assert.equal(mat.modules[6], 1);
  assert.equal(mat.modules[3 * mat.size + 3], 1); // center dark module of finder

  const svg = renderQrSvg(sampleUrl, { sizePx: 140 });
  assert.ok(svg.startsWith("<svg "));
  assert.ok(svg.includes('viewBox="0 0 '));
  assert.ok(svg.includes("<path d=\"M"));
});

test("20-player wide courses include seesaws, conveyor belts, ice slides, hex tiles, and boxing-glove pistons with strong knockback", () => {
  const seenKinds = new Set<string>();
  const seenObstacles = new Set<string>();

  for (let lvl = 1; lvl <= 6; lvl++) {
    const course = buildRunnerCourse(lvl);
    for (const p of course.platforms) seenKinds.add(p.kind);
    for (const o of course.obstacles) seenObstacles.add(o.kind);

    // Every spinner, pendulum, bumper, piston, and enemy has boosted knockback (>= 20)
    for (const enemy of course.enemies) {
      assert.ok(enemy.knockForce >= 20, `Level ${lvl} enemy ${enemy.id} must have strong knockForce`);
    }
  }

  for (const reqKind of ["seesaw", "conveyor", "ice", "hex"]) {
    assert.ok(seenKinds.has(reqKind), `Courses must include platform kind "${reqKind}"`);
  }
  assert.ok(seenObstacles.has("piston"), "Courses must include boxing-glove piston obstacles");

  // Seesaw tilt & lateral slide carry velocity
  const c1 = buildRunnerCourse(1);
  const seesaw = c1.platforms.find((p) => p.kind === "seesaw");
  assert.ok(seesaw, "Level 1 must include a seesaw beam");
  const angle1 = getSeesawAngle(seesaw, 0.7);
  const angle2 = getSeesawAngle(seesaw, 2.2);
  assert.notEqual(angle1, angle2);

  // Conveyor carries runner velocity and ice lowers friction to ~0.14
  let foundIce = false;
  let foundConveyor = false;
  let foundHex = false;
  let foundPiston = false;
  for (let lvl = 1; lvl <= 6; lvl++) {
    const c = buildRunnerCourse(lvl);
    const ice = c.platforms.find((p) => p.kind === "ice");
    if (ice && !foundIce) {
      foundIce = true;
      const iceSurf = sampleCourseSurfaceAt(c, ice.x, ice.y, ice.z, 0.35, 0);
      assert.ok(iceSurf && iceSurf.friction < 0.3, "Ice surface must have slippery low friction");
    }
    const conv = c.platforms.find((p) => p.kind === "conveyor");
    if (conv && !foundConveyor) {
      foundConveyor = true;
      const convSurf = sampleCourseSurfaceAt(c, conv.x, conv.y, conv.z, 0.35, 0);
      assert.ok(convSurf && Math.hypot(convSurf.carryVx, convSurf.carryVz) >= 3.0, "Conveyor must impart surface velocity");
    }
    const hex = c.platforms.find((p) => p.kind === "hex");
    if (hex && !foundHex) {
      foundHex = true;
      const hexSolid = sampleCourseSurfaceAt(c, hex.x, hex.y, hex.z, 0.35, 0);
      assert.ok(hexSolid, "Hex tile supports player before collapse");
      const hexBroken = sampleCourseSurfaceAt(c, hex.x, hex.y, hex.z, 0.35, 0, new Set([hex.id]));
      assert.equal(hexBroken, null, "Collapsed hex tile disappears cleanly");
    }
    const pist = c.obstacles.find((o) => o.kind === "piston");
    if (pist && !foundPiston) {
      foundPiston = true;
      const ps = getPistonStateAt(pist, 0.5);
      const pHit = evaluateObstacleCollisions(c, ps.headX, pist.y + 0.5, ps.headZ, 0.38, 1.7, 0.5);
      assert.equal(pHit?.kind, "piston");
      assert.equal(pHit?.isHazard, true);
      assert.ok(pHit && Math.hypot(pHit.knockVx, pHit.knockVz) >= 22, "Piston strike knocks player far sideways");
    }
  }
  assert.ok(foundIce && foundConveyor && foundHex && foundPiston);
});

test("SAMR Modification M: Choice Walls shatter on right panel and bounce on wrong panel; Sentence Bridges unlock Gate 10 progressively", () => {
  for (let lvl = 1; lvl <= 7; lvl++) {
    const course = buildRunnerCourse(lvl);
    assert.equal(course.choiceWalls.length, 3, `Level ${lvl} must have 3 in-world Choice Walls (gates 2, 5, 8)`);
    assert.equal(course.wordSwitches.length, 1, `Level ${lvl} must have 1 in-world Sentence Bridge before Gate 10`);

    // Choice Wall check
    const wall = course.choiceWalls[0];
    const rightPanel = wall.panels.find((p) => p.isCorrect);
    const wrongPanel = wall.panels.find((p) => !p.isCorrect);
    assert.ok(rightPanel && wrongPanel);

    const yaw = wall.yaw || 0;
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);

    const wrongHit = evaluateChoiceWallCollisions(
      course,
      wall.x + rx * wrongPanel.localX,
      wall.y + 0.2,
      wall.z + rz * wrongPanel.localX,
      0.38,
      new Set(),
    );
    assert.ok(wrongHit && !wrongHit.isCorrect, "Wrong door panel triggers knockback");
    assert.ok(Math.hypot(wrongHit.knockVx, wrongHit.knockVz) >= 12);

    const rightHit = evaluateChoiceWallCollisions(
      course,
      wall.x + rx * rightPanel.localX,
      wall.y + 0.2,
      wall.z + rz * rightPanel.localX,
      0.38,
      new Set(),
    );
    assert.ok(rightHit && rightHit.isCorrect, "Right door panel passes cleanly");

    // Modal gate evaluation skips choice_wall and word_bridge gates cleanly
    const wallGateCheck = evaluateCourseGates(course, wall.z, wall.x, new Set(), wall.y);
    assert.equal(wallGateCheck.triggeredGate, null, "Choice wall gate does not hijack run with modal");

    // Sentence Bridge check: stepping plates in correct order reveals bridge planks step by step
    const ws = course.wordSwitches[0];
    const bridgePlanks = course.platforms.filter(
      (p) => p.kind === "bridge_segment" && p.taskId === ws.taskId,
    );
    assert.equal(bridgePlanks.length, ws.correctOrder.length);

    // Initially bridge planks do not support player
    const firstPlank = bridgePlanks[0];
    const emptyGap = sampleCourseSurfaceAt(course, firstPlank.x, firstPlank.y, firstPlank.z, 0.35, 0, new Set(), new Map());
    assert.equal(emptyGap, null, "Bridge gap is open before stepping on plates");

    const stepsMap = new Map<string, number>();
    const usedIds = new Set<string>();
    for (let stepIdx = 0; stepIdx < ws.correctOrder.length; stepIdx++) {
      const targetPlate = ws.plates.find(
        (pl) => pl.expectedIndices.includes(stepIdx) && !usedIds.has(pl.id),
      );
      assert.ok(targetPlate, `Level ${lvl} step ${stepIdx} must find matching word plate`);
      usedIds.add(targetPlate.id);
      const stepRes = evaluateWordSwitchStep(course, targetPlate.x, targetPlate.y, targetPlate.z, 0.38, stepsMap);
      assert.ok(stepRes && stepRes.matched, `Level ${lvl} plate ${targetPlate.word} matches step ${stepIdx}`);
      assert.equal(stepRes.completed, stepIdx === ws.correctOrder.length - 1);
      stepsMap.set(ws.taskId, stepIdx + 1);
    }

    // After completing all steps, all bridge segments support player
    for (const seg of bridgePlanks) {
      const supported = sampleCourseSurfaceAt(course, seg.x, seg.y, seg.z, 0.35, 0, new Set(), stepsMap);
      assert.ok(supported, `Level ${lvl} bridge segment ${seg.id} solid once completed`);
    }
  }
});

test("giant icy seesaws match Three.js tilt sign, all 4 monster types appear, and 2D climb zones switch cleanly", () => {
  const seenEnemies = new Set<string>();
  for (let lvl = 1; lvl <= 6; lvl++) {
    const course = buildRunnerCourse(lvl);
    for (const en of course.enemies) seenEnemies.add(en.kind);
  }
  for (const reqKind of ["patrol_bot", "charger_beetle", "hopper_slime", "roller_golem"]) {
    assert.ok(seenEnemies.has(reqKind), `Courses must include monster kind "${reqKind}"`);
  }

  // Verify icy seesaw height sign matches mesh.rotation.z = +theta (+lx * sin(theta))
  const c1 = buildRunnerCourse(1);
  const seesaw = c1.platforms.find((p) => p.kind === "seesaw");
  assert.ok(seesaw && seesaw.width >= 14, "Seesaw should be enlarged and present");
  const testT = 0.7;
  const theta = getSeesawAngle(seesaw, testT);
  assert.ok(Math.abs(theta) > 0.05);
  const rx = Math.cos(seesaw.yaw || 0);
  const rz = -Math.sin(seesaw.yaw || 0);
  const offsetLat = 4.0;
  const ssSurf = sampleCourseSurfaceAt(
    c1,
    seesaw.x + rx * offsetLat,
    seesaw.y + offsetLat * Math.sin(theta),
    seesaw.z + rz * offsetLat,
    0.35,
    testT,
  );
  assert.ok(ssSurf, "Player standing on tilted icy seesaw plank is supported");
  assert.ok(ssSurf.friction < 0.3, "Seesaw surface has icy low friction");
  const expectedY = seesaw.y + offsetLat * Math.sin(theta);
  assert.ok(Math.abs(ssSurf.surfaceY - expectedY) < 0.02, "Seesaw height sign matches Three.js rotation.z");

  // Verify 2D Climb Zone activation inside tower and exit at summit
  const cz = c1.climbZones[0];
  assert.ok(cz, "Level 1 must expose a climb zone");
  const insideCz = getActiveClimbZone(c1, cz.x, cz.yBase + 3.5, cz.z);
  assert.equal(insideCz?.id, cz.id);
  const fx = -Math.sin(cz.yaw || 0);
  const fz = -Math.cos(cz.yaw || 0);
  const highJumpMidTower = getActiveClimbZone(
    c1,
    cz.x + fx * (cz.length * 0.2),
    cz.yTop + 8.0,
    cz.z + fz * (cz.length * 0.2),
  );
  assert.equal(highJumpMidTower?.id, cz.id, "High jump pad arcs above yTop must stay inside 2D climb zone");
  const atSummit = getActiveClimbZone(
    c1,
    cz.x + fx * (cz.length * 0.5 - 1.5),
    cz.yTop,
    cz.z + fz * (cz.length * 0.5 - 1.5),
  );
  assert.equal(atSummit, null, "Reaching summit exits 2D climb camera back to 3D runner view");
});

test("multiplayer gate isolation: student gate answers remain strictly per-student and never unlock peers' gates", () => {
  const events: Array<{ code: string; payload: unknown }> = [];
  const hub = new ClassroomHub({
    onRoomEvent: (code, payload) => events.push({ code, payload }),
  });

  const roomRes = hub.createRoom("Isolierte Klasse", { slapEnabled: false });
  const code = roomRes.room.code;
  const studentA = hub.joinStudent(code, { name: "Anna", color: "#ef4444" });
  const studentB = hub.joinStudent(code, { name: "Ben", color: "#3b82f6" });
  assert.equal(studentA.ok, true);
  assert.equal(studentB.ok, true);
  if (!studentA.ok || !studentB.ok) return;

  // Build valid answers for Station 1 and submit ONLY as Student A
  const st1 = GERMAN_GRAMMAR_STATIONS[0];
  const answersA: Record<string, unknown> = {};
  for (const task of st1.tasks) {
    answersA[task.id] = task.kind === "choice" ? task.correctAnswer : task.correctOrder;
  }
  const progA = hub.submitStationAttempt(code, {
    studentId: studentA.student.id,
    studentToken: studentA.studentToken,
    stationId: st1.id,
    answers: answersA,
  });
  assert.equal(progA.ok, true);

  // Student B still starts at Level 1 with zero completed stations and cannot inherit Anna's answers
  const roster = hub.getRoomSummary(code);
  assert.ok(roster);
  const annaRow = roster.students.find((s) => s.id === studentA.student.id);
  const benRow = roster.students.find((s) => s.id === studentB.student.id);
  assert.equal(annaRow?.unlockedLevel, 2);
  assert.equal(benRow?.unlockedLevel, 1);
  assert.equal(benRow?.completedStationIds.length, 0);

  // Verify local gate evaluation for Ben stays completely locked even though Anna finished
  const course = buildRunnerCourse(1);
  const benAnswered = new Set<string>();
  const benGateEval = evaluateCourseGates(course, course.finish.z, course.finish.x, benAnswered, course.finish.y);
  assert.equal(benGateEval.canCrossFinish, false);
  assert.equal(benGateEval.answeredCount, 0);

  // Verify no broadcast event contains any gate-unlock or answeredTaskIds command
  for (const ev of events) {
    const p = ev.payload as Record<string, unknown>;
    assert.equal("unlockedGateIndex" in p, false);
    assert.equal("answeredTaskIds" in p, false);
  }
});

test("MultiplayerHub keeps peers visible with unclipped wide-world (-900..900) poses and distant slap targeting", () => {
  const mpHub = new MultiplayerHub({ isSlapEnabled: () => true });
  try {
    const joinA = mpHub.handleHttpSync({
      events: [
        {
          t: "hello",
          name: "Lina",
          roomCode: "KLASSE4A",
          level: 2,
          mode: "walk",
          x: -520,
          y: 12.5,
          z: -640,
          yaw: 0,
          pitch: 0,
          vx: 0,
          vz: 0,
          anim: "idle",
          ride: null,
          seat: 0,
          room: null,
        },
      ],
    });
    assert.equal(joinA.ok, true);
    const welcomeA = joinA.messages.find((m) => (m as { type?: string }).type === "mp_welcome") as
      | { selfId: string; players: unknown[] }
      | undefined;
    assert.ok(welcomeA);

    const joinB = mpHub.handleHttpSync({
      events: [
        {
          t: "hello",
          name: "Timo",
          roomCode: "KLASSE4A",
          level: 2,
          mode: "walk",
          x: -521.5,
          y: 12.5,
          z: -641.2,
          yaw: 0,
          pitch: 0,
          vx: 0,
          vz: 0,
          anim: "walk",
          ride: null,
          seat: 0,
          room: null,
        },
      ],
    });
    assert.equal(joinB.ok, true);
    const welcomeB = joinB.messages.find((m) => (m as { type?: string }).type === "mp_welcome") as
      | {
          selfId: string;
          players: Array<{ id: string; name: string; x: number; z: number; room: string | null; level?: number }>;
        }
      | undefined;
    assert.ok(welcomeB && welcomeB.players.length === 1);
    const linaInWelcome = welcomeB.players[0];
    assert.equal(linaInWelcome.name, "Lina");
    assert.equal(linaInWelcome.x, -520);
    assert.equal(linaInWelcome.z, -640);
    assert.equal(linaInWelcome.room, null);
    assert.equal(linaInWelcome.level, 2);

    // Move B even further along wide course and check A receives exact unclipped mp_pose with level
    mpHub.handleHttpSync({
      sessionId: joinB.sessionId,
      events: [
        {
          t: "pose",
          mode: "walk",
          x: -521.2,
          y: 12.5,
          z: -641.0,
          yaw: 0,
          pitch: 0,
          vx: 26.5,
          vz: -24.5,
          anim: "run",
          ride: null,
          seat: 0,
          room: null,
          level: 2,
        },
      ],
    });

    const pollA = mpHub.handleHttpSync({ sessionId: joinA.sessionId, events: [] });
    const poseMsg = pollA.messages.find((m) => (m as { type?: string }).type === "mp_pose") as
      | { x: number; z: number; vx: number; vz: number; room: string | null; level?: number }
      | undefined;
    assert.ok(poseMsg, "Student A must receive Student B pose");
    assert.equal(poseMsg.x, -521.2);
    assert.equal(poseMsg.z, -641.0);
    assert.equal(poseMsg.vx, 26.5);
    assert.equal(poseMsg.room, null);
    assert.equal(poseMsg.level, 2);

    // Slap far down the wide course (-520, -640) must find and knock Student B cleanly
    const slapRes = mpHub.handleHttpSync({
      sessionId: joinA.sessionId,
      events: [
        {
          t: "slap",
          x: -520,
          y: 12.5,
          z: -640,
          yaw: 0.78,
          dirX: -0.7,
          dirZ: -0.7,
          level: 2,
        },
      ],
    });
    const slapBroadcast = slapRes.messages.find((m) => (m as { type?: string }).type === "mp_slap") as
      | { targetId: string | null; ax: number; az: number }
      | undefined;
    assert.ok(slapBroadcast, "Slap event must broadcast");
    assert.equal(slapBroadcast.targetId, welcomeB.selfId);
    assert.equal(slapBroadcast.ax, -520);
    assert.equal(slapBroadcast.az, -640);
  } finally {
    mpHub.dispose();
  }
});

test("complex 2D vertical climb tower includes forward shuttle, mid-climb checkpoint, Y-elevator, and wall-jump chimney", () => {
  const c1 = buildRunnerCourse(1);
  const cz = c1.climbZones[0];
  assert.ok(cz, "Level 1 must expose an expanded 2D climb zone");
  assert.ok(cz.corridorWidth >= 12.0, "2D climb decks must remain wide (>= 12m) for 20 students");
  assert.ok(cz.yTop - cz.yBase >= 22.0, "Multi-tier 2D tower should climb >= 22m");

  // Forward-gliding shuttle inside 2D tower
  const shuttle = c1.platforms.find((p) => p.kind === "moving" && p.moveAxis === "forward");
  assert.ok(shuttle, "2D climb tower must include a forward-gliding shuttle platform");
  const sh0 = getPlatformTransformAt(shuttle, 0);
  const sh1 = getPlatformTransformAt(shuttle, 0.7);
  assert.ok(Math.hypot(sh1.x - sh0.x, sh1.z - sh0.z) > 0.2, "Forward shuttle moves along track axis");

  // Vertical Y-elevator inside 2D tower with vertical carry velocity
  const elevator = c1.platforms.find((p) => p.kind === "moving" && p.moveAxis === "y");
  assert.ok(elevator, "2D climb tower must include a vertical Y-elevator route");
  const elTransform = getPlatformTransformAt(elevator, 0.35);
  const elSurf = sampleCourseSurfaceAt(c1, elTransform.x, elTransform.y + 0.1, elTransform.z, 0.4, 0.35);
  assert.ok(elSurf && Math.abs(elSurf.carryVy) > 0.5, "Elevator surface reports vertical carry velocity");

  // Standalone mid-climb checkpoint pad inside active 2D zone
  const midCp = c1.platforms.find((p) => p.midClimbCheckpoint);
  assert.ok(midCp, "2D climb tower must include a standalone mid-climb checkpoint pad");
  const midZone = getActiveClimbZone(c1, midCp.x, midCp.y + 0.2, midCp.z);
  assert.equal(midZone?.id, cz.id, "Mid-climb checkpoint stays inside 2D climb camera zone");

  // Wall-jump chimney walls & lateral push-out collision math
  const jumpWalls = c1.walls.filter((w) => w.wallJump);
  assert.ok(jumpWalls.length >= 2, "2D climb tower must provide twin wall-jump chimney walls");
  const targetWall = jumpWalls[0];
  const fx = -Math.sin(targetWall.yaw || 0);
  const fz = -Math.cos(targetWall.yaw || 0);
  const wHit = evaluateWallCollisions(
    c1,
    targetWall.x + fx * (targetWall.length * 0.35),
    targetWall.y + 1.5,
    targetWall.z + fz * (targetWall.length * 0.35),
    0.42,
    1.55,
  );
  assert.ok(wHit, "Touching chimney wall registers solid collision");
  assert.equal(wHit?.canWallJump, true);
  assert.ok(Math.hypot(wHit!.nx, wHit!.nz) > 0.99, "Wall collision returns unit push-out normal");
});

test("classroom login tokens and HttpOnly signed session cookies resist impersonation and preserve host rights", () => {
  const hub = new ClassroomHub();
  const created = hub.createRoom("Sichere Klasse 4b", { slapEnabled: true });
  const code = created.room.code;

  const joined = hub.joinStudent(code, { name: "Mila", color: "#22c55e" });
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  assert.ok(joined.studentToken.length >= 16);

  // Public summary must NEVER expose studentToken or hostToken
  const summary = hub.getRoomSummary(code);
  assert.ok(summary);
  assert.equal("hostToken" in (summary as unknown as Record<string, unknown>), false);
  const pubMila = summary.students.find((s) => s.id === joined.student.id) as unknown as Record<string, unknown>;
  assert.equal("studentToken" in pubMila, false);

  // Resuming without valid studentToken is rejected (403)
  const hijackResume = hub.joinStudent(code, {
    name: "Mila",
    studentId: joined.student.id,
    studentToken: "forged-token",
  });
  assert.equal(hijackResume.ok, false);
  if (!hijackResume.ok) assert.equal(hijackResume.status, 403);

  // Submitting answers without valid studentToken is rejected (403)
  const st1 = GERMAN_GRAMMAR_STATIONS[0];
  const forgedSubmit = hub.submitStationAttempt(code, {
    studentId: joined.student.id,
    studentToken: "wrong-token",
    stationId: st1.id,
    answers: {},
  });
  assert.equal(forgedSubmit.ok, false);
  if (!forgedSubmit.ok) assert.equal(forgedSubmit.status, 403);

  // Updating profile requires valid studentToken & sanitizes input
  const badProfile = hub.updateStudentProfile(code, {
    studentId: joined.student.id,
    studentToken: "wrong-token",
    name: "Hacker",
  });
  assert.equal(badProfile.ok, false);
  const goodProfile = hub.updateStudentProfile(code, {
    studentId: joined.student.id,
    studentToken: joined.studentToken,
    name: "Mila S.",
    color: "#38bdf8",
  });
  assert.equal(goodProfile.ok, true);
  if (goodProfile.ok) {
    assert.equal(goodProfile.student.name, "Mila S.");
    assert.equal(goodProfile.student.color, "#38bdf8");
  }

  // Signed HttpOnly classroom session cookie round-trips host + student tokens securely and rejects tampering
  const env = { CREATOR_HMAC_SECRET: "test-secret-for-unit-tests" };
  const setCookie = signClassroomSessionCookie(
    {
      code,
      hostToken: created.hostToken,
      studentId: joined.student.id,
      studentToken: joined.studentToken,
    },
    env,
    true,
  );
  assert.ok(setCookie.includes("HttpOnly") && setCookie.includes("Partitioned"));
  const cookiePair = setCookie.split(";")[0];
  const req = new Request("https://example.test/api/classroom/session", {
    headers: { Cookie: cookiePair },
  });
  const verified = verifyClassroomSessionCookie(req, env);
  assert.ok(verified);
  assert.equal(verified?.code, code);
  assert.equal(verified?.hostToken, created.hostToken);
  assert.equal(verified?.studentId, joined.student.id);
  assert.equal(verified?.studentToken, joined.studentToken);
  assert.equal(hub.verifyHostToken(code, verified?.hostToken), true);

  // Tampered cookie is rejected
  const tamperedReq = new Request("https://example.test/api/classroom/session", {
    headers: { Cookie: `${cookiePair.slice(0, -4)}0000` },
  });
  assert.equal(verifyClassroomSessionCookie(tamperedReq, env), null);
});

test("escalating difficulty across Levels 1–7 narrows balance beams, tightens TNT timers, and adds spikes, lasers, and Hardcore dual climb towers", () => {
  const station7 = GERMAN_GRAMMAR_STATIONS.find((s) => s.level === 7);
  assert.ok(station7 && station7.isHardcore === true, "Level 7 must be marked as Hardcore");

  for (let lvl = 1; lvl <= 6; lvl++) {
    const cur = LEVEL_DIFFICULTY_PROFILES[lvl];
    const next = LEVEL_DIFFICULTY_PROFILES[lvl + 1];
    assert.ok(next.beamWidth < cur.beamWidth, `Level ${lvl + 1} balance beam must be narrower than Level ${lvl}`);
    assert.ok(next.speedScale > cur.speedScale, `Level ${lvl + 1} speedScale must exceed Level ${lvl}`);
    assert.ok(next.tntCountdownSec < cur.tntCountdownSec, `Level ${lvl + 1} TNT countdown must tighten vs Level ${lvl}`);
  }
  assert.equal(LEVEL_DIFFICULTY_PROFILES[1].tntCountdownSec, 10);
  assert.equal(LEVEL_DIFFICULTY_PROFILES[7].tntCountdownSec, 6);

  for (let lvl = 1; lvl <= 7; lvl++) {
    const course = buildRunnerCourse(lvl);
    const beams = course.platforms.filter((p) => p.kind === "balance_beam");
    assert.ok(beams.length >= 1, `Level ${lvl} must include at least one balance beam`);
    if (lvl >= 2) {
      assert.ok(
        course.obstacles.some((o) => o.kind === "spike_trap"),
        `Level ${lvl} must include spike floor traps`,
      );
    }
    if (lvl >= 3) {
      assert.ok(
        course.obstacles.some((o) => o.kind === "laser_trap"),
        `Level ${lvl} must include laser traps`,
      );
    }
  }

  const c7 = buildRunnerCourse(7);
  assert.ok(c7.climbZones.length >= 2, "Level 7 Hardcore must include 2 vertical 2D climb towers");
});

test("telegraphed spike floor traps and pulsing/sweeping laser traps evaluate active hazards cleanly", () => {
  const c3 = buildRunnerCourse(3);
  const spike = c3.obstacles.find((o) => o.kind === "spike_trap");
  assert.ok(spike, "Level 3 must include a spike_trap");

  const periodS = spike.cyclePeriod ?? 3.4;
  const phaseS = spike.phase ?? 0;
  // Choose time inside active window: cycleT = 0.25
  const tSpikeActive = 0.25 - phaseS + periodS * 4;
  const stActive = getSpikeTrapStateAt(spike, tSpikeActive);
  assert.equal(stActive.state, "active");
  assert.ok(stActive.extension > 0.25);

  const spikeHit = evaluateObstacleCollisions(c3, spike.x, spike.y + 0.1, spike.z, 0.38, 1.7, tSpikeActive);
  assert.equal(spikeHit?.kind, "spike_trap");
  assert.equal(spikeHit?.isHazard, true);

  // Choose time in idle window: just past activeDur + 0.1
  const tSpikeIdle = (spike.activeDuration ?? 1.0) + 0.25 - phaseS + periodS * 4;
  const stIdle = getSpikeTrapStateAt(spike, tSpikeIdle);
  assert.equal(stIdle.state, "idle");
  const spikeMiss = evaluateObstacleCollisions(c3, spike.x, spike.y + 0.1, spike.z, 0.38, 1.7, tSpikeIdle);
  assert.notEqual(spikeMiss?.kind, "spike_trap");

  const laser = c3.obstacles.find((o) => o.kind === "laser_trap");
  assert.ok(laser, "Level 3 must include a laser_trap");
  const periodL = laser.cyclePeriod ?? 3.2;
  const phaseL = laser.phase ?? 0;
  const tLaserActive = 0.2 - phaseL + periodL * 4;
  const lState = getLaserTrapStateAt(laser, tLaserActive);
  assert.equal(lState.active, true);

  const yaw = laser.yaw || 0;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const beamX = laser.x + fx * lState.beamOffsetFwd;
  const beamZ = laser.z + fz * lState.beamOffsetFwd;
  const laserHit = evaluateObstacleCollisions(c3, beamX, lState.beamY - 0.5, beamZ, 0.38, 1.7, tLaserActive);
  assert.equal(laserHit?.kind, "laser_trap");
  assert.equal(laserHit?.isHazard, true);
});

test("2D climb tower evaluateSolidBlockCollisions prevents wall & platform phase-through, allows wall-top landing, and bonks ceilings", () => {
  const c1 = buildRunnerCourse(1);
  const cz = c1.climbZones[0];
  assert.ok(cz, "Level 1 must include a 2D climb zone");

  // 1. Solid horizontal block on chimney wall
  const jumpWall = c1.walls.find((w) => w.wallJump);
  assert.ok(jumpWall, "2D tower must include wall-jump wall");
  const wallHit = evaluateSolidBlockCollisions(
    c1,
    jumpWall.x,
    jumpWall.y + 1.4,
    jumpWall.z,
    0,
    0.4,
    1.7,
    0,
    cz,
  );
  assert.equal(wallHit.collided, true);
  assert.equal(wallHit.hitWall?.id, jumpWall.id);
  assert.equal(wallHit.canWallJump, true);
  assert.ok(Math.hypot(wallHit.resolvedX - jumpWall.x, wallHit.resolvedZ - jumpWall.z) > 0.3);

  // 2. Wall top is walkable via sampleCourseSurfaceAt
  const wallTopY = jumpWall.y + jumpWall.height;
  const wallTopSurf = sampleCourseSurfaceAt(c1, jumpWall.x, wallTopY + 0.05, jumpWall.z, 0.38, 0);
  assert.ok(wallTopSurf, "Player can stand cleanly on top of climb wall");
  assert.ok(Math.abs(wallTopSurf.surfaceY - wallTopY) < 0.05);

  // 3. Elevated platform inside 2D climb zone blocks side entry and bonks player head from underside
  const czFx = -Math.sin(cz.yaw || 0);
  const czFz = -Math.cos(cz.yaw || 0);
  const elevatedPlat = c1.platforms.find((p) => {
    if (p.kind !== "static") return false;
    if (p.y < cz.yBase + 2.0 || p.y > cz.yTop - 1.5) return false;
    const dx = p.x - cz.x;
    const dz = p.z - cz.z;
    const along = dx * czFx + dz * czFz;
    return Math.abs(along) <= cz.length * 0.48;
  });
  assert.ok(elevatedPlat, "Must locate an elevated solid platform inside 2D climb zone");

  const platThick = elevatedPlat.thickness ?? 0.9;
  const platSideHit = evaluateSolidBlockCollisions(
    c1,
    elevatedPlat.x,
    elevatedPlat.y - platThick * 0.5 - 0.5,
    elevatedPlat.z,
    0,
    0.4,
    1.7,
    0,
    cz,
  );
  assert.equal(platSideHit.collided, true, "Side collision against elevated 2D platform must block phase-through");
  assert.equal(platSideHit.hitPlatform?.id, elevatedPlat.id);

  // Rising into platform underside triggers ceiling head-bonk
  const undersideY = elevatedPlat.y - platThick;
  const ceilingHit = evaluateSolidBlockCollisions(
    c1,
    elevatedPlat.x,
    undersideY - 1.55,
    elevatedPlat.z,
    7.5,
    0.4,
    1.7,
    0,
    cz,
  );
  assert.equal(ceilingHit.collided, true);
  assert.equal(ceilingHit.hitCeiling, true, "Jumping into platform underside must register ceiling bonk");
  assert.ok(ceilingHit.resolvedY <= undersideY - 1.7 + 0.02);

  // 4. Approach corridor into 2D tower (before and through j_cl1 / j_pad1) must have ZERO blocking walls
  const climb1 = c1.platforms.find((p) => p.id.includes("j_cl1"));
  const clpad1 = c1.obstacles.find((o) => o.id.includes("j_pad1"));
  assert.ok(climb1 && clpad1, "2D tower must expose j_cl1 base deck and j_pad1 trampoline");
  for (let backDist = -34; backDist <= 4; backDist += 1.5) {
    const px = climb1.x + czFx * backDist;
    const pz = climb1.z + czFz * backDist;
    const zoneAt = getActiveClimbZone(c1, px, climb1.y + 0.1, pz);
    const approachHit = evaluateSolidBlockCollisions(c1, px, climb1.y + 0.1, pz, 0, 0.42, 1.55, 0, zoneAt);
    assert.equal(
      approachHit.collided,
      false,
      `Approach to 2D tower at offset ${backDist}m must never be blocked by a wall`,
    );
  }

  // 5. Launching from j_pad1 must clear j_cl2 underside without ceiling bonk
  let simX = clpad1.x;
  let simY = clpad1.y + 0.05;
  let simZ = clpad1.z;
  let simVy = clpad1.jumpVy || 20.5;
  const simVx = czFx * (clpad1.forwardBoost || 7.6);
  const simVz = czFz * (clpad1.forwardBoost || 7.6);
  let reachedClimb2 = false;
  for (let step = 0; step < 65; step++) {
    const dt = 0.02;
    simVy += -32 * dt;
    simX += simVx * dt;
    simZ += simVz * dt;
    simY += simVy * dt;
    const zNow = getActiveClimbZone(c1, simX, simY, simZ);
    const col = evaluateSolidBlockCollisions(c1, simX, simY, simZ, simVy, 0.42, 1.55, 0, zNow);
    assert.equal(col.hitCeiling, false, `j_pad1 arc step ${step} must not bonk head on j_cl2 underside`);
    if (simVy <= 0) {
      const surf = sampleCourseSurfaceAt(c1, simX, simY, simZ, 0.42, 0);
      if (surf && surf.platform.id.includes("j_cl2") && simY <= surf.surfaceY + 0.4) {
        reachedClimb2 = true;
        break;
      }
    }
  }
  assert.equal(reachedClimb2, true, "Jumping on j_pad1 must land cleanly atop Stage 2 j_cl2 deck");
});

test("ClassroomHub synchronized round lifecycle, early-finisher podium, lounge bonus, Hardcore bypass, and MultiplayerHub power_cast hazard cooldown", async () => {
  const roomEvents: Array<{ code: string; payload: unknown }> = [];
  const hub = new ClassroomHub({
    onRoomEvent: (code, payload) => roomEvents.push({ code, payload }),
  });

  try {
    const created = hub.createRoom("Synchro 5A", { slapEnabled: false, durationSec: 420, roundLevel: 1 });
    const code = created.room.code;
    assert.equal(created.room.round.phase, "lobby");
    assert.equal(created.room.round.durationSec, 420);

    const sA = hub.joinStudent(code, { name: "Clara", color: "#ef4444" });
    const sB = hub.joinStudent(code, { name: "Jonas", color: "#3b82f6" });
    assert.equal(sA.ok, true);
    assert.equal(sB.ok, true);
    if (!sA.ok || !sB.ok) return;

    // Host configures round duration and level
    const cfgRes = hub.updateRoundConfig(code, created.hostToken, { durationSec: 300, roundLevel: 7 });
    assert.equal(cfgRes.ok, true);
    if (cfgRes.ok) {
      assert.equal(cfgRes.room.round.durationSec, 300);
      assert.equal(cfgRes.room.round.roundLevel, 7);
    }

    // Start round with short 60ms countdown so test observes countdown -> running transition
    const startRes = hub.startRound(code, created.hostToken, { countdownMs: 60 });
    assert.equal(startRes.ok, true);
    if (startRes.ok) {
      assert.equal(startRes.room.round.phase, "countdown");
      assert.equal(startRes.room.round.roundNumber, 1);
    }

    await new Promise((r) => setTimeout(r, 110));
    const runningRound = hub.getRoundState(code);
    assert.equal(runningRound?.phase, "running");

    // Hardcore Level 7 submission is permitted even for Level 1 student
    const st7 = GERMAN_GRAMMAR_STATIONS.find((s) => s.level === 7)!;
    const ans7: Record<string, unknown> = {};
    for (const task of st7.tasks) {
      ans7[task.id] = task.kind === "choice" ? task.correctAnswer : task.correctOrder;
    }
    const hcSub = hub.submitStationAttempt(code, {
      studentId: sA.student.id,
      studentToken: sA.studentToken,
      stationId: st7.id,
      answers: ans7,
    });
    assert.equal(hcSub.ok, true, "Level 7 Hardcore submission must bypass sequential level lock");

    // Early finisher records rank 1 and earns lounge bonus
    const finA = hub.recordRoundFinish(code, {
      studentId: sA.student.id,
      studentToken: sA.studentToken,
      elapsedSec: 94.5,
      stars: 3,
    });
    assert.equal(finA.ok, true);
    if (finA.ok) {
      assert.equal(finA.finisher.rank, 1);
      assert.equal(finA.finisher.stars, 3);
    }

    const bonusA = hub.addLoungeBonus(code, {
      studentId: sA.student.id,
      studentToken: sA.studentToken,
      points: 20,
    });
    assert.equal(bonusA.ok, true);
    if (bonusA.ok) {
      assert.equal(bonusA.student.loungeBonus, 20);
      assert.equal(bonusA.room.round.finishers[0]?.loungeBonus, 20);
    }

    // End round & return to lobby
    const endRes = hub.endRound(code, created.hostToken);
    assert.equal(endRes.ok, true);
    if (endRes.ok) assert.equal(endRes.room.round.phase, "ended");

    const resetRes = hub.resetToLobby(code, created.hostToken);
    assert.equal(resetRes.ok, true);
    if (resetRes.ok) {
      assert.equal(resetRes.room.round.phase, "lobby");
      assert.equal(resetRes.room.round.finishers.length, 0);
    }

    assert.ok(
      roomEvents.some((ev) => (ev.payload as { type?: string })?.type === "mp_round_state"),
      "ClassroomHub must broadcast mp_round_state transitions",
    );

    // MultiplayerHub power_cast broadcast & 6s per-target hazard cooldown
    const mpHub = new MultiplayerHub({
      isSlapEnabled: () => false,
      getRoomRoundState: (c) => hub.getRoundState(c),
    });
    try {
      const join1 = mpHub.handleHttpSync({
        events: [
          {
            t: "hello",
            name: "Clara",
            roomCode: code,
            level: 7,
            mode: "walk",
            x: 0,
            y: 1,
            z: 0,
            yaw: 0,
            pitch: 0,
            vx: 0,
            vz: 0,
            anim: "idle",
            ride: null,
            seat: 0,
            room: null,
          },
        ],
      });
      const w1 = join1.messages.find((m) => (m as { type?: string }).type === "mp_welcome") as
        | { selfId: string; round?: { phase: string } }
        | undefined;
      assert.ok(w1 && w1.round?.phase === "lobby", "mp_welcome must attach current classroom round state");

      const join2 = mpHub.handleHttpSync({
        events: [
          {
            t: "hello",
            name: "Jonas",
            roomCode: code,
            level: 7,
            mode: "walk",
            x: 2,
            y: 1,
            z: -10,
            yaw: 0,
            pitch: 0,
            vx: 0,
            vz: 0,
            anim: "run",
            ride: null,
            seat: 0,
            room: null,
          },
        ],
      });
      const w2 = join2.messages.find((m) => (m as { type?: string }).type === "mp_welcome") as
        | { selfId: string }
        | undefined;
      assert.ok(w2);

      // Clara casts frost on Jonas -> succeeds & broadcasts mp_power_effect
      const cast1 = mpHub.handleHttpSync({
        sessionId: join1.sessionId,
        events: [{ t: "power_cast", powerKind: "frost", targetId: w2.selfId }],
      });
      const fx1 = cast1.messages.find((m) => (m as { type?: string }).type === "mp_power_effect") as
        | { powerKind: string; targetId: string }
        | undefined;
      assert.ok(fx1 && fx1.powerKind === "frost" && fx1.targetId === w2.selfId);

      // Third player tries to immediately cast boing on Jonas -> blocked by 6s per-target hazard cooldown
      const join3 = mpHub.handleHttpSync({
        events: [
          {
            t: "hello",
            name: "Lea",
            roomCode: code,
            level: 7,
            mode: "walk",
            x: -2,
            y: 1,
            z: 0,
            yaw: 0,
            pitch: 0,
            vx: 0,
            vz: 0,
            anim: "idle",
            ride: null,
            seat: 0,
            room: null,
          },
        ],
      });
      const cast2 = mpHub.handleHttpSync({
        sessionId: join3.sessionId,
        events: [{ t: "power_cast", powerKind: "boing", targetId: w2.selfId }],
      });
      const fx2 = cast2.messages.find((m) => (m as { type?: string }).type === "mp_power_effect");
      assert.equal(fx2, undefined, "Per-target 6s hazard cooldown must block back-to-back hazard spam");

      // Helpful boost from Lea to Jonas is NOT blocked by hazard cooldown
      const cast3 = mpHub.handleHttpSync({
        sessionId: join3.sessionId,
        events: [{ t: "power_cast", powerKind: "boost", targetId: w2.selfId }],
      });
      const fx3 = cast3.messages.find((m) => (m as { type?: string }).type === "mp_power_effect") as
        | { powerKind: string; targetId: string }
        | undefined;
      assert.ok(fx3 && fx3.powerKind === "boost", "Helpful boosts bypass hazard cooldown");
    } finally {
      mpHub.dispose();
    }
  } finally {
    hub.dispose();
  }
});

test("starter worlds define 4 distinct themes, obstacle sets, music slots, levels, and end bosses", () => {
  assert.equal(WORLDS.length, 4);
  const expectedIds = ["jungle", "ice_cave", "lava_volcano", "ruins"];
  assert.deepEqual(
    WORLDS.map((w) => w.id),
    expectedIds,
  );

  const trackColors = new Set<string>();
  const fogColors = new Set<string>();
  const musicSlots = new Set<string>();
  const obstacleSigs = new Set<string>();

  for (const world of WORLDS) {
    assert.ok(world.nameKey && world.descKey);
    assert.ok(world.palette.trackMain && world.palette.hazardColor && world.palette.accentColor);
    assert.ok(world.environment.fogColor && world.environment.waterColor);
    assert.ok(world.environment.fogFar > world.environment.fogNear);
    assert.ok(world.obstacleSet.length >= 4);
    assert.equal(world.levels.length, 3, `World ${world.id} must define 3 starter levels`);

    trackColors.add(world.palette.trackMain);
    fogColors.add(world.environment.fogColor);
    musicSlots.add(world.musicSlot);
    obstacleSigs.add(world.obstacleSet.join(","));

    for (let i = 0; i < world.levels.length; i++) {
      const lvl = world.levels[i];
      assert.equal(lvl.index, i + 1);
      assert.ok(lvl.length >= 250);
      assert.ok(lvl.checkpoints >= 3);
      assert.ok(lvl.difficulty >= 1);
      if (i === world.levels.length - 1) {
        assert.ok(lvl.boss && lvl.boss.scale > 1.3, `Final level of ${world.id} must have a boss`);
      } else {
        assert.equal(lvl.boss, null);
      }
    }
  }

  assert.equal(trackColors.size, 4, "All 4 worlds must have distinct track colors");
  assert.equal(fogColors.size, 4, "All 4 worlds must have distinct fog colors");
  assert.equal(musicSlots.size, 4, "All 4 worlds must have distinct music slots");
  assert.equal(obstacleSigs.size, 4, "All 4 worlds must have distinct obstacle sets");
});

test("buildRunnerCourse applies world themes, boss arenas, and preserves Wall Jump & Checkpoints", () => {
  for (const world of WORLDS) {
    const level1 = getWorldLevel(world.id, 1);
    const course1 = buildRunnerCourse(
      level1.grammarLevel,
      buildWorldCourseOptions(world, level1) as unknown as Parameters<typeof buildRunnerCourse>[1],
    );
    assert.equal(course1.worldId, world.id);
    assert.equal(course1.musicSlot, world.musicSlot);
    assert.equal(course1.theme.trackMain, world.palette.trackMain);
    assert.equal(course1.theme.fogColor, world.environment.fogColor);
    assert.equal(course1.gates.length, 10, "All 10 grammar gates must stay intact");
    const checkpoints1 = course1.platforms.filter((p) => p.kind === "checkpoint");
    assert.ok(checkpoints1.length >= 2, "Checkpoints must stay intact");
    assert.ok(
      course1.walls.some((w) => Boolean(w.wallJump)),
      `World ${world.id} must preserve Wall Jump segments`,
    );
    assert.equal(
      course1.enemies.some((e) => Boolean(e.isBoss)),
      false,
      `Level 1 of ${world.id} should not spawn a boss`,
    );

    const level3 = getWorldLevel(world.id, 3);
    const course3 = buildRunnerCourse(
      level3.grammarLevel,
      buildWorldCourseOptions(world, level3) as unknown as Parameters<typeof buildRunnerCourse>[1],
    );
    const checkpoints3 = course3.platforms.filter((p) => p.kind === "checkpoint");
    assert.ok(checkpoints3.length >= checkpoints1.length, "Higher level checkpoints must stay intact");
    const bossEnemy = course3.enemies.find((e) => Boolean(e.isBoss));
    assert.ok(bossEnemy, `Level 3 of ${world.id} must spawn a boss enemy before the finish crown`);
    assert.ok((bossEnemy?.bossScale || 1) > 1.3);
    const bossProg = sampleCourseTrackProgress(course3, bossEnemy!.x, bossEnemy!.z);
    assert.ok(
      bossProg.progressPct > 0.75 && bossProg.progressPct < 1.0,
      `Boss must patrol in the final arena before the finish crown (got ${bossProg.progressPct})`,
    );
    assert.ok(
      course3.walls.some((w) => Boolean(w.wallJump)),
      `Boss level of ${world.id} must preserve Wall Jump segments`,
    );
  }
});

test("world progression unlocks sequentially and persists to storage", () => {
  const storeMap = new Map<string, string>();
  const fakeStorage = {
    getItem: (k: string) => (storeMap.has(k) ? storeMap.get(k)! : null),
    setItem: (k: string, v: string) => {
      storeMap.set(k, String(v));
    },
  };

  let progress = loadWorldProgress(fakeStorage);
  assert.equal(isWorldUnlocked(progress, "jungle"), true);
  assert.equal(isWorldLevelUnlocked(progress, "jungle", 1), true);
  assert.equal(isWorldLevelUnlocked(progress, "jungle", 2), false);
  assert.equal(isWorldUnlocked(progress, "ice_cave"), false);

  // Clear jungle-1 in 84.5s -> unlocks jungle-2 and saves best time
  const clear1 = recordWorldLevelClear(progress, "jungle", 1, 84.5, { passed: true });
  assert.equal(clear1.updated, true);
  assert.equal(clear1.newBestTime, true);
  assert.deepEqual(clear1.unlockedNext, { worldId: "jungle", levelIndex: 2 });
  progress = saveWorldProgress(fakeStorage, clear1.progress);
  assert.equal(getBestTime(progress, "jungle", 1), 84.5);
  assert.equal(isWorldLevelUnlocked(progress, "jungle", 2), true);

  // Slower re-clear keeps faster best time
  const slowerClear = recordWorldLevelClear(progress, "jungle", 1, 102.3, { passed: true });
  assert.equal(slowerClear.newBestTime, false);
  assert.equal(getBestTime(slowerClear.progress, "jungle", 1), 84.5);

  // Clear jungle-2 and jungle-3 -> unlocks ice_cave-1
  const clear2 = recordWorldLevelClear(progress, "jungle", 2, 91.2, { passed: true });
  const clear3 = recordWorldLevelClear(clear2.progress, "jungle", 3, 99.0, { passed: true });
  assert.deepEqual(clear3.unlockedNext, { worldId: "ice_cave", levelIndex: 1 });
  saveWorldProgress(fakeStorage, clear3.progress);

  // Reload from storage verifies persistence
  const reloaded = loadWorldProgress(fakeStorage);
  assert.ok(storeMap.has(WORLD_PROGRESS_STORAGE_KEY));
  assert.equal(isWorldUnlocked(reloaded, "ice_cave"), true);
  assert.equal(isWorldLevelUnlocked(reloaded, "ice_cave", 1), true);
  assert.equal(isWorldLevelUnlocked(reloaded, "ice_cave", 2), false);
  assert.deepEqual(getNextWorldLevel("ruins", 3), null);
});

test("debug mode validates hackerman password, unlocks temporarily, and never records bestTimes", () => {
  assert.equal(verifyDebugPassword("hackerman"), true);
  assert.equal(verifyDebugPassword("Hackerman"), false);
  assert.equal(verifyDebugPassword("password"), false);
  assert.equal(verifyDebugPassword(""), false);

  const realProgress = createDefaultWorldProgress();
  assert.equal(isWorldUnlocked(realProgress, "ruins", false), false);
  assert.equal(isWorldLevelUnlocked(realProgress, "ruins", 3, false), false);

  // Debug mode unlocks everything temporarily without touching realProgress
  assert.equal(isWorldUnlocked(realProgress, "ruins", true), true);
  assert.equal(isWorldLevelUnlocked(realProgress, "ruins", 3, true), true);
  assert.equal(isWorldUnlocked(realProgress, "ruins", false), false);

  // Debug runs must never modify bestTimes or unlock progression
  const debugClear = recordWorldLevelClear(realProgress, "ruins", 3, 18.25, {
    passed: true,
    isDebugRun: true,
  });
  assert.equal(debugClear.updated, false);
  assert.equal(debugClear.newBestTime, false);
  assert.equal(debugClear.unlockedNext, null);
  assert.equal(getBestTime(debugClear.progress, "ruins", 3), null);
  assert.equal(isWorldUnlocked(debugClear.progress, "ruins", false), false);
});

test("expanded jungle world adds balance logs, canopy jump vaults, extra checkpoints, and wide Totem boss arena", () => {
  const jungle = getWorldById("jungle");
  assert.ok(jungle.obstacleSet.includes("balance_beam"));

  const j1 = getWorldLevel("jungle", 1);
  const j2 = getWorldLevel("jungle", 2);
  const j3 = getWorldLevel("jungle", 3);

  const c1 = buildRunnerCourse(j1.grammarLevel, buildWorldCourseOptions(jungle, j1) as unknown as Parameters<typeof buildRunnerCourse>[1]);
  const c2 = buildRunnerCourse(j2.grammarLevel, buildWorldCourseOptions(jungle, j2) as unknown as Parameters<typeof buildRunnerCourse>[1]);
  const c3 = buildRunnerCourse(j3.grammarLevel, buildWorldCourseOptions(jungle, j3) as unknown as Parameters<typeof buildRunnerCourse>[1]);

  assert.ok(c1.platforms.filter((p) => p.kind === "balance_beam").length >= 2, "Jungle 1 must include canopy balance logs");
  assert.ok(c1.obstacles.filter((o) => o.kind === "jumppad").length >= 2, "Jungle 1 must include jump pad vaults");
  assert.ok(c2.obstacles.filter((o) => o.kind === "pendulum").length >= 3, "Jungle 2 must escalate with twin pendulum canyons");
  assert.ok(
    c3.platforms.filter((p) => p.kind === "checkpoint" && p.midClimbCheckpoint).length >= 2,
    "Jungle 3 (5 checkpoints) must place extra mid-course checkpoints",
  );
  assert.ok(c3.totalLength > c2.totalLength && c2.totalLength > c1.totalLength, "Jungle levels must grow longer from 1 to 3");
  const boss = c3.enemies.find((e) => e.isBoss);
  assert.ok(boss && boss.bossNameKey === "world_jungle_boss", "Jungle 3 must spawn Totem Slime boss");
  assert.ok(c3.platforms.some((p) => p.width >= 27), "Jungle 3 must build the widened Totem Boss Arena");
  assert.equal(c3.gates.length, 10);
  assert.ok(c3.walls.some((w) => Boolean(w.wallJump)));
});

test("jungle sub-levels have unique running paths and every biome has distinct, escalating 2D climb towers", () => {
  const jungle = getWorldById("jungle");
  const jCourses = [1, 2, 3].map((idx) => {
    const lvl = getWorldLevel("jungle", idx);
    return buildRunnerCourse(
      lvl.grammarLevel,
      buildWorldCourseOptions(jungle, lvl) as unknown as Parameters<typeof buildRunnerCourse>[1],
    );
  });

  // 1. Unique gate yaw trajectories across jungle-1, jungle-2, jungle-3
  const yawSigs = jCourses.map((c) => c.gates.map((g) => Math.round((g.yaw || 0) * 100)).join(","));
  assert.equal(new Set(yawSigs).size, 3, "Jungle 1, 2, and 3 must follow distinct serpentine routes");

  // 2. Headings never double back South (stay within [-PI/2, +PI/2])
  for (let i = 0; i < jCourses.length; i++) {
    for (const plat of jCourses[i].platforms) {
      assert.ok(
        Math.abs(plat.yaw || 0) <= Math.PI * 0.5 + 0.02,
        `Jungle-${i + 1} platform ${plat.id} yaw ${(plat.yaw || 0).toFixed(2)} must not turn back South`,
      );
    }
  }

  // 3. Unique & escalating 2D climb towers for Jungle 1–3
  const jZones = jCourses.map((c) => c.climbZones[0]);
  assert.deepEqual(
    jZones.map((z) => z.variant),
    ["canopy_bounce", "vine_switchback", "totem_gauntlet"],
  );
  const jRises = jZones.map((z) => z.yTop - z.yBase);
  assert.ok(
    jRises[0] < jRises[1] && jRises[1] < jRises[2],
    `Jungle 2D tower rise must escalate (got ${jRises.map((r) => r.toFixed(1)).join(" -> ")})`,
  );
  assert.ok(
    jZones[0].corridorWidth > jZones[1].corridorWidth && jZones[1].corridorWidth > jZones[2].corridorWidth,
    "Jungle 2D tower ledges must narrow progressively across sub-levels",
  );
  assert.equal(
    jCourses[0].platforms.some((p) => p.id.includes("j_crumb1") && p.kind === "crumbling"),
    false,
    "Jungle-1 2D tower should stay forgiving without crumbling bridge",
  );
  assert.ok(
    jCourses[1].platforms.filter((p) => p.id.includes("j_sh")).length >= 2,
    "Jungle-2 2D tower should feature at least twin bamboo shuttles (including cp1 bridge shuttle)",
  );
  assert.ok(
    jCourses[1].vines.length >= 3,
    "Jungle-2 2D tower should add extra swinging vines",
  );
  assert.equal(
    jCourses[2].platforms.some((p) => p.id.includes("j_crumb1") && p.kind === "crumbling"),
    true,
    "Jungle-3 2D tower should escalate with crumbling bridge",
  );

  // 4. All 4 biomes produce distinct 2D tower variants & strictly escalating difficultyTier
  const ice = getWorldById("ice_cave");
  const lava = getWorldById("lava_volcano");
  const ruins = getWorldById("ruins");
  const i1 = getWorldLevel("ice_cave", 1);
  const l1 = getWorldLevel("lava_volcano", 1);
  const r1 = getWorldLevel("ruins", 1);

  const cIce = buildRunnerCourse(i1.grammarLevel, buildWorldCourseOptions(ice, i1) as unknown as Parameters<typeof buildRunnerCourse>[1]);
  const cLava = buildRunnerCourse(l1.grammarLevel, buildWorldCourseOptions(lava, l1) as unknown as Parameters<typeof buildRunnerCourse>[1]);
  const cRuins = buildRunnerCourse(r1.grammarLevel, buildWorldCourseOptions(ruins, r1) as unknown as Parameters<typeof buildRunnerCourse>[1]);

  const zIce = cIce.climbZones[0];
  const zLava = cLava.climbZones[0];
  const zRuins = cRuins.climbZones[0];

  assert.equal(zIce.variant, "ice_ascent");
  assert.equal(zLava.variant, "lava_crater");
  assert.equal(zRuins.variant, "ruins_spire");

  const tiers = [
    jZones[0].difficultyTier || 0,
    jZones[1].difficultyTier || 0,
    jZones[2].difficultyTier || 0,
    zIce.difficultyTier || 0,
    zLava.difficultyTier || 0,
    zRuins.difficultyTier || 0,
  ];
  for (let i = 0; i < tiers.length - 1; i++) {
    assert.ok(tiers[i] < tiers[i + 1], `2D tower difficultyTier must strictly escalate (${tiers.join(" < ")})`);
  }

  assert.ok(
    cIce.platforms.filter((p) => p.id.includes("i_ss") && p.kind === "seesaw").length >= 2,
    "Ice 2D tower must chain twin glacier seesaws",
  );
  assert.ok(
    cLava.enemies.some((e) => e.kind === "charger_beetle"),
    "Lava 2D tower must spawn charger_beetle",
  );
  assert.ok(
    cRuins.obstacles.some((o) => o.kind === "piston"),
    "Ruins 2D tower must include boxing-glove piston trap",
  );

  // 5. Verify every climb tower wall-jump chimney maintains >= 2.3m headroom above mid-climb checkpoint
  for (const course of [...jCourses, cIce, cLava, cRuins]) {
    const midCp = course.platforms.find((p) => p.midClimbCheckpoint);
    assert.ok(midCp, `Course ${course.worldId}-${course.level} must include mid-climb checkpoint`);
    const jumpWalls = course.walls.filter((w) => w.wallJump);
    assert.ok(jumpWalls.length >= 2, `Course ${course.worldId}-${course.level} must include twin chimney walls`);
    for (const w of jumpWalls) {
      assert.ok(
        w.y - midCp.y >= 2.3,
        `Course ${course.worldId}-${course.level} wall ${w.id} headroom ${(w.y - midCp.y).toFixed(2)}m must be >= 2.3m`,
      );
    }
  }
});

test("corridor side walls provide solid horizontal collision without blocking spawn, gates, or 2D climb approaches", () => {
  const classic1 = buildRunnerCourse(1);
  assert.ok(classic1.sideWalls.some((sw) => sw.kind === "curb" && sw.solid), "Level 1 must expose solid curb side walls");
  assert.ok(classic1.sideWalls.some((sw) => sw.kind === "cliff" && sw.solid), "Level 1 must expose solid outer cliff walls");
  assert.ok(classic1.sideWalls.some((sw) => sw.kind === "ramp_bank" && sw.solid), "Level 1 must expose solid ramp bank walls");

  // Spawn deck curb blocks runner trying to walk off the side through the wall
  const spawnCurb = classic1.sideWalls.find((sw) => sw.hostPlatformId === classic1.platforms[0].id && sw.kind === "curb");
  assert.ok(spawnCurb, "Spawn platform must have flanking curb walls");
  const hitCurb = evaluateSolidBlockCollisions(
    classic1,
    spawnCurb.x,
    classic1.spawn.y + 0.1,
    spawnCurb.z,
    0,
    0.42,
    1.55,
    0,
  );
  assert.equal(hitCurb.collided, true, "Runner hitting side curb wall must collide solidly");
  assert.equal(hitCurb.canWallJump, false, "Corridor side curbs must not grant wall-jump");
  assert.equal(hitCurb.hitCeiling, false, "Corridor side curbs must never trigger ceiling bonks");
  assert.ok(Math.abs(hitCurb.resolvedX) < Math.abs(spawnCurb.x), "Curb push-out must keep runner on the track");

  // Verify spawn, every gate center, and finish stay completely unobstructed across Level 1 & all 4 biomes
  const sampleCourses = [
    classic1,
    ...WORLDS.map((w) => {
      const l1 = getWorldLevel(w.id, 1);
      return buildRunnerCourse(l1.grammarLevel, buildWorldCourseOptions(w, l1) as unknown as Parameters<typeof buildRunnerCourse>[1]);
    }),
  ];
  for (const course of sampleCourses) {
    const label = `${course.worldId || "classic"}-${course.level}`;
    const spHit = evaluateSolidBlockCollisions(course, course.spawn.x, course.spawn.y + 0.1, course.spawn.z, 0, 0.42, 1.55, 0);
    assert.equal(spHit.collided, false, `${label} spawn must not collide with any side wall`);
    for (const g of course.gates) {
      const gHit = evaluateSolidBlockCollisions(course, g.x, g.y + 0.1, g.z, 0, 0.42, 1.55, 0);
      assert.equal(gHit.collided, false, `${label} gate ${g.index} center must stay clear of side walls`);
    }
    const finHit = evaluateSolidBlockCollisions(course, course.finish.x, course.finish.y + 0.1, course.finish.z, 0, 0.42, 1.55, 0);
    assert.equal(finHit.collided, false, `${label} finish center must stay clear of side walls`);
  }
});

test("zero side walls block walkable interiors, corners, or split lanes and zero coplanar corner cliffs flicker across all 13 courses", () => {
  const walkableKinds = new Set([
    "static",
    "normal",
    "checkpoint",
    "finish",
    "ramp",
    "ice",
    "conveyor",
    "seesaw",
    "balance_beam",
    "crumbling",
  ]);
  const allCourses: Array<{ label: string; course: ReturnType<typeof buildRunnerCourse> }> = [
    { label: "classic-1", course: buildRunnerCourse(1) },
  ];
  for (const w of WORLDS) {
    for (const lv of w.levels) {
      allCourses.push({
        label: lv.id,
        course: buildRunnerCourse(
          lv.grammarLevel,
          buildWorldCourseOptions(w.id, lv.index) as unknown as Parameters<typeof buildRunnerCourse>[1],
        ),
      });
    }
  }

  for (const { label, course } of allCourses) {
    for (const p of course.platforms) {
      if (p.kind === "hex") {
        const res = evaluateSolidBlockCollisions(course, p.x, p.y + 0.15, p.z, 0, 0.5, 1.8, 0);
        assert.equal(
          res.collided,
          false,
          `${label} hex tile ${p.id} must not be overlapped by any side wall`,
        );
        continue;
      }
      if (!walkableKinds.has(p.kind)) continue;
      const yaw = p.yaw || 0;
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      const wy = p.kind === "ramp" ? ((p.yStart ?? p.y) + (p.yEnd ?? p.y)) * 0.5 : p.y;
      for (const u of [-0.45, -0.22, 0, 0.22, 0.45]) {
        for (const v of [-0.45, -0.22, 0, 0.22, 0.45]) {
          const lx = u * p.width;
          const lz = v * p.length;
          const wx = p.x + rx * lx - fx * lz;
          const wz = p.z + rz * lx - fz * lz;
          const res = evaluateSolidBlockCollisions(course, wx, wy + 0.15, wz, 0, 0.5, 1.8, 0);
          assert.equal(res.collided, false, `${label} ${p.id}@(${u},${v}) must not be blocked by any wall`);
        }
      }
    }

    const solidWalls = course.sideWalls.filter((sw) => sw.kind === "cliff" || sw.kind === "curb");
    for (let i = 0; i < solidWalls.length; i++) {
      for (let j = i + 1; j < solidWalls.length; j++) {
        const a = solidWalls[i];
        const b = solidWalls[j];
        if (a.kind !== b.kind) continue;
        if (Math.abs((a.yaw || 0) - (b.yaw || 0)) < 0.2) continue;
        const dist = Math.hypot(a.x - b.x, a.z - b.z);
        if (dist >= (a.length + b.length) * 0.52) continue;
        const topA = a.hostY + a.riseAbove;
        const topB = b.hostY + b.riseAbove;
        assert.ok(
          Math.abs(topA - topB) >= 0.25,
          `${label} perpendicular ${a.id} & ${b.id} must not share coplanar top Y (dTop=${(topA - topB).toFixed(2)})`,
        );
      }
    }
  }
});

test("jungle-2 (Lianen-Schlucht) includes unobstructed playable swingable vines with accurate oscillation and grab detection", () => {
  const vineCourse = buildRunnerCourse(
    2,
    buildWorldCourseOptions("jungle", 2) as unknown as Parameters<typeof buildRunnerCourse>[1],
  );
  assert.equal(vineCourse.worldLevelId, "jungle-2");
  assert.ok(vineCourse.vines.length >= 5, "jungle-2 must expose >= 5 swingable vines across its two canyons");

  const firstVine = vineCourse.vines[0];
  const t0 = getVineTipPositionAt(firstVine, 0);
  const t1 = getVineTipPositionAt(firstVine, Math.PI / (2 * firstVine.swingSpeed));
  assert.ok(Math.hypot(t1.x - t0.x, t1.z - t0.z) > 1.2, "Vine tip must swing clearly forward/back over time");
  assert.ok(t0.y < firstVine.pivotY && t1.y < firstVine.pivotY, "Vine tip must always hang below its overhead beam");

  // Every vine tip must stay completely free of solid walls
  for (const vine of vineCourse.vines) {
    const tip = getVineTipPositionAt(vine, 0);
    const hit = evaluateSolidBlockCollisions(vineCourse, tip.x, tip.y, tip.z, 0, 0.6, 1.8, 0);
    assert.equal(hit.collided, false, `Vine ${vine.id} swing tip must not clip into solid walls`);
  }

  // Grab detection succeeds near tip and skips ignoreVineId cleanly
  const grabbed = findGrabbableVine(vineCourse, t0.x + 0.4, t0.y, t0.z - 0.3, 0);
  assert.equal(grabbed?.vine.id, firstVine.id, "Player jumping near glowing vine tip must grab it");
  const ignored = findGrabbableVine(vineCourse, t0.x, t0.y, t0.z, 0, firstVine.id);
  assert.equal(ignored, null, "Released vine must be ignored during cooldown");
  const farMiss = findGrabbableVine(vineCourse, t0.x + 12, t0.y, t0.z + 12, 0);
  assert.equal(farMiss, null, "Player far from vine must not grab it");
});

test("biome 2D climb towers are ~2x longer, fundamentally distinct, and expose working unique biome traps", () => {
  const j1 = buildRunnerCourse(1, buildWorldCourseOptions("jungle", 1) as unknown as Parameters<typeof buildRunnerCourse>[1]);
  const i1 = buildRunnerCourse(1, buildWorldCourseOptions("ice_cave", 1) as unknown as Parameters<typeof buildRunnerCourse>[1]);
  const v1 = buildRunnerCourse(1, buildWorldCourseOptions("lava_volcano", 1) as unknown as Parameters<typeof buildRunnerCourse>[1]);
  const r1 = buildRunnerCourse(1, buildWorldCourseOptions("ruins", 1) as unknown as Parameters<typeof buildRunnerCourse>[1]);

  assert.ok(j1.climbZones[0].length >= 120 && j1.vines.length >= 2);
  assert.ok(i1.climbZones[0].length >= 128 && i1.obstacles.some((o) => o.kind === "falling_icicle"));
  assert.ok(v1.climbZones[0].length >= 132 && v1.obstacles.some((o) => o.kind === "flame_jet"));
  assert.ok(
    r1.climbZones[0].length >= 138 &&
      r1.obstacles.some((o) => o.kind === "crushing_slab") &&
      r1.obstacles.some((o) => o.kind === "dart_trap"),
  );

  // 1. Blowgun dart trap (active hit + idle miss)
  const dart = j1.obstacles.find((o) => o.kind === "dart_trap")!;
  const tDartActive = 0.4 - (dart.phase ?? 0) + (dart.cyclePeriod ?? 2.65) * 3;
  const ds = getDartTrapStateAt(dart, tDartActive);
  assert.equal(ds.active, true);
  const dartHit = evaluateObstacleCollisions(j1, ds.dartX, ds.dartY - 0.5, ds.dartZ, 0.42, 1.7, tDartActive);
  assert.equal(dartHit?.kind, "dart_trap");
  assert.equal(dartHit?.isHazard, true);
  const tDartIdle = (dart.activeDuration ?? 0.9) + 0.35 - (dart.phase ?? 0) + (dart.cyclePeriod ?? 2.65) * 3;
  assert.equal(getDartTrapStateAt(dart, tDartIdle).active, false);

  // 2. Falling icicle trap (falling impact hit + shattered/hanging safe)
  const icicle = i1.obstacles.find((o) => o.kind === "falling_icicle")!;
  const tIceFall = 1.05 - (icicle.phase ?? 0) + (icicle.cyclePeriod ?? 3.1) * 3;
  const isFall = getIcicleTrapStateAt(icicle, tIceFall);
  assert.equal(isFall.state, "falling");
  const iceHit = evaluateObstacleCollisions(i1, icicle.x, isFall.icicleY - 0.2, icicle.z, 0.45, 1.7, tIceFall);
  assert.equal(iceHit?.kind, "falling_icicle");
  assert.equal(iceHit?.isHazard, true);
  const tIceHang = 2.4 - (icicle.phase ?? 0) + (icicle.cyclePeriod ?? 3.1) * 3;
  assert.equal(getIcicleTrapStateAt(icicle, tIceHang).state, "hanging");
  assert.notEqual(
    evaluateObstacleCollisions(i1, icicle.x, icicle.y + 0.2, icicle.z, 0.45, 1.7, tIceHang)?.kind,
    "falling_icicle",
  );

  // 3. Flame jet geyser trap (active eruption hit + idle safe)
  const flame = v1.obstacles.find((o) => o.kind === "flame_jet")!;
  const tFlameActive = 0.4 - (flame.phase ?? 0) + (flame.cyclePeriod ?? 3.0) * 3;
  assert.equal(getFlameJetStateAt(flame, tFlameActive).state, "active");
  const flameHit = evaluateObstacleCollisions(v1, flame.x, flame.y + 0.4, flame.z, 0.42, 1.7, tFlameActive);
  assert.equal(flameHit?.kind, "flame_jet");
  assert.equal(flameHit?.isHazard, true);
  const tFlameIdle = 1.5 - (flame.phase ?? 0) + (flame.cyclePeriod ?? 3.0) * 3;
  assert.equal(getFlameJetStateAt(flame, tFlameIdle).state, "idle");
  assert.notEqual(
    evaluateObstacleCollisions(v1, flame.x, flame.y + 0.4, flame.z, 0.42, 1.7, tFlameIdle)?.kind,
    "flame_jet",
  );

  // 4. Crushing temple slab trap (hold/slam hit + up safe)
  const slab = r1.obstacles.find((o) => o.kind === "crushing_slab")!;
  const tSlabHold = 1.2 - (slab.phase ?? 0) + (slab.cyclePeriod ?? 3.5) * 3;
  assert.equal(getCrushingSlabStateAt(slab, tSlabHold).state, "hold");
  const slabHit = evaluateObstacleCollisions(r1, slab.x, slab.y + 0.3, slab.z, 0.42, 1.7, tSlabHold);
  assert.equal(slabHit?.kind, "crushing_slab");
  assert.equal(slabHit?.isHazard, true);
  const tSlabUp = 2.9 - (slab.phase ?? 0) + (slab.cyclePeriod ?? 3.5) * 3;
  assert.equal(getCrushingSlabStateAt(slab, tSlabUp).state, "up");
  assert.notEqual(
    evaluateObstacleCollisions(r1, slab.x, slab.y + 0.3, slab.z, 0.42, 1.7, tSlabUp)?.kind,
    "crushing_slab",
  );
});

test("developer secret code 'setsna' unlocks and persists the Setsna Supermoto skin", () => {
  assert.equal(verifySkinUnlockCode("setsna"), SETSNA_SUPERMOTO_SKIN_ID);
  assert.equal(verifySkinUnlockCode("SETSNA"), SETSNA_SUPERMOTO_SKIN_ID);
  assert.equal(verifySkinUnlockCode("  setsna "), SETSNA_SUPERMOTO_SKIN_ID);
  assert.equal(verifySkinUnlockCode("hackerman"), null);
  assert.equal(verifySkinUnlockCode("wrong"), null);
  assert.equal(verifyDebugPassword("setsna"), false);

  const store = new Map<string, string>();
  const fakeStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
  };
  assert.deepEqual(loadUnlockedSkins(fakeStorage), []);
  saveUnlockedSkins(fakeStorage, [SETSNA_SUPERMOTO_SKIN_ID, SETSNA_SUPERMOTO_SKIN_ID]);
  assert.deepEqual(loadUnlockedSkins(fakeStorage), [SETSNA_SUPERMOTO_SKIN_ID]);
});

test("Wave 1 P0 regressions: climb summit pads reach yTop, jungle-2/3 bridge cp1->sh1, and boss/enemy speeds stay playable", () => {
  const GRAVITY = 29.5;
  const worldIds = ["jungle", "ice_cave", "lava_volcano", "ruins"];
  const summitPadKeys: Record<string, string> = {
    jungle: "j_pad3",
    ice_cave: "i_pad_top",
    lava_volcano: "v_pad_top",
    ruins: "r_pad_top",
  };

  for (const wid of worldIds) {
    const world = getWorldById(wid);
    for (const lvl of world.levels) {
      const course = buildRunnerCourse(lvl.grammarLevel, {
        worldId: world.id,
        levelIndex: lvl.index,
        worldLevelId: lvl.id,
        theme: world.palette,
        obstacleSet: world.obstacleSet,
        environment: world.environment,
        musicSlot: world.musicSlot,
        boss: lvl.boss,
      });

      // 1. All bosses & enemies must stay within playable peak speeds (v_peak = omega * patrolSpan)
      for (const en of course.enemies) {
        const peakSpeed = en.speed * en.patrolSpan;
        if (en.isBoss) {
          assert.ok(
            peakSpeed <= 10.0,
            `${lvl.id} boss ${en.id} peak speed ${peakSpeed.toFixed(2)} m/s exceeds 10 m/s`,
          );
        } else {
          assert.ok(
            peakSpeed <= 16.0,
            `${lvl.id} enemy ${en.id} peak speed ${peakSpeed.toFixed(2)} m/s exceeds 16 m/s`,
          );
        }
      }

      // 2. Summit launch pad in each 2D climb tower must clear zone.yTop with margin
      const zone = course.climbZones[0];
      assert.ok(zone, `${lvl.id} should have a 2D climb zone`);
      const padId = summitPadKeys[wid];
      const pad = course.obstacles.find((o) => o.kind === "jumppad" && o.id.includes(padId));
      assert.ok(pad, `${lvl.id} should have summit launch pad ${padId}`);
      const padApex = pad.y + (pad.jumpVy || 16) ** 2 / (2 * GRAVITY);
      assert.ok(
        padApex >= zone.yTop + 1.0,
        `${lvl.id} ${padId} apex ${padApex.toFixed(2)}m fails to clear summit ${zone.yTop.toFixed(2)}m + 1.0m`,
      );

      // 3. Jungle-2 & Jungle-3 must include j_sh0 to bridge j_cp1 back to j_sh1
      if (wid === "jungle" && lvl.index >= 2) {
        assert.ok(
          course.platforms.some((p) => p.id.includes("j_sh0")),
          `${lvl.id} must include j_sh0 shuttle bridging j_cp1 to j_sh1`,
        );
      }
    }
  }
});

test("Wave 1 & 3 regression: first-attempt grading separation, acceptedOrders, and Mistake Review fallback metadata", () => {
  // 1. Public stations must expose bilingual promptHint & promptHintDe while stripping answers/explanations
  const pubStations = getPublicStations();
  for (const st of pubStations) {
    for (const task of st.tasks) {
      const raw = task as Record<string, unknown>;
      assert.ok(task.promptHint.trim().length > 0, `Public task ${task.id} must include promptHint`);
      assert.ok(task.promptHintDe.trim().length > 0, `Public task ${task.id} must include promptHintDe`);
      assert.equal("correctAnswer" in raw, false, `Public task ${task.id} must not expose correctAnswer`);
      assert.equal("correctOrder" in raw, false, `Public task ${task.id} must not expose correctOrder`);
      assert.equal("explanation" in raw, false, `Public task ${task.id} must not expose explanation`);
      assert.equal("explanationDe" in raw, false, `Public task ${task.id} must not expose explanationDe`);
    }
  }

  // 2. Mistake Review fallback metadata: wrong/empty answers always return safe non-empty answer + explanations
  for (const st of GERMAN_GRAMMAR_STATIONS) {
    for (const task of st.tasks) {
      const wrongEval = evaluateTaskAnswer(st.id, task.id, "");
      assert.equal(wrongEval.ok, true);
      if (wrongEval.ok) {
        assert.equal(wrongEval.correct, false, `Empty answer must fail on ${task.id}`);
        assert.ok(wrongEval.correctAnswerDisplay.trim().length > 0, `Missing correctAnswerDisplay on ${task.id}`);
        assert.ok(wrongEval.explanation.trim().length > 4, `Missing explanation on ${task.id}`);
        assert.ok(wrongEval.explanationDe.trim().length > 4, `Missing explanationDe on ${task.id}`);
      }
    }
  }

  // 3. First-attempt grading logic must reflect true accuracy (no inflation to 10/10 or 3 stars)
  const st1 = GERMAN_GRAMMAR_STATIONS[0];
  const makeAnswers = (correctCountTarget: number): Record<string, unknown> => {
    const out: Record<string, unknown> = {};
    st1.tasks.forEach((task, idx) => {
      if (idx < correctCountTarget) {
        out[task.id] = task.kind === "choice" ? task.correctAnswer : task.correctOrder;
      } else {
        out[task.id] = task.kind === "choice" ? "__wrong__" : ["wrong", "order."];
      }
    });
    return out;
  };

  const six = evaluateStationSubmission(st1.id, makeAnswers(6));
  assert.equal(six.ok, true);
  if (six.ok) {
    assert.equal(six.evaluation.correctCount, 6);
    assert.equal(six.evaluation.passed, false);
    assert.equal(six.evaluation.stars, 0);
  }

  const seven = evaluateStationSubmission(st1.id, makeAnswers(7));
  assert.equal(seven.ok, true);
  if (seven.ok) {
    assert.equal(seven.evaluation.correctCount, 7);
    assert.equal(seven.evaluation.passed, true);
    assert.equal(seven.evaluation.stars, 1);
  }

  const eight = evaluateStationSubmission(st1.id, makeAnswers(8));
  assert.equal(eight.ok, true);
  if (eight.ok) {
    assert.equal(eight.evaluation.correctCount, 8);
    assert.equal(eight.evaluation.passed, true);
    assert.equal(eight.evaluation.stars, 2);
  }

  const ten = evaluateStationSubmission(st1.id, makeAnswers(10));
  assert.equal(ten.ok, true);
  if (ten.ok) {
    assert.equal(ten.evaluation.correctCount, 10);
    assert.equal(ten.evaluation.passed, true);
    assert.equal(ten.evaluation.stars, 3);
  }

  // 4. Multi-order acceptedOrders grading works for l4-t10, l5-t10, l6-t10
  assert.equal(
    evaluateTaskAnswer("lvl-4-dativ", "l4-t10", ["Der", "Trainer", "dankt", "dem", "Sportler", "freundlich."]).ok &&
      (evaluateTaskAnswer("lvl-4-dativ", "l4-t10", ["Der", "Trainer", "dankt", "dem", "Sportler", "freundlich."]) as { correct: boolean }).correct,
    true,
  );
  assert.equal(
    (evaluateTaskAnswer("lvl-5-perfekt", "l5-t10", ["Wir", "haben", "ein", "Lied", "zusammen", "gesungen."]) as { correct: boolean }).correct,
    true,
  );
  assert.equal(
    (evaluateTaskAnswer("lvl-6-nebensaetze", "l6-t10", ["dass", "heute", "unser", "Team", "stark", "spielt."]) as { correct: boolean }).correct,
    true,
  );
});

test("Wave 3 regression: all 5 previously duplicated world quizzes are distinct, bilingual, and valid", () => {
  const previouslyDuplicatedPairs: Array<[string, string, number]> = [
    ["ice_cave-1", "jungle-2", 2],
    ["lava_volcano-1", "ice_cave-2", 4],
    ["ruins-1", "ice_cave-3", 5],
    ["ruins-2", "lava_volcano-2", 6],
    ["ruins-3", "lava_volcano-3", 7],
  ];

  for (const [variantId, baseId, grammarLevel] of previouslyDuplicatedPairs) {
    assert.ok(WORLD_QUIZ_VARIANTS[variantId], `Expected dedicated quiz variant for ${variantId}`);
    const variantTasks = getWorldLevelTasks(variantId, grammarLevel);
    const baseTasks = getWorldLevelTasks(baseId, grammarLevel);

    assert.equal(variantTasks.length, 10, `${variantId} must have 10 tasks`);
    assert.equal(baseTasks.length, 10, `${baseId} must have 10 tasks`);

    const baseIds = new Set(baseTasks.map((t) => t.id));
    const basePrompts = new Set(baseTasks.map((t) => t.promptDe));
    for (const task of variantTasks) {
      assert.equal(baseIds.has(task.id), false, `${variantId} task ID ${task.id} must not duplicate ${baseId}`);
      assert.equal(basePrompts.has(task.promptDe), false, `${variantId} prompt "${task.promptDe}" must not duplicate ${baseId}`);
      assert.ok(getTaskSkillTag(task).length > 0, `Task ${task.id} must map to a skill tag`);

      if (task.kind === "choice") {
        assert.equal(task.options.length, 4, `${task.id} must have 4 options`);
        assert.equal(new Set(task.options).size, 4, `${task.id} options must be distinct`);
        assert.ok(task.options.includes(task.correctAnswer), `${task.id} correctAnswer must be in options`);
        const okEval = evaluateWorldTaskAnswer(variantId, grammarLevel, task.id, task.correctAnswer);
        assert.equal(okEval.ok, true);
        if (okEval.ok) assert.equal(okEval.correct, true);
      } else {
        assert.deepEqual(
          [...task.tiles].sort(),
          [...task.correctOrder].sort(),
          `${task.id} tiles must match correctOrder tokens`,
        );
        const okEval = evaluateWorldTaskAnswer(variantId, grammarLevel, task.id, task.correctOrder);
        assert.equal(okEval.ok, true);
        if (okEval.ok) assert.equal(okEval.correct, true);
      }

      const wrongEval = evaluateWorldTaskAnswer(variantId, grammarLevel, task.id, "__wrong__");
      assert.equal(wrongEval.ok, true);
      if (wrongEval.ok) {
        assert.equal(wrongEval.correct, false);
        assert.ok(wrongEval.correctAnswerDisplay.trim().length > 0);
        assert.ok(wrongEval.explanation.trim().length > 4);
        assert.ok(wrongEval.explanationDe.trim().length > 4);
      }
    }

    const pubStation = getPublicWorldLevelStation(variantId, grammarLevel);
    assert.equal(pubStation.tasks.length, 10);
    for (const pt of pubStation.tasks) {
      assert.ok(pt.promptHint.trim().length > 0 && pt.promptHintDe.trim().length > 0);
    }
  }
});

test("Wave 3 regression: math quiz never emits (0 × b) hints and unlocks Level 7 difficulty", () => {
  for (let lvl = 1; lvl <= 7; lvl++) {
    for (let i = 0; i < 60; i++) {
      const q = generateMathQuizQuestion(lvl);
      assert.equal(q.hint.includes("(0 ×"), false, `Level ${lvl} hint must not contain (0 ×: ${q.hint}`);
      assert.equal(q.hintDe.includes("(0 ×"), false, `Level ${lvl} hintDe must not contain (0 ×: ${q.hintDe}`);
      assert.ok(q.options.includes(q.correctAnswer));
    }
  }
});

test("Wave 3 & 4: sorting gauntlet, preposition SVG tasks, micro-dialogues, Leitner Fehler-Tresor, isomorphic scaffolding, and touch-native math", () => {
  // 1. SORTING_GAUNTLET_SETS (der/die/das, Akkusativ/Dativ, haben/sein)
  assert.equal(SORTING_GAUNTLET_SETS.length, 3);
  for (const set of SORTING_GAUNTLET_SETS) {
    assert.ok(set.lanes.length >= 2);
    assert.ok(set.items.length >= 6);
    for (const item of set.items) {
      assert.ok(set.lanes.includes(item.lane), `${item.id} lane ${item.lane} must be in ${set.id}`);
      assert.ok(item.explanationDe.trim().length > 6, `${item.id} must include explanationDe`);
    }
  }

  // 2. PREPOSITION_SVG_TASKS (all 8 spatial relations)
  assert.equal(PREPOSITION_SVG_TASKS.length, 8);
  const rels = new Set(PREPOSITION_SVG_TASKS.map((t) => t.relation));
  for (const req of ["auf", "unter", "in", "neben", "hinter", "vor", "über", "zwischen"]) {
    assert.ok(rels.has(req as (typeof PREPOSITION_SVG_TASKS)[number]["relation"]), `Missing preposition ${req}`);
  }
  for (const pt of PREPOSITION_SVG_TASKS) {
    assert.ok(pt.caseType === "akkusativ" || pt.caseType === "dativ");
    assert.equal(pt.options.length, 4);
    assert.ok(pt.options.includes(pt.correctAnswer));
    assert.ok(pt.explanationDe.trim().length > 6);
  }

  // 3. MICRO_DIALOGUE_TASKS
  assert.ok(MICRO_DIALOGUE_TASKS.length >= 6);
  for (const dlg of MICRO_DIALOGUE_TASKS) {
    assert.ok(dlg.speakerA.length > 0 && dlg.lineA.length > 0 && dlg.lineBTemplate.includes("___"));
    assert.equal(dlg.options.length, 4);
    assert.ok(dlg.options.includes(dlg.correctAnswer));
    assert.ok(dlg.explanationDe.trim().length > 6);
  }

  // 4. Leitner Spaced-Repetition "Fehler-Tresor"
  const t0 = 1_700_000_000_000;
  let lState = createLeitnerState();
  lState = recordLeitnerResult(lState, "l1-t1", true, t0);
  assert.equal(lState["l1-t1"].box, 2);
  assert.equal(lState["l1-t1"].nextDueMs, t0 + LEITNER_INTERVALS_MS[2]);
  assert.deepEqual(getLeitnerDueIds(lState, t0), []);
  assert.deepEqual(getLeitnerDueIds(lState, t0 + LEITNER_INTERVALS_MS[2]), ["l1-t1"]);

  // Promote up to max box 5
  lState = recordLeitnerResult(lState, "l1-t1", true, t0 + 1);
  lState = recordLeitnerResult(lState, "l1-t1", true, t0 + 2);
  lState = recordLeitnerResult(lState, "l1-t1", true, t0 + 3);
  lState = recordLeitnerResult(lState, "l1-t1", true, t0 + 4);
  assert.equal(lState["l1-t1"].box, 5);

  // Wrong answer demotes back to box 1 and becomes immediately due
  lState = recordLeitnerResult(lState, "l1-t1", false, t0 + 10);
  assert.equal(lState["l1-t1"].box, 1);
  assert.deepEqual(getLeitnerDueIds(lState, t0 + 10), ["l1-t1"]);

  // 5. Diagnostic Adaptive Scaffolding & Kasus cues
  const firstDativ = getIsomorphicTaskForSkill("dativ");
  assert.ok(firstDativ && firstDativ.skillTag === "dativ");
  const nextDativ = getIsomorphicTaskForSkill("dativ", [firstDativ.id]);
  assert.ok(nextDativ && nextDativ.id !== firstDativ.id);
  const genitivCue = getKasusCueColor("genitiv");
  assert.deepEqual(genitivCue, KASUS_CUE_COLORS.genitiv);
  assert.equal(getKasusCueColor("akkusativ")?.labelDe, "Akkusativ");
  assert.equal(getKasusCueColor("dativ")?.labelDe, "Dativ");
  assert.equal(getKasusCueColor("artikel")?.labelDe, "Nominativ");

  // 6. Touch-native math formats
  for (let lvl = 1; lvl <= 7; lvl++) {
    const nl = generateNumberLineChallenge(lvl);
    assert.ok(nl.max > nl.min);
    assert.ok(nl.target >= nl.min && nl.target <= nl.max);
    assert.ok(nl.tolerance > 0 && nl.promptDe.length > 4 && nl.hintDe.length > 4);

    const ft = generateFractionTileChallenge(lvl);
    assert.ok(ft.denominator >= 2);
    assert.ok(ft.numerator >= 1 && ft.numerator < ft.denominator);
    assert.equal(ft.totalTiles % ft.denominator, 0);
    assert.ok(ft.promptDe.length > 4 && ft.hintDe.length > 4);
  }
});





