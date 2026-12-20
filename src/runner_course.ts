// Deterministic 3D Winding Obstacle-Course Generator, Fall-Guys Skill Obstacles,
// In-World Choice Walls & Sentence Bridges, Enemies, Jump Pads & 10-Gate Progression.
// Pure TypeScript module with zero DOM/Three.js dependencies so it is 100% unit-testable.

import {
  GERMAN_GRAMMAR_STATIONS,
  VOCAB_ORBS_BY_LEVEL,
  evaluateTaskAnswer,
  getPublicStations,
  type GrammarStationSpec,
  type GrammarTaskChoice,
  type GrammarTaskWordOrder,
  type VocabOrbSpec,
} from "./german_curriculum";

let cachedTaskHintDeMap: Map<string, string> | null = null;
function getTaskHintDe(stationId: string, taskId: string, fallback: string): string {
  if (!cachedTaskHintDeMap) {
    cachedTaskHintDeMap = new Map<string, string>();
    for (const st of getPublicStations()) {
      for (const task of st.tasks) {
        if (task.promptHintDe) {
          cachedTaskHintDeMap.set(`${st.id}:${task.id}`, task.promptHintDe);
        }
      }
    }
  }
  return cachedTaskHintDeMap.get(`${stationId}:${taskId}`) || fallback;
}

export interface CourseTheme {
  id: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  waterColor: string;
  fogNear?: number;
  fogFar?: number;
  trackMain: string;
  trackTrim: string;
  trackAlt: string;
  hazardColor: string;
  accentColor: string;
}

export type CoursePlatformKind =
  | "static"
  | "moving"
  | "ramp"
  | "crumbling"
  | "checkpoint"
  | "finish"
  | "ice"
  | "conveyor"
  | "seesaw"
  | "hex"
  | "bridge_segment"
  | "balance_beam";

export interface CoursePlatform {
  id: string;
  kind: CoursePlatformKind;
  // Center X, top surface Y, center Z
  x: number;
  y: number;
  z: number;
  width: number;
  length: number;
  thickness: number;
  // Heading in radians (0 = -Z North, +PI/2 = -X West/Left, -PI/2 = +X East/Right)
  yaw?: number;
  // Optional ramp end height (at +localZ edge vs -localZ edge)
  yStart?: number;
  yEnd?: number;
  // Optional moving platform oscillation
  moveAxis?: "x" | "z" | "y" | "lateral" | "forward";
  moveAmp?: number;
  moveSpeed?: number;
  movePhase?: number;
  // Optional crumbling / hex collapse timings
  collapseDelay?: number;
  respawnDelay?: number;
  hexRadius?: number;
  // Conveyor & Ice surface physics
  conveyorSpeed?: number; // + forward, - reverse
  friction?: number; // 1.0 normal, ~0.14 ice
  // Seesaw beam tilt physics
  tiltAmp?: number;
  tiltSpeed?: number;
  tiltPhase?: number;
  tiltAxis?: "lateral" | "forward";
  // Progressive word-bridge linkage
  bridgeStepIndex?: number;
  taskId?: string;
  // Optional checkpoint / gate linkage
  gateIndex?: number; // 0..9+
  midClimbCheckpoint?: boolean;
  colorOverride?: string;
}

export interface CourseObstacle {
  id: string;
  kind:
    | "spinner"
    | "pendulum"
    | "bumper"
    | "boost"
    | "jumppad"
    | "piston"
    | "spike_trap"
    | "laser_trap"
    | "dart_trap"
    | "falling_icicle"
    | "flame_jet"
    | "crushing_slab";
  x: number;
  y: number;
  z: number;
  yaw?: number;
  // Spinner props
  armRadius?: number;
  armThickness?: number;
  barHeight?: number;
  speed?: number;
  phase?: number;
  // Pendulum props
  pivotHeight?: number;
  armLength?: number;
  swingAmp?: number;
  hammerRadius?: number;
  // Bumper props
  radius?: number;
  bounceForce?: number;
  // Boost / Jump Pad / Piston / Spike props
  width?: number;
  length?: number;
  height?: number;
  jumpVy?: number;
  forwardBoost?: number;
  // Piston props
  side?: -1 | 1;
  restOffset?: number;
  strokeDist?: number;
  knockForce?: number;
  // Spike floor trap props
  cyclePeriod?: number;
  activeDuration?: number;
  telegraphDuration?: number;
  spikeHeight?: number;
  // Laser beam trap props
  laserMode?: "pulse" | "sweep";
  laserSpan?: number;
  laserHeight?: number;
  sweepAmp?: number;
  sweepSpeed?: number;
  // Biome trap props (dart_trap / falling_icicle / flame_jet / crushing_slab)
  dropHeight?: number;
  projectileSpeed?: number;
}

export interface CourseEnemy {
  id: string;
  kind: "patrol_bot" | "charger_beetle" | "hopper_slime" | "roller_golem";
  x: number;
  y: number;
  z: number;
  yaw: number;
  patrolAxis: "lateral" | "forward";
  patrolSpan: number;
  speed: number;
  phase: number;
  radius: number;
  height: number;
  knockForce: number;
  isBoss?: boolean;
  bossNameKey?: string;
  bossScale?: number;
  maxHp?: number;
}

export interface CourseCollectible {
  id: string;
  x: number;
  y: number;
  z: number;
}

export interface CourseTntCrate {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  size: number;
  height: number;
  countdownSec: number;
  platformId?: string;
}

export interface CourseVocabOrb {
  id: string;
  x: number;
  y: number;
  z: number;
  termDe: string;
  meaningEn: string;
  tipDe: string;
  tipEn: string;
}

export type GateInteractionMode = "modal" | "choice_wall" | "word_bridge";

export interface CourseQuestionGate {
  index: number; // 0..9+
  taskId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  width: number;
  platformId: string;
  progressPct: number;
  interactionMode: GateInteractionMode;
  promptDe?: string;
  options?: string[];
}

export interface CourseChoiceWallPanel {
  id: string;
  optionText: string;
  isCorrect: boolean;
  colorHex: string;
  localX: number;
  width: number;
}

export interface CourseChoiceWall {
  id: string;
  gateIndex: number;
  taskId: string;
  promptDe: string;
  hintDe: string;
  hintEn: string;
  explanationDe: string;
  explanationEn: string;
  correctAnswer: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  totalWidth: number;
  height: number;
  panels: CourseChoiceWallPanel[];
}

export interface CourseWordSwitchPlate {
  id: string;
  word: string;
  expectedIndices: number[];
  x: number;
  y: number;
  z: number;
  yaw: number;
  width: number;
  length: number;
}

export interface CourseWordSwitch {
  id: string;
  gateIndex: number;
  taskId: string;
  promptDe: string;
  hintDe: string;
  hintEn: string;
  explanationDe: string;
  explanationEn: string;
  correctOrder: string[];
  courtyardX: number;
  courtyardY: number;
  courtyardZ: number;
  yaw: number;
  plates: CourseWordSwitchPlate[];
}

export interface CourseWaypoint {
  x: number;
  y: number;
  z: number;
  yaw: number;
  cumDist: number;
}

export interface CourseClimbZone {
  id: string;
  x: number;
  yBase: number;
  yTop: number;
  z: number;
  yaw: number;
  length: number;
  corridorWidth: number;
  biome?: string;
  variant?: string;
  difficultyTier?: number;
  accentColor?: string;
}

export interface CourseWall {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  width: number;
  length: number;
  height: number;
  wallJump?: boolean;
  colorOverride?: string;
}

export interface CourseSideWall {
  id: string;
  hostPlatformId: string;
  kind: "curb" | "cliff" | "ramp_bank" | "skirt";
  side: -1 | 1;
  x: number;
  y: number; // collider bottom Y
  z: number;
  width: number;
  length: number;
  height: number; // collider height above y
  yaw: number;
  hostY: number;
  riseAbove: number;
  hasPalisade?: boolean;
  isFinish?: boolean;
  isCorner?: boolean;
  outerDist?: number;
  slopeAngle?: number;
  midY?: number;
  solid: boolean;
}

export interface CourseVine {
  id: string;
  pivotX: number;
  pivotY: number;
  pivotZ: number;
  yaw: number;
  length: number;
  swingAmp: number;
  swingSpeed: number;
  phase: number;
  spanWidth: number;
}

export interface WorldBossSpec {
  id: string;
  nameKey?: string;
  enemyKind: "patrol_bot" | "charger_beetle" | "hopper_slime" | "roller_golem";
  speed?: number;
  radius?: number;
  height?: number;
  knockForce?: number;
  scale?: number;
}

export interface WorldCourseOptions {
  worldId?: string;
  worldLevelId?: string;
  levelIndex?: number;
  musicSlot?: string;
  obstacleSet?: string[];
  length?: number;
  checkpoints?: number;
  difficulty?: number;
  boss?: WorldBossSpec | null;
  themeOverride?: Partial<CourseTheme>;
}

export interface RunnerCourse {
  level: number;
  stationId: string;
  title: string;
  placeName: string;
  topicDe: string;
  topicEn: string;
  isHardcore: boolean;
  tntCountdownSec: number;
  worldId?: string;
  worldLevelId?: string;
  musicSlot?: string;
  obstacleSet?: string[];
  boss?: WorldBossSpec | null;
  theme: CourseTheme;
  spawn: { x: number; y: number; z: number; yaw: number };
  finish: { x: number; y: number; z: number; yaw: number; width: number };
  totalLength: number;
  waypoints: CourseWaypoint[];
  platforms: CoursePlatform[];
  walls: CourseWall[];
  sideWalls: CourseSideWall[];
  obstacles: CourseObstacle[];
  enemies: CourseEnemy[];
  gates: CourseQuestionGate[];
  choiceWalls: CourseChoiceWall[];
  wordSwitches: CourseWordSwitch[];
  climbZones: CourseClimbZone[];
  collectibles: CourseCollectible[];
  tntCrates: CourseTntCrate[];
  vocabOrbs: CourseVocabOrb[];
  vines: CourseVine[];
  voidY: number;
}

export interface LevelDifficultyProfile {
  level: number;
  trackWidth: number;
  beamWidth: number;
  chokeWidth: number;
  gapScale: number;
  speedScale: number;
  tntCountdownSec: number;
  crumbleDelay: number;
  enemySpeedMul: number;
  extraEnemies: number;
  spikesEnabled: boolean;
  lasersEnabled: boolean;
  isHardcore: boolean;
}

export const LEVEL_DIFFICULTY_PROFILES: Record<number, LevelDifficultyProfile> = {
  1: {
    level: 1,
    trackWidth: 22.0,
    beamWidth: 5.2,
    chokeWidth: 9.2,
    gapScale: 0.94,
    speedScale: 0.84,
    tntCountdownSec: 10,
    crumbleDelay: 1.05,
    enemySpeedMul: 0.9,
    extraEnemies: 0,
    spikesEnabled: false,
    lasersEnabled: false,
    isHardcore: false,
  },
  2: {
    level: 2,
    trackWidth: 21.4,
    beamWidth: 4.5,
    chokeWidth: 8.6,
    gapScale: 1.0,
    speedScale: 0.94,
    tntCountdownSec: 9.5,
    crumbleDelay: 0.98,
    enemySpeedMul: 0.98,
    extraEnemies: 1,
    spikesEnabled: true,
    lasersEnabled: false,
    isHardcore: false,
  },
  3: {
    level: 3,
    trackWidth: 21.0,
    beamWidth: 3.9,
    chokeWidth: 8.0,
    gapScale: 1.06,
    speedScale: 1.04,
    tntCountdownSec: 8.8,
    crumbleDelay: 0.92,
    enemySpeedMul: 1.06,
    extraEnemies: 1,
    spikesEnabled: true,
    lasersEnabled: true,
    isHardcore: false,
  },
  4: {
    level: 4,
    trackWidth: 20.6,
    beamWidth: 3.3,
    chokeWidth: 7.4,
    gapScale: 1.12,
    speedScale: 1.14,
    tntCountdownSec: 8.2,
    crumbleDelay: 0.85,
    enemySpeedMul: 1.15,
    extraEnemies: 2,
    spikesEnabled: true,
    lasersEnabled: true,
    isHardcore: false,
  },
  5: {
    level: 5,
    trackWidth: 20.4,
    beamWidth: 2.75,
    chokeWidth: 6.8,
    gapScale: 1.18,
    speedScale: 1.24,
    tntCountdownSec: 7.5,
    crumbleDelay: 0.78,
    enemySpeedMul: 1.24,
    extraEnemies: 2,
    spikesEnabled: true,
    lasersEnabled: true,
    isHardcore: false,
  },
  6: {
    level: 6,
    trackWidth: 20.2,
    beamWidth: 2.25,
    chokeWidth: 6.2,
    gapScale: 1.25,
    speedScale: 1.34,
    tntCountdownSec: 7.0,
    crumbleDelay: 0.72,
    enemySpeedMul: 1.34,
    extraEnemies: 3,
    spikesEnabled: true,
    lasersEnabled: true,
    isHardcore: false,
  },
  7: {
    level: 7,
    trackWidth: 20.0,
    beamWidth: 1.75,
    chokeWidth: 5.4,
    gapScale: 1.34,
    speedScale: 1.48,
    tntCountdownSec: 6.0,
    crumbleDelay: 0.62,
    enemySpeedMul: 1.48,
    extraEnemies: 4,
    spikesEnabled: true,
    lasersEnabled: true,
    isHardcore: true,
  },
};

export const COURSE_THEMES: Record<number, CourseTheme> = {
  1: {
    id: "meadow_plaza",
    skyTop: "#6db3f2",
    skyHorizon: "#cce9fb",
    fogColor: "#c9e7fa",
    waterColor: "#4fa8de",
    trackMain: "#e8dfc8",
    trackTrim: "#2c7a4b",
    trackAlt: "#86c864",
    hazardColor: "#df5246",
    accentColor: "#f4c44e",
  },
  2: {
    id: "windmill_bakery",
    skyTop: "#6ca6eb",
    skyHorizon: "#fbe2c8",
    fogColor: "#f6dfca",
    waterColor: "#469fd4",
    trackMain: "#f2eadb",
    trackTrim: "#d96b43",
    trackAlt: "#c9935b",
    hazardColor: "#be3438",
    accentColor: "#ffb642",
  },
  3: {
    id: "matcha_library",
    skyTop: "#5f9ee6",
    skyHorizon: "#d6eef8",
    fogColor: "#d3ecf7",
    waterColor: "#398ec4",
    trackMain: "#f5f2ec",
    trackTrim: "#2589a8",
    trackAlt: "#deb07c",
    hazardColor: "#e66a2e",
    accentColor: "#47b0a3",
  },
  4: {
    id: "botanical_garden",
    skyTop: "#679be8",
    skyHorizon: "#e4defa",
    fogColor: "#e0daf6",
    waterColor: "#499ad1",
    trackMain: "#ede8f5",
    trackTrim: "#7c5cdb",
    trackAlt: "#78c86c",
    hazardColor: "#d95ca3",
    accentColor: "#f6d55c",
  },
  5: {
    id: "alpine_frost",
    skyTop: "#558be0",
    skyHorizon: "#d9ecff",
    fogColor: "#d7ebff",
    waterColor: "#2f78b8",
    trackMain: "#f3f7fc",
    trackTrim: "#2b63c9",
    trackAlt: "#b4c0cc",
    hazardColor: "#df5246",
    accentColor: "#5ce6db",
  },
  6: {
    id: "starlight_launchpad",
    skyTop: "#3d5fa8",
    skyHorizon: "#c4d8f7",
    fogColor: "#bfd3f5",
    waterColor: "#356cb0",
    trackMain: "#e2e6ee",
    trackTrim: "#d6456b",
    trackAlt: "#5b63b8",
    hazardColor: "#ff5a1f",
    accentColor: "#f4c44e",
  },
  7: {
    id: "obsidian_caldera",
    skyTop: "#2b1629",
    skyHorizon: "#d97742",
    fogColor: "#c86d46",
    waterColor: "#9a2c1f",
    trackMain: "#373c48",
    trackTrim: "#f97316",
    trackAlt: "#574352",
    hazardColor: "#ef4444",
    accentColor: "#facc15",
  },
};

const CHOICE_WALL_COLORS = ["#2563eb", "#db2777", "#d97706", "#7c3aed"];

function getStationForLevel(level: number): GrammarStationSpec {
  const clamped = Math.max(1, Math.min(GERMAN_GRAMMAR_STATIONS.length, Math.trunc(level)));
  return GERMAN_GRAMMAR_STATIONS[clamped - 1];
}

function forwardVec(yaw: number): { fx: number; fz: number; rx: number; rz: number } {
  return {
    fx: -Math.sin(yaw),
    fz: -Math.cos(yaw),
    rx: Math.cos(yaw),
    rz: -Math.sin(yaw),
  };
}

function worldToLocalXZ(
  wx: number,
  wz: number,
  cx: number,
  cz: number,
  yaw: number,
): { lx: number; lz: number } {
  const dx = wx - cx;
  const dz = wz - cz;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return {
    lx: dx * c - dz * s,
    lz: dx * s + dz * c,
  };
}

class CourseBuilder {
  public readonly lvl: number;
  public readonly station: GrammarStationSpec;
  public readonly profile: LevelDifficultyProfile;
  public readonly speedScale: number;
  public readonly worldOptions?: WorldCourseOptions;
  public readonly platforms: CoursePlatform[] = [];
  public readonly walls: CourseWall[] = [];
  public readonly obstacles: CourseObstacle[] = [];
  public readonly enemies: CourseEnemy[] = [];
  public readonly gates: CourseQuestionGate[] = [];
  public readonly choiceWalls: CourseChoiceWall[] = [];
  public readonly wordSwitches: CourseWordSwitch[] = [];
  public readonly climbZones: CourseClimbZone[] = [];
  public readonly collectibles: CourseCollectible[] = [];
  public readonly tntCrates: CourseTntCrate[] = [];
  public readonly vocabOrbs: CourseVocabOrb[] = [];
  public readonly vines: CourseVine[] = [];
  public readonly waypoints: CourseWaypoint[] = [];

  public x = 0;
  public y = 0;
  public z = 0;
  public yaw = 0;
  private cumDist = 0;
  private seq = 0;

  constructor(level: number, worldOptions?: WorldCourseOptions) {
    this.worldOptions = worldOptions;
    this.station = getStationForLevel(level);
    this.lvl = this.station.level;
    const diffLevel = worldOptions?.difficulty
      ? Math.max(1, Math.min(7, Math.round(worldOptions.difficulty)))
      : this.lvl;
    this.profile = LEVEL_DIFFICULTY_PROFILES[diffLevel] || LEVEL_DIFFICULTY_PROFILES[1];
    this.speedScale = this.profile.speedScale;
    this.waypoints.push({ x: 0, y: 0, z: 0, yaw: 0, cumDist: 0 });
  }

  private uid(tag: string): string {
    this.seq += 1;
    return `l${this.lvl}-${tag}-${this.seq}`;
  }

  private recordWaypoint(x: number, y: number, z: number, yaw: number): void {
    const prev = this.waypoints[this.waypoints.length - 1];
    const step = prev ? Math.hypot(x - prev.x, z - prev.z) : 0;
    this.cumDist += step;
    this.waypoints.push({ x, y, z, yaw, cumDist: this.cumDist });
  }

  public advance(dist: number, dy = 0): void {
    const { fx, fz } = forwardVec(this.yaw);
    this.x += fx * dist;
    this.z += fz * dist;
    this.y += dy;
    this.recordWaypoint(this.x, this.y, this.z, this.yaw);
  }

  public addStartPlaza(width = 28.0, length = 22.0): void {
    const { fx, fz } = forwardVec(this.yaw);
    const centerOffset = length * 0.5 - 6;
    this.platforms.push({
      id: this.uid("start"),
      kind: "static",
      x: this.x + fx * centerOffset,
      y: this.y,
      z: this.z + fz * centerOffset,
      width,
      length,
      thickness: 2.2,
      yaw: this.yaw,
    });
    this.advance(length - 6, 0);
  }

  public addStraight(
    length: number,
    width = 22.0,
    opts?: { gapBefore?: number; riseBefore?: number },
  ): CoursePlatform {
    if (opts?.gapBefore || opts?.riseBefore) {
      this.advance(opts.gapBefore || 0, opts.riseBefore || 0);
    }
    const { fx, fz } = forwardVec(this.yaw);
    const cx = this.x + fx * (length * 0.5);
    const cz = this.z + fz * (length * 0.5);
    const plat: CoursePlatform = {
      id: this.uid("plat"),
      kind: "static",
      x: cx,
      y: this.y,
      z: cz,
      width,
      length,
      thickness: 1.65,
      yaw: this.yaw,
    };
    this.platforms.push(plat);
    this.advance(length, 0);
    return plat;
  }

  public addIceLane(length = 18, width = 21.0, gapBefore = 0): CoursePlatform {
    if (gapBefore > 0) this.advance(gapBefore, 0);
    const { fx, fz } = forwardVec(this.yaw);
    const cx = this.x + fx * (length * 0.5);
    const cz = this.z + fz * (length * 0.5);
    const plat: CoursePlatform = {
      id: this.uid("ice"),
      kind: "ice",
      x: cx,
      y: this.y,
      z: cz,
      width,
      length,
      thickness: 1.6,
      yaw: this.yaw,
      friction: 0.22,
      colorOverride: "#b7ecff",
    };
    this.platforms.push(plat);
    this.addStarRowOnSegment(cx, this.y, cz, this.yaw, -length * 0.35, length * 0.35, 3, -5.2);
    this.addStarRowOnSegment(cx, this.y, cz, this.yaw, -length * 0.35, length * 0.35, 3, 5.2);
    this.advance(length, 0);
    return plat;
  }

  public addConveyorLane(length = 18, width = 21.0, conveyorSpeed = 4.2, gapBefore = 0): CoursePlatform {
    if (gapBefore > 0) this.advance(gapBefore, 0);
    const { fx, fz } = forwardVec(this.yaw);
    const cx = this.x + fx * (length * 0.5);
    const cz = this.z + fz * (length * 0.5);
    const plat: CoursePlatform = {
      id: this.uid("conv"),
      kind: "conveyor",
      x: cx,
      y: this.y,
      z: cz,
      width,
      length,
      thickness: 1.65,
      yaw: this.yaw,
      conveyorSpeed,
    };
    this.platforms.push(plat);
    this.addStarRowOnSegment(cx, this.y, cz, this.yaw, -length * 0.32, length * 0.32, 3, 0);
    this.advance(length, 0);
    return plat;
  }

  public addSeesawBridge(
    count = 2,
    width = 22.0,
    length = 12.6,
    tiltAmp = 0.2,
    tiltSpeed = 1.05,
    gap = 1.6,
  ): void {
    this.advance(gap, 0.12);
    for (let i = 0; i < count; i++) {
      const { fx, fz } = forwardVec(this.yaw);
      const cx = this.x + fx * (length * 0.5);
      const cz = this.z + fz * (length * 0.5);
      this.platforms.push({
        id: this.uid("seesaw"),
        kind: "seesaw",
        x: cx,
        y: this.y,
        z: cz,
        width,
        length,
        thickness: 1.2,
        yaw: this.yaw,
        friction: 0.24,
        tiltAmp,
        tiltSpeed: tiltSpeed * this.speedScale,
        tiltPhase: i * 1.6,
      });
      this.addStarAt(cx, this.y + 0.55, cz);
      this.advance(length + gap, 0);
    }
  }

