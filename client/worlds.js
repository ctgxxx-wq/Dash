// Data-driven Worlds Registry & Progression Helpers for GeminIsland Dash.
// Pure ES module (no DOM / Three.js imports) so both Vite client and Node tests can import it directly.

export const WORLD_PROGRESS_STORAGE_KEY = "geminisland_worlds_progress_v1";

/**
 * @typedef {Object} WorldBossConfig
 * @property {string} id
 * @property {string} nameKey
 * @property {"roller_golem" | "charger_beetle" | "hopper_slime" | "patrol_bot"} enemyKind
 * @property {number} speed
 * @property {number} radius
 * @property {number} height
 * @property {number} knockForce
 * @property {number} scale
 */

/**
 * @typedef {Object} WorldLevelConfig
 * @property {string} id
 * @property {number} index
 * @property {string} nameKey
 * @property {number} grammarLevel
 * @property {number} length
 * @property {number} checkpoints
 * @property {number} difficulty
 * @property {WorldBossConfig | null} boss
 */

/**
 * @typedef {Object} WorldDefinition
 * @property {string} id
 * @property {string} nameKey
 * @property {string} descKey
 * @property {{ trackMain: string, trackTrim: string, trackAlt: string, hazardColor: string, accentColor: string }} palette
 * @property {string[]} obstacleSet
 * @property {{ skyTop: string, skyHorizon: string, fogColor: string, waterColor: string, fogNear: number, fogFar: number }} environment
 * @property {string} musicSlot
 * @property {WorldLevelConfig[]} levels
 */

