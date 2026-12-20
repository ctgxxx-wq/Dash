// 3D Voxel Obstacle-Course Runner Engine (Temple Run / Fall Guys / Stumble Guys inspired)
// Built on the GeminIsland chamfered-bevel AO Voxel Engine & articulated Avatar Rig.

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  RemotePlayerManager,
  buildCharacterAvatarRig,
  loadSavedAppearance,
  sanitizeAppearance,
} from "./character_system.js";
import { soundFX } from "./sound_fx.js";
import { t } from "../i18n.js";
import { PALETTE, Vox, buildVoxelMesh } from "./vox.js";
import {
  buildRunnerCourse,
  computeTimeTrialMedals,
  evaluateChoiceWallCollisions,
  evaluateCourseGates,
  evaluateEnemyCollisions,
  evaluateObstacleCollisions,
  evaluateSolidBlockCollisions,
  evaluateSyntaxRelayState,
  evaluateWordSwitchStep,
  findGrabbableVine,
  getActiveClimbZone,
  getCrushingSlabStateAt,
  getDartTrapStateAt,
  getEnemyStateAt,
  getFlameJetStateAt,
  getIcicleTrapStateAt,
  getLaserTrapStateAt,
  getPendulumHammerPos,
  getPistonStateAt,
  getPlatformTransformAt,
  getSeesawAngle,
  getSpikeTrapStateAt,
  getSpinnerAngle,
  getVineTipPositionAt,
  resolveTimeTrialMedal,
  sampleCourseSurfaceAt,
  sampleCourseTrackProgress,
} from "../../src/runner_course.ts";

const PLAYER_RADIUS = 0.42;
const PLAYER_HEIGHT = 1.55;
const BASE_RUN_SPEED = 9.4;
const SPRINT_RUN_SPEED = 14.0;
const BOOST_RUN_SPEED = 15.8;
const JUMP_VELOCITY = 11.9;
const DOUBLE_JUMP_VELOCITY = 11.4;
const GRAVITY = -29.5;
const COYOTE_TIME = 0.11;
const JUMP_BUFFER_TIME = 0.13;
const SLAP_COOLDOWN_SEC = 1.05;
const STAMINA_MAX = 100;
const STAMINA_DRAIN_PER_SEC = 23;
const STAMINA_REGEN_PER_SEC = 13;
const STAMINA_REGEN_DELAY = 0.85;

function wrapAnglePi(a) {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function lerpYawAngle(from, to, alpha) {
  return from + wrapAnglePi(to - from) * alpha;
}

function worldToLocalXZ(wx, wz, cx, cz, yaw) {
  const dx = wx - cx;
  const dz = wz - cz;
  const c = Math.cos(yaw || 0);
  const s = Math.sin(yaw || 0);
  return {
    lx: dx * c - dz * s,
    lz: dx * s + dz * c,
  };
}

function localToWorldXZ(lx, lz, cx, cz, yaw) {
  const c = Math.cos(yaw || 0);
  const s = Math.sin(yaw || 0);
  return {
    wx: cx + lx * c + lz * s,
    wz: cz - lx * s + lz * c,
  };
}

function forwardVec(yaw = 0) {
  const y = yaw || 0;
  return {
    fx: -Math.sin(y),
    fz: -Math.cos(y),
    rx: Math.cos(y),
    rz: -Math.sin(y),
  };
}

function detectSoftwareWebGL() {
  if (typeof document === "undefined") return false;
  let gl = null;
  let loseExt = null;
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 2;
  try {
    gl = c.getContext("webgl2", { failIfMajorPerformanceCaveat: false });
    if (!gl) gl = c.getContext("webgl", { failIfMajorPerformanceCaveat: false });
    if (!gl) return true;
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "")
      : String(gl.getParameter(THREE.VERSION ? gl.RENDERER : 0x1f01) || "");
    loseExt = gl.getExtension("WEBGL_lose_context");
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  } finally {
    try {
      loseExt?.loseContext?.();
    } catch {
      // ignore
    }
  }
}

function createRadialShadowTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0.0, "rgba(14, 24, 18, 0.55)");
  g.addColorStop(0.55, "rgba(14, 24, 18, 0.24)");
  g.addColorStop(1.0, "rgba(14, 24, 18, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBannerTexture(label, subLabel, bgHex = "#161b18", accentHex = "#f4c44e") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext("2d");

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = accentHex;
  ctx.font = "800 32px -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(subLabel, 256, 46);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 50px -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif";
  ctx.fillText(label, 256, 108);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWideSignTexture(mainText, subText, bgHex = "#15201c", accentHex = "#f4c44e") {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext("2d");

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 1004, 236);

  ctx.fillStyle = accentHex;
  ctx.font = "800 36px -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(subText, 512, 62);

  ctx.fillStyle = "#ffffff";
  const safeMain = String(mainText || "");
  const fontSize = safeMain.length > 42 ? 42 : safeMain.length > 30 ? 50 : 58;
  ctx.font = `800 ${fontSize}px -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif`;
  ctx.fillText(safeMain, 512, 160);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPanelWordTexture(wordText, bgHex = "#2563eb", borderHex = "#ffffff") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext("2d");

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 384);

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 18;
  ctx.strokeRect(14, 14, 484, 356);

  ctx.fillStyle = "rgba(15, 22, 18, 0.24)";
  ctx.fillRect(36, 118, 440, 148);

  ctx.fillStyle = "#ffffff";
  const label = String(wordText || "");
  const fontSize = label.length > 14 ? 54 : label.length > 9 ? 68 : 84;
  ctx.font = `900 ${fontSize}px -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 256, 192);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function mulberry32Tex(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function scaleBoxUvs(geo, sx, sy, sz, tileW = 4, tileH = tileW) {
  const uv = geo.attributes.uv;
  if (!uv || uv.count < 24) return geo;
  // BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z (4 verts each)
  const faceScales = [
    [sz / tileW, sy / tileH],
    [sz / tileW, sy / tileH],
    [sx / tileW, sz / tileH],
    [sx / tileW, sz / tileH],
    [sx / tileW, sy / tileH],
    [sx / tileW, sy / tileH],
  ];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = faceScales[f];
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

function configureRepeatingTexture(canvas, isColor, maxAniso) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso || 4));
  tex.userData.ownedByCourse = true;
  return tex;
}

function createBiomeTexturePack(worldId, theme, maxAniso, matFactory) {
  const biome =
    worldId === "ice_cave"
      ? "ice_cave"
      : worldId === "lava_volcano"
        ? "lava_volcano"
        : worldId === "ruins"
          ? "ruins"
          : "jungle"; // Default & Level 1 use lush Crash Bandicoot tropical canyon textures!

  const S = 256;
  const rng = mulberry32Tex(
    biome === "ice_cave" ? 3107 : biome === "lava_volcano" ? 4111 : biome === "ruins" ? 5119 : 2113,
  );

  const pal =
    biome === "ice_cave"
      ? {
          wallBase: "#24476e",
          wallDark: "#142942",
          wallLight: "#5ea8dc",
          mortar: "#0e1d30",
          moss: "#d9f2ff",
          mossDark: "#7dd3fc",
          capBase: "#e5f6ff",
          capShade: "#9bd6f5",
          deckBase: theme.trackMain || "#4d78a6",
          deckAlt: "#6394c4",
          deckSeam: "#284a6e",
          woodBase: "#5a7691",
          woodDark: "#384e63",
          woodLight: "#8ab0cf",
          accentLine: "#7dd3fc",
        }
      : biome === "lava_volcano"
        ? {
            wallBase: "#3b2321",
            wallDark: "#1f1110",
            wallLight: "#61362f",
            mortar: "#ff6a00",
            moss: "#4f251f",
            mossDark: "#241210",
            capBase: "#4d2a24",
            capShade: "#2a1512",
            deckBase: theme.trackMain || "#4a302d",
            deckAlt: "#613f3b",
            deckSeam: "#231210",
            woodBase: "#47322a",
            woodDark: "#261813",
            woodLight: "#6e4b3c",
            accentLine: "#fb923c",
          }
        : biome === "ruins"
          ? {
              wallBase: "#a88b5a",
              wallDark: "#755e39",
              wallLight: "#d4ba85",
              mortar: "#4f3e24",
              moss: "#5c8c49",
              mossDark: "#365c29",
              capBase: "#d6be89",
              capShade: "#9e814d",
              deckBase: theme.trackMain || "#b89a64",
              deckAlt: "#cbb07c",
              deckSeam: "#6b5431",
              woodBase: "#825c34",
              woodDark: "#54381d",
              woodLight: "#ad7e49",
              accentLine: "#34d399",
            }
          : {
              // Crash Bandicoot N. Sanity Island: rich earthy canyon strata, temple masonry & lush moss
              wallBase: "#8a5a36",
              wallDark: "#5b371e",
              wallLight: "#b88250",
              mortar: "#382112",
              moss: "#4ca640",
              mossDark: "#2c6b26",
              capBase: "#57bd45",
              capShade: "#35802d",
              deckBase: worldId === "jungle" ? "#7e964b" : (theme.trackMain || "#6fb858"),
              deckAlt: worldId === "jungle" ? "#9ab35d" : "#87cc6c",
              deckSeam: "#3e5928",
              woodBase: "#a36d39",
              woodDark: "#69411e",
              woodLight: "#cc9254",
              accentLine: "#f4c44e",
            };

  // 1. Cliff / Temple Masonry Wall (Color + Bump)
  const wCol = document.createElement("canvas");
  wCol.width = S;
  wCol.height = S;
  const wc = wCol.getContext("2d");

  const wBmp = document.createElement("canvas");
  wBmp.width = S;
  wBmp.height = S;
  const wb = wBmp.getContext("2d");

  wc.fillStyle = pal.mortar;
  wc.fillRect(0, 0, S, S);
  wb.fillStyle = "#202020";
  wb.fillRect(0, 0, S, S);

  const rows = 4;
  const rowH = S / rows;
  for (let r = 0; r < rows; r++) {
    const cols = r % 2 === 0 ? 4 : 3;
    const colW = S / cols;
    const offset = r % 2 === 0 ? 0 : colW * 0.45;
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      const pad = biome === "lava_volcano" ? 4 : 3;
      const bw = colW - pad * 2;
      const bh = rowH - pad * 2;
      const shadeRoll = rng();

      // Base block gradient for strong chiseled relief
      const g = wc.createLinearGradient(bx, by, bx, by + rowH);
      if (shadeRoll < 0.3) {
        g.addColorStop(0, pal.wallLight);
        g.addColorStop(1, pal.wallBase);
      } else if (shadeRoll < 0.72) {
        g.addColorStop(0, pal.wallBase);
        g.addColorStop(1, pal.wallDark);
      } else {
        g.addColorStop(0, pal.wallLight);
        g.addColorStop(0.55, pal.wallBase);
        g.addColorStop(1, pal.wallDark);
      }
      wc.fillStyle = g;
      wc.fillRect(bx + pad, by + pad, bw, bh);

      // Highlight bevel top edge + dark shadow bottom edge
      wc.fillStyle = "rgba(255,255,255,0.12)";
      wc.fillRect(bx + pad, by + pad, bw, 4);
      wc.fillStyle = "rgba(0,0,0,0.22)";
      wc.fillRect(bx + pad, by + pad + bh - 5, bw, 5);

      // Bump height block
      const bVal = Math.round(165 + shadeRoll * 60);
      wb.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      wb.fillRect(bx + pad, by + pad, bw, bh);
      wb.strokeStyle = "rgba(255,255,255,0.28)";
      wb.lineWidth = 2;
      wb.strokeRect(bx + pad + 1, by + pad + 1, bw - 2, bh - 2);

      // Cracks / weathering grain
      for (let d = 0; d < 18; d++) {
        const px = bx + pad + rng() * bw;
        const py = by + pad + rng() * bh;
        const ps = 2 + rng() * 5;
        wc.fillStyle = rng() > 0.5 ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.08)";
        wc.fillRect(px, py, ps, ps * 0.7);
        wb.fillStyle = rng() > 0.5 ? "rgba(0,0,0,0.18)" : "rgba(255,255,255,0.12)";
        wb.fillRect(px, py, ps, ps * 0.7);
      }

      // Subtle carved tribal / ancient rune frieze band on row 1 (classic Crash temple vibe!)
      if (r === 1 && (biome === "jungle" || biome === "ruins")) {
        wc.fillStyle = pal.accentLine;
        wc.globalAlpha = 0.24;
        wc.fillRect(bx + pad + 8, by + rowH * 0.42, bw - 16, 4);
        wc.fillRect(bx + pad + bw * 0.42, by + pad + 10, bw * 0.16, bh - 20);
        wc.globalAlpha = 1;
      }
      // Subtle icy fracture gleam on ice_cave
      if (biome === "ice_cave") {
        wc.strokeStyle = "rgba(235, 250, 255, 0.35)";
        wc.lineWidth = 2;
        wc.beginPath();
        wc.moveTo(bx + pad + rng() * bw * 0.4, by + pad + 6);
        wc.lineTo(bx + pad + bw * (0.5 + rng() * 0.4), by + pad + bh - 8);
        wc.stroke();
      }
    }
  }

  // Mossy rock tufts / glowing magma cracks across seams
  if (biome === "lava_volcano") {
    for (let i = 0; i < 6; i++) {
      wc.fillStyle = "rgba(255, 165, 40, 0.38)";
      wc.fillRect(rng() * S, (i * rowH) - 2, 22 + rng() * 42, 4);
    }
  } else {
    for (let i = 0; i < 16; i++) {
      const mx = rng() * S;
      const my = Math.floor(rng() * rows) * rowH;
      const mw = 14 + rng() * 28;
      const mh = 5 + rng() * 11;
      wc.fillStyle = rng() > 0.4 ? pal.moss : pal.mossDark;
      wc.fillRect(mx, my - 2, mw, mh);
      wc.fillRect(mx + mw * 0.2, my + mh - 3, mw * 0.55, 4 + rng() * 6);
    }
  }

  // 2. Lush Top Ledge / Coping Turf Texture
  const cCol = document.createElement("canvas");
  cCol.width = S;
  cCol.height = S;
  const cc = cCol.getContext("2d");
  cc.fillStyle = pal.capBase;
  cc.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const w = 4 + rng() * 14;
    const h = 4 + rng() * 12;
    cc.fillStyle = rng() > 0.48 ? pal.capShade : "rgba(255,255,255,0.14)";
    cc.fillRect(x, y, w, h);
  }
  // Subtle grassy/stone edge shadow frame
  cc.strokeStyle = pal.capShade;
  cc.lineWidth = 6;
  cc.strokeRect(3, 3, S - 6, S - 6);

  // 3. Running Deck / Stone Paver Path Texture (Color + Bump)
  const dCol = document.createElement("canvas");
  dCol.width = S;
  dCol.height = S;
  const dc = dCol.getContext("2d");
  const dBmp = document.createElement("canvas");
  dBmp.width = S;
  dBmp.height = S;
  const db = dBmp.getContext("2d");

  dc.fillStyle = pal.deckSeam;
  dc.fillRect(0, 0, S, S);
  db.fillStyle = "#303030";
  db.fillRect(0, 0, S, S);

  const pRows = 4;
  const pCols = 4;
  const prH = S / pRows;
  const prW = S / pCols;
  for (let r = 0; r < pRows; r++) {
    const shift = r % 2 === 0 ? 0 : prW * 0.5;
    for (let c = -1; c <= pCols; c++) {
      const px = c * prW + shift;
      const py = r * prH;
      const mix = rng();
      dc.fillStyle = mix > 0.5 ? pal.deckBase : pal.deckAlt;
      dc.fillRect(px + 2, py + 2, prW - 4, prH - 4);
      dc.fillStyle = "rgba(255,255,255,0.1)";
      dc.fillRect(px + 2, py + 2, prW - 4, 3);
      dc.fillStyle = "rgba(0,0,0,0.12)";
      dc.fillRect(px + 2, py + prH - 5, prW - 4, 3);

      const bv = Math.round(180 + mix * 45);
      db.fillStyle = `rgb(${bv},${bv},${bv})`;
      db.fillRect(px + 2, py + 2, prW - 4, prH - 4);
      for (let g = 0; g < 10; g++) {
        const sx = px + 4 + rng() * (prW - 8);
        const sy = py + 4 + rng() * (prH - 8);
        dc.fillStyle = rng() > 0.5 ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.08)";
        dc.fillRect(sx, sy, 3 + rng() * 5, 3 + rng() * 4);
      }
    }
  }

  // 4. Wood / Bamboo Palisade Texture (Color + Bump)
  const wdCol = document.createElement("canvas");
  wdCol.width = S;
  wdCol.height = S;
  const wdc = wdCol.getContext("2d");
  const wdBmp = document.createElement("canvas");
  wdBmp.width = S;
  wdBmp.height = S;
  const wdb = wdBmp.getContext("2d");

  const slats = 8;
  const slatW = S / slats;
  for (let s = 0; s < slats; s++) {
    const sx = s * slatW;
    const g = wdc.createLinearGradient(sx, 0, sx + slatW, 0);
    g.addColorStop(0, pal.woodDark);
    g.addColorStop(0.42, pal.woodLight);
    g.addColorStop(0.85, pal.woodBase);
    g.addColorStop(1, pal.woodDark);
    wdc.fillStyle = g;
    wdc.fillRect(sx + 1, 0, slatW - 2, S);

    // Horizontal bamboo/timber node rings
    const ringY = (s % 2 === 0 ? 78 : 134) + rng() * 24;
    wdc.fillStyle = pal.woodDark;
    wdc.fillRect(sx, ringY, slatW, 4);
    wdc.fillRect(sx, (ringY + 128) % S, slatW, 4);

    // Wood grain lines
    for (let k = 0; k < 10; k++) {
      wdc.fillStyle = rng() > 0.5 ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.07)";
      wdc.fillRect(sx + 3 + rng() * (slatW - 6), 0, 2, S);
    }

    const bg = wdb.createLinearGradient(sx, 0, sx + slatW, 0);
    bg.addColorStop(0, "#303030");
    bg.addColorStop(0.5, "#e0e0e0");
    bg.addColorStop(1, "#303030");
    wdb.fillStyle = bg;
    wdb.fillRect(sx, 0, slatW, S);
  }
  // Rope lashings across posts
  for (const ry of [56, 200]) {
    wdc.fillStyle = "#c9a66b";
    wdc.fillRect(0, ry, S, 12);
    wdc.fillStyle = "#7a5b2b";
    for (let rx = 0; rx < S; rx += 16) {
      wdc.fillRect(rx, ry, 4, 12);
    }
    wdb.fillStyle = "#ffffff";
    wdb.fillRect(0, ry, S, 12);
  }

  const wallMap = configureRepeatingTexture(wCol, true, maxAniso);
  const wallBump = configureRepeatingTexture(wBmp, false, maxAniso);
  const capMap = configureRepeatingTexture(cCol, true, maxAniso);
  const deckMap = configureRepeatingTexture(dCol, true, maxAniso);
  const deckBump = configureRepeatingTexture(dBmp, false, maxAniso);
  const woodMap = configureRepeatingTexture(wdCol, true, maxAniso);
  const woodBump = configureRepeatingTexture(wdBmp, false, maxAniso);

  const wallMat = matFactory({
    map: wallMap,
    bumpMap: wallBump,
    bumpScale: 0.22,
    roughness: biome === "ice_cave" ? 0.38 : 0.88,
    metalness: biome === "ice_cave" ? 0.14 : 0.04,
  });
  const curbMat = matFactory({
    map: wallMap,
    bumpMap: wallBump,
    bumpScale: 0.14,
    color: biome === "ice_cave" ? "#e0f2fe" : biome === "lava_volcano" ? "#c29285" : "#e6d8c3",
    roughness: biome === "ice_cave" ? 0.32 : 0.78,
    metalness: 0.06,
  });
  const capMat = matFactory({
    map: capMap,
    roughness: biome === "ice_cave" ? 0.28 : 0.86,
    metalness: biome === "ice_cave" ? 0.16 : 0.02,
  });
  const deckMat = matFactory({
    map: deckMap,
    bumpMap: deckBump,
    bumpScale: 0.09,
    roughness: biome === "ice_cave" ? 0.22 : 0.78,
    metalness: biome === "ice_cave" ? 0.12 : 0.03,
  });
  const woodMat = matFactory({
    map: woodMap,
    bumpMap: woodBump,
    bumpScale: 0.18,
    roughness: 0.82,
    metalness: 0.04,
  });

  return {
    biome,
    pal,
    wallMat,
    curbMat,
    capMat,
    deckMat,
    woodMat,
    textures: [wallMap, wallBump, capMap, deckMap, deckBump, woodMap, woodBump],
  };
}

function disposeGroupResources(group) {
  const disposedTex = new Set();
  group.traverse((obj) => {
    if (obj.geometry) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m.userData?.ownedByCourse) {
          for (const key of ["map", "bumpMap", "roughnessMap", "normalMap"]) {
            const tex = m[key];
            if (tex && tex.userData?.ownedByCourse && !disposedTex.has(tex)) {
              disposedTex.add(tex);
              tex.dispose();
            }
          }
          m.dispose();
        }
      }
    }
  });
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
}

export function createRunnerEngine(canvas, callbacks = {}) {
  const isSoftwareGl = detectSoftwareWebGL();
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isSoftwareGl,
    powerPreference: isSoftwareGl ? "low-power" : "high-performance",
    stencil: false,
  });
  const isTouchDevice =
    typeof window !== "undefined" &&
    (Boolean(window.matchMedia?.("(pointer: coarse)")?.matches) ||
      Boolean(window.matchMedia?.("(any-pointer: coarse)")?.matches) ||
      (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0));
  const maxDpr = isSoftwareGl ? 1 : isTouchDevice ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  let ecoShadowsEnabled = isTouchDevice;
  renderer.shadowMap.enabled = !isSoftwareGl;
  if (!isSoftwareGl) {
    renderer.shadowMap.type = ecoShadowsEnabled ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / Math.max(1, window.innerHeight), 0.25, 420);

  // Environment IBL for crisp PBR voxel & gold highlights
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
  const envTex = envRenderTarget.texture;
  scene.environment = envTex;

  // Lighting: Sun key light + cool sky/ground hemi + bright rim
  const hemiLight = new THREE.HemisphereLight(0xdff3ff, 0x7cb868, 0.72);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff4dd, 2.35);
  sunLight.position.set(24, 42, 22);
  if (!isSoftwareGl) {
    sunLight.castShadow = true;
    const shadowSize = ecoShadowsEnabled ? 512 : 1024;
    sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    sunLight.shadow.camera.near = 4;
    sunLight.shadow.camera.far = 110;
    sunLight.shadow.camera.left = -22;
    sunLight.shadow.camera.right = 22;
    sunLight.shadow.camera.top = 22;
    sunLight.shadow.camera.bottom = -22;
    sunLight.shadow.bias = -0.0006;
  }
  scene.add(sunLight);
  scene.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight(0x8ecaff, 0.58);
  rimLight.position.set(-22, 18, -28);
  scene.add(rimLight);

  // Gradient Sky Dome
  const skyGeo = new THREE.SphereGeometry(240, 16, 12);
  const skyUniforms = {
    uTopColor: { value: new THREE.Color("#6db3f2") },
    uHorizonColor: { value: new THREE.Color("#cce9fb") },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(normalize(vWorldDir).y * 1.45, 0.0, 1.0);
        gl_FragColor = vec4(mix(uHorizonColor, uTopColor, pow(h, 0.68)), 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Sparkling Ocean / Lagoon Plane below track
  const waterGeo = new THREE.PlaneGeometry(520, 620, 4, 4);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#4fa8de"),
    roughness: 0.24,
    metalness: 0.14,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, -10.8, -100);
  waterMesh.receiveShadow = !isSoftwareGl;
  scene.add(waterMesh);

  // Local Player Rig & Ground Contact Shadow Disc
  let localAppearance = loadSavedAppearance();
  const localRig = buildCharacterAvatarRig(localAppearance, {
    isLocalPlayer: true,
    scale: 0.145,
    castShadow: !isSoftwareGl,
  });
  scene.add(localRig.root);

  // Translucent cyan Aegis Bubble Shield attached to player rig (absorbs 1 hazard hit)
  const shieldAuraGroup = new THREE.Group();
  const shieldShellMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#67e8f9"),
    emissive: new THREE.Color("#06b6d4"),
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0.28,
    roughness: 0.12,
    metalness: 0.1,
    depthWrite: false,
  });
  const shieldSphere = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 1), shieldShellMat);
  shieldSphere.position.set(0, 0.92, 0);
  const shieldRingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#a5f3fc"),
    emissive: new THREE.Color("#22d3ee"),
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const shieldRing = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.055, 8, 24), shieldRingMat);
  shieldRing.rotation.x = Math.PI * 0.5;
  shieldRing.position.set(0, 0.92, 0);
  shieldAuraGroup.add(shieldSphere, shieldRing);
  shieldAuraGroup.visible = false;
  localRig.root.add(shieldAuraGroup);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: createRadialShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  scene.add(contactShadow);

  // Multiplayer Remote Players
  const remoteMgr = new RemotePlayerManager({ castShadow: !isSoftwareGl });
  scene.add(remoteMgr.group);

  // Pooled InstancedMesh Voxel Particles (zero per-frame allocations)
  const MAX_PARTICLES = 120;
  const particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  const particleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.45,
    metalness: 0.05,
  });
  const particleInst = new THREE.InstancedMesh(particleGeo, particleMat, MAX_PARTICLES);
  particleInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  particleInst.frustumCulled = false;
  scene.add(particleInst);

  // Shared lightweight geometry/material for floating 3-phase boss HP crystal pips & weakpoint shield ring
  const bossPipGeo = new THREE.OctahedronGeometry(0.24, 0);
  const bossPipMat = new THREE.MeshStandardMaterial({
    color: "#fbbf24",
    emissive: "#f59e0b",
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.4,
  });
  const bossShieldGeo = new THREE.TorusGeometry(1.75, 0.085, 8, 24);
  const bossShieldMat = new THREE.MeshBasicMaterial({
    color: "#fbbf24",
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  // Shared template geometry/material for InstancedMesh stars (cuts 100+ draw calls to 1 on iPad Safari!)
  const starTemplateVox = new Vox(606);
  starTemplateVox.box(-1, -2, -1, 2, 3, 2, "gold", 0.45);
  starTemplateVox.box(-2, -1, -1, 3, 2, 2, "gold", 0.45);
  starTemplateVox.put(0, 3, 0, "amber", 0.6);
  starTemplateVox.put(0, -3, 0, "amber", 0.6);
  starTemplateVox.put(-3, 0, 0, "amber", 0.6);
  starTemplateVox.put(3, 0, 0, "amber", 0.6);
  const starTemplateMesh = buildVoxelMesh(starTemplateVox, {
    scale: 0.19,
    castShadow: false,
    receiveShadow: false,
  });
  const starTemplateGeo = starTemplateMesh.geometry;
  const starTemplateMat = starTemplateMesh.material;
  let starInst = null;
  const starDummy = new THREE.Object3D();

  // Lightweight translucent silhouette for personal-best ghost runner replay
  const ghostGeo = new THREE.CapsuleGeometry(0.38, 0.72, 6, 12);
  const ghostMat = new THREE.MeshBasicMaterial({
    color: "#38bdf8",
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const ghostMesh = new THREE.Mesh(ghostGeo, ghostMat);
  ghostMesh.visible = false;
  scene.add(ghostMesh);

  let currentMedals = { goldSec: 90, silverSec: 130, bronzeSec: 190, totalDist: 360 };
  let ghostRecording = [];
  let ghostRecordAccum = 0;
  let ghostPlayback = null;
  let ghostPlaybackSec = Infinity;
  let platformNodeMap = new Map();
  let semanticGateEffects = new Map();

  const particles = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    life: 0.5,
    scale: 1,
    color: new THREE.Color("#ffffff"),
  }));
  let particleCursor = 0;
  const pDummy = new THREE.Object3D();

  // Initialize hidden particle instances
  for (let i = 0; i < MAX_PARTICLES; i++) {
    pDummy.scale.setScalar(0);
    pDummy.updateMatrix();
    particleInst.setMatrixAt(i, pDummy.matrix);
    particleInst.setColorAt(i, particles[i].color);
  }
  particleInst.instanceMatrix.needsUpdate = true;
  if (particleInst.instanceColor) particleInst.instanceColor.needsUpdate = true;

  function spawnParticleBurst(x, y, z, count, hexColor, speed = 5.5, life = 0.55, scale = 1.0) {
    const col = new THREE.Color(hexColor);
    for (let i = 0; i < count; i++) {
      const p = particles[particleCursor];
      particleCursor = (particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.45;
      p.y = y + Math.random() * 0.35;
      p.z = z + (Math.random() - 0.5) * 0.45;
      const a = Math.random() * Math.PI * 2;
      const horiz = (0.35 + Math.random() * 0.85) * speed;
      p.vx = Math.cos(a) * horiz;
      p.vy = (0.4 + Math.random() * 0.9) * speed;
      p.vz = Math.sin(a) * horiz;
      p.age = 0;
      p.life = life * (0.75 + Math.random() * 0.5);
      p.scale = scale * (0.75 + Math.random() * 0.55);
      p.color.copy(col);
      particleInst.setColorAt(particleCursor === 0 ? MAX_PARTICLES - 1 : particleCursor - 1, col);
    }
    if (particleInst.instanceColor) particleInst.instanceColor.needsUpdate = true;
  }

  // Course Scene Container & Dynamic References
  const courseGroup = new THREE.Group();
  scene.add(courseGroup);

  let currentCourse = null;
  let movingPlatformMeshes = [];
  let crumblingPlatformNodes = [];
  let seesawPlatformMeshes = [];
  let conveyorPlatformMeshes = [];
  let bridgeSegmentNodes = [];
  let collapsedPlatformIds = new Set();
  let activatedCheckpointIds = new Set();
  let spinnerObjects = [];
  let pendulumObjects = [];
  let pistonObjects = [];
  let spikeTrapObjects = [];
  let laserTrapObjects = [];
  let dartTrapObjects = [];
  let icicleTrapObjects = [];
  let flameJetObjects = [];
  let crushingSlabObjects = [];
  let bumperObjects = [];
  let enemyNodes = [];
  let defeatedEnemyIds = new Set();
  let starObjects = [];
  let tntCrateNodes = [];
  let vocabOrbNodes = [];
  let gateObjects = [];
  let choiceWallNodes = [];
  let wordSwitchNodes = [];
  let boostPadObjects = [];
  let jumpPadObjects = [];
  let finishLockBarrier = null;
  let finishCrownMesh = null;
  let finishArchSignMat = null;
  let scenicPropBalloons = [];
  let scenicVines = [];
  let vineNodes = [];
  let sigPulseObjects = [];
  let jungleFireflies = null;
  let jungleFireflyData = [];
  const _ffDir = new THREE.Vector3();
  const _ffDummy = new THREE.Object3D();

  // Runtime Game State
  let gameState = "title"; // "title" | "lobby_wait" | "countdown" | "playing" | "question" | "math" | "paused" | "spectating" | "gameover"
  let currentLevel = 1;
  let autoRun = false;
  let mobileSprintHeld = false;
  let slapEnabled = true;
  let courseTime = 0;
  let runElapsedSec = 0;
  let starsCollected = 0;
  let bonusScore = 0;
  let answeredTaskIds = new Set();
  let bridgeStepsByTask = new Map();
  let lockedSwitchPlateIds = new Set();
  let choiceWallMissedTasks = new Set();
  let wordBridgeMissedTasks = new Set();
  let lastSteppedPlateId = null;
  let wordBridgeCooldown = 0;
  let wordBridgeWrongGraceTimer = 0;
  let wordBridgeWrongPlateId = null;
  let reportedApproachKey = "";
  let collectedStarIds = new Set();
  let masteryPendingCount = 0;
  let tntFocusCrateId = null;
  let tntBlastFlight = { active: false, timer: 0, crateId: null };
  let spectatorTargetId = null;

  // Debug Mode Runtime State
  let debugInvulnerable = false;
  let debugSpeedMultiplier = 1.0;
  let debugFreeFly = false;
  let debugShowHitboxes = false;
  let debugFps = 60;
  let lastWorldOptions = null;
  const freeFlyCam = { x: 0, y: 8, z: 12, yaw: 0, pitch: -0.25 };
  const debugHitboxGroup = new THREE.Group();
  scene.add(debugHitboxGroup);
  debugHitboxGroup.visible = false;
  let debugPlayerHitbox = null;
  let debugDynamicHitboxes = [];

  // Checkpoint / Respawn state
  let checkpointPos = { x: 0, y: 0, z: 0, yaw: 0 };

  // Player Physics State
  const player = {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    grounded: true,
    groundY: 0,
    standingPlatformId: null,
    jumpsRemaining: 2,
    flipTimer: 0,
    stamina: STAMINA_MAX,
    staminaRegenDelay: 0,
    staminaOverchargeTimer: 0,
    staminaExhausted: false,
    isSprinting: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    launchLockTimer: 0,
    wallSlideTimer: 0,
    wallTouchNormal: null,
    jumpedFromIce: false,
    boostTimer: 0,
    shieldCharges: 0,
    shieldTimer: 0,
    knockTimer: 0,
    knockdownTimer: 0,
    hitCooldown: 0,
    jumpPadCooldown: 0,
    slapCooldown: 0,
    waveTimer: 0,
    squashY: 1,
    squashXZ: 1,
    vineId: null,
    vineCooldown: 0,
    lastVineId: null,
    lastVineCooldown: 0,
  };

  let hitstopTimer = 0;
  let shakeTrauma = 0;
  let activeGateIndex = null;
  let activeClimbZone = null;
  let reportedClimbZoneId = null;
  let finishReachedSent = false;

  // Input & Camera State
  const keys = new Set();
  let joyX = 0;
  let joyY = 0;
  let jumpHeld = false;
  let camYaw = 0;
  let camOrbitYawOffset = 0;
  let camOrbitPitchOffset = 0;
  let draggingCam = false;
  let camPointerId = null;
  let lastPointerX = 0;
  let lastPointerY = 0;

  // Scratch objects
  const camTargetPos = new THREE.Vector3(0, 5.2, 8.8);
  const camTargetLook = new THREE.Vector3(0, 1.4, -6);
  const camPos = new THREE.Vector3(0, 5.2, 8.8);
  const camLook = new THREE.Vector3(0, 1.4, -6);

  // ---------------- Voxel Course Asset Builders ----------------

  function createOwnedMaterial(params) {
    const mat = new THREE.MeshStandardMaterial(params);
    mat.userData.ownedByCourse = true;
    return mat;
  }

  function buildPlatformNode(p, theme, texPack) {
    const unit = 0.5;
    const vxHalfW = Math.max(2, Math.round((p.width * 0.5) / unit));
    const vxHalfL = Math.max(2, Math.round((p.length * 0.5) / unit));
    const vxH = Math.max(2, Math.round(p.thickness / unit));

    if (p.kind === "ramp") {
      // Smooth sloped prism + textured left/right masonry curb walls matching sampleCourseSurfaceAt
      const grp = new THREE.Group();
      const yStart = p.yStart ?? p.y;
      const yEnd = p.yEnd ?? p.y;
      const halfL = p.length * 0.5;
      const rise = yEnd - yStart;
      const slopeLen = Math.hypot(p.length, rise);
      const slopeAngle = Math.atan2(rise, p.length);

      const deckW = Math.max(1.2, p.width - 0.96);
      const deckL = Math.max(0.8, slopeLen - 0.04);
      const deckGeo = scaleBoxUvs(new THREE.BoxGeometry(deckW, p.thickness, deckL), deckW, p.thickness, deckL, 4.2);
      const deckMat = texPack
        ? texPack.deckMat
        : createOwnedMaterial({ color: theme.trackMain, roughness: 0.72, metalness: 0.05 });
      const deck = new THREE.Mesh(deckGeo, deckMat);
      deck.position.set(0, (yStart + yEnd) * 0.5 - p.thickness * 0.5, 0);
      deck.rotation.x = slopeAngle;
      deck.castShadow = !isSoftwareGl;
      deck.receiveShadow = !isSoftwareGl;
      grp.add(deck);

      const curbL = Math.max(0.8, slopeLen - 0.08);
      const curbGeo = scaleBoxUvs(new THREE.BoxGeometry(0.54, p.thickness + 0.34, curbL), 0.54, p.thickness + 0.34, curbL, 3.6);
      const curbMat = texPack
        ? texPack.curbMat
        : createOwnedMaterial({ color: theme.trackTrim, roughness: 0.6, metalness: 0.08 });
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(curbGeo, curbMat);
        curb.position.set(side * (p.width * 0.5 - 0.23), (yStart + yEnd) * 0.5 - p.thickness * 0.5 + 0.14, 0);
        curb.rotation.x = slopeAngle;
        curb.castShadow = !isSoftwareGl;
        curb.receiveShadow = !isSoftwareGl;
        grp.add(curb);
      }

      // Chevron stripes along ramp
      const stripeMat = createOwnedMaterial({ color: theme.accentColor, roughness: 0.5, metalness: 0.1 });
      const stripeGeo = new THREE.BoxGeometry(p.width * 0.42, 0.06, 0.55);
      for (let i = -2; i <= 2; i++) {
        const zOff = i * (p.length / 6);
        const t = (halfL - zOff) / Math.max(0.01, p.length);
        const sy = yStart + (yEnd - yStart) * t;
        const stripe = new THREE.Mesh(stripeGeo, stripeMat);
        stripe.position.set(0, sy + 0.035, zOff);
        stripe.rotation.x = slopeAngle;
        grp.add(stripe);
      }

      grp.position.set(p.x, 0, p.z);
      grp.rotation.y = p.yaw || 0;
      return grp;
    }

    if (p.kind === "ice") {
      const grp = new THREE.Group();
      grp.position.set(p.x, p.y - 0.004, p.z);
      grp.rotation.y = p.yaw || 0;
      const deckMat = createOwnedMaterial({
        color: new THREE.Color("#9fe7ff"),
        roughness: 0.1,
        metalness: 0.18,
      });
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(1.2, p.width - 0.96), p.thickness, Math.max(0.8, p.length - 0.06)),
        deckMat,
      );
      deck.position.set(0, -p.thickness * 0.5, 0);
      deck.castShadow = !isSoftwareGl;
      deck.receiveShadow = !isSoftwareGl;
      grp.add(deck);

      const frostMat = createOwnedMaterial({
        color: new THREE.Color("#ffffff"),
        roughness: 0.25,
        metalness: 0.05,
        emissive: new THREE.Color("#7dd3fc"),
        emissiveIntensity: 0.25,
      });
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(
          new THREE.BoxGeometry(0.44, p.thickness + 0.18, Math.max(0.8, p.length - 0.08)),
          frostMat,
        );
        curb.position.set(side * (p.width * 0.5 - 0.23), -p.thickness * 0.5 + 0.08, 0);
        grp.add(curb);
      }
      for (let zOff = -p.length * 0.35; zOff <= p.length * 0.35; zOff += 4.2) {
        const gleam = new THREE.Mesh(new THREE.BoxGeometry(p.width * 0.65, 0.04, 0.45), frostMat);
        gleam.position.set(0, 0.025, zOff);
        gleam.rotation.y = 0.25;
        grp.add(gleam);
      }
      return grp;
    }

    if (p.kind === "conveyor") {
      const grp = new THREE.Group();
      grp.position.set(p.x, p.y - 0.004, p.z);
      grp.rotation.y = p.yaw || 0;
      const dirSign = (p.conveyorSpeed || 0) >= 0 ? 1 : -1;

      const baseMat = createOwnedMaterial({ color: "#1e293b", roughness: 0.75, metalness: 0.12 });
      const baseMesh = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(1.2, p.width - 1.0), p.thickness, Math.max(0.8, p.length - 0.06)),
        baseMat,
      );
      baseMesh.position.set(0, -p.thickness * 0.5, 0);
      baseMesh.castShadow = !isSoftwareGl;
      baseMesh.receiveShadow = !isSoftwareGl;
      grp.add(baseMesh);

      const trimColor = dirSign > 0 ? "#22c55e" : "#f97316";
      const railMat = createOwnedMaterial({ color: trimColor, roughness: 0.45, metalness: 0.1 });
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, p.thickness + 0.18, Math.max(0.8, p.length - 0.08)),
          railMat,
        );
        rail.position.set(side * (p.width * 0.5 - 0.24), -p.thickness * 0.5 + 0.08, 0);
        grp.add(rail);
      }

      const chevMat = createOwnedMaterial({
        color: dirSign > 0 ? "#5ef28c" : "#fb923c",
        emissive: new THREE.Color(dirSign > 0 ? "#22c55e" : "#f97316"),
        emissiveIntensity: 0.55,
        roughness: 0.35,
      });
      const chevrons = [];
      const count = 6;
      for (let i = 0; i < count; i++) {
        const barGrp = new THREE.Group();
        const wSpan = p.width * 0.32;
        const leftBar = new THREE.Mesh(new THREE.BoxGeometry(wSpan, 0.08, 0.38), chevMat);
        leftBar.position.set(-wSpan * 0.42, 0.045, dirSign > 0 ? 0.36 : -0.36);
        leftBar.rotation.y = dirSign > 0 ? -0.45 : 0.45;
        const rightBar = new THREE.Mesh(new THREE.BoxGeometry(wSpan, 0.08, 0.38), chevMat);
        rightBar.position.set(wSpan * 0.42, 0.045, dirSign > 0 ? 0.36 : -0.36);
        rightBar.rotation.y = dirSign > 0 ? 0.45 : -0.45;
        barGrp.add(leftBar, rightBar);
        grp.add(barGrp);
        chevrons.push(barGrp);
      }
      conveyorPlatformMeshes.push({ grp, chevrons, platform: p });
      return grp;
    }

    if (p.kind === "seesaw") {
      const grp = new THREE.Group();
      grp.position.set(p.x, p.y, p.z);
      grp.rotation.y = p.yaw || 0;

      const axleMat = createOwnedMaterial({ color: "#1e293b", roughness: 0.45, metalness: 0.35 });
      const isForwardTilt = p.tiltAxis === "forward";
      const axleSpan = isForwardTilt ? p.width + 0.5 : p.length + 0.5;
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, axleSpan, 10), axleMat);
      if (isForwardTilt) {
        axle.rotation.z = Math.PI * 0.5;
      } else {
        axle.rotation.x = Math.PI * 0.5;
      }
      axle.position.set(0, -p.thickness * 0.92, 0);
      axle.matrixAutoUpdate = false;
      axle.updateMatrix();
      grp.add(axle);

      const deckPivot = new THREE.Group();
      const plankMat = createOwnedMaterial({
        color: new THREE.Color("#9fe7ff"),
        roughness: 0.1,
        metalness: 0.16,
      });
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(1.4, p.width - 1.0), p.thickness * 0.64, Math.max(0.8, p.length - 0.06)),
        plankMat,
      );
      plank.position.set(0, -p.thickness * 0.32, 0);
      plank.castShadow = !isSoftwareGl;
      plank.receiveShadow = !isSoftwareGl;
      deckPivot.add(plank);

      const edgeMat = createOwnedMaterial({
        color: new THREE.Color("#e0f2fe"),
        emissive: new THREE.Color("#38bdf8"),
        emissiveIntensity: 0.35,
        roughness: 0.25,
      });
      for (const side of [-1, 1]) {
        const edge = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, p.thickness * 0.78, Math.max(0.8, p.length - 0.08)),
          edgeMat,
        );
        edge.position.set(side * (p.width * 0.5 - 0.24), -p.thickness * 0.32, 0);
        deckPivot.add(edge);
      }
      const midLine = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, Math.max(0.6, p.length - 0.5)), axleMat);
      midLine.position.set(0, 0.03, 0);
      deckPivot.add(midLine);

      for (let zOff = -p.length * 0.32; zOff <= p.length * 0.32; zOff += 3.6) {
        const frost = new THREE.Mesh(new THREE.BoxGeometry(p.width * 0.44, 0.04, 0.36), edgeMat);
        frost.position.set(0, 0.025, zOff);
        deckPivot.add(frost);
      }

      grp.add(deckPivot);
      seesawPlatformMeshes.push({ mesh: deckPivot, platform: p });
      return grp;
    }

    if (p.kind === "hex") {
      const hr = p.hexRadius || p.width * 0.5;
      const hexGeo = new THREE.CylinderGeometry(hr * 0.96, hr * 0.9, p.thickness, 6);
      const hexColors = ["#f43f5e", "#f59e0b", "#06b6d4", "#8b5cf6"];
      const cIdx = Math.abs(Math.round(p.x + p.z)) % hexColors.length;
      const hexMat = createOwnedMaterial({
        color: new THREE.Color(hexColors[cIdx]),
        roughness: 0.42,
        metalness: 0.1,
      });
      const mesh = new THREE.Mesh(hexGeo, hexMat);
      mesh.position.set(p.x, p.y - p.thickness * 0.5, p.z);
      mesh.rotation.y = (p.yaw || 0) + Math.PI / 6;
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = !isSoftwareGl;
      return mesh;
    }

    if (p.kind === "bridge_segment") {
      const segMat = createOwnedMaterial({
        color: new THREE.Color("#22c55e"),
        emissive: new THREE.Color("#16a34a"),
        emissiveIntensity: 0.45,
        roughness: 0.35,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(p.width, p.thickness, p.length), segMat);
      mesh.position.set(p.x, p.y - p.thickness * 0.5, p.z);
      mesh.rotation.y = p.yaw || 0;
      mesh.visible = false;
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = !isSoftwareGl;
      bridgeSegmentNodes.push({
        mesh,
        platform: p,
        taskId: p.taskId || "",
        stepIndex: p.bridgeStepIndex ?? 0,
      });
      return mesh;
    }

    if (p.kind === "balance_beam") {
      const grp = new THREE.Group();
      grp.position.set(p.x, p.y - 0.004, p.z);
      grp.rotation.y = p.yaw || 0;

      const isJungleBeam = currentCourse?.worldId === "jungle";
      const beamLen = Math.max(0.8, p.length - 0.06);
      const beamH = p.thickness * 0.72;
      const beamGeo = scaleBoxUvs(new THREE.BoxGeometry(p.width, beamH, beamLen), p.width, beamH, beamLen, 3.0);
      const beamMat = texPack
        ? texPack.woodMat
        : createOwnedMaterial({
            color: p.colorOverride || (isJungleBeam ? "#8c5b32" : "#d99b4e"),
            roughness: isJungleBeam ? 0.84 : 0.62,
            metalness: isJungleBeam ? 0.04 : 0.12,
          });
      const deck = new THREE.Mesh(beamGeo, beamMat);
      deck.position.set(0, -p.thickness * 0.36, 0);
      deck.castShadow = !isSoftwareGl;
      deck.receiveShadow = !isSoftwareGl;
      grp.add(deck);

      // Steel/mossy underside girder + glowing amber edge stripes for crisp depth perception
      const steelMat = createOwnedMaterial({
        color: isJungleBeam ? "#3a5a38" : "#1e293b",
        roughness: isJungleBeam ? 0.8 : 0.45,
        metalness: isJungleBeam ? 0.06 : 0.48,
      });
      const girder = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.55, p.width * 0.52), p.thickness * 0.48, Math.max(0.8, p.length - 0.16)),
        steelMat,
      );
      girder.position.set(0, -p.thickness * 0.85, 0);
      grp.add(girder);

      const stripeMat = createOwnedMaterial({
        color: isJungleBeam ? "#86efac" : theme.accentColor,
        emissive: new THREE.Color(isJungleBeam ? "#22c55e" : theme.accentColor),
        emissiveIntensity: 0.32,
        roughness: 0.4,
      });
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.08, Math.max(0.8, p.length - 0.12)),
          stripeMat,
        );
        rail.position.set(side * (p.width * 0.5 - 0.08), 0.03, 0);
        grp.add(rail);
      }
      for (const end of [-1, 1]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(p.width + 0.18, 0.22, 0.45), steelMat);
        cap.position.set(0, -0.06, end * (p.length * 0.5 - 0.22));
        grp.add(cap);
      }
      return grp;
    }

    const vox = new Vox(100 + p.id.length * 17);
    const mainCol = p.colorOverride || theme.trackMain;
    const trimCol = theme.trackTrim;
    const altCol = theme.trackAlt;

    // Top deck & underside body
    vox.box(-vxHalfW, -vxH, -vxHalfL, vxHalfW, 0, vxHalfL, mainCol);
    vox.box(-vxHalfW, -vxH, -vxHalfL, vxHalfW, -vxH + 1, vxHalfL, trimCol);

    // Left and right trim rails
    vox.box(-vxHalfW, -1, -vxHalfL, -vxHalfW + 1, 0, vxHalfL, trimCol);
    vox.box(vxHalfW - 1, -1, -vxHalfL, vxHalfW, 0, vxHalfL, trimCol);

    if (p.kind === "finish") {
      // Checkered black/cream victory deck + gold trim border
      for (let x = -vxHalfW + 1; x < vxHalfW - 1; x++) {
        for (let z = -vxHalfL + 1; z < vxHalfL - 1; z++) {
          const isGoldRim =
            x === -vxHalfW + 1 || x === vxHalfW - 2 || z === -vxHalfL + 1 || z === vxHalfL - 2;
          const col = isGoldRim ? "gold" : (x + z) % 2 === 0 ? "charcoal" : "cream";
          vox.put(x, -1, z, col);
        }
      }
    } else if (p.kind === "checkpoint") {
      // Glowing checkpoint pad center stripe
      vox.box(-vxHalfW + 2, -1, -2, vxHalfW - 2, 0, 2, theme.accentColor);
      vox.box(-2, -1, -2, 2, 0, 2, "white", 0.35);
    } else if (p.kind === "moving") {
      // Moving hover platform stripes + bottom thrusters
      vox.box(-vxHalfW + 1, -1, -vxHalfL + 1, vxHalfW - 1, 0, -vxHalfL + 2, theme.accentColor);
      vox.box(-vxHalfW + 1, -1, vxHalfL - 2, vxHalfW - 1, 0, vxHalfL - 1, theme.accentColor);
      vox.box(-2, -vxH - 1, -2, 2, -vxH, 2, "screenCyan", 0.9);
    } else if (p.kind === "crumbling") {
      // Cracked terra-cotta & gold warning tiles so crumbling platforms read clearly at a glance
      for (let x = -vxHalfW + 1; x < vxHalfW - 1; x++) {
        for (let z = -vxHalfL + 1; z < vxHalfL - 1; z++) {
          const isCrack = (x + z * 2) % 3 === 0;
          vox.put(x, -1, z, isCrack ? "#d97724" : "#f6c97a");
        }
      }
      vox.box(-vxHalfW, -vxH, -vxHalfL, vxHalfW, -vxH + 1, vxHalfL, "#8a4218");
    } else {
      // Subtle center lane guide pavers
      for (let z = -vxHalfL + 2; z < vxHalfL - 2; z += 4) {
        vox.box(-1, -1, z, 1, 0, z + 2, altCol);
      }
    }

    const mesh = buildVoxelMesh(vox, {
      scale: unit,
      castShadow: !isSoftwareGl,
      receiveShadow: !isSoftwareGl,
    });
    const actualW = vxHalfW * 2 * unit;
    const actualL = vxHalfL * 2 * unit;
    mesh.scale.set(
      Math.max(0.4, (p.width - 0.04) / Math.max(0.5, actualW)),
      1,
      Math.max(0.4, (p.length - 0.06) / Math.max(0.5, actualL)),
    );
    const yTieBreak = p.id.includes("corner")
      ? -0.016
      : p.kind === "checkpoint"
        ? 0.008
        : -0.006;
    mesh.position.set(p.x, p.y + yTieBreak, p.z);
    mesh.rotation.y = p.yaw || 0;

    // Subtle textured stone/earth trail fascia wrapped over static running decks
    if (texPack && p.kind === "static") {
      const grp = new THREE.Group();
      grp.position.copy(mesh.position);
      grp.rotation.y = mesh.rotation.y;
      mesh.position.set(0, 0, 0);
      mesh.rotation.y = 0;
      grp.add(mesh);

      const overlayW = Math.max(0.8, p.width - 1.0);
      const overlayL = Math.max(0.8, p.length - 0.4);
      const topGeo = scaleBoxUvs(new THREE.BoxGeometry(overlayW, 0.03, overlayL), overlayW, 0.03, overlayL, 4.4);
      const topMat = p.colorOverride
        ? createOwnedMaterial({
            map: texPack.deckMat.map,
            bumpMap: texPack.deckMat.bumpMap,
            bumpScale: 0.08,
            color: new THREE.Color(p.colorOverride),
            roughness: 0.82,
            metalness: 0.03,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          })
        : texPack.deckMat;
      const topPlate = new THREE.Mesh(topGeo, topMat);
      topPlate.position.set(0, 0.008, 0);
      topPlate.receiveShadow = !isSoftwareGl;
      topPlate.matrixAutoUpdate = false;
      topPlate.updateMatrix();
      grp.add(topPlate);

      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();

      // Textured side stone fascia plates along the outer thickness edges of every static platform
      const sideH = Math.max(1.0, p.thickness || 1.5);
      const sideGeo = scaleBoxUvs(new THREE.BoxGeometry(0.14, sideH, Math.max(0.8, p.length - 0.08)), 0.14, sideH, p.length, 3.6);
      for (const side of [-1, 1]) {
        const fascia = new THREE.Mesh(sideGeo, texPack.curbMat);
        fascia.position.set(side * (p.width * 0.5 + 0.02), -sideH * 0.5, 0);
        fascia.receiveShadow = !isSoftwareGl;
        fascia.matrixAutoUpdate = false;
        fascia.updateMatrix();
        grp.add(fascia);
      }
      return grp;
    }
    return mesh;
  }

  function buildEnemyNode(enemy, theme, worldId) {
    const grp = new THREE.Group();
    grp.position.set(enemy.x, enemy.y, enemy.z);

    const biome =
      worldId === "ice_cave"
        ? "ice_cave"
        : worldId === "lava_volcano"
          ? "lava_volcano"
          : worldId === "ruins"
            ? "ruins"
            : "jungle"; // Default & Level 1 use tropical Crash-style jungle animals!

    const bodyPivot = new THREE.Group();
    const seed =
      enemy.kind === "charger_beetle"
        ? 731
        : enemy.kind === "hopper_slime"
          ? 743
          : enemy.kind === "roller_golem"
            ? 757
            : 719;
    const vox = new Vox(seed);

    if (biome === "jungle") {
      if (enemy.kind === "charger_beetle") {
        // Dschungel-Wildschwein (Jungle Warthog): rugged fur, curved tusks, bristled mohawk
        vox.box(-3, 0, -2, -2, 1, -1, "#3b2314");
        vox.box(2, 0, -2, 3, 1, -1, "#3b2314");
        vox.box(-3, 0, 1, -2, 1, 2, "#3b2314");
        vox.box(2, 0, 1, 3, 1, 2, "#3b2314");
        vox.roundedBox(-3, 1, -3, 3, 4, 3, 1.0, "#6d4128");
        vox.box(-1, 4, -2, 1, 5, 2, "#3b2314"); // mohawk bristles
        vox.box(-2, 1, -4, 2, 3, -3, "#8d5b3c"); // snout
        vox.put(-1, 2, -4, "#2d1a0f");
        vox.put(1, 2, -4, "#2d1a0f");
        vox.box(-3, 2, -5, -2, 3, -4, "#fff7dc"); // left ivory tusk
        vox.box(2, 2, -5, 3, 3, -4, "#fff7dc"); // right ivory tusk
        vox.put(-2, 3, -3, "#facc15", 0.9);
        vox.put(2, 3, -3, "#facc15", 0.9);
        vox.put(-3, 4, 0, "#6d4128");
        vox.put(3, 4, 0, "#6d4128");
      } else if (enemy.kind === "hopper_slime") {
        // Giftpfeilfrosch (Tropical Poison-Dart Frog): bright green/gold, bulging eyes, orange toes
        vox.box(-3, 0, -2, -2, 0, 0, "#f97316");
        vox.box(2, 0, -2, 3, 0, 0, "#f97316");
        vox.box(-3, 0, 1, -2, 1, 3, "#f97316");
        vox.box(2, 0, 1, 3, 1, 3, "#f97316");
        vox.roundedBox(-3, 1, -3, 3, 3, 3, 1.0, "#16a34a");
        vox.box(-1, 3, -2, 1, 4, 2, "#facc15", 0.3); // golden dart stripe
        vox.box(-2, 4, -3, -1, 5, -2, "#ffffff"); // big frog eye L
        vox.box(1, 4, -3, 2, 5, -2, "#ffffff"); // big frog eye R
        vox.put(-2, 4, -3, "#141414");
        vox.put(2, 4, -3, "#141414");
        vox.box(-2, 1, -3, 2, 2, -3, "#fef08a"); // cream throat sac
      } else if (enemy.kind === "roller_golem") {
        // Kugel-Gürteltier / Tiki-Rollkugel (Rolling Armadillo / Tiki Ball)
        vox.roundedBox(-3, 1, -3, 3, 7, 3, 1.5, "#9a5b32");
        vox.box(-3, 3, -3, 3, 5, 3, "#d99b52");
        vox.box(-3, 4, -3, 3, 4, 3, "#4d7c0f"); // leafy moss band
        vox.put(-1, 5, -3, "#fef08a", 0.95);
        vox.put(1, 5, -3, "#fef08a", 0.95);
        vox.box(-1, 2, -3, 1, 2, -3, "#ef4444");
        vox.box(-4, 3, 0, -3, 4, 0, "#d97706");
        vox.box(3, 3, 0, 4, 4, 0, "#d97706");
        vox.box(0, 7, 0, 0, 8, 0, "#22c55e");
      } else {
        // Dschungel-Äffchen (Jungle Monkey): warm brown fur, cream face, round ears, curling tail, leaf tuft
        vox.box(-2, 0, -1, -1, 1, 0, "#5c3419");
        vox.box(1, 0, -1, 2, 1, 0, "#5c3419");
        vox.box(-2, 1, -2, 2, 3, 2, "#854d27");
        vox.box(-1, 1, -2, 1, 2, -2, "#f5deb3"); // cream belly
        vox.box(-2, 3, -2, 2, 6, 2, "#854d27"); // head
        vox.box(-3, 4, -1, -3, 5, 0, "#f5deb3"); // left round ear
        vox.box(3, 4, -1, 3, 5, 0, "#f5deb3"); // right round ear
        vox.box(-1, 3, -3, 1, 5, -2, "#f5deb3"); // face mask
        vox.put(-1, 5, -3, "#1a1a1a");
        vox.put(1, 5, -3, "#1a1a1a");
        vox.box(-1, 3, -3, 1, 3, -3, "#7c2d12"); // cheeky grin
        vox.box(0, 2, 2, 0, 5, 3, "#5c3419"); // curling tail
        vox.put(0, 5, 4, "#5c3419");
        vox.box(0, 6, -1, 1, 7, 0, "#4ade80"); // tropical leaf sprout
      }
    } else if (biome === "ice_cave") {
      if (enemy.kind === "charger_beetle") {
        // Eis-Walross / Gletscher-Hauer (Frost Walrus)
        vox.roundedBox(-3, 1, -3, 3, 4, 3, 1.0, "#3b82f6");
        vox.box(-2, 4, -2, 2, 5, 2, "#e0f2fe");
        vox.box(-2, 2, -4, 2, 3, -3, "#93c5fd");
        vox.box(-2, 0, -4, -1, 2, -4, "#ffffff"); // long ice tusk L
        vox.box(1, 0, -4, 2, 2, -4, "#ffffff"); // long ice tusk R
        vox.put(-1, 3, -3, "#0f172a");
        vox.put(1, 3, -3, "#0f172a");
        vox.box(0, 5, -1, 0, 6, 1, "#7dd3fc", 0.55);
      } else if (enemy.kind === "hopper_slime") {
        // Cryo-Schleim (Ice Cube Slime)
        vox.roundedBox(-3, 0, -3, 3, 4, 3, 1.0, "#38bdf8");
        vox.box(-2, 1, -2, 2, 3, 2, "#bae6fd", 0.45);
        vox.put(-2, 4, -1, "#e0f2fe", 0.7);
        vox.put(2, 4, -1, "#e0f2fe", 0.7);
        vox.put(-1, 2, -3, "#0c4a6e");
        vox.put(1, 2, -3, "#0c4a6e");
      } else if (enemy.kind === "roller_golem") {
        // Schneeball-Golem (Rolling Snowball Yeti)
        vox.roundedBox(-3, 1, -3, 3, 7, 3, 1.5, "#e0f2fe");
        vox.box(-3, 3, -3, 3, 5, 3, "#7dd3fc", 0.4);
        vox.put(-1, 5, -3, "#0ea5e9", 0.95);
        vox.put(1, 5, -3, "#0ea5e9", 0.95);
        vox.box(-4, 3, 0, -3, 4, 0, "#38bdf8", 0.5);
        vox.box(3, 3, 0, 4, 4, 0, "#38bdf8", 0.5);
        vox.box(0, 7, 0, 0, 8, 0, "#bae6fd", 0.6);
      } else {
        // Eis-Yeti / Pinguin-Wicht (Frost Yeti)
        vox.box(-2, 0, -2, -1, 1, 0, "#1e3a8a");
        vox.box(1, 0, -2, 2, 1, 0, "#1e3a8a");
        vox.box(-2, 1, -2, 2, 5, 2, "#f1f5f9");
        vox.box(-1, 2, -2, 1, 4, -2, "#93c5fd");
        vox.box(-2, 4, -3, 2, 5, -2, "#1e293b");
        vox.put(-1, 4, -3, "#38bdf8", 0.95);
        vox.put(1, 4, -3, "#38bdf8", 0.95);
        vox.box(-3, 5, 0, -2, 7, 0, "#7dd3fc", 0.4); // ice horns
        vox.box(2, 5, 0, 3, 7, 0, "#7dd3fc", 0.4);
      }
    } else if (biome === "lava_volcano") {
      if (enemy.kind === "charger_beetle") {
        // Vulkan-Nashorn (Lava Rhino)
        vox.roundedBox(-3, 1, -3, 3, 4, 3, 1.0, "#291817");
        vox.box(-2, 4, -2, 2, 5, 2, "#f97316", 0.6);
        vox.box(0, 3, -5, 0, 6, -4, "#facc15", 0.75); // glowing horn
        vox.put(-2, 2, -3, "#ff3d00", 0.95);
        vox.put(2, 2, -3, "#ff3d00", 0.95);
        vox.box(-3, 0, -2, -2, 1, -1, "#1c0e0d");
        vox.box(2, 0, -2, 3, 1, -1, "#1c0e0d");
        vox.box(-3, 0, 1, -2, 1, 2, "#1c0e0d");
        vox.box(2, 0, 1, 3, 1, 2, "#1c0e0d");
      } else if (enemy.kind === "hopper_slime") {
        // Glutschleim (Magma Blob)
        vox.roundedBox(-3, 0, -3, 3, 4, 3, 1.0, "#dc2626");
        vox.box(-2, 1, -2, 2, 3, 2, "#fb923c", 0.75);
        vox.put(-1, 3, -3, "#fef08a", 0.95);
        vox.put(1, 3, -3, "#fef08a", 0.95);
        vox.box(-1, 4, -1, 1, 5, 1, "#facc15", 0.8);
      } else if (enemy.kind === "roller_golem") {
        // Obsidian-Vulkankugel (Obsidian Magma Roller)
        vox.roundedBox(-3, 1, -3, 3, 7, 3, 1.5, "#1f1414");
        vox.box(-3, 3, -3, 3, 5, 3, "#ff6a00", 0.75);
        vox.put(-1, 5, -3, "#fde047", 0.95);
        vox.put(1, 5, -3, "#fde047", 0.95);
        vox.box(0, 7, 0, 0, 8, 0, "#fb923c", 0.8);
        vox.box(-4, 3, 0, -3, 4, 0, "#fb923c", 0.8);
        vox.box(3, 3, 0, 4, 4, 0, "#fb923c", 0.8);
      } else {
        // Magma-Imp (Fire Demon)
        vox.box(-2, 0, -1, -1, 1, 0, "#1c0e0d");
        vox.box(1, 0, -1, 2, 1, 0, "#1c0e0d");
        vox.box(-2, 1, -2, 2, 5, 2, "#7f1d1d");
        vox.box(-1, 2, -2, 1, 3, -2, "#f97316", 0.8);
        vox.box(-2, 3, -3, 2, 4, -2, "#1c0e0d");
        vox.put(-1, 4, -3, "#fde047", 0.95);
        vox.put(1, 4, -3, "#fde047", 0.95);
        vox.box(-2, 5, 0, -1, 7, 0, "#fb923c", 0.6); // demon horn L
        vox.box(1, 5, 0, 2, 7, 0, "#fb923c", 0.6); // demon horn R
      }
    } else {
      // Ruins: ancient golden temple guardians
      if (enemy.kind === "charger_beetle") {
        // Königs-Skarabäus (Golden Scarab)
        vox.roundedBox(-3, 1, -3, 3, 4, 3, 1.0, "#0f766e");
        vox.box(-2, 4, -2, 2, 5, 2, "#facc15", 0.55);
        vox.box(-2, 2, -5, -1, 3, -3, "#d97706"); // mandibles
        vox.box(1, 2, -5, 2, 3, -3, "#d97706");
        vox.put(-1, 3, -3, "#34d399", 0.95);
        vox.put(1, 3, -3, "#34d399", 0.95);
      } else if (enemy.kind === "hopper_slime") {
        // Mumien-Hüpfer (Temple Mummy Hopper)
        vox.roundedBox(-3, 0, -3, 3, 4, 3, 1.0, "#e7d8b1");
        vox.box(-3, 1, -3, 3, 1, 3, "#a89060");
        vox.box(-3, 3, -3, 3, 3, 3, "#a89060");
        vox.put(-1, 2, -3, "#10b981", 0.95);
        vox.put(1, 2, -3, "#10b981", 0.95);
        vox.box(-2, 4, -2, 2, 4, 2, "#d97706");
      } else if (enemy.kind === "roller_golem") {
        // Sandstein-Relikt-Roller (Sandstone Relic Boulder)
        vox.roundedBox(-3, 1, -3, 3, 7, 3, 1.5, "#b5965c");
        vox.box(-3, 3, -3, 3, 5, 3, "#10b981", 0.55);
        vox.put(-1, 5, -3, "#fef08a", 0.95);
        vox.put(1, 5, -3, "#fef08a", 0.95);
        vox.box(0, 7, 0, 0, 8, 0, "gold", 0.6);
        vox.box(-4, 3, 0, -3, 4, 0, "gold", 0.6);
        vox.box(3, 3, 0, 4, 4, 0, "gold", 0.6);
      } else {
        // Anubis-Wächter (Temple Jackal Guardian)
        vox.box(-2, 0, -1, -1, 1, 0, "#5c4a2e");
        vox.box(1, 0, -1, 2, 1, 0, "#5c4a2e");
        vox.box(-2, 1, -2, 2, 5, 2, "#3f3220");
        vox.box(-2, 4, -2, 2, 4, 2, "#facc15", 0.45); // golden collar
        vox.box(-2, 5, -2, 2, 6, 2, "#3f3220");
        vox.box(-2, 6, -1, -1, 8, 0, "#d97706"); // tall jackal ear L
        vox.box(1, 6, -1, 2, 8, 0, "#d97706"); // tall jackal ear R
        vox.put(-1, 5, -3, "#34d399", 0.95);
        vox.put(1, 5, -3, "#34d399", 0.95);
      }
    }

    if (enemy.isBoss) {
      // Golden crown atop the boss guardian so end-of-level bosses stand out immediately
      vox.box(-2, 6, -2, 2, 7, 2, "gold", 0.55);
      vox.put(-2, 8, -2, "gold", 0.75);
      vox.put(0, 8, -2, "#ff4fd8", 0.9);
      vox.put(2, 8, -2, "gold", 0.75);
      vox.put(-2, 8, 2, "gold", 0.75);
      vox.put(2, 8, 2, "gold", 0.75);
    }

    const bossScale = enemy.isBoss ? (enemy.bossScale || 1.72) : 1;
    const mesh = buildVoxelMesh(vox, {
      scale: (enemy.kind === "roller_golem" ? 0.25 : 0.23) * bossScale,
      castShadow: !isSoftwareGl,
      receiveShadow: !isSoftwareGl,
    });
    if (enemy.kind === "roller_golem") {
      mesh.position.y = -0.9 * bossScale;
      bodyPivot.position.y = 0.9 * bossScale;
    }
    bodyPivot.add(mesh);
    grp.add(bodyPivot);

    const isBoss = Boolean(enemy.isBoss);
    const bossMaxHp = isBoss ? Math.max(1, enemy.maxHp || 3) : 1;
    let bossPipGroup = null;
    let bossShieldRing = null;
    const bossPipMeshes = [];
    const unitScale = (enemy.kind === "roller_golem" ? 0.25 : 0.23) * bossScale;
    const bossPipBaseY = Math.max((enemy.height || 2.55) + 1.1, 9.8 * unitScale + 0.55);
    if (isBoss) {
      bossPipGroup = new THREE.Group();
      bossPipGroup.position.set(0, bossPipBaseY, 0);
      const spacing = 0.72;
      for (let i = 0; i < bossMaxHp; i++) {
        const pip = new THREE.Mesh(bossPipGeo, bossPipMat);
        pip.position.set((i - (bossMaxHp - 1) * 0.5) * spacing, 0, 0);
        pip.castShadow = false;
        pip.receiveShadow = false;
        bossPipGroup.add(pip);
        bossPipMeshes.push(pip);
      }
      grp.add(bossPipGroup);
      bossShieldRing = new THREE.Mesh(bossShieldGeo, bossShieldMat);
      bossShieldRing.rotation.x = Math.PI * 0.5;
      bossShieldRing.position.set(0, 1.15 * bossScale, 0);
      grp.add(bossShieldRing);
    }

    return {
      grp,
      bodyPivot,
      enemy,
      defeatedUntil: 0,
      flyTimer: 0,
      flyVx: 0,
      flyVy: 0,
      flyVz: 0,
      isBoss,
      bossHp: bossMaxHp,
      bossMaxHp,
      bossPhase: 1,
      bossHurtCooldown: 0,
      bossDefeated: false,
      bossEngaged: false,
      bossPipGroup,
      bossPipMeshes,
      bossPipBaseY,
      bossShieldRing,
    };
  }

  function syncBossPipVisuals(en) {
    if (!en || !en.isBoss || !en.bossPipGroup) return;
    const alive = !en.bossDefeated && en.bossHp > 0;
    en.bossPipGroup.visible = alive;
    for (let i = 0; i < en.bossPipMeshes.length; i++) {
      en.bossPipMeshes[i].visible = alive && i < en.bossHp;
    }
    if (en.bossShieldRing) {
      en.bossShieldRing.visible = alive;
    }
    if (en.bossPhase === 1) {
      bossPipMat.color.set("#fbbf24");
      bossPipMat.emissive.set("#f59e0b");
      bossShieldMat.color.set("#fbbf24");
    } else if (en.bossPhase === 2) {
      bossPipMat.color.set("#fb923c");
      bossPipMat.emissive.set("#ea580c");
      bossShieldMat.color.set("#fb923c");
    } else {
      bossPipMat.color.set("#fb7185");
      bossPipMat.emissive.set("#e11d48");
      bossShieldMat.color.set("#fb7185");
    }
  }

  function damageBoss(en, worldX, worldY, worldZ) {
    if (!en || !en.isBoss || en.bossDefeated || en.bossHurtCooldown > 0) {
      return { hit: false, defeated: Boolean(en?.bossDefeated), hp: en?.bossHp ?? 0, phase: en?.bossPhase ?? 1 };
    }
    en.bossEngaged = true;
    en.bossHp = Math.max(0, en.bossHp - 1);
    en.bossPhase = Math.min(3, Math.max(1, (en.bossMaxHp - en.bossHp) + 1));
    en.bossHurtCooldown = 0.9;
    syncBossPipVisuals(en);
    if (en.bossHp <= 0) {
      en.bossDefeated = true;
      defeatedEnemyIds.add(en.enemy.id);
      en.defeatedUntil = Infinity;
      bonusScore += 200 + 600;
      shakeTrauma = Math.max(shakeTrauma, 0.72);
      spawnParticleBurst(worldX, worldY + 0.6, worldZ, 34, "#facc15", 10.5, 0.78, 1.35);
      spawnParticleBurst(worldX, worldY + 0.9, worldZ, 24, "#ff4fd8", 9.0, 0.68, 1.2);
    } else {
      bonusScore += 200;
      shakeTrauma = Math.max(shakeTrauma, 0.42);
      spawnParticleBurst(worldX, worldY + 0.4, worldZ, 20, "#facc15", 7.8, 0.52, 1.12);
      spawnParticleBurst(worldX, worldY + 0.5, worldZ, 12, en.bossPhase >= 3 ? "#fb7185" : "#fb923c", 6.6, 0.44, 0.95);
    }
    emitProgressUpdate();
    return { hit: true, defeated: en.bossDefeated, hp: en.bossHp, phase: en.bossPhase };
  }

  function getBossState() {
    const en = enemyNodes.find((n) => n.isBoss);
    if (!en) return null;
    const dist = Math.hypot(player.x - en.enemy.x, player.z - en.enemy.z);
    if (dist <= 45) {
      en.bossEngaged = true;
    }
    if (!en.bossEngaged && !en.bossDefeated) return null;
    const phaseLabel = en.bossPhase >= 3 ? "enraged" : en.bossPhase === 2 ? "biome_attack" : "patrol";
    return {
      active: !en.bossDefeated && (en.bossEngaged || dist <= 45),
      nameKey: en.enemy.bossNameKey || "",
      hp: en.bossHp,
      maxHp: en.bossMaxHp,
      phase: en.bossPhase,
      phaseLabel,
      defeated: en.bossDefeated,
    };
  }

  function buildSpinnerNode(obs, theme) {
    const grp = new THREE.Group();
    grp.position.set(obs.x, obs.y, obs.z);

    // Center stationary hub
    const hubVox = new Vox(202);
    hubVox.cylinderAxis("y", 0, 0, 0, 4, 2.2, "charcoal");
    hubVox.cylinderAxis("y", 0, 0, 4, 6, 1.8, theme.accentColor);
    const hubMesh = buildVoxelMesh(hubVox, {
      scale: 0.25,
      castShadow: !isSoftwareGl,
      receiveShadow: !isSoftwareGl,
    });
    grp.add(hubMesh);

    // Spinning sweeper bar
    const armR = Math.max(1.5, obs.armRadius || 4.0);
    const armHalfCells = Math.round(armR / 0.25);
    const barHalfH = Math.max(1, Math.round((obs.barHeight || 0.65) * 0.5 / 0.25));
    const armVox = new Vox(203);
    armVox.box(-armHalfCells, 1, -1, armHalfCells, 1 + barHalfH * 2, 2, (x) =>
      Math.floor((x + 64) / 2) % 2 === 0 ? theme.hazardColor : "amber",
    );
    // Padded tip caps
    armVox.box(-armHalfCells - 1, 1, -2, -armHalfCells + 1, 2 + barHalfH * 2, 3, "white");
    armVox.box(armHalfCells - 1, 1, -2, armHalfCells + 1, 2 + barHalfH * 2, 3, "white");

    const armPivot = new THREE.Group();
    const armMesh = buildVoxelMesh(armVox, {
      scale: 0.25,
      castShadow: !isSoftwareGl,
      receiveShadow: !isSoftwareGl,
    });
    armPivot.add(armMesh);
    grp.add(armPivot);

    return { grp, armPivot, obs };
  }

  function buildPendulumNode(obs, theme) {
    const grp = new THREE.Group();
    grp.position.set(obs.x, obs.y, obs.z);
    grp.rotation.y = obs.yaw || 0;
    const pivotH = obs.pivotHeight || 6.75;
    const armLen = obs.armLength || 4.9;
    const swingAmp = obs.swingAmp || 0.96;
    const rad = obs.hammerRadius || 1.25;
    const span = Math.max(7.4, armLen * Math.sin(swingAmp) + rad + 1.4);

    // Support gantry frame
    const frameVox = new Vox(303);
    const topCellY = Math.round(pivotH / 0.25);
    const legHalfX = Math.round(span / 0.25);
    frameVox.box(-legHalfX - 1, 0, -1, -legHalfX + 1, topCellY + 2, 2, "slate");
    frameVox.box(legHalfX - 1, 0, -1, legHalfX + 1, topCellY + 2, 2, "slate");
    frameVox.box(-legHalfX - 1, topCellY, -1, legHalfX + 1, topCellY + 2, 2, theme.trackTrim);
    frameVox.box(-2, topCellY - 1, -2, 2, topCellY + 2, 3, "gold");
    const frameMesh = buildVoxelMesh(frameVox, {
      scale: 0.25,
      castShadow: !isSoftwareGl,
      receiveShadow: !isSoftwareGl,
    });
    grp.add(frameMesh);

    // Swinging pivot at (0, pivotH, 0)
    const swingPivot = new THREE.Group();
    swingPivot.position.set(0, pivotH, 0);
    const hammerCells = Math.round(armLen / 0.25);
    const radCells = Math.max(2, Math.round((obs.hammerRadius || 0.9) / 0.25));
    const malVox = new Vox(304);
    malVox.box(-1, -hammerCells, -1, 1, 0, 1, "steelLight");
    malVox.roundedBox(
      -radCells,
      -hammerCells - radCells + 1,
      -radCells,
      radCells,
      -hammerCells + radCells - 1,
      radCells,
      1.2,
      theme.hazardColor,
    );
    malVox.box(-radCells, -hammerCells - 1, -radCells - 1, radCells, -hammerCells + 1, radCells + 1, "gold");
    const malMesh = buildVoxelMesh(malVox, {
      scale: 0.25,
      castShadow: !isSoftwareGl,
      receiveShadow: !isSoftwareGl,
    });
    swingPivot.add(malMesh);
    grp.add(swingPivot);

    return { grp, swingPivot, obs };
  }

  function buildBumperNode(obs, theme) {
    const grp = new THREE.Group();
    grp.position.set(obs.x, obs.y, obs.z);
    const radCells = Math.max(2, Math.round((obs.radius || 1.45) / 0.25));
    const vox = new Vox(404);
    vox.cylinderAxis("y", 0, 0, 0, 2, radCells * 0.85, "charcoal");
    vox.cylinderAxis("y", 0, 0, 2, 5, radCells, theme.hazardColor);
    vox.cylinderAxis("y", 0, 0, 3, 4, radCells + 0.5, "amber", 0.55);
    vox.dome(0, 5, 0, radCells * 0.85, "pink");
    const mesh = buildVoxelMesh(vox, {
      scale: 0.25,
      castShadow: !isSoftwareGl,
      receiveShadow: !isSoftwareGl,
    });
    grp.add(mesh);
    return { grp, obs, popTimer: 0 };
  }

  function buildPistonNode(obs, theme) {
    const grp = new THREE.Group();
    grp.position.set(obs.x, obs.y, obs.z);
    grp.rotation.y = obs.yaw || 0;

    const side = obs.side === 1 ? 1 : -1;
    const restLat = side * (obs.restOffset ?? 7.4);
    const h = obs.height ?? 2.4;

    // Anchor housing pylon at track edge
    const housingMat = createOwnedMaterial({ color: "#1e293b", roughness: 0.5, metalness: 0.25 });
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.5, h + 1.1, (obs.length ?? 3.0) + 0.4), housingMat);
    housing.position.set(restLat + side * 0.55, (h + 1.1) * 0.5, 0);
    housing.castShadow = !isSoftwareGl;
    grp.add(housing);

    // Chrome telescoping rod
    const rodMat = createOwnedMaterial({ color: "#cbd5e1", roughness: 0.25, metalness: 0.65 });
    const rodMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.0, 10), rodMat);
    rodMesh.rotation.z = Math.PI * 0.5;
    rodMesh.position.set(restLat, h * 0.5, 0);
    grp.add(rodMesh);

    // Oversized boxing-glove / bumper wall punch head
    const headGroup = new THREE.Group();
    const punchMat = createOwnedMaterial({
      color: new THREE.Color("#ef4444"),
      emissive: new THREE.Color("#b91c1c"),
      emissiveIntensity: 0.28,
      roughness: 0.38,
    });
    const padMat = createOwnedMaterial({ color: theme.accentColor, roughness: 0.35 });
    const headBox = new THREE.Mesh(new THREE.BoxGeometry(obs.width ?? 2.6, h, obs.length ?? 3.0), punchMat);
    headBox.castShadow = !isSoftwareGl;
    headBox.receiveShadow = !isSoftwareGl;
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.45, h * 0.86, (obs.length ?? 3.0) * 0.9), padMat);
    cuff.position.set(-side * ((obs.width ?? 2.6) * 0.42), 0, 0);
    headGroup.add(headBox, cuff);
    headGroup.position.set(restLat, h * 0.5, 0);
    grp.add(headGroup);

    return { grp, rodMesh, headGroup, obs };
  }

  function buildSpikeTrapNode(obs) {
    const grp = new THREE.Group();
    grp.position.set(obs.x, obs.y + 0.02, obs.z);
    grp.rotation.y = obs.yaw || 0;

    const w = obs.width ?? 6.4;
    const l = obs.length ?? 4.6;
    const frameMat = createOwnedMaterial({ color: "#1e293b", roughness: 0.55, metalness: 0.35 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, l), frameMat);
    frame.position.set(0, 0.05, 0);
    frame.receiveShadow = !isSoftwareGl;
    grp.add(frame);

    const warnMat = createOwnedMaterial({
      color: new THREE.Color("#f59e0b"),
      emissive: new THREE.Color("#f59e0b"),
      emissiveIntensity: 0.15,
      roughness: 0.35,
    });
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.16, 0.24), warnMat);
      strip.position.set(0, 0.06, side * (l * 0.5 - 0.14));
      grp.add(strip);
    }

    const spikesGroup = new THREE.Group();
    const spikeMat = createOwnedMaterial({ color: "#e2e8f0", roughness: 0.25, metalness: 0.72 });
    const tipMat = createOwnedMaterial({
      color: "#ef4444",
      emissive: new THREE.Color("#dc2626"),
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    const spikeH = obs.spikeHeight ?? 1.05;
    const spikeGeo = new THREE.ConeGeometry(0.24, spikeH, 4);
    const tipGeo = new THREE.ConeGeometry(0.11, spikeH * 0.35, 4);

    const cols = Math.max(3, Math.min(6, Math.round(w / 1.35)));
    const rows = Math.max(2, Math.min(4, Math.round(l / 1.45)));
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const sx = (c - (cols - 1) * 0.5) * ((w - 1.1) / Math.max(1, cols - 1));
        const sz = (r - (rows - 1) * 0.5) * ((l - 1.1) / Math.max(1, rows - 1));
        const cone = new THREE.Mesh(spikeGeo, spikeMat);
        cone.position.set(sx, spikeH * 0.5, sz);
        cone.castShadow = !isSoftwareGl;
        const tip = new THREE.Mesh(tipGeo, tipMat);
        tip.position.set(sx, spikeH * 0.86, sz);
        spikesGroup.add(cone, tip);
      }
    }
    spikesGroup.position.y = -spikeH;
    spikesGroup.visible = false;
    grp.add(spikesGroup);

    return { grp, spikesGroup, warnMat, spikeH, obs };
  }

  function buildLaserTrapNode(obs) {
    const grp = new THREE.Group();
    grp.position.set(obs.x, obs.y, obs.z);
    grp.rotation.y = obs.yaw || 0;

    const span = obs.laserSpan ?? 14.0;
    const beamH = obs.laserHeight ?? 0.78;
    const halfSpan = span * 0.5;

    const carriage = new THREE.Group();
    const pylonMat = createOwnedMaterial({ color: "#1e293b", roughness: 0.42, metalness: 0.55 });
    const emitterMat = createOwnedMaterial({
      color: new THREE.Color("#fb7185"),
      emissive: new THREE.Color("#ef4444"),
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.7, beamH + 0.9, 0.7), pylonMat);
      pylon.position.set(side * (halfSpan + 0.35), (beamH + 0.9) * 0.5, 0);
      pylon.castShadow = !isSoftwareGl;
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.36), emitterMat);
      lens.position.set(side * halfSpan, beamH, 0);
      carriage.add(pylon, lens);
    }

    const beamMat = createOwnedMaterial({
      color: new THREE.Color("#ff2d55"),
      emissive: new THREE.Color("#ff1744"),
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.92,
      roughness: 0.1,
    });
    const beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, span, 10), beamMat);
    beamMesh.rotation.z = Math.PI * 0.5;
    beamMesh.position.set(0, beamH, 0);
    carriage.add(beamMesh);

    const coreMat = createOwnedMaterial({
      color: new THREE.Color("#ffffff"),
      emissive: new THREE.Color("#fecdd3"),
      emissiveIntensity: 1.4,
    });
    const coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, span, 8), coreMat);
    coreMesh.rotation.z = Math.PI * 0.5;
    coreMesh.position.set(0, beamH, 0);
    carriage.add(coreMesh);

    grp.add(carriage);
    return { grp, carriage, beamMesh, coreMesh, beamMat, emitterMat, obs };
  }

  /** Jungle / Ruins wall-mounted blowgun shooter firing poison/temple darts horizontally across the lane. */
  function buildDartTrapNode(obs) {
    const grp = new THREE.Group();
    grp.position.set(obs.x, obs.y, obs.z);
    grp.rotation.y = obs.yaw || 0;

    const side = obs.side === 1 ? 1 : -1;
    const span = obs.laserSpan || 18.0;
    const h = obs.laserHeight || 0.95;
    const postMat = createOwnedMaterial({ color: "#5c4d35", roughness: 0.86 });
    const nozzleMat = createOwnedMaterial({
      color: new THREE.Color("#22c55e"),
      emissive: new THREE.Color("#16a34a"),
      emissiveIntensity: 0.3,
      roughness: 0.3,
    });
    const post = new THREE.Mesh(new THREE.BoxGeometry(1.4, h + 1.9, 1.5), postMat);
    post.position.set(side * (span * 0.5 + 0.65), (h + 1.9) * 0.5, 0);
    grp.add(post);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.1, 8), nozzleMat);
    nozzle.rotation.z = Math.PI * 0.5;
    nozzle.position.set(side * (span * 0.5), h, 0);
    grp.add(nozzle);

    // Flying dart arrow + bright poison tip & tail feathers
    const dartGrp = new THREE.Group();
    dartGrp.position.set(side * (span * 0.5), h, 0);
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 1.65, 6),
      createOwnedMaterial({ color: "#854d0e", roughness: 0.75 }),
    );
    shaft.rotation.z = Math.PI * 0.5;
    dartGrp.add(shaft);
    const tipMat = createOwnedMaterial({
      color: new THREE.Color("#a3e635"),
      emissive: new THREE.Color("#65a30d"),
      emissiveIntensity: 1.0,
      roughness: 0.25,
    });
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.58, 6), tipMat);
    tip.rotation.z = side === -1 ? -Math.PI * 0.5 : Math.PI * 0.5;
    tip.position.set(side === -1 ? 0.95 : -0.95, 0, 0);
    dartGrp.add(tip);
    const fletch = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.42, 0.08),
      createOwnedMaterial({ color: "#ef4444", roughness: 0.6 }),
    );
    fletch.position.set(side === -1 ? -0.78 : 0.78, 0, 0);
    dartGrp.add(fletch);
    dartGrp.visible = false;
    grp.add(dartGrp);

    return { grp, dartGrp, nozzleMat, obs };
  }

  /** Ice Cave overhead falling crystal icicle with frost warning target ring on the ice below. */
  function buildFallingIcicleNode(obs) {
    const grp = new THREE.Group();
    grp.position.set(obs.x, obs.y, obs.z);
    grp.rotation.y = obs.yaw || 0;

    const dropH = obs.dropHeight || 8.6;
    const rad = obs.radius || 1.45;
    const ringMat = createOwnedMaterial({
      color: new THREE.Color("#38bdf8"),
      emissive: new THREE.Color("#0ea5e9"),
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.2,
      roughness: 0.2,
    });
    const warnRing = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.85, 0.14, 6, 18), ringMat);
    warnRing.rotation.x = Math.PI * 0.5;
    warnRing.position.set(0, 0.08, 0);
    grp.add(warnRing);

    const anchorMat = createOwnedMaterial({ color: "#7dd3fc", roughness: 0.35, metalness: 0.1 });
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(rad * 2.2, 0.65, rad * 2.2), anchorMat);
    ceiling.position.set(0, dropH + 2.35, 0);
    grp.add(ceiling);

    const icicleMat = createOwnedMaterial({
      color: new THREE.Color("#e0f2fe"),
      emissive: new THREE.Color("#38bdf8"),
      emissiveIntensity: 0.35,
      roughness: 0.16,
      metalness: 0.18,
      transparent: true,
      opacity: 0.9,
    });
    const icicle = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.65, 2.8, 6), icicleMat);
    icicle.rotation.x = Math.PI;
    icicle.position.set(0, dropH + 1.0, 0);
    grp.add(icicle);

    return { grp, icicle, warnRing, ringMat, obs };
  }

  /** Lava Volcano floor magma geyser erupting a roaring layered fire column. */
  function buildFlameJetNode(obs) {
    const grp = new THREE.Group();
    grp.position.set(obs.x, obs.y, obs.z);
    grp.rotation.y = obs.yaw || 0;

    const rad = obs.radius || 1.75;
    const h = obs.height || 5.4;
    const grateMat = createOwnedMaterial({ color: "#271b19", roughness: 0.9 });
    const grate = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.86, rad * 0.96, 0.24, 10), grateMat);
    grate.position.set(0, 0.1, 0);
    grp.add(grate);

    const glowMat = createOwnedMaterial({
      color: new THREE.Color("#fb923c"),
      emissive: new THREE.Color("#ea580c"),
      emissiveIntensity: 0.3,
      roughness: 0.3,
    });
    const emberRing = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.72, 0.14, 6, 16), glowMat);
    emberRing.rotation.x = Math.PI * 0.5;
    emberRing.position.set(0, 0.24, 0);
    grp.add(emberRing);

    const outerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(rad * 0.72, h, 8),
      createOwnedMaterial({
        color: new THREE.Color("#f97316"),
        emissive: new THREE.Color("#dc2626"),
        emissiveIntensity: 1.25,
        transparent: true,
        opacity: 0.88,
        roughness: 0.2,
      }),
    );
    outerFlame.position.set(0, h * 0.5, 0);
    outerFlame.visible = false;
    grp.add(outerFlame);

    const innerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(rad * 0.38, h * 0.82, 7),
      createOwnedMaterial({
        color: new THREE.Color("#fef08a"),
        emissive: new THREE.Color("#facc15"),
        emissiveIntensity: 1.4,
        roughness: 0.15,
      }),
    );
    innerFlame.position.set(0, h * 0.42, 0);
    innerFlame.visible = false;
    grp.add(innerFlame);

    return { grp, outerFlame, innerFlame, glowMat, obs, maxH: h };
  }

  /** Ruins heavy carved sandstone temple drop-block slamming straight down onto the path. */
  function buildCrushingSlabNode(obs) {
    const grp = new THREE.Group();
    grp.position.set(obs.x, obs.y, obs.z);
    grp.rotation.y = obs.yaw || 0;

    const w = obs.width || 7.8;
    const l = obs.length || 4.2;
    const h = obs.height || 2.2;
    const dropH = obs.dropHeight || 6.4;

    const warnMat = createOwnedMaterial({
      color: new THREE.Color("#f59e0b"),
      emissive: new THREE.Color("#d97706"),
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.16,
      roughness: 0.35,
    });
    const warnPlate = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, l), warnMat);
    warnPlate.position.set(0, 0.05, 0);
    grp.add(warnPlate);

    const stoneMat = createOwnedMaterial({ color: "#b6935c", roughness: 0.82 });
    const trimMat = createOwnedMaterial({ color: "#facc15", roughness: 0.35, metalness: 0.4 });
    const slabGrp = new THREE.Group();
    slabGrp.position.set(0, dropH, 0);
    const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), stoneMat);
    block.position.set(0, h * 0.5, 0);
    slabGrp.add(block);
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.38, l + 0.18), trimMat);
    band.position.set(0, 0.25, 0);
    slabGrp.add(band);
    for (const sx of [-1, 1]) {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, dropH + 2.5, 6), createOwnedMaterial({ color: "#57534e", metalness: 0.5 }));
      chain.position.set(sx * (w * 0.38), h + (dropH + 2.5) * 0.5, 0);
      slabGrp.add(chain);
    }
    grp.add(slabGrp);

    return { grp, slabGrp, warnMat, obs };
  }

  function buildBoostPadNode(obs) {
    const vox = new Vox(505);
    const hw = Math.max(3, Math.round((obs.width || 3.2) * 0.5 / 0.25));
    const hl = Math.max(3, Math.round((obs.length || 3.2) * 0.5 / 0.25));
    vox.box(-hw, 0, -hl, hw, 1, hl, "charcoal");
    vox.box(-hw + 1, 0, -hl + 1, hw - 1, 1, hl - 1, "screenCyan", 0.75);
    // Pointing forward chevron (-Z)
    for (let i = 0; i < 4; i++) {
      vox.put(-i, 0, -hl + 2 + i, "gold", 1.0);
      vox.put(i, 0, -hl + 2 + i, "gold", 1.0);
      vox.put(-i, 0, 1 + i, "gold", 1.0);
      vox.put(i, 0, 1 + i, "gold", 1.0);
    }
    const mesh = buildVoxelMesh(vox, {
      scale: 0.25,
      castShadow: false,
      receiveShadow: true,
      depthLayer: 2,
    });
    mesh.position.set(obs.x, obs.y + 0.03, obs.z);
    mesh.rotation.y = obs.yaw || 0;
    return { mesh, obs };
  }

  function buildJumpPadNode(obs) {
    const grp = new THREE.Group();
    grp.position.set(obs.x, obs.y + 0.04, obs.z);
    grp.rotation.y = obs.yaw || 0;

    const hw = Math.max(3, Math.round((obs.width || 3.4) * 0.5 / 0.25));
    const hl = Math.max(3, Math.round((obs.length || 3.4) * 0.5 / 0.25));

    // Dark base collar + neon coil spring pillar
    const baseVox = new Vox(520);
    baseVox.box(-hw, 0, -hl, hw, 1, hl, "charcoal");
    baseVox.box(-3, 1, -3, 3, 2, 3, "gold", 0.55);
    const baseMesh = buildVoxelMesh(baseVox, {
      scale: 0.25,
      castShadow: false,
      receiveShadow: true,
    });
    grp.add(baseMesh);

    // Bouncing bright magenta & gold top launch plate
    const plateVox = new Vox(521);
    plateVox.box(-hw + 1, 0, -hl + 1, hw - 1, 1, hl - 1, "#ff4fd8", 0.85);
    plateVox.box(-hw + 2, 1, -hl + 2, hw - 2, 2, hl - 2, "gold", 0.9);
    // Upward/Forward chevron arrows
    for (let i = 0; i < 3; i++) {
      plateVox.put(-i, 1, -2 + i, "white", 1.1);
      plateVox.put(i, 1, -2 + i, "white", 1.1);
    }
    const padPlate = buildVoxelMesh(plateVox, {
      scale: 0.25,
      castShadow: !isSoftwareGl,
      receiveShadow: false,
      depthLayer: 2,
    });
    padPlate.position.set(0, 0.35, 0);
    grp.add(padPlate);

    return { grp, padPlate, obs, popTimer: 0 };
  }

  function buildStarCollectible(c, index = 0) {
    return { mesh: null, data: c, collected: false, index };
  }

  function getGhostStorageKey() {
    if (!currentCourse) return null;
    const key = currentCourse.worldLevelId || `lvl_${currentCourse.level || 1}`;
    return `pb_ghost_v1:${key}`;
  }

  function loadSavedGhost() {
    ghostPlayback = null;
    ghostPlaybackSec = Infinity;
    ghostMesh.visible = false;
    const k = getGhostStorageKey();
    if (!k) return;
    try {
      const raw = window.localStorage?.getItem(k);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.samples) && parsed.samples.length >= 2 && Number.isFinite(parsed.elapsedSec)) {
        ghostPlayback = parsed.samples;
        ghostPlaybackSec = parsed.elapsedSec;
      }
    } catch {
      // Ignore storage errors (Safari private mode / iframe ITP)
    }
  }

  function saveGhostIfBest(elapsedSec) {
    const k = getGhostStorageKey();
    if (!k || !Number.isFinite(elapsedSec) || elapsedSec <= 0 || ghostRecording.length < 2) {
      return { isNewPersonalBest: false, personalBestSec: Number.isFinite(ghostPlaybackSec) ? ghostPlaybackSec : null };
    }
    if (elapsedSec >= ghostPlaybackSec) {
      return { isNewPersonalBest: false, personalBestSec: ghostPlaybackSec };
    }
    ghostPlayback = ghostRecording.slice();
    ghostPlaybackSec = elapsedSec;
    try {
      window.localStorage?.setItem(
        k,
        JSON.stringify({ elapsedSec: Math.round(elapsedSec * 100) / 100, samples: ghostPlayback }),
      );
    } catch {
      // Ignore storage quota/permission errors
    }
    return { isNewPersonalBest: true, personalBestSec: elapsedSec };
  }

  function buildTntCrateNode(crate) {
    const grp = new THREE.Group();
    grp.position.set(crate.x, crate.y, crate.z);
    grp.rotation.y = crate.yaw || 0;

    // Larger red/cream Crash-inspired TNT crate for easy reading & side+top trigger
    const scaleFactor = (crate.size || 1.75) / 1.4;
    const vox = new Vox(666);
    vox.box(-3, 0, -3, 3, 5, 3, "#c62828");
    vox.box(-3, 2, -3, 3, 3, 3, "cream");
    vox.box(-2, 5, -2, 2, 5, 2, "amber", 0.45);
    vox.box(-1, 5, -1, 1, 6, 1, "charcoal");
    const bodyMesh = buildVoxelMesh(vox, {
      scale: 0.22 * scaleFactor,
      castShadow: !isSoftwareGl,
      receiveShadow: !isSoftwareGl,
    });
    grp.add(bodyMesh);

    const tntTex = createBannerTexture("TNT", "10s", "#991b1b", "#ffd54f");
    tntTex.userData.ownedByCourse = true;
    const tntSignMat = createOwnedMaterial({
      map: tntTex,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: tntTex,
      emissiveIntensity: 0.28,
      roughness: 0.45,
    });
    const signZ = 0.68 * scaleFactor;
    const frontSign = new THREE.Mesh(new THREE.PlaneGeometry(1.18 * scaleFactor, 0.56 * scaleFactor), tntSignMat);
    frontSign.position.set(0, 0.56 * scaleFactor, signZ);
    const backSign = new THREE.Mesh(new THREE.PlaneGeometry(1.18 * scaleFactor, 0.56 * scaleFactor), tntSignMat);
    backSign.position.set(0, 0.56 * scaleFactor, -signZ);
    backSign.rotation.y = Math.PI;
    grp.add(frontSign, backSign);

    const sparkMat = createOwnedMaterial({
      color: new THREE.Color("#ffd54f"),
      emissive: new THREE.Color("#ff6f00"),
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });
    const sparkMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), sparkMat);
    sparkMesh.position.set(0, 1.42 * scaleFactor, 0);
    grp.add(sparkMesh);

    return {
      grp,
      bodyMesh,
      sparkMesh,
      crate,
      state: "ready", // "ready" | "active" | "defused" | "cooldown"
      cooldownUntil: 0,
    };
  }

  function buildVocabOrbNode(orb) {
    const grp = new THREE.Group();
    grp.position.set(orb.x, orb.y, orb.z);

    const coreVox = new Vox(678);
    coreVox.box(-2, -2, -2, 2, 2, 2, "screenCyan", 0.9);
    coreVox.box(-1, -3, -1, 1, 3, 1, "gold", 0.55);
    const coreMesh = buildVoxelMesh(coreVox, {
      scale: 0.14,
      castShadow: false,
      receiveShadow: false,
    });
    grp.add(coreMesh);

    const ringGeo = new THREE.TorusGeometry(0.54, 0.055, 8, 20);
    const ringMat = createOwnedMaterial({
      color: new THREE.Color("#f4c44e"),
      emissive: new THREE.Color("#f4c44e"),
      emissiveIntensity: 0.65,
      roughness: 0.25,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI * 0.35;
    grp.add(ringMesh);

    return {
      grp,
      coreMesh,
      ringMesh,
      data: orb,
      collected: false,
    };
  }

  function buildQuestionGateNode(gate, theme, totalGates = 10) {
    const grp = new THREE.Group();
    grp.position.set(gate.x, gate.y, gate.z);
    grp.rotation.y = gate.yaw || 0;

    const halfW = gate.width * 0.5;
    const pillarOffsetCells = Math.round(halfW / 0.25);

    const frameVox = new Vox(700 + gate.index * 19);
    // Twin pillars
    for (const side of [-1, 1]) {
      const px = side * pillarOffsetCells;
      frameVox.box(px - 2, 0, -2, px + 2, 20, 2, theme.trackTrim);
      frameVox.box(px - 2, 20, -2, px + 2, 23, 2, "gold", 0.35);
    }
    // Overhead crossbar
    frameVox.box(-pillarOffsetCells - 2, 20, -1, pillarOffsetCells + 2, 22, 1, "charcoal");
    const frameMesh = buildVoxelMesh(frameVox, {
      scale: 0.25,
      castShadow: !isSoftwareGl,
      receiveShadow: !isSoftwareGl,
    });
    grp.add(frameMesh);

    // Dynamic Question Signboard
    const signTex = createBannerTexture(
      t("signGateMain", { idx: gate.index + 1, total: totalGates }),
      t("signGateSub"),
      "#18221e",
      theme.accentColor,
    );
    signTex.userData.ownedByCourse = true;
    const signMat = createOwnedMaterial({
      map: signTex,
      roughness: 0.4,
      metalness: 0.05,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: signTex,
      emissiveIntensity: 0.32,
    });
    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.85, 0.32), signMat);
    signMesh.position.set(0, 5.65, 0.3);
    grp.add(signMesh);

    // Translucent barrier energy bars (hidden for choice_wall because the colored door panels ARE the barrier!)
    const barrierGroup = new THREE.Group();
    const barMat = createOwnedMaterial({
      color: new THREE.Color("#ff7b3b"),
      emissive: new THREE.Color("#ff4d2e"),
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.78,
      roughness: 0.2,
    });
    const barGeo = new THREE.BoxGeometry(gate.width - 1.2, 0.42, 0.36);
    for (const by of [0.95, 1.95, 2.95]) {
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.set(0, by, 0);
      barrierGroup.add(bar);
    }
    if (gate.interactionMode === "choice_wall") {
      barrierGroup.visible = false;
      signMesh.visible = false;
    }
    grp.add(barrierGroup);

    return {
      grp,
      gate,
      barrierGroup,
      signMesh,
      signMat,
      unlocked: false,
    };
  }

  function buildChoiceWallNode(wall, theme) {
    const grp = new THREE.Group();
    grp.position.set(wall.x, wall.y, wall.z);
    grp.rotation.y = wall.yaw || 0;

    // Wide high overhead German prompt board above the colored doors
    const signTex = createWideSignTexture(wall.promptDe, t("signChoiceWallSub"), "#141d1a", theme.accentColor);
    signTex.userData.ownedByCourse = true;
    const signMat = createOwnedMaterial({
      map: signTex,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: signTex,
      emissiveIntensity: 0.38,
      roughness: 0.35,
    });
    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(Math.min(wall.totalWidth, 18.0), 2.5, 0.32), signMat);
    signMesh.position.set(0, wall.height + 3.65, 0.35);
    grp.add(signMesh);

    const panels = [];
    for (const p of wall.panels) {
      const panelTex = createPanelWordTexture(p.optionText, p.colorHex, "#ffffff");
      panelTex.userData.ownedByCourse = true;
      const mat = createOwnedMaterial({
        map: panelTex,
        emissive: new THREE.Color("#000000"),
        roughness: 0.42,
        metalness: 0.08,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(p.width - 0.14, wall.height - 0.2, 0.56), mat);
      mesh.position.set(p.localX, (wall.height - 0.2) * 0.5 + 0.06, 0);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = !isSoftwareGl;
      grp.add(mesh);
      panels.push({ mesh, mat, panel: p, baseColor: p.colorHex, flashTimer: 0 });
    }

    return { grp, wall, signMat, panels, shattered: false };
  }

  function buildWordSwitchNode(ws, theme) {
    const grp = new THREE.Group();

    // Overhead prompt sign at the courtyard entrance
    const signTex = createWideSignTexture(ws.promptDe, t("signSentenceBridgeSub"), "#141d1a", "#5ef28c");
    signTex.userData.ownedByCourse = true;
    const signMat = createOwnedMaterial({
      map: signTex,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: signTex,
      emissiveIntensity: 0.38,
      roughness: 0.35,
    });
    const signPos = new THREE.Group();
    signPos.position.set(ws.courtyardX, ws.courtyardY, ws.courtyardZ);
    signPos.rotation.y = ws.yaw || 0;
    const postMat = createOwnedMaterial({ color: theme.trackTrim, roughness: 0.6 });
    for (const sx of [-7.6, 7.6]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 0.55), postMat);
      post.position.set(sx, 3.1, -6.2);
      signPos.add(post);
    }
    const board = new THREE.Mesh(new THREE.BoxGeometry(15.6, 2.5, 0.34), signMat);
    board.position.set(0, 5.8, -6.2);
    signPos.add(board);
    grp.add(signPos);

    const plates = [];
    for (const pl of ws.plates) {
      const pGrp = new THREE.Group();
      pGrp.position.set(pl.x, pl.y + 0.04, pl.z);
      pGrp.rotation.y = pl.yaw || 0;

      const baseMat = createOwnedMaterial({ color: "#1e293b", roughness: 0.65 });
      const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(pl.width + 0.32, 0.16, pl.length + 0.32), baseMat);
      pGrp.add(baseMesh);

      const topTex = createPanelWordTexture(pl.word, "#1e3a8a", "#93c5fd");
      topTex.userData.ownedByCourse = true;
      const topMat = createOwnedMaterial({
        map: topTex,
        emissive: new THREE.Color("#1d4ed8"),
        emissiveIntensity: 0.25,
        roughness: 0.35,
      });
      const topMesh = new THREE.Mesh(new THREE.BoxGeometry(pl.width, 0.18, pl.length), topMat);
      topMesh.position.y = 0.08;
      // Rotate top texture face so horizontal word reads upright along player forward (-Z)
      const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(pl.width - 0.12, pl.length - 0.12), topMat);
      facePlane.rotation.x = -Math.PI / 2;
      facePlane.position.y = 0.18;
      pGrp.add(topMesh, facePlane);

      grp.add(pGrp);
      plates.push({ grp: pGrp, topMat, topMesh, facePlane, plate: pl, flashTimer: 0, locked: false });
    }

    return { grp, ws, signMat, plates };
  }

  function buildFinishArchNode(course) {
    const f = course.finish;
    const grp = new THREE.Group();
    grp.position.set(f.x, f.y, f.z);
    grp.rotation.y = f.yaw || 0;

    const halfW = Math.round((f.width * 0.5) / 0.25);
    const archVox = new Vox(888);
    for (const side of [-1, 1]) {
      const px = side * halfW;
      archVox.box(px - 2, 0, -2, px + 2, 22, 2, "goldDark");
      archVox.box(px - 2, 22, -2, px + 2, 25, 2, "gold", 0.45);
    }
    archVox.box(-halfW - 2, 22, -2, halfW + 2, 25, 2, "charcoal");
    const archMesh = buildVoxelMesh(archVox, {
      scale: 0.25,
      castShadow: !isSoftwareGl,
      receiveShadow: !isSoftwareGl,
    });
    grp.add(archMesh);

    // Big Crown Voxel Sculpture above Finish Arch
    const crownVox = new Vox(889);
    crownVox.box(-5, 0, -3, 5, 3, 3, "gold", 0.35);
    crownVox.box(-5, 3, -3, -3, 6, -1, "gold", 0.35);
    crownVox.box(-1, 3, -3, 1, 7, -1, "gold", 0.35);
    crownVox.box(3, 3, -3, 5, 6, -1, "gold", 0.35);
    crownVox.put(-4, 6, -2, "cyan", 0.8);
    crownVox.put(0, 7, -2, "crimson", 0.8);
    crownVox.put(4, 6, -2, "cyan", 0.8);
    finishCrownMesh = buildVoxelMesh(crownVox, {
      scale: 0.32,
      castShadow: !isSoftwareGl,
      receiveShadow: false,
    });
    finishCrownMesh.position.set(0, 7.2, 0);
    grp.add(finishCrownMesh);

    const finTex = createBannerTexture(
      t("signFinishLockedMain"),
      t("signFinishProgressSub", { done: 0, total: course.gates.length }),
      "#18221e",
      "#f4c44e",
    );
    finTex.userData.ownedByCourse = true;
    finishArchSignMat = createOwnedMaterial({
      map: finTex,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: finTex,
      emissiveIntensity: 0.34,
      roughness: 0.35,
    });
    const finSign = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.75, 0.32), finishArchSignMat);
    finSign.position.set(0, 5.75, 0.35);
    grp.add(finSign);

    const lockMat = createOwnedMaterial({
      color: new THREE.Color("#ff4e42"),
      emissive: new THREE.Color("#ff382b"),
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.72,
    });
    finishLockBarrier = new THREE.Mesh(new THREE.BoxGeometry(f.width - 1.1, 3.4, 0.35), lockMat);
    finishLockBarrier.position.set(0, 1.85, 0);
    grp.add(finishLockBarrier);

    return grp;
  }

  function buildJunglePalmTree(seed = 1) {
    const grp = new THREE.Group();
    const barkMat = createOwnedMaterial({ color: seed % 2 === 0 ? "#8a5a32" : "#754b27", roughness: 0.9, metalness: 0.0 });
    const barkBandMat = createOwnedMaterial({ color: "#5c391c", roughness: 0.92, metalness: 0.0 });
    const mossBaseMat = createOwnedMaterial({ color: "#3d853a", roughness: 0.88, metalness: 0.0 });
    const frondColors = ["#2e8c3f", "#45ad4b", "#64c756"];
    const frondMats = frondColors.map((c) => createOwnedMaterial({ color: c, roughness: 0.72, metalness: 0.02 }));
    const coconutMat = createOwnedMaterial({ color: "#5c3a1e", roughness: 0.65, metalness: 0.05 });

    // Mossy root base seated at y = 0
    const root = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.65, 2.1), mossBaseMat);
    root.position.y = 0.325;
    grp.add(root);

    // Curved segmented trunk
    const segs = 6;
    const lean = ((seed % 3) - 1) * 0.26;
    let tx = 0;
    let ty = 0.5;
    let tz = 0;
    for (let i = 0; i < segs; i++) {
      const segW = 1.12 - i * 0.075;
      const segH = 1.45;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(segW, segH, segW), i % 2 === 0 ? barkMat : barkBandMat);
      tx += lean * (i * 0.22);
      tz += (seed % 2 === 0 ? 1 : -1) * 0.08 * i;
      seg.position.set(tx, ty + segH * 0.5, tz);
      seg.rotation.z = -lean * 0.14 * i;
      grp.add(seg);
      ty += segH - 0.08;
    }

    // Crown hub + coconuts
    const crown = new THREE.Group();
    crown.position.set(tx, ty, tz);
    for (let c = 0; c < 3; c++) {
      const a = (c / 3) * Math.PI * 2 + seed * 0.7;
      const nut = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), coconutMat);
      nut.position.set(Math.cos(a) * 0.62, -0.18, Math.sin(a) * 0.62);
      crown.add(nut);
    }

    // 7 layered arched palm fronds
    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2 + seed * 0.45;
      const fGrp = new THREE.Group();
      fGrp.rotation.y = ang;
      const mat = frondMats[f % frondMats.length];
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 2.3), mat);
      inner.position.set(0, 0.45, 1.05);
      inner.rotation.x = -0.26;
      const mid = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.2, 2.1), mat);
      mid.position.set(0, 0.62, 2.75);
      mid.rotation.x = 0.22;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 1.4), frondMats[(f + 1) % frondMats.length]);
      tip.position.set(0, -0.02, 4.05);
      tip.rotation.x = 0.68;
      fGrp.add(inner, mid, tip);
      crown.add(fGrp);
    }
    grp.add(crown);
    return grp;
  }

  function buildTotemPillar(height = 10.5, accentHex = "#facc15", runeHex = "#5ef28c") {
    const grp = new THREE.Group();
    const stoneMat = createOwnedMaterial({ color: "#7f877b", roughness: 0.88, metalness: 0.04 });
    const mossyMat = createOwnedMaterial({ color: "#4c8a47", roughness: 0.86, metalness: 0.02 });
    const trimMat = createOwnedMaterial({ color: accentHex, roughness: 0.42, metalness: 0.35 });
    const runeMat = createOwnedMaterial({
      color: runeHex,
      emissive: new THREE.Color(runeHex),
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const flameMat = createOwnedMaterial({
      color: "#ff9d2e",
      emissive: new THREE.Color("#ff6a00"),
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.1, 3.0), stoneMat);
    plinth.position.y = 0.55;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(2.05, height, 2.05), stoneMat);
    shaft.position.y = 1.1 + height * 0.5;
    const mossBand = new THREE.Mesh(new THREE.BoxGeometry(2.22, 1.1, 2.22), mossyMat);
    mossBand.position.y = 1.1 + height * 0.32;
    const goldCollar = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.55, 2.45), trimMat);
    goldCollar.position.y = 1.1 + height * 0.72;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.9, 2.7), stoneMat);
    cap.position.y = 1.1 + height + 0.45;
    grp.add(plinth, shaft, mossBand, goldCollar, cap);

    // Glowing rune eyes on front & back
    for (const zSide of [-1, 1]) {
      for (const xSide of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.14), runeMat);
        eye.position.set(xSide * 0.45, 1.1 + height * 0.84, zSide * 1.06);
        grp.add(eye);
      }
    }

    // Torch bowl & voxel flame
    const bowl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 1.5), trimMat);
    bowl.position.y = 1.1 + height + 1.12;
    const flame = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.05, 0.88), flameMat);
    flame.position.y = 1.1 + height + 1.78;
    flame.rotation.y = Math.PI * 0.25;
    grp.add(bowl, flame);
    return grp;
  }

  function buildJungleFloraPatch(seed = 1) {
    const grp = new THREE.Group();
    const stemMat = createOwnedMaterial({ color: "#f6ebd4", roughness: 0.78 });
    const capMat = createOwnedMaterial({
      color: seed % 2 === 0 ? "#e6493d" : "#f59e0b",
      roughness: 0.55,
    });
    const dotMat = createOwnedMaterial({ color: "#fff7ed", roughness: 0.65 });
    const fernMat = createOwnedMaterial({ color: "#3b9c43", roughness: 0.78 });

    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, 0.45), stemMat);
    stem.position.y = 0.425;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.48, 1.45), capMat);
    cap.position.y = 0.96;
    const d1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.32), dotMat);
    d1.position.set(0.36, 1.22, 0.28);
    const d2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.28), dotMat);
    d2.position.set(-0.34, 1.22, -0.25);
    grp.add(stem, cap, d1, d2);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + seed * 0.5;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 1.25), fernMat);
      leaf.position.set(Math.cos(a) * 1.15, 0.24, Math.sin(a) * 1.15);
      leaf.rotation.y = -a + Math.PI * 0.5;
      leaf.rotation.x = -0.3;
      grp.add(leaf);
    }
    return grp;
  }

  function buildScenicEnvironment(course) {
    const grp = new THREE.Group();
    const { theme } = course;
    const isJungle = course.worldId === "jungle";
    scenicVines = [];
    jungleFireflies = null;
    jungleFireflyData = [];

    // Tune canopy hemisphere lighting subtly for Jungle world and restore defaults elsewhere
    if (isJungle) {
      hemiLight.color.set("#d9ffeb");
      hemiLight.groundColor.set("#2f6f3b");
      hemiLight.intensity = 0.84;
      sunLight.color.set("#fff0c4");
      sunLight.intensity = 2.48;
    } else {
      hemiLight.color.set("#dff3ff");
      hemiLight.groundColor.set("#7cb868");
      hemiLight.intensity = 0.72;
      sunLight.color.set("#fff4dd");
      sunLight.intensity = 2.35;
    }

    // Floating sky islands and puffy voxel clouds flanking the obstacle course for rich depth
    const cloudMat = createOwnedMaterial({
      color: isJungle ? "#f6fff6" : "#ffffff",
      roughness: 0.9,
      metalness: 0.0,
    });

    const islandVox = new Vox(910);
    islandVox.box(-5, 0, -5, 5, 2, 5, theme.trackAlt);
    islandVox.box(-4, -3, -4, 4, 0, 4, "soil");
    islandVox.box(-2, -5, -2, 2, -3, 2, "soilDark");
    islandVox.cylinderAxis("y", -2, -1, 2, 7, 0.8, "woodDark");
    islandVox.sphere(-2, 8, -1, 2.6, 2.4, 2.6, "leaf");
    islandVox.cylinderAxis("y", 2, 2, 2, 6, 0.7, "woodDark");
    islandVox.sphere(2, 7, 2, 2.1, 2.0, 2.1, "leafLight");
    const islandProto = buildVoxelMesh(islandVox, {
      scale: 0.55,
      castShadow: false,
      receiveShadow: true,
    });

    // Compute course bounding box so floating sky islands & clouds frame every left/right turn!
    let minX = -20;
    let maxX = 20;
    let minZ = -40;
    let maxZ = 10;
    for (const p of course.platforms) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const midX = (minX + maxX) * 0.5;
    const midZ = (minZ + maxZ) * 0.5;
    const spanX = Math.max(40, maxX - minX);
    const spanZ = Math.max(50, maxZ - minZ);

    scenicPropBalloons = [];
    const islandCount = isJungle ? 16 : 12;
    for (let i = 0; i < islandCount; i++) {
      const ang = (i / islandCount) * Math.PI * 2 + 0.3;
      const radX = spanX * (isJungle ? 0.58 : 0.62) + (i % 3) * 11;
      const radZ = spanZ * (isJungle ? 0.58 : 0.62) + ((i + 1) % 3) * 11;
      const x = midX + Math.cos(ang) * radX;
      const z = midZ + Math.sin(ang) * radZ;
      const y = -2.2 + (i % 4) * 1.8;
      const clone = islandProto.clone();
      clone.position.set(x, y, z);
      clone.rotation.y = (i * 1.1) % (Math.PI * 2);
      if (isJungle) {
        clone.scale.setScalar(1.0 + (i % 3) * 0.16);
      }
      grp.add(clone);
      scenicPropBalloons.push({ mesh: clone, baseY: y, phase: i * 0.9 });
    }

    // Lush Jungle-specific scenery flanking the course: palms, totems, hanging vines, flora & fireflies
    if (isJungle) {
      const vineMat = createOwnedMaterial({ color: "#2d7f3e", roughness: 0.85, metalness: 0.0 });
      const vineLeafMat = createOwnedMaterial({ color: "#58c45e", roughness: 0.72, metalness: 0.02 });
      const isletTopMat = createOwnedMaterial({ color: "#3d9b49", roughness: 0.86, metalness: 0.0 });
      const isletRockMat = createOwnedMaterial({ color: "#765438", roughness: 0.92, metalness: 0.0 });

      const stepEvery = Math.max(2, Math.floor(course.platforms.length / 22));
      for (let i = 0; i < course.platforms.length; i += stepEvery) {
        const p = course.platforms[i];
        if (p.kind === "finish" || p.kind === "moving" || p.kind === "crumbling" || p.kind === "hex") continue;
        const side = i % 2 === 0 ? -1 : 1;
        const yaw = p.yaw || 0;
        const rx = Math.cos(yaw);
        const rz = -Math.sin(yaw);
        const dist = p.width * 0.5 + 8.5 + (i % 3) * 2.4;
        const ix = p.x + rx * side * dist;
        const iz = p.z + rz * side * dist;
        const iy = p.y - 1.6 + (i % 3) * 0.6;

        // Small floating jungle islet pedestal seated beneath palm / totem
        const islet = new THREE.Group();
        islet.position.set(ix, iy, iz);
        const top = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.3, 5.8), isletTopMat);
        top.position.y = -0.65;
        const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 4.2), isletRockMat);
        base.position.y = -2.6;
        islet.add(top, base);

        if (i % (stepEvery * 3) === 0) {
          const totem = buildTotemPillar(7.2 + (i % 2) * 2.0, theme.accentColor, "#5ef28c");
          totem.rotation.y = yaw;
          islet.add(totem);
        } else {
          const palm = buildJunglePalmTree(i + 1);
          palm.scale.setScalar(0.95 + (i % 4) * 0.14);
          palm.rotation.y = (i * 1.4) % (Math.PI * 2);
          islet.add(palm);
          const flora = buildJungleFloraPatch(i + 3);
          flora.position.set(side * -1.7, 0, 1.5);
          islet.add(flora);
        }

        // Hanging swaying vines beneath the jungle islet
        for (let v = 0; v < 2; v++) {
          const vPivot = new THREE.Group();
          const vx = (v === 0 ? -1.9 : 1.9);
          const vz = (v === 0 ? 1.6 : -1.5);
          vPivot.position.set(vx, -1.25, vz);
          const vLen = 4.2 + ((i + v) % 3) * 1.6;
          const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.24, vLen, 0.24), vineMat);
          stalk.position.y = -vLen * 0.5;
          const leafBud = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.28), vineLeafMat);
          leafBud.position.y = -vLen + 0.35;
          vPivot.add(stalk, leafBud);
          islet.add(vPivot);
          scenicVines.push({ mesh: vPivot, phase: i * 0.7 + v * 1.9 });
        }

        grp.add(islet);
      }

      // Hanging vine garlands under select main track platforms
      for (let i = 0; i < course.platforms.length; i += 3) {
        const p = course.platforms[i];
        if (p.kind !== "static" && p.kind !== "checkpoint") continue;
        const yaw = p.yaw || 0;
        const rx = Math.cos(yaw);
        const rz = -Math.sin(yaw);
        for (const s of [-1, 1]) {
          const vp = new THREE.Group();
          vp.position.set(
            p.x + rx * s * (p.width * 0.46),
            p.y - (p.thickness || 1.6) + 0.1,
            p.z + rz * s * (p.width * 0.46),
          );
          const vLen = 2.6 + ((i + (s > 0 ? 1 : 0)) % 3) * 1.1;
          const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.2, vLen, 0.2), vineMat);
          stalk.position.y = -vLen * 0.5;
          const bud = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.24), vineLeafMat);
          bud.position.y = -vLen + 0.25;
          vp.add(stalk, bud);
          grp.add(vp);
          scenicVines.push({ mesh: vp, phase: i * 0.5 + s });
        }
      }

      // Drifting golden-emerald tropical fireflies (InstancedMesh, zero GC per frame)
      const fireflyCount = 80;
      const fGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
      const fMat = createOwnedMaterial({
        color: "#fde047",
        emissive: new THREE.Color("#bef264"),
        emissiveIntensity: 1.4,
        roughness: 0.2,
        transparent: true,
        opacity: 0.9,
      });
      jungleFireflies = new THREE.InstancedMesh(fGeo, fMat, fireflyCount);
      jungleFireflies.frustumCulled = false;
      for (let i = 0; i < fireflyCount; i++) {
        const host = course.platforms[i % Math.max(1, course.platforms.length)];
        const angle = (i * 2.399) % (Math.PI * 2);
        const spread = 5 + (i % 6) * 2.8;
        const bx = (host?.x ?? 0) + Math.cos(angle) * spread;
        const by = (host?.y ?? 2) + 2.0 + (i % 5) * 1.3;
        const bz = (host?.z ?? 0) + Math.sin(angle) * spread;
        jungleFireflyData.push({ bx, by, bz, phase: i * 0.83, amp: 0.7 + (i % 4) * 0.35 });
        _ffDummy.position.set(bx, by, bz);
        _ffDummy.scale.setScalar(0.75 + (i % 3) * 0.22);
        _ffDummy.updateMatrix();
        jungleFireflies.setMatrixAt(i, _ffDummy.matrix);
      }
      jungleFireflies.instanceMatrix.needsUpdate = true;
      grp.add(jungleFireflies);
    }

    // Epic Boss Arena flanking Totem Pillars for any world level featuring a Boss (e.g. jungle-3 Totem-Krone)
    const bossEnemy = (course.enemies || []).find((e) => e.isBoss);
    if (bossEnemy) {
      const bYaw = bossEnemy.yaw || 0;
      const fx = -Math.sin(bYaw);
      const fz = -Math.cos(bYaw);
      const rx = Math.cos(bYaw);
      const rz = -Math.sin(bYaw);
      const runeColor = isJungle ? "#5ef28c" : theme.accentColor;
      for (const sSide of [-1, 1]) {
        for (const fOff of [-8.5, 8.5]) {
          const pillar = buildTotemPillar(11.5, theme.accentColor, runeColor);
          pillar.position.set(
            bossEnemy.x + rx * sSide * 13.8 + fx * fOff,
            bossEnemy.y - 0.1,
            bossEnemy.z + rz * sSide * 13.8 + fz * fOff,
          );
          pillar.rotation.y = bYaw;
          grp.add(pillar);
        }
      }
    }

    // Puffy horizon clouds circling the sky arena
    const cloudGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 16; i++) {
      const cg = new THREE.Group();
      const s = 3.2 + (i % 3) * 1.5;
      const m1 = new THREE.Mesh(cloudGeo, cloudMat);
      m1.scale.set(s * 2.1, s * 0.85, s * 1.2);
      const m2 = new THREE.Mesh(cloudGeo, cloudMat);
      m2.scale.set(s * 1.2, s * 1.15, s * 0.95);
      m2.position.set(0, s * 0.38, 0);
      cg.add(m1, m2);
      const ang = (i / 16) * Math.PI * 2;
      cg.position.set(
        midX + Math.cos(ang) * (spanX * 0.72 + (i % 4) * 12),
        16 + (i % 3) * 4.5,
        midZ + Math.sin(ang) * (spanZ * 0.72 + (i % 4) * 12),
      );
      grp.add(cg);
    }

    return grp;
  }

  function buildWallNode(w, theme, texPack) {
    const grp = new THREE.Group();
    grp.position.set(w.x, w.y, w.z);
    grp.rotation.y = w.yaw || 0;

    const wallMat = texPack
      ? createOwnedMaterial({
          map: texPack.wallMat.map,
          bumpMap: texPack.wallMat.bumpMap,
          bumpScale: 0.2,
          color: w.colorOverride || "#e2d8c8",
          roughness: texPack.biome === "ice_cave" ? 0.36 : 0.84,
          metalness: texPack.biome === "ice_cave" ? 0.14 : 0.08,
        })
      : createOwnedMaterial({
          color: w.colorOverride || "#334155",
          roughness: 0.7,
          metalness: 0.14,
        });
    const coreGeo = scaleBoxUvs(new THREE.BoxGeometry(w.width, w.height, w.length), w.width, w.height, w.length, 3.6);
    const core = new THREE.Mesh(coreGeo, wallMat);
    core.position.set(0, w.height * 0.5, 0);
    core.castShadow = !isSoftwareGl;
    core.receiveShadow = !isSoftwareGl;
    grp.add(core);

    const capMat = texPack
      ? texPack.capMat
      : createOwnedMaterial({
          color: theme.trackTrim,
          roughness: 0.5,
          metalness: 0.18,
        });
    const capGeo = scaleBoxUvs(new THREE.BoxGeometry(w.width + 0.3, 0.38, w.length + 0.28), w.width + 0.3, 0.38, w.length + 0.28, 3.2);
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(0, w.height - 0.12, 0);
    grp.add(cap);

    if (w.wallJump) {
      const gripMat = createOwnedMaterial({
        color: new THREE.Color("#67e8f9"),
        emissive: new THREE.Color("#06b6d4"),
        emissiveIntensity: 0.72,
        roughness: 0.28,
      });
      const stripGeo = new THREE.BoxGeometry(w.width * 0.88, 0.24, 0.14);
      for (let ry = 0.75; ry <= w.height - 0.55; ry += 1.2) {
        for (const faceZ of [-1, 1]) {
          const strip = new THREE.Mesh(stripGeo, gripMat);
          strip.position.set(0, ry, faceZ * (w.length * 0.5 + 0.04));
          grp.add(strip);
        }
      }
    }
    return grp;
  }

  function buildCorridorSideWalls(course, theme, texPack) {
    const grp = new THREE.Group();
    if (!texPack || !course?.sideWalls?.length) return grp;

    const biome = texPack.biome;
    const isJungleLike = biome === "jungle";
    const torchMat =
      biome === "lava_volcano" || biome === "jungle" || biome === "ruins"
        ? createOwnedMaterial({
            color: new THREE.Color("#fde047"),
            emissive: new THREE.Color(biome === "ruins" ? "#10b981" : "#f97316"),
            emissiveIntensity: 1.05,
            roughness: 0.25,
          })
        : null;
    const vineMat = isJungleLike ? createOwnedMaterial({ color: "#2d6e32", roughness: 0.88 }) : null;
    const vineLeafMat = isJungleLike ? createOwnedMaterial({ color: "#52d166", roughness: 0.68 }) : null;
    const fernMat =
      isJungleLike || biome === "ruins"
        ? createOwnedMaterial({ color: "#3d9c40", roughness: 0.82 })
        : null;

    const rng = mulberry32Tex(9017 + (course.level || 1) * 131);

    for (let i = 0; i < course.sideWalls.length; i++) {
      const sw = course.sideWalls[i];
      const segGrp = new THREE.Group();
      segGrp.position.set(sw.x, 0, sw.z);
      segGrp.rotation.y = sw.yaw || 0;

      if (sw.kind === "skirt") {
        const skirtGeo = scaleBoxUvs(
          new THREE.BoxGeometry(sw.width, sw.height, sw.length),
          sw.width,
          sw.height,
          sw.length,
          4.0,
        );
        const skirt = new THREE.Mesh(skirtGeo, texPack.curbMat);
        skirt.position.set(0, sw.y + sw.height * 0.5, 0);
        segGrp.add(skirt);
        grp.add(segGrp);
        continue;
      }

      if (sw.kind === "ramp_bank") {
        const skirtH = 11.5;
        const midY = sw.midY ?? sw.hostY;
        const slopeAngle = sw.slopeAngle || 0;
        const bankGeo = scaleBoxUvs(
          new THREE.BoxGeometry(sw.width, skirtH, sw.length),
          sw.width,
          skirtH,
          sw.length,
          4.5,
        );
        const bank = new THREE.Mesh(bankGeo, texPack.wallMat);
        bank.position.set(0, midY + sw.riseAbove - skirtH * 0.5, 0);
        bank.rotation.x = slopeAngle;
        bank.receiveShadow = !isSoftwareGl;
        segGrp.add(bank);

        const capGeo = scaleBoxUvs(
          new THREE.BoxGeometry(sw.width + 0.45, 0.58, sw.length + 0.3),
          sw.width + 0.45,
          0.58,
          sw.length + 0.3,
          4.0,
        );
        const turf = new THREE.Mesh(capGeo, texPack.capMat);
        turf.position.set(0, midY + sw.riseAbove + 0.27, 0);
        turf.rotation.x = slopeAngle;
        turf.receiveShadow = !isSoftwareGl;
        segGrp.add(turf);
        grp.add(segGrp);
        continue;
      }

      if (sw.kind === "curb") {
        const curbTopY = sw.hostY + sw.riseAbove;
        const curbTotalH = sw.riseAbove + 4.8;
        const curbGeo = scaleBoxUvs(
          new THREE.BoxGeometry(sw.width, curbTotalH, sw.length),
          sw.width,
          curbTotalH,
          sw.length,
          3.8,
        );
        const curb = new THREE.Mesh(curbGeo, texPack.curbMat);
        curb.position.set(0, curbTopY - curbTotalH * 0.5, 0);
        curb.castShadow = !isSoftwareGl;
        curb.receiveShadow = !isSoftwareGl;
        segGrp.add(curb);

        const curbCapGeo = scaleBoxUvs(
          new THREE.BoxGeometry(sw.width + 0.24, 0.28, sw.length + 0.14),
          sw.width + 0.24,
          0.28,
          sw.length + 0.14,
          3.4,
        );
        const curbCap = new THREE.Mesh(curbCapGeo, texPack.capMat);
        curbCap.position.set(0, curbTopY + 0.12, 0);
        curbCap.receiveShadow = !isSoftwareGl;
        segGrp.add(curbCap);

        if (sw.hasPalisade) {
          const fenceH = 1.65;
          const fenceLen = Math.min(sw.length - 1.2, 12.0);
          const fenceGeo = scaleBoxUvs(
            new THREE.BoxGeometry(0.42, fenceH, fenceLen),
            0.42,
            fenceH,
            fenceLen,
            2.8,
            2.2,
          );
          const fence = new THREE.Mesh(fenceGeo, texPack.woodMat);
          fence.position.set(0, curbTopY + 0.24 + fenceH * 0.5, 0);
          fence.castShadow = !isSoftwareGl;
          segGrp.add(fence);
        }
        grp.add(segGrp);
        continue;
      }

      // Outer stepped canyon cliff / temple wall rendered directly from collider bounds
      const riseAbove = sw.riseAbove;
      const cliffTopY = sw.hostY + riseAbove;
      const cliffTotalH = cliffTopY - sw.y;
      const cliffGeo = scaleBoxUvs(
        new THREE.BoxGeometry(sw.width, cliffTotalH, sw.length),
        sw.width,
        cliffTotalH,
        sw.length,
        5.2,
        4.6,
      );
      const cliff = new THREE.Mesh(cliffGeo, texPack.wallMat);
      cliff.position.set(0, sw.y + cliffTotalH * 0.5, 0);
      cliff.castShadow = !isSoftwareGl;
      cliff.receiveShadow = !isSoftwareGl;
      segGrp.add(cliff);

      const capGeo = scaleBoxUvs(
        new THREE.BoxGeometry(sw.width + 0.55, 0.72, sw.length + 0.4),
        sw.width + 0.55,
        0.72,
        sw.length + 0.4,
        4.4,
      );
      const cliffCap = new THREE.Mesh(capGeo, texPack.capMat);
      cliffCap.position.set(0, cliffTopY + 0.32, 0);
      cliffCap.receiveShadow = !isSoftwareGl;
      segGrp.add(cliffCap);

      // Temple buttress pillars, torches & foliage seated along the inner face of the outer cliff
      const innerFaceX = -sw.side * (sw.width * 0.5 - 0.45);
      const pillarStep = Math.max(9.5, sw.length * 0.5);
      for (let zOff = -sw.length * 0.42; zOff <= sw.length * 0.42; zOff += pillarStep) {
        const pHeight = riseAbove + 1.45 + (sw.isFinish ? 2.4 : rng() * 0.95);
        const pGeo = scaleBoxUvs(
          new THREE.BoxGeometry(1.55, pHeight + 3.2, 1.55),
          1.55,
          pHeight + 3.2,
          1.55,
          3.0,
        );
        const pillar = new THREE.Mesh(pGeo, texPack.curbMat);
        pillar.position.set(innerFaceX, sw.hostY + pHeight - (pHeight + 3.2) * 0.5, zOff);
        pillar.castShadow = !isSoftwareGl;
        segGrp.add(pillar);

        const pCap = new THREE.Mesh(
          scaleBoxUvs(new THREE.BoxGeometry(1.9, 0.42, 1.9), 1.9, 0.42, 1.9, 2.5),
          texPack.capMat,
        );
        pCap.position.set(innerFaceX, sw.hostY + pHeight + 0.2, zOff);
        segGrp.add(pCap);

        if (torchMat && (sw.isFinish || (i % 3 === 0 && zOff <= 0.1))) {
          const brazier = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.85, 0.65), torchMat);
          brazier.position.set(innerFaceX, sw.hostY + pHeight + 0.82, zOff);
          segGrp.add(brazier);
        }

        if (fernMat && !sw.isFinish && rng() > 0.45) {
          const tuft = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.72, 1.8), fernMat);
          tuft.position.set(innerFaceX + sw.side * 1.15, cliffTopY + 0.95, zOff + 1.6);
          tuft.rotation.y = rng() * Math.PI;
          segGrp.add(tuft);
        }
      }

      if (vineMat && vineLeafMat && sw.length >= 7 && i % 2 === 0) {
        const vPivot = new THREE.Group();
        vPivot.position.set(-sw.side * (sw.width * 0.5 + 0.08), cliffTopY + 0.08, (rng() - 0.5) * sw.length * 0.5);
        const vLen = Math.min(3.8, riseAbove + 1.2) + rng() * 1.1;
        const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.2, vLen, 0.2), vineMat);
        stalk.position.y = -vLen * 0.5;
        const bud = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.3), vineLeafMat);
        bud.position.y = -vLen + 0.25;
        vPivot.add(stalk, bud);
        segGrp.add(vPivot);
        scenicVines.push({ mesh: vPivot, phase: i * 0.8 + sw.side });
      }

      grp.add(segGrp);
    }

    return grp;
  }

  function buildClimbBackdropNode(zone, theme, texPack) {
    const grp = new THREE.Group();
    grp.position.set(zone.x, 0, zone.z);
    grp.rotation.y = zone.yaw || 0;

    const wallW = zone.length + 14;
    const wallH = (zone.yTop - zone.yBase) + 12.5;
    const wallY = zone.yBase - 3.8 + wallH * 0.5;
    const backX = -zone.corridorWidth * 0.5 - 1.75;

    const biome = zone.biome || "default";
    const variant = zone.variant || "classic";
    const palette =
      biome === "jungle"
        ? variant === "canopy_bounce"
          ? { wall: "#b6cfad", trim: "#5b7d42", arch: "#4b6b3a", arrow: zone.accentColor || "#a3e635", emissive: "#65a30d", cap: "#3f7d3a" }
          : variant === "vine_switchback"
            ? { wall: "#9fc4a2", trim: "#3e6945", arch: "#2f573a", arrow: zone.accentColor || "#facc15", emissive: "#ca8a04", cap: "#2f6c3c" }
            : { wall: "#b5b09a", trim: "#687354", arch: "#4d5946", arrow: zone.accentColor || "#f59e0b", emissive: "#d97706", cap: "#4b603d" }
        : biome === "ice_cave"
          ? { wall: "#c2e4ff", trim: "#93c5fd", arch: "#2c5882", arrow: zone.accentColor || "#7dd3fc", emissive: "#38bdf8", cap: "#bae6fd" }
          : biome === "lava_volcano"
            ? { wall: "#c29285", trim: "#52231e", arch: "#401d19", arrow: zone.accentColor || "#fb923c", emissive: "#ff6a00", cap: "#6c2419" }
            : biome === "ruins"
              ? { wall: "#e3cfa6", trim: "#d6b87c", arch: "#7d6746", arrow: zone.accentColor || "#34d399", emissive: "#10b981", cap: "#e7d29b" }
              : { wall: "#d4c4ac", trim: theme.trackTrim, arch: "#334155", arrow: zone.accentColor || "#5ce6db", emissive: "#22d3ee", cap: theme.trackTrim };

    const wallMat = texPack
      ? createOwnedMaterial({
          map: texPack.wallMat.map,
          bumpMap: texPack.wallMat.bumpMap,
          bumpScale: 0.28,
          color: palette.wall,
          roughness: biome === "ice_cave" ? 0.38 : 0.86,
          metalness: biome === "ice_cave" ? 0.16 : 0.06,
        })
      : createOwnedMaterial({ color: palette.wall, roughness: 0.84, metalness: biome === "ice_cave" ? 0.18 : 0.08 });
    const trimMat = texPack
      ? texPack.curbMat
      : createOwnedMaterial({ color: palette.trim, roughness: 0.58, metalness: 0.14 });
    const archMat = createOwnedMaterial({ color: palette.arch, roughness: 0.72, metalness: 0.1 });
    const capMat = texPack
      ? texPack.capMat
      : createOwnedMaterial({ color: palette.cap, roughness: biome === "ice_cave" ? 0.32 : 0.72, metalness: biome === "ice_cave" ? 0.2 : 0.06 });
    const arrowMat = createOwnedMaterial({
      color: new THREE.Color(palette.arrow),
      emissive: new THREE.Color(palette.emissive),
      emissiveIntensity: 0.72,
      roughness: 0.28,
    });

    const backdropGeo = scaleBoxUvs(new THREE.BoxGeometry(1.15, wallH, wallW), 1.15, wallH, wallW, 5.2, 4.8);
    const backdrop = new THREE.Mesh(backdropGeo, wallMat);
    backdrop.position.set(backX, wallY, 0);
    backdrop.receiveShadow = !isSoftwareGl;
    grp.add(backdrop);

    // Architectural stone buttresses, alcoves & glowing climb chevrons along the multi-tier 2D tower
    const vineMat = (biome === "jungle" || biome === "default") ? createOwnedMaterial({ color: "#2d6e32", roughness: 0.86 }) : null;
    const vineLeafMat = (biome === "jungle" || biome === "default") ? createOwnedMaterial({ color: "#4ade80", roughness: 0.65 }) : null;
    const torchMat =
      variant === "totem_gauntlet" || biome === "lava_volcano" || biome === "default"
        ? createOwnedMaterial({
            color: new THREE.Color("#fde047"),
            emissive: new THREE.Color("#f97316"),
            emissiveIntensity: 1.05,
            roughness: 0.25,
          })
        : null;

    const pillarGeo = scaleBoxUvs(new THREE.BoxGeometry(1.55, wallH + 0.6, 1.45), 1.55, wallH + 0.6, 1.45, 3.6);
    let colIdx = 0;
    for (let zOff = -wallW * 0.45; zOff <= wallW * 0.45; zOff += 8.2) {
      const pillar = new THREE.Mesh(pillarGeo, trimMat);
      pillar.position.set(backX + 0.28, wallY, zOff);
      grp.add(pillar);

      const alcove = new THREE.Mesh(new THREE.BoxGeometry(0.45, wallH * 0.55, 4.4), archMat);
      alcove.position.set(backX + 0.48, wallY - 1.2, zOff + 4.1);
      grp.add(alcove);

      for (let yOff = zone.yBase + 2.5; yOff <= zone.yTop + 2.0; yOff += 5.2) {
        const lBar = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.15, 0.32), arrowMat);
        lBar.position.set(backX + 0.72, yOff, zOff - 0.34);
        lBar.rotation.x = 0.55;
        const rBar = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.15, 0.32), arrowMat);
        rBar.position.set(backX + 0.72, yOff, zOff + 0.34);
        rBar.rotation.x = -0.55;
        grp.add(lBar, rBar);
      }

      if ((biome === "jungle" || biome === "default") && vineMat && vineLeafMat && colIdx % 2 === 0) {
        const vPivot = new THREE.Group();
        vPivot.position.set(backX + 0.95, zone.yTop + 7.7, zOff + 2.1);
        const vLen = 5.4 + (colIdx % 3) * 2.1;
        const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.22, vLen, 0.22), vineMat);
        stalk.position.y = -vLen * 0.5;
        const bud = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.36), vineLeafMat);
        bud.position.y = -vLen + 0.3;
        vPivot.add(stalk, bud);
        grp.add(vPivot);
        scenicVines.push({ mesh: vPivot, phase: colIdx * 1.1 + (zone.x * 0.05) });
      }

      if (biome === "lava_volcano" && torchMat) {
        const lavaStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, wallH * 0.85, 0.42), torchMat);
        lavaStrip.position.set(backX + 0.78, wallY, zOff + 4.1);
        grp.add(lavaStrip);
      } else if ((variant === "totem_gauntlet" || biome === "default") && torchMat && colIdx % 2 === 1) {
        const flame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, 0.62), torchMat);
        flame.position.set(backX + 0.65, zone.yTop + 9.9, zOff);
        grp.add(flame);
      }
      colIdx++;
    }

    // Citadel battlements / biome roofline along top edge
    const cap = new THREE.Mesh(scaleBoxUvs(new THREE.BoxGeometry(1.95, 1.1, wallW + 0.8), 1.95, 1.1, wallW + 0.8, 4.2), capMat);
    cap.position.set(backX + 0.2, zone.yTop + 8.1, 0);
    grp.add(cap);
    for (let zOff = -wallW * 0.46; zOff <= wallW * 0.46; zOff += 5.0) {
      if (biome === "ice_cave") {
        const spireH = 1.6 + ((Math.round(Math.abs(zOff)) % 3) * 0.65);
        const spire = new THREE.Mesh(new THREE.BoxGeometry(1.2, spireH, 1.3), capMat);
        spire.position.set(backX + 0.2, zone.yTop + 8.6 + spireH * 0.5, zOff);
        grp.add(spire);
      } else {
        const merlon = new THREE.Mesh(
          new THREE.BoxGeometry(1.75, biome === "jungle" ? 1.1 : 1.4, biome === "jungle" ? 3.2 : 2.2),
          biome === "jungle" ? capMat : trimMat,
        );
        merlon.position.set(backX + 0.2, zone.yTop + 9.1, zOff);
        grp.add(merlon);
      }
    }

    return grp;
  }

  /** Builds a grounded timber-and-stone jungle arch with a real swinging leafy vine & golden grab ring. */
  function buildSwingableVineNode(vine, texPack) {
    const grp = new THREE.Group();
    grp.position.set(vine.pivotX, vine.pivotY, vine.pivotZ);
    grp.rotation.y = vine.yaw || 0;

    const beamMat = texPack?.woodMat || createOwnedMaterial({ color: "#6b4423", roughness: 0.88 });
    const stoneMat = texPack?.curbMat || createOwnedMaterial({ color: "#5c5b4f", roughness: 0.85 });
    const vineStemMat = createOwnedMaterial({ color: "#2d6a30", roughness: 0.78 });
    const leafMat = createOwnedMaterial({ color: "#4ade80", roughness: 0.58 });
    const gripMat = createOwnedMaterial({
      color: new THREE.Color("#fde047"),
      emissive: new THREE.Color("#f59e0b"),
      emissiveIntensity: 0.65,
      roughness: 0.28,
      metalness: 0.25,
    });

    const halfSpan = (vine.spanWidth || 22) * 0.5;
    // Two tall canyon support pillars descending into the gorge
    const pillarH = 26.0;
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(
        scaleBoxUvs(new THREE.BoxGeometry(1.75, pillarH, 1.75), 1.75, pillarH, 1.75, 4.0),
        stoneMat,
      );
      pillar.position.set(side * halfSpan, -pillarH * 0.5 + 0.9, 0);
      grp.add(pillar);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.85, 2.35), beamMat);
      cap.position.set(side * halfSpan, 0.85, 0);
      grp.add(cap);

      // Decorative moss & frond tufts capping each canyon post
      const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 0), leafMat);
      tuft.scale.set(1.25, 0.65, 1.25);
      tuft.position.set(side * halfSpan, 1.55, 0);
      grp.add(tuft);
    }

    // Thick overhead timber crossbar anchoring the vine
    const beamLen = halfSpan * 2 + 2.2;
    const beam = new THREE.Mesh(
      scaleBoxUvs(new THREE.BoxGeometry(beamLen, 0.95, 1.05), beamLen, 0.95, 1.05, 3.2),
      beamMat,
    );
    beam.position.set(0, 0.42, 0);
    grp.add(beam);

    // Hanging vine pivot matching getVineTipPositionAt(vine, t) via rotation.x = angle
    const swingPivot = new THREE.Group();
    grp.add(swingPivot);

    const knot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.6, 8), vineStemMat);
    knot.rotation.z = Math.PI * 0.5;
    swingPivot.add(knot);

    const segs = 6;
    const segLen = vine.length / segs;
    for (let s = 0; s < segs; s++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16 - s * 0.008, 0.19 - s * 0.008, segLen + 0.1, 7),
        vineStemMat,
      );
      seg.position.set(Math.sin(s * 1.1) * 0.06, -(s + 0.5) * segLen, 0);
      swingPivot.add(seg);

      // Spiral leafy sprigs along the vine
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.18, 0.42), leafMat);
      leaf.position.set(s % 2 === 0 ? 0.34 : -0.34, -(s + 0.55) * segLen, 0);
      leaf.rotation.z = s % 2 === 0 ? -0.45 : 0.45;
      swingPivot.add(leaf);
    }

    // Bright golden grab handle ring & berry knot at the tip
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.14, 8, 16), gripMat);
    ring.position.set(0, -vine.length, 0);
    swingPivot.add(ring);
    const gripBulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), gripMat);
    gripBulb.position.set(0, -vine.length + 0.28, 0);
    swingPivot.add(gripBulb);

    return { vine, grp, swingPivot, gripMat, ring };
  }

  /**
   * Builds non-blocking architectural framing matching each world level's title
   * (Blätterpfad, Lianen-Schlucht, Totem-Krone, Frosttunnel, Gletscherwippe, Eiskammer,
   *  Aschegrat, Magma-Kammer, Kraterkern, Säulenhof, Schattenhalle, Tempelspitze).
   */
  function buildLevelSignatureProps(course, theme, texPack) {
    const grp = new THREE.Group();
    const levelId = course.worldLevelId || "";
    if (!levelId) return grp;

    const isNearAny = (arr, x, z, r) => {
      for (const item of arr || []) {
        if (Math.hypot(x - item.x, z - item.z) < r) return true;
      }
      return false;
    };
    const isNearClimb = (x, y, z) => {
      for (const cz of course.climbZones || []) {
        if (Math.hypot(x - cz.x, z - cz.z) < Math.max(cz.length, cz.corridorWidth) * 0.9 + 14 && y >= cz.yBase - 8 && y <= cz.yTop + 14) {
          return true;
        }
      }
      return false;
    };

    const candidates = (course.platforms || []).filter((p) => {
      if (p.kind !== "static" && p.kind !== "ice" && p.kind !== "seesaw") return false;
      if (p.id.includes("corner") || p.id.includes("start") || p.id.includes("laneL") || p.id.includes("laneR")) return false;
      if (p.width < 12) return false;
      if (isNearClimb(p.x, p.y, p.z)) return false;
      if (isNearAny(course.gates, p.x, p.z, 11)) return false;
      if (isNearAny(course.choiceWalls, p.x, p.z, 11)) return false;
      if (isNearAny(course.wordSwitches, p.x, p.z, 14)) return false;
      return true;
    });

    const selected = candidates.filter((_, idx) => idx % 2 === 0).slice(0, 12);
    const stoneMat = texPack?.curbMat || createOwnedMaterial({ color: theme.trackTrim, roughness: 0.72 });
    const wallMat = texPack?.wallMat || createOwnedMaterial({ color: theme.trackAlt, roughness: 0.8 });
    const woodMat = texPack?.woodMat || createOwnedMaterial({ color: "#6b4423", roughness: 0.86 });

    const makeAnchor = (p, clearancePad = 1.9) => {
      const a = new THREE.Group();
      a.position.set(p.x, p.y, p.z);
      a.rotation.y = p.yaw || 0;
      grp.add(a);
      return { a, halfW: p.width * 0.5 + clearancePad };
    };

    if (levelId === "jungle-1") {
      // "Blätterpfad": lush overarching canopy leaf arches framing straightaways
      const leafDark = createOwnedMaterial({ color: "#2d6a30", roughness: 0.75 });
      const leafBright = createOwnedMaterial({ color: "#65a30d", roughness: 0.6 });
      for (const p of selected.slice(0, 9)) {
        const { a, halfW } = makeAnchor(p, 2.2);
        const h = 9.2;
        for (const side of [-1, 1]) {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, h, 7), woodMat);
          trunk.position.set(side * halfW, h * 0.5, 0);
          trunk.rotation.z = side * 0.14;
          a.add(trunk);
        }
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2.15, 1.35, 3.6), leafDark);
        canopy.position.set(0, h + 0.55, 0);
        a.add(canopy);
        for (let f = -1; f <= 1; f++) {
          const frond = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7, 0), f === 0 ? leafBright : leafDark);
          frond.scale.set(1.85, 0.52, 1.25);
          frond.position.set(f * (halfW * 0.52), h + 1.15, 0);
          a.add(frond);
        }
      }
    } else if (levelId === "jungle-2") {
      // "Lianen-Schlucht": canyon fern garlands & hanging decorative vines flanking ledges
      const fernMat = createOwnedMaterial({ color: "#22c55e", roughness: 0.68 });
      const vineMat = createOwnedMaterial({ color: "#15803d", roughness: 0.8 });
      for (const p of selected.slice(0, 10)) {
        const { a, halfW } = makeAnchor(p, 2.3);
        const h = 9.8;
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(1.0, h, 1.0), woodMat);
          post.position.set(side * halfW, h * 0.5, 0);
          a.add(post);
          const fern = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 0), fernMat);
          fern.scale.set(1.2, 0.65, 1.5);
          fern.position.set(side * (halfW - 0.5), h - 0.3, 0);
          a.add(fern);
          // Draping corner vine strand (safely off the track edge)
          const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 4.6, 6), vineMat);
          drape.position.set(side * (halfW - 1.1), h - 2.6, 0);
          a.add(drape);
        }
      }
    } else if (levelId === "jungle-3") {
      // "Totem-Krone": carved glowing totem colonnade + floating golden crown ring at the boss arena
      const glowMat = createOwnedMaterial({
        color: new THREE.Color("#facc15"),
        emissive: new THREE.Color("#d97706"),
        emissiveIntensity: 0.9,
        roughness: 0.3,
      });
      const tealMat = createOwnedMaterial({ color: "#14b8a6", roughness: 0.45 });
      for (const p of selected.slice(0, 9)) {
        const { a, halfW } = makeAnchor(p, 2.4);
        for (const side of [-1, 1]) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(1.5, 7.6, 1.5), stoneMat);
          col.position.set(side * halfW, 3.8, 0);
          a.add(col);
          const mask = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.6, 1.85), tealMat);
          mask.position.set(side * halfW, 6.2, 0);
          a.add(mask);
          const eye = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 1.98), glowMat);
          eye.position.set(side * halfW, 6.35, 0);
          a.add(eye);
        }
      }
      if (course.boss) {
        const arena = [...(course.platforms || [])].reverse().find((p) => p.kind === "static" && p.width >= 24);
        if (arena) {
          const crownRing = new THREE.Mesh(new THREE.TorusGeometry(Math.max(10, arena.width * 0.46), 0.45, 8, 28), glowMat);
          crownRing.rotation.x = Math.PI * 0.5;
          crownRing.position.set(arena.x, arena.y + 9.8, arena.z);
          grp.add(crownRing);
          sigPulseObjects.push({ mesh: crownRing, kind: "spin_y", speed: 0.45, baseY: arena.y + 9.8 });
        }
      }
    } else if (levelId === "ice_cave-1") {
      // "Frosttunnel": frosted crystalline archway ribs spanning straightaways
      const iceArchMat = createOwnedMaterial({
        color: "#bae6fd",
        emissive: "#0284c7",
        emissiveIntensity: 0.25,
        roughness: 0.2,
        metalness: 0.15,
        transparent: true,
        opacity: 0.78,
      });
      for (const p of selected.slice(0, 10)) {
        const { a, halfW } = makeAnchor(p, 2.2);
        const h = 9.4;
        const arch = new THREE.Mesh(new THREE.TorusGeometry(halfW, 0.95, 7, 16, Math.PI), iceArchMat);
        arch.position.set(0, 1.8, 0);
        a.add(arch);
        for (const side of [-1, 1]) {
          const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.1, 6), iceArchMat);
          icicle.rotation.x = Math.PI;
          icicle.position.set(side * (halfW * 0.48), h - 0.1, 0);
          a.add(icicle);
        }
      }
    } else if (levelId === "ice_cave-2") {
      // "Gletscherwippe": towering glacier spire pylons flanking seesaw spans
      const spireMat = createOwnedMaterial({ color: "#7dd3fc", roughness: 0.24, metalness: 0.18 });
      const seesawTargets = (course.platforms || []).filter((p) => p.kind === "seesaw" || p.kind === "ice").slice(0, 10);
      for (const p of seesawTargets.length ? seesawTargets : selected.slice(0, 8)) {
        const { a, halfW } = makeAnchor(p, 3.0);
        for (const side of [-1, 1]) {
          const spire = new THREE.Mesh(new THREE.ConeGeometry(1.6, 11.2, 6), spireMat);
          spire.position.set(side * halfW, 5.2, 0);
          a.add(spire);
        }
      }
    } else if (levelId === "ice_cave-3") {
      // "Eiskammer": grand crystal vault arches framing chamber & boss arena
      const vaultMat = createOwnedMaterial({
        color: "#e0f2fe",
        emissive: "#38bdf8",
        emissiveIntensity: 0.35,
        roughness: 0.18,
        metalness: 0.22,
      });
      for (const p of selected.slice(0, 9)) {
        const { a, halfW } = makeAnchor(p, 2.6);
        const rib = new THREE.Mesh(new THREE.TorusGeometry(halfW + 0.5, 0.72, 6, 18, Math.PI), vaultMat);
        rib.position.set(0, 1.5, 0);
        a.add(rib);
      }
    } else if (levelId === "lava_volcano-1") {
      // "Aschegrat": jagged basalt ridge spikes & glowing magma fissure veins
      const basaltMat = createOwnedMaterial({ color: "#2b1d1c", roughness: 0.92 });
      const emberMat = createOwnedMaterial({
        color: new THREE.Color("#fb923c"),
        emissive: new THREE.Color("#ea580c"),
        emissiveIntensity: 1.05,
        roughness: 0.35,
      });
      for (const p of selected.slice(0, 11)) {
        const { a, halfW } = makeAnchor(p, 2.6);
        for (const side of [-1, 1]) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(1.65, 8.8, 5), basaltMat);
          spike.position.set(side * halfW, 3.8, 0);
          spike.rotation.z = side * -0.18;
          a.add(spike);
          const vein = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.6, 0.42), emberMat);
          vein.position.set(side * (halfW - 0.8), 2.1, 0);
          a.add(vein);
        }
      }
    } else if (levelId === "lava_volcano-2") {
      // "Magma-Kammer": flaming obsidian chamber pillars & ember lintels
      const obsMat = createOwnedMaterial({ color: "#1c1314", roughness: 0.78, metalness: 0.12 });
      const magmaMat = createOwnedMaterial({
        color: new THREE.Color("#f97316"),
        emissive: new THREE.Color("#dc2626"),
        emissiveIntensity: 1.1,
        roughness: 0.3,
      });
      for (const p of selected.slice(0, 9)) {
        const { a, halfW } = makeAnchor(p, 2.4);
        const h = 9.4;
        for (const side of [-1, 1]) {
          const pil = new THREE.Mesh(new THREE.BoxGeometry(1.6, h, 1.6), obsMat);
          pil.position.set(side * halfW, h * 0.5, 0);
          a.add(pil);
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.72, 10, 8), magmaMat);
          orb.position.set(side * (halfW - 0.9), 6.0, 0);
          a.add(orb);
        }
        const arch = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2.15, 0.85, 1.35), obsMat);
        arch.position.set(0, h + 0.25, 0);
        a.add(arch);
      }
    } else if (levelId === "lava_volcano-3") {
      // "Kraterkern": blazing caldera monolith ring around the boss & final approach
      const monolithMat = createOwnedMaterial({ color: "#271715", roughness: 0.88 });
      const coreGlowMat = createOwnedMaterial({
        color: new THREE.Color("#fde047"),
        emissive: new THREE.Color("#f97316"),
        emissiveIntensity: 1.2,
        roughness: 0.25,
      });
      for (const p of selected.slice(0, 9)) {
        const { a, halfW } = makeAnchor(p, 2.6);
        for (const side of [-1, 1]) {
          const mono = new THREE.Mesh(new THREE.BoxGeometry(1.85, 10.2, 1.85), monolithMat);
          mono.position.set(side * halfW, 5.1, 0);
          mono.rotation.z = side * 0.08;
          a.add(mono);
          const rune = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.2, 0.42), coreGlowMat);
          rune.position.set(side * (halfW - 0.9), 5.0, 0);
          a.add(rune);
        }
      }
    } else if (levelId === "ruins-1") {
      // "Säulenhof": grand fluted sandstone colonnade rows flanking the courtyard
      for (const p of selected.slice(0, 11)) {
        const { a, halfW } = makeAnchor(p, 2.2);
        for (const side of [-1, 1]) {
          const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.84, 7.2, 10), wallMat);
          shaft.position.set(side * halfW, 3.6, 0);
          a.add(shaft);
          const base = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.75, 2.0), stoneMat);
          base.position.set(side * halfW, 0.37, 0);
          a.add(base);
          const capital = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.75, 2.1), stoneMat);
          capital.position.set(side * halfW, 7.3, 0);
          a.add(capital);
        }
      }
    } else if (levelId === "ruins-2") {
      // "Schattenhalle": ancient stone lintel beams overhead creating dramatic shadow rhythm
      for (const p of selected.slice(0, 10)) {
        const { a, halfW } = makeAnchor(p, 2.2);
        const h = 9.0;
        for (const side of [-1, 1]) {
          const pil = new THREE.Mesh(new THREE.BoxGeometry(1.4, h, 1.4), wallMat);
          pil.position.set(side * halfW, h * 0.5, 0);
          a.add(pil);
        }
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2.2, 1.25, 2.2), stoneMat);
        lintel.position.set(0, h + 0.4, 0);
        a.add(lintel);
      }
    } else if (levelId === "ruins-3") {
      // "Tempelspitze": golden-tipped sandstone obelisks lining the apex run
      const goldTipMat = createOwnedMaterial({
        color: new THREE.Color("#facc15"),
        emissive: new THREE.Color("#ca8a04"),
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.65,
      });
      for (const p of selected.slice(0, 10)) {
        const { a, halfW } = makeAnchor(p, 2.4);
        for (const side of [-1, 1]) {
          const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.15, 8.6, 4), wallMat);
          obelisk.rotation.y = Math.PI * 0.25;
          obelisk.position.set(side * halfW, 4.3, 0);
          a.add(obelisk);
          const apex = new THREE.Mesh(new THREE.ConeGeometry(0.76, 1.9, 4), goldTipMat);
          apex.rotation.y = Math.PI * 0.25;
          apex.position.set(side * halfW, 9.5, 0);
          a.add(apex);
        }
      }
    }

    return grp;
  }

  // ---------------- Level Loading & State Transitions ----------------

  function resetRunnerToPoint(pos) {
    player.x = pos.x;
    player.y = pos.y + 0.08;
    player.z = pos.z;
    player.vx = 0;
    player.vy = 0;
    player.vz = 0;
    player.yaw = pos.yaw || 0;
    camYaw = player.yaw;
    camOrbitYawOffset = 0;
    player.grounded = true;
    player.groundY = pos.y;
    player.standingPlatformId = null;
    player.jumpsRemaining = 2;
    player.flipTimer = 0;
    player.isSprinting = false;
    player.coyoteTimer = COYOTE_TIME;
    player.jumpBufferTimer = 0;
    player.launchLockTimer = 0;
    player.wallSlideTimer = 0;
    player.wallTouchNormal = null;
    player.jumpedFromIce = false;
    player.boostTimer = 0;
    player.knockTimer = 0;
    player.knockdownTimer = 0;
    player.hitCooldown = 0;
    player.jumpPadCooldown = 0;
    player.vineId = null;
    player.vineCooldown = 0;
    player.lastVineId = null;
    player.lastVineCooldown = 0;
    player.squashY = 1;
    player.squashXZ = 1;
    localRig.root.position.set(player.x, player.y, player.z);
    localRig.root.rotation.x = 0;
    localRig.root.scale.set(1, 1, 1);
    localRig.applyPose({ dt: 0.016, t: 0, yaw: player.yaw, speed: 0, anim: "idle" });
  }

  function rebuildDebugHitboxes() {
    disposeGroupResources(debugHitboxGroup);
    debugPlayerHitbox = null;
    debugDynamicHitboxes = [];
    if (!debugShowHitboxes || !currentCourse) {
      debugHitboxGroup.visible = false;
      return;
    }
    debugHitboxGroup.visible = true;

    const addWireBox = (w, h, l, colorHex, x, y, z, yaw = 0) => {
      const boxGeo = new THREE.BoxGeometry(Math.max(0.15, w), Math.max(0.15, h), Math.max(0.15, l));
      const edgesGeo = new THREE.EdgesGeometry(boxGeo);
      boxGeo.dispose();
      const mat = new THREE.LineBasicMaterial({ color: colorHex });
      mat.userData.ownedByCourse = true;
      const line = new THREE.LineSegments(edgesGeo, mat);
      line.position.set(x, y, z);
      line.rotation.y = yaw;
      debugHitboxGroup.add(line);
      return line;
    };

    // Player cylinder/AABB
    debugPlayerHitbox = addWireBox(
      PLAYER_RADIUS * 2,
      PLAYER_HEIGHT,
      PLAYER_RADIUS * 2,
      "#22d3ee",
      player.x,
      player.y + PLAYER_HEIGHT * 0.5,
      player.z,
      player.yaw,
    );

    // Enemies & Bosses
    for (const en of enemyNodes) {
      const mesh = addWireBox(
        en.enemy.radius * 2,
        en.enemy.height,
        en.enemy.radius * 2,
        en.enemy.isBoss ? "#facc15" : "#ff4fd8",
        en.enemy.x,
        en.enemy.y + en.enemy.height * 0.5,
        en.enemy.z,
        en.enemy.yaw || 0,
      );
      debugDynamicHitboxes.push({ kind: "enemy", node: en, mesh });
    }

    // Obstacles
    for (const obs of currentCourse.obstacles || []) {
      if (obs.kind === "spinner") {
        const mesh = addWireBox(
          (obs.armRadius || 4.0) * 2,
          obs.barHeight || 0.75,
          obs.armThickness || 0.75,
          "#fb923c",
          obs.x,
          obs.y + 0.65,
          obs.z,
          0,
        );
        debugDynamicHitboxes.push({ kind: "spinner", obs, mesh });
      } else if (obs.kind === "pendulum") {
        const r = obs.hammerRadius || 1.1;
        const mesh = addWireBox(r * 2, r * 2, r * 2, "#fb923c", obs.x, obs.y + 1.2, obs.z, obs.yaw || 0);
        debugDynamicHitboxes.push({ kind: "pendulum", obs, mesh });
      } else if (obs.kind === "piston") {
        const mesh = addWireBox(
          obs.width || 2.6,
          obs.height || 2.4,
          obs.length || 3.2,
          "#f87171",
          obs.x,
          obs.y + (obs.height || 2.4) * 0.5,
          obs.z,
          obs.yaw || 0,
        );
        debugDynamicHitboxes.push({ kind: "piston", obs, mesh });
      } else if (obs.kind === "spike_trap") {
        addWireBox(obs.width || 7.2, obs.spikeHeight || 1.35, obs.length || 4.0, "#ef4444", obs.x, obs.y + 0.68, obs.z, obs.yaw || 0);
      } else if (obs.kind === "laser_trap") {
        const mesh = addWireBox(
          obs.laserSpan || 14.0,
          0.7,
          0.7,
          "#ef4444",
          obs.x,
          obs.y + (obs.laserHeight || 1.05),
          obs.z,
          obs.yaw || 0,
        );
        debugDynamicHitboxes.push({ kind: "laser_trap", obs, mesh });
      } else if (obs.kind === "bumper") {
        const r = obs.radius || 1.45;
        addWireBox(r * 2, 2.0, r * 2, "#fb7185", obs.x, obs.y + 1.0, obs.z, 0);
      } else if (obs.kind === "boost" || obs.kind === "jumppad") {
        addWireBox(obs.width || 5.0, 0.6, obs.length || 4.2, "#34d399", obs.x, obs.y + 0.3, obs.z, obs.yaw || 0);
      } else if (obs.kind === "dart_trap") {
        addWireBox(obs.laserSpan || 18.0, 0.9, 1.0, "#84cc16", obs.x, obs.y + (obs.laserHeight || 0.95), obs.z, obs.yaw || 0);
      } else if (obs.kind === "falling_icicle") {
        const r = obs.radius || 1.45;
        addWireBox(r * 2, obs.dropHeight || 8.6, r * 2, "#38bdf8", obs.x, obs.y + (obs.dropHeight || 8.6) * 0.5, obs.z, obs.yaw || 0);
      } else if (obs.kind === "flame_jet") {
        const r = obs.radius || 1.75;
        addWireBox(r * 2, obs.height || 5.4, r * 2, "#f97316", obs.x, obs.y + (obs.height || 5.4) * 0.5, obs.z, obs.yaw || 0);
      } else if (obs.kind === "crushing_slab") {
        addWireBox(obs.width || 7.8, obs.height || 2.2, obs.length || 4.2, "#f59e0b", obs.x, obs.y + (obs.height || 2.2) * 0.5, obs.z, obs.yaw || 0);
      }
    }

    // Solid & wall-jump walls
    for (const wall of currentCourse.walls || []) {
      addWireBox(
        wall.width,
        wall.height,
        wall.length,
        wall.wallJump ? "#38bdf8" : "#94a3b8",
        wall.x,
        wall.y + wall.height * 0.5,
        wall.z,
        wall.yaw || 0,
      );
    }

    // Solid Crash-style corridor side walls
    for (const sw of currentCourse.sideWalls || []) {
      if (!sw.solid) continue;
      addWireBox(
        sw.width,
        sw.height,
        sw.length,
        sw.kind === "curb" ? "#a3e635" : "#fbbf24",
        sw.x,
        sw.y + sw.height * 0.5,
        sw.z,
        sw.yaw || 0,
      );
    }

    // Swingable vine grab hitboxes
    for (const vn of vineNodes) {
      const mesh = addWireBox(2.8, 2.8, 2.8, "#4ade80", vn.vine.pivotX, vn.vine.pivotY - vn.vine.length, vn.vine.pivotZ, vn.vine.yaw || 0);
      debugDynamicHitboxes.push({ kind: "vine", node: vn, mesh });
    }

    // Finish Crown Trigger Zone
    if (currentCourse.finish) {
      const f = currentCourse.finish;
      addWireBox(f.width || 22, 4.5, 6.0, "#facc15", f.x, f.y + 2.25, f.z, f.yaw || 0);
    }
  }

  function updateDebugHitboxes() {
    if (!debugShowHitboxes || !debugHitboxGroup.visible || !currentCourse) return;
    if (debugPlayerHitbox) {
      debugPlayerHitbox.position.set(player.x, player.y + PLAYER_HEIGHT * 0.5, player.z);
      debugPlayerHitbox.rotation.y = player.yaw;
    }
    for (const item of debugDynamicHitboxes) {
      if (item.kind === "enemy") {
        if (defeatedEnemyIds.has(item.node.enemy.id)) {
          item.mesh.visible = false;
          continue;
        }
        item.mesh.visible = true;
        const es = getEnemyStateAt(item.node.enemy, courseTime);
        item.mesh.position.set(es.x, es.y + item.node.enemy.height * 0.5, es.z);
        item.mesh.rotation.y = es.yaw;
      } else if (item.kind === "spinner") {
        item.mesh.rotation.y = -getSpinnerAngle(item.obs, courseTime);
      } else if (item.kind === "pendulum") {
        const hp = getPendulumHammerPos(item.obs, courseTime);
        item.mesh.position.set(hp.x, hp.y, hp.z);
      } else if (item.kind === "piston") {
        const st = getPistonStateAt(item.obs, courseTime);
        const { rx, rz } = forwardVec(item.obs.yaw || 0);
        item.mesh.position.set(
          item.obs.x + rx * st.headLat,
          item.obs.y + (item.obs.height || 2.4) * 0.5,
          item.obs.z + rz * st.headLat,
        );
      } else if (item.kind === "laser_trap") {
        const st = getLaserTrapStateAt(item.obs, courseTime);
        const { fx, fz } = forwardVec(item.obs.yaw || 0);
        item.mesh.visible = st.active || st.telegraph;
        item.mesh.position.set(
          item.obs.x + fx * st.beamOffsetFwd,
          item.obs.y + (item.obs.laserHeight || 1.05),
          item.obs.z + fz * st.beamOffsetFwd,
        );
      } else if (item.kind === "vine") {
        const tip = getVineTipPositionAt(item.node.vine, courseTime);
        item.mesh.position.set(tip.x, tip.y, tip.z);
      }
    }
  }

  function loadCourseLevel(levelNum, worldOptions = null) {
    disposeGroupResources(courseGroup);
    disposeGroupResources(debugHitboxGroup);
    debugPlayerHitbox = null;
    debugDynamicHitboxes = [];
    movingPlatformMeshes = [];
    crumblingPlatformNodes = [];
    seesawPlatformMeshes = [];
    conveyorPlatformMeshes = [];
    bridgeSegmentNodes = [];
    collapsedPlatformIds = new Set();
    activatedCheckpointIds = new Set();
    spinnerObjects = [];
    pendulumObjects = [];
    pistonObjects = [];
    spikeTrapObjects = [];
    laserTrapObjects = [];
    dartTrapObjects = [];
    icicleTrapObjects = [];
    flameJetObjects = [];
    crushingSlabObjects = [];
    bumperObjects = [];
    enemyNodes = [];
    defeatedEnemyIds = new Set();
    if (starInst) {
      scene.remove(starInst);
      starInst.dispose?.();
      starInst = null;
    }
    starObjects = [];
    platformNodeMap = new Map();
    semanticGateEffects = new Map();
    tntCrateNodes = [];
    vocabOrbNodes = [];
    gateObjects = [];
    choiceWallNodes = [];
    wordSwitchNodes = [];
    boostPadObjects = [];
    jumpPadObjects = [];
    scenicPropBalloons = [];
    scenicVines = [];
    vineNodes = [];
    sigPulseObjects = [];
    jungleFireflies = null;
    jungleFireflyData = [];
    finishLockBarrier = null;
    finishCrownMesh = null;
    finishArchSignMat = null;

    currentLevel = Math.max(1, Math.min(7, Math.trunc(levelNum || 1)));
    lastWorldOptions = worldOptions || null;
    currentCourse = buildRunnerCourse(currentLevel, lastWorldOptions || undefined);
    soundFX.setWorldMusicSlot(currentCourse.musicSlot || null);

    // Apply level sky, fog & water theme
    const { theme } = currentCourse;
    skyUniforms.uTopColor.value.set(theme.skyTop);
    skyUniforms.uHorizonColor.value.set(theme.skyHorizon);
    scene.fog = new THREE.Fog(theme.fogColor, theme.fogNear ?? 68, theme.fogFar ?? 250);
    waterMat.color.set(theme.waterColor);

    // Generate seamless procedural biome textures for walls, cliffs, curbs, decks & wood fences
    const maxAniso = renderer.capabilities.getMaxAnisotropy?.() || 4;
    const texPack = createBiomeTexturePack(currentCourse.worldId, theme, maxAniso, createOwnedMaterial);

    // Build platforms
    for (const p of currentCourse.platforms) {
      const node = buildPlatformNode(p, theme, texPack);
      courseGroup.add(node);
      platformNodeMap.set(p.id, { mesh: node, platform: p, baseY: node.position.y });
      if (p.kind === "moving") {
        movingPlatformMeshes.push({ mesh: node, platform: p });
      } else if (p.kind === "crumbling" || p.kind === "hex") {
        crumblingPlatformNodes.push({
          mesh: node,
          platform: p,
          state: "solid",
          timer: 0,
          respawnAt: 0,
        });
      }
    }

    // Build wall-jump walls & tower dividers
    for (const wall of currentCourse.walls || []) {
      courseGroup.add(buildWallNode(wall, theme, texPack));
    }

    // Build obstacles
    for (const obs of currentCourse.obstacles) {
      if (obs.kind === "spinner") {
        const sp = buildSpinnerNode(obs, theme);
        courseGroup.add(sp.grp);
        spinnerObjects.push(sp);
      } else if (obs.kind === "pendulum") {
        const pd = buildPendulumNode(obs, theme);
        courseGroup.add(pd.grp);
        pendulumObjects.push(pd);
      } else if (obs.kind === "piston") {
        const ps = buildPistonNode(obs, theme);
        courseGroup.add(ps.grp);
        pistonObjects.push(ps);
      } else if (obs.kind === "spike_trap") {
        const st = buildSpikeTrapNode(obs);
        courseGroup.add(st.grp);
        spikeTrapObjects.push(st);
      } else if (obs.kind === "laser_trap") {
        const ls = buildLaserTrapNode(obs);
        courseGroup.add(ls.grp);
        laserTrapObjects.push(ls);
      } else if (obs.kind === "dart_trap") {
        const dt = buildDartTrapNode(obs);
        courseGroup.add(dt.grp);
        dartTrapObjects.push(dt);
      } else if (obs.kind === "falling_icicle") {
        const ic = buildFallingIcicleNode(obs);
        courseGroup.add(ic.grp);
        icicleTrapObjects.push(ic);
      } else if (obs.kind === "flame_jet") {
        const fj = buildFlameJetNode(obs);
        courseGroup.add(fj.grp);
        flameJetObjects.push(fj);
      } else if (obs.kind === "crushing_slab") {
        const cs = buildCrushingSlabNode(obs);
        courseGroup.add(cs.grp);
        crushingSlabObjects.push(cs);
      } else if (obs.kind === "bumper") {
        const bm = buildBumperNode(obs, theme);
        courseGroup.add(bm.grp);
        bumperObjects.push(bm);
      } else if (obs.kind === "boost") {
        const bp = buildBoostPadNode(obs);
        courseGroup.add(bp.mesh);
        boostPadObjects.push(bp);
      } else if (obs.kind === "jumppad") {
        const jp = buildJumpPadNode(obs);
        courseGroup.add(jp.grp);
        jumpPadObjects.push(jp);
      }
    }

    // Build biome-specific Crash-style patrolling & charging enemies / animals
    for (const enemy of currentCourse.enemies || []) {
      const en = buildEnemyNode(enemy, theme, currentCourse.worldId);
      courseGroup.add(en.grp);
      enemyNodes.push(en);
    }

    // Build collectible stars via a single InstancedMesh (1 draw call!)
    const starList = currentCourse.collectibles || [];
    if (starList.length > 0) {
      starInst = new THREE.InstancedMesh(starTemplateGeo, starTemplateMat, starList.length);
      starInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      starInst.frustumCulled = false;
      for (let i = 0; i < starList.length; i++) {
        const c = starList[i];
        starObjects.push(buildStarCollectible(c, i));
        starDummy.position.set(c.x, c.y, c.z);
        starDummy.rotation.set(0, 0, 0);
        starDummy.scale.setScalar(1);
        starDummy.updateMatrix();
        starInst.setMatrixAt(i, starDummy.matrix);
      }
      starInst.instanceMatrix.needsUpdate = true;
      scene.add(starInst);
    }
    currentMedals = computeTimeTrialMedals(currentCourse);
    loadSavedGhost();

    // Build 10s countdown TNT math crates
    for (const crate of currentCourse.tntCrates || []) {
      const tc = buildTntCrateNode(crate);
      courseGroup.add(tc.grp);
      tntCrateNodes.push(tc);
    }

    // Build floating German vocab & quick-tip orbs
    for (const orb of currentCourse.vocabOrbs || []) {
      const vo = buildVocabOrbNode(orb);
      courseGroup.add(vo.grp);
      vocabOrbNodes.push(vo);
    }

    // Build question gates (10 per level)
    for (const g of currentCourse.gates) {
      const gn = buildQuestionGateNode(g, theme, currentCourse.gates.length);
      courseGroup.add(gn.grp);
      gateObjects.push(gn);
    }

    // Build in-world destructible Choice Walls
    for (const wall of currentCourse.choiceWalls || []) {
      const cw = buildChoiceWallNode(wall, theme);
      courseGroup.add(cw.grp);
      choiceWallNodes.push(cw);
    }

    // Build in-world Sentence Bridge switches
    for (const ws of currentCourse.wordSwitches || []) {
      const wn = buildWordSwitchNode(ws, theme);
      courseGroup.add(wn.grp);
      wordSwitchNodes.push(wn);
    }

    // Build finish crown arch
    courseGroup.add(buildFinishArchNode(currentCourse));

    // Floating scenic islands & clouds
    courseGroup.add(buildScenicEnvironment(currentCourse));

    // Crash Bandicoot-style textured canyon side walls, curbs, cliffs & bamboo palisades
    courseGroup.add(buildCorridorSideWalls(currentCourse, theme, texPack));

    // Build 2D vertical climbing citadel backdrops
    for (const cz of currentCourse.climbZones || []) {
      courseGroup.add(buildClimbBackdropNode(cz, theme, texPack));
    }

    // Build real playable swingable vines ("Lianen-Schlucht")
    for (const vine of currentCourse.vines || []) {
      const vn = buildSwingableVineNode(vine, texPack);
      courseGroup.add(vn.grp);
      vineNodes.push(vn);
    }

    // Build signature title-matching architectural set-pieces
    courseGroup.add(buildLevelSignatureProps(currentCourse, theme, texPack));

    resetRunProgress();
    rebuildDebugHitboxes();
    callbacks.onCourseLoaded?.(currentCourse);
  }

  function resetRunProgress() {
    courseTime = 0;
    runElapsedSec = 0;
    starsCollected = 0;
    bonusScore = 0;
    answeredTaskIds = new Set();
    bridgeStepsByTask = new Map();
    lockedSwitchPlateIds = new Set();
    choiceWallMissedTasks = new Set();
    wordBridgeMissedTasks = new Set();
    lastSteppedPlateId = null;
    wordBridgeCooldown = 0;
    wordBridgeWrongGraceTimer = 0;
    wordBridgeWrongPlateId = null;
    reportedApproachKey = "";
    collectedStarIds = new Set();
    collapsedPlatformIds = new Set();
    activatedCheckpointIds = new Set();
    defeatedEnemyIds = new Set();
    masteryPendingCount = 0;
    activeGateIndex = null;
    activeClimbZone = null;
    if (reportedClimbZoneId !== null) {
      reportedClimbZoneId = null;
      callbacks.onClimbZoneChange?.(null);
    }
    finishReachedSent = false;
    ghostRecording = [];
    ghostRecordAccum = 0;
    ghostMesh.visible = false;
    for (const [pid, eff] of semanticGateEffects.entries()) {
      const pn = platformNodeMap.get(pid);
      if (pn && pn.mesh) {
        pn.mesh.position.y = eff.baseY;
      }
    }
    semanticGateEffects = new Map();
    tntFocusCrateId = null;
    tntBlastFlight = { active: false, timer: 0, crateId: null };
    camYaw = currentCourse?.spawn?.yaw || 0;
    camOrbitYawOffset = 0;
    camOrbitPitchOffset = 0;
    hitstopTimer = 0;
    shakeTrauma = 0;
    mobileSprintHeld = false;
    player.slapCooldown = 0;
    player.knockdownTimer = 0;
    player.knockTimer = 0;
    player.hitCooldown = 0;
    player.jumpPadCooldown = 0;
    player.launchLockTimer = 0;
    player.wallSlideTimer = 0;
    player.wallTouchNormal = null;
    player.jumpedFromIce = false;
    player.boostTimer = 0;
    player.flipTimer = 0;
    player.waveTimer = 0;
    player.vineId = null;
    player.vineCooldown = 0;
    player.lastVineId = null;
    player.lastVineCooldown = 0;
    player.stamina = STAMINA_MAX;
    player.staminaRegenDelay = 0;
    player.staminaOverchargeTimer = 0;
    player.staminaExhausted = false;
    player.shieldCharges = 0;
    player.shieldTimer = 0;
    if (particleInst?.instanceMatrix) {
      for (let i = 0; i < MAX_PARTICLES; i++) {
        particles[i].life = 0;
        pDummy.position.set(0, -100, 0);
        pDummy.scale.setScalar(0.001);
        pDummy.updateMatrix();
        particleInst.setMatrixAt(i, pDummy.matrix);
      }
      particleInst.instanceMatrix.needsUpdate = true;
    }

    if (!currentCourse || !currentCourse.spawn) return;
    checkpointPos = {
      x: currentCourse.spawn.x,
      y: currentCourse.spawn.y,
      z: currentCourse.spawn.z,
      yaw: currentCourse.spawn.yaw || 0,
    };
    resetRunnerToPoint(checkpointPos);

    for (const cp of crumblingPlatformNodes) {
      cp.state = "solid";
      cp.timer = 0;
      cp.respawnAt = 0;
      cp.mesh.visible = true;
      cp.mesh.position.set(
        cp.platform.x,
        cp.platform.kind === "hex" ? cp.platform.y - cp.platform.thickness * 0.5 : cp.platform.y,
        cp.platform.z,
      );
    }
    for (const bseg of bridgeSegmentNodes) {
      bseg.mesh.visible = false;
      bseg.mesh.scale.set(1, 1, 1);
    }
    for (const cw of choiceWallNodes) {
      cw.shattered = false;
      cw.grp.visible = true;
      for (const p of cw.panels) {
        p.mesh.visible = true;
        p.flashTimer = 0;
        p.mat.emissive.set("#000000");
        p.mat.emissiveIntensity = 0;
      }
    }
    for (const wn of wordSwitchNodes) {
      for (const pl of wn.plates) {
        pl.locked = false;
        pl.flashTimer = 0;
        pl.topMesh.position.y = 0.08;
        if (pl.facePlane) pl.facePlane.position.y = 0.18;
        pl.topMat.emissive.set("#1d4ed8");
        pl.topMat.emissiveIntensity = 0.25;
      }
    }
    for (const en of enemyNodes) {
      en.defeatedUntil = 0;
      en.flyTimer = 0;
      en.grp.visible = true;
      en.bodyPivot.visible = true;
      en.grp.rotation.set(0, en.enemy.yaw || 0, 0);
      en.grp.scale.set(1, 1, 1);
      if (en.isBoss) {
        en.bossHp = en.bossMaxHp;
        en.bossPhase = 1;
        en.bossHurtCooldown = 0;
        en.bossDefeated = false;
        en.bossEngaged = false;
        syncBossPipVisuals(en);
      }
    }
    if (starInst) {
      for (const st of starObjects) {
        st.collected = false;
        starDummy.position.set(st.data.x, st.data.y, st.data.z);
        starDummy.rotation.set(0, 0, 0);
        starDummy.scale.setScalar(1);
        starDummy.updateMatrix();
        starInst.setMatrixAt(st.index, starDummy.matrix);
      }
      starInst.instanceMatrix.needsUpdate = true;
    } else {
      for (const st of starObjects) {
        st.collected = false;
      }
    }
    for (const tc of tntCrateNodes) {
      tc.state = "ready";
      tc.cooldownUntil = 0;
      tc.grp.visible = true;
      tc.grp.scale.set(1, 1, 1);
      tc.sparkMesh.visible = true;
    }
    for (const vo of vocabOrbNodes) {
      vo.collected = false;
      vo.grp.visible = true;
    }
    for (const gn of gateObjects) {
      gn.unlocked = false;
      gn.barrierGroup.visible = gn.gate.interactionMode !== "choice_wall";
    }
    refreshLocalizedTextures();
    snapCameraBehindPlayer();
    emitProgressUpdate();
  }

  function applyGateSignTexture(gn) {
    if (!currentCourse || !gn) return;
    const totalGates = currentCourse.gates.length;
    const tex = gn.unlocked
      ? createBannerTexture(
          t("signGateOpenMain", { idx: gn.gate.index + 1, total: totalGates }),
          t("signGateOpenSub"),
          "#133b27",
          "#5ef28c",
        )
      : createBannerTexture(
          t("signGateMain", { idx: gn.gate.index + 1, total: totalGates }),
          t("signGateSub"),
          "#18221e",
          currentCourse.theme.accentColor,
        );
    tex.userData.ownedByCourse = true;
    if (gn.signMat.map?.userData?.ownedByCourse) gn.signMat.map.dispose();
    gn.signMat.map = tex;
    gn.signMat.emissiveMap = tex;
    gn.signMat.needsUpdate = true;
  }

  function syncFinishBarrierVisuals() {
    if (!finishLockBarrier || !currentCourse) return;
    const gatesDone = answeredTaskIds.size >= currentCourse.gates.length;
    const unlocked = gatesDone && masteryPendingCount <= 0;
    finishLockBarrier.visible = !unlocked;
    if (finishArchSignMat) {
      const sub = unlocked
        ? t("signFinishOpenSub")
        : gatesDone && masteryPendingCount > 0
          ? t("signFinishMasterySub", { left: masteryPendingCount })
          : t("signFinishProgressSub", { done: answeredTaskIds.size, total: currentCourse.gates.length });
      const tex = createBannerTexture(
        unlocked ? t("signFinishOpenMain") : t("signFinishLockedMain"),
        sub,
        unlocked ? "#133b27" : "#18221e",
        unlocked ? "#5ef28c" : "#f4c44e",
      );
      tex.userData.ownedByCourse = true;
      if (finishArchSignMat.map?.userData?.ownedByCourse) finishArchSignMat.map.dispose();
      finishArchSignMat.map = tex;
      finishArchSignMat.emissiveMap = tex;
      finishArchSignMat.needsUpdate = true;
    }
  }

  function refreshLocalizedTextures() {
    for (const gn of gateObjects) {
      applyGateSignTexture(gn);
    }
    if (currentCourse) {
      for (const cw of choiceWallNodes) {
        const tex = createWideSignTexture(cw.wall.promptDe, t("signChoiceWallSub"), "#141d1a", currentCourse.theme.accentColor);
        tex.userData.ownedByCourse = true;
        if (cw.signMat.map?.userData?.ownedByCourse) cw.signMat.map.dispose();
        cw.signMat.map = tex;
        cw.signMat.emissiveMap = tex;
        cw.signMat.needsUpdate = true;
      }
      for (const wn of wordSwitchNodes) {
        const tex = createWideSignTexture(wn.ws.promptDe, t("signSentenceBridgeSub"), "#141d1a", "#5ef28c");
        tex.userData.ownedByCourse = true;
        if (wn.signMat.map?.userData?.ownedByCourse) wn.signMat.map.dispose();
        wn.signMat.map = tex;
        wn.signMat.emissiveMap = tex;
        wn.signMat.needsUpdate = true;
      }
    }
    syncFinishBarrierVisuals();
  }

  function unlockGate(gateIndex) {
    const gn = gateObjects.find((item) => item.gate.index === gateIndex);
    if (!gn || gn.unlocked) return;
    gn.unlocked = true;
    answeredTaskIds.add(gn.gate.taskId);
    gn.barrierGroup.visible = false;
    const cw = choiceWallNodes.find((item) => item.wall.gateIndex === gateIndex);
    if (cw) {
      cw.shattered = true;
      for (const p of cw.panels) p.mesh.visible = false;
    }
    const wn = wordSwitchNodes.find((item) => item.ws.gateIndex === gateIndex);
    if (wn) {
      bridgeStepsByTask.set(gn.gate.taskId, wn.ws.correctOrder.length);
      for (const bseg of bridgeSegmentNodes) {
        if (bseg.taskId === gn.gate.taskId) bseg.mesh.visible = true;
      }
    }

    // Checkpoint advances safely to this gate plaza!
    checkpointPos = {
      x: gn.gate.x,
      y: gn.gate.y + 0.12,
      z: gn.gate.z,
      yaw: gn.gate.yaw || 0,
    };

    applyGateSignTexture(gn);

    spawnParticleBurst(gn.gate.x, gn.gate.y + 1.8, gn.gate.z, 26, "#ff9f2e", 7.8, 0.72, 1.35);
    soundFX.playGateUnlock();
    activeGateIndex = null;
    syncFinishBarrierVisuals();
    emitProgressUpdate();
  }

  function emitProgressUpdate() {
    if (!currentCourse) return;
    const trackProg = sampleCourseTrackProgress(currentCourse, player.x, player.z);
    callbacks.onHudUpdate?.({
      level: currentCourse.level,
      title: currentCourse.title,
      topicDe: currentCourse.topicDe,
      topicEn: currentCourse.topicEn,
      progressPct: trackProg.progressPct,
      gateMarkers: currentCourse.gates.map((g) => g.progressPct),
      elapsedSec: runElapsedSec,
      starsCollected,
      totalStars: starObjects.length,
      bonusScore,
      answeredCount: answeredTaskIds.size,
      totalGates: currentCourse.gates.length,
      canCrossFinish: answeredTaskIds.size >= currentCourse.gates.length && masteryPendingCount <= 0,
      masteryPendingCount,
      tntDefusedCount: tntCrateNodes.filter((n) => n.state === "defused").length,
      tntCratesCount: tntCrateNodes.length,
      vocabCollectedCount: vocabOrbNodes.filter((n) => n.collected).length,
      vocabOrbsCount: vocabOrbNodes.length,
      autoRun,
      slapEnabled,
      slapCooldownFrac: player.slapCooldown > 0 ? Math.min(1, player.slapCooldown / SLAP_COOLDOWN_SEC) : 0,
      knockdown: player.knockdownTimer > 0,
      stamina: Math.round(player.stamina),
      staminaOvercharge: player.staminaOverchargeTimer > 0,
      sprinting: player.isSprinting,
      jumpsRemaining: player.jumpsRemaining,
      fps: Math.round(debugFps),
      worldId: currentCourse.worldId || null,
      worldLevelId: currentCourse.worldLevelId || null,
      bossState: getBossState(),
    });
  }

  // ---------------- Input Bindings ----------------

  function triggerJumpInput() {
    if (gameState !== "playing") return;
    player.jumpBufferTimer = JUMP_BUFFER_TIME;
    jumpHeld = true;
  }

  function releaseJumpInput() {
    if (!jumpHeld) return;
    jumpHeld = false;
    if (gameState === "playing" && player.launchLockTimer <= 0 && player.vy > 3.2) {
      player.vy *= 0.52;
    }
  }

  const onKeyDown = (e) => {
    const tag = e.target instanceof Element ? e.target.tagName : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (document.querySelector("dialog[open]")) return;

    const code = e.code;
    keys.add(code);

    if (debugFreeFly && code === "Space") {
      e.preventDefault();
      return;
    }

    if (gameState === "playing") {
      if (code === "Space" || code === "KeyK") {
        e.preventDefault();
        if (!e.repeat) triggerJumpInput();
      }
    }
  };

  const onKeyUp = (e) => {
    keys.delete(e.code);
    if (e.code === "Space" || e.code === "KeyK") {
      releaseJumpInput();
    }
  };

  const onWindowBlur = () => {
    keys.clear();
    joyX = 0;
    joyY = 0;
    jumpHeld = false;
  };

  const onPointerDown = (e) => {
    if (gameState !== "playing" && !debugFreeFly) return;
    if (camPointerId !== null) return;
    camPointerId = e.pointerId;
    draggingCam = true;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
  };

  const onPointerMove = (e) => {
    if (!draggingCam || e.pointerId !== camPointerId || (gameState !== "playing" && !debugFreeFly)) return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    if (debugFreeFly) {
      freeFlyCam.yaw = wrapAnglePi(freeFlyCam.yaw - dx * 0.0052);
      freeFlyCam.pitch = Math.max(-1.42, Math.min(1.42, freeFlyCam.pitch - dy * 0.0046));
      return;
    }
    camOrbitYawOffset = wrapAnglePi(camOrbitYawOffset - dx * 0.0058);
    camOrbitPitchOffset = Math.max(-0.25, Math.min(0.45, camOrbitPitchOffset + dy * 0.0038));
  };

  const onPointerUp = (e) => {
    if (e.pointerId === camPointerId || e.pointerId === undefined) {
      draggingCam = false;
      camPointerId = null;
    }
  };

  const onResize = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onWindowBlur);
  window.addEventListener("resize", onResize);
  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);

  // ---------------- Simulation Tick ----------------

  function stepCourseVisuals(t, dt = 0.016) {
    for (const mp of movingPlatformMeshes) {
      const tr = getPlatformTransformAt(mp.platform, t);
      mp.mesh.position.set(tr.x, tr.y, tr.z);
    }
    for (const ss of seesawPlatformMeshes) {
      const angle = getSeesawAngle(ss.platform, t);
      if (ss.platform.tiltAxis === "forward") {
        ss.mesh.rotation.x = angle;
      } else {
        ss.mesh.rotation.z = angle;
      }
    }
    for (const cv of conveyorPlatformMeshes) {
      const dirSign = (cv.platform.conveyorSpeed || 0) >= 0 ? 1 : -1;
      const spd = Math.abs(cv.platform.conveyorSpeed || 5.0);
      const len = cv.platform.length;
      const count = cv.chevrons.length;
      for (let i = 0; i < count; i++) {
        const phase = ((i / count) + (t * spd * dirSign) / len) % 1;
        const norm = phase < 0 ? phase + 1 : phase;
        cv.chevrons[i].position.z = (0.5 - norm) * (len - 1.6);
      }
    }
    for (const cp of crumblingPlatformNodes) {
      const baseY = cp.platform.kind === "hex" ? cp.platform.y - cp.platform.thickness * 0.5 : cp.platform.y;
      if (cp.state === "shaking") {
        cp.mesh.visible = true;
        cp.mesh.position.set(
          cp.platform.x + Math.sin(t * 58) * 0.09,
          baseY - 0.05,
          cp.platform.z + Math.cos(t * 52) * 0.09,
        );
      } else if (cp.state === "collapsed") {
        cp.mesh.visible = false;
      } else {
        cp.mesh.visible = true;
        cp.mesh.position.set(cp.platform.x, baseY, cp.platform.z);
      }
    }
    for (const cw of choiceWallNodes) {
      for (const p of cw.panels) {
        if (p.flashTimer > 0) {
          p.flashTimer = Math.max(0, p.flashTimer - dt);
          p.mat.emissive.set("#ff1744");
          p.mat.emissiveIntensity = 0.85 * (p.flashTimer / 0.65);
          p.mesh.position.x = p.panel.localX + Math.sin(t * 55) * 0.14;
        } else {
          p.mat.emissive.set("#000000");
          p.mat.emissiveIntensity = 0;
          p.mesh.position.x = p.panel.localX;
        }
      }
    }
    for (const wn of wordSwitchNodes) {
      for (const pl of wn.plates) {
        if (pl.locked) {
          pl.topMat.emissive.set("#22c55e");
          pl.topMat.emissiveIntensity = 0.72;
          pl.topMesh.position.y = 0.02;
          if (pl.facePlane) pl.facePlane.position.y = 0.12;
        } else if (pl.flashTimer > 0) {
          pl.flashTimer = Math.max(0, pl.flashTimer - dt);
          pl.topMat.emissive.set("#ef4444");
          pl.topMat.emissiveIntensity = 0.9;
        } else {
          pl.topMat.emissive.set("#1d4ed8");
          pl.topMat.emissiveIntensity = 0.28 + Math.sin(t * 3.5) * 0.08;
          pl.topMesh.position.y = 0.08;
          if (pl.facePlane) pl.facePlane.position.y = 0.18;
        }
      }
    }
    for (const en of enemyNodes) {
      if (en.isBoss && en.bossHurtCooldown > 0) {
        en.bossHurtCooldown = Math.max(0, en.bossHurtCooldown - dt);
      }
      if (en.flyTimer > 0) {
        en.flyTimer = Math.max(0, en.flyTimer - dt);
        en.grp.visible = true;
        en.bodyPivot.visible = true;
        if (en.bossPipGroup) en.bossPipGroup.visible = false;
        if (en.bossShieldRing) en.bossShieldRing.visible = false;
        en.grp.position.x += en.flyVx * dt;
        en.grp.position.y += en.flyVy * dt;
        en.grp.position.z += en.flyVz * dt;
        en.flyVy -= 26 * dt;
        en.grp.rotation.x += dt * 11;
        en.grp.rotation.z += dt * 13;
        continue;
      }
      if (defeatedEnemyIds.has(en.enemy.id)) {
        if (!en.isBoss && t >= en.defeatedUntil) {
          defeatedEnemyIds.delete(en.enemy.id);
          en.grp.visible = true;
          en.bodyPivot.visible = true;
          en.grp.rotation.set(0, en.enemy.yaw || 0, 0);
          en.grp.scale.set(1, 1, 1);
          spawnParticleBurst(en.enemy.x, en.enemy.y + 0.5, en.enemy.z, 8, "#ffffff", 3.5, 0.35, 0.8);
        } else {
          en.grp.visible = false;
          continue;
        }
      }
      const es = getEnemyStateAt(en.enemy, t);
      en.grp.visible = true;
      en.grp.position.set(es.x, es.y, es.z);
      en.grp.rotation.set(0, es.yaw, 0);
      const phaseMul = en.isBoss ? (1 + (en.bossPhase - 1) * 0.18) : 1;
      if (en.isBoss && en.bossHurtCooldown > 0) {
        en.bodyPivot.visible = Math.floor(en.bossHurtCooldown * 18) % 2 === 0;
      } else {
        en.bodyPivot.visible = true;
      }
      if (en.isBoss && en.bossPipGroup && !en.bossDefeated) {
        en.bossPipGroup.visible = true;
        en.bossPipGroup.position.y = en.bossPipBaseY + Math.sin(t * (2.6 * phaseMul)) * 0.16;
        en.bossPipGroup.rotation.y = t * (1.2 + en.bossPhase * 0.55);
      }
      if (en.isBoss && en.bossShieldRing && !en.bossDefeated) {
        en.bossShieldRing.visible = true;
        const ringPulse = 1 + Math.sin(t * (2.2 + en.bossPhase * 1.4)) * (0.04 + en.bossPhase * 0.03);
        en.bossShieldRing.scale.set(ringPulse, ringPulse, 1);
        en.bossShieldRing.rotation.z = t * (1.1 + en.bossPhase * 0.85);
      }
      if (en.enemy.kind === "roller_golem") {
        const bScale = en.enemy.isBoss ? (en.enemy.bossScale || 1.72) : 1;
        en.bodyPivot.position.y = 0.9 * bScale;
        en.bodyPivot.rotation.x -= dt * (es.charging ? 8.8 : 5.4) * phaseMul;
        en.bodyPivot.rotation.z = 0;
      } else if (en.enemy.kind === "hopper_slime") {
        const stretch = 1 + Math.min(0.28, (es.y - en.enemy.y) * 0.14);
        en.bodyPivot.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
        en.bodyPivot.position.y = 0;
        en.bodyPivot.rotation.z = Math.sin(t * 7 * phaseMul + en.enemy.phase) * 0.06;
      } else {
        en.bodyPivot.position.y = Math.abs(Math.sin(t * (es.charging ? 14 : 9) * phaseMul + en.enemy.phase)) * 0.14;
        en.bodyPivot.rotation.z = Math.sin(t * 9 * phaseMul + en.enemy.phase) * 0.08;
      }
    }
    for (const sp of spinnerObjects) {
      sp.armPivot.rotation.y = -getSpinnerAngle(sp.obs, t);
    }
    for (const pd of pendulumObjects) {
      const hp = getPendulumHammerPos(pd.obs, t);
      pd.swingPivot.rotation.z = hp.swingAngle;
    }
    for (const vn of vineNodes) {
      const tip = getVineTipPositionAt(vn.vine, t);
      vn.swingPivot.rotation.x = tip.angle;
      const isActive = player.vineId === vn.vine.id;
      vn.gripMat.emissiveIntensity = isActive ? 1.55 : 0.65 + Math.sin(t * 4.2 + vn.vine.phase) * 0.25;
      vn.ring.scale.setScalar(isActive ? 1.24 : 1.0);
    }
    for (const sp of sigPulseObjects) {
      if (sp.kind === "spin_y") {
        sp.mesh.rotation.z = t * sp.speed;
        sp.mesh.position.y = sp.baseY + Math.sin(t * 1.6) * 0.45;
      }
    }
    for (const ps of pistonObjects) {
      const pState = getPistonStateAt(ps.obs, t);
      ps.headGroup.position.x = pState.headLat;
      const rodLen = Math.max(0.4, Math.abs(pState.headLat - pState.restLat));
      ps.rodMesh.position.x = (pState.restLat + pState.headLat) * 0.5;
      ps.rodMesh.scale.y = rodLen;
    }
    for (const sp of spikeTrapObjects) {
      const st = getSpikeTrapStateAt(sp.obs, t);
      if (st.state === "active") {
        sp.spikesGroup.visible = true;
        sp.spikesGroup.position.y = -sp.spikeH * (1 - st.extension);
        sp.warnMat.color.set("#ef4444");
        sp.warnMat.emissive.set("#ef4444");
        sp.warnMat.emissiveIntensity = 1.1;
      } else if (st.state === "telegraph") {
        sp.spikesGroup.visible = true;
        sp.spikesGroup.position.y = -sp.spikeH * (1 - st.extension);
        sp.warnMat.color.set("#f59e0b");
        sp.warnMat.emissive.set("#f59e0b");
        sp.warnMat.emissiveIntensity = 0.5 + st.glow * 0.9;
      } else {
        sp.spikesGroup.visible = false;
        sp.warnMat.color.set("#64748b");
        sp.warnMat.emissive.set("#334155");
        sp.warnMat.emissiveIntensity = 0.1;
      }
    }
    for (const ls of laserTrapObjects) {
      const st = getLaserTrapStateAt(ls.obs, t);
      ls.carriage.position.z = -st.beamOffsetFwd;
      if (st.active) {
        ls.beamMesh.visible = true;
        ls.coreMesh.visible = true;
        const pulse = 0.9 + Math.sin(t * 24) * 0.12;
        ls.beamMesh.scale.set(pulse, 1, pulse);
        ls.beamMat.opacity = 0.92;
        ls.emitterMat.emissiveIntensity = 1.2;
      } else if (st.telegraph) {
        ls.beamMesh.visible = true;
        ls.coreMesh.visible = false;
        ls.beamMesh.scale.set(0.35, 1, 0.35);
        ls.beamMat.opacity = 0.25 + Math.abs(Math.sin(t * 22)) * 0.35;
        ls.emitterMat.emissiveIntensity = 0.9;
      } else {
        ls.beamMesh.visible = false;
        ls.coreMesh.visible = false;
        ls.emitterMat.emissiveIntensity = 0.2;
      }
    }
    for (const dt of dartTrapObjects) {
      const st = getDartTrapStateAt(dt.obs, t);
      dt.dartGrp.visible = st.active;
      dt.dartGrp.position.x = st.dartLat;
      dt.nozzleMat.emissiveIntensity = st.active ? 1.25 : st.telegraph ? 0.85 + Math.abs(Math.sin(t * 22)) * 0.55 : 0.2;
    }
    for (const ic of icicleTrapObjects) {
      const st = getIcicleTrapStateAt(ic.obs, t);
      ic.icicle.visible = st.state !== "shattered";
      ic.icicle.position.set(st.shake, st.icicleY - ic.obs.y + 1.0, 0);
      const regrowScale = st.state === "regrow" ? Math.max(0.15, 1 - st.dropFrac) : 1;
      ic.icicle.scale.setScalar(regrowScale);
      ic.ringMat.opacity = Math.max(0.12, st.warningAlpha * 0.85);
      ic.ringMat.emissiveIntensity = 0.35 + st.warningAlpha * 1.1;
    }
    for (const fj of flameJetObjects) {
      const st = getFlameJetStateAt(fj.obs, t);
      if (st.state === "active") {
        fj.outerFlame.visible = true;
        fj.innerFlame.visible = true;
        const flicker = 0.92 + Math.sin(t * 32 + (fj.obs.phase || 0)) * 0.14;
        const sy = st.heightFrac * flicker;
        fj.outerFlame.scale.set(flicker, sy, flicker);
        fj.outerFlame.position.y = fj.maxH * 0.5 * sy;
        fj.innerFlame.scale.set(flicker, sy, flicker);
        fj.innerFlame.position.y = fj.maxH * 0.42 * sy;
        fj.glowMat.emissiveIntensity = 1.4;
      } else if (st.state === "telegraph") {
        fj.outerFlame.visible = false;
        fj.innerFlame.visible = false;
        fj.glowMat.emissiveIntensity = 0.55 + st.glow * 0.95;
      } else {
        fj.outerFlame.visible = false;
        fj.innerFlame.visible = false;
        fj.glowMat.emissiveIntensity = 0.18;
      }
    }
    for (const cs of crushingSlabObjects) {
      const st = getCrushingSlabStateAt(cs.obs, t);
      cs.slabGrp.position.set(st.shake, st.bottomY - cs.obs.y, 0);
      cs.warnMat.opacity = Math.max(0.08, st.warningAlpha * 0.55);
      cs.warnMat.emissiveIntensity = 0.2 + st.warningAlpha * 1.1;
    }
    if (player.shieldCharges > 0) {
      shieldAuraGroup.visible = true;
      shieldRing.rotation.z = t * 2.4;
      shieldSphere.rotation.y = t * 1.1;
      shieldShellMat.opacity = 0.24 + Math.sin(t * 5) * 0.06;
    } else {
      shieldAuraGroup.visible = false;
    }
    for (const bm of bumperObjects) {
      if (bm.popTimer > 0) {
        bm.popTimer = Math.max(0, bm.popTimer - dt);
        const s = 1 + Math.sin((bm.popTimer / 0.25) * Math.PI) * 0.26;
        bm.grp.scale.set(s, 1 / Math.sqrt(s), s);
      } else {
        bm.grp.scale.set(1, 1, 1);
      }
    }
    for (const jp of jumpPadObjects) {
      if (jp.popTimer > 0) {
        jp.popTimer = Math.max(0, jp.popTimer - dt);
        const bounce = Math.sin((jp.popTimer / 0.32) * Math.PI);
        jp.padPlate.position.y = 0.35 + bounce * 0.72;
        const s = 1 + bounce * 0.22;
        jp.padPlate.scale.set(s, 1 + bounce * 0.35, s);
      } else {
        jp.padPlate.position.y = 0.35 + Math.sin(t * 4.5) * 0.06;
        jp.padPlate.scale.set(1, 1, 1);
      }
    }
    if (starInst && starObjects.length > 0) {
      for (let i = 0; i < starObjects.length; i++) {
        const st = starObjects[i];
        if (st.collected) {
          starDummy.position.set(0, -100, 0);
          starDummy.scale.setScalar(0.001);
        } else {
          starDummy.position.set(
            st.data.x,
            st.data.y + Math.sin(t * 3.1 + st.data.z * 0.3) * 0.14,
            st.data.z,
          );
          starDummy.rotation.set(0, t * 2.4 + st.data.z * 0.2, 0);
          starDummy.scale.setScalar(1);
        }
        starDummy.updateMatrix();
        starInst.setMatrixAt(st.index, starDummy.matrix);
      }
      starInst.instanceMatrix.needsUpdate = true;
    }

    // Smooth interpolation for Semantic World-Shaping Gate platform shifts
    for (const [pid, eff] of semanticGateEffects.entries()) {
      const pn = platformNodeMap.get(pid);
      if (!pn || !pn.mesh) continue;
      pn.mesh.position.y = THREE.MathUtils.damp(pn.mesh.position.y, eff.targetY, 5.5, dt);
    }
    for (const tc of tntCrateNodes) {
      if (tc.state === "cooldown") {
        tc.grp.visible = false;
        continue;
      }
      tc.grp.visible = true;
      if (tc.state === "ready") {
        const pulse = 1 + Math.sin(t * 7.0 + tc.crate.x) * 0.04;
        tc.grp.scale.set(pulse, 1 / Math.sqrt(pulse), pulse);
        tc.sparkMesh.visible = true;
        tc.sparkMesh.rotation.y = t * 6.5;
        tc.sparkMesh.scale.setScalar(0.85 + Math.abs(Math.sin(t * 14)) * 0.55);
      } else if (tc.state === "active") {
        const shakeP = 1.06 + Math.sin(t * 28) * 0.06;
        tc.grp.scale.set(shakeP, 1.98 - shakeP, shakeP);
        tc.sparkMesh.visible = true;
        tc.sparkMesh.rotation.y = t * 14;
        tc.sparkMesh.scale.setScalar(1.4 + Math.abs(Math.sin(t * 24)) * 0.45);
        if (Math.random() < 0.35) {
          spawnParticleBurst(tc.crate.x, tc.crate.y + tc.crate.height + 0.15, tc.crate.z, 1, "#ff9f2e", 3.2, 0.28, 0.85);
        }
      }
    }
    for (const vo of vocabOrbNodes) {
      if (vo.collected) continue;
      vo.grp.visible = true;
      vo.grp.position.y = vo.data.y + Math.sin(t * 2.8 + vo.data.x) * 0.22;
      vo.coreMesh.rotation.y = t * 2.1;
      vo.ringMesh.rotation.z = t * 2.9;
    }
    if (finishCrownMesh) {
      finishCrownMesh.rotation.y = t * 1.4;
      finishCrownMesh.position.y = 7.2 + Math.sin(t * 2.2) * 0.18;
    }
    for (const b of scenicPropBalloons) {
      b.mesh.position.y = b.baseY + Math.sin(t * 0.8 + b.phase) * 0.45;
    }
    for (const v of scenicVines) {
      v.mesh.rotation.z = Math.sin(t * 1.15 + v.phase) * 0.085;
      v.mesh.rotation.x = Math.cos(t * 0.85 + v.phase) * 0.05;
    }
    if (jungleFireflies && jungleFireflyData.length > 0) {
      for (let i = 0; i < jungleFireflyData.length; i++) {
        const d = jungleFireflyData[i];
        _ffDummy.position.set(
          d.bx + Math.sin(t * 0.65 + d.phase) * d.amp,
          d.by + Math.cos(t * 0.92 + d.phase * 1.3) * 0.65,
          d.bz + Math.cos(t * 0.58 + d.phase) * d.amp,
        );
        const pulse = 0.65 + Math.abs(Math.sin(t * 2.4 + d.phase)) * 0.55;
        _ffDummy.scale.setScalar(pulse);
        _ffDummy.updateMatrix();
        jungleFireflies.setMatrixAt(i, _ffDummy.matrix);
      }
      jungleFireflies.instanceMatrix.needsUpdate = true;
    }
  }

  function stepParticles(dt) {
    let anyChanged = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        pDummy.scale.setScalar(0);
        pDummy.updateMatrix();
        particleInst.setMatrixAt(i, pDummy.matrix);
        continue;
      }
      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const frac = 1 - p.age / p.life;
      pDummy.position.set(p.x, p.y, p.z);
      pDummy.rotation.set(p.age * 7, p.age * 5, 0);
      pDummy.scale.setScalar(p.scale * frac);
      pDummy.updateMatrix();
      particleInst.setMatrixAt(i, pDummy.matrix);
    }
    if (anyChanged) {
      particleInst.instanceMatrix.needsUpdate = true;
    }
  }

  let hudBroadcastAccum = 0;

  function stepGameplay(dt, nowMs) {
    if (!currentCourse) return;

    if (hitstopTimer > 0) {
      hitstopTimer = Math.max(0, hitstopTimer - dt);
      return;
    }

    courseTime += dt;
    runElapsedSec += dt;

    // 1.4-second visible TNT Explosion Flight before returning to checkpoint
    if (tntBlastFlight.active) {
      tntBlastFlight.timer -= dt;
      player.vy += GRAVITY * dt;
      player.x += player.vx * dt;
      player.y += player.vy * dt;
      player.z += player.vz * dt;
      player.knockdownTimer = Math.max(player.knockdownTimer, tntBlastFlight.timer);
      player.knockTimer = player.knockdownTimer;
      if (Math.random() < 0.7) {
        spawnParticleBurst(player.x, player.y + 0.5, player.z, 2, Math.random() < 0.5 ? "#ff5a1f" : "#ffd54f", 3.4, 0.45, 1.0);
      }
      localRig.root.position.set(player.x, player.y, player.z);
      localRig.root.rotation.x += dt * 9.5;
      localRig.applyPose({ dt, t: courseTime, yaw: player.yaw, speed: Math.hypot(player.vx, player.vz), anim: "tumble", jumpY: 2 });
      if (tntBlastFlight.timer <= 0) {
        tntBlastFlight.active = false;
        localRig.root.rotation.set(0, 0, 0);
        resetRunnerToPoint(checkpointPos);
        snapCameraBehindPlayer();
        callbacks.onCheckpointRespawn?.();
        emitProgressUpdate();
      }
      return;
    }

    // Check if runner entered/exited a 2D Side-View Vertical Climb Zone (Dead Cells style!)
    const prevClimbZone = activeClimbZone;
    const rawClimbZone = getActiveClimbZone(currentCourse, player.x, player.y, player.z);
    if (!rawClimbZone && prevClimbZone && !player.grounded) {
      // Never snap from 2D side-view to 3D mid-air over a summit gap/abyss!
      const pLocal = worldToLocalXZ(player.x, player.z, prevClimbZone.x, prevClimbZone.z, prevClimbZone.yaw);
      const halfLPrev = prevClimbZone.length * 0.5;
      const farPastExit = pLocal.lz < -halfLPrev - 12.0;
      const fellWayBelow = player.y < prevClimbZone.yBase - 8.5;
      activeClimbZone = farPastExit || fellWayBelow ? null : prevClimbZone;
    } else {
      activeClimbZone = rawClimbZone;
    }
    const nextClimbId = activeClimbZone ? activeClimbZone.id : null;
    if (nextClimbId !== reportedClimbZoneId) {
      reportedClimbZoneId = nextClimbId;
      callbacks.onClimbZoneChange?.(activeClimbZone);
      if (!prevClimbZone && activeClimbZone) {
        camOrbitYawOffset = 0;
        camOrbitPitchOffset = 0;
      }
    }

    // Track nearest course heading OR smoothly pivot sideways (+PI/2) for 2D climb sections
    const trackProg = sampleCourseTrackProgress(currentCourse, player.x, player.z);
    if (activeClimbZone) {
      const sideCamYaw = wrapAnglePi(activeClimbZone.yaw + Math.PI * 0.5);
      camYaw = lerpYawAngle(camYaw, sideCamYaw, 1 - Math.exp(-dt * 7.8));
      camOrbitYawOffset = THREE.MathUtils.damp(camOrbitYawOffset, 0, 7.5, dt);
      camOrbitPitchOffset = THREE.MathUtils.damp(camOrbitPitchOffset, 0, 7.5, dt);
    } else if (player.grounded || Math.hypot(player.vx, player.vz) > 1.5) {
      camYaw = lerpYawAngle(camYaw, trackProg.nearestYaw, 1 - Math.exp(-dt * 3.4));
    }

    // Q / E keyboard camera rotation + gentle center damping while running
    const turningCamLeft = !activeClimbZone && keys.has("KeyQ");
    const turningCamRight = !activeClimbZone && keys.has("KeyE");
    if (turningCamLeft) camOrbitYawOffset = wrapAnglePi(camOrbitYawOffset + 2.2 * dt);
    if (turningCamRight) camOrbitYawOffset = wrapAnglePi(camOrbitYawOffset - 2.2 * dt);
    if (!draggingCam && !turningCamLeft && !turningCamRight && (Math.abs(player.vx) > 1 || Math.abs(player.vz) > 1)) {
      camOrbitYawOffset = THREE.MathUtils.damp(camOrbitYawOffset, 0, 1.35, dt);
      camOrbitPitchOffset = THREE.MathUtils.damp(camOrbitPitchOffset, 0, 1.4, dt);
    }
    const effCamYaw = camYaw + camOrbitYawOffset;

    if (player.boostTimer > 0) {
      player.boostTimer = Math.max(0, player.boostTimer - dt);
      if (Math.random() < 0.45) {
        spawnParticleBurst(player.x, player.y + 0.25, player.z, 1, "#5ce6db", 2.4, 0.3, 0.85);
      }
    }
    if (player.staminaOverchargeTimer > 0) {
      player.staminaOverchargeTimer = Math.max(0, player.staminaOverchargeTimer - dt);
    }
    if (player.flipTimer > 0) player.flipTimer = Math.max(0, player.flipTimer - dt);
    if (player.launchLockTimer > 0) player.launchLockTimer = Math.max(0, player.launchLockTimer - dt);
    if (player.wallSlideTimer > 0) {
      player.wallSlideTimer = Math.max(0, player.wallSlideTimer - dt);
      if (player.wallSlideTimer <= 0) player.wallTouchNormal = null;
    }
    if (player.shieldTimer > 0) {
      player.shieldTimer = Math.max(0, player.shieldTimer - dt);
      if (player.shieldTimer <= 0) player.shieldCharges = 0;
    }
    if (player.knockTimer > 0) player.knockTimer = Math.max(0, player.knockTimer - dt);
    if (player.knockdownTimer > 0) player.knockdownTimer = Math.max(0, player.knockdownTimer - dt);
    if (player.hitCooldown > 0) player.hitCooldown = Math.max(0, player.hitCooldown - dt);
    if (player.jumpPadCooldown > 0) player.jumpPadCooldown = Math.max(0, player.jumpPadCooldown - dt);
    if (player.slapCooldown > 0) player.slapCooldown = Math.max(0, player.slapCooldown - dt);
    if (player.waveTimer > 0) player.waveTimer = Math.max(0, player.waveTimer - dt);
    if (wordBridgeCooldown > 0) wordBridgeCooldown = Math.max(0, wordBridgeCooldown - dt);

    // Update crumbling & hex platform countdowns & respawns
    for (const cp of crumblingPlatformNodes) {
      if (cp.state === "shaking") {
        cp.timer -= dt;
        if (cp.timer <= 0) {
          cp.state = "collapsed";
          cp.respawnAt = courseTime + (cp.platform.respawnDelay || 2.35);
          collapsedPlatformIds.add(cp.platform.id);
          spawnParticleBurst(cp.platform.x, cp.platform.y - 0.1, cp.platform.z, 10, "#e5a922", 4.5, 0.42, 0.9);
        }
      } else if (cp.state === "collapsed" && courseTime >= cp.respawnAt) {
        cp.state = "solid";
        collapsedPlatformIds.delete(cp.platform.id);
      }
    }

    const isKnockedDown = player.knockdownTimer > 0;

    // Input direction in XZ relative to camera heading (2D Climb Mode maps A/D left-right cleanly!)
    let moveRight = joyX;
    let moveFwd = activeClimbZone ? 0 : joyY;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) moveRight -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) moveRight += 1;
    if (!activeClimbZone) {
      if (keys.has("KeyW") || keys.has("ArrowUp")) moveFwd += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) moveFwd -= 1;
    }

    if (autoRun && !activeClimbZone && moveFwd >= 0 && !isKnockedDown) {
      moveFwd = Math.max(moveFwd, 1);
    }
    if (isKnockedDown) {
      moveRight = 0;
      moveFwd = 0;
    }

    const mag = Math.hypot(moveRight, moveFwd);
    if (mag > 1) {
      moveRight /= mag;
      moveFwd /= mag;
    }

    // Shift / Mobile Sprint + Stamina Meter (with 20% exhaustion hysteresis)
    const wantSprint = (keys.has("ShiftLeft") || keys.has("ShiftRight") || mobileSprintHeld) && !isKnockedDown;
    const hasMoveInput = mag > 0.12;
    const staminaRecoveredThreshold = STAMINA_MAX * 0.2;
    if (player.staminaExhausted && player.stamina >= staminaRecoveredThreshold) {
      player.staminaExhausted = false;
    }
    const canSprint =
      wantSprint &&
      hasMoveInput &&
      (player.staminaOverchargeTimer > 0 ||
        player.boostTimer > 0 ||
        (!player.staminaExhausted && player.stamina > 0.4));
    player.isSprinting = canSprint;

    if (canSprint) {
      if (player.staminaOverchargeTimer <= 0 && player.boostTimer <= 0) {
        player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN_PER_SEC * dt);
        if (player.stamina <= 0) {
          player.staminaExhausted = true;
        }
        player.staminaRegenDelay = STAMINA_REGEN_DELAY;
      }
      if (player.grounded && Math.random() < 0.35) {
        spawnParticleBurst(player.x, player.y + 0.12, player.z, 1, "#f4c44e", 2.2, 0.25, 0.7);
      }
    } else {
      if (player.staminaRegenDelay > 0) {
        player.staminaRegenDelay = Math.max(0, player.staminaRegenDelay - dt);
      } else if (player.stamina < STAMINA_MAX) {
        player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN_PER_SEC * dt);
      }
    }

    const fwdX = -Math.sin(effCamYaw);
    const fwdZ = -Math.cos(effCamYaw);
    const rightX = Math.cos(effCamYaw);
    const rightZ = -Math.sin(effCamYaw);

    let wishX = rightX * moveRight + fwdX * moveFwd;
    let wishZ = rightZ * moveRight + fwdZ * moveFwd;
    if (activeClimbZone) {
      const zFwd = forwardVec(activeClimbZone.yaw);
      wishX = zFwd.fx * moveRight;
      wishZ = zFwd.fz * moveRight;
    }
    const baseTopSpeed =
      player.boostTimer > 0
        ? BOOST_RUN_SPEED
        : canSprint
          ? SPRINT_RUN_SPEED
          : BASE_RUN_SPEED;
    const topSpeed = baseTopSpeed * debugSpeedMultiplier;

    // Sample surface beneath player BEFORE integrating XZ + Y for ice traction, conveyor belts & seesaw drift
    const surfNow = sampleCourseSurfaceAt(
      currentCourse,
      player.x,
      player.y,
      player.z,
      PLAYER_RADIUS,
      courseTime,
      collapsedPlatformIds,
      bridgeStepsByTask,
    );

    const isIceGrounded = Boolean(player.grounded && surfNow && surfNow.friction < 0.5);
    const accel = isKnockedDown
      ? 0.95
      : player.knockTimer > 0
        ? 1.75
        : isIceGrounded
          ? 2.4
          : player.grounded
            ? 26
            : player.launchLockTimer > 0
              ? 1.6
              : player.jumpedFromIce
                ? 2.8
                : 14.5;
    const targetVx = wishX * topSpeed;
    const targetVz = wishZ * topSpeed;
    player.vx = THREE.MathUtils.damp(player.vx, targetVx, accel, dt);
    player.vz = THREE.MathUtils.damp(player.vz, targetVz, accel, dt);

    // Jump buffering + coyote time + mid-air Double Jump!
    if (player.grounded) {
      player.coyoteTimer = COYOTE_TIME;
      player.jumpsRemaining = 2;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }
    if (player.jumpBufferTimer > 0) {
      player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
    }
    if (player.vineCooldown > 0) {
      player.vineCooldown = Math.max(0, player.vineCooldown - dt);
    }
    if (player.lastVineCooldown > 0) {
      player.lastVineCooldown = Math.max(0, player.lastVineCooldown - dt);
      if (player.lastVineCooldown <= 0) player.lastVineId = null;
    }

    // Playable jungle vine swinging ("Lianen-Schlucht")!
    if (player.vineId && !isKnockedDown) {
      const activeVineNode = vineNodes.find((item) => item.vine.id === player.vineId);
      if (!activeVineNode) {
        player.vineId = null;
      } else {
        const vine = activeVineNode.vine;
        const tip = getVineTipPositionAt(vine, courseTime);
        player.x = tip.x;
        player.y = tip.y - 1.38;
        player.z = tip.z;
        player.vx = tip.vx;
        player.vy = tip.vy;
        player.vz = tip.vz;
        player.yaw = vine.yaw || 0;
        player.grounded = false;
        player.standingPlatformId = null;
        player.jumpsRemaining = 2;
        player.coyoteTimer = 0;
        if (player.jumpBufferTimer > 0) {
          const { fx, fz, rx, rz } = forwardVec(vine.yaw || 0);
          const launchFwd = 16.4;
          const steerLat = moveRight * 5.2;
          if (activeClimbZone) {
            player.vx = fx * (launchFwd + steerLat);
            player.vz = fz * (launchFwd + steerLat);
          } else {
            player.vx = fx * launchFwd + rx * steerLat;
            player.vz = fz * launchFwd + rz * steerLat;
          }
          player.vy = 16.4;
          player.launchLockTimer = 0.28;
          player.lastVineId = vine.id;
          player.lastVineCooldown = 0.48;
          player.vineCooldown = 0.08;
          player.vineId = null;
          player.jumpBufferTimer = 0;
          player.jumpsRemaining = 1;
          player.flipTimer = 0.34;
          player.squashY = 1.28;
          player.squashXZ = 0.82;
          spawnParticleBurst(tip.x, tip.y, tip.z, 12, "#4ade80", 5.2, 0.45, 0.9);
          soundFX.playDoubleJump();
        } else {
          // Skip gravity & ground collision while holding the vine
          updateDebugHitboxes();
          const horizSpdVine = Math.hypot(player.vx, player.vz);
          localRig.root.position.set(player.x, player.y, player.z);
          localRig.root.scale.set(1, 1, 1);
          localRig.root.rotation.x = tip.angle * 0.55;
          localRig.applyPose({
            dt,
            t: courseTime,
            yaw: player.yaw,
            speed: horizSpdVine,
            anim: "jump",
            jumpY: 1.8,
            waveTimer: 0,
          });
          hudBroadcastAccum += dt;
          if (hudBroadcastAccum >= 0.08) {
            hudBroadcastAccum = 0;
            emitProgressUpdate();
          }
          return;
        }
      }
    } else if (player.vineId && isKnockedDown) {
      player.vineId = null;
    }

    // Auto-grab a swinging vine when jumping near its glowing tip
    if (
      !player.grounded &&
      !player.vineId &&
      !isKnockedDown &&
      player.vineCooldown <= 0 &&
      currentCourse.vines &&
      currentCourse.vines.length > 0
    ) {
      const grabbed = findGrabbableVine(
        currentCourse,
        player.x,
        player.y + 1.1,
        player.z,
        courseTime,
        player.lastVineCooldown > 0 ? player.lastVineId : null,
      );
      if (grabbed) {
        player.vineId = grabbed.vine.id;
        player.x = grabbed.tip.x;
        player.y = grabbed.tip.y - 1.38;
        player.z = grabbed.tip.z;
        player.grounded = false;
        player.standingPlatformId = null;
        player.jumpsRemaining = 2;
        player.jumpBufferTimer = 0;
        player.flipTimer = 0;
        localRig.root.position.set(player.x, player.y, player.z);
        spawnParticleBurst(grabbed.tip.x, grabbed.tip.y, grabbed.tip.z, 8, "#fde047", 3.6, 0.32, 0.8);
        soundFX.playJump();
        return;
      }
    }

    if (!isKnockedDown && player.jumpBufferTimer > 0) {
      if (player.coyoteTimer > 0) {
        if (player.grounded && surfNow) {
          player.vx += surfNow.carryVx || 0;
          player.vz += surfNow.carryVz || 0;
          player.vy = JUMP_VELOCITY + Math.max(0, surfNow.carryVy || 0);
        } else {
          player.vy = JUMP_VELOCITY;
        }
        player.grounded = false;
        player.standingPlatformId = null;
        player.coyoteTimer = 0;
        player.jumpedFromIce = isIceGrounded;
        player.jumpsRemaining = 1;
        player.jumpBufferTimer = 0;
        player.squashY = 1.24;
        player.squashXZ = 0.84;
        spawnParticleBurst(player.x, player.y + 0.05, player.z, 6, "#ffffff", 3.2, 0.36, 0.75);
        soundFX.playJump();
      } else if (player.wallSlideTimer > 0 && player.wallTouchNormal) {
        const wn = player.wallTouchNormal;
        player.vy = 14.8;
        player.vx = wn.nx * 11.4;
        player.vz = wn.nz * 11.4;
        player.grounded = false;
        player.standingPlatformId = null;
        player.jumpsRemaining = 1;
        player.jumpBufferTimer = 0;
        player.launchLockTimer = 0.22;
        player.wallSlideTimer = 0;
        player.wallTouchNormal = null;
        player.flipTimer = 0.34;
        player.squashY = 1.3;
        player.squashXZ = 0.8;
        spawnParticleBurst(player.x, player.y + 0.65, player.z, 14, "#5ce6db", 5.8, 0.42, 0.95);
        soundFX.playDoubleJump();
      } else if (player.jumpsRemaining > 0) {
        player.vy = DOUBLE_JUMP_VELOCITY;
        player.grounded = false;
        player.standingPlatformId = null;
        player.jumpsRemaining = 0;
        player.jumpBufferTimer = 0;
        player.flipTimer = 0.42;
        player.squashY = 1.28;
        player.squashXZ = 0.82;
        spawnParticleBurst(player.x, player.y + 0.1, player.z, 12, "#5ce6db", 4.8, 0.4, 0.9);
        soundFX.playDoubleJump();
      }
    }

    // Gravity
    player.vy += GRAVITY * dt;
    if (player.vy < -28) player.vy = -28;

    const prevPlayerY = player.y;
    const carryVx = player.grounded && surfNow ? surfNow.carryVx : 0;
    const carryVz = player.grounded && surfNow ? surfNow.carryVz : 0;
    const carryVy = player.grounded && surfNow ? (surfNow.carryVy || 0) : 0;

    // Swept substep integration + solid 2D platformer wall/ledge/ceiling collision solver!
    // Prevents high-speed sprints, knockbacks, or jump-pads from EVER tunneling through walls or 2D ledges.
    let remDx = (player.vx + carryVx) * dt;
    let remDy = (player.vy + carryVy) * dt;
    let remDz = (player.vz + carryVz) * dt;
    const totalDisp = Math.hypot(remDx, remDy, remDz);
    const hasSolidBlocks = Boolean(
      activeClimbZone ||
      (currentCourse.walls && currentCourse.walls.length > 0) ||
      (currentCourse.sideWalls && currentCourse.sideWalls.length > 0),
    );
    const moveSubsteps = hasSolidBlocks
      ? Math.max(1, Math.min(8, Math.ceil(totalDisp / 0.26)))
      : 1;
    const invSub = 1 / moveSubsteps;
    let wallSlideEmitNormal = null;

    for (let s = 0; s < moveSubsteps; s++) {
      const prevSubY = player.y;
      player.x += remDx * invSub;
      player.z += remDz * invSub;
      player.y += remDy * invSub;

      // In 2D climb mode, catch top-down ledge landings & rising Y-elevators BEFORE solid-box push-out
      // so fast falls or rising elevators never eject the runner horizontally off a ledge.
      if (activeClimbZone && player.vy <= 1.5) {
        const surfSub = sampleCourseSurfaceAt(
          currentCourse,
          player.x,
          player.y,
          player.z,
          PLAYER_RADIUS,
          courseTime,
          collapsedPlatformIds,
          bridgeStepsByTask,
        );
        if (surfSub) {
          const isSubElev =
            surfSub.platform.kind === "moving" && surfSub.platform.moveAxis === "y";
          const subElevCatch =
            isSubElev &&
            (player.standingPlatformId === surfSub.platform.id ||
              (prevSubY >= surfSub.surfaceY - 0.55 && player.y <= surfSub.surfaceY + 0.36));
          const subTol =
            surfSub.platform.kind === "ramp" || surfSub.platform.kind === "seesaw" ? 0.65 : 0.42;
          const subTopDown =
            player.vy <= 0 &&
            prevSubY >= surfSub.surfaceY - subTol &&
            player.y <= surfSub.surfaceY + 0.16;
          if (subTopDown || subElevCatch) {
            player.y = surfSub.surfaceY;
            if (player.vy < 0) player.vy = 0;
            remDy = Math.max(0, remDy);
          }
        }
      }

      if (hasSolidBlocks) {
        const solidHit = evaluateSolidBlockCollisions(
          currentCourse,
          player.x,
          player.y,
          player.z,
          player.vy,
          PLAYER_RADIUS,
          PLAYER_HEIGHT,
          courseTime,
          activeClimbZone,
          collapsedPlatformIds,
        );
        if (solidHit.collided) {
          player.x = solidHit.resolvedX;
          player.y = solidHit.resolvedY;
          player.z = solidHit.resolvedZ;
          if (solidHit.hitCeiling && player.vy > 0) {
            player.vy = -0.8;
            remDy = Math.min(0, remDy);
            player.squashY = 0.86;
            player.squashXZ = 1.12;
          }
          if (solidHit.nx !== 0 || solidHit.nz !== 0) {
            const vIn = player.vx * solidHit.nx + player.vz * solidHit.nz;
            if (vIn < 0) {
              player.vx -= solidHit.nx * vIn;
              player.vz -= solidHit.nz * vIn;
            }
            const dIn = remDx * solidHit.nx + remDz * solidHit.nz;
            if (dIn < 0) {
              remDx -= solidHit.nx * dIn;
              remDz -= solidHit.nz * dIn;
            }
            if (!player.grounded && solidHit.canWallJump && !isKnockedDown && player.vy < 4.5) {
              player.wallTouchNormal = { nx: solidHit.nx, nz: solidHit.nz };
              player.wallSlideTimer = 0.16;
              if (player.vy < -4.6) {
                player.vy = -4.6;
              }
              remDy = Math.max(remDy, -4.6 * dt);
              wallSlideEmitNormal = player.wallTouchNormal;
            }
          }
        }
      }
    }

    if (wallSlideEmitNormal && Math.random() < 0.28) {
      spawnParticleBurst(
        player.x - wallSlideEmitNormal.nx * 0.25,
        player.y + 0.7,
        player.z - wallSlideEmitNormal.nz * 0.25,
        1,
        "#5ce6db",
        2.0,
        0.24,
        0.7,
      );
    }

    // Keep runner softly aligned to center climbing plane during 2D side-view ascent
    if (activeClimbZone && !isKnockedDown) {
      const cLoc = worldToLocalXZ(player.x, player.z, activeClimbZone.x, activeClimbZone.z, activeClimbZone.yaw);
      const maxLat = activeClimbZone.corridorWidth * 0.42;
      const dampedLx = Math.max(-maxLat, Math.min(maxLat, THREE.MathUtils.damp(cLoc.lx, 0, 4.5, dt)));
      const aligned = localToWorldXZ(dampedLx, cLoc.lz, activeClimbZone.x, activeClimbZone.z, activeClimbZone.yaw);
      player.x = aligned.wx;
      player.z = aligned.wz;
    }

    // In-World Choice Wall Collisions (SAMR Modification M: break right door or bounce back!)
    const wallHit = evaluateChoiceWallCollisions(
      currentCourse,
      player.x,
      player.y,
      player.z,
      PLAYER_RADIUS,
      answeredTaskIds,
    );
    if (wallHit) {
      if (wallHit.isCorrect) {
        const firstAttempt = !choiceWallMissedTasks.has(wallHit.wall.taskId);
        unlockGate(wallHit.wall.gateIndex);
        bonusScore += 150;
        player.boostTimer = Math.max(player.boostTimer, 1.35);
        shakeTrauma = Math.max(shakeTrauma, 0.35);
        spawnParticleBurst(wallHit.wall.x, wallHit.wall.y + 1.8, wallHit.wall.z, 28, "#5ef28c", 8.5, 0.72, 1.25);
        soundFX.playWallShatter();
        callbacks.onInWorldGateResult?.({
          mode: "choice_wall",
          gateIndex: wallHit.wall.gateIndex,
          taskId: wallHit.wall.taskId,
          correct: true,
          firstAttempt,
          chosen: wallHit.panel.optionText,
          wall: wallHit.wall,
        });
      } else {
        // Always apply solid push-out on wrong panel so players can never phase through during hitCooldown
        const wLoc = worldToLocalXZ(player.x, player.z, wallHit.wall.x, wallHit.wall.z, wallHit.wall.yaw);
        const minFrontLz = 0.76 + PLAYER_RADIUS;
        const pushLz = wLoc.lz < 0 ? -minFrontLz : minFrontLz;
        const pushedWorld = localToWorldXZ(wLoc.lx, pushLz, wallHit.wall.x, wallHit.wall.z, wallHit.wall.yaw);
        player.x = pushedWorld.wx;
        player.z = pushedWorld.wz;
        const { fx: wfx, fz: wfz } = forwardVec(wallHit.wall.yaw);
        const fwdDot = player.vx * wfx + player.vz * wfz;
        if (fwdDot > 0) {
          player.vx -= wfx * fwdDot;
          player.vz -= wfz * fwdDot;
        }
        if (player.hitCooldown <= 0) {
          const firstAttempt = !choiceWallMissedTasks.has(wallHit.wall.taskId);
          choiceWallMissedTasks.add(wallHit.wall.taskId);
          player.vx = wallHit.knockVx;
          player.vy = wallHit.knockVy;
          player.vz = wallHit.knockVz;
          player.grounded = false;
          player.knockTimer = 0.48;
          player.hitCooldown = 0.5;
          shakeTrauma = 0.75;
          const cwNode = choiceWallNodes.find((c) => c.wall.id === wallHit.wall.id);
          const pNode = cwNode?.panels.find((pn) => pn.panel.id === wallHit.panel.id);
          if (pNode) pNode.flashTimer = 0.65;
          spawnParticleBurst(player.x, player.y + 1.0, player.z, 18, "#ef4444", 7.0, 0.55, 1.1);
          soundFX.playBrickBounce();
          callbacks.onInWorldGateResult?.({
            mode: "choice_wall",
            gateIndex: wallHit.wall.gateIndex,
            taskId: wallHit.wall.taskId,
            correct: false,
            firstAttempt,
            chosen: wallHit.panel.optionText,
            wall: wallHit.wall,
          });
        }
      }
    }

    // Enforce rotated Question Gates as solid checkpoints & Finish Arch barrier
    const gateCheck = evaluateCourseGates(currentCourse, player.z, player.x, answeredTaskIds, player.y);

    if (gateCheck.blockingGate) {
      const bg = gateCheck.blockingGate;
      const gLoc = worldToLocalXZ(player.x, player.z, bg.x, bg.z, bg.yaw);
      if (
        bg.interactionMode !== "choice_wall" &&
        Math.abs(gLoc.lx) <= bg.width * 0.65 &&
        Math.abs(player.y - bg.y) <= 4.0 &&
        gLoc.lz < 0.85 &&
        gLoc.lz > -3.5
      ) {
        const clamped = localToWorldXZ(gLoc.lx, 0.85, bg.x, bg.z, bg.yaw);
        player.x = clamped.wx;
        player.z = clamped.wz;
        const gFx = -Math.sin(bg.yaw || 0);
        const gFz = -Math.cos(bg.yaw || 0);
        const vFwd = player.vx * gFx + player.vz * gFz;
        if (vFwd > 0) {
          player.vx -= gFx * vFwd;
          player.vz -= gFz * vFwd;
        }
      }
    }

    // Trigger question dialog when entering modal gate trigger zone!
    if (gateCheck.triggeredGate && activeGateIndex !== gateCheck.triggeredGate.index) {
      activeGateIndex = gateCheck.triggeredGate.index;
      const tg = gateCheck.triggeredGate;
      const gFx = -Math.sin(tg.yaw || 0);
      const gFz = -Math.cos(tg.yaw || 0);
      checkpointPos = {
        x: tg.x - gFx * 1.4,
        y: tg.y + 0.12,
        z: tg.z - gFz * 1.4,
        yaw: tg.yaw || 0,
      };
      player.vx = 0;
      player.vz = 0;
      soundFX.playGateTrigger();
      callbacks.onReachQuestionGate?.(tg, currentCourse);
      return;
    }

    // Block crossing Finish line until ALL gates are answered!
    if (!gateCheck.canCrossFinish) {
      const f = currentCourse.finish;
      const fLoc = worldToLocalXZ(player.x, player.z, f.x, f.z, f.yaw);
      if (
        Math.abs(fLoc.lx) <= f.width * 0.65 &&
        Math.abs(player.y - f.y) <= 4.5 &&
        fLoc.lz < 1.1 &&
        fLoc.lz > -4.0
      ) {
        const clamped = localToWorldXZ(fLoc.lx, 1.1, f.x, f.z, f.yaw);
        player.x = clamped.wx;
        player.z = clamped.wz;
        const fFx = -Math.sin(f.yaw || 0);
        const fFz = -Math.cos(f.yaw || 0);
        const vFwd = player.vx * fFx + player.vz * fFz;
        if (vFwd > 0) {
          player.vx -= fFx * vFwd;
          player.vz -= fFz * vFwd;
        }
      }
    }

    // Land & surface tracking (clean top-down landing so stacked 2D ledges allow jumping up from underneath, plus Y-elevator tracking!)
    const surfAfter = sampleCourseSurfaceAt(
      currentCourse,
      player.x,
      player.y,
      player.z,
      PLAYER_RADIUS,
      courseTime,
      collapsedPlatformIds,
      bridgeStepsByTask,
    );
    const wasGrounded = player.grounded;
    const isElevatorPlat = Boolean(
      surfAfter &&
      surfAfter.platform.kind === "moving" &&
      surfAfter.platform.moveAxis === "y",
    );
    const isElevatorCatch = Boolean(
      isElevatorPlat &&
      surfAfter &&
      (player.standingPlatformId === surfAfter.platform.id ||
        (player.vy <= 1.5 && prevPlayerY >= surfAfter.surfaceY - 0.55)),
    );
    const topDownTolerance =
      surfAfter && (surfAfter.platform.kind === "ramp" || surfAfter.platform.kind === "seesaw")
        ? 0.65
        : 0.42;
    const groundSnapMargin = wasGrounded ? 0.36 : 0.08;
    const crossedTopDown = Boolean(
      surfAfter &&
      player.vy <= 0 &&
      prevPlayerY >= surfAfter.surfaceY - topDownTolerance &&
      player.y <= surfAfter.surfaceY + groundSnapMargin,
    );
    if (surfAfter && (crossedTopDown || isElevatorCatch)) {
      if (!wasGrounded && player.vy < -5.5) {
        player.squashY = 0.78;
        player.squashXZ = 1.18;
        spawnParticleBurst(player.x, surfAfter.surfaceY + 0.05, player.z, 7, "#f2eadb", 3.4, 0.35, 0.8);
        soundFX.playLand();
      }
      player.y = surfAfter.surfaceY;
      player.vy = 0;
      player.grounded = true;
      player.standingPlatformId = surfAfter.platform.id;
      player.jumpedFromIce = false;
      player.jumpsRemaining = 2;
      player.wallSlideTimer = 0;
      player.wallTouchNormal = null;
      player.groundY = surfAfter.surfaceY;

      // Activate standalone checkpoint pads (e.g. Mid-Climb Checkpoint inside 2D vertical tower!)
      if (
        surfAfter.platform.midClimbCheckpoint &&
        !activatedCheckpointIds.has(surfAfter.platform.id)
      ) {
        activatedCheckpointIds.add(surfAfter.platform.id);
        checkpointPos = {
          x: surfAfter.platform.x,
          y: surfAfter.surfaceY + 0.14,
          z: surfAfter.platform.z,
          yaw: surfAfter.platform.yaw || player.yaw,
        };
        spawnParticleBurst(surfAfter.platform.x, surfAfter.surfaceY + 1.1, surfAfter.platform.z, 22, "#22d3ee", 7.2, 0.62, 1.15);
        soundFX.playGateUnlock();
        callbacks.onMidCheckpoint?.(surfAfter.platform);
      }

      // Trigger crumbling / hex tile countdown if stepped onto solid crumbling or hex platform
      if (surfAfter.platform.kind === "crumbling" || surfAfter.platform.kind === "hex") {
        const cp = crumblingPlatformNodes.find((c) => c.platform.id === surfAfter.platform.id);
        if (cp && cp.state === "solid") {
          cp.state = "shaking";
          cp.timer = cp.platform.collapseDelay || 0.6;
          soundFX.playCrumble();
        }
      }
    } else {
      player.grounded = false;
      player.standingPlatformId = null;
      player.groundY = surfAfter ? surfAfter.surfaceY : -99;
    }

    // In-World Sentence Bridge Floor Switch Evaluation
    for (const ws of currentCourse.wordSwitches || []) {
      if (
        !answeredTaskIds.has(ws.taskId) &&
        Math.hypot(player.x - ws.courtyardX, player.z - ws.courtyardZ) <= 9.5 &&
        Math.abs(player.y - ws.courtyardY) <= 2.5
      ) {
        const { fx, fz } = forwardVec(ws.yaw);
        checkpointPos = {
          x: ws.courtyardX - fx * 4.5,
          y: ws.courtyardY + 0.12,
          z: ws.courtyardZ - fz * 4.5,
          yaw: ws.yaw || 0,
        };
      }
    }

    const stepHit =
      player.grounded && wordBridgeCooldown <= 0
        ? evaluateWordSwitchStep(currentCourse, player.x, player.y, player.z, PLAYER_RADIUS, bridgeStepsByTask)
        : null;
    if (!stepHit) {
      wordBridgeWrongGraceTimer = 0;
      wordBridgeWrongPlateId = null;
      if (!player.grounded || !evaluateWordSwitchStep(currentCourse, player.x, player.y, player.z, PLAYER_RADIUS, bridgeStepsByTask)) {
        lastSteppedPlateId = null;
      }
    } else if (stepHit.plate.id !== lastSteppedPlateId && !lockedSwitchPlateIds.has(stepHit.plate.id)) {
      const wn = wordSwitchNodes.find((item) => item.ws.id === stepHit.wordSwitch.id);
      const pNode = wn?.plates.find((item) => item.plate.id === stepHit.plate.id);
      if (stepHit.matched) {
        wordBridgeWrongGraceTimer = 0;
        wordBridgeWrongPlateId = null;
        lastSteppedPlateId = stepHit.plate.id;
        const nextStep = stepHit.stepIndex + 1;
        bridgeStepsByTask.set(stepHit.wordSwitch.taskId, nextStep);
        lockedSwitchPlateIds.add(stepHit.plate.id);
        if (pNode) pNode.locked = true;
        for (const bseg of bridgeSegmentNodes) {
          if (bseg.taskId === stepHit.wordSwitch.taskId && bseg.stepIndex < nextStep) {
            if (!bseg.mesh.visible) {
              bseg.mesh.visible = true;
              spawnParticleBurst(bseg.platform.x, bseg.platform.y + 0.6, bseg.platform.z, 12, "#5ef28c", 5.5, 0.5, 1.0);
            }
          }
        }
        spawnParticleBurst(stepHit.plate.x, stepHit.plate.y + 0.5, stepHit.plate.z, 12, "#5ef28c", 5.2, 0.45, 0.95);
        soundFX.playSwitchStep(stepHit.stepIndex);
        if (stepHit.completed) {
          const firstAttempt = !wordBridgeMissedTasks.has(stepHit.wordSwitch.taskId);
          unlockGate(stepHit.wordSwitch.gateIndex);
          bonusScore += 200;
          soundFX.playBridgeComplete();
          callbacks.onInWorldGateResult?.({
            mode: "word_bridge",
            gateIndex: stepHit.wordSwitch.gateIndex,
            taskId: stepHit.wordSwitch.taskId,
            correct: true,
            firstAttempt,
            chosen: stepHit.wordSwitch.correctOrder.join(" "),
            wordSwitch: stepHit.wordSwitch,
          });
        } else {
          callbacks.onInWorldSwitchProgress?.({
            gateIndex: stepHit.wordSwitch.gateIndex,
            taskId: stepHit.wordSwitch.taskId,
            done: nextStep,
            total: stepHit.wordSwitch.correctOrder.length,
            word: stepHit.plate.word,
            wordSwitch: stepHit.wordSwitch,
          });
        }
      } else {
        // Gentle edge-brush grace period (0.22s) so accidental glances don't hard-reset the whole sentence
        if (wordBridgeWrongPlateId !== stepHit.plate.id) {
          wordBridgeWrongPlateId = stepHit.plate.id;
          wordBridgeWrongGraceTimer = 0.22;
        } else {
          wordBridgeWrongGraceTimer -= dt;
        }
        if (wordBridgeWrongGraceTimer <= 0) {
          wordBridgeWrongGraceTimer = 0;
          wordBridgeWrongPlateId = null;
          lastSteppedPlateId = stepHit.plate.id;
          const firstAttempt = !wordBridgeMissedTasks.has(stepHit.wordSwitch.taskId);
          wordBridgeMissedTasks.add(stepHit.wordSwitch.taskId);
          wordBridgeCooldown = 0.6;
          bridgeStepsByTask.set(stepHit.wordSwitch.taskId, 0);
          if (wn) {
            for (const pl of wn.plates) {
              pl.locked = false;
              lockedSwitchPlateIds.delete(pl.plate.id);
            }
          }
          for (const bseg of bridgeSegmentNodes) {
            if (bseg.taskId === stepHit.wordSwitch.taskId) bseg.mesh.visible = false;
          }
          if (pNode) pNode.flashTimer = 0.75;
          player.vy = 6.2;
          player.grounded = false;
          spawnParticleBurst(stepHit.plate.x, stepHit.plate.y + 0.5, stepHit.plate.z, 14, "#ef4444", 5.8, 0.5, 1.0);
          soundFX.playWrong();
          callbacks.onInWorldGateResult?.({
            mode: "word_bridge",
            gateIndex: stepHit.wordSwitch.gateIndex,
            taskId: stepHit.wordSwitch.taskId,
            correct: false,
            firstAttempt,
            chosen: stepHit.plate.word,
            wordSwitch: stepHit.wordSwitch,
          });
        }
      }
    }

    // Track proximity to Choice Walls or Sentence Bridges for HUD banner
    let nextApproach = null;
    for (const cw of choiceWallNodes) {
      if (answeredTaskIds.has(cw.wall.taskId)) continue;
      if (Math.hypot(player.x - cw.wall.x, player.z - cw.wall.z) <= 23) {
        nextApproach = {
          mode: "choice_wall",
          gateIndex: cw.wall.gateIndex,
          taskId: cw.wall.taskId,
          promptDe: cw.wall.promptDe,
          hintDe: cw.wall.hintDe,
        };
        break;
      }
    }
    if (!nextApproach) {
      for (const wn of wordSwitchNodes) {
        if (answeredTaskIds.has(wn.ws.taskId)) continue;
        if (Math.hypot(player.x - wn.ws.courtyardX, player.z - wn.ws.courtyardZ) <= 19) {
          nextApproach = {
            mode: "word_bridge",
            gateIndex: wn.ws.gateIndex,
            taskId: wn.ws.taskId,
            promptDe: wn.ws.promptDe,
            hintDe: wn.ws.hintDe,
            done: bridgeStepsByTask.get(wn.ws.taskId) || 0,
            total: wn.ws.correctOrder.length,
          };
          break;
        }
      }
    }
    const nextKey = nextApproach
      ? `${nextApproach.mode}:${nextApproach.taskId}:${nextApproach.done ?? ""}`
      : "";
    if (nextKey !== reportedApproachKey) {
      reportedApproachKey = nextKey;
      callbacks.onApproachInWorldGate?.(nextApproach);
    }

    // Footstep sound while running on track
    const horizSpeed = Math.hypot(player.vx, player.vz);
    if (!isKnockedDown && player.grounded && horizSpeed > 3.2) {
      soundFX.playFootstep(nowMs);
    }

    // Obstacle collisions (spinners, pendulums, bumpers, boost pads, jump pads)
    const hit = evaluateObstacleCollisions(
      currentCourse,
      player.x,
      player.y,
      player.z,
      PLAYER_RADIUS,
      PLAYER_HEIGHT,
      courseTime,
    );
    if (hit) {
      if (hit.kind === "jumppad" && player.jumpPadCooldown <= 0) {
        player.vy = hit.knockVy;
        player.vx = hit.knockVx;
        player.vz = hit.knockVz;
        player.grounded = false;
        player.standingPlatformId = null;
        player.coyoteTimer = 0;
        player.jumpedFromIce = false;
        player.jumpsRemaining = 1; // still keep 1 mid-air double jump after launch!
        player.jumpPadCooldown = 0.35;
        player.launchLockTimer = 0.28;
        player.knockTimer = 0.22;
        player.squashY = 1.34;
        player.squashXZ = 0.78;
        shakeTrauma = Math.max(shakeTrauma, 0.28);
        const jp = jumpPadObjects.find((j) => j.obs.id === hit.obstacleId);
        if (jp) jp.popTimer = 0.32;
        spawnParticleBurst(player.x, player.y + 0.2, player.z, 18, "#ff4fd8", 7.4, 0.55, 1.1);
        soundFX.playJumpPad();
      } else if (hit.kind === "boost") {
        if (player.boostTimer < 0.7) {
          soundFX.playBoost();
          spawnParticleBurst(player.x, player.y + 0.2, player.z, 12, "#5ce6db", 6.2, 0.45, 1.0);
        }
        player.boostTimer = 1.15;
        const proj = player.vx * hit.knockVx + player.vz * hit.knockVz;
        if (proj < BOOST_RUN_SPEED) {
          player.vx += hit.knockVx * (BOOST_RUN_SPEED - proj);
          player.vz += hit.knockVz * (BOOST_RUN_SPEED - proj);
        }
      } else if (hit.isHazard && player.hitCooldown <= 0 && !debugInvulnerable) {
        if (player.shieldCharges > 0) {
          player.shieldCharges = Math.max(0, player.shieldCharges - 1);
          if (player.shieldCharges === 0) player.shieldTimer = 0;
          player.hitCooldown = 0.85;
          player.vy = Math.max(player.vy, 7.2);
          shakeTrauma = Math.max(shakeTrauma, 0.32);
          spawnParticleBurst(player.x, player.y + 0.9, player.z, 22, "#67e8f9", 7.8, 0.55, 1.15);
          soundFX.playShieldBlock();
        } else {
          player.vx = hit.knockVx;
          player.vy = hit.knockVy;
          player.vz = hit.knockVz;
          player.grounded = false;
          player.knockTimer = 0.72;
          player.hitCooldown = 0.45;
          hitstopTimer = 0.042;
          shakeTrauma = 0.88;
          player.squashY = 0.72;
          player.squashXZ = 1.24;
          spawnParticleBurst(player.x, player.y + 0.7, player.z, 18, "#ff5a1f", 8.0, 0.52, 1.15);
          if (hit.kind === "bumper") {
            const bm = bumperObjects.find((b) => b.obs.id === hit.obstacleId);
            if (bm) bm.popTimer = 0.25;
            soundFX.playBumper();
          } else if (hit.kind === "laser_trap") {
            soundFX.playLaserZap();
          } else if (hit.kind === "spike_trap") {
            soundFX.playSpikeHit();
          } else {
            soundFX.playHit();
          }
        }
      }
    }

    // Crash-style Enemy collisions (stomp bounce on head vs side knockback)
    const enemyHit = evaluateEnemyCollisions(
      currentCourse,
      player.x,
      player.y,
      player.z,
      player.vy,
      PLAYER_RADIUS,
      PLAYER_HEIGHT,
      courseTime,
      defeatedEnemyIds,
    );
    if (enemyHit) {
      const en = enemyNodes.find((n) => n.enemy.id === enemyHit.enemyId);
      if (enemyHit.interaction === "stomp") {
        if (en && en.isBoss) {
          if (en.bossHurtCooldown <= 0 && !en.bossDefeated) {
            damageBoss(en, player.x, player.y + 0.3, player.z);
          }
          player.vy = enemyHit.bounceVy;
          player.launchLockTimer = 0.28;
          player.grounded = false;
          player.jumpsRemaining = 1; // restore double jump on boss bounce!
          player.flipTimer = 0.36;
          player.squashY = 1.3;
          player.squashXZ = 0.8;
          shakeTrauma = Math.max(shakeTrauma, 0.32);
          soundFX.playEnemyStomp();
        } else {
          defeatedEnemyIds.add(enemyHit.enemyId);
          if (en) {
            en.defeatedUntil = courseTime + 6.5;
            en.flyTimer = 0;
          }
          player.vy = enemyHit.bounceVy;
          player.launchLockTimer = 0.24;
          player.grounded = false;
          player.jumpsRemaining = 1; // restore double jump on enemy bounce!
          player.flipTimer = 0.36;
          player.squashY = 1.3;
          player.squashXZ = 0.8;
          bonusScore += 150;
          shakeTrauma = Math.max(shakeTrauma, 0.25);
          spawnParticleBurst(player.x, player.y + 0.2, player.z, 18, "#f4c44e", 6.8, 0.5, 1.05);
          soundFX.playEnemyStomp();
        }
      } else if (player.hitCooldown <= 0 && !debugInvulnerable) {
        if (player.shieldCharges > 0) {
          player.shieldCharges = Math.max(0, player.shieldCharges - 1);
          if (player.shieldCharges === 0) player.shieldTimer = 0;
          player.hitCooldown = 0.85;
          player.vy = 8.2;
          shakeTrauma = Math.max(shakeTrauma, 0.32);
          spawnParticleBurst(player.x, player.y + 0.9, player.z, 22, "#67e8f9", 7.8, 0.55, 1.15);
          soundFX.playShieldBlock();
        } else {
          player.vx = enemyHit.knockVx;
          player.vy = enemyHit.knockVy;
          player.vz = enemyHit.knockVz;
          player.grounded = false;
          player.knockTimer = 0.78;
          player.hitCooldown = 0.55;
          hitstopTimer = 0.045;
          shakeTrauma = 0.92;
          player.squashY = 0.72;
          player.squashXZ = 1.24;
          spawnParticleBurst(player.x, player.y + 0.6, player.z, 18, "#ff4fd8", 7.8, 0.52, 1.15);
          soundFX.playHit();
        }
      }
    }

    // Soft arena boundary clamp while engaged in a 3-phase boss fight
    for (const en of enemyNodes) {
      if (!en.isBoss || !en.bossEngaged || en.bossDefeated) continue;
      const dxB = player.x - en.enemy.x;
      const dzB = player.z - en.enemy.z;
      const dB = Math.hypot(dxB, dzB);
      if (dB > 16.0 && dB < 22.0) {
        const s = 16.0 / dB;
        player.x = en.enemy.x + dxB * s;
        player.z = en.enemy.z + dzB * s;
      }
    }

    // Star pickups
    for (const st of starObjects) {
      if (st.collected) continue;
      const d = Math.hypot(player.x - st.data.x, player.y + 0.75 - st.data.y, player.z - st.data.z);
      if (d <= 1.35) {
        st.collected = true;
        if (starInst) {
          starDummy.position.set(0, -100, 0);
          starDummy.scale.setScalar(0.001);
          starDummy.updateMatrix();
          starInst.setMatrixAt(st.index, starDummy.matrix);
          starInst.instanceMatrix.needsUpdate = true;
        }
        collectedStarIds.add(st.data.id);
        starsCollected += 1;
        bonusScore += 100;
        spawnParticleBurst(st.data.x, st.data.y, st.data.z, 12, "#f4c44e", 5.8, 0.5, 0.95);
        soundFX.playStar();
        emitProgressUpdate();
      }
    }

    // German Vocab & Quick-Tip Orb pickups
    for (const vo of vocabOrbNodes) {
      if (vo.collected) continue;
      const d = Math.hypot(player.x - vo.data.x, player.y + 0.75 - vo.data.y, player.z - vo.data.z);
      if (d <= 1.45) {
        vo.collected = true;
        vo.grp.visible = false;
        bonusScore += 120;
        spawnParticleBurst(vo.data.x, vo.data.y, vo.data.z, 16, "#5ce6db", 6.5, 0.55, 1.05);
        spawnParticleBurst(vo.data.x, vo.data.y + 0.3, vo.data.z, 10, "#f4c44e", 5.5, 0.5, 0.9);
        soundFX.playVocabOrb();
        emitProgressUpdate();
        callbacks.onCollectVocabOrb?.(vo.data);
      }
    }

    // 10s Countdown TNT Math Crates (triggered from ANY side OR landing on top!)
    for (const tc of tntCrateNodes) {
      if (tc.state === "cooldown") {
        if (courseTime >= tc.cooldownUntil) {
          tc.state = "ready";
          tc.grp.visible = true;
          tc.grp.scale.set(1, 1, 1);
          tc.sparkMesh.visible = true;
        }
        continue;
      }
      if (tc.state !== "ready") continue;
      const dx = Math.abs(player.x - tc.crate.x);
      const dz = Math.abs(player.z - tc.crate.z);
      const reachXZ = tc.crate.size * 0.5 + PLAYER_RADIUS + 0.14;
      if (
        dx <= reachXZ &&
        dz <= reachXZ &&
        player.y <= tc.crate.y + tc.crate.height + 0.95 &&
        player.y + PLAYER_HEIGHT >= tc.crate.y - 0.15
      ) {
        tc.state = "active";
        tntFocusCrateId = tc.crate.id;
        // If runner jumped onto the top, stand neatly on crate; if touched from side, stay right next to crate so both stay clearly visible!
        if (player.y >= tc.crate.y + tc.crate.height * 0.6) {
          player.x = tc.crate.x;
          player.z = tc.crate.z;
          player.y = tc.crate.y + tc.crate.height;
        }
        player.vx = 0;
        player.vy = 0;
        player.vz = 0;
        player.grounded = true;
        player.jumpsRemaining = 2;
        soundFX.playTntStart();
        spawnParticleBurst(tc.crate.x, tc.crate.y + tc.crate.height + 0.15, tc.crate.z, 16, "#ff9f2e", 6.5, 0.5, 1.05);
        callbacks.onReachTntCrate?.(tc.crate);
        return;
      }
    }

    // Void fall -> respawn cleanly at last checkpoint!
    if (player.y < currentCourse.voidY) {
      soundFX.playFall();
      shakeTrauma = 0.5;
      resetRunnerToPoint(checkpointPos);
      snapCameraBehindPlayer();
      callbacks.onCheckpointRespawn?.();
    }

    // Personal-best ghost runner recording & replay interpolation
    if (!finishReachedSent) {
      ghostRecordAccum += dt;
      if (ghostRecordAccum >= 0.15 && ghostRecording.length < 1800) {
        ghostRecordAccum = 0;
        ghostRecording.push([
          Math.round(runElapsedSec * 10),
          Math.round(player.x * 10),
          Math.round(player.y * 10),
          Math.round(player.z * 10),
          Math.round(player.yaw * 10),
        ]);
      }
      if (ghostPlayback && ghostPlayback.length >= 2) {
        const t10 = runElapsedSec * 10;
        const lastSample = ghostPlayback[ghostPlayback.length - 1];
        if (t10 <= lastSample[0]) {
          let lo = 0;
          while (lo < ghostPlayback.length - 2 && ghostPlayback[lo + 1][0] < t10) lo++;
          const a = ghostPlayback[lo];
          const b = ghostPlayback[lo + 1];
          const span = Math.max(0.001, b[0] - a[0]);
          const f = Math.max(0, Math.min(1, (t10 - a[0]) / span));
          ghostMesh.visible = true;
          ghostMesh.position.set(
            (a[1] + (b[1] - a[1]) * f) * 0.1,
            (a[2] + (b[2] - a[2]) * f) * 0.1 + 0.75,
            (a[3] + (b[3] - a[3]) * f) * 0.1,
          );
          ghostMesh.rotation.y = (a[4] + (b[4] - a[4]) * f) * 0.1;
        } else {
          ghostMesh.visible = false;
        }
      } else {
        ghostMesh.visible = false;
      }
    }

    // Check Finish Crown Crossing
    if (!finishReachedSent && gateCheck.reachedFinish) {
      finishReachedSent = true;
      player.vx = 0;
      player.vz = 0;
      player.waveTimer = 3.0;
      const medal = resolveTimeTrialMedal(runElapsedSec, currentMedals);
      const pbInfo = saveGhostIfBest(runElapsedSec);
      ghostMesh.visible = false;
      spawnParticleBurst(currentCourse.finish.x, currentCourse.finish.y + 2.2, currentCourse.finish.z, 34, "#f4c44e", 9.0, 1.0, 1.35);
      spawnParticleBurst(currentCourse.finish.x, currentCourse.finish.y + 2.4, currentCourse.finish.z, 24, "#5ef28c", 8.5, 0.95, 1.25);
      callbacks.onReachFinish?.({
        level: currentCourse.level,
        elapsedSec: runElapsedSec,
        starsCollected,
        totalStars: starObjects.length,
        bonusScore,
        medals: currentMedals,
        medal,
        personalBestSec: pbInfo.personalBestSec,
        isNewPersonalBest: pbInfo.isNewPersonalBest,
      });
    }

    // Character Facing & Procedural Rig Pose (including crisp somersault on Double Jump)
    if (!isKnockedDown && horizSpeed > 0.35) {
      const goalYaw = Math.atan2(-player.vx, -player.vz);
      player.yaw = lerpYawAngle(player.yaw, goalYaw, 1 - Math.exp(-dt * 14));
    }

    player.squashY = THREE.MathUtils.damp(player.squashY, 1, 14, dt);
    player.squashXZ = THREE.MathUtils.damp(player.squashXZ, 1, 14, dt);

    localRig.root.position.set(player.x, player.y, player.z);
    localRig.root.scale.set(player.squashXZ, player.squashY, player.squashXZ);
    if (player.flipTimer > 0) {
      const flipFrac = 1 - player.flipTimer / 0.42;
      localRig.root.rotation.x = flipFrac * Math.PI * 2;
    } else {
      localRig.root.rotation.x = 0;
    }

    const anim = isKnockedDown
      ? "tumble"
      : !player.grounded
        ? "jump"
        : horizSpeed > 6.2
          ? "run"
          : horizSpeed > 0.5
            ? "walk"
            : "idle";
    localRig.applyPose({
      dt,
      t: courseTime,
      yaw: player.yaw,
      speed: horizSpeed,
      anim,
      jumpY: player.grounded ? 0 : Math.max(0.1, player.y - player.groundY),
      waveTimer: player.waveTimer,
      sprinting: Boolean(player.isSprinting),
    });

    hudBroadcastAccum += dt;
    if (hudBroadcastAccum >= 0.08) {
      hudBroadcastAccum = 0;
      emitProgressUpdate();
    }
  }

  function getChaseCamMetrics() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const isPortrait = aspect < 0.85;
    return {
      dist: isPortrait ? 10.6 : 8.4,
      baseHeight: isPortrait ? 5.15 : 4.35,
      fov: isPortrait ? 64 : 58,
    };
  }

  function snapCameraBehindPlayer() {
    const m = getChaseCamMetrics();
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const isPortrait = aspect < 0.85;
    const climbZone = currentCourse ? getActiveClimbZone(currentCourse, player.x, player.y, player.z) : null;
    if (climbZone) {
      camYaw = wrapAnglePi(climbZone.yaw + Math.PI * 0.5);
      camOrbitYawOffset = 0;
      camOrbitPitchOffset = 0;
    }
    const dist = climbZone ? (isPortrait ? 25.0 : 21.5) : m.dist;
    const height = climbZone ? 3.1 : m.baseHeight + camOrbitPitchOffset * 4.0;
    const effYaw = camYaw + camOrbitYawOffset;
    camPos.set(
      player.x + Math.sin(effYaw) * dist,
      player.y + height,
      player.z + Math.cos(effYaw) * dist,
    );
    if (climbZone) {
      const zFwd = forwardVec(climbZone.yaw);
      camLook.set(
        player.x + zFwd.fx * 2.4,
        player.y + 1.85,
        player.z + zFwd.fz * 2.4,
      );
    } else {
      camLook.set(
        player.x - Math.sin(effYaw) * 4.6,
        player.y + 1.45,
        player.z - Math.cos(effYaw) * 4.6,
      );
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  function updateChaseCamera(dt, nowSec) {
    if (gameState === "title" || gameState === "lobby_wait" || gameState === "countdown") {
      // Frame the runner + starting plaza classmates & opening obstacle gauntlet
      const isWide = window.innerWidth >= 980;
      const orbitA = Math.sin(nowSec * 0.28) * 0.22;
      const lateralLookShift = gameState === "title" && isWide ? -4.2 : 0;
      const sideOffset = gameState === "title" && isWide ? 4.8 : 0;
      camTargetPos.set(
        player.x + sideOffset + Math.sin(orbitA) * 2.1,
        player.y + (gameState === "countdown" ? 4.4 : 5.0),
        player.z + (gameState === "countdown" ? 8.6 : 10.2),
      );
      camTargetLook.set(player.x + lateralLookShift, player.y + 1.4, player.z - 14);
      camPos.lerp(camTargetPos, 1 - Math.exp(-dt * 4));
      camLook.lerp(camTargetLook, 1 - Math.exp(-dt * 4));
      camera.position.copy(camPos);
      camera.lookAt(camLook);
      if (Math.abs(camera.fov - 56) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, 56, 6, dt);
        camera.updateProjectionMatrix();
      }
      localRig.root.position.set(player.x, player.y, player.z);
      localRig.applyPose({ dt, t: nowSec, yaw: 0, speed: 0, anim: "idle", waveTimer: Math.sin(nowSec * 0.6) > 0.7 ? 0.5 : 0 });
    } else if (gameState === "spectating") {
      const peers = remoteMgr.getActivePeers(currentLevel);
      let targetPeer = spectatorTargetId ? peers.find((p) => p.id === spectatorTargetId) : null;
      if (!targetPeer && peers.length > 0) {
        targetPeer = peers[0];
        spectatorTargetId = targetPeer.id;
      }
      if (targetPeer) {
        const peerClimb = currentCourse
          ? getActiveClimbZone(currentCourse, targetPeer.x, targetPeer.y, targetPeer.z)
          : null;
        const peerProg = currentCourse
          ? sampleCourseTrackProgress(currentCourse, targetPeer.x, targetPeer.z)
          : { nearestYaw: targetPeer.yaw || 0 };
        const specYaw = peerClimb
          ? wrapAnglePi(peerClimb.yaw + Math.PI * 0.5)
          : peerProg.nearestYaw;
        const dist = peerClimb ? 22.5 : 9.8;
        const height = peerClimb ? 3.5 : 4.8;
        camTargetPos.set(
          targetPeer.x + Math.sin(specYaw) * dist,
          targetPeer.y + height,
          targetPeer.z + Math.cos(specYaw) * dist,
        );
        camTargetLook.set(
          targetPeer.x - Math.sin(specYaw) * (peerClimb ? 0 : 4.2),
          targetPeer.y + 1.5,
          targetPeer.z - Math.cos(specYaw) * (peerClimb ? 0 : 4.2),
        );
        waterMesh.position.set(targetPeer.x, -10.8, targetPeer.z);
        skyDome.position.set(targetPeer.x, 0, targetPeer.z);
        sunLight.position.set(targetPeer.x + 22, targetPeer.y + 38, targetPeer.z + 18);
        sunLight.target.position.set(targetPeer.x, targetPeer.y, targetPeer.z - 6);
        sunLight.target.updateMatrixWorld();
      } else if (currentCourse) {
        // Scenic finish-podium orbit when no other racers remain
        const f = currentCourse.finish;
        const ang = nowSec * 0.35;
        camTargetPos.set(f.x + Math.sin(ang) * 14, f.y + 7.2, f.z + Math.cos(ang) * 14);
        camTargetLook.set(f.x, f.y + 2.6, f.z);
        waterMesh.position.set(f.x, -10.8, f.z);
        skyDome.position.set(f.x, 0, f.z);
      }
      camPos.x = THREE.MathUtils.damp(camPos.x, camTargetPos.x, 6.5, dt);
      camPos.y = THREE.MathUtils.damp(camPos.y, camTargetPos.y, 6.5, dt);
      camPos.z = THREE.MathUtils.damp(camPos.z, camTargetPos.z, 6.5, dt);
      camLook.x = THREE.MathUtils.damp(camLook.x, camTargetLook.x, 8.0, dt);
      camLook.y = THREE.MathUtils.damp(camLook.y, camTargetLook.y, 8.0, dt);
      camLook.z = THREE.MathUtils.damp(camLook.z, camTargetLook.z, 8.0, dt);
      camera.position.copy(camPos);
      camera.lookAt(camLook);
      contactShadow.visible = false;
      return;
    } else {
      const m = getChaseCamMetrics();
      const aspect = window.innerWidth / Math.max(1, window.innerHeight);
      const isPortrait = aspect < 0.85;
      const in2dClimb = Boolean(activeClimbZone);
      const dist = in2dClimb ? (isPortrait ? 25.0 : 21.5) : m.dist;
      const height = in2dClimb ? 3.1 : m.baseHeight + camOrbitPitchOffset * 4.0;
      const effYaw = camYaw + camOrbitYawOffset;
      camTargetPos.set(
        player.x + Math.sin(effYaw) * dist,
        player.y + height,
        player.z + Math.cos(effYaw) * dist,
      );
      if (in2dClimb) {
        const zFwd = forwardVec(activeClimbZone.yaw);
        camTargetLook.set(
          player.x + zFwd.fx * 2.4,
          player.y + 1.85,
          player.z + zFwd.fz * 2.4,
        );
      } else {
        camTargetLook.set(
          player.x - Math.sin(effYaw) * 4.6,
          player.y + 1.45,
          player.z - Math.cos(effYaw) * 4.6,
        );
      }

      camPos.x = THREE.MathUtils.damp(camPos.x, camTargetPos.x, in2dClimb ? 7.5 : 10.5, dt);
      camPos.y = THREE.MathUtils.damp(camPos.y, camTargetPos.y, 7.5, dt);
      camPos.z = THREE.MathUtils.damp(camPos.z, camTargetPos.z, in2dClimb ? 7.5 : 10.5, dt);

      camLook.x = THREE.MathUtils.damp(camLook.x, camTargetLook.x, in2dClimb ? 8.5 : 12, dt);
      camLook.y = THREE.MathUtils.damp(camLook.y, camTargetLook.y, 9, dt);
      camLook.z = THREE.MathUtils.damp(camLook.z, camTargetLook.z, in2dClimb ? 8.5 : 12, dt);

      shakeTrauma = Math.max(0, shakeTrauma - dt * 2.2);
      const shakeMag = shakeTrauma * shakeTrauma * 0.42;
      camera.position.set(
        camPos.x + (Math.random() - 0.5) * shakeMag,
        camPos.y + (Math.random() - 0.5) * shakeMag,
        camPos.z,
      );
      camera.lookAt(camLook);

      const baseFov = in2dClimb ? (isPortrait ? 52 : 45) : m.fov;
      const desiredFov =
        player.boostTimer > 0
          ? baseFov + 9
          : player.isSprinting
            ? baseFov + 5
            : baseFov;
      if (Math.abs(camera.fov - desiredFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, desiredFov, 7, dt);
        camera.updateProjectionMatrix();
      }
    }

    // Keep water plane and sky dome centered under runner across wide winding tracks
    waterMesh.position.set(player.x, -10.8, player.z);
    skyDome.position.set(player.x, player.y * 0.5, player.z);

    // Contact shadow follows player vertically
    const hasFloor = player.groundY > -20;
    contactShadow.visible = hasFloor;
    if (hasFloor) {
      const hAbove = Math.max(0, player.y - player.groundY);
      const scale = Math.max(0.35, 1.0 - hAbove * 0.14);
      contactShadow.position.set(player.x, player.groundY + 0.03, player.z);
      contactShadow.scale.setScalar(scale);
      shadowMat.opacity = Math.max(0.12, 0.72 - hAbove * 0.12);
    }

    // Tight directional shadow frustum tracks the runner
    sunLight.position.set(player.x + 22, player.y + 38, player.z + 18);
    sunLight.target.position.set(player.x, player.y, player.z - 6);
    sunLight.target.updateMatrixWorld();
  }

  // ---------------- Software-GL Paced Render Loop ----------------

  let disposed = false;
  let lastFrameMs = performance.now();
  let syncTimer = null;

  function scheduleNextFrame(cb) {
    if (disposed) return;
    if (!isSoftwareGl) {
      requestAnimationFrame(cb);
      return;
    }
    const gl = renderer.getContext();
    if (typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext) {
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const pollFence = () => {
        if (disposed) return;
        const status = gl.clientWaitSync(fence, 0, 0);
        if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
          gl.deleteSync(fence);
          requestAnimationFrame(cb);
        } else {
          syncTimer = setTimeout(pollFence, 10);
        }
      };
      syncTimer = setTimeout(pollFence, 8);
    } else {
      syncTimer = setTimeout(() => {
        if (!disposed) requestAnimationFrame(cb);
      }, 32);
    }
  }

  function stepFreeFlyCamera(dt) {
    const turbo = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const flySpeed = turbo ? 46 : 24;

    let fMove = 0;
    let rMove = 0;
    let uMove = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) fMove += 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) fMove -= 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) rMove -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) rMove += 1;
    if (keys.has("Space") || keys.has("KeyE")) uMove += 1;
    if (keys.has("KeyC") || keys.has("KeyQ")) uMove -= 1;

    const fx = -Math.sin(freeFlyCam.yaw) * Math.cos(freeFlyCam.pitch);
    const fy = Math.sin(freeFlyCam.pitch);
    const fz = -Math.cos(freeFlyCam.yaw) * Math.cos(freeFlyCam.pitch);
    const rx = Math.cos(freeFlyCam.yaw);
    const rz = -Math.sin(freeFlyCam.yaw);

    freeFlyCam.x += (fx * fMove + rx * rMove) * flySpeed * dt;
    freeFlyCam.y += (fy * fMove + uMove) * flySpeed * dt;
    freeFlyCam.z += (fz * fMove + rz * rMove) * flySpeed * dt;

    camera.position.set(freeFlyCam.x, freeFlyCam.y, freeFlyCam.z);
    camera.lookAt(freeFlyCam.x + fx * 12, freeFlyCam.y + fy * 12, freeFlyCam.z + fz * 12);
    waterMesh.position.set(freeFlyCam.x, -10.8, freeFlyCam.z);
    skyDome.position.set(freeFlyCam.x, 0, freeFlyCam.z);
    sunLight.position.set(freeFlyCam.x + 22, freeFlyCam.y + 38, freeFlyCam.z + 18);
    sunLight.target.position.set(freeFlyCam.x, freeFlyCam.y, freeFlyCam.z - 6);
    sunLight.target.updateMatrixWorld();
  }

  function frame(nowMs) {
    if (disposed) return;
    const rawDt = (nowMs - lastFrameMs) / 1000;
    lastFrameMs = nowMs;
    if (rawDt > 0.0005 && rawDt < 0.5) {
      debugFps = debugFps * 0.88 + (1 / rawDt) * 0.12;
    }
    const simDt = Math.min(0.24, Math.max(0.001, rawDt));
    const visDt = Math.min(0.08, simDt);
    const nowSec = nowMs * 0.001;

    if (
      gameState === "title" ||
      gameState === "lobby_wait" ||
      gameState === "countdown" ||
      gameState === "spectating"
    ) {
      courseTime += visDt;
      stepCourseVisuals(courseTime, visDt);
    } else if (gameState === "playing") {
      if (debugFreeFly) {
        courseTime += visDt;
        stepCourseVisuals(courseTime, visDt);
      } else {
        const subSteps = Math.max(1, Math.ceil(simDt / 0.025));
        const subDt = simDt / subSteps;
        for (let s = 0; s < subSteps; s++) {
          stepGameplay(subDt, nowMs);
          if (gameState !== "playing") break;
        }
        stepCourseVisuals(courseTime, visDt);
      }
    } else if (gameState === "math" && tntFocusCrateId) {
      // Keep live TNT crate sparks & 3D scene animating in background while freezing courseTime!
      stepCourseVisuals(courseTime, visDt);
    } else {
      // Paused / Question / Stamina Math / Gameover: freeze gameplay physics
      if (finishCrownMesh) finishCrownMesh.rotation.y += visDt * 0.8;
    }

    stepParticles(visDt);
    remoteMgr.step(visDt, nowSec, {
      localRoomId: null,
      localLevel: currentLevel,
      interiorOrigin: { x: 0, y: 0, z: 0 },
    });
    if (debugFreeFly) {
      stepFreeFlyCamera(visDt);
    } else {
      updateChaseCamera(visDt, nowSec);
    }
    updateDebugHitboxes();

    renderer.render(scene, camera);
    scheduleNextFrame(frame);
  }

  loadCourseLevel(1);
  scheduleNextFrame(frame);

  return {
    loadLevel(levelNum, worldOptions = null) {
      loadCourseLevel(levelNum, worldOptions);
    },
    restartRun() {
      resetRunProgress();
    },
    setGameState(nextState) {
      const prev = gameState;
      gameState = nextState;
      if (nextState === "playing" && (prev === "title" || prev === "gameover") && !debugFreeFly) {
        snapCameraBehindPlayer();
      }
      if (nextState === "playing") {
        soundFX.startWorldMusic();
      } else {
        soundFX.stopWorldMusic();
      }
      if (nextState !== "playing") {
        keys.clear();
        jumpHeld = false;
      }
    },
    getGameState: () => gameState,
    getCurrentCourse: () => currentCourse,
    unlockGate,
    refreshLocalizedTextures,
    setMasteryPendingCount(count) {
      masteryPendingCount = Math.max(0, Math.trunc(Number(count) || 0));
      syncFinishBarrierVisuals();
      emitProgressUpdate();
    },
    resetFinishTrigger() {
      finishReachedSent = false;
    ghostRecording = [];
    ghostRecordAccum = 0;
    ghostMesh.visible = false;
    for (const [pid, eff] of semanticGateEffects.entries()) {
      const pn = platformNodeMap.get(pid);
      if (pn && pn.mesh) {
        pn.mesh.position.y = eff.baseY;
      }
    }
    semanticGateEffects = new Map();
    },
    triggerComboSurge(durationSec = 2.5) {
      player.boostTimer = Math.max(player.boostTimer, Number(durationSec) || 2.5);
      player.stamina = Math.min(STAMINA_MAX, player.stamina + 20);
      spawnParticleBurst(player.x, player.y + 0.9, player.z, 16, "#5ef28c", 6.8, 0.52, 1.05);
      emitProgressUpdate();
    },
    defuseTntCrate(crateId) {
      tntFocusCrateId = null;
      const tc = tntCrateNodes.find((item) => item.crate.id === crateId);
      if (tc) {
        tc.state = "defused";
        tc.grp.visible = true;
        tc.grp.scale.set(0.94, 0.42, 0.94);
        tc.sparkMesh.visible = false;
      }
      bonusScore += 200;
      player.stamina = Math.min(STAMINA_MAX, player.stamina + 35);
      player.staminaRegenDelay = 0;
      player.staminaOverchargeTimer = Math.max(player.staminaOverchargeTimer, 3.0);
      player.vy = 11.8;
      player.launchLockTimer = 0.24;
      player.hitCooldown = Math.max(player.hitCooldown, 1.2);
      player.grounded = false;
      player.jumpsRemaining = 2;
      spawnParticleBurst(player.x, player.y + 0.8, player.z, 22, "#5ef28c", 7.2, 0.6, 1.15);
      soundFX.playStaminaRefill();
      emitProgressUpdate();
    },
    triggerTntBlastLaunch(crateId, durationSec = 1.4) {
      tntFocusCrateId = null;
      const tc = tntCrateNodes.find((item) => item.crate.id === crateId);
      if (debugInvulnerable) {
        if (tc) {
          tc.state = "cooldown";
          tc.cooldownUntil = courseTime + 4.0;
          tc.grp.visible = false;
        }
        soundFX.playShieldBlock();
        emitProgressUpdate();
        return;
      }
      let blastDx = Math.sin(player.yaw || 0);
      let blastDz = Math.cos(player.yaw || 0);
      if (tc) {
        tc.state = "cooldown";
        tc.cooldownUntil = courseTime + 5.5;
        tc.grp.visible = false;
        const dx = player.x - tc.crate.x;
        const dz = player.z - tc.crate.z;
        const len = Math.hypot(dx, dz);
        if (len > 0.15) {
          blastDx = dx / len;
          blastDz = dz / len;
        }
        spawnParticleBurst(tc.crate.x, tc.crate.y + 1.1, tc.crate.z, 40, "#ff4d2e", 11.5, 0.95, 1.65);
        spawnParticleBurst(tc.crate.x, tc.crate.y + 1.3, tc.crate.z, 26, "#ffd54f", 9.8, 0.85, 1.4);
      }
      player.vx = blastDx * 13.5;
      player.vz = blastDz * 13.5;
      player.vy = 18.2;
      player.grounded = false;
      player.standingPlatformId = null;
      player.launchLockTimer = Math.max(0.45, durationSec);
      player.knockdownTimer = durationSec;
      player.knockTimer = durationSec;
      tntBlastFlight = { active: true, timer: durationSec, crateId };
      shakeTrauma = 1.0;
      soundFX.playExplosion();
      emitProgressUpdate();
    },
    detonateTntCrate(crateId) {
      this.triggerTntBlastLaunch(crateId, 1.4);
    },
    triggerJump: triggerJumpInput,
    releaseJump: releaseJumpInput,
    setMobileSprint(active) {
      mobileSprintHeld = Boolean(active);
    },
    refillStaminaFromMath(boostSec = 6) {
      player.stamina = STAMINA_MAX;
      player.staminaRegenDelay = 0;
      player.staminaOverchargeTimer = Math.max(player.staminaOverchargeTimer, Number(boostSec) || 6);
      spawnParticleBurst(player.x, player.y + 0.9, player.z, 18, "#f4c44e", 6.2, 0.55, 1.0);
      soundFX.playStaminaRefill();
      emitProgressUpdate();
    },
    setJoystickInput(x, y) {
      joyX = Math.max(-1, Math.min(1, Number(x) || 0));
      joyY = Math.max(-1, Math.min(1, Number(y) || 0));
    },
    setAutoRun() {
      autoRun = false;
    },
    isAutoRun: () => false,
    // "Hängengeblieben?" – bring the runner back to the last checkpoint.
    respawnAtCheckpoint() {
      if (gameState !== "playing") return;
      resetRunnerToPoint(checkpointPos);
      joyX = 0;
      joyY = 0;
      callbacks.onCheckpointRespawn?.();
    },
    setSlapEnabled(enabled) {
      slapEnabled = Boolean(enabled);
      emitProgressUpdate();
    },
    isSlapEnabled: () => slapEnabled,
    triggerLocalSlap() {
      if (gameState !== "playing") return { ok: false, reason: "not_playing" };
      if (player.knockdownTimer > 0) return { ok: false, reason: "knocked_down" };
      if (player.slapCooldown > 0) return { ok: false, reason: "cooldown" };

      player.slapCooldown = SLAP_COOLDOWN_SEC;
      player.waveTimer = 0.42;
      const aimYaw = Math.hypot(player.vx, player.vz) > 0.5 ? player.yaw : (camYaw + camOrbitYawOffset);
      player.yaw = aimYaw;
      const dirX = -Math.sin(aimYaw);
      const dirZ = -Math.cos(aimYaw);

      // First check patrolling/charging Crash-style enemies within slap reach (always works!)
      let hitEnemy = null;
      let bestDist = Infinity;
      for (const en of enemyNodes) {
        if (defeatedEnemyIds.has(en.enemy.id)) continue;
        const es = getEnemyStateAt(en.enemy, courseTime);
        if (Math.abs(es.y - player.y) > 2.4) continue;
        const dx = es.x - player.x;
        const dz = es.z - player.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 4.2) continue;
        const dot = dist > 0.05 ? (dx / dist) * dirX + (dz / dist) * dirZ : 1;
        if (dot < -0.25 && dist > 1.5) continue;
        if (dist < bestDist) {
          bestDist = dist;
          hitEnemy = { en, es, dx, dz, dist };
        }
      }

      if (hitEnemy) {
        const { en, es, dx, dz, dist } = hitEnemy;
        const fx = dist > 0.05 ? dx / dist : dirX;
        const fz = dist > 0.05 ? dz / dist : dirZ;
        if (en.isBoss) {
          const bossRes = damageBoss(en, es.x, es.y + 0.8, es.z);
          if (bossRes.defeated) {
            en.flyTimer = 0.95;
            en.flyVx = fx * 22;
            en.flyVy = 11.5;
            en.flyVz = fz * 22;
          } else if (bossRes.hit) {
            player.vx = -fx * 7.5;
            player.vz = -fz * 7.5;
            player.vy = Math.max(player.vy, 6.0);
            player.launchLockTimer = 0.28;
            player.grounded = false;
          }
          soundFX.playEnemySlap();
          callbacks.onSlapImpact?.({
            hitEnemy: true,
            kind: en.enemy.kind,
            isBoss: true,
            bossHp: en.bossHp,
            bossPhase: en.bossPhase,
            defeated: en.bossDefeated,
          });
          return {
            ok: true,
            hitEnemy: true,
            payload: slapEnabled
              ? { x: player.x, y: player.y, z: player.z, yaw: aimYaw, dirX, dirZ, level: currentLevel }
              : null,
          };
        }
        defeatedEnemyIds.add(en.enemy.id);
        en.defeatedUntil = courseTime + 6.5;
        en.flyTimer = 0.95;
        en.flyVx = fx * 22;
        en.flyVy = 11.5;
        en.flyVz = fz * 22;
        bonusScore += 150;
        shakeTrauma = Math.max(shakeTrauma, 0.35);
        spawnParticleBurst(es.x, es.y + 0.8, es.z, 20, "#ff9f2e", 8.2, 0.58, 1.2);
        soundFX.playEnemySlap();
        emitProgressUpdate();
        callbacks.onSlapImpact?.({ hitEnemy: true, kind: en.enemy.kind });
        return {
          ok: true,
          hitEnemy: true,
          payload: slapEnabled
            ? { x: player.x, y: player.y, z: player.z, yaw: aimYaw, dirX, dirZ, level: currentLevel }
            : null,
        };
      }

      if (!slapEnabled) {
        spawnParticleBurst(player.x + dirX * 0.9, player.y + 1.0, player.z + dirZ * 0.9, 5, "#ffffff", 3.2, 0.25, 0.7);
        soundFX.playSlap(false);
        emitProgressUpdate();
        return { ok: true, hitEnemy: false, pvpDisabled: true, payload: null };
      }

      spawnParticleBurst(player.x + dirX * 0.9, player.y + 1.0, player.z + dirZ * 0.9, 6, "#ffffff", 3.6, 0.28, 0.75);
      soundFX.playSlap(false);
      emitProgressUpdate();
      return {
        ok: true,
        hitEnemy: false,
        payload: {
          x: player.x,
          y: player.y,
          z: player.z,
          yaw: aimYaw,
          dirX,
          dirZ,
          level: currentLevel,
        },
      };
    },
    applyNetworkSlap(msg, selfId) {
      if (!msg || typeof msg !== "object") return;
      remoteMgr.triggerPeerSlap(msg);
      if (Number.isFinite(msg.ax) && Number.isFinite(msg.az)) {
        spawnParticleBurst(
          msg.ax + (Number(msg.kx) || 0) * 0.9,
          (Number(msg.ay) || 0) + 1.0,
          msg.az + (Number(msg.kz) || 0) * 0.9,
          msg.targetId ? 16 : 6,
          msg.targetId ? "#ff4fd8" : "#ffffff",
          7.0,
          0.46,
          1.05,
        );
      }
      if (selfId && msg.attackerId === selfId) {
        if (msg.targetId) {
          shakeTrauma = Math.max(shakeTrauma, 0.35);
          soundFX.playSlap(true);
          callbacks.onSlapImpact?.({ hit: true, targetName: msg.targetName || "Runner" });
        }
        return;
      }
      if (selfId && msg.targetId === selfId) {
        if (gameState !== "playing") return;
        if (player.shieldCharges > 0) {
          player.shieldCharges = Math.max(0, player.shieldCharges - 1);
          if (player.shieldCharges === 0) player.shieldTimer = 0;
          player.hitCooldown = 0.7;
          spawnParticleBurst(player.x, player.y + 0.9, player.z, 22, "#67e8f9", 7.8, 0.55, 1.15);
          soundFX.playShieldBlock();
          return;
        }
        player.vx = (Number(msg.kx) || 0) * 24.5;
        player.vz = (Number(msg.kz) || 0) * 24.5;
        player.vy = Number(msg.ky) || 10.6;
        player.grounded = false;
        player.knockdownTimer = Math.max(0.65, Number(msg.stunSec) || 1.48);
        player.knockTimer = player.knockdownTimer;
        hitstopTimer = 0.05;
        shakeTrauma = 0.95;
        player.squashY = 0.68;
        player.squashXZ = 1.32;
        spawnParticleBurst(player.x, player.y + 0.9, player.z, 24, "#ff4fd8", 8.8, 0.6, 1.25);
        soundFX.playSlap(true);
        emitProgressUpdate();
        callbacks.onSlapImpact?.({ victim: true, attackerName: msg.attackerName || "Runner" });
      }
    },
    applyIncomingPowerEffect({ powerKind, senderName = "" } = {}) {
      if (gameState !== "playing") return false;
      if (powerKind === "boost") {
        player.boostTimer = Math.max(player.boostTimer, 3.2);
        player.stamina = STAMINA_MAX;
        player.staminaOverchargeTimer = Math.max(player.staminaOverchargeTimer, 3.5);
        spawnParticleBurst(player.x, player.y + 0.85, player.z, 22, "#facc15", 7.4, 0.6, 1.15);
        soundFX.playBoost();
        emitProgressUpdate();
        return true;
      }
      if (powerKind === "shield") {
        player.shieldCharges = Math.min(2, player.shieldCharges + 1);
        player.shieldTimer = Math.max(player.shieldTimer, 18.0);
        spawnParticleBurst(player.x, player.y + 0.95, player.z, 24, "#67e8f9", 6.8, 0.6, 1.15);
        soundFX.playShieldGain();
        emitProgressUpdate();
        return true;
      }
      if (powerKind === "frost") {
        if (player.shieldCharges > 0) {
          player.shieldCharges = Math.max(0, player.shieldCharges - 1);
          if (player.shieldCharges === 0) player.shieldTimer = 0;
          spawnParticleBurst(player.x, player.y + 0.9, player.z, 20, "#67e8f9", 7.2, 0.55, 1.1);
          soundFX.playShieldBlock();
          return true;
        }
        const side = Math.random() < 0.5 ? -1 : 1;
        const { rx, rz } = forwardVec(player.yaw);
        player.vx += rx * side * 9.5;
        player.vz += rz * side * 9.5;
        player.knockTimer = Math.max(player.knockTimer, 0.45);
        shakeTrauma = Math.max(shakeTrauma, 0.4);
        spawnParticleBurst(player.x, player.y + 0.85, player.z, 22, "#bae6fd", 7.0, 0.65, 1.15);
        soundFX.playFrostGust();
        return true;
      }
      if (powerKind === "boing") {
        if (player.shieldCharges > 0) {
          player.shieldCharges = Math.max(0, player.shieldCharges - 1);
          if (player.shieldCharges === 0) player.shieldTimer = 0;
          spawnParticleBurst(player.x, player.y + 0.9, player.z, 20, "#67e8f9", 7.2, 0.55, 1.1);
          soundFX.playShieldBlock();
          return true;
        }
        player.vy = Math.max(player.vy, 13.8);
        player.launchLockTimer = 0.24;
        player.grounded = false;
        player.jumpsRemaining = Math.max(1, player.jumpsRemaining);
        player.squashY = 1.32;
        player.squashXZ = 0.78;
        shakeTrauma = Math.max(shakeTrauma, 0.35);
        spawnParticleBurst(player.x, player.y + 0.3, player.z, 22, "#f472b6", 7.4, 0.6, 1.15);
        soundFX.playBoingHop();
        void senderName;
        return true;
      }
      return false;
    },
    setSpectatorTarget(peerId) {
      spectatorTargetId = peerId ? String(peerId) : null;
    },
    getSpectatorTargetId: () => spectatorTargetId,
    getActiveRemoteRunners() {
      const peers = remoteMgr.getActivePeers(currentLevel);
      return peers.map((p) => {
        const prog = currentCourse
          ? sampleCourseTrackProgress(currentCourse, p.x, p.z)
          : { progressPct: 0 };
        return {
          id: p.id,
          name: p.name,
          progressPct: Math.round((prog.progressPct || 0) * 100),
          x: p.x,
          y: p.y,
          z: p.z,
          level: p.level,
        };
      });
    },
    getLocalProgressPct() {
      if (!currentCourse) return 0;
      return Math.round((sampleCourseTrackProgress(currentCourse, player.x, player.z).progressPct || 0) * 100);
    },
    setLocalAppearance(nextApp) {
      localAppearance = sanitizeAppearance(nextApp);
      localRig.setAppearance(localAppearance);
    },
    getLocalAppearance: () => ({ ...localAppearance }),
    triggerLocalWave() {
      player.waveTimer = 2.0;
    },
    getLocalMultiplayerPose() {
      const spd = Math.hypot(player.vx, player.vz);
      const anim =
        player.knockdownTimer > 0
          ? "tumble"
          : !player.grounded
            ? "jump"
            : spd > 6.2
              ? "run"
              : spd > 0.5
                ? "walk"
                : "idle";
      return {
        mode: "walk",
        x: player.x,
        y: player.y,
        z: player.z,
        yaw: player.yaw,
        pitch: 0,
        vx: player.vx,
        vz: player.vz,
        anim,
        ride: null,
        seat: 0,
        room: null,
        level: currentLevel,
      };
    },
    syncMultiplayerWelcome(players) {
      remoteMgr.clear();
      if (Array.isArray(players)) {
        for (const p of players) {
          remoteMgr.upsertPeer(p);
        }
      }
    },
    upsertRemotePlayer(playerData) {
      remoteMgr.upsertPeer(playerData);
    },
    updateRemotePlayerPose(poseMsg) {
      remoteMgr.updatePeerPose(poseMsg);
    },
    updateRemotePlayerProfile(profileMsg) {
      remoteMgr.updatePeerProfile(profileMsg);
    },
    triggerRemotePlayerEmote(emoteMsg) {
      remoteMgr.triggerPeerEmote(emoteMsg);
    },
    removeRemotePlayer(id) {
      remoteMgr.removePeer(id);
      if (spectatorTargetId === String(id)) {
        spectatorTargetId = null;
      }
    },
    getSnapshot() {
      return {
        gameState,
        level: currentLevel,
        x: Number(player.x.toFixed(2)),
        y: Number(player.y.toFixed(2)),
        z: Number(player.z.toFixed(2)),
        yaw: Number(player.yaw.toFixed(2)),
        camYaw: Number((camYaw + camOrbitYawOffset).toFixed(2)),
        grounded: player.grounded,
        jumpsRemaining: player.jumpsRemaining,
        sprinting: player.isSprinting,
        stamina: Math.round(player.stamina),
        overchargeSec: Number(player.staminaOverchargeTimer.toFixed(2)),
        knockdown: player.knockdownTimer > 0,
        slapEnabled,
        slapCooldown: Number(player.slapCooldown.toFixed(2)),
        answeredGates: answeredTaskIds.size,
        totalGates: currentCourse?.gates?.length || 10,
        enemiesCount: currentCourse?.enemies?.length || 0,
        tntCratesCount: tntCrateNodes.length,
        tntDefusedCount: tntCrateNodes.filter((n) => n.state === "defused").length,
        vocabOrbsCount: vocabOrbNodes.length,
        vocabCollectedCount: vocabOrbNodes.filter((n) => n.collected).length,
        inClimbZone: Boolean(activeClimbZone),
        masteryPendingCount,
        starsCollected,
        bonusScore,
        elapsedSec: Number(runElapsedSec.toFixed(2)),
        autoRun,
        bossState: getBossState(),
      };
    },
    // Helper for deterministic test verification or quick warp
    warpNearGate(gateIndex) {
      const gn = gateObjects.find((g) => g.gate.index === gateIndex);
      if (!gn) return false;
      const yaw = gn.gate.yaw || 0;
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      player.x = gn.gate.x - fx * 3.4;
      player.y = gn.gate.y + 0.05;
      player.z = gn.gate.z - fz * 3.4;
      player.vx = 0;
      player.vy = 0;
      player.vz = 0;
      player.yaw = yaw;
      camYaw = yaw;
      camOrbitYawOffset = 0;
      player.grounded = true;
      localRig.root.position.set(player.x, player.y, player.z);
      snapCameraBehindPlayer();
      return true;
    },
    warpNearTntCrate(crateIndex = 0) {
      const tc = tntCrateNodes[crateIndex];
      if (!tc) return false;
      const yaw = tc.crate.yaw || 0;
      player.x = tc.crate.x;
      player.y = tc.crate.y + tc.crate.height + 0.85;
      player.z = tc.crate.z;
      player.vx = 0;
      player.vy = -1.2;
      player.vz = 0;
      player.yaw = yaw;
      camYaw = yaw;
      camOrbitYawOffset = 0;
      player.grounded = false;
      localRig.root.position.set(player.x, player.y, player.z);
      snapCameraBehindPlayer();
      return true;
    },
    warpNearFinish() {
      if (!currentCourse) return false;
      const f = currentCourse.finish;
      const yaw = f.yaw || 0;
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      player.x = f.x - fx * 5.2;
      player.y = f.y + 0.05;
      player.z = f.z - fz * 5.2;
      player.vx = 0;
      player.vy = 0;
      player.vz = 0;
      player.yaw = yaw;
      camYaw = yaw;
      camOrbitYawOffset = 0;
      player.grounded = true;
      localRig.root.position.set(player.x, player.y, player.z);
      snapCameraBehindPlayer();
      return true;
    },
    // Debug Mode Developer Controls
    setDebugInvulnerable(enabled) {
      debugInvulnerable = Boolean(enabled);
    },
    setDebugSpeedMultiplier(mult) {
      const n = Number(mult);
      debugSpeedMultiplier = Number.isFinite(n) ? Math.max(0.5, Math.min(3.0, n)) : 1.0;
    },
    setDebugCheckpointHere() {
      checkpointPos = {
        x: player.x,
        y: player.y + 0.12,
        z: player.z,
        yaw: player.yaw || 0,
      };
      spawnParticleBurst(player.x, player.y + 0.8, player.z, 22, "#5ef28c", 6.8, 0.58, 1.1);
      soundFX.playGateUnlock();
      return { ...checkpointPos };
    },
    skipLevelDebug() {
      if (!currentCourse) return false;
      for (const gn of gateObjects) {
        if (!gn.unlocked) {
          gn.unlocked = true;
          answeredTaskIds.add(gn.gate.taskId);
          gn.barrierGroup.visible = false;
          applyGateSignTexture(gn);
        }
      }
      for (const cw of choiceWallNodes) {
        cw.shattered = true;
        for (const p of cw.panels) p.mesh.visible = false;
      }
      for (const wn of wordSwitchNodes) {
        bridgeStepsByTask.set(wn.ws.taskId, wn.ws.correctOrder.length);
        for (const bseg of bridgeSegmentNodes) {
          if (bseg.taskId === wn.ws.taskId) bseg.mesh.visible = true;
        }
      }
      masteryPendingCount = 0;
      syncFinishBarrierVisuals();
      finishReachedSent = true;
      emitProgressUpdate();
      callbacks.onReachFinish?.({
        level: currentCourse.level,
        elapsedSec: runElapsedSec,
        starsCollected,
        totalStars: starObjects.length,
        bonusScore,
        debugSkipped: true,
      });
      return true;
    },
    setDebugFreeFly(enabled) {
      const next = Boolean(enabled);
      if (next === debugFreeFly) return;
      debugFreeFly = next;
      if (debugFreeFly) {
        camera.getWorldDirection(_ffDir);
        freeFlyCam.x = camera.position.x;
        freeFlyCam.y = camera.position.y;
        freeFlyCam.z = camera.position.z;
        freeFlyCam.yaw = Math.atan2(-_ffDir.x, -_ffDir.z);
        freeFlyCam.pitch = Math.max(-1.42, Math.min(1.42, Math.asin(Math.max(-0.99, Math.min(0.99, _ffDir.y)))));
      } else {
        snapCameraBehindPlayer();
      }
    },
    recenterFreeFly() {
      if (!currentCourse) return;
      const sp = currentCourse.spawn || { x: 0, y: 0, z: 0, yaw: 0 };
      const yaw = sp.yaw || 0;
      const backX = Math.sin(yaw) * 14;
      const backZ = Math.cos(yaw) * 14;
      freeFlyCam.x = sp.x + backX;
      freeFlyCam.y = sp.y + 11.5;
      freeFlyCam.z = sp.z + backZ;
      freeFlyCam.yaw = yaw;
      freeFlyCam.pitch = -0.34;
    },
    setDebugShowHitboxes(enabled) {
      debugShowHitboxes = Boolean(enabled);
      rebuildDebugHitboxes();
    },
    setEcoShadows(enabled) {
      if (isSoftwareGl) return;
      ecoShadowsEnabled = Boolean(enabled);
      renderer.shadowMap.type = ecoShadowsEnabled ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
      const sz = ecoShadowsEnabled ? 512 : 1024;
      if (sunLight.shadow.mapSize.x !== sz) {
        sunLight.shadow.mapSize.set(sz, sz);
        sunLight.shadow.map?.dispose?.();
        sunLight.shadow.map = null;
      }
      renderer.shadowMap.needsUpdate = true;
    },
    applySemanticGateEffect(gateId, mode = "raise_bridge") {
      if (!currentCourse) return { applied: 0, mode };
      const gate = currentCourse.gates?.find((g) => g.index === gateId || g.id === gateId || g.taskId === gateId);
      const dy = mode === "lower_ramp" ? -1.4 : mode === "raise_bridge" ? 1.6 : 0.65;
      let applied = 0;
      for (const [pid, pn] of platformNodeMap.entries()) {
        const p = pn.platform;
        if (p.kind === "moving" || p.kind === "finish" || p.kind === "checkpoint") continue;
        const nearGate =
          p.gateIndex === gateId ||
          (gate && Math.hypot(p.x - gate.x, p.z - gate.z) <= 28.0);
        if (!nearGate) continue;
        semanticGateEffects.set(pid, { baseY: pn.baseY, targetY: pn.baseY + dy, mode });
        spawnParticleBurst(p.x, pn.baseY + 0.6, p.z, 8, mode === "lower_ramp" ? "#38bdf8" : "#5ef28c", 5.0, 0.45, 0.95);
        applied += 1;
      }
      if (mode === "speed_boost_route" || mode === "reveal_shortcuts") {
        player.boostTimer = Math.max(player.boostTimer, 1.8);
      }
      return { applied, mode };
    },
    evaluateSyntaxRelay(plates, activatedIds) {
      const actors = [{ x: player.x, y: player.y, z: player.z }];
      const peers = remoteMgr?.getPeers?.() || [];
      for (const peer of peers) {
        if (peer && Number.isFinite(peer.x) && Number.isFinite(peer.z)) {
          actors.push({ x: peer.x, y: peer.y || 0, z: peer.z });
        }
      }
      return evaluateSyntaxRelayState(plates || [], actors, activatedIds);
    },
    getTimeTrialStatus() {
      return {
        medals: currentMedals,
        elapsedSec: runElapsedSec,
        currentMedal: resolveTimeTrialMedal(runElapsedSec, currentMedals),
        personalBestSec: Number.isFinite(ghostPlaybackSec) ? ghostPlaybackSec : null,
        hasGhost: Boolean(ghostPlayback && ghostPlayback.length >= 2),
      };
    },
    getDebugStats() {
      return {
        fps: Math.round(debugFps),
        invulnerable: debugInvulnerable,
        speedMultiplier: debugSpeedMultiplier,
        freeFly: debugFreeFly,
        showHitboxes: debugShowHitboxes,
      };
    },
    dispose() {
      disposed = true;
      soundFX.stopWorldMusic();
      if (syncTimer) clearTimeout(syncTimer);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      disposeGroupResources(courseGroup);
      disposeGroupResources(debugHitboxGroup);
      remoteMgr.dispose();
      localRig.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      waterGeo.dispose();
      waterMat.dispose();
      contactShadow.geometry?.dispose?.();
      contactShadow.material?.map?.dispose?.();
      contactShadow.material?.dispose?.();
      particleGeo.dispose();
      particleMat.dispose();
      particleInst.dispose?.();
      bossPipGeo.dispose();
      bossPipMat.dispose();
      bossShieldGeo.dispose();
      bossShieldMat.dispose();
      if (starInst) {
        scene.remove(starInst);
        starInst.dispose?.();
        starInst = null;
      }
      starTemplateGeo.dispose?.();
      starTemplateMat.dispose?.();
      scene.remove(ghostMesh);
      ghostGeo.dispose();
      ghostMat.dispose();
      roomEnv.dispose?.();
      envRenderTarget.dispose?.();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