  /** Narrower choke-point balance bridge ("Engstelle") sized comfortably for 20 runners. */
  public addChokeBridge(
    length = 18.0,
    narrowWidth = 9.0,
    opts?: { gapBefore?: number; spinner?: boolean; bumpers?: boolean },
  ): CoursePlatform {
    if (opts?.gapBefore) this.advance(opts.gapBefore, 0);
    const { fx, fz } = forwardVec(this.yaw);
    const cx = this.x + fx * (length * 0.5);
    const cz = this.z + fz * (length * 0.5);
    const plat: CoursePlatform = {
      id: this.uid("choke"),
      kind: "static",
      x: cx,
      y: this.y,
      z: cz,
      width: narrowWidth,
      length,
      thickness: 1.5,
      yaw: this.yaw,
      colorOverride: "#f4d38c",
    };
    this.platforms.push(plat);
    this.addStarRowOnSegment(cx, this.y, cz, this.yaw, -length * 0.35, length * 0.35, 3, 0);
    if (opts?.spinner) {
      this.addSpinnerAt(cx, this.y, cz, Math.min(5.2, narrowWidth * 0.56), 1.4, 0.4);
    }
    if (opts?.bumpers) {
      this.addBumperPairAt(cx, this.y, cz, this.yaw, narrowWidth * 0.26, 3.2, 19.5);
    }
    this.advance(length, 0);
    return plat;
  }

  /** Precision narrow balance beam whose width shrinks steadily from Level 1 to Level 7 Hardcore. */
  public addBalanceBeam(
    length = 16.0,
    beamWidth?: number,
    opts?: { gapBefore?: number; riseBefore?: number; laser?: boolean; lateralOffset?: number },
  ): CoursePlatform {
    if (opts?.gapBefore || opts?.riseBefore) {
      this.advance(opts.gapBefore || 0, opts.riseBefore || 0);
    }
    const w = Math.max(1.65, beamWidth ?? this.profile.beamWidth);
    const { fx, fz, rx, rz } = forwardVec(this.yaw);
    const lat = opts?.lateralOffset ?? 0;
    const cx = this.x + fx * (length * 0.5) + rx * lat;
    const cz = this.z + fz * (length * 0.5) + rz * lat;
    const plat: CoursePlatform = {
      id: this.uid("beam"),
      kind: "balance_beam",
      x: cx,
      y: this.y,
      z: cz,
      width: w,
      length,
      thickness: 1.15,
      yaw: this.yaw,
      colorOverride: this.profile.isHardcore ? "#b45309" : "#d99b4e",
    };
    this.platforms.push(plat);
    this.addStarRowOnSegment(cx, this.y, cz, this.yaw, -length * 0.35, length * 0.35, 3, 0);
    if (opts?.laser && this.profile.lasersEnabled) {
      this.addLaserTrapAt(cx, this.y, cz, this.yaw, {
        laserMode: this.lvl >= 5 ? "sweep" : "pulse",
        laserSpan: Math.max(4.6, w + 2.6),
        laserHeight: 0.72,
        sweepAmp: Math.min(4.2, length * 0.28),
        phase: 0.6,
      });
    }
    this.advance(length, 0);
    return plat;
  }

  /** Telegraphed retractable floor spike pad: idle -> amber warning -> extended sharp spikes. */
  public addSpikeTrapAt(
    cx: number,
    y: number,
    cz: number,
    yaw: number,
    opts?: {
      width?: number;
      length?: number;
      cyclePeriod?: number;
      activeDuration?: number;
      telegraphDuration?: number;
      phase?: number;
    },
  ): void {
    const period = Math.max(2.1, (opts?.cyclePeriod ?? 3.4) / Math.sqrt(this.speedScale));
    this.obstacles.push({
      id: this.uid("spike"),
      kind: "spike_trap",
      x: cx,
      y,
      z: cz,
      yaw,
      width: opts?.width ?? 6.4,
      length: opts?.length ?? 4.6,
      cyclePeriod: period,
      activeDuration: opts?.activeDuration ?? Math.min(period * 0.38, 1.05),
      telegraphDuration: opts?.telegraphDuration ?? 0.68,
      spikeHeight: 1.05,
      phase: opts?.phase ?? 0,
      knockForce: 21.5 + (this.lvl - 1) * 0.8,
    });
  }

  /** Pulsing or sweeping crimson laser emitter gate spanning the lane; jump over or time the off window. */
  public addLaserTrapAt(
    cx: number,
    y: number,
    cz: number,
    yaw: number,
    opts?: {
      laserMode?: "pulse" | "sweep";
      laserSpan?: number;
      laserHeight?: number;
      cyclePeriod?: number;
      activeDuration?: number;
      sweepAmp?: number;
      sweepSpeed?: number;
      phase?: number;
    },
  ): void {
    const mode = opts?.laserMode ?? (this.lvl >= 5 ? "sweep" : "pulse");
    const period = Math.max(2.0, (opts?.cyclePeriod ?? 3.2) / Math.sqrt(this.speedScale));
    this.obstacles.push({
      id: this.uid("laser"),
      kind: "laser_trap",
      x: cx,
      y,
      z: cz,
      yaw,
      laserMode: mode,
      laserSpan: opts?.laserSpan ?? Math.max(8.5, this.profile.trackWidth * 0.88),
      laserHeight: opts?.laserHeight ?? 0.78,
      cyclePeriod: period,
      activeDuration: opts?.activeDuration ?? Math.min(period * 0.56, 1.6),
      telegraphDuration: 0.45,
      sweepAmp: opts?.sweepAmp ?? 4.8,
      sweepSpeed: (opts?.sweepSpeed ?? 1.25) * this.speedScale,
      phase: opts?.phase ?? 0,
      knockForce: 22.5 + (this.lvl - 1) * 0.9,
    });
  }

  /** Jungle / Ruins blowgun wall dart shooter firing poison/temple arrows horizontally across the lane. */
  public addDartTrapAt(
    cx: number,
    y: number,
    cz: number,
    yaw: number,
    opts?: {
      side?: -1 | 1;
      span?: number;
      height?: number;
      cyclePeriod?: number;
      phase?: number;
    },
  ): void {
    const period = Math.max(1.8, (opts?.cyclePeriod ?? 2.65) / Math.sqrt(this.speedScale));
    this.obstacles.push({
      id: this.uid("dart"),
      kind: "dart_trap",
      x: cx,
      y,
      z: cz,
      yaw,
      side: opts?.side ?? -1,
      laserSpan: opts?.span ?? Math.max(10.0, this.profile.trackWidth),
      laserHeight: opts?.height ?? 0.95,
      cyclePeriod: period,
      activeDuration: Math.min(period * 0.45, 0.92),
      telegraphDuration: 0.58,
      phase: opts?.phase ?? 0,
      knockForce: 19.5 + (this.lvl - 1) * 0.8,
    });
  }

  /** Ice Cave overhead crystal icicle that trembles, telegraphs on the ice below, plummets, and regrows. */
  public addFallingIcicleAt(
    cx: number,
    y: number,
    cz: number,
    yaw: number,
    opts?: {
      dropHeight?: number;
      radius?: number;
      cyclePeriod?: number;
      phase?: number;
    },
  ): void {
    const period = Math.max(2.2, (opts?.cyclePeriod ?? 3.1) / Math.sqrt(this.speedScale));
    this.obstacles.push({
      id: this.uid("icicle"),
      kind: "falling_icicle",
      x: cx,
      y,
      z: cz,
      yaw,
      dropHeight: opts?.dropHeight ?? 8.6,
      radius: opts?.radius ?? 1.45,
      cyclePeriod: period,
      activeDuration: 0.52,
      telegraphDuration: 0.78,
      phase: opts?.phase ?? 0,
      knockForce: 18.0 + (this.lvl - 1) * 0.7,
    });
  }

  /** Lava Volcano floor magma geyser erupting a tall roaring fire column on a readable rhythm. */
  public addFlameJetAt(
    cx: number,
    y: number,
    cz: number,
    yaw: number,
    opts?: {
      height?: number;
      radius?: number;
      cyclePeriod?: number;
      activeDuration?: number;
      phase?: number;
    },
  ): void {
    const period = Math.max(2.0, (opts?.cyclePeriod ?? 3.0) / Math.sqrt(this.speedScale));
    this.obstacles.push({
      id: this.uid("flame"),
      kind: "flame_jet",
      x: cx,
      y,
      z: cz,
      yaw,
      height: opts?.height ?? 5.4,
      radius: opts?.radius ?? 1.75,
      cyclePeriod: period,
      activeDuration: opts?.activeDuration ?? Math.min(period * 0.36, 1.05),
      telegraphDuration: 0.65,
      phase: opts?.phase ?? 0,
      knockForce: 21.5 + (this.lvl - 1) * 0.9,
    });
  }

  /** Ruins heavy carved temple stone drop-block that trembles overhead and slams onto the path. */
  public addCrushingSlabAt(
    cx: number,
    y: number,
    cz: number,
    yaw: number,
    opts?: {
      width?: number;
      length?: number;
      dropHeight?: number;
      cyclePeriod?: number;
      phase?: number;
    },
  ): void {
    const period = Math.max(2.6, (opts?.cyclePeriod ?? 3.5) / Math.sqrt(this.speedScale));
    this.obstacles.push({
      id: this.uid("slab"),
      kind: "crushing_slab",
      x: cx,
      y,
      z: cz,
      yaw,
      width: opts?.width ?? 7.8,
      length: opts?.length ?? 4.2,
      height: 2.2,
      dropHeight: opts?.dropHeight ?? 6.4,
      cyclePeriod: period,
      activeDuration: 0.65,
      telegraphDuration: 0.8,
      phase: opts?.phase ?? 0,
      knockForce: 22.0 + (this.lvl - 1) * 0.8,
    });
  }