/** @type {WorldDefinition[]} */
export const WORLDS = [
  {
    id: "jungle",
    nameKey: "world_jungle_name",
    descKey: "world_jungle_desc",
    palette: {
      trackMain: "#3da14c",
      trackTrim: "#e8d29c",
      trackAlt: "#226e45",
      hazardColor: "#ea580c",
      accentColor: "#facc15",
    },
    obstacleSet: ["spinner", "pendulum", "moving", "ramp", "bumper", "jumppad", "balance_beam"],
    environment: {
      skyTop: "#2f9be8",
      skyHorizon: "#ccf5d8",
      fogColor: "#a8e6bc",
      waterColor: "#0e8a7f",
      fogNear: 74,
      fogFar: 320,
    },
    musicSlot: "jungle_percussion",
    levels: [
      {
        id: "jungle-1",
        index: 1,
        nameKey: "world_jungle_lvl1",
        grammarLevel: 1,
        length: 285,
        checkpoints: 3,
        difficulty: 1,
        boss: null,
      },
      {
        id: "jungle-2",
        index: 2,
        nameKey: "world_jungle_lvl2",
        grammarLevel: 2,
        length: 340,
        checkpoints: 4,
        difficulty: 2,
        boss: null,
      },
      {
        id: "jungle-3",
        index: 3,
        nameKey: "world_jungle_lvl3",
        grammarLevel: 3,
        length: 385,
        checkpoints: 5,
        difficulty: 3,
        boss: {
          id: "boss_jungle_totem",
          nameKey: "world_jungle_boss",
          enemyKind: "hopper_slime",
          speed: 5.0,
          radius: 1.5,
          height: 2.45,
          knockForce: 16,
          scale: 1.78,
        },
      },
    ],
  },
  {
    id: "ice_cave",
    nameKey: "world_ice_cave_name",
    descKey: "world_ice_cave_desc",
    palette: {
      trackMain: "#67b7e8",
      trackTrim: "#ecfeff",
      trackAlt: "#3b82c4",
      hazardColor: "#38bdf8",
      accentColor: "#a5f3fc",
    },
    obstacleSet: ["ice", "seesaw", "pendulum", "spinner", "balance_beam"],
    environment: {
      skyTop: "#153257",
      skyHorizon: "#8bd0f5",
      fogColor: "#9ee2ff",
      waterColor: "#1a5c8a",
      fogNear: 42,
      fogFar: 225,
    },
    musicSlot: "ice_chimes",
    levels: [
      {
        id: "ice_cave-1",
        index: 1,
        nameKey: "world_ice_cave_lvl1",
        grammarLevel: 2,
        length: 300,
        checkpoints: 3,
        difficulty: 3,
        boss: null,
      },
      {
        id: "ice_cave-2",
        index: 2,
        nameKey: "world_ice_cave_lvl2",
        grammarLevel: 4,
        length: 345,
        checkpoints: 4,
        difficulty: 4,
        boss: null,
      },
      {
        id: "ice_cave-3",
        index: 3,
        nameKey: "world_ice_cave_lvl3",
        grammarLevel: 5,
        length: 385,
        checkpoints: 5,
        difficulty: 5,
        boss: {
          id: "boss_ice_golem",
          nameKey: "world_ice_cave_boss",
          enemyKind: "roller_golem",
          speed: 5.4,
          radius: 1.55,
          height: 2.6,
          knockForce: 17,
          scale: 1.75,
        },
      },
    ],
  },
  {
    id: "lava_volcano",
    nameKey: "world_lava_volcano_name",
    descKey: "world_lava_volcano_desc",
    palette: {
      trackMain: "#4b3838",
      trackTrim: "#fb923c",
      trackAlt: "#7c2d12",
      hazardColor: "#ef4444",
      accentColor: "#fde047",
    },
    obstacleSet: ["spike_trap", "laser_trap", "crumbling", "hex", "conveyor"],
    environment: {
      skyTop: "#2b0c12",
      skyHorizon: "#ea6830",
      fogColor: "#c44b2d",
      waterColor: "#d93b18",
      fogNear: 38,
      fogFar: 215,
    },
    musicSlot: "lava_bass",
    levels: [
      {
        id: "lava_volcano-1",
        index: 1,
        nameKey: "world_lava_volcano_lvl1",
        grammarLevel: 4,
        length: 325,
        checkpoints: 4,
        difficulty: 4,
        boss: null,
      },
      {
        id: "lava_volcano-2",
        index: 2,
        nameKey: "world_lava_volcano_lvl2",
        grammarLevel: 6,
        length: 375,
        checkpoints: 5,
        difficulty: 6,
        boss: null,
      },
      {
        id: "lava_volcano-3",
        index: 3,
        nameKey: "world_lava_volcano_lvl3",
        grammarLevel: 7,
        length: 420,
        checkpoints: 5,
        difficulty: 7,
        boss: {
          id: "boss_lava_beetle",
          nameKey: "world_lava_volcano_boss",
          enemyKind: "charger_beetle",
          speed: 6.2,
          radius: 1.55,
          height: 2.5,
          knockForce: 19,
          scale: 1.8,
        },
      },
    ],
  },
  {
    id: "ruins",
    nameKey: "world_ruins_name",
    descKey: "world_ruins_desc",
    palette: {
      trackMain: "#c4a76e",
      trackTrim: "#fef3c7",
      trackAlt: "#7c6a4a",
      hazardColor: "#d97706",
      accentColor: "#34d399",
    },
    obstacleSet: ["balance_beam", "choke", "piston", "bumper", "laser_trap"],
    environment: {
      skyTop: "#40316e",
      skyHorizon: "#f2c68f",
      fogColor: "#dec194",
      waterColor: "#1d7a72",
      fogNear: 50,
      fogFar: 255,
    },
    musicSlot: "ruins_mystic",
    levels: [
      {
        id: "ruins-1",
        index: 1,
        nameKey: "world_ruins_lvl1",
        grammarLevel: 5,
        length: 340,
        checkpoints: 4,
        difficulty: 5,
        boss: null,
      },
      {
        id: "ruins-2",
        index: 2,
        nameKey: "world_ruins_lvl2",
        grammarLevel: 6,
        length: 390,
        checkpoints: 5,
        difficulty: 6,
        boss: null,
      },
      {
        id: "ruins-3",
        index: 3,
        nameKey: "world_ruins_lvl3",
        grammarLevel: 7,
        length: 440,
        checkpoints: 6,
        difficulty: 7,
        boss: {
          id: "boss_ruins_guardian",
          nameKey: "world_ruins_boss",
          enemyKind: "patrol_bot",
          speed: 6.4,
          radius: 1.6,
          height: 2.75,
          knockForce: 20,
          scale: 1.85,
        },
      },
    ],
  },
];

