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
  getActiveClimbZone,
  getEnemyStateAt,
  getLaserTrapStateAt,
  getPistonStateAt,
  getPlatformTransformAt,
  getSeesawAngle,
  getSpikeTrapStateAt,
  sampleCourseSurfaceAt,
  sampleCourseTrackProgress,
} from "./runner_course";
import { ClassroomHub } from "./classroom_hub";
import { MultiplayerHub } from "./multiplayer_hub";
import {
  signClassroomSessionCookie,
  verifyClassroomSessionCookie,
} from "./security";
import { checkMathQuizAnswer, generateMathQuizQuestion } from "./math_quiz";
import { encodeQrMatrix, renderQrSvg } from "./qr_svg";
import {
  GERMAN_GRAMMAR_STATIONS,
  TOTAL_GRAMMAR_LEVELS,
  VOCAB_ORBS_BY_LEVEL,
  evaluateTaskAnswer,
  getPublicStations,
} from "./german_curriculum";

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
  const atSummit = getActiveClimbZone(
    c1,
    cz.x + fx * (cz.length * 0.45),
    cz.yTop,
    cz.z + fz * (cz.length * 0.45),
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

  // 4. Approach corridor into 2D tower (before and through climb1 / clpad1) must have ZERO blocking walls
  const climb1 = c1.platforms.find((p) => p.id.includes("climb1"));
  const clpad1 = c1.obstacles.find((o) => o.id.includes("clpad1"));
  assert.ok(climb1 && clpad1, "2D tower must expose climb1 base deck and clpad1 trampoline");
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

  // 5. Launching from clpad1 must clear climb2a underside without ceiling bonk
  let simX = clpad1.x;
  let simY = clpad1.y + 0.05;
  let simZ = clpad1.z;
  let simVy = clpad1.jumpVy || 20.6;
  const simVx = czFx * (clpad1.forwardBoost || 6.4);
  const simVz = czFz * (clpad1.forwardBoost || 6.4);
  let reachedClimb2a = false;
  for (let step = 0; step < 60; step++) {
    const dt = 0.02;
    simVy += -32 * dt;
    simX += simVx * dt;
    simZ += simVz * dt;
    simY += simVy * dt;
    const zNow = getActiveClimbZone(c1, simX, simY, simZ);
    const col = evaluateSolidBlockCollisions(c1, simX, simY, simZ, simVy, 0.42, 1.55, 0, zNow);
    assert.equal(col.hitCeiling, false, `clpad1 arc step ${step} must not bonk head on climb2a underside`);
    if (simVy <= 0) {
      const surf = sampleCourseSurfaceAt(c1, simX, simY, simZ, 0.42, 0);
      if (surf && surf.platform.id.includes("climb2a") && simY <= surf.surfaceY + 0.4) {
        reachedClimb2a = true;
        break;
      }
    }
  }
  assert.equal(reachedClimb2a, true, "Jumping on clpad1 must land cleanly atop Stage 2 climb2a deck");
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