  /**
   * 4 Fundamentally Different, ~2x Longer (~115–138m), Harder 2D Side-View Climbing Worlds!
   * - Jungle: Canopy stairs, wall blowgun dart traps, REAL playable 2D swinging vines, bamboo shuttles, mossy wall-jump chimney, totem crown!
   * - Ice Cave: Slippery glacier slides, falling icicles, twin icy seesaws, frozen lift shaft, ice wall-jump chimney, crystal bridge!
   * - Lava Volcano: Magma flame geyser catwalk, rapid crumbling basalt islands, diagonal lava shuttle, furnace wall-jump chimney, caldera gauntlet!
   * - Ruins: Temple crushing slabs, dual dart-arrow columns, rising sandstone shaft, tall obelisk wall-jump chimney, apex sanctuary!
   */
  public addVerticalClimbTower(
    riseTotal = 34.0,
    opts?: { biome?: string; variant?: string; difficultyTier?: number },
  ): CoursePlatform {
    const startLanding = this.addStraight(10.0, 21.0, { gapBefore: 0 });
    const { fx, fz } = forwardVec(this.yaw);
    const anchorX = this.x;
    const anchorZ = this.z;
    const baseY = this.y;

    const biome = opts?.biome || this.worldOptions?.worldId || "default";
    const worldLvlIdx = this.worldOptions?.levelIndex || 1;
    const effectiveBiome =
      biome === "jungle" || biome === "ice_cave" || biome === "lava_volcano" || biome === "ruins"
        ? biome
        : (["jungle", "ice_cave", "lava_volcano", "ruins"] as const)[(this.lvl - 1) % 4];

    const variant =
      opts?.variant ||
      (effectiveBiome === "jungle"
        ? worldLvlIdx === 1
          ? "canopy_bounce"
          : worldLvlIdx === 2
            ? "vine_switchback"
            : "totem_gauntlet"
        : effectiveBiome === "ice_cave"
          ? "ice_ascent"
          : effectiveBiome === "lava_volcano"
            ? "lava_crater"
            : "ruins_spire");

    const difficultyTier =
      opts?.difficultyTier ??
      (variant === "canopy_bounce"
        ? 1
        : variant === "vine_switchback"
          ? 2
          : variant === "totem_gauntlet"
            ? 3
            : variant === "ice_ascent"
              ? 3 + worldLvlIdx
              : variant === "lava_crater"
                ? 5 + worldLvlIdx
                : 7 + worldLvlIdx);

    const biomeStyles: Record<
      string,
      { deck: string; wall: string; accent: string; alcove: string; cp: string }
    > = {
      canopy_bounce: { deck: "#4ea34e", wall: "#5e4328", accent: "#a3e635", alcove: "#fde047", cp: "#34d399" },
      vine_switchback: { deck: "#357a49", wall: "#3a5c3c", accent: "#facc15", alcove: "#fef08a", cp: "#2dd4bf" },
      totem_gauntlet: { deck: "#5f7056", wall: "#4e5c4a", accent: "#f59e0b", alcove: "#fbbf24", cp: "#22d3ee" },
      ice_ascent: { deck: "#b7ecff", wall: "#1e3a5f", accent: "#7dd3fc", alcove: "#e0f2fe", cp: "#38bdf8" },
      lava_crater: { deck: "#4b3030", wall: "#3b1d1d", accent: "#fb923c", alcove: "#fde047", cp: "#f97316" },
      ruins_spire: { deck: "#b89b65", wall: "#635035", accent: "#34d399", alcove: "#fef3c7", cp: "#10b981" },
    };
    const st = biomeStyles[variant] || biomeStyles.canopy_bounce;

    const ledgeWidth =
      effectiveBiome === "jungle"
        ? Math.max(11.4, 13.8 - (worldLvlIdx - 1) * 1.1)
        : effectiveBiome === "ice_cave"
          ? 12.2
          : effectiveBiome === "lava_volcano"
            ? 10.8
            : 10.4;
    const spdMul =
      effectiveBiome === "jungle"
        ? 0.94 + (worldLvlIdx - 1) * 0.14
        : effectiveBiome === "ice_cave"
          ? 1.18 + (worldLvlIdx - 1) * 0.08
          : effectiveBiome === "lava_volcano"
            ? 1.28 + (worldLvlIdx - 1) * 0.1
            : 1.32 + (worldLvlIdx - 1) * 0.1;

    const atF = (f: number) => ({
      x: anchorX + fx * f,
      z: anchorZ + fz * f,
    });
    // Align 2D climb traps (darts, pendulums, pistons) along the side-view climb plane
    const trapYaw = this.yaw + Math.PI * 0.5;
    const addPlat = (
      tag: string,
      kind: CoursePlatformKind,
      fCenter: number,
      y: number,
      len: number,
      extra?: Partial<CoursePlatform>,
    ) => {
      const pos = atF(fCenter);
      const plat: CoursePlatform = {
        id: this.uid(tag),
        kind,
        x: pos.x,
        y,
        z: pos.z,
        width: ledgeWidth,
        length: len,
        thickness: 1.45,
        yaw: this.yaw,
        colorOverride: st.deck,
        ...extra,
      };
      this.platforms.push(plat);
      return plat;
    };
    const addPad = (tag: string, fPos: number, y: number, jumpVy: number, forwardBoost: number) => {
      const pos = atF(fPos);
      this.obstacles.push({
        id: this.uid(tag),
        kind: "jumppad",
        x: pos.x,
        y,
        z: pos.z,
        yaw: this.yaw,
        width: Math.min(8.8, ledgeWidth - 1.4),
        length: 3.8,
        jumpVy,
        forwardBoost,
      });
    };
    const addVine2D = (fPos: number, yPivot: number, len = 7.4, phase = 0) => {
      const pos = atF(fPos);
      this.vines.push({
        id: this.uid("clvine"),
        pivotX: pos.x,
        pivotY: yPivot,
        pivotZ: pos.z,
        yaw: this.yaw,
        length: len,
        swingAmp: 0.42,
        swingSpeed: 1.48 * Math.min(1.2, spdMul),
        phase,
        spanWidth: ledgeWidth + 3.2,
      });
      this.addStarAt(pos.x, yPivot - len + 0.8, pos.z);
    };

    let minF = -30.0;
    let maxF = 92.0;
    let effectiveRise = Math.max(32.0, riseTotal);

    if (effectiveBiome === "jungle") {
      // ===== JUNGLE: Canopy Stairs + Blowgun Darts + REAL 2D Swinging Vines + Twin Chimney + Totem Crown =====
      effectiveRise = 33.5 + (worldLvlIdx - 1) * 3.0;
      minF = -26.0;
      maxF = 98.0;

      // Phase 1: Entry canopy bounce deck + poison dart shooter
      addPlat("j_cl1", "static", 6.0, baseY, 12.0);
      this.addDartTrapAt(atF(8.0).x, baseY, atF(8.0).z, trapYaw, { side: -1, span: 14.0, phase: 0.2 });
      addPad("j_pad1", 10.2, baseY, 20.5, 7.6);

      // Phase 2: Stepped tree-trunk landing + 2D swinging vine ravine!
      const y2 = baseY + 6.4;
      addPlat("j_cl2", "static", 20.5, y2, 11.0);
      this.addEnemyAt("hopper_slime", atF(20.5).x, y2, atF(20.5).z, this.yaw, { patrolAxis: "forward", patrolSpan: 3.4, speed: 1.3 * spdMul });
      addVine2D(31.5, y2 + 11.0, 7.4, 0);
      addVine2D(42.5, y2 + 12.2, 7.4, 1.5);
      if (worldLvlIdx >= 2) {
        addVine2D(53.0, y2 + 13.0, 7.2, 2.9);
      }

      // Phase 3: Mid-Climb Checkpoint #1 after the vines!
      const cp1F = worldLvlIdx >= 2 ? 64.5 : 54.0;
      const y3 = y2 + 2.6;
      addPlat("j_cp1", "checkpoint", cp1F, y3, 10.5, { midClimbCheckpoint: true, colorOverride: st.cp });
      this.addStarRowOnSegment(atF(cp1F).x, y3, atF(cp1F).z, this.yaw, -3.0, 3.0, 3, 0);

      // Counter-phase bamboo shuttles heading BACK left toward the Wall-Jump Chimney
      if (worldLvlIdx >= 2) {
        addPlat("j_sh0", "moving", 50.0, y3 + 2.2, 7.6, { moveAxis: "forward", moveAmp: 3.4, moveSpeed: 1.05 * spdMul, movePhase: Math.PI * 0.5 });
      }
      addPlat("j_sh1", "moving", 36.0, y3 + 3.8, 7.2, { moveAxis: "forward", moveAmp: 4.2, moveSpeed: 1.15 * spdMul, movePhase: 0 });
      const isJungleIntro = this.worldOptions?.worldId === "jungle" && worldLvlIdx === 1;
      addPlat("j_crumb1", isJungleIntro ? "static" : "crumbling", 24.5, y3 + 6.2, 6.2, { collapseDelay: 0.95, respawnDelay: 2.0 });
      addPlat("j_sh2", "moving", 13.0, y3 + 7.6, 7.0, { moveAxis: "forward", moveAmp: 3.6, moveSpeed: 1.2 * spdMul, movePhase: Math.PI });
      addPlat("j_mid2", "static", 2.0, y3 + 8.8, 10.0);
      this.addDartTrapAt(atF(2.0).x, y3 + 8.8, atF(2.0).z, trapYaw, { side: 1, span: 12.0, phase: 1.1 });

      // Phase 4: Mid-Climb Checkpoint #2 + Mossy Twin Wall-Jump Chimney (AND accessible Y-lift!)
      const y4 = y3 + 9.2;
      addPlat("j_cp2", "checkpoint", -10.5, y4, 11.0, { midClimbCheckpoint: true, colorOverride: st.cp });
      const elevHalf = 4.6;
      addPlat("j_elev", "moving", -21.5, y4 + elevHalf, 6.8, { moveAxis: "y", moveAmp: elevHalf, moveSpeed: 1.05 * spdMul, movePhase: 0 });
      this.walls.push(
        { id: this.uid("j_wL"), x: atF(-6.0).x, y: y4 + 2.4, z: atF(-6.0).z, yaw: this.yaw, width: ledgeWidth, length: 1.6, height: 7.4, wallJump: true, colorOverride: st.wall },
        { id: this.uid("j_wR"), x: atF(1.6).x, y: y4 + 2.4, z: atF(1.6).z, yaw: this.yaw, width: ledgeWidth, length: 1.6, height: 6.2, wallJump: true, colorOverride: st.wall },
      );
      this.addStarAt(atF(-2.2).x, y4 + 4.8, atF(-2.2).z);
      this.addStarAt(atF(-2.2).x, y4 + 7.4, atF(-2.2).z);

      // Phase 5: Upper Canopy Totem Gauntlet + TNT + Pendulum + Bounce to Summit
      const y5 = y4 + 9.4;
      const ySummit = baseY + effectiveRise;
      const riseToJungleSummit = Math.max(5.5, ySummit - y5);
      const jPad3Vy = Math.ceil(Math.sqrt(2 * 29.5 * (riseToJungleSummit + 2.2)) * 10) / 10;
      const upper = addPlat("j_upper", "static", 26.0, y5, 34.0);
      addPlat("j_balc", "static", -12.0, y5, 8.2);
      addPad("j_pad2", -10.0, y5, 17.8, 20.5); // clean launch across the chimney right onto j_upper!
      this.addEnemyAt("patrol_bot", atF(18.0).x, y5, atF(18.0).z, this.yaw, { patrolAxis: "forward", patrolSpan: 5.5, speed: 1.35 * spdMul });
      this.addPendulumAt(atF(26.0).x, y5, atF(26.0).z, trapYaw, 0.3, 1.42 * spdMul);
      this.addDartTrapAt(atF(32.0).x, y5, atF(32.0).z, trapYaw, { side: -1, span: 18.0, phase: 0.85 });
      this.addTntCrateAt(upper, { lateral: 0, forward: -8.5 });
      addPad("j_pad3", 40.2, y5, Math.max(22.8, jPad3Vy), 12.2);

      // Bonus high canopy branch
      addPlat("j_bonus", "static", 26.0, y5 + 4.2, 8.0, { colorOverride: st.alcove });
      this.addStarRowOnSegment(atF(26.0).x, y5 + 4.2, atF(26.0).z, this.yaw, -2.5, 2.5, 3, 0);

      // Summit Canopy Bridge leading out at F = 98
      addPlat("j_summit", "static", 62.0, ySummit, 14.0);
      addPad("j_pad4", 66.5, ySummit, 17.5, 13.0);
      addPlat("j_exit", "static", 88.0, ySummit, 20.0);
      this.addStarRowOnSegment(atF(88.0).x, ySummit, atF(88.0).z, this.yaw, -5.0, 5.0, 3, 0);
    } else if (effectiveBiome === "ice_cave") {
      // ===== ICE CAVE: Long Slippery Slides + Falling Icicles + Twin Glacier Seesaws + Frozen Lift + Ice Chimney =====
      effectiveRise = 36.0 + (worldLvlIdx - 1) * 2.5;
      minF = -28.0;
      maxF = 104.0;

      // Phase 1: Long icy entry corridor with falling icicle barrage
      addPlat("i_cl1", "ice", 12.0, baseY, 24.0, { friction: 0.16 });
      this.addFallingIcicleAt(atF(8.0).x, baseY, atF(8.0).z, this.yaw, { phase: 0.2 });
      this.addFallingIcicleAt(atF(15.5).x, baseY, atF(15.5).z, this.yaw, { phase: 1.4 });
      addPad("i_pad1", 21.8, baseY, 20.8, 8.2);

      // Phase 2: Twin chained icy glacier seesaws!
      const y2 = baseY + 6.8;
      addPlat("i_ss1", "seesaw", 35.0, y2, 13.0, { friction: 0.18, tiltAmp: 0.17, tiltSpeed: 1.05 * spdMul, tiltPhase: 0.0, tiltAxis: "forward" });
      addPlat("i_ss2", "seesaw", 51.0, y2 + 2.2, 13.0, { friction: 0.18, tiltAmp: 0.18, tiltSpeed: 1.12 * spdMul, tiltPhase: 1.8, tiltAxis: "forward" });
      this.addFallingIcicleAt(atF(43.0).x, y2 + 1.0, atF(43.0).z, this.yaw, { phase: 0.9 });

      // Phase 3: Mid-Climb Checkpoint #1 + Frozen Elevator Shaft
      const y3 = y2 + 4.4;
      addPlat("i_cp1", "checkpoint", 66.0, y3, 12.0, { midClimbCheckpoint: true, colorOverride: st.cp });
      const elev1Half = 5.4;
      addPlat("i_elev1", "moving", 76.5, y3 + elev1Half, 7.2, { moveAxis: "y", moveAmp: elev1Half, moveSpeed: 1.12 * spdMul, movePhase: 0 });
      this.addEnemyAt("hopper_slime", atF(66.0).x, y3, atF(66.0).z, this.yaw, { patrolAxis: "forward", patrolSpan: 3.4, speed: 1.25 * spdMul });

      // Phase 4: High slippery return bridge with icicles + ice shuttles + Wall-Jump Ice Chimney
      const y4 = y3 + 10.8;
      addPlat("i_ret", "ice", 46.0, y4, 34.0, { friction: 0.15 });
      this.addFallingIcicleAt(atF(56.0).x, y4, atF(56.0).z, this.yaw, { phase: 0.3 });
      this.addFallingIcicleAt(atF(44.0).x, y4, atF(44.0).z, this.yaw, { phase: 1.5 });
      this.addLaserTrapAt(atF(35.0).x, y4, atF(35.0).z, this.yaw, { laserMode: "pulse", laserSpan: ledgeWidth - 1.0, laserHeight: 0.8 });
      addPlat("i_sh1", "moving", 20.0, y4 + 1.4, 8.2, { moveAxis: "forward", moveAmp: 5.0, moveSpeed: 1.22 * spdMul, movePhase: 0.4 });
      addPlat("i_crumb", "crumbling", 6.0, y4 + 2.2, 6.4, { collapseDelay: 0.88, respawnDelay: 1.9 });

      // Mid-Climb Checkpoint #2 + Frosted Twin Wall-Jump Chimney (plus Y-elevator on far left)
      const y5 = y4 + 2.8;
      addPlat("i_cp2", "checkpoint", -8.0, y5, 11.5, { midClimbCheckpoint: true, colorOverride: st.cp });
      const elev2Half = 5.6;
      addPlat("i_elev2", "moving", -21.5, y5 + elev2Half, 7.0, { moveAxis: "y", moveAmp: elev2Half, moveSpeed: 1.15 * spdMul, movePhase: 1.2 });
      this.walls.push(
        { id: this.uid("i_wL"), x: atF(-3.5).x, y: y5 + 2.35, z: atF(-3.5).z, yaw: this.yaw, width: ledgeWidth, length: 1.55, height: 8.2, wallJump: true, colorOverride: st.wall },
        { id: this.uid("i_wR"), x: atF(4.2).x, y: y5 + 2.35, z: atF(4.2).z, yaw: this.yaw, width: ledgeWidth, length: 1.55, height: 6.9, wallJump: true, colorOverride: st.wall },
      );

      // Phase 5: Crystal Summit Bridge with TNT, Icicle Storm & Super Bounce Exit
      const ySummit = baseY + effectiveRise;
      const iBalcY = y5 + 10.6;
      const iRise = Math.max(0.6, ySummit - iBalcY);
      const iPadTopVy = Math.ceil(Math.sqrt(2 * 29.5 * (iRise + 2.4)) * 10) / 10;
      const crystal = addPlat("i_crys", "ice", 38.0, ySummit, 42.0, { friction: 0.16 });
      addPlat("i_balc", "ice", -12.0, iBalcY, 8.6, { friction: 0.17 });
      addPlat("i_step", "ice", 5.5, ySummit - 0.8, 12.0, { friction: 0.18 });
      addPad("i_pad_top", -9.5, iBalcY, Math.max(15.8, iPadTopVy), 16.5);
      this.addFallingIcicleAt(atF(26.0).x, ySummit, atF(26.0).z, this.yaw, { phase: 0.1 });
      this.addFallingIcicleAt(atF(38.0).x, ySummit, atF(38.0).z, this.yaw, { phase: 1.0 });
      this.addFallingIcicleAt(atF(50.0).x, ySummit, atF(50.0).z, this.yaw, { phase: 1.9 });
      this.addEnemyAt("roller_golem", atF(42.0).x, ySummit, atF(42.0).z, this.yaw, { patrolAxis: "forward", patrolSpan: 6.5, speed: 1.45 * spdMul });
      this.addTntCrateAt(crystal, { lateral: 0, forward: -12.0 });
      addPlat("i_exit", "static", 84.0, ySummit, 40.0);
      this.addStarRowOnSegment(atF(84.0).x, ySummit, atF(84.0).z, this.yaw, -8.0, 8.0, 4, 0);
    } else if (effectiveBiome === "lava_volcano") {
      // ===== LAVA VOLCANO: Flame Jet Geysers + Crumbling Basalt Chain + Diagonal Magma Shuttle + Furnace Chimney =====
      effectiveRise = 38.0 + (worldLvlIdx - 1) * 3.0;
      minF = -28.0;
      maxF = 108.0;

      // Phase 1: Magma Vent Catwalk with timed flame jets erupting straight upward!
      addPlat("v_cl1", "static", 14.0, baseY, 28.0);
      this.addFlameJetAt(atF(7.0).x, baseY, atF(7.0).z, this.yaw, { phase: 0.0 });
      this.addFlameJetAt(atF(14.5).x, baseY, atF(14.5).z, this.yaw, { phase: 1.0 });
      this.addFlameJetAt(atF(22.0).x, baseY, atF(22.0).z, this.yaw, { phase: 2.0 });
      addPad("v_pad1", 26.2, baseY, 21.4, 8.8);

      // Phase 2: Rapid crumbling basalt stepping stones over open magma!
      const y2 = baseY + 7.2;
      for (let k = 0; k < 4; k++) {
        const cf = 36.0 + k * 9.5;
        addPlat(`v_cr${k}`, "crumbling", cf, y2 + k * 1.4, 5.8, {
          collapseDelay: Math.max(0.68, 0.84 - (worldLvlIdx - 1) * 0.06),
          respawnDelay: 1.85,
        });
        if (k % 2 === 1) {
          this.addFlameJetAt(atF(cf).x, y2 + k * 1.4, atF(cf).z, this.yaw, { phase: k * 0.9, height: 4.8 });
        }
      }

      // Phase 3: Mid-Climb Checkpoint #1 + Rising Volcanic Shuttle Gauntlet
      const y3 = y2 + 6.4;
      addPlat("v_cp1", "checkpoint", 76.0, y3, 12.0, { midClimbCheckpoint: true, colorOverride: st.cp });
      this.addEnemyAt("charger_beetle", atF(76.0).x, y3, atF(76.0).z, this.yaw, { patrolAxis: "forward", patrolSpan: 3.6, speed: 1.38 * spdMul });
      addPad("v_pad2", 80.5, y3, 21.8, -11.0); // launch back left OR ride shuttles
      addPlat("v_sh1", "moving", 60.0, y3 + 6.2, 7.2, { moveAxis: "forward", moveAmp: 4.8, moveSpeed: 1.28 * spdMul, movePhase: 0 });
      addPlat("v_sh2", "moving", 42.0, y3 + 8.4, 7.0, { moveAxis: "forward", moveAmp: 4.6, moveSpeed: 1.35 * spdMul, movePhase: Math.PI });
      addPlat("v_mid", "static", 22.0, y3 + 9.8, 18.0);
      this.addFlameJetAt(atF(18.0).x, y3 + 9.8, atF(18.0).z, this.yaw, { phase: 0.4 });
      this.addFlameJetAt(atF(26.0).x, y3 + 9.8, atF(26.0).z, this.yaw, { phase: 1.7 });
      this.addSpikeTrapAt(atF(22.0).x, y3 + 9.8, atF(22.0).z, this.yaw, { width: ledgeWidth - 2.0, length: 3.6, phase: 0.6 });

      // Phase 4: Mid-Climb Checkpoint #2 + Intense Furnace Wall-Jump Chimney
      const y4 = y3 + 10.6;
      addPlat("v_cp2", "checkpoint", -6.0, y4, 11.5, { midClimbCheckpoint: true, colorOverride: st.cp });
      const elevHalf = 6.2;
      addPlat("v_elev", "moving", -21.0, y4 + elevHalf, 6.8, { moveAxis: "y", moveAmp: elevHalf, moveSpeed: 1.22 * spdMul, movePhase: 0 });
      this.walls.push(
        { id: this.uid("v_wL"), x: atF(-1.5).x, y: y4 + 2.35, z: atF(-1.5).z, yaw: this.yaw, width: ledgeWidth, length: 1.55, height: 9.0, wallJump: true, colorOverride: st.wall },
        { id: this.uid("v_wR"), x: atF(5.8).x, y: y4 + 2.35, z: atF(5.8).z, yaw: this.yaw, width: ledgeWidth, length: 1.55, height: 7.4, wallJump: true, colorOverride: st.wall },
      );
      this.addStarAt(atF(2.1).x, y4 + 5.2, atF(2.1).z);
      this.addStarAt(atF(2.1).x, y4 + 8.4, atF(2.1).z);

      // Phase 5: Caldera Furnace Summit Gauntlet (Spinner + Triple Flame Jets + Sweeping Laser + TNT!)
      const ySummit = baseY + effectiveRise;
      const vBalcY = y4 + 12.4;
      const vRise = Math.max(1.4, ySummit - vBalcY);
      const vPadTopVy = Math.ceil(Math.sqrt(2 * 29.5 * (vRise + 2.4)) * 10) / 10;
      const furnace = addPlat("v_furn", "static", 42.0, ySummit, 46.0);
      addPlat("v_balc", "static", -12.0, vBalcY, 8.2);
      addPlat("v_step", "static", 6.5, ySummit - 0.8, 13.0);
      addPad("v_pad_top", -9.5, vBalcY, Math.max(16.5, vPadTopVy), 17.5);
      this.addSpinnerAt(atF(28.0).x, ySummit, atF(28.0).z, 4.6, 1.7 * spdMul, 0.2);
      this.addFlameJetAt(atF(38.0).x, ySummit, atF(38.0).z, this.yaw, { phase: 0.0 });
      this.addFlameJetAt(atF(46.0).x, ySummit, atF(46.0).z, this.yaw, { phase: 1.1 });
      this.addFlameJetAt(atF(54.0).x, ySummit, atF(54.0).z, this.yaw, { phase: 2.2 });
      this.addLaserTrapAt(atF(48.0).x, ySummit, atF(48.0).z, this.yaw, { laserMode: "sweep", laserSpan: ledgeWidth - 1.0, laserHeight: 0.8 });
      this.addTntCrateAt(furnace, { lateral: 0, forward: -14.0 });
      addPlat("v_exit", "static", 88.0, ySummit, 40.0);
      this.addStarRowOnSegment(atF(88.0).x, ySummit, atF(88.0).z, this.yaw, -8.0, 8.0, 4, 0);
    } else {
      // ===== RUINS: Crushing Temple Slabs + Dual Dart Gallery + Sinking Pillars + Obelisk Chimney + Apex Sanctuary =====
      effectiveRise = 40.0 + (worldLvlIdx - 1) * 3.0;
      minF = -30.0;
      maxF = 112.0;

      // Phase 1: Crushing Slab Temple Corridor
      addPlat("r_cl1", "static", 14.0, baseY, 28.0);
      this.addCrushingSlabAt(atF(8.0).x, baseY, atF(8.0).z, this.yaw, { width: ledgeWidth - 0.6, length: 4.4, phase: 0.0 });
      this.addCrushingSlabAt(atF(18.5).x, baseY, atF(18.5).z, this.yaw, { width: ledgeWidth - 0.6, length: 4.4, phase: 1.65 });
      addPad("r_pad1", 26.2, baseY, 22.0, 8.8);

      // Phase 2: Dual Temple Dart Crossfire Gallery across stepped stone columns
      const y2 = baseY + 7.6;
      for (let k = 0; k < 3; k++) {
        const cf = 36.0 + k * 12.0;
        addPlat(`r_col${k}`, k === 1 ? "crumbling" : "static", cf, y2 + k * 1.8, 7.6, {
          collapseDelay: 0.85,
          respawnDelay: 2.0,
        });
        this.addDartTrapAt(atF(cf).x, y2 + k * 1.8, atF(cf).z, trapYaw, {
          side: k % 2 === 0 ? -1 : 1,
          span: 12.0,
          phase: k * 0.9,
        });
      }

      // Phase 3: Mid-Climb Checkpoint #1 + Seesaw Altar + Piston Gauntlet
      const y3 = y2 + 6.2;
      addPlat("r_cp1", "checkpoint", 74.0, y3, 12.0, { midClimbCheckpoint: true, colorOverride: st.cp });
      this.addEnemyAt("patrol_bot", atF(74.0).x, y3, atF(74.0).z, this.yaw, { patrolAxis: "forward", patrolSpan: 3.6, speed: 1.42 * spdMul });
      addPlat("r_ss", "seesaw", 54.0, y3 + 3.2, 15.0, { tiltAmp: 0.16, tiltSpeed: 1.15 * spdMul, tiltPhase: 0.5, tiltAxis: "forward" });
      addPlat("r_sh", "moving", 32.0, y3 + 6.4, 7.4, { moveAxis: "forward", moveAmp: 5.2, moveSpeed: 1.3 * spdMul, movePhase: 0.8 });
      addPlat("r_pist", "static", 14.0, y3 + 9.2, 16.0);
      this.addPistonAt(atF(14.0).x, y3 + 9.2, atF(14.0).z, trapYaw, -1, {
        restOffset: 8.6,
        strokeDist: 7.4,
        speed: 1.7 * spdMul,
        phase: 0.3,
        knockForce: 23.0,
      });

      // Phase 4: Mid-Climb Checkpoint #2 + Tallest Obelisk Wall-Jump Chimney
      const y4 = y3 + 10.6;
      addPlat("r_cp2", "checkpoint", -7.0, y4, 11.5, { midClimbCheckpoint: true, colorOverride: st.cp });
      const elevHalf = 6.8;
      addPlat("r_elev", "moving", -22.0, y4 + elevHalf, 6.8, { moveAxis: "y", moveAmp: elevHalf, moveSpeed: 1.24 * spdMul, movePhase: 0.2 });
      this.walls.push(
        { id: this.uid("r_wL"), x: atF(-2.0).x, y: y4 + 2.35, z: atF(-2.0).z, yaw: this.yaw, width: ledgeWidth, length: 1.5, height: 9.8, wallJump: true, colorOverride: st.wall },
        { id: this.uid("r_wR"), x: atF(5.5).x, y: y4 + 2.35, z: atF(5.5).z, yaw: this.yaw, width: ledgeWidth, length: 1.5, height: 8.2, wallJump: true, colorOverride: st.wall },
      );

      // Phase 5: Apex Temple Sanctuary (Crushing Slab + Crossfire Darts + Sweeping Laser + TNT + Golden Exit!)
      const ySummit = baseY + effectiveRise;
      const rBalcY = y4 + 13.6;
      const rRise = Math.max(2.0, ySummit - rBalcY);
      const rPadTopVy = Math.ceil(Math.sqrt(2 * 29.5 * (rRise + 2.4)) * 10) / 10;
      const apex = addPlat("r_apex", "static", 44.0, ySummit, 48.0);
      addPlat("r_balc", "static", -12.0, rBalcY, 8.2);
      addPlat("r_step", "static", 7.0, ySummit - 0.8, 14.0);
      addPad("r_pad_top", -9.5, rBalcY, Math.max(16.8, rPadTopVy), 18.0);
      this.addCrushingSlabAt(atF(28.0).x, ySummit, atF(28.0).z, this.yaw, { width: ledgeWidth - 0.6, length: 4.6, phase: 0.4 });
      this.addDartTrapAt(atF(38.0).x, ySummit, atF(38.0).z, trapYaw, { side: 1, span: 18.0, phase: 0.6 });
      this.addPendulumAt(atF(48.0).x, ySummit, atF(48.0).z, trapYaw, 0.2, 1.52 * spdMul);
      this.addLaserTrapAt(atF(56.0).x, ySummit, atF(56.0).z, this.yaw, { laserMode: "sweep", laserSpan: ledgeWidth - 1.0, laserHeight: 0.8 });
      this.addTntCrateAt(apex, { lateral: 0, forward: -12.0 });
      addPlat("r_exit", "static", 92.0, ySummit, 40.0);
      this.addStarRowOnSegment(atF(92.0).x, ySummit, atF(92.0).z, this.yaw, -8.0, 8.0, 4, 0);
    }

    const ySummitFinal = baseY + effectiveRise;
    const zoneCenter = atF((minF + maxF) * 0.5);
    this.climbZones.push({
      id: this.uid("climbzone"),
      x: zoneCenter.x,
      yBase: baseY,
      yTop: ySummitFinal,
      z: zoneCenter.z,
      yaw: this.yaw,
      length: maxF - minF,
      corridorWidth: ledgeWidth,
      biome: effectiveBiome,
      variant,
      difficultyTier,
      accentColor: st.accent,
    });

    this.advance(maxF, effectiveRise);
    void startLanding;
    return this.addStraight(14.0, 22.0);
  }

  public addHexField(
    rows = 4,
    cols = 5,
    hexRadius = 3.1,
    collapseDelay = 0.92,
    gapBefore = 1.5,
  ): void {
    this.advance(gapBefore, 0.12);
    const { fx, fz, rx, rz } = forwardVec(this.yaw);
    const rowSpacing = hexRadius * 1.66;
    const colSpacing = hexRadius * 1.86;
    for (let r = 0; r < rows; r++) {
      const fwd = r * rowSpacing + hexRadius;
      const stagger = r % 2 === 1 ? colSpacing * 0.36 : -colSpacing * 0.12;
      for (let c = 0; c < cols; c++) {
        const lat = (c - (cols - 1) * 0.5) * colSpacing + stagger;
        const cx = this.x + fx * fwd + rx * lat;
        const cz = this.z + fz * fwd + rz * lat;
        this.platforms.push({
          id: this.uid("hex"),
          kind: "hex",
          x: cx,
          y: this.y,
          z: cz,
          width: hexRadius * 2,
          length: hexRadius * 2,
          thickness: 0.95,
          yaw: this.yaw,
          hexRadius,
          collapseDelay: Math.max(0.68, collapseDelay - (this.lvl - 1) * 0.03),
          respawnDelay: 2.25,
        });
        if ((r + c) % 3 === 1) {
          this.addStarAt(cx, this.y, cz);
        }
      }
    }
    this.advance(rows * rowSpacing + hexRadius + gapBefore, 0);
  }

  public addTurn(deltaYaw: number, hubSize = 23.0, gapBefore = 0): void {
    if (gapBefore > 0) this.advance(gapBefore, 0);
    const { fx, fz } = forwardVec(this.yaw);
    const cx = this.x + fx * (hubSize * 0.5);
    const cz = this.z + fz * (hubSize * 0.5);
    this.platforms.push({
      id: this.uid("corner"),
      kind: "static",
      x: cx,
      y: this.y,
      z: cz,
      width: hubSize,
      length: hubSize,
      thickness: 1.75,
      yaw: this.yaw,
    });
    this.x = cx;
    this.z = cz;
    this.yaw += deltaYaw;
    this.recordWaypoint(this.x, this.y, this.z, this.yaw);
    const nextDir = forwardVec(this.yaw);
    this.x += nextDir.fx * (hubSize * 0.5);
    this.z += nextDir.fz * (hubSize * 0.5);
    this.recordWaypoint(this.x, this.y, this.z, this.yaw);
  }

  /**
   * Playable swingable jungle vine gorge ("Lianen-Schlucht"):
   * Launch ledge -> overhead swaying vines spanning an open canyon chasm -> landing ledge.
   */
  public addVineCanyon(count = 2, vineSpacing = 10.6, width = 18.0): CoursePlatform {
    const launchLen = 8.5;
    const launch = this.addStraight(launchLen, width, { gapBefore: 1.0 });
    const { fx, fz } = forwardVec(this.yaw);
    const pivotHeight = 11.2;
    const vineLen = 7.6;
    const leadGap = 6.0;
    const totalSpan = leadGap * 2 + Math.max(0, count - 1) * vineSpacing;

    for (let i = 0; i < count; i++) {
      const dist = leadGap + i * vineSpacing;
      const vx = this.x + fx * dist;
      const vz = this.z + fz * dist;
      const vine: CourseVine = {
        id: this.uid("vine"),
        pivotX: vx,
        pivotY: this.y + pivotHeight,
        pivotZ: vz,
        yaw: this.yaw,
        length: vineLen,
        swingAmp: 0.42 + (i % 2) * 0.06,
        swingSpeed: 1.55 + (i % 2) * 0.14,
        phase: i * 1.45,
        spanWidth: width + 4.0,
      };
      this.vines.push(vine);
      // Golden star arc guiding players straight from launch -> vine -> vine -> landing
      this.addStarAt(vx, this.y + 3.2, vz);
      if (i < count - 1) {
        const midDist = dist + vineSpacing * 0.5;
        this.addStarAt(this.x + fx * midDist, this.y + 4.8, this.z + fz * midDist);
      }
    }

    // Advance across the open canyon chasm
    this.advance(totalSpan, 0);
    const landing = this.addStraight(10.5, width + 2.0, { gapBefore: 0 });
    this.addStarAt(landing.x - fx * 3.0, landing.y + 0.6, landing.z - fz * 3.0);
    void launch;
    return landing;
  }

  public addRamp(length: number, rise: number, width = 21.5, gapBefore = 0): CoursePlatform {
    if (gapBefore > 0) this.advance(gapBefore, 0);
    const { fx, fz } = forwardVec(this.yaw);
    const cx = this.x + fx * (length * 0.5);
    const cz = this.z + fz * (length * 0.5);
    const yStart = this.y;
    const yEnd = this.y + rise;
    const plat: CoursePlatform = {
      id: this.uid("ramp"),
      kind: "ramp",
      x: cx,
      y: (yStart + yEnd) * 0.5,
      yStart,
      yEnd,
      z: cz,
      width,
      length,
      thickness: 1.65,
      yaw: this.yaw,
    };
    this.platforms.push(plat);
    this.advance(length, rise);
    return plat;
  }

  public addMovingBridge(
    length: number,
    width = 14.5,
    amp = 2.8,
    speed = 1.0,
    phase = 0,
    gap = 1.6,
    dy = 0.12,
  ): CoursePlatform {
    this.advance(gap, dy);
    const { fx, fz } = forwardVec(this.yaw);
    const cx = this.x + fx * (length * 0.5);
    const cz = this.z + fz * (length * 0.5);
    const plat: CoursePlatform = {
      id: this.uid("mov"),
      kind: "moving",
      x: cx,
      y: this.y,
      z: cz,
      width,
      length,
      thickness: 1.3,
      yaw: this.yaw,
      moveAxis: "lateral",
      moveAmp: amp,
      moveSpeed: speed * this.speedScale,
      movePhase: phase,
    };
    this.platforms.push(plat);
    this.advance(length + gap, 0);
    return plat;
  }