export function getWorlds() {
  return WORLDS;
}

export function getWorldById(worldId) {
  return WORLDS.find((w) => w.id === worldId) || WORLDS[0];
}

export function getWorldLevel(worldId, levelIndex) {
  const world = getWorldById(worldId);
  const idx = Math.max(1, Math.min(world.levels.length, Math.round(Number(levelIndex) || 1)));
  return world.levels.find((l) => l.index === idx) || world.levels[0];
}

export function getNextWorldLevel(worldId, levelIndex) {
  const wIdx = WORLDS.findIndex((w) => w.id === worldId);
  if (wIdx < 0) return null;
  const world = WORLDS[wIdx];
  const curIdx = Math.max(1, Math.round(Number(levelIndex) || 1));
  if (curIdx < world.levels.length) {
    return { worldId: world.id, levelIndex: curIdx + 1 };
  }
  if (wIdx + 1 < WORLDS.length) {
    return { worldId: WORLDS[wIdx + 1].id, levelIndex: 1 };
  }
  return null;
}

export function makeWorldLevelKey(worldId, levelIndex) {
  return `${worldId}:${Math.max(1, Math.round(Number(levelIndex) || 1))}`;
}

export function createDefaultWorldProgress() {
  const unlockedByWorld = {};
  for (let i = 0; i < WORLDS.length; i++) {
    unlockedByWorld[WORLDS[i].id] = i === 0 ? 1 : 0;
  }
  return {
    unlockedByWorld,
    bestTimes: {},
  };
}

export function sanitizeWorldProgress(raw) {
  const base = createDefaultWorldProgress();
  if (!raw || typeof raw !== "object") return base;
  if (raw.unlockedByWorld && typeof raw.unlockedByWorld === "object") {
    for (let i = 0; i < WORLDS.length; i++) {
      const w = WORLDS[i];
      const n = Number(raw.unlockedByWorld[w.id]);
      if (Number.isFinite(n)) {
        const clamped = Math.max(i === 0 ? 1 : 0, Math.min(w.levels.length, Math.floor(n)));
        base.unlockedByWorld[w.id] = clamped;
      }
    }
  }
  if (raw.bestTimes && typeof raw.bestTimes === "object") {
    for (const [key, val] of Object.entries(raw.bestTimes)) {
      const num = Number(val);
      if (Number.isFinite(num) && num > 0 && num < 86400) {
        base.bestTimes[key] = Number(num.toFixed(2));
      }
    }
  }
  return base;
}

export function loadWorldProgress(storage) {
  try {
    const store = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
    if (!store || typeof store.getItem !== "function") {
      return createDefaultWorldProgress();
    }
    const raw = store.getItem(WORLD_PROGRESS_STORAGE_KEY);
    if (!raw) return createDefaultWorldProgress();
    return sanitizeWorldProgress(JSON.parse(raw));
  } catch {
    return createDefaultWorldProgress();
  }
}

export function saveWorldProgress(storage, progress) {
  const clean = sanitizeWorldProgress(progress);
  try {
    const store = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
    if (store && typeof store.setItem === "function") {
      store.setItem(WORLD_PROGRESS_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // ignore quota / restricted storage errors
  }
  return clean;
}

export function isWorldUnlocked(progress, worldId, debugMode = false) {
  if (debugMode) return true;
  const clean = sanitizeWorldProgress(progress);
  return (clean.unlockedByWorld[worldId] || 0) >= 1;
}

export function isWorldLevelUnlocked(progress, worldId, levelIndex, debugMode = false) {
  if (debugMode) return true;
  const clean = sanitizeWorldProgress(progress);
  const unlocked = clean.unlockedByWorld[worldId] || 0;
  return unlocked >= Math.max(1, Math.round(Number(levelIndex) || 1));
}

export function getBestTime(progress, worldId, levelIndex) {
  if (!progress || !progress.bestTimes) return null;
  const v = progress.bestTimes[makeWorldLevelKey(worldId, levelIndex)];
  return Number.isFinite(v) && v > 0 ? v : null;
}

/**
 * Records a completed level run.
 * When `isDebugRun` is true, returns the unchanged progress without recording bestTimes or unlocks.
 */
export function recordWorldLevelClear(progress, worldId, levelIndex, elapsedSec, opts = {}) {
  const clean = sanitizeWorldProgress(progress);
  const passed = opts.passed !== false;
  const isDebugRun = Boolean(opts.isDebugRun);

  if (isDebugRun || !passed) {
    return {
      progress: clean,
      updated: false,
      newBestTime: false,
      unlockedNext: null,
    };
  }

  const world = getWorldById(worldId);
  const lvl = getWorldLevel(world.id, levelIndex);
  const key = makeWorldLevelKey(world.id, lvl.index);
  const cleanTime = Number(Number(elapsedSec || 0).toFixed(2));

  let updated = false;
  let newBestTime = false;
  if (Number.isFinite(cleanTime) && cleanTime > 0) {
    const prev = clean.bestTimes[key];
    if (!Number.isFinite(prev) || cleanTime < prev) {
      clean.bestTimes[key] = cleanTime;
      updated = true;
      newBestTime = true;
    }
  }

  let unlockedNext = null;
  const next = getNextWorldLevel(world.id, lvl.index);
  if (next) {
    const prevUnlocked = clean.unlockedByWorld[next.worldId] || 0;
    if (prevUnlocked < next.levelIndex) {
      clean.unlockedByWorld[next.worldId] = next.levelIndex;
      updated = true;
      unlockedNext = next;
    }
  }

  return {
    progress: clean,
    updated,
    newBestTime,
    unlockedNext,
  };
}

/**
 * Client-side only password verification for Developer / Debug Mode.
 * Never persisted anywhere in storage.
 */
export function verifyDebugPassword(input) {
  return String(input ?? "") === "hackerman";
}

export const UNLOCKED_SKINS_STORAGE_KEY = "geminisland_unlocked_skins_v1";
export const SETSNA_SUPERMOTO_SKIN_ID = "setsna_supermoto";

/**
 * Checks a developer/secret unlock code for bonus character skins.
 * Returns the skin id if recognized, otherwise null.
 */
export function verifySkinUnlockCode(input) {
  const code = String(input ?? "").trim().toLowerCase();
  if (code === "setsna") return SETSNA_SUPERMOTO_SKIN_ID;
  return null;
}

export function loadUnlockedSkins(storage) {
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
    if (!store) return [];
    const raw = store.getItem(UNLOCKED_SKINS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((id) => typeof id === "string" && id.trim().length > 0))];
  } catch {
    return [];
  }
}

export function saveUnlockedSkins(storage, skins) {
  const clean = [...new Set((Array.isArray(skins) ? skins : []).filter((id) => typeof id === "string" && id.trim().length > 0))];
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
    if (store) {
      store.setItem(UNLOCKED_SKINS_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage quota errors
  }
  return clean;
}

export function buildWorldCourseOptions(worldOrId, levelOrIndex) {
  const world = typeof worldOrId === "string" ? getWorldById(worldOrId) : worldOrId || WORLDS[0];
  const levelCfg =
    typeof levelOrIndex === "number" ? getWorldLevel(world.id, levelOrIndex) : levelOrIndex || world.levels[0];

  return {
    worldId: world.id,
    worldLevelId: levelCfg.id,
    levelIndex: levelCfg.index,
    musicSlot: world.musicSlot,
    obstacleSet: [...world.obstacleSet],
    length: levelCfg.length,
    checkpoints: levelCfg.checkpoints,
    difficulty: levelCfg.difficulty,
    boss: levelCfg.boss ? { ...levelCfg.boss } : null,
    themeOverride: {
      trackMain: world.palette.trackMain,
      trackTrim: world.palette.trackTrim,
      trackAlt: world.palette.trackAlt,
      hazardColor: world.palette.hazardColor,
      accentColor: world.palette.accentColor,
      skyTop: world.environment.skyTop,
      skyHorizon: world.environment.skyHorizon,
      fogColor: world.environment.fogColor,
      waterColor: world.environment.waterColor,
      fogNear: world.environment.fogNear,
      fogFar: world.environment.fogFar,
    },
  };
}