  public addCrumblingStones(
    count: number,
    size = 8.6,
    gap = 1.6,
    zigzagOffset = 2.0,
    riseEach = 0.2,
    collapseDelay = 0.95,
  ): void {
    for (let i = 0; i < count; i++) {
      this.advance(gap, riseEach);
      const { fx, fz, rx, rz } = forwardVec(this.yaw);
      const side = i % 2 === 0 ? -1 : 1;
      const lat = side * zigzagOffset;
      const cx = this.x + fx * (size * 0.5) + rx * lat;
      const cz = this.z + fz * (size * 0.5) + rz * lat;
      this.platforms.push({
        id: this.uid("crumb"),
        kind: "crumbling",
        x: cx,
        y: this.y,
        z: cz,
        width: size,
        length: size,
        thickness: 1.2,
        yaw: this.yaw,
        collapseDelay: Math.max(0.68, collapseDelay - (this.lvl - 1) * 0.03),
        respawnDelay: 2.25,
      });
      this.addStarAt(cx, this.y, cz);
      this.advance(size, 0);
    }
    this.advance(gap, 0);
  }

  public addCrumblingBridge(
    tiles: number,
    tileLen = 6.0,
    width = 13.5,
    gapBetween = 1.15,
    collapseDelay = 0.95,
  ): void {
    this.advance(1.5, 0.1);
    for (let i = 0; i < tiles; i++) {
      const { fx, fz } = forwardVec(this.yaw);
      const cx = this.x + fx * (tileLen * 0.5);
      const cz = this.z + fz * (tileLen * 0.5);
      this.platforms.push({
        id: this.uid("cbridge"),
        kind: "crumbling",
        x: cx,
        y: this.y,
        z: cz,
        width,
        length: tileLen,
        thickness: 1.15,
        yaw: this.yaw,
        collapseDelay: Math.max(0.68, collapseDelay - (this.lvl - 1) * 0.03),
        respawnDelay: 2.25,
      });
      if (i % 2 === 1) this.addStarAt(cx, this.y, cz);
      this.advance(tileLen + gapBetween, 0);
    }
    this.advance(1.2, 0);
  }

  public addSteppingStones(
    count: number,
    size = 8.6,
    gap = 1.7,
    zigzagOffset = 2.0,
    riseEach = 0.22,
  ): void {
    for (let i = 0; i < count; i++) {
      this.advance(gap, riseEach);
      const { fx, fz, rx, rz } = forwardVec(this.yaw);
      const side = i % 2 === 0 ? -1 : 1;
      const lat = side * zigzagOffset;
      const cx = this.x + fx * (size * 0.5) + rx * lat;
      const cz = this.z + fz * (size * 0.5) + rz * lat;
      this.platforms.push({
        id: this.uid("step"),
        kind: "static",
        x: cx,
        y: this.y,
        z: cz,
        width: size,
        length: size,
        thickness: 1.4,
        yaw: this.yaw,
      });
      this.addStarAt(cx, this.y, cz);
      this.advance(size, 0);
    }
    this.advance(gap, 0);
  }

  public addSplitLanes(
    length = 22,
    laneWidth = 10.5,
    laneOffset = 7.8,
    withBridge = true,
  ): { leftX: number; leftZ: number; rightX: number; rightZ: number } {
    this.advance(1.8, 0);
    const { fx, fz, rx, rz } = forwardVec(this.yaw);
    const cx = this.x + fx * (length * 0.5);
    const cz = this.z + fz * (length * 0.5);

    const lx = cx - rx * laneOffset;
    const lz = cz - rz * laneOffset;
    const rightX = cx + rx * laneOffset;
    const rightZ = cz + rz * laneOffset;

    this.platforms.push({
      id: this.uid("laneL"),
      kind: "static",
      x: lx,
      y: this.y,
      z: lz,
      width: laneWidth,
      length,
      thickness: 1.5,
      yaw: this.yaw,
    });
    this.platforms.push({
      id: this.uid("laneR"),
      kind: "static",
      x: rightX,
      y: this.y,
      z: rightZ,
      width: laneWidth,
      length,
      thickness: 1.5,
      yaw: this.yaw,
    });

    if (withBridge) {
      this.platforms.push({
        id: this.uid("laneMid"),
        kind: "static",
        x: cx,
        y: this.y,
        z: cz,
        width: Math.max(6.2, laneOffset * 2 - laneWidth + 2.4),
        length: 7.4,
        thickness: 1.4,
        yaw: this.yaw,
      });
    }

    this.addStarRowOnSegment(lx, this.y, lz, this.yaw, -length * 0.35, length * 0.35, 3);
    this.addStarRowOnSegment(rightX, this.y, rightZ, this.yaw, -length * 0.35, length * 0.35, 3);

    this.advance(length + 1.8, 0);
    return { leftX: lx, leftZ: lz, rightX, rightZ };
  }

  public addJumpPadVault(
    launchLen = 10.0,
    launchWidth = 21.5,
    gapLen = 7.4,
    riseY = 2.3,
    landingLen = 12.0,
    landingWidth = 22.0,
    jumpVy = 19.2,
  ): CoursePlatform {
    const launchPlat = this.addStraight(launchLen, launchWidth);
    const { fx, fz } = forwardVec(this.yaw);
    this.obstacles.push({
      id: this.uid("jpad"),
      kind: "jumppad",
      x: launchPlat.x + fx * (launchLen * 0.5 - 2.6),
      y: launchPlat.y,
      z: launchPlat.z + fz * (launchLen * 0.5 - 2.6),
      yaw: this.yaw,
      width: 9.6,
      length: 5.2,
      jumpVy,
      forwardBoost: 12.6,
    });
    for (let i = 0; i < 3; i++) {
      const t = (i + 1) / 4;
      const dist = gapLen * t;
      const arcY = this.y + riseY * t + Math.sin(t * Math.PI) * 3.2;
      this.collectibles.push({
        id: this.uid("arcstar"),
        x: this.x + fx * dist,
        y: arcY + 0.6,
        z: this.z + fz * dist,
      });
    }
    this.advance(gapLen, riseY);
    return this.addStraight(landingLen, landingWidth);
  }

  public addSpinnerAt(x: number, y: number, z: number, armRadius = 6.4, speed = 1.4, phase = 0): void {
    this.obstacles.push({
      id: this.uid("spin"),
      kind: "spinner",
      x,
      y,
      z,
      armRadius,
      armThickness: 0.85,
      barHeight: 0.72,
      speed: speed * this.speedScale,
      phase,
    });
  }

  public addPendulumAt(x: number, y: number, z: number, yaw = 0, phase = 0, speed = 1.45): void {
    this.obstacles.push({
      id: this.uid("pend"),
      kind: "pendulum",
      x,
      y,
      z,
      yaw,
      pivotHeight: 7.0,
      armLength: 5.2,
      swingAmp: 0.92,
      hammerRadius: 1.25,
      speed: speed * this.speedScale,
      phase,
    });
  }

  public addPistonAt(
    cx: number,
    y: number,
    cz: number,
    yaw: number,
    side: -1 | 1,
    opts?: { restOffset?: number; strokeDist?: number; speed?: number; phase?: number; knockForce?: number },
  ): void {
    this.obstacles.push({
      id: this.uid("piston"),
      kind: "piston",
      x: cx,
      y,
      z: cz,
      yaw,
      side,
      restOffset: opts?.restOffset ?? 10.6,
      strokeDist: opts?.strokeDist ?? 10.8,
      width: 2.6,
      length: 3.2,
      height: 2.4,
      speed: (opts?.speed ?? 1.65) * this.speedScale,
      phase: opts?.phase ?? (side < 0 ? 0 : Math.PI),
      knockForce: opts?.knockForce ?? 24.0,
    });
  }

  public addPistonGauntlet(plat: CoursePlatform, count = 2): void {
    const yaw = plat.yaw || 0;
    const { fx, fz } = forwardVec(yaw);
    const halfTrack = Math.max(8.5, plat.width * 0.5 + 0.15);
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1) - 0.5) * (plat.length * 0.52);
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      this.addPistonAt(plat.x + fx * t, plat.y, plat.z + fz * t, yaw, side, {
        restOffset: halfTrack,
        strokeDist: Math.max(8.8, plat.width * 0.52),
        phase: i * 1.9,
      });
    }
  }

  public addBumperPairAt(
    cx: number,
    y: number,
    cz: number,
    yaw: number,
    lateral = 3.8,
    zStagger = 2.4,
    bounce = 21.5,
  ): void {
    const { fx, fz, rx, rz } = forwardVec(yaw);
    this.obstacles.push({
      id: this.uid("bumpL"),
      kind: "bumper",
      x: cx - rx * lateral + fx * zStagger,
      y,
      z: cz - rz * lateral + fz * zStagger,
      radius: 1.45,
      bounceForce: bounce,
    });
    this.obstacles.push({
      id: this.uid("bumpR"),
      kind: "bumper",
      x: cx + rx * lateral - fx * zStagger,
      y,
      z: cz + rz * lateral - fz * zStagger,
      radius: 1.45,
      bounceForce: bounce,
    });
  }

  public addBoostAt(x: number, y: number, z: number, yaw: number): void {
    this.obstacles.push({
      id: this.uid("boost"),
      kind: "boost",
      x,
      y,
      z,
      yaw,
      width: 5.2,
      length: 4.2,
    });
  }

  public addEnemyAt(
    kind: "patrol_bot" | "charger_beetle" | "hopper_slime" | "roller_golem",
    x: number,
    y: number,
    z: number,
    yaw: number,
    opts?: {
      patrolAxis?: "lateral" | "forward";
      patrolSpan?: number;
      speed?: number;
      phase?: number;
      knockForce?: number;
      radius?: number;
      height?: number;
      isBoss?: boolean;
      bossNameKey?: string;
      bossScale?: number;
      maxHp?: number;
    },
  ): void {
    const defaults = {
      patrol_bot: { axis: "lateral" as const, span: 4.4, speed: 1.85, rad: 1.05, h: 1.75, knock: 21.5 },
      charger_beetle: { axis: "forward" as const, span: 5.4, speed: 1.65, rad: 1.15, h: 1.55, knock: 25.0 },
      hopper_slime: { axis: "lateral" as const, span: 4.6, speed: 1.55, rad: 1.15, h: 1.55, knock: 22.5 },
      roller_golem: { axis: "forward" as const, span: 6.0, speed: 1.9, rad: 1.35, h: 2.05, knock: 27.5 },
    }[kind];
    const rawSpeed = opts?.speed ?? defaults.speed;
    const patrolSpan = Math.max(0.5, opts?.patrolSpan ?? defaults.span);
    const omega = opts?.isBoss
      ? Math.min(1.8, Math.max(0.55, rawSpeed / patrolSpan))
      : Math.min(2.2, rawSpeed * Math.sqrt(this.speedScale));
    this.enemies.push({
      id: this.uid(opts?.isBoss ? `boss_${kind}` : kind),
      kind,
      x,
      y,
      z,
      yaw,
      patrolAxis: opts?.patrolAxis || defaults.axis,
      patrolSpan,
      speed: omega,
      phase: opts?.phase ?? 0,
      radius: opts?.radius ?? defaults.rad,
      height: opts?.height ?? defaults.h,
      knockForce: opts?.knockForce ?? defaults.knock,
      isBoss: opts?.isBoss,
      bossNameKey: opts?.bossNameKey,
      bossScale: opts?.bossScale,
      maxHp: opts?.isBoss ? Math.max(1, opts.maxHp ?? 3) : opts?.maxHp,
    });
  }

  public addStarAt(x: number, y: number, z: number): void {
    const sy = y + 0.9;
    // Prevent stacked duplicate stars at the same 3D coordinate
    for (let i = 0; i < this.collectibles.length; i++) {
      const c = this.collectibles[i];
      if (Math.hypot(c.x - x, c.y - sy, c.z - z) < 0.75) return;
    }
    this.collectibles.push({
      id: this.uid("star"),
      x,
      y: sy,
      z,
    });
  }

  public addTntCrateAt(
    plat: CoursePlatform,
    opts?: { lateral?: number; forward?: number; countdownSec?: number },
  ): void {
    const yaw = plat.yaw || 0;
    const { fx, fz, rx, rz } = forwardVec(yaw);
    const lat = opts?.lateral ?? 0;
    const fwd = opts?.forward ?? 0;
    const surfY =
      plat.kind === "ramp" && typeof plat.yStart === "number" && typeof plat.yEnd === "number"
        ? (plat.yStart + plat.yEnd) * 0.5
        : plat.y;
    this.tntCrates.push({
      id: this.uid("tnt"),
      x: plat.x + fx * fwd + rx * lat,
      y: surfY,
      z: plat.z + fz * fwd + rz * lat,
      yaw,
      size: 1.75,
      height: 1.45,
      countdownSec: opts?.countdownSec ?? this.profile.tntCountdownSec,
      platformId: plat.id,
    });
  }

  public addVocabOrbAt(
    spec: VocabOrbSpec | undefined,
    plat: CoursePlatform,
    opts?: { lateral?: number; forward?: number },
  ): void {
    if (!spec) return;
    const yaw = plat.yaw || 0;
    const { fx, fz, rx, rz } = forwardVec(yaw);
    const lat = opts?.lateral ?? 0;
    const fwd = opts?.forward ?? 0;
    const surfY =
      plat.kind === "ramp" && typeof plat.yStart === "number" && typeof plat.yEnd === "number"
        ? (plat.yStart + plat.yEnd) * 0.5
        : plat.y;
    this.vocabOrbs.push({
      id: spec.id,
      x: plat.x + fx * fwd + rx * lat,
      y: surfY + 1.3,
      z: plat.z + fz * fwd + rz * lat,
      termDe: spec.termDe,
      meaningEn: spec.meaningEn,
      tipDe: spec.tipDe,
      tipEn: spec.tipEn,
    });
  }

  public addStarRowOnSegment(
    cx: number,
    y: number,
    cz: number,
    yaw: number,
    localFrom: number,
    localTo: number,
    count: number,
    lateral = 0,
  ): void {
    const { fx, fz, rx, rz } = forwardVec(yaw);
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const fwd = localFrom + (localTo - localFrom) * t;
      this.collectibles.push({
        id: this.uid("srow"),
        x: cx + fx * fwd + rx * lateral,
        y: y + 0.9,
        z: cz + fz * fwd + rz * lateral,
      });
    }
  }

  public addQuestionGate(
    gateIndex: number,
    width = 23.0,
    length = 8.8,
    gapBefore = 1.4,
    interactionMode: GateInteractionMode = "modal",
  ): CoursePlatform {
    if (gapBefore > 0) this.advance(gapBefore, 0);
    const { fx, fz } = forwardVec(this.yaw);
    const cx = this.x + fx * (length * 0.5);
    const cz = this.z + fz * (length * 0.5);
    const platId = `l${this.lvl}-cp${gateIndex + 1}`;
    const task = this.station.tasks[gateIndex];
    const plat: CoursePlatform = {
      id: platId,
      kind: "checkpoint",
      x: cx,
      y: this.y,
      z: cz,
      width,
      length,
      thickness: 1.9,
      yaw: this.yaw,
      gateIndex,
    };
    this.platforms.push(plat);
    this.gates.push({
      index: gateIndex,
      taskId: task?.id || `l${this.lvl}-t${gateIndex + 1}`,
      x: cx,
      y: this.y,
      z: cz,
      yaw: this.yaw,
      width: Math.min(width - 1.5, 21.0),
      platformId: platId,
      progressPct: 0,
      interactionMode,
      promptDe: task?.promptDe,
      options: task?.kind === "choice" ? task.options : undefined,
    });
    this.advance(length, 0);
    return plat;
  }

  public addMidCheckpoint(width = 18.0, length = 5.5, gapBefore = 1.2): CoursePlatform {
    if (gapBefore > 0) this.advance(gapBefore, 0);
    const { fx, fz } = forwardVec(this.yaw);
    const cx = this.x + fx * (length * 0.5);
    const cz = this.z + fz * (length * 0.5);
    const plat: CoursePlatform = {
      id: this.uid("midcp"),
      kind: "checkpoint",
      x: cx,
      y: this.y,
      z: cz,
      width,
      length,
      thickness: 1.9,
      yaw: this.yaw,
      midClimbCheckpoint: true,
    };
    this.platforms.push(plat);
    this.advance(length, 0);
    return plat;
  }

  /**
   * SAMR Modification (M): Destructible 3D Answer Walls right inside the raceway!
   * Runners read the overhead German sentence prompt and smash straight through the matching door panel.
   */
  public addChoiceWallGate(gateIndex: number, width = 23.0, length = 9.2, gapBefore = 1.4): CoursePlatform {
    const task = this.station.tasks[gateIndex];
    if (!task || task.kind !== "choice") {
      return this.addQuestionGate(gateIndex, width, length, gapBefore, "modal");
    }
    const plat = this.addQuestionGate(gateIndex, width, length, gapBefore, "choice_wall");
    const gate = this.gates[this.gates.length - 1];
    const evalMeta = evaluateTaskAnswer(this.station.id, task.id, task.correctAnswer);
    const explanationDe = evalMeta.ok ? evalMeta.explanationDe : task.explanation;
    const explanationEn = evalMeta.ok ? evalMeta.explanation : task.explanation;
    const hintDe = getTaskHintDe(this.station.id, task.id, task.promptHint);

    const totalWidth = Math.min(gate.width - 0.6, 19.6);
    const count = Math.max(2, task.options.length);
    const slotW = totalWidth / count;
    const panelW = slotW - 0.34;
    const panels: CourseChoiceWallPanel[] = (task as GrammarTaskChoice).options.map((opt, idx) => ({
      id: `${task.id}-panel-${idx}`,
      optionText: opt,
      isCorrect: opt.trim().toLowerCase() === task.correctAnswer.trim().toLowerCase(),
      colorHex: CHOICE_WALL_COLORS[idx % CHOICE_WALL_COLORS.length],
      localX: (idx - (count - 1) * 0.5) * slotW,
      width: panelW,
    }));

    this.choiceWalls.push({
      id: this.uid("cwall"),
      gateIndex,
      taskId: task.id,
      promptDe: task.promptDe,
      hintDe,
      hintEn: task.promptHint,
      explanationDe,
      explanationEn,
      correctAnswer: task.correctAnswer,
      x: gate.x,
      y: gate.y,
      z: gate.z,
      yaw: gate.yaw,
      totalWidth,
      height: 7.2,
      panels,
    });
    return plat;
  }

  /**
   * SAMR Modification (M): Physical Sentence-Bridge Courtyard & Gap!
   * Runners step onto giant German word pressure plates in the right grammatical sequence
   * to construct the emerald bridge segment by segment across a chasm up to Gate 10.
   */
  public addWordBridgeGate(gateIndex = 9, gapBefore = 1.4): CoursePlatform {
    const task = this.station.tasks[gateIndex];
    if (!task || task.kind !== "word_order") {
      return this.addQuestionGate(gateIndex, 23.0, 8.8, gapBefore, "modal");
    }
    const woTask = task as GrammarTaskWordOrder;

    // 1) Spacious courtyard with giant floor word pressure plates for 20 classmates
    const courtLen = 15.5;
    const courtWidth = 24.0;
    const courtyard = this.addStraight(courtLen, courtWidth, { gapBefore });
    courtyard.colorOverride = "#f5efe0";

    const evalMeta = evaluateTaskAnswer(this.station.id, woTask.id, woTask.correctOrder);
    const explanationDe = evalMeta.ok ? evalMeta.explanationDe : woTask.explanation;
    const explanationEn = evalMeta.ok ? evalMeta.explanation : woTask.explanation;

    const { fx, fz, rx, rz } = forwardVec(this.yaw);
    const tileCount = woTask.tiles.length;
    const cols = Math.ceil(tileCount / 2);
    const plates: CourseWordSwitchPlate[] = woTask.tiles.map((word, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const colsInRow = row === 0 ? cols : tileCount - cols;
      const latSpacing = 6.0;
      const fwdSpacing = 5.6;
      const lat = (col - (colsInRow - 1) * 0.5) * latSpacing;
      const fwd = (row - 0.5) * fwdSpacing;
      const expectedIndices: number[] = [];
      woTask.correctOrder.forEach((cw, ci) => {
        if (cw.toLowerCase() === word.toLowerCase()) expectedIndices.push(ci);
      });
      return {
        id: `${woTask.id}-sw-${idx}`,
        word,
        expectedIndices,
        x: courtyard.x + fx * fwd + rx * lat,
        y: courtyard.y,
        z: courtyard.z + fz * fwd + rz * lat,
        yaw: this.yaw,
        width: 4.0,
        length: 3.0,
      };
    });

    this.wordSwitches.push({
      id: this.uid("wswitch"),
      gateIndex,
      taskId: woTask.id,
      promptDe: woTask.promptDe,
      hintDe: getTaskHintDe(this.station.id, woTask.id, woTask.promptHint),
      hintEn: woTask.promptHint,
      explanationDe,
      explanationEn,
      correctOrder: [...woTask.correctOrder],
      courtyardX: courtyard.x,
      courtyardY: courtyard.y,
      courtyardZ: courtyard.z,
      yaw: this.yaw,
      plates,
    });

    // 2) Chasm spanned by wide sequential bridge_segment planks unlocked by stepping word switches
    const chasmLen = 19.0;
    const segCount = Math.max(1, woTask.correctOrder.length);
    const segLen = chasmLen / segCount + 0.28;
    this.advance(0.6, 0);
    for (let s = 0; s < segCount; s++) {
      const segDir = forwardVec(this.yaw);
      const segCenterFwd = (s + 0.5) * (chasmLen / segCount);
      this.platforms.push({
        id: `${woTask.id}-bseg-${s}`,
        kind: "bridge_segment",
        x: this.x + segDir.fx * segCenterFwd,
        y: this.y,
        z: this.z + segDir.fz * segCenterFwd,
        width: 14.5,
        length: segLen,
        thickness: 0.9,
        yaw: this.yaw,
        bridgeStepIndex: s,
        taskId: woTask.id,
        colorOverride: "#5ef28c",
      });
    }
    this.advance(chasmLen + 0.6, 0);

    // 3) Landing plaza holding Gate 10
    return this.addQuestionGate(gateIndex, 23.0, 9.0, 0.2, "word_bridge");
  }

  public addFinishCrown(width = 28.0, length = 18.0): { x: number; y: number; z: number; yaw: number; width: number } {
    this.advance(1.8, 0);
    const { fx, fz } = forwardVec(this.yaw);
    const cx = this.x + fx * (length * 0.5);
    const cz = this.z + fz * (length * 0.5);
    this.platforms.push({
      id: `l${this.lvl}-finish`,
      kind: "finish",
      x: cx,
      y: this.y,
      z: cz,
      width,
      length,
      thickness: 2.6,
      yaw: this.yaw,
    });
    this.advance(length * 0.5, 0);
    return {
      x: cx,
      y: this.y,
      z: cz,
      yaw: this.yaw,
      width: Math.min(width - 4.0, 24.0),
    };
  }

  public build(theme: CourseTheme): RunnerCourse {
    const finish = this.addFinishCrown();
    const totalLength = Math.max(1, this.cumDist);
    for (const g of this.gates) {
      const sample = samplePointOnWaypoints(this.waypoints, totalLength, g.x, g.z);
      g.progressPct = sample.progressPct;
    }
    const sideWalls = buildCorridorSideWallSpecs(
      this.platforms,
      this.obstacles,
      this.climbZones,
      this.lvl,
    );
    return {
      level: this.lvl,
      stationId: this.station.id,
      title: this.station.title,
      placeName: this.station.placeName,
      topicDe: this.station.topicDe,
      topicEn: this.station.topicEn,
      isHardcore: this.profile.isHardcore,
      tntCountdownSec: this.profile.tntCountdownSec,
      worldId: this.worldOptions?.worldId,
      worldLevelId: this.worldOptions?.worldLevelId,
      musicSlot: this.worldOptions?.musicSlot,
      obstacleSet: this.worldOptions?.obstacleSet,
      boss: this.worldOptions?.boss ?? null,
      theme,
      spawn: { x: 0, y: 0, z: 0, yaw: 0 },
      finish,
      totalLength,
      waypoints: this.waypoints,
      platforms: this.platforms,
      walls: this.walls,
      sideWalls,
      obstacles: this.obstacles,
      enemies: this.enemies,
      gates: this.gates,
      choiceWalls: this.choiceWalls,
      wordSwitches: this.wordSwitches,
      climbZones: this.climbZones,
      collectibles: this.collectibles,
      tntCrates: this.tntCrates,
      vocabOrbs: this.vocabOrbs,
      vines: this.vines,
      voidY: -14.0,
    };
  }
}

function mulberry32Course(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildCorridorSideWallSpecs(
  platforms: CoursePlatform[],
  obstacles: CourseObstacle[],
  climbZones: CourseClimbZone[],
  level: number,
): CourseSideWall[] {
  const out: CourseSideWall[] = [];
  const rng = mulberry32Course(9017 + (level || 1) * 131);
  const pistons = obstacles.filter((o) => o.kind === "piston");
  const solidHostKinds = new Set<string>(["static", "normal", "checkpoint", "finish", "ramp"]);
  const walkableNeighborKinds = new Set<string>([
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
    "hex",
    "moving",
    "bridge_segment",
  ]);
  const sharedCliffDrop = 13.5;

  const isNearClimbZone = (x: number, y: number, z: number, padFwd = 12, padLat = 7): boolean => {
    for (const cz of climbZones) {
      const { lx, lz } = worldToLocalXZ(x, z, cz.x, cz.z, cz.yaw || 0);
      if (
        Math.abs(lz) <= cz.length * 0.5 + padFwd &&
        Math.abs(lx) <= cz.corridorWidth * 0.5 + padLat &&
        y >= cz.yBase - 8 &&
        y <= cz.yTop + 14
      ) {
        return true;
      }
    }
    return false;
  };

  const getPlatYRange = (p: CoursePlatform): [number, number] => {
    if (p.kind === "ramp") {
      const ys = p.yStart ?? p.y;
      const ye = p.yEnd ?? p.y;
      return [Math.min(ys, ye), Math.max(ys, ye)];
    }
    if (p.kind === "moving" && p.moveAxis === "y" && p.moveAmp) {
      return [p.y - p.moveAmp, p.y + p.moveAmp];
    }
    return [p.y, p.y];
  };

  const pointHitsOtherPlatform = (
    host: CoursePlatform,
    wx: number,
    wz: number,
    yMin: number,
    yMax: number,
    pad = 0.85,
  ): boolean => {
    for (const other of platforms) {
      if (other === host || other.id === host.id) continue;
      if (!walkableNeighborKinds.has(other.kind)) continue;
      const [oyMin, oyMax] = getPlatYRange(other);
      if (oyMax + 2.4 < yMin || oyMin - 2.4 > yMax) continue;
      if (other.kind === "hex") {
        const rad = (other.hexRadius || 3.1) + pad + 0.55;
        if (Math.hypot(wx - other.x, wz - other.z) < rad) return true;
        continue;
      }
      const movePadX = other.kind === "moving" && other.moveAxis === "x" ? other.moveAmp || 0 : 0;
      const movePadZ = other.kind === "moving" && other.moveAxis === "z" ? other.moveAmp || 0 : 0;
      const movePadLat = other.kind === "moving" && other.moveAxis === "lateral" ? other.moveAmp || 0 : 0;
      const movePadFwd = other.kind === "moving" && other.moveAxis === "forward" ? other.moveAmp || 0 : 0;
      const { lx, lz } = worldToLocalXZ(wx, wz, other.x, other.z, other.yaw || 0);
      if (
        Math.abs(lz) < other.length * 0.5 + pad + movePadFwd + movePadZ &&
        Math.abs(lx) < other.width * 0.5 + pad + movePadLat + movePadX
      ) {
        return true;
      }
    }
    return false;
  };

  const pointHitsPlacedPerpWall = (
    kind: "curb" | "cliff",
    wx: number,
    wz: number,
    yaw: number,
    yMin: number,
    yMax: number,
    pad = 0.45,
  ): boolean => {
    for (const prev of out) {
      if (prev.kind !== kind) continue;
      if (Math.abs((prev.yaw || 0) - yaw) < 0.2) continue;
      if (prev.hostY + 3.5 < yMin || prev.hostY - 3.5 > yMax) continue;
      const { lx, lz } = worldToLocalXZ(wx, wz, prev.x, prev.z, prev.yaw || 0);
      if (Math.abs(lx) < prev.width * 0.5 + pad && Math.abs(lz) < prev.length * 0.5 + pad) {
        return true;
      }
    }
    return false;
  };

  /**
   * Computes the longest clean longitudinal slice [zA, zB] along host's local Z where a side wall
   * strip of given lateral center/width stays clear of ALL other walkable platforms (including hex
   * tiles, moving bridges, sentence bridges) AND previously placed perpendicular walls.
   */
  const computeTrimmedWallSlice = (
    host: CoursePlatform,
    side: -1 | 1,
    latCenter: number,
    wallWidth: number,
    rawHalfLen: number,
    yMin: number,
    yMax: number,
    pad = 0.92,
    wallKind?: "curb" | "cliff",
  ): { zMid: number; length: number } | null => {
    const yaw = host.yaw || 0;
    const { fx, fz, rx, rz } = forwardVec(yaw);
    const step = 0.85;
    const totalLen = rawHalfLen * 2;
    const count = Math.max(2, Math.round(totalLen / step));
    const dz = totalLen / count;
    const latOffsets = [latCenter - wallWidth * 0.5, latCenter, latCenter + wallWidth * 0.5];

    const isClearAt = (lz: number): boolean => {
      for (const latOff of latOffsets) {
        const wx = host.x + rx * side * latOff - fx * lz;
        const wz = host.z + rz * side * latOff - fz * lz;
        if (pointHitsOtherPlatform(host, wx, wz, yMin, yMax, pad)) return false;
        if (wallKind && pointHitsPlacedPerpWall(wallKind, wx, wz, yaw, yMin, yMax, 0.48)) return false;
      }
      return true;
    };

    let bestStart = -1;
    let bestEnd = -1;
    let curStart = -1;
    for (let k = 0; k <= count; k++) {
      const lz = -rawHalfLen + k * dz;
      const ok = isClearAt(lz);
      if (ok) {
        if (curStart < 0) curStart = k;
        if (k - curStart > bestEnd - bestStart) {
          bestStart = curStart;
          bestEnd = k;
        }
      } else {
        curStart = -1;
      }
    }
    if (bestStart < 0) return null;
    const zStart = -rawHalfLen + bestStart * dz;
    const zEnd = -rawHalfLen + bestEnd * dz;
    const len = zEnd - zStart;
    if (len < 2.1) return null;
    return { zMid: (zStart + zEnd) * 0.5, length: len };
  };

  /**
   * Detects whether a corner hub's lateral face opens toward an outgoing lane (including split lanes
   * whose gap sits directly at the corner midpoint) so no wall ever blocks a 90° turn exit.
   */
  const isCornerExitSide = (host: CoursePlatform, side: -1 | 1): boolean => {
    const { fx, fz, rx, rz } = forwardVec(host.yaw || 0);
    const [hyMin, hyMax] = getPlatYRange(host);
    for (const distOut of [host.width * 0.5 + 1.5, host.width * 0.5 + 5.0, host.width * 0.5 + 9.5]) {
      for (const lzRatio of [-0.38, -0.18, 0, 0.18, 0.38]) {
        const lz = lzRatio * host.length;
        const wx = host.x + rx * side * distOut - fx * lz;
        const wz = host.z + rz * side * distOut - fz * lz;
        if (pointHitsOtherPlatform(host, wx, wz, hyMin - 2.0, hyMax + 2.0, 0.7)) {
          return true;
        }
      }
    }
    return false;
  };

  /**
   * Prevents coplanar Z-fighting/flickering where perpendicular corner curbs or cliffs intersect
   * at nearly identical top Y planes.
   */
  const adjustNonCoplanarRise = (
    kind: "curb" | "cliff",
    x: number,
    z: number,
    yaw: number,
    hostY: number,
    baseRise: number,
    length: number,
  ): number => {
    let rise = baseRise;
    for (let attempt = 0; attempt < 5; attempt++) {
      const topY = hostY + rise;
      let conflict = false;
      for (const prev of out) {
        if (prev.kind !== kind) continue;
        if (Math.abs((prev.yaw || 0) - yaw) < 0.2) continue;
        const dist = Math.hypot(prev.x - x, prev.z - z);
        if (dist > (prev.length + length) * 0.65) continue;
        const prevTop = prev.hostY + prev.riseAbove;
        if (Math.abs(topY - prevTop) < 0.28) {
          conflict = true;
          break;
        }
      }
      if (!conflict) break;
      rise += kind === "cliff" ? 0.36 : 0.28;
    }
    return rise;
  };

  const hasPistonOnSide = (host: CoursePlatform, side: -1 | 1): boolean => {
    const { fx, fz } = forwardVec(host.yaw || 0);
    for (const pist of pistons) {
      const dx = pist.x - host.x;
      const dz = pist.z - host.z;
      const along = Math.abs(dx * fx + dz * fz);
      if (along < host.length * 0.5 + 2.5 && Math.abs(pist.y - host.y) < 3.0) {
        if (pist.side === side) return true;
      }
    }
    return false;
  };

  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (!solidHostKinds.has(p.kind)) continue;
    if (isNearClimbZone(p.x, p.y, p.z, 6, 4)) continue;

    const yaw = p.yaw || 0;
    const { fx, fz, rx, rz } = forwardVec(yaw);
    const isCorner = p.id.includes("corner");
    const isNarrow = p.width <= 10.5;
    const isFinish = p.kind === "finish";

    if (p.kind === "ramp") {
      const yStart = p.yStart ?? p.y;
      const yEnd = p.yEnd ?? p.y;
      const rise = yEnd - yStart;
      const slopeLen = Math.hypot(p.length, rise);
      const slopeAngle = Math.atan2(rise, p.length);
      const midY = (yStart + yEnd) * 0.5;
      const minY = Math.min(yStart, yEnd) - 4.5;
      const maxY = Math.max(yStart, yEnd) + 2.25;
      const yLo = Math.min(yStart, yEnd);
      const yHi = Math.max(yStart, yEnd);

      for (const side of [-1, 1] as const) {
        const offsetLat = p.width * 0.5 + 1.95;
        const slice = computeTrimmedWallSlice(
          p,
          side,
          offsetLat,
          2.8,
          Math.max(1.2, p.length * 0.5 - 0.3),
          yLo,
          yHi,
          0.92,
        );
        if (!slice) continue;
        // Map trimmed horizontal slice back onto ramp slope length
        const ratio = Math.min(1, slice.length / Math.max(1, p.length));
        const wx = p.x + rx * side * offsetLat - fx * slice.zMid;
        const wz = p.z + rz * side * offsetLat - fz * slice.zMid;
        out.push({
          id: `sw-ramp-${i}-${side > 0 ? "r" : "l"}`,
          hostPlatformId: p.id,
          kind: "ramp_bank",
          side,
          x: wx,
          y: minY,
          z: wz,
          width: 2.8,
          length: Math.max(2.0, slopeLen * ratio),
          height: maxY - minY,
          yaw,
          hostY: midY,
          riseAbove: 1.65,
          slopeAngle,
          midY,
          solid: true,
        });
      }
      continue;
    }

    const segLen = Math.max(2.0, p.length - 0.2);
    for (const side of [-1, 1] as const) {
      if (isCorner && isCornerExitSide(p, side)) continue;

      const pistonHere = hasPistonOnSide(p, side);
      const outerDist = p.width * 0.5 + (pistonHere ? 5.2 : 2.35);

      if (isNarrow) {
        const innerCheckX = p.x + rx * side * (p.width * 0.5 + 0.9);
        const innerCheckZ = p.z + rz * side * (p.width * 0.5 + 0.9);
        if (pointHitsOtherPlatform(p, innerCheckX, innerCheckZ, p.y, p.y, 0.7)) continue;
        out.push({
          id: `sw-skirt-${i}-${side > 0 ? "r" : "l"}`,
          hostPlatformId: p.id,
          kind: "skirt",
          side,
          x: p.x + rx * side * (p.width * 0.5 + 0.35),
          y: p.y - 6.6,
          z: p.z + rz * side * (p.width * 0.5 + 0.35),
          width: 0.9,
          length: segLen,
          height: 6.5,
          yaw,
          hostY: p.y,
          riseAbove: -0.1,
          solid: false,
        });
        continue;
      }

      const curbLat = p.width * 0.5 + 0.42;
      const curbSlice = computeTrimmedWallSlice(
        p,
        side,
        curbLat,
        0.82,
        isCorner ? Math.max(1.2, p.length * 0.5 - 0.45) : segLen * 0.5,
        p.y,
        p.y,
        0.92,
        "curb",
      );

      if (curbSlice) {
        const curbX = p.x + rx * side * curbLat - fx * curbSlice.zMid;
        const curbZ = p.z + rz * side * curbLat - fz * curbSlice.zMid;
        const hasPalisade = !isFinish && !isCorner && i % 3 === 1 && !pistonHere && curbSlice.length >= 6.5;
        const rawCurbH = isCorner ? 0.68 : isFinish ? 0.92 : 1.05 + rng() * 0.25;
        const curbH = adjustNonCoplanarRise("curb", curbX, curbZ, yaw, p.y, rawCurbH, curbSlice.length);
        const curbTopOffset = curbH + (hasPalisade ? 1.89 : 0.28);
        out.push({
          id: `sw-curb-${i}-${side > 0 ? "r" : "l"}`,
          hostPlatformId: p.id,
          kind: "curb",
          side,
          x: curbX,
          y: p.y - 4.8,
          z: curbZ,
          width: 0.82,
          length: curbSlice.length,
          height: 4.8 + curbTopOffset,
          yaw,
          hostY: p.y,
          riseAbove: curbH,
          hasPalisade,
          isFinish,
          isCorner,
          solid: true,
        });
      }

      const cliffW = isFinish ? 3.2 : 3.6 + rng() * 0.9;
      const cliffLat = outerDist + cliffW * 0.5 - 1.0;
      const cliffSlice = computeTrimmedWallSlice(
        p,
        side,
        cliffLat,
        cliffW,
        isCorner ? Math.max(1.2, p.length * 0.5 - 0.35) : segLen * 0.5,
        p.y,
        p.y,
        1.15,
        "cliff",
      );
      if (cliffSlice) {
        const cliffX = p.x + rx * side * cliffLat - fx * cliffSlice.zMid;
        const cliffZ = p.z + rz * side * cliffLat - fz * cliffSlice.zMid;
        if (!isNearClimbZone(cliffX, p.y, cliffZ, 11, 6)) {
          const rawRiseAbove = isCorner
            ? 1.15
            : isFinish
              ? 3.2
              : pistonHere
                ? 4.1
                : 2.3 + rng() * 2.15;
          const riseAbove = adjustNonCoplanarRise("cliff", cliffX, cliffZ, yaw, p.y, rawRiseAbove, cliffSlice.length);
          out.push({
            id: `sw-cliff-${i}-${side > 0 ? "r" : "l"}`,
            hostPlatformId: p.id,
            kind: "cliff",
            side,
            x: cliffX,
            y: p.y - sharedCliffDrop,
            z: cliffZ,
            width: cliffW,
            length: cliffSlice.length,
            height: sharedCliffDrop + riseAbove + 0.95,
            yaw,
            hostY: p.y,
            riseAbove,
            isFinish,
            isCorner,
            outerDist,
            solid: true,
          });
        }
      }
    }
  }

  return out;
}

export function buildRunnerCourse(level: number, worldOptions?: WorldCourseOptions): RunnerCourse {
  const b = new CourseBuilder(level, worldOptions);
  const p = b.profile;
  const baseTheme = COURSE_THEMES[b.lvl] || COURSE_THEMES[1];
  const theme: CourseTheme = worldOptions?.themeOverride
    ? {
        ...baseTheme,
        ...worldOptions.themeOverride,
        id: worldOptions.worldId || worldOptions.themeOverride.id || baseTheme.id,
      }
    : baseTheme;
  const HALF_PI = Math.PI / 2;
  const obsSet = new Set(worldOptions?.obstacleSet || []);
  const lenRatio = worldOptions?.length ? Math.max(0.84, Math.min(1.26, worldOptions.length / 340)) : 1.0;

  b.addStartPlaza(28.0, 22.0);

  const levelOrbs = VOCAB_ORBS_BY_LEVEL[b.lvl] || [];
  const monsterCycle: Array<"patrol_bot" | "charger_beetle" | "hopper_slime" | "roller_golem"> = [
    "patrol_bot",
    "charger_beetle",
    "hopper_slime",
    "roller_golem",
  ];

  // Shared helper to craft escalating 3x longer ~54-68m sections between every gate!
  const addMegaGauntlet = (
    gateSlot: number,
    variant: number,
    opts?: { includeTnt?: boolean; orb?: VocabOrbSpec; climbTower?: boolean },
  ) => {
    const enemyA = monsterCycle[(b.lvl + gateSlot) % monsterCycle.length];
    const enemyB = monsterCycle[(b.lvl + gateSlot + 1) % monsterCycle.length];
    const enemyC = monsterCycle[(b.lvl + gateSlot + 2) % monsterCycle.length];
    const wMain = p.trackWidth;
    const gapBase = Math.round(1.4 * p.gapScale * 100) / 100;
    const eSpd = p.enemySpeedMul;
    const worldBiome = worldOptions?.worldId || "default";
    const allowIceLane = worldBiome === "default" || worldBiome === "ice_cave";
    const addBiomeLane = (
      length: number,
      width: number,
      gapBefore: number,
      altKind: "conveyor" | "static",
    ): CoursePlatform => {
      if (allowIceLane) return b.addIceLane(length, width, gapBefore);
      if (altKind === "conveyor") {
        const dirSign = worldBiome === "ruins"
          ? (b.lvl % 2 === 0 ? -1 : 1)
          : (b.lvl % 2 === 0 ? 1 : -1);
        const speedBase = worldBiome === "lava_volcano" ? 4.0 : 3.6;
        return b.addConveyorLane(length, width, dirSign * speedBase * (1 + (b.lvl - 1) * 0.05), gapBefore);
      }
      return b.addStraight(length, width, { gapBefore });
    };

    if (opts?.climbTower) {
      const pre = b.addStraight(18, wMain);
      b.addSpinnerAt(pre.x, pre.y, pre.z, 6.2, 1.4, 0.2);
      b.addEnemyAt(enemyA, pre.x, pre.y, pre.z, b.yaw, { patrolSpan: 6.0, speed: 1.45 * eSpd });
      if (p.spikesEnabled) {
        b.addSpikeTrapAt(pre.x, pre.y, pre.z, b.yaw, { width: 7.2, length: 4.0, phase: 0.4 });
      }
      const summit = b.addVerticalClimbTower(p.isHardcore ? 26.0 : 24.5);
      b.addEnemyAt(enemyB, summit.x, summit.y, summit.z, b.yaw, {
        patrolAxis: "lateral",
        patrolSpan: 5.5,
        speed: 1.4 * eSpd,
      });
      if (opts.orb) b.addVocabOrbAt(opts.orb, summit, { lateral: -5.5, forward: 2.0 });
      return;
    }

    if (variant === 0) {
      const sA = b.addStraight(22, wMain);
      b.addSpinnerAt(sA.x, sA.y, sA.z, 6.4, 1.35, 0.2);
      b.addEnemyAt(enemyA, sA.x, sA.y, sA.z, b.yaw, { patrolSpan: 6.2, speed: 1.45 * eSpd });
      if (p.spikesEnabled) {
        const { fx, fz } = forwardVec(b.yaw);
        b.addSpikeTrapAt(sA.x + fx * 5.2, sA.y, sA.z + fz * 5.2, b.yaw, { width: 7.6, length: 4.2, phase: 0.2 });
      }
      if (opts?.includeTnt) b.addTntCrateAt(sA, { lateral: -6.0, forward: -4.5 });

      // Escalating narrow balance beam (gentle 5.2m beam on Level 1 narrowing to 1.75m on Level 7)
      const bridge = b.addBalanceBeam(16 + Math.min(4, Math.max(0, b.lvl - 2)), p.beamWidth, {
        gapBefore: gapBase,
        laser: b.lvl >= 4,
      });

      const sB = addBiomeLane(20, wMain, gapBase, worldBiome === "lava_volcano" ? "conveyor" : "static");
      b.addPendulumAt(sB.x, sB.y, sB.z, b.yaw, 0.4, 1.45);
      b.addEnemyAt(enemyB, sB.x, sB.y, sB.z, b.yaw, { patrolSpan: 6.0, speed: 1.4 * eSpd });
      if (p.lasersEnabled) {
        const { fx, fz } = forwardVec(b.yaw);
        b.addLaserTrapAt(sB.x + fx * 4.5, sB.y, sB.z + fz * 4.5, b.yaw, {
          laserMode: b.lvl >= 5 ? "sweep" : "pulse",
          phase: 0.7,
        });
      }
      if (opts?.orb) b.addVocabOrbAt(opts.orb, bridge, { lateral: 0, forward: 2.5 });
    } else if (variant === 1) {
      const rA = b.addRamp(15, 1.8 + (b.lvl >= 5 ? 0.4 : 0), wMain);
      b.addBoostAt(rA.x, (rA.yStart! + rA.yEnd!) * 0.5, rA.z, rA.yaw!);
      const convSpeed = (b.lvl % 2 === 0 ? 4.4 : -3.8) * (1 + (b.lvl - 1) * 0.08);
      const conv = b.addConveyorLane(20, wMain, convSpeed, 1.2 * p.gapScale);
      b.addPistonGauntlet(conv, b.lvl >= 5 ? 3 : 2);
      b.addEnemyAt(enemyA, conv.x, conv.y, conv.z, b.yaw, { patrolSpan: 5.5, speed: 1.4 * eSpd });
      if (opts?.includeTnt) b.addTntCrateAt(conv, { lateral: 5.8, forward: -4.2 });
      const sC = b.addStraight(18, wMain, { gapBefore: gapBase });
      b.addBumperPairAt(sC.x, sC.y, sC.z, b.yaw, 5.2, 2.5, 20.0 + b.lvl * 0.6);
      b.addEnemyAt(enemyB, sC.x, sC.y, sC.z, b.yaw, { patrolSpan: 6.0, speed: 1.4 * eSpd });
      if (p.spikesEnabled) {
        b.addSpikeTrapAt(sC.x, sC.y, sC.z, b.yaw, { width: 8.2, length: 4.4, phase: 1.1 });
      }
      if (p.lasersEnabled && b.lvl >= 4) {
        const { fx, fz } = forwardVec(b.yaw);
        b.addLaserTrapAt(sC.x + fx * 5.0, sC.y, sC.z + fz * 5.0, b.yaw, { laserMode: "pulse", phase: 1.5 });
      }
      if (opts?.orb) b.addVocabOrbAt(opts.orb, sC, { lateral: -5.6, forward: 3.0 });
    } else if (variant === 2) {
      b.addSeesawBridge(2, wMain, 12.6, 0.2 + (b.lvl - 1) * 0.015, 1.05, 1.55 * p.gapScale);
      const ch = b.addChokeBridge(18, p.chokeWidth, { gapBefore: gapBase, spinner: true });
      b.addTntCrateAt(ch, { lateral: Math.min(2.2, p.chokeWidth * 0.28), forward: -4.8 });
      const cr = b.addStraight(18, wMain, { gapBefore: gapBase });
      b.addEnemyAt(enemyA, cr.x, cr.y, cr.z, b.yaw, { patrolSpan: 6.0, speed: 1.4 * eSpd });
      b.addEnemyAt(enemyC, cr.x, cr.y, cr.z, b.yaw, {
        patrolAxis: "forward",
        patrolSpan: 4.8,
        phase: 1.4,
        speed: 1.45 * eSpd,
      });
      if (p.lasersEnabled) {
        b.addLaserTrapAt(cr.x, cr.y, cr.z, b.yaw, {
          laserMode: b.lvl >= 6 ? "sweep" : "pulse",
          phase: 0.3,
        });
      }
      if (p.isHardcore) {
        b.addBalanceBeam(14, p.beamWidth, { gapBefore: 1.6, laser: true });
      }
      if (opts?.orb) b.addVocabOrbAt(opts.orb, cr, { lateral: 5.6, forward: 3.2 });
    } else if (variant === 3) {
      const lanes = b.addSplitLanes(24, Math.max(8.0, 10.5 - (b.lvl - 1) * 0.35), 7.8);
      b.addBoostAt(lanes.leftX, b.y, lanes.leftZ, b.yaw);
      b.addEnemyAt(enemyA, lanes.leftX, b.y, lanes.leftZ, b.yaw, { patrolSpan: 3.2, speed: 1.35 * eSpd });
      b.addPendulumAt(lanes.rightX, b.y, lanes.rightZ, b.yaw, 0.6, 1.45);
      b.addEnemyAt(enemyB, lanes.rightX, b.y, lanes.rightZ, b.yaw, {
        patrolAxis: "forward",
        patrolSpan: 5.5,
        speed: 1.35 * eSpd,
      });
      if (p.spikesEnabled) {
        const { fx, fz } = forwardVec(b.yaw);
        b.addSpikeTrapAt(lanes.leftX + fx * 6.5, b.y, lanes.leftZ + fz * 6.5, b.yaw, {
          width: 5.4,
          length: 4.2,
          phase: 0.6,
        });
      }
      const laneB = addBiomeLane(18, wMain, gapBase, worldBiome === "lava_volcano" ? "static" : "conveyor");
      b.addSpinnerAt(laneB.x, laneB.y, laneB.z, 6.4, -1.45, 0.5);
      if (opts?.includeTnt) b.addTntCrateAt(laneB, { lateral: -5.8, forward: 4.2 });
      if (opts?.orb) b.addVocabOrbAt(opts.orb, laneB, { lateral: 5.8, forward: -4.0 });
      b.addMovingBridge(
        12.0,
        Math.max(10.5, 14.5 - (b.lvl - 1) * 0.65),
        2.8 + (b.lvl - 1) * 0.28,
        1.0,
        0.4,
        1.55 * p.gapScale,
        0.1,
      );
    } else {
      b.addHexField(4, b.lvl >= 6 ? 4 : 5, b.lvl >= 6 ? 2.85 : 3.1, p.crumbleDelay, 1.45 * p.gapScale);
      const land = b.addJumpPadVault(
        10.0,
        wMain,
        7.4 * Math.min(1.18, p.gapScale),
        2.3,
        16.0,
        wMain,
        19.2 + (b.lvl >= 6 ? 0.6 : 0),
      );
      b.addPistonGauntlet(land, b.lvl >= 6 ? 3 : 2);
      b.addEnemyAt(enemyA, land.x, land.y, land.z, b.yaw, { patrolSpan: 5.5, speed: 1.4 * eSpd });
      if (p.extraEnemies >= 2) {
        b.addEnemyAt(enemyC, land.x, land.y, land.z, b.yaw, {
          patrolAxis: "forward",
          patrolSpan: 4.2,
          speed: 1.35 * eSpd,
          phase: 2.1,
        });
      }
      if (opts?.includeTnt) b.addTntCrateAt(land, { lateral: 5.6, forward: 3.6 });
      if (b.lvl >= 3) {
        b.addBalanceBeam(15, p.beamWidth, { gapBefore: gapBase, laser: b.lvl >= 5 });
      } else {
        b.addCrumblingBridge(3, 6.0, 13.5, 1.15, p.crumbleDelay);
      }
      if (opts?.orb) b.addVocabOrbAt(opts.orb, land, { lateral: -5.6, forward: -3.0 });
    }
  };

  // Monotonically advancing North/East/West serpentine paths (cumulative yaw stays within [-90°, +90°] so tracks NEVER self-intersect!)
  const isJungle = worldOptions?.worldId === "jungle";
  const wLvlIdx = worldOptions?.levelIndex || 1;
  const jungleTurnPlans: Record<number, number[]> = {
    1: [0, -HALF_PI, HALF_PI, 0, HALF_PI, -HALF_PI, 0, -HALF_PI, HALF_PI, 0],
    2: [0, HALF_PI, 0, -HALF_PI, -HALF_PI, 0, HALF_PI, HALF_PI, -HALF_PI, 0],
    3: [0, -HALF_PI, HALF_PI, HALF_PI, -HALF_PI, -HALF_PI, HALF_PI, HALF_PI, -HALF_PI, -HALF_PI],
  };
  const turnPlan: number[] =
    isJungle && jungleTurnPlans[wLvlIdx]
      ? jungleTurnPlans[wLvlIdx]
      : b.lvl % 2 === 1
        ? [0, -HALF_PI, HALF_PI, HALF_PI, -HALF_PI, 0, -HALF_PI, HALF_PI, HALF_PI, -HALF_PI]
        : [0, HALF_PI, -HALF_PI, -HALF_PI, HALF_PI, 0, HALF_PI, -HALF_PI, -HALF_PI, HALF_PI];

  const tntGateSlots = p.isHardcore
    ? new Set([0, 1, 2, 3, 4, 6, 7, 8])
    : new Set([0, 1, 3, 4, 6, 8]);
  const orbSlots = new Map<number, number>([
    [0, 0],
    [4, 1],
    [8, 2],
  ]);
  const climbGateSlots = isJungle
    ? wLvlIdx === 1
      ? new Set([3])
      : wLvlIdx === 2
        ? new Set([4])
        : new Set([6])
    : p.isHardcore
      ? new Set([2, 6])
      : new Set([b.lvl % 2 === 1 ? 5 : 3]);

  const jungleVariantSeq: Record<number, number[]> = {
    1: [1, 0, 3, 2, 4, 0, 1, 2, 3, 4],
    2: [3, 2, 1, 4, 0, 3, 4, 1, 2, 0],
    3: [4, 3, 2, 1, 4, 2, 0, 3, 1, 2],
  };

  const pickVariantForWorld = (gateIdx: number, defaultVariant: number): number => {
    if (isJungle && jungleVariantSeq[wLvlIdx]) {
      return jungleVariantSeq[wLvlIdx][gateIdx % jungleVariantSeq[wLvlIdx].length];
    }
    if (!obsSet.size || gateIdx === 1) return defaultVariant;
    if (obsSet.has("spike_trap") || obsSet.has("crumbling") || obsSet.has("hex")) {
      return gateIdx % 3 === 0 ? 4 : gateIdx % 3 === 1 ? 1 : 0;
    }
    if (obsSet.has("ice") || obsSet.has("seesaw")) {
      return gateIdx % 3 === 0 ? 2 : gateIdx % 3 === 1 ? 3 : 0;
    }
    if (obsSet.has("balance_beam") || obsSet.has("choke") || obsSet.has("piston")) {
      return gateIdx % 3 === 0 ? 0 : gateIdx % 3 === 1 ? 2 : 1;
    }
    return defaultVariant;
  };

  for (let gateIdx = 0; gateIdx < 10; gateIdx++) {
    const tYaw = turnPlan[gateIdx];
    if (tYaw !== 0) {
      b.addTurn(tYaw, 23.0);
    }

    const baseVariant = gateIdx === 1 ? 1 : (gateIdx + b.lvl) % 5;
    const variant = pickVariantForWorld(gateIdx, baseVariant);
    const isClimb = climbGateSlots.has(gateIdx);
    const orbIdx = orbSlots.get(gateIdx);

    addMegaGauntlet(gateIdx, variant, {
      includeTnt: tntGateSlots.has(gateIdx),
      orb: orbIdx !== undefined ? levelOrbs[orbIdx] : undefined,
      climbTower: isClimb,
    });

    // World-specific obstacle accents & length/checkpoint adjustments
    if (worldOptions) {
      const isJungleWorld = worldOptions.worldId === "jungle";
      if (isJungleWorld && !isClimb) {
        if (wLvlIdx === 2 && (gateIdx === 1 || gateIdx === 5)) {
          // Iconic swingable vine gorges matching "2 · Lianen-Schlucht"
          b.addVineCanyon(gateIdx === 1 ? 2 : 3, 10.6, Math.max(16.0, p.trackWidth - 2.0));
        } else if (gateIdx === 1 || gateIdx === 5) {
          // Canopy timber balance log with flanking star reward
          const logBeam = b.addBalanceBeam(12 + Math.min(4, b.lvl * 2), Math.max(3.6, p.beamWidth - 0.35), {
            gapBefore: 1.35,
            laser: false,
          });
          b.addStarRowOnSegment(logBeam.x, logBeam.y, logBeam.z, b.yaw, -4.0, 4.0, 3, 0);
        } else if (gateIdx === 3) {
          // Canopy jump-pad vault leading into a pendulum totem landing
          const padLand = b.addJumpPadVault(
            8.5,
            Math.max(14.0, p.trackWidth - 2.0),
            6.8,
            2.1,
            15.0,
            p.trackWidth,
            18.8,
          );
          b.addPendulumAt(padLand.x, padLand.y, padLand.z, b.yaw, 0.35, 1.35 + (b.lvl - 1) * 0.12);
          b.addStarRowOnSegment(padLand.x, padLand.y, padLand.z, b.yaw, -5.0, 5.0, 3, 0);
        } else if (gateIdx === 7 && (worldOptions.difficulty || b.lvl) >= 2) {
          // Twin vine-pendulum canyon run
          const canyon = b.addStraight(18, Math.max(15.0, p.trackWidth - 1.5), { gapBefore: 1.3 });
          const { fx, fz } = forwardVec(b.yaw);
          b.addPendulumAt(canyon.x - fx * 4.5, canyon.y, canyon.z - fz * 4.5, b.yaw, 0.1, 1.48);
          b.addPendulumAt(canyon.x + fx * 4.5, canyon.y, canyon.z + fz * 4.5, b.yaw, 1.65, 1.52);
          b.addBumperPairAt(canyon.x, canyon.y, canyon.z, b.yaw, 4.9, 1.9, 19.5);
        }
      } else if (lenRatio > 1.04 && gateIdx % 3 === 0) {
        const extraSeg = b.addStraight(Math.round(10 * (lenRatio - 0.9)), p.trackWidth, { gapBefore: 1.3 });
        if (obsSet.has("spike_trap") || obsSet.has("laser_trap")) {
          b.addSpikeTrapAt(extraSeg.x, extraSeg.y, extraSeg.z, b.yaw, { width: 7.4, length: 4.0, phase: gateIdx * 0.5 });
        } else if (obsSet.has("bumper")) {
          b.addBumperPairAt(extraSeg.x, extraSeg.y, extraSeg.z, b.yaw, 4.6, 2.0, 20.5);
        } else if (obsSet.has("pendulum")) {
          b.addPendulumAt(extraSeg.x, extraSeg.y, extraSeg.z, b.yaw, 0.3, 1.4);
        }
      }
      if (obsSet.has("ice") && gateIdx % 4 === 2) {
        const iceStretch = b.addIceLane(12, p.trackWidth, 1.2);
        b.addStarRowOnSegment(iceStretch.x, iceStretch.y, iceStretch.z, b.yaw, -4, 4, 3, 0);
        b.addFallingIcicleAt(iceStretch.x, iceStretch.y, iceStretch.z, b.yaw, { phase: gateIdx * 0.7 });
      }
      // Signature biome-specific hazards on the 3D main winding track too!
      if (!isClimb && gateIdx % 3 === 2) {
        const trapSeg = b.addStraight(14, p.trackWidth, { gapBefore: 1.2 });
        if (worldOptions.worldId === "jungle") {
          b.addDartTrapAt(trapSeg.x, trapSeg.y, trapSeg.z, b.yaw, { side: gateIdx % 2 === 0 ? -1 : 1, span: p.trackWidth + 2, phase: gateIdx * 0.5 });
        } else if (worldOptions.worldId === "ice_cave") {
          b.addFallingIcicleAt(trapSeg.x, trapSeg.y, trapSeg.z, b.yaw, { phase: gateIdx * 0.6 });
        } else if (worldOptions.worldId === "lava_volcano") {
          b.addFlameJetAt(trapSeg.x, trapSeg.y, trapSeg.z, b.yaw, { phase: gateIdx * 0.55 });
        } else if (worldOptions.worldId === "ruins") {
          b.addCrushingSlabAt(trapSeg.x, trapSeg.y, trapSeg.z, b.yaw, { width: Math.min(8.4, p.trackWidth * 0.55), length: 4.4, phase: gateIdx * 0.65 });
        }
      }
      if (worldOptions.checkpoints && worldOptions.checkpoints >= 4 && gateIdx === 4) {
        b.addMidCheckpoint(18.0, 5.5, 1.2);
      }
      if (worldOptions.checkpoints && worldOptions.checkpoints >= 5 && gateIdx === 7) {
        b.addMidCheckpoint(18.0, 5.5, 1.2);
      }
    }

    if (gateIdx === 1 || gateIdx === 4 || gateIdx === 7) {
      b.addChoiceWallGate(gateIdx);
    } else if (gateIdx === 9) {
      b.addWordBridgeGate(9);
    } else {
      b.addQuestionGate(gateIdx);
    }
  }

  const finR = b.addRamp(14, 1.8, p.trackWidth, 1.5);
  b.addBoostAt(finR.x, (finR.yStart! + finR.yEnd!) * 0.5, finR.z, finR.yaw!);
  if (p.lasersEnabled || obsSet.has("laser_trap")) {
    b.addLaserTrapAt(finR.x, (finR.yStart! + finR.yEnd!) * 0.5, finR.z, finR.yaw!, {
      laserMode: p.isHardcore ? "sweep" : "pulse",
      phase: 1.2,
    });
  }
  b.addJumpPadVault(10.0, p.trackWidth, 7.4, 2.3, 12.0, p.trackWidth, 19.2);

  if (worldOptions?.boss) {
    const bossCfg = worldOptions.boss;
    const isJungleBoss = worldOptions.worldId === "jungle";
    const arenaLen = isJungleBoss ? 26.0 : 22.0;
    const arenaW = isJungleBoss ? Math.max(29.0, p.trackWidth + 6.5) : Math.max(24.0, p.trackWidth + 2.5);
    const arena = b.addStraight(arenaLen, arenaW, { gapBefore: 1.4 });
    arena.colorOverride = theme.trackTrim;
    b.addBoostAt(arena.x, arena.y, arena.z, b.yaw);
    if (isJungleBoss) {
      b.addBumperPairAt(arena.x, arena.y, arena.z, b.yaw, 10.8, 2.2, 18.5);
    }
    b.addEnemyAt(bossCfg.enemyKind, arena.x, arena.y, arena.z, b.yaw, {
      patrolAxis: "lateral",
      patrolSpan: isJungleBoss ? 5.6 : 7.4,
      speed: bossCfg.speed ?? 5.2,
      radius: bossCfg.radius ?? 1.55,
      height: bossCfg.height ?? 2.55,
      knockForce: bossCfg.knockForce ?? 18.0,
      isBoss: true,
      bossNameKey: bossCfg.nameKey,
      bossScale: bossCfg.scale ?? 1.72,
      maxHp: 3,
    });
    b.addStarRowOnSegment(arena.x, arena.y, arena.z, b.yaw, -8.0, 8.0, 5, 0);
  }

  return b.build(theme);
}

export interface PlatformTransform {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export function getSeesawAngle(p: CoursePlatform, timeSec: number): number {
  if (p.kind !== "seesaw" || !p.tiltAmp) return 0;
  return Math.sin(timeSec * (p.tiltSpeed || 1.25) + (p.tiltPhase || 0)) * p.tiltAmp;
}

export function getPlatformTransformAt(p: CoursePlatform, timeSec: number): PlatformTransform {
  if (p.kind !== "moving" || !p.moveAxis || !p.moveAmp || !p.moveSpeed) {
    return { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0 };
  }
  const w = p.moveSpeed;
  const theta = timeSec * w + (p.movePhase || 0);
  const offset = Math.sin(theta) * p.moveAmp;
  const vel = Math.cos(theta) * p.moveAmp * w;

  if (p.moveAxis === "lateral") {
    const yaw = p.yaw || 0;
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    return {
      x: p.x + rx * offset,
      y: p.y,
      z: p.z + rz * offset,
      vx: rx * vel,
      vy: 0,
      vz: rz * vel,
    };
  }

  if (p.moveAxis === "forward") {
    const { fx, fz } = forwardVec(p.yaw || 0);
    return {
      x: p.x + fx * offset,
      y: p.y,
      z: p.z + fz * offset,
      vx: fx * vel,
      vy: 0,
      vz: fz * vel,
    };
  }

  return {
    x: p.moveAxis === "x" ? p.x + offset : p.x,
    y: p.moveAxis === "y" ? p.y + offset : p.y,
    z: p.moveAxis === "z" ? p.z + offset : p.z,
    vx: p.moveAxis === "x" ? vel : 0,
    vy: p.moveAxis === "y" ? vel : 0,
    vz: p.moveAxis === "z" ? vel : 0,
  };
}

export interface VineTipSample {
  angle: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

/** Single source of truth for a swinging jungle vine's angle, tip position, and tip velocity. */
export function getVineTipPositionAt(vine: CourseVine, timeSec: number): VineTipSample {
  const w = vine.swingSpeed || 1.55;
  const phase = vine.phase || 0;
  const amp = vine.swingAmp || 0.44;
  const theta = timeSec * w + phase;
  const angle = Math.sin(theta) * amp;
  const angVel = Math.cos(theta) * amp * w;
  const { fx, fz } = forwardVec(vine.yaw || 0);
  const sinA = Math.sin(angle);
  const cosA = Math.cos(angle);
  const horiz = vine.length * sinA;
  const x = vine.pivotX + fx * horiz;
  const y = vine.pivotY - vine.length * cosA;
  const z = vine.pivotZ + fz * horiz;
  const vHoriz = vine.length * cosA * angVel;
  return {
    angle,
    x,
    y,
    z,
    vx: fx * vHoriz,
    vy: vine.length * sinA * angVel,
    vz: fz * vHoriz,
  };
}

/** Finds the closest grabbable swinging vine tip near the player's hands/body. */
export function findGrabbableVine(
  course: RunnerCourse,
  px: number,
  py: number,
  pz: number,
  timeSec: number,
  ignoreVineId?: string | null,
): { vine: CourseVine; tip: VineTipSample } | null {
  const vines = course.vines || [];
  let best: { vine: CourseVine; tip: VineTipSample } | null = null;
  let bestDist = Infinity;
  for (const vine of vines) {
    if (ignoreVineId && vine.id === ignoreVineId) continue;
    const tip = getVineTipPositionAt(vine, timeSec);
    const hDist = Math.hypot(px - tip.x, pz - tip.z);
    if (hDist <= 2.65 && py >= tip.y - 2.9 && py <= tip.y + 2.4) {
      const score = hDist + Math.abs(py - tip.y) * 0.45;
      if (score < bestDist) {
        bestDist = score;
        best = { vine, tip };
      }
    }
  }
  return best;
}

export interface SurfaceSample {
  platform: CoursePlatform;
  surfaceY: number;
  carryVx: number;
  carryVy: number;
  carryVz: number;
  friction: number;
  tiltAngle: number;
}

/**
 * Finds the highest walkable platform surface beneath (px, py, pz) within player radius,
 * supporting arbitrarily yaw-rotated static platforms, moving bridges, crumbling & hex tiles,
 * ice slides, conveyor belts, seesaws, progressive sentence bridge planks, checkpoints, and sloped ramps.
 */
export function sampleCourseSurfaceAt(
  course: RunnerCourse,
  px: number,
  py: number,
  pz: number,
  playerRadius: number,
  timeSec: number,
  collapsedPlatformIds?: ReadonlySet<string>,
  revealedBridgeSteps?: ReadonlyMap<string, number>,
): SurfaceSample | null {
  let best: SurfaceSample | null = null;
  const pad = playerRadius * 0.72;

  for (const p of course.platforms) {
    if (collapsedPlatformIds?.has(p.id)) {
      continue;
    }
    if (p.kind === "bridge_segment" && typeof p.bridgeStepIndex === "number") {
      const unlockedSteps = revealedBridgeSteps?.get(p.taskId || "") ?? 0;
      if (p.bridgeStepIndex >= unlockedSteps) {
        continue;
      }
    }

    const tr = getPlatformTransformAt(p, timeSec);
    const yaw = p.yaw || 0;
    const { lx, lz } = worldToLocalXZ(px, pz, tr.x, tr.z, yaw);

    if (p.kind === "hex") {
      const hr = (p.hexRadius || p.width * 0.5) + pad;
      const ax = Math.abs(lx);
      const az = Math.abs(lz);
      if (ax > hr || az > hr * 0.9 || ax * 0.5 + az * 0.866 > hr) {
        continue;
      }
    } else {
      const halfW = p.width * 0.5 + pad;
      const halfL = p.length * 0.5 + pad;
      if (Math.abs(lx) > halfW || Math.abs(lz) > halfL) {
        continue;
      }
    }

    let surfY = tr.y;
    let carryVx = tr.vx;
    let carryVz = tr.vz;
    let tiltAngle = 0;

    if (p.kind === "ramp" && typeof p.yStart === "number" && typeof p.yEnd === "number") {
      const halfSpan = Math.max(0.001, p.length * 0.5);
      const t = Math.max(0, Math.min(1, (halfSpan - lz) / (halfSpan * 2)));
      surfY = p.yStart + (p.yEnd - p.yStart) * t;
    } else if (p.kind === "seesaw") {
      tiltAngle = getSeesawAngle(p, timeSec);
      if (p.tiltAxis === "forward") {
        const clampedLz = Math.max(-p.length * 0.5, Math.min(p.length * 0.5, lz));
        surfY = tr.y - clampedLz * Math.sin(tiltAngle);
        const { fx, fz } = forwardVec(yaw);
        const slideMag = Math.sin(tiltAngle) * 10.2;
        carryVx += -fx * slideMag;
        carryVz += -fz * slideMag;
      } else {
        const clampedLx = Math.max(-p.width * 0.5, Math.min(p.width * 0.5, lx));
        surfY = tr.y + clampedLx * Math.sin(tiltAngle);
        const { rx, rz } = forwardVec(yaw);
        const slideMag = -Math.sin(tiltAngle) * 10.2;
        carryVx += rx * slideMag;
        carryVz += rz * slideMag;
      }
    } else if (p.kind === "conveyor" && p.conveyorSpeed) {
      const { fx, fz } = forwardVec(yaw);
      carryVx += fx * p.conveyorSpeed;
      carryVz += fz * p.conveyorSpeed;
    }

    const friction =
      p.kind === "ice" || p.kind === "seesaw" ? (p.friction ?? 0.18) : (p.friction ?? 1.0);

    const topTol = p.kind === "seesaw" ? 2.8 : 1.15;
    const botTol = p.kind === "seesaw" ? p.thickness + 2.2 : p.thickness + 1.45;
    if (surfY <= py + topTol && surfY >= py - botTol) {
      if (!best || surfY > best.surfaceY) {
        best = {
          platform: p,
          surfaceY: surfY,
          carryVx,
          carryVy: tr.vy,
          carryVz,
          friction,
          tiltAngle,
        };
      }
    }
  }

  // Solid wall tops are also walkable landing ledges (prevents clipping into top of 2D chimney walls)
  for (const wall of course.walls || []) {
    const yaw = wall.yaw || 0;
    const { lx, lz } = worldToLocalXZ(px, pz, wall.x, wall.z, yaw);
    const halfW = wall.width * 0.5 + pad;
    const halfL = wall.length * 0.5 + pad;
    if (Math.abs(lx) > halfW || Math.abs(lz) > halfL) {
      continue;
    }
    const topY = wall.y + wall.height;
    if (topY <= py + 0.55 && topY >= py - 1.25) {
      if (!best || topY > best.surfaceY) {
        best = {
          platform: {
            id: wall.id,
            kind: "static",
            x: wall.x,
            y: topY,
            z: wall.z,
            width: wall.width,
            length: wall.length,
            thickness: wall.height,
            yaw: wall.yaw,
          },
          surfaceY: topY,
          carryVx: 0,
          carryVy: 0,
          carryVz: 0,
          friction: 1.0,
          tiltAngle: 0,
        };
      }
    }
  }

  return best;
}

export interface WallCollisionResult {
  wall: CourseWall;
  resolvedX: number;
  resolvedZ: number;
  nx: number;
  nz: number;
  canWallJump: boolean;
}

export interface SolidBlockCollisionResult {
  resolvedX: number;
  resolvedY: number;
  resolvedZ: number;
  nx: number;
  ny: number;
  nz: number;
  hitWall: CourseWall | null;
  hitPlatform: CoursePlatform | null;
  canWallJump: boolean;
  hitCeiling: boolean;
  collided: boolean;
}

/**
 * Resolves solid AABB/oriented-box collisions against CourseWalls (including 2D chimney walls),
 * returning push-out position and surface outward normal so engine can apply wall-slide & wall-jump.
 */
export function evaluateWallCollisions(
  course: RunnerCourse,
  px: number,
  py: number,
  pz: number,
  playerRadius: number,
  playerHeight: number,
): WallCollisionResult | null {
  for (const wall of course.walls || []) {
    if (py + playerHeight <= wall.y + 0.05 || py >= wall.y + wall.height - 0.12) {
      continue;
    }
    const yaw = wall.yaw || 0;
    const { lx, lz } = worldToLocalXZ(px, pz, wall.x, wall.z, yaw);
    const hw = wall.width * 0.5 + playerRadius;
    const hl = wall.length * 0.5 + playerRadius;
    if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
      const penX = hw - Math.abs(lx);
      const penZ = hl - Math.abs(lz);
      const { fx, fz, rx, rz } = forwardVec(yaw);
      if (penZ <= penX) {
        const signZ = lz >= 0 ? 1 : -1;
        const clampedLz = signZ * (hl + 0.002);
        const nx = -fx * signZ;
        const nz = -fz * signZ;
        return {
          wall,
          resolvedX: wall.x + rx * lx - fx * clampedLz,
          resolvedZ: wall.z + rz * lx - fz * clampedLz,
          nx,
          nz,
          canWallJump: Boolean(wall.wallJump),
        };
      }
      const signX = lx >= 0 ? 1 : -1;
      const clampedLx = signX * (hw + 0.002);
      const nx = rx * signX;
      const nz = rz * signX;
      return {
        wall,
        resolvedX: wall.x + rx * clampedLx - fx * lz,
        resolvedZ: wall.z + rz * clampedLx - fz * lz,
        nx,
        nz,
        canWallJump: Boolean(wall.wallJump),
      };
    }
  }
  return null;
}

/**
 * Multi-pass solid oriented-box collision solver for 2D climb towers & CourseWalls.
 * Blocks horizontal phase-through on ALL CourseWalls and ALL elevated 2D climb platforms,
 * enforces underside ceiling head-bonks when rising, and preserves wall-jump slide normals.
 */
export function evaluateSolidBlockCollisions(
  course: RunnerCourse,
  px: number,
  py: number,
  pz: number,
  playerVy: number,
  playerRadius: number,
  playerHeight: number,
  timeSec: number,
  activeClimbZone?: CourseClimbZone | null,
  collapsedPlatformIds?: ReadonlySet<string>,
): SolidBlockCollisionResult {
  let rxPos = px;
  let ryPos = py;
  let rzPos = pz;
  let outNx = 0;
  let outNy = 0;
  let outNz = 0;
  let hitWall: CourseWall | null = null;
  let hitPlatform: CoursePlatform | null = null;
  let canWallJump = false;
  let hitCeiling = false;
  let collided = false;

  interface SolidBox {
    x: number;
    z: number;
    yaw: number;
    halfW: number;
    halfL: number;
    yMin: number;
    yMax: number;
    wall: CourseWall | null;
    platform: CoursePlatform | null;
    wallJump: boolean;
    allowCeiling?: boolean;
  }

  const boxes: SolidBox[] = [];
  for (const wall of course.walls || []) {
    boxes.push({
      x: wall.x,
      z: wall.z,
      yaw: wall.yaw || 0,
      halfW: wall.width * 0.5,
      halfL: wall.length * 0.5,
      yMin: wall.y,
      yMax: wall.y + wall.height,
      wall,
      platform: null,
      wallJump: Boolean(wall.wallJump),
      allowCeiling: true,
    });
  }

  // Crash-style textured corridor side walls (curbs, cliffs & ramp banks) block horizontal clipping
  for (const sw of course.sideWalls || []) {
    if (!sw.solid) continue;
    boxes.push({
      x: sw.x,
      z: sw.z,
      yaw: sw.yaw || 0,
      halfW: sw.width * 0.5,
      halfL: sw.length * 0.5,
      yMin: sw.y,
      yMax: sw.y + sw.height,
      wall: null,
      platform: null,
      wallJump: false,
      allowCeiling: false,
    });
  }

  if (activeClimbZone) {
    const zHalfL = activeClimbZone.length * 0.5 + 8.0;
    const zHalfW = activeClimbZone.corridorWidth * 0.95 + 4.0;
    for (const plat of course.platforms) {
      if (collapsedPlatformIds?.has(plat.id)) continue;
      if (plat.kind === "ramp" || plat.kind === "seesaw" || plat.kind === "bridge_segment") continue;
      const tr = getPlatformTransformAt(plat, timeSec);
      const inZone = worldToLocalXZ(tr.x, tr.z, activeClimbZone.x, activeClimbZone.z, activeClimbZone.yaw);
      if (
        Math.abs(inZone.lz) > zHalfL ||
        Math.abs(inZone.lx) > zHalfW ||
        tr.y < activeClimbZone.yBase - 2.0 ||
        tr.y > activeClimbZone.yTop + 6.0
      ) {
        continue;
      }
      boxes.push({
        x: tr.x,
        z: tr.z,
        yaw: plat.yaw || 0,
        halfW: plat.width * 0.5,
        halfL: plat.length * 0.5,
        yMin: tr.y - plat.thickness,
        yMax: tr.y,
        wall: null,
        platform: plat,
        wallJump: false,
        allowCeiling: true,
      });
    }
  }

  for (let pass = 0; pass < 3; pass++) {
    let passHit = false;
    for (const box of boxes) {
      // Allow clean step-on onto top surface (handled by sampleCourseSurfaceAt)
      if (ryPos >= box.yMax - 0.16) continue;
      if (ryPos + playerHeight <= box.yMin + 0.03) continue;

      const { lx, lz } = worldToLocalXZ(rxPos, rzPos, box.x, box.z, box.yaw);
      const hw = box.halfW + playerRadius;
      const hl = box.halfL + playerRadius;
      if (Math.abs(lx) >= hw || Math.abs(lz) >= hl) continue;

      const penX = hw - Math.abs(lx);
      const penZ = hl - Math.abs(lz);
      const penBot = ryPos + playerHeight - box.yMin;

      // Head-bonk against underside of elevated ledge or chimney wall while rising
      if (box.allowCeiling !== false && playerVy > 0.1 && penBot > 0 && penBot < 0.72 && penBot <= Math.min(penX, penZ) + 0.22) {
        ryPos = box.yMin - playerHeight - 0.01;
        outNy = -1;
        hitCeiling = true;
        collided = true;
        passHit = true;
        if (box.wall) hitWall = box.wall;
        if (box.platform) hitPlatform = box.platform;
        continue;
      }

      const { fx, fz, rx, rz } = forwardVec(box.yaw);
      let nx = 0;
      let nz = 0;
      if (penZ <= penX) {
        const signZ = lz >= 0 ? 1 : -1;
        const clampedLz = signZ * (hl + 0.002);
        rxPos = box.x + rx * lx - fx * clampedLz;
        rzPos = box.z + rz * lx - fz * clampedLz;
        nx = -fx * signZ;
        nz = -fz * signZ;
      } else {
        const signX = lx >= 0 ? 1 : -1;
        const clampedLx = signX * (hw + 0.002);
        rxPos = box.x + rx * clampedLx - fx * lz;
        rzPos = box.z + rz * clampedLx - fz * lz;
        nx = rx * signX;
        nz = rz * signX;
      }
      if (box.wallJump || !canWallJump) {
        outNx = nx;
        outNz = nz;
      }
      collided = true;
      passHit = true;
      if (box.wall) {
        if (box.wallJump || !canWallJump) {
          hitWall = box.wall;
        }
        if (box.wallJump) canWallJump = true;
      }
      if (box.platform) {
        hitPlatform = box.platform;
      }
    }
    if (!passHit) break;
  }

  return {
    resolvedX: rxPos,
    resolvedY: ryPos,
    resolvedZ: rzPos,
    nx: outNx,
    ny: outNy,
    nz: outNz,
    hitWall,
    hitPlatform,
    canWallJump,
    hitCeiling,
    collided,
  };
}

export function getActiveClimbZone(
  course: RunnerCourse,
  px: number,
  py: number,
  pz: number,
): CourseClimbZone | null {
  for (const zone of course.climbZones || []) {
    const { lx, lz } = worldToLocalXZ(px, pz, zone.x, zone.z, zone.yaw);
    const halfL = zone.length * 0.5;
    if (
      Math.abs(lx) <= zone.corridorWidth * 1.05 &&
      lz <= halfL + 2.0 &&
      lz >= -halfL - 1.5 &&
      py >= zone.yBase - 3.5 &&
      py <= zone.yTop + 14.0
    ) {
      if (py >= zone.yTop - 0.35 && lz <= -halfL + 3.2) {
        return null;
      }
      return zone;
    }
  }
  return null;
}

export interface TrackProgressSample {
  progressPct: number;
  nearestYaw: number;
  distFromCenter: number;
}

function samplePointOnWaypoints(
  waypoints: CourseWaypoint[],
  totalLength: number,
  px: number,
  pz: number,
): TrackProgressSample {
  if (!waypoints.length) {
    return { progressPct: 0, nearestYaw: 0, distFromCenter: 0 };
  }
  if (waypoints.length === 1) {
    return {
      progressPct: 0,
      nearestYaw: waypoints[0].yaw,
      distFromCenter: Math.hypot(px - waypoints[0].x, pz - waypoints[0].z),
    };
  }

  let bestDistSq = Infinity;
  let bestCumDist = 0;
  let bestYaw = waypoints[0].yaw;

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / lenSq)) : 0;
    const projX = a.x + dx * t;
    const projZ = a.z + dz * t;
    const dSq = (px - projX) * (px - projX) + (pz - projZ) * (pz - projZ);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestCumDist = a.cumDist + (b.cumDist - a.cumDist) * t;
      bestYaw = b.yaw;
    }
  }

  return {
    progressPct: Math.max(0, Math.min(1, bestCumDist / Math.max(1, totalLength))),
    nearestYaw: bestYaw,
    distFromCenter: Math.sqrt(bestDistSq),
  };
}

export function sampleCourseTrackProgress(
  course: RunnerCourse,
  px: number,
  pz: number,
): TrackProgressSample {
  return samplePointOnWaypoints(course.waypoints, course.totalLength, px, pz);
}

export interface EnemyStateSample {
  x: number;
  y: number;
  z: number;
  yaw: number;
  charging: boolean;
}

export function getEnemyStateAt(enemy: CourseEnemy, timeSec: number): EnemyStateSample {
  const { fx, fz, rx, rz } = forwardVec(enemy.yaw);
  const w = enemy.speed;
  const theta = timeSec * w + enemy.phase;

  const rawOffset =
    enemy.kind === "charger_beetle"
      ? (Math.sin(theta) + 0.25 * Math.sin(theta * 2)) * 0.9 * enemy.patrolSpan
      : Math.sin(theta) * enemy.patrolSpan;
  const velSign = Math.cos(theta) >= 0 ? 1 : -1;
  const charging =
    (enemy.kind === "charger_beetle" || enemy.kind === "roller_golem") &&
    Math.abs(Math.cos(theta)) > 0.65;
  const hopY = enemy.kind === "hopper_slime" ? Math.abs(Math.sin(theta * 1.45)) * 2.4 : 0;

  const axX = enemy.patrolAxis === "forward" ? fx : rx;
  const axZ = enemy.patrolAxis === "forward" ? fz : rz;

  const facingYaw = Math.atan2(-axX * velSign, -axZ * velSign);
  return {
    x: enemy.x + axX * rawOffset,
    y: enemy.y + hopY,
    z: enemy.z + axZ * rawOffset,
    yaw: facingYaw,
    charging,
  };
}

export interface EnemyCollisionResult {
  enemyId: string;
  kind: "patrol_bot" | "charger_beetle" | "hopper_slime" | "roller_golem";
  interaction: "stomp" | "hit";
  bounceVy: number;
  knockVx: number;
  knockVy: number;
  knockVz: number;
}

export function evaluateEnemyCollisions(
  course: RunnerCourse,
  px: number,
  py: number,
  pz: number,
  playerVy: number,
  playerRadius: number,
  playerHeight: number,
  timeSec: number,
  defeatedEnemyIds?: ReadonlySet<string>,
): EnemyCollisionResult | null {
  for (const enemy of course.enemies) {
    if (defeatedEnemyIds?.has(enemy.id)) continue;
    const pos = getEnemyStateAt(enemy, timeSec);
    const dx = px - pos.x;
    const dz = pz - pos.z;
    const distXZ = Math.hypot(dx, dz);
    const hitRad = enemy.radius + playerRadius;

    // Bounce stomp when landing cleanly on enemy's head
    if (
      distXZ <= hitRad + 0.24 &&
      playerVy <= 1.2 &&
      py >= pos.y + enemy.height * 0.45 &&
      py <= pos.y + enemy.height + 0.9
    ) {
      return {
        enemyId: enemy.id,
        kind: enemy.kind,
        interaction: "stomp",
        bounceVy: 14.2,
        knockVx: 0,
        knockVy: 14.2,
        knockVz: 0,
      };
    }

    // Side/body collision launches runner far off the track
    if (
      distXZ <= hitRad &&
      py <= pos.y + enemy.height * 0.92 &&
      py + playerHeight >= pos.y
    ) {
      const nx = distXZ > 0.001 ? dx / distXZ : -Math.sin(pos.yaw);
      const nz = distXZ > 0.001 ? dz / distXZ : -Math.cos(pos.yaw);
      return {
        enemyId: enemy.id,
        kind: enemy.kind,
        interaction: "hit",
        bounceVy: 0,
        knockVx: nx * enemy.knockForce,
        knockVy: 9.2,
        knockVz: nz * enemy.knockForce,
      };
    }
  }
  return null;
}

export interface ObstacleHitResult {
  kind:
    | "spinner"
    | "pendulum"
    | "bumper"
    | "boost"
    | "jumppad"
    | "piston"
    | "spike_trap"
    | "laser_trap"
    | "dart_trap"
    | "falling_icicle"
    | "flame_jet"
    | "crushing_slab";
  obstacleId: string;
  knockVx: number;
  knockVy: number;
  knockVz: number;
  isHazard: boolean;
}

export interface SpikeTrapState {
  state: "idle" | "telegraph" | "active";
  extension: number; // 0..1
  glow: number; // 0..1 warning intensity
}

export function getSpikeTrapStateAt(obs: CourseObstacle, timeSec: number): SpikeTrapState {
  const period = Math.max(1.2, obs.cyclePeriod ?? 3.4);
  const activeDur = Math.min(period * 0.5, obs.activeDuration ?? 1.0);
  const telegraphDur = Math.min(period - activeDur - 0.15, obs.telegraphDuration ?? 0.68);
  const raw = (timeSec + (obs.phase ?? 0)) % period;
  const cycleT = raw < 0 ? raw + period : raw;

  if (cycleT < activeDur) {
    const ramp = Math.min(1, cycleT / 0.08, (activeDur - cycleT) / 0.12);
    return { state: "active", extension: Math.max(0.25, ramp), glow: 1 };
  }
  if (cycleT >= period - telegraphDur) {
    const t = (cycleT - (period - telegraphDur)) / Math.max(0.05, telegraphDur);
    return { state: "telegraph", extension: 0.12 * t, glow: 0.35 + 0.65 * Math.abs(Math.sin(t * Math.PI * 3)) };
  }
  return { state: "idle", extension: 0, glow: 0 };
}

export interface LaserTrapState {
  active: boolean;
  telegraph: boolean;
  beamY: number;
  beamOffsetFwd: number;
  span: number;
}

export function getLaserTrapStateAt(obs: CourseObstacle, timeSec: number): LaserTrapState {
  const span = obs.laserSpan ?? 14.0;
  const beamY = obs.y + (obs.laserHeight ?? 0.78);
  const mode = obs.laserMode ?? "pulse";

  if (mode === "sweep") {
    const amp = obs.sweepAmp ?? 4.8;
    const spd = obs.sweepSpeed ?? 1.35;
    const beamOffsetFwd = Math.sin(timeSec * spd + (obs.phase ?? 0)) * amp;
    return { active: true, telegraph: false, beamY, beamOffsetFwd, span };
  }

  const period = Math.max(1.4, obs.cyclePeriod ?? 3.2);
  const activeDur = Math.min(period * 0.65, obs.activeDuration ?? 1.5);
  const teleDur = Math.min(period - activeDur - 0.1, obs.telegraphDuration ?? 0.45);
  const raw = (timeSec + (obs.phase ?? 0)) % period;
  const cycleT = raw < 0 ? raw + period : raw;
  const active = cycleT < activeDur;
  const telegraph = !active && cycleT >= period - teleDur;
  return { active, telegraph, beamY, beamOffsetFwd: 0, span };
}

export interface DartTrapState {
  active: boolean;
  telegraph: boolean;
  dartLat: number;
  dartX: number;
  dartY: number;
  dartZ: number;
  dir: number;
  span: number;
}

export function getDartTrapStateAt(obs: CourseObstacle, timeSec: number): DartTrapState {
  const period = Math.max(1.6, obs.cyclePeriod ?? 2.65);
  const activeDur = Math.min(period * 0.5, obs.activeDuration ?? 0.9);
  const teleDur = Math.min(period - activeDur - 0.1, obs.telegraphDuration ?? 0.58);
  const raw = (timeSec + (obs.phase ?? 0)) % period;
  const cycleT = raw < 0 ? raw + period : raw;
  const side: -1 | 1 = obs.side === 1 ? 1 : -1;
  const dir = -side;
  const span = obs.laserSpan ?? 18.0;
  const startLat = side * (span * 0.5);
  const active = cycleT < activeDur;
  const telegraph = !active && cycleT >= period - teleDur;
  const frac = active ? cycleT / Math.max(0.05, activeDur) : 0;
  const dartLat = active ? startLat + dir * frac * span : startLat;
  const { rx, rz } = forwardVec(obs.yaw || 0);
  const dartY = obs.y + (obs.laserHeight ?? 0.95);
  return {
    active,
    telegraph,
    dartLat,
    dartX: obs.x + rx * dartLat,
    dartY,
    dartZ: obs.z + rz * dartLat,
    dir,
    span,
  };
}

export interface IcicleTrapState {
  state: "hanging" | "telegraph" | "falling" | "shattered" | "regrow";
  icicleY: number;
  dropFrac: number;
  shake: number;
  warningAlpha: number;
}

export function getIcicleTrapStateAt(obs: CourseObstacle, timeSec: number): IcicleTrapState {
  const period = Math.max(2.0, obs.cyclePeriod ?? 3.1);
  const dropH = obs.dropHeight ?? 8.6;
  const raw = (timeSec + (obs.phase ?? 0)) % period;
  const ct = raw < 0 ? raw + period : raw;
  const teleEnd = 0.78;
  const fallEnd = teleEnd + 0.42;
  const shatterEnd = fallEnd + 0.48;
  const regrowEnd = shatterEnd + 0.5;
  if (ct < teleEnd) {
    const t = ct / teleEnd;
    return {
      state: "telegraph",
      icicleY: obs.y + dropH,
      dropFrac: 0,
      shake: Math.sin(t * Math.PI * 10) * 0.14 * t,
      warningAlpha: 0.25 + 0.7 * t,
    };
  }
  if (ct < fallEnd) {
    const t = (ct - teleEnd) / (fallEnd - teleEnd);
    const f = t * t;
    return {
      state: "falling",
      icicleY: obs.y + dropH * (1 - f),
      dropFrac: f,
      shake: 0,
      warningAlpha: 0.95,
    };
  }
  if (ct < shatterEnd) {
    return { state: "shattered", icicleY: obs.y, dropFrac: 1, shake: 0, warningAlpha: 0.15 };
  }
  if (ct < regrowEnd) {
    const t = (ct - shatterEnd) / (regrowEnd - shatterEnd);
    return { state: "regrow", icicleY: obs.y + dropH, dropFrac: 1 - t, shake: 0, warningAlpha: 0 };
  }
  return { state: "hanging", icicleY: obs.y + dropH, dropFrac: 0, shake: 0, warningAlpha: 0 };
}

export interface FlameJetState {
  state: "idle" | "telegraph" | "active";
  heightFrac: number;
  glow: number;
}

export function getFlameJetStateAt(obs: CourseObstacle, timeSec: number): FlameJetState {
  const period = Math.max(1.8, obs.cyclePeriod ?? 3.0);
  const activeDur = Math.min(period * 0.45, obs.activeDuration ?? 1.0);
  const teleDur = Math.min(period - activeDur - 0.15, obs.telegraphDuration ?? 0.65);
  const raw = (timeSec + (obs.phase ?? 0)) % period;
  const ct = raw < 0 ? raw + period : raw;
  if (ct < activeDur) {
    const ramp = Math.min(1, ct / 0.1, (activeDur - ct) / 0.16);
    return { state: "active", heightFrac: Math.max(0.2, ramp), glow: 1 };
  }
  if (ct >= period - teleDur) {
    const t = (ct - (period - teleDur)) / Math.max(0.05, teleDur);
    return { state: "telegraph", heightFrac: 0.12 * t, glow: 0.3 + 0.7 * Math.abs(Math.sin(t * Math.PI * 3)) };
  }
  return { state: "idle", heightFrac: 0, glow: 0 };
}

export interface CrushingSlabState {
  state: "up" | "telegraph" | "slam" | "hold" | "lift";
  bottomY: number;
  shake: number;
  warningAlpha: number;
}

export function getCrushingSlabStateAt(obs: CourseObstacle, timeSec: number): CrushingSlabState {
  const period = Math.max(2.4, obs.cyclePeriod ?? 3.5);
  const dropH = obs.dropHeight ?? 6.4;
  const raw = (timeSec + (obs.phase ?? 0)) % period;
  const ct = raw < 0 ? raw + period : raw;
  const teleEnd = 0.8;
  const slamEnd = teleEnd + 0.24;
  const holdEnd = slamEnd + 0.58;
  const liftEnd = holdEnd + 0.9;
  if (ct < teleEnd) {
    const t = ct / teleEnd;
    return { state: "telegraph", bottomY: obs.y + dropH, shake: Math.sin(t * Math.PI * 8) * 0.12 * t, warningAlpha: 0.2 + 0.7 * t };
  }
  if (ct < slamEnd) {
    const t = (ct - teleEnd) / (slamEnd - teleEnd);
    return { state: "slam", bottomY: obs.y + dropH * (1 - t * t), shake: 0, warningAlpha: 1 };
  }
  if (ct < holdEnd) {
    return { state: "hold", bottomY: obs.y, shake: 0, warningAlpha: 0.65 };
  }
  if (ct < liftEnd) {
    const t = (ct - holdEnd) / (liftEnd - holdEnd);
    return { state: "lift", bottomY: obs.y + dropH * t, shake: 0, warningAlpha: 0.2 * (1 - t) };
  }
  return { state: "up", bottomY: obs.y + dropH, shake: 0, warningAlpha: 0 };
}

export function getSpinnerAngle(obs: CourseObstacle, timeSec: number): number {
  return timeSec * (obs.speed || 1.5) + (obs.phase || 0);
}

export function getPendulumHammerPos(
  obs: CourseObstacle,
  timeSec: number,
): { x: number; y: number; z: number; swingAngle: number } {
  const amp = obs.swingAmp || 0.95;
  const w = obs.speed || 1.65;
  const theta = Math.sin(timeSec * w + (obs.phase || 0)) * amp;
  const pivotY = obs.y + (obs.pivotHeight || 6.0);
  const armLen = obs.armLength || 5.0;
  const yaw = obs.yaw || 0;
  const lateralOffset = Math.sin(theta) * armLen;
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  return {
    x: obs.x + rx * lateralOffset,
    y: pivotY - Math.cos(theta) * armLen,
    z: obs.z + rz * lateralOffset,
    swingAngle: theta,
  };
}

export function getPistonStateAt(
  obs: CourseObstacle,
  timeSec: number,
): {
  ext: number;
  side: -1 | 1;
  punchDir: number;
  restLat: number;
  headLat: number;
  headX: number;
  headY: number;
  headZ: number;
} {
  const yaw = obs.yaw || 0;
  const { rx, rz } = forwardVec(yaw);
  const side: -1 | 1 = obs.side === 1 ? 1 : -1;
  const punchDir = -side;
  const restLat = side * (obs.restOffset ?? 7.4);
  const strokeDist = obs.strokeDist ?? 8.6;
  const phase = timeSec * (obs.speed || 2.05) + (obs.phase || 0);
  // Crisp hold-and-punch envelope [0..1]
  const wave = 0.5 + 0.5 * Math.sin(phase);
  const ext = Math.pow(wave, 1.45);
  const headLat = restLat + punchDir * ext * strokeDist;
  const h = obs.height ?? 2.4;
  return {
    ext,
    side,
    punchDir,
    restLat,
    headLat,
    headX: obs.x + rx * headLat,
    headY: obs.y + h * 0.5,
    headZ: obs.z + rz * headLat,
  };
}

/**
 * Evaluates live collisions between the runner cylinder and spinners, pendulums, pistons, bumpers,
 * spike floor traps, pulsing/sweeping lasers, boost pads, and jump pads.
 */
export function evaluateObstacleCollisions(
  course: RunnerCourse,
  px: number,
  py: number,
  pz: number,
  playerRadius: number,
  playerHeight: number,
  timeSec: number,
): ObstacleHitResult | null {
  // Evaluate hazards (such as laser_trap) with priority over passive boost pads
  // so standing on a boost pad never masks an overlapping laser or trap.
  let deferredBoost: ObstacleHitResult | null = null;
  for (const obs of course.obstacles) {
    if (obs.kind === "boost" || obs.kind === "jumppad") {
      const yaw = obs.yaw || 0;
      const { lx, lz } = worldToLocalXZ(px, pz, obs.x, obs.z, yaw);
      const hw = (obs.width || 4.8) * 0.5 + playerRadius * 0.45;
      const hl = (obs.length || 4.2) * 0.5 + playerRadius * 0.45;
      if (Math.abs(lx) <= hw && Math.abs(lz) <= hl && Math.abs(py - obs.y) <= 1.15) {
        const { fx, fz } = forwardVec(yaw);
        if (obs.kind === "jumppad") {
          const fBoost = obs.forwardBoost ?? 12.8;
          return {
            kind: "jumppad",
            obstacleId: obs.id,
            knockVx: fx * fBoost,
            knockVy: obs.jumpVy ?? 18.8,
            knockVz: fz * fBoost,
            isHazard: false,
          };
        }
        if (!deferredBoost) {
          deferredBoost = {
            kind: "boost",
            obstacleId: obs.id,
            knockVx: fx,
            knockVy: 0,
            knockVz: fz,
            isHazard: false,
          };
        }
      }
      continue;
    }

    if (obs.kind === "piston") {
      const ps = getPistonStateAt(obs, timeSec);
      const yaw = obs.yaw || 0;
      const { lx, lz } = worldToLocalXZ(px, pz, ps.headX, ps.headZ, yaw);
      const hw = (obs.width ?? 2.6) * 0.5 + playerRadius;
      const hl = (obs.length ?? 3.0) * 0.5 + playerRadius;
      const topY = obs.y + (obs.height ?? 2.4);
      if (Math.abs(lx) <= hw && Math.abs(lz) <= hl && py <= topY && py + playerHeight >= obs.y) {
        const { rx, rz } = forwardVec(yaw);
        const force = obs.knockForce ?? 25.0;
        const dx = px - ps.headX;
        const dz = pz - ps.headZ;
        const dist = Math.hypot(dx, dz) || 1;
        const pushX = rx * ps.punchDir * 0.88 + (dx / dist) * 0.2;
        const pushZ = rz * ps.punchDir * 0.88 + (dz / dist) * 0.2;
        const pLen = Math.hypot(pushX, pushZ) || 1;
        return {
          kind: "piston",
          obstacleId: obs.id,
          knockVx: (pushX / pLen) * force,
          knockVy: 9.6,
          knockVz: (pushZ / pLen) * force,
          isHazard: true,
        };
      }
      continue;
    }

    if (obs.kind === "bumper") {
      const r = (obs.radius || 1.45) + playerRadius;
      const dx = px - obs.x;
      const dz = pz - obs.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= r && py <= obs.y + 1.65 && py + playerHeight >= obs.y) {
        const nx = dist > 0.001 ? dx / dist : 0;
        const nz = dist > 0.001 ? dz / dist : 1;
        const force = obs.bounceForce || 21.5;
        return {
          kind: "bumper",
          obstacleId: obs.id,
          knockVx: nx * force,
          knockVy: 8.6,
          knockVz: nz * force,
          isHazard: true,
        };
      }
      continue;
    }

    if (obs.kind === "spinner") {
      const barBottom = obs.y + 0.12;
      const barTop = obs.y + (obs.barHeight || 0.72) + 0.42;
      if (py > barTop || py + playerHeight < barBottom) continue;

      const angle = getSpinnerAngle(obs, timeSec);
      const dirX = Math.cos(angle);
      const dirZ = Math.sin(angle);
      const relX = px - obs.x;
      const relZ = pz - obs.z;
      const proj = relX * dirX + relZ * dirZ;
      const armR = obs.armRadius || 6.0;
      const clampedProj = Math.max(-armR, Math.min(armR, proj));
      const closestX = dirX * clampedProj;
      const closestZ = dirZ * clampedProj;
      const perpX = relX - closestX;
      const perpZ = relZ - closestZ;
      const perpDist = Math.hypot(perpX, perpZ);
      const hitDist = (obs.armThickness || 0.85) * 0.5 + playerRadius;
      if (perpDist <= hitDist) {
        const sign = (obs.speed || 1) >= 0 ? 1 : -1;
        const tangX = -dirZ * clampedProj * sign;
        const tangZ = dirX * clampedProj * sign;
        const pushX = perpX * 1.4 + tangX * 0.9;
        const pushZ = perpZ * 1.4 + tangZ * 0.9;
        const pLen = Math.hypot(pushX, pushZ) || 1;
        return {
          kind: "spinner",
          obstacleId: obs.id,
          knockVx: (pushX / pLen) * 21.5,
          knockVy: 8.8,
          knockVz: (pushZ / pLen) * 21.5,
          isHazard: true,
        };
      }
      continue;
    }

    if (obs.kind === "pendulum") {
      const hp = getPendulumHammerPos(obs, timeSec);
      const hr = (obs.hammerRadius || 1.4) + playerRadius;
      const dx = px - hp.x;
      const dz = pz - hp.z;
      const distXZ = Math.hypot(dx, dz);
      const hammerBottom = hp.y - (obs.hammerRadius || 1.4);
      const hammerTop = hp.y + (obs.hammerRadius || 1.4);
      if (distXZ <= hr && py <= hammerTop && py + playerHeight >= hammerBottom) {
        const nx = distXZ > 0.001 ? dx / distXZ : 1;
        const nz = distXZ > 0.001 ? dz / distXZ : 0;
        return {
          kind: "pendulum",
          obstacleId: obs.id,
          knockVx: nx * 23.5,
          knockVy: 9.6,
          knockVz: nz * 23.5,
          isHazard: true,
        };
      }
      continue;
    }

    if (obs.kind === "spike_trap") {
      const sp = getSpikeTrapStateAt(obs, timeSec);
      if (sp.state !== "active") continue;
      const yaw = obs.yaw || 0;
      const { lx, lz } = worldToLocalXZ(px, pz, obs.x, obs.z, yaw);
      const hw = (obs.width ?? 6.4) * 0.5 + playerRadius * 0.4;
      const hl = (obs.length ?? 4.6) * 0.5 + playerRadius * 0.4;
      const spikeTop = obs.y + (obs.spikeHeight ?? 1.05) * sp.extension;
      if (Math.abs(lx) <= hw && Math.abs(lz) <= hl && py <= spikeTop && py + playerHeight >= obs.y) {
        const { fx, fz } = forwardVec(yaw);
        const force = obs.knockForce ?? 22.0;
        return {
          kind: "spike_trap",
          obstacleId: obs.id,
          knockVx: -fx * (force * 0.68),
          knockVy: 11.4,
          knockVz: -fz * (force * 0.68),
          isHazard: true,
        };
      }
      continue;
    }

    if (obs.kind === "laser_trap") {
      const ls = getLaserTrapStateAt(obs, timeSec);
      if (!ls.active) continue;
      const yaw = obs.yaw || 0;
      const { fx, fz } = forwardVec(yaw);
      const bx = obs.x + fx * ls.beamOffsetFwd;
      const bz = obs.z + fz * ls.beamOffsetFwd;
      const { lx, lz } = worldToLocalXZ(px, pz, bx, bz, yaw);
      const halfSpan = ls.span * 0.5 + playerRadius * 0.5;
      const beamRad = 0.34 + playerRadius * 0.6;
      if (
        Math.abs(lx) <= halfSpan &&
        Math.abs(lz) <= beamRad &&
        py <= ls.beamY + 0.36 &&
        py + playerHeight >= ls.beamY - 0.36
      ) {
        const force = obs.knockForce ?? 23.0;
        const pushSign = lz >= 0 ? -1 : 1;
        return {
          kind: "laser_trap",
          obstacleId: obs.id,
          knockVx: fx * pushSign * (force * 0.72),
          knockVy: 9.8,
          knockVz: fz * pushSign * (force * 0.72),
          isHazard: true,
        };
      }
      continue;
    }

    if (obs.kind === "dart_trap") {
      const dt = getDartTrapStateAt(obs, timeSec);
      if (!dt.active) continue;
      const dx = px - dt.dartX;
      const dz = pz - dt.dartZ;
      if (Math.hypot(dx, dz) <= 0.72 + playerRadius && py <= dt.dartY + 0.42 && py + playerHeight >= dt.dartY - 0.35) {
        const { rx, rz } = forwardVec(obs.yaw || 0);
        const force = obs.knockForce ?? 19.5;
        return {
          kind: "dart_trap",
          obstacleId: obs.id,
          knockVx: rx * dt.dir * force,
          knockVy: 8.8,
          knockVz: rz * dt.dir * force,
          isHazard: true,
        };
      }
      continue;
    }

    if (obs.kind === "falling_icicle") {
      const ic = getIcicleTrapStateAt(obs, timeSec);
      if (ic.state !== "falling") continue;
      const rad = (obs.radius ?? 1.45) + playerRadius * 0.45;
      const dx = px - obs.x;
      const dz = pz - obs.z;
      if (Math.hypot(dx, dz) <= rad && py <= ic.icicleY + 2.4 && py + playerHeight >= ic.icicleY - 0.4) {
        const len = Math.hypot(dx, dz) || 1;
        const force = obs.knockForce ?? 18.0;
        return {
          kind: "falling_icicle",
          obstacleId: obs.id,
          knockVx: (dx / len) * force * 0.6,
          knockVy: 8.0,
          knockVz: (dz / len) * force * 0.6,
          isHazard: true,
        };
      }
      continue;
    }

    if (obs.kind === "flame_jet") {
      const fj = getFlameJetStateAt(obs, timeSec);
      if (fj.state !== "active") continue;
      const rad = (obs.radius ?? 1.75) + playerRadius * 0.3;
      const flameTop = obs.y + (obs.height ?? 5.4) * fj.heightFrac;
      const dx = px - obs.x;
      const dz = pz - obs.z;
      if (Math.hypot(dx, dz) <= rad && py <= flameTop && py + playerHeight >= obs.y) {
        const { fx, fz } = forwardVec(obs.yaw || 0);
        const force = obs.knockForce ?? 21.5;
        return {
          kind: "flame_jet",
          obstacleId: obs.id,
          knockVx: -fx * (force * 0.55),
          knockVy: 13.8,
          knockVz: -fz * (force * 0.55),
          isHazard: true,
        };
      }
      continue;
    }

    if (obs.kind === "crushing_slab") {
      const cs = getCrushingSlabStateAt(obs, timeSec);
      if (cs.state !== "slam" && cs.state !== "hold") continue;
      const yaw = obs.yaw || 0;
      const { lx, lz } = worldToLocalXZ(px, pz, obs.x, obs.z, yaw);
      const hw = (obs.width ?? 7.8) * 0.5 + playerRadius * 0.35;
      const hl = (obs.length ?? 4.2) * 0.5 + playerRadius * 0.35;
      if (Math.abs(lx) <= hw && Math.abs(lz) <= hl && py <= cs.bottomY + (obs.height ?? 2.2) && py + playerHeight >= cs.bottomY) {
        const { fx, fz } = forwardVec(yaw);
        const force = obs.knockForce ?? 22.0;
        return {
          kind: "crushing_slab",
          obstacleId: obs.id,
          knockVx: -fx * (force * 0.65),
          knockVy: 9.0,
          knockVz: -fz * (force * 0.65),
          isHazard: true,
        };
      }
      continue;
    }
  }
  return deferredBoost;
}

export interface ChoiceWallCollisionResult {
  wall: CourseChoiceWall;
  panel: CourseChoiceWallPanel;
  isCorrect: boolean;
  knockVx: number;
  knockVy: number;
  knockVz: number;
}

export function evaluateChoiceWallCollisions(
  course: RunnerCourse,
  px: number,
  py: number,
  pz: number,
  playerRadius: number,
  answeredTaskIds: ReadonlySet<string>,
): ChoiceWallCollisionResult | null {
  for (const wall of course.choiceWalls) {
    if (answeredTaskIds.has(wall.taskId)) continue;
    const { lx, lz } = worldToLocalXZ(px, pz, wall.x, wall.z, wall.yaw);
    if (
      Math.abs(lz) <= 0.72 + playerRadius &&
      Math.abs(lx) <= wall.totalWidth * 0.52 &&
      py <= wall.y + wall.height &&
      py + 1.55 >= wall.y
    ) {
      let bestPanel = wall.panels[0];
      let bestDist = Infinity;
      for (const p of wall.panels) {
        const d = Math.abs(lx - p.localX);
        if (d < bestDist) {
          bestDist = d;
          bestPanel = p;
        }
      }
      if (!bestPanel) continue;
      const { fx, fz } = forwardVec(wall.yaw);
      return {
        wall,
        panel: bestPanel,
        isCorrect: bestPanel.isCorrect,
        knockVx: bestPanel.isCorrect ? 0 : -fx * 16.5,
        knockVy: bestPanel.isCorrect ? 0 : 6.0,
        knockVz: bestPanel.isCorrect ? 0 : -fz * 16.5,
      };
    }
  }
  return null;
}

export interface WordSwitchStepResult {
  wordSwitch: CourseWordSwitch;
  plate: CourseWordSwitchPlate;
  matched: boolean;
  stepIndex: number;
  completed: boolean;
}

export function evaluateWordSwitchStep(
  course: RunnerCourse,
  px: number,
  py: number,
  pz: number,
  playerRadius: number,
  stepsByTask: ReadonlyMap<string, number>,
): WordSwitchStepResult | null {
  for (const ws of course.wordSwitches) {
    const stepIdx = stepsByTask.get(ws.taskId) ?? 0;
    if (stepIdx >= ws.correctOrder.length) continue;
    for (const plate of ws.plates) {
      const { lx, lz } = worldToLocalXZ(px, pz, plate.x, plate.z, plate.yaw);
      const hw = plate.width * 0.44;
      const hl = plate.length * 0.44;
      if (Math.abs(lx) <= hw && Math.abs(lz) <= hl && Math.abs(py - plate.y) <= 0.85) {
        const matched = plate.expectedIndices.includes(stepIdx);
        return {
          wordSwitch: ws,
          plate,
          matched,
          stepIndex: stepIdx,
          completed: matched && stepIdx + 1 >= ws.correctOrder.length,
        };
      }
    }
  }
  return null;
}

export interface GateProgressCheck {
  blockingGate: CourseQuestionGate | null;
  triggeredGate: CourseQuestionGate | null;
  canCrossFinish: boolean;
  reachedFinish: boolean;
  answeredCount: number;
  totalGates: number;
}

/**
 * Checks rotated Question Gates (any heading angle) and ensures the Finish Crown Arch
 * unlocks only once ALL questions in the level are answered.
 */
export function evaluateCourseGates(
  course: RunnerCourse,
  pz: number,
  px: number,
  answeredTaskIds: ReadonlySet<string>,
  py = 0,
): GateProgressCheck {
  const totalGates = course.gates.length;
  let answeredCount = 0;
  let blockingGate: CourseQuestionGate | null = null;
  let triggeredGate: CourseQuestionGate | null = null;

  for (const gate of course.gates) {
    const isAnswered = answeredTaskIds.has(gate.taskId);
    if (isAnswered) {
      answeredCount++;
      continue;
    }
    if (!blockingGate) {
      blockingGate = gate;
    }
    const { lx, lz } = worldToLocalXZ(px, pz, gate.x, gate.z, gate.yaw);
    if (
      !triggeredGate &&
      gate.interactionMode === "modal" &&
      lz <= 2.4 &&
      lz >= -2.7 &&
      Math.abs(lx) <= gate.width * 0.56 &&
      Math.abs(py - gate.y) <= 4.2
    ) {
      triggeredGate = gate;
    }
  }

  const canCrossFinish = answeredCount >= totalGates;
  const finLoc = worldToLocalXZ(px, pz, course.finish.x, course.finish.z, course.finish.yaw);
  const reachedFinish =
    canCrossFinish &&
    finLoc.lz <= 2.6 &&
    finLoc.lz >= -4.8 &&
    Math.abs(finLoc.lx) <= course.finish.width * 0.58 &&
    Math.abs(py - course.finish.y) <= 4.5;

  return {
    blockingGate,
    triggeredGate,
    canCrossFinish,
    reachedFinish,
    answeredCount,
    totalGates,
  };
}

export interface TimeTrialMedals {
  goldSec: number;
  silverSec: number;
  bronzeSec: number;
  totalDist: number;
}

export function computeTimeTrialMedals(course: RunnerCourse): TimeTrialMedals {
  let totalDist = 0;
  const plats = course.platforms || [];
  for (let i = 1; i < plats.length; i++) {
    const a = plats[i - 1];
    const b = plats[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (d > 0 && d < 120) totalDist += d;
  }
  if (totalDist < 80) {
    totalDist = Math.max(180, (course.gates?.length || 10) * 34);
  }
  const gateCount = course.gates?.length || 10;
  const goldSec = Math.round((totalDist / 10.5 + gateCount * 3.8) * 10) / 10;
  const silverSec = Math.round((totalDist / 7.8 + gateCount * 6.5) * 10) / 10;
  const bronzeSec = Math.round((totalDist / 5.6 + gateCount * 10.0) * 10) / 10;
  return { goldSec, silverSec, bronzeSec, totalDist: Math.round(totalDist) };
}

export function resolveTimeTrialMedal(
  elapsedSec: number,
  medals: TimeTrialMedals,
): "gold" | "silver" | "bronze" | "none" {
  if (!Number.isFinite(elapsedSec) || elapsedSec <= 0) return "none";
  if (elapsedSec <= medals.goldSec) return "gold";
  if (elapsedSec <= medals.silverSec) return "silver";
  if (elapsedSec <= medals.bronzeSec) return "bronze";
  return "none";
}

export interface SyntaxRelayPlate {
  id: string;
  role: "subjekt" | "hilfsverb" | "partizip" | string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface SyntaxRelayActor {
  x: number;
  y: number;
  z: number;
}

export interface SyntaxRelayState {
  occupiedIds: string[];
  unlockedIds: string[];
  activeCount: number;
  totalCount: number;
  progressRatio: number;
  completed: boolean;
}

/**
 * Evaluates parallel-lane collaborative Syntax Relay plates (Subjekt / Hilfsverb / Partizip II).
 * In solo play, passing `activatedIds` allows sequential unlocking; in multi-runner play,
 * multiple actors can hold distinct role plates simultaneously.
 */
export function evaluateSyntaxRelayState(
  plates: readonly SyntaxRelayPlate[],
  actors: readonly SyntaxRelayActor[],
  activatedIds?: ReadonlySet<string>,
): SyntaxRelayState {
  const occupiedIds: string[] = [];
  const unlockedSet = new Set<string>(activatedIds || []);
  for (const plate of plates) {
    const r = Math.max(0.8, plate.radius || 2.2);
    const isOccupied = actors.some(
      (a) =>
        Math.hypot(a.x - plate.x, a.z - plate.z) <= r &&
        Math.abs(a.y - plate.y) <= 2.4,
    );
    if (isOccupied) {
      occupiedIds.push(plate.id);
      unlockedSet.add(plate.id);
    }
  }
  const unlockedIds = Array.from(unlockedSet);
  const totalCount = plates.length;
  const activeCount = plates.filter((p) => unlockedSet.has(p.id)).length;
  return {
    occupiedIds,
    unlockedIds,
    activeCount,
    totalCount,
    progressRatio: totalCount > 0 ? activeCount / totalCount : 1,
    completed: totalCount > 0 && activeCount >= totalCount,
  };
}
