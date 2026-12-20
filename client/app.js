import { createRunnerEngine } from "./voxel/runner_engine.js";
import { soundFX } from "./voxel/sound_fx.js";
import { createCharacterBuilderController } from "./character_builder.js";
import { createClassroomController } from "./classroom_ui.js";
import { createMultiplayerClient } from "./multiplayer_client.js";
import { generateMathQuizQuestion, checkMathQuizAnswer } from "../src/math_quiz.ts";
import {
  WORLDS,
  SETSNA_SUPERMOTO_SKIN_ID,
  getWorldById,
  getWorldLevel,
  getNextWorldLevel,
  getBestTime,
  loadWorldProgress,
  saveWorldProgress,
  isWorldUnlocked,
  isWorldLevelUnlocked,
  recordWorldLevelClear,
  verifyDebugPassword,
  verifySkinUnlockCode,
  loadUnlockedSkins,
  saveUnlockedSkins,
  buildWorldCourseOptions,
} from "./worlds.js";
import { saveAppearance } from "./voxel/character_system.js";
import {
  getLang,
  onLangChange,
  pickLang,
  renderLangSwitchHtml,
  setLang,
  t,
} from "./i18n.js";

const urlParams = new URLSearchParams(location.search);
const initialJoinCode = urlParams.get("join") || urlParams.get("room") || "";
const autoStartParam = urlParams.get("autostart") === "1";

const worldCanvas = document.getElementById("world-canvas");
const weaveToast = document.getElementById("weave-toast");
const vocabBanner = document.getElementById("vocab-banner");
const worldPromptBanner = document.getElementById("world-prompt-banner");

// Overlays
const titleOverlay = document.getElementById("title-overlay");
const titlePremise = document.getElementById("title-premise");
const worldMapTitle = document.getElementById("world-map-title");
const worldMapHint = document.getElementById("world-map-hint");
const worldCardGrid = document.getElementById("world-card-grid");
const titleLevelGrid = document.getElementById("title-level-grid");
const startRunBtn = document.getElementById("start-run-btn");
const startRunLabel = document.getElementById("start-run-label");
const titleClassBtn = document.getElementById("title-class-btn");
const titleClassLabel = document.getElementById("title-class-label");
const titleAvatarBtn = document.getElementById("title-avatar-btn");
const titleAvatarDot = document.getElementById("title-avatar-dot");
const titleAvatarLabel = document.getElementById("title-avatar-label");
const titleLangSwitch = document.getElementById("title-lang-switch");
const titleControlsHint = document.getElementById("title-controls-hint");

// Playing HUD
const gameHud = document.getElementById("game-hud");
const hudLevelLabel = document.getElementById("hud-level-label");
const hudGatesTitle = document.getElementById("hud-gates-title");
const hudGatePips = document.getElementById("hud-gate-pips");
const hudComboPill = document.getElementById("hud-combo-pill");
const hudRoundTimer = document.getElementById("hud-round-timer");
const hudClassBadge = document.getElementById("hud-class-badge");
const hudCenter = document.getElementById("hud-center");
const trackBar = document.querySelector(".track-bar");
const trackFill = document.getElementById("track-fill");
const trackCrownMark = document.getElementById("track-crown-mark");
let trackMarkers = document.querySelectorAll(".track-marker");
const staminaPill = document.getElementById("stamina-pill");
const staminaFill = document.getElementById("stamina-fill");
const hudStaminaPct = document.getElementById("hud-stamina-pct");
const hudMathBtn = document.getElementById("hud-math-btn");
const hudTimer = document.getElementById("hud-timer");
const hudStars = document.getElementById("hud-stars");
const onlinePill = document.getElementById("online-pill");
const onlineCountEl = document.getElementById("online-count");
const hudSlapBtn = document.getElementById("hud-slap-btn");
const unstuckBtn = document.getElementById("unstuck-btn");
const unstuckText = document.getElementById("unstuck-text");
const muteBtn = document.getElementById("mute-btn");
const muteIconOn = document.getElementById("mute-icon-on");
const muteIconOff = document.getElementById("mute-icon-off");
const hudPauseBtn = document.getElementById("hud-pause-btn");

// Synchronized Classroom Round & Early-Finisher Spectator UI
const hostRoundBar = document.getElementById("host-round-bar");
const lobbyWaitOverlay = document.getElementById("lobby-wait-overlay");
const countdownOverlay = document.getElementById("countdown-overlay");
const countdownNumber = document.getElementById("countdown-number");
const countdownSub = document.getElementById("countdown-sub");
const spectatorTopBar = document.getElementById("spectator-top-bar");
const spectatorLoungeDock = document.getElementById("spectator-lounge-dock");

// Mobile Touch Controls
const mobileControls = document.getElementById("mobile-controls");
const walkJoystick = document.getElementById("walk-joystick");
const walkJoystickKnob = document.getElementById("walk-joystick-knob");
const walkJoyUp = document.getElementById("walk-joy-up");
const walkJoyDown = document.getElementById("walk-joy-down");
const walkJoyLeft = document.getElementById("walk-joy-left");
const walkJoyRight = document.getElementById("walk-joy-right");
const mobileMathBtn = document.getElementById("mobile-math-btn");
const mobileSprintBtn = document.getElementById("mobile-sprint-btn");
const mobileSlapBtn = document.getElementById("mobile-slap-btn");
const mobileJumpBtn = document.getElementById("mobile-jump-btn");

// Question Gate & Math Refill Modals
const questionOverlay = document.getElementById("question-overlay");
const questionCard = document.getElementById("question-card");
const mathOverlay = document.getElementById("math-overlay");
const mathCard = document.getElementById("math-card");

// Pause & Results Overlays
const pauseOverlay = document.getElementById("pause-overlay");
const pauseEyebrow = document.getElementById("pause-eyebrow");
const pauseLevelTitle = document.getElementById("pause-level-title");
const pauseLangSwitch = document.getElementById("pause-lang-switch");
const resumeBtn = document.getElementById("resume-btn");
const pauseRestartBtn = document.getElementById("pause-restart-btn");
const pauseAvatarBtn = document.getElementById("pause-avatar-btn");
const pauseClassBtn = document.getElementById("pause-class-btn");
const pauseTitleBtn = document.getElementById("pause-title-btn");

const resultsOverlay = document.getElementById("results-overlay");
const resultsCard = document.getElementById("results-card");
const freezeTeachOverlay = document.getElementById("freeze-teach-overlay");
const fehlerTresorOverlay = document.getElementById("fehler-tresor-overlay");
const fehlerTresorCard = document.getElementById("fehler-tresor-card");

// Modals
const avatarDialog = document.getElementById("avatar-dialog");
const classroomDialog = document.getElementById("classroom-dialog");

// Debug Mode DOM Elements
const debugBadge = document.getElementById("debug-badge");
const debugBadgeText = document.getElementById("debug-badge-text");
const debugBadgePanelBtn = document.getElementById("debug-badge-panel-btn");
const debugBadgeOffBtn = document.getElementById("debug-badge-off-btn");
const debugPanel = document.getElementById("debug-panel");
const debugPanelTitle = document.getElementById("debug-panel-title");
const debugFpsLabel = document.getElementById("debug-fps-label");
const debugFpsVal = document.getElementById("debug-fps-val");
const debugPanelClose = document.getElementById("debug-panel-close");
const debugJumpWorldLabel = document.getElementById("debug-jump-world-label");
const debugJumpLevelLabel = document.getElementById("debug-jump-level-label");
const debugWorldSelect = document.getElementById("debug-world-select");
const debugLevelSelect = document.getElementById("debug-level-select");
const debugJumpBtn = document.getElementById("debug-jump-btn");
const debugInvulnToggle = document.getElementById("debug-invuln-toggle");
const debugInvulnLabel = document.getElementById("debug-invuln-label");
const debugFreeflyToggle = document.getElementById("debug-freefly-toggle");
const debugFreeflyLabel = document.getElementById("debug-freefly-label");
const debugFreeflyHint = document.getElementById("debug-freefly-hint");
const debugHitboxToggle = document.getElementById("debug-hitbox-toggle");
const debugHitboxLabel = document.getElementById("debug-hitbox-label");
const debugSpeedLabel = document.getElementById("debug-speed-label");
const debugSpeedVal = document.getElementById("debug-speed-val");
const debugSpeedSlider = document.getElementById("debug-speed-slider");
const debugCheckpointBtn = document.getElementById("debug-checkpoint-btn");
const debugSkipBtn = document.getElementById("debug-skip-btn");
const debugDisableBtn = document.getElementById("debug-disable-btn");
const debugAuthOverlay = document.getElementById("debug-auth-overlay");
const debugAuthForm = document.getElementById("debug-auth-form");
const debugAuthEyebrow = document.getElementById("debug-auth-eyebrow");
const debugAuthTitle = document.getElementById("debug-auth-title");
const debugAuthSub = document.getElementById("debug-auth-sub");
const debugAuthInput = document.getElementById("debug-auth-input");
const debugAuthError = document.getElementById("debug-auth-error");
const debugAuthCancel = document.getElementById("debug-auth-cancel");
const debugAuthSubmit = document.getElementById("debug-auth-submit");
const titleDebugBtn = document.getElementById("title-debug-btn");
const titleDebugLabel = document.getElementById("title-debug-label");
const hudDebugBtn = document.getElementById("hud-debug-btn");
const hudDebugText = document.getElementById("hud-debug-text");
const hudSettingsBtn = document.getElementById("hud-settings-btn");
const hudSettingsMenu = document.getElementById("hud-settings-menu");
const hudPauseText = document.getElementById("hud-pause-text");
const muteText = document.getElementById("mute-text");
const hudSkinToggleBtn = document.getElementById("hud-skin-toggle-btn");
const hudSkinToggleText = document.getElementById("hud-skin-toggle-text");
const debugQuickWorldsLabel = document.getElementById("debug-quick-worlds-label");
const debugQuickWorlds = document.getElementById("debug-quick-worlds");
const debugCodeForm = document.getElementById("debug-code-form");
const debugCodeLabel = document.getElementById("debug-code-label");
const debugCodeInput = document.getElementById("debug-code-input");
const debugCodeApplyBtn = document.getElementById("debug-code-apply-btn");
const debugSkinToggleBtn = document.getElementById("debug-skin-toggle-btn");

// Visitor Token Headers
const VISITOR_STORAGE_KEY = "geminisland_visitor_token_v1";
let cachedVisitorToken = (() => {
  try {
    return typeof localStorage !== "undefined" ? localStorage.getItem(VISITOR_STORAGE_KEY) : null;
  } catch {
    return null;
  }
})();

function buildVisitorHeaders(extra = {}) {
  const headers = { ...extra };
  if (cachedVisitorToken) headers["x-meadow-visitor"] = cachedVisitorToken;
  return headers;
}

function escapeHtml(raw) {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatRunTimer(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${String(mins).padStart(2, "0")}:${rem < 10 ? "0" : ""}${rem.toFixed(1)}`;
}

function formatRoundClock(sec) {
  const safe = Math.max(0, Math.ceil(Number(sec) || 0));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

let toastTimer = null;
function showToast(text, durationMs = 3200) {
  if (!text || !weaveToast) return;
  weaveToast.textContent = text;
  weaveToast.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    weaveToast.hidden = true;
  }, durationMs);
}

// App State
let uiState = "title"; // "title" | "lobby_wait" | "countdown" | "playing" | "question" | "math" | "paused" | "spectating" | "gameover"
let worldProgress = loadWorldProgress();
let selectedWorldId = WORLDS[0].id;
let selectedWorldLevelIndex = 1;
let selectedLevel = getWorldLevel(selectedWorldId, selectedWorldLevelIndex).grammarLevel;
let stations = [];
let answersByTask = {};
let gateCorrectness = new Array(10).fill(null);

// In-Memory Debug Mode State (never saved to localStorage)
let debugModeActive = false;
let debugPanelOpen = false;
let hudSettingsOpen = false;
let unlockedSkins = loadUnlockedSkins();

function isSkinUnlocked(skinId) {
  return unlockedSkins.includes(skinId);
}

function setHudSettingsOpen(open) {
  hudSettingsOpen = Boolean(open);
  if (hudSettingsMenu) hudSettingsMenu.hidden = !hudSettingsOpen;
  if (hudSettingsBtn) hudSettingsBtn.setAttribute("aria-expanded", hudSettingsOpen ? "true" : "false");
}

function closeHudSettingsMenu() {
  if (hudSettingsOpen) setHudSettingsOpen(false);
}

function syncUnlockedSkinUi() {
  const hasSetsna = isSkinUnlocked(SETSNA_SUPERMOTO_SKIN_ID);
  const curApp = engine?.getLocalAppearance?.();
  const isSetsnaEquipped = curApp?.specialSkin === SETSNA_SUPERMOTO_SKIN_ID;

  if (hudSkinToggleBtn) {
    hudSkinToggleBtn.hidden = !hasSetsna;
    hudSkinToggleBtn.classList.toggle("is-active", isSetsnaEquipped);
  }
  if (hudSkinToggleText) {
    hudSkinToggleText.textContent = isSetsnaEquipped ? t("skinDefaultSwitchBtn") : t("skinSetsnaSwitchBtn");
  }
  if (debugSkinToggleBtn) {
    debugSkinToggleBtn.hidden = !hasSetsna;
    debugSkinToggleBtn.classList.toggle("is-active", isSetsnaEquipped);
    debugSkinToggleBtn.textContent = isSetsnaEquipped ? t("skinDefaultSwitchBtn") : t("skinSetsnaSwitchBtn");
  }
}

function equipSpecialSkin(skinId, opts = {}) {
  const cur = engine.getLocalAppearance();
  const nextApp = saveAppearance({
    ...cur,
    specialSkin: skinId || "",
  });
  engine.setLocalAppearance(nextApp);
  syncAvatarSwatchDot(nextApp);
  syncUnlockedSkinUi();
  if (!opts.silent) {
    showToast(
      skinId === SETSNA_SUPERMOTO_SKIN_ID ? t("skinSwitchedSetsnaToast") : t("skinSwitchedDefaultToast"),
      3200,
    );
  }
}

function unlockAndEquipSetsnaSkin() {
  if (!isSkinUnlocked(SETSNA_SUPERMOTO_SKIN_ID)) {
    unlockedSkins = saveUnlockedSkins(undefined, [...unlockedSkins, SETSNA_SUPERMOTO_SKIN_ID]);
  }
  equipSpecialSkin(SETSNA_SUPERMOTO_SKIN_ID, { silent: true });
  showToast(t("skinSetsnaUnlockedToast"), 4200);
}
let debugInvulnerable = false;
let debugSpeedMultiplier = 1.0;
let debugFreeFly = false;
let debugShowHitboxes = false;
let currentRunTaintedByDebug = false;
let activeQuestion = null; // { gateIndex, station, task, checked, showHint, selectedTileIndices, isMasteryTrial }
let activeMathQuestion = null; // { question, chosen, correct, timedOut }
let activeMathMode = "stamina"; // "stamina" | "tnt"
let activeTntCrate = null;
let tntDeadlineMs = 0;
let tntRemainingSec = 10;
let tntTimerId = null;
let lastTntBeepSec = 11;
let mathResumeTimer = null;
let vocabBannerTimer = null;
let comboStreak = 0;
let maxComboStreak = 0;
let unmasteredGateIndices = [];
let mistakeHistory = [];
let pendingFinishSummary = null;
let lastResultsSummary = null;
let latestSessionInfo = { joined: false, hosting: false, student: null, room: null };
let pendingEnterRunAfterAvatar = false;
let sawTouchInput = false;
let joyPointerId = null;
let activeWorldPrompt = null;
let worldPromptWrongTimer = null;

// Synchronized Classroom Round & Early-Finisher Spectator Lounge State
let serverClockOffsetMs = 0;
let currentRoundState = null; // { phase, roundNumber, roundLevel, durationSec, countdownEndsAt, roundEndsAt, finishers }
let activeStartedRoundNumber = 0;
let finishedCurrentRoundNumber = 0;
let myRoundFinishRank = null;
let lastCountdownBeepSec = 99;
let roundClockInterval = null;
let lobbyWarmupOpen = false;
let loungeExpanded = true;
let loungeEnergy = 35;
let loungeBonusPts = 0;
let loungeBlitzItem = null; // { kind: "math"|"de", prompt, options, mathQuestion?, stationId?, taskId? }
let loungeBlitzBusy = false;
let loungeFeedback = null; // { pass: boolean, text: string }
let loungeBlitzCount = 0;
let hostDraftDurationMin = 7;
let hostDraftRoundLevel = 1;
let resultsViewMode = "solo"; // "solo" | "podium" | "own_mid_round"

// Wave 2: Render-cache signatures to stop innerHTML thrashing on iPad
let lastHostRoundBarHtml = "";
let lastLobbyWaitOverlayHtml = "";
let lastSpectatorTopBarHtml = "";
let lastSpectatorLoungeDockHtml = "";

const EARLY_FINISHER_STORAGE_KEY = "geminisland_early_finisher_v1";
function persistEarlyFinisherState(roomCode, roundNumber, rank) {
  try {
    if (typeof sessionStorage === "undefined") return;
    if (!roomCode || !roundNumber) {
      sessionStorage.removeItem(EARLY_FINISHER_STORAGE_KEY);
      return;
    }
    sessionStorage.setItem(
      EARLY_FINISHER_STORAGE_KEY,
      JSON.stringify({ roomCode: String(roomCode), roundNumber: Number(roundNumber), rank: rank ?? null }),
    );
  } catch {
    // ignore storage restrictions in Safari iframes
  }
}

function readEarlyFinisherState(roomCode, roundNumber) {
  try {
    if (typeof sessionStorage === "undefined") return null;
    const raw = sessionStorage.getItem(EARLY_FINISHER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.roomCode === String(roomCode) && Number(parsed?.roundNumber) === Number(roundNumber)) {
      return parsed;
    }
  } catch {
    // ignore storage restrictions in Safari iframes
  }
  return null;
}

// Wave 3: Touch-friendly German Umlaut & ending quick-bar tokens
const UMLAUT_QUICK_BAR_TOKENS = ["ä", "ö", "ü", "ß", "-e", "-en", "-er", "-es", "-em"];

// Wave 4: Lightweight Web Speech API TTS helper for German prompts
function isSpeechTtsAvailable() {
  try {
    return typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
  } catch {
    return false;
  }
}

function stopGermanSpeech() {
  try {
    if (isSpeechTtsAvailable()) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore iframe/Safari speech errors
  }
}

function speakGermanPrompt(text, rate = 1.0) {
  if (!isSpeechTtsAvailable()) return false;
  const clean = String(text || "").replace(/___+/g, " ... ").replace(/\s+/g, " ").trim();
  if (!clean) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new window.SpeechSynthesisUtterance(clean);
    utter.lang = "de-DE";
    utter.rate = Math.max(0.6, Math.min(1.3, Number(rate) || 1.0));
    const voices = window.speechSynthesis.getVoices?.() || [];
    const deVoice = voices.find((v) => String(v.lang || "").toLowerCase().startsWith("de"));
    if (deVoice) utter.voice = deVoice;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

// Wave 4: Optional Speak-to-Unlock (Web Speech Recognition) with silent fallback
function getSpeechRecognitionCtor() {
  try {
    if (typeof window === "undefined") return null;
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  } catch {
    return null;
  }
}

let activeSpeechRec = null;
function startGermanSpeechRecognition(onText, onDone) {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return false;
  try {
    if (activeSpeechRec) {
      try { activeSpeechRec.abort(); } catch { /* ignore */ }
      activeSpeechRec = null;
    }
    const rec = new Ctor();
    rec.lang = "de-DE";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    activeSpeechRec = rec;
    rec.onresult = (ev) => {
      const transcript = ev?.results?.[0]?.[0]?.transcript || "";
      if (transcript) onText?.(String(transcript).trim());
    };
    rec.onerror = () => {
      activeSpeechRec = null;
      onDone?.();
    };
    rec.onend = () => {
      activeSpeechRec = null;
      onDone?.();
    };
    rec.start();
    return true;
  } catch {
    activeSpeechRec = null;
    onDone?.();
    return false;
  }
}

// Wave 4: Color-coded Kasus cues
function detectKasusCue(task, station = null) {
  const haystack = `${task?.skillTag || ""} ${task?.promptHintDe || ""} ${task?.promptDe || ""} ${station?.topicDe || ""}`.toLowerCase();
  if (haystack.includes("genitiv")) return { key: "genitiv", label: "Genitiv" };
  if (haystack.includes("dativ")) return { key: "dativ", label: "Dativ" };
  if (haystack.includes("akkusativ")) return { key: "akkusativ", label: "Akkusativ" };
  if (haystack.includes("nominativ")) return { key: "nominativ", label: "Nominativ" };
  return null;
}

// Wave 4: Freeze & Teach Broadcast state
let currentFreezeState = { active: false, promptDe: "", promptEn: "", choices: [], note: "" };
let lastFreezeRoomCode = "";

function renderFreezeTeachOverlay() {
  if (!freezeTeachOverlay) return;
  const hostingOnly = classroomCtrl?.isHostingRoom?.() && !classroomCtrl?.isJoinedPlayer?.();
  const shouldShow = Boolean(currentFreezeState?.active && classroomCtrl?.isInClassroom?.() && !hostingOnly);
  freezeTeachOverlay.hidden = !shouldShow;
  document.body.classList.toggle("is-frozen-teach", shouldShow);
  if (!shouldShow) return;

  const fs = currentFreezeState;
  const choicesHtml =
    Array.isArray(fs.choices) && fs.choices.length
      ? `<div class="freeze-teach-choices">${fs.choices
          .map((c) => `<span class="freeze-teach-choice">${escapeHtml(c)}</span>`)
          .join("")}</div>`
      : "";
  freezeTeachOverlay.innerHTML = `
    <div class="freeze-teach-card">
      <div class="freeze-teach-eyebrow">⏸ Freeze &amp; Besprechen</div>
      <div class="freeze-teach-prompt-de">${escapeHtml(fs.promptDe || "Schau kurz nach vorne!")}</div>
      ${fs.promptEn ? `<div class="freeze-teach-prompt-en">${escapeHtml(fs.promptEn)}</div>` : ""}
      ${choicesHtml}
      ${fs.note ? `<div class="freeze-teach-note">${escapeHtml(fs.note)}</div>` : ""}
    </div>
  `;
}

// Wave 3: Fehler-Tresor (Leitner Spaced Repetition, Boxes 1–5) & Touch-Native Quick Drills
const LEITNER_STORAGE_KEY = "geminisland_fehler_tresor_v1";
const LEITNER_INTERVALS_MS = [0, 0, 12 * 3600e3, 2 * 86400e3, 5 * 86400e3, 14 * 86400e3];

function loadLeitnerState() {
  try {
    if (typeof localStorage === "undefined") return {};
    const raw = localStorage.getItem(LEITNER_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveLeitnerState(state) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(LEITNER_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore iframe storage errors
  }
}

function recordLeitnerOutcome(taskId, promptDe, answerDisplay, isCorrect) {
  if (!taskId) return;
  const st = loadLeitnerState();
  const prev = st[taskId] || { box: 1, promptDe: "", answer: "", nextDue: 0 };
  const nextBox = isCorrect ? Math.min(5, (Number(prev.box) || 1) + 1) : 1;
  st[taskId] = {
    box: nextBox,
    promptDe: String(promptDe || prev.promptDe || ""),
    answer: String(answerDisplay || prev.answer || ""),
    nextDue: Date.now() + (LEITNER_INTERVALS_MS[nextBox] || 0),
  };
  saveLeitnerState(st);
}

const QUICK_SORT_DRILLS = [
  { set: "der / die / das", lanes: ["der", "die", "das"], word: "Brücke", answer: "die", expl: "Nomen auf -e sind meistens feminin: die Brücke." },
  { set: "der / die / das", lanes: ["der", "die", "das"], word: "Mädchen", answer: "das", expl: "Nomen auf -chen sind immer neutral: das Mädchen." },
  { set: "der / die / das", lanes: ["der", "die", "das"], word: "Schlüssel", answer: "der", expl: "der Schlüssel ist maskulin." },
  { set: "Akk / Dat", lanes: ["Akkusativ", "Dativ", "Nominativ"], word: "Ich helfe dem Kind.", answer: "Dativ", expl: "‚helfen‘ verlangt immer den Dativ." },
  { set: "haben / sein", lanes: ["haben", "sein", "werden"], word: "___ nach Hause gelaufen", answer: "sein", expl: "Ortswechsel im Perfekt → ‚sein‘." },
];

const QUICK_PREP_DRILLS = [
  { label: "auf (Wo? → Dativ)", relation: "on", promptDe: "Das Buch liegt ___ dem Tisch.", options: ["auf", "unter", "neben"], answer: "auf" },
  { label: "unter (Wo? → Dativ)", relation: "under", promptDe: "Die Katze schläft ___ dem Stuhl.", options: ["über", "unter", "in"], answer: "unter" },
  { label: "in (Wohin? → Akkusativ)", relation: "in", promptDe: "Der Ball rollt ___ die Kiste.", options: ["in", "neben", "auf"], answer: "in" },
];

const QUICK_DIALOGUE_DRILLS = [
  { speakerA: "Wächter", lineA: "Warum kommst du heute zu spät?", options: ["Weil der Bus Verspätung hatte.", "Weil hatte der Bus Verspätung."], answer: "Weil der Bus Verspätung hatte.", expl: "Im weil-Nebensatz steht das konjugierte Verb am Ende." },
  { speakerA: "Lina", lineA: "Hast du dein Heft schon gefunden?", options: ["Ja, ich habe es gefunden.", "Ja, ich es habe gefunden."], answer: "Ja, ich habe es gefunden.", expl: "Satzklammer im Perfekt: ‚habe‘ auf Pos. 2, Partizip II am Ende." },
];

let ftTab = "tresor"; // "tresor" | "sort" | "prep" | "dialogue" | "math"
let ftIdx = 0;
let ftFeedback = "";
let ftSliderVal = 50;
let ftFracSelected = new Set();

function renderPrepositionSvg(relation) {
  const ballPos =
    relation === "on"
      ? { cx: 110, cy: 48 }
      : relation === "under"
        ? { cx: 110, cy: 108 }
        : { cx: 110, cy: 76 };
  return `
    <svg viewBox="0 0 220 128" width="220" height="128" role="img" aria-label="Präpositionsdiagramm">
      <rect x="64" y="56" width="92" height="40" rx="8" fill="#cbd5e1" stroke="#334155" stroke-width="3" />
      <circle cx="${ballPos.cx}" cy="${ballPos.cy}" r="14" fill="#f59e0b" stroke="#9a3412" stroke-width="3" />
    </svg>
  `;
}

function renderFehlerTresorModal() {
  if (!fehlerTresorCard || !fehlerTresorOverlay) return;
  const ltState = loadLeitnerState();
  const entries = Object.entries(ltState);
  const boxCounts = [0, 0, 0, 0, 0];
  for (const [, v] of entries) {
    const b = Math.max(1, Math.min(5, Number(v?.box) || 1));
    boxCounts[b - 1] += 1;
  }

  let bodyHtml = "";
  if (ftTab === "tresor") {
    const due = entries.filter(([, v]) => (Number(v?.nextDue) || 0) <= Date.now());
    const cur = due[ftIdx % Math.max(1, due.length)];
    bodyHtml = `
      <div class="ft-leitner-boxes">
        ${boxCounts.map((c, i) => `<div class="ft-box-chip">Box ${i + 1}<br><span class="tabular-nums">${c}</span></div>`).join("")}
      </div>
      ${
        cur
          ? `<div class="bm-item-box">
              <strong>${escapeHtml(cur[1].promptDe || cur[0])}</strong>
              <div class="cl-setting-sub">Lösung: ${escapeHtml(cur[1].answer || "—")} · Box ${cur[1].box || 1}</div>
              <div class="bm-row">
                <button type="button" class="cl-btn cl-btn-primary" data-ft-leitner-ok="${escapeHtml(cur[0])}">Gewusst (+1 Box)</button>
                <button type="button" class="cl-btn cl-btn-secondary" data-ft-leitner-miss="${escapeHtml(cur[0])}">Nochmal (Box 1)</button>
              </div>
            </div>`
          : `<div class="cl-analytics-empty">Keine fälligen Karten im Fehler-Tresor — super!</div>`
      }
    `;
  } else if (ftTab === "sort") {
    const item = QUICK_SORT_DRILLS[ftIdx % QUICK_SORT_DRILLS.length];
    bodyHtml = `
      <div class="bm-item-box">
        <div class="cl-setting-sub">${escapeHtml(item.set)}</div>
        <strong style="font-size:1.18rem">${escapeHtml(item.word)}</strong>
        <div class="ft-lanes-grid">
          ${item.lanes.map((lane) => `<button type="button" class="ft-lane-btn" data-ft-sort-pick="${escapeHtml(lane)}">${escapeHtml(lane)}</button>`).join("")}
        </div>
        ${ftFeedback ? `<div class="cl-analytics-empty">${escapeHtml(ftFeedback)}</div>` : ""}
        <button type="button" class="cl-btn cl-btn-ghost" data-ft-next>Nächste Karte →</button>
      </div>
    `;
  } else if (ftTab === "prep") {
    const item = QUICK_PREP_DRILLS[ftIdx % QUICK_PREP_DRILLS.length];
    bodyHtml = `
      <div class="bm-item-box">
        <div class="ft-svg-wrap">${renderPrepositionSvg(item.relation)}</div>
        <strong>${escapeHtml(item.promptDe)}</strong>
        <div class="bm-play-choices">
          ${item.options.map((opt) => `<button type="button" class="cl-btn cl-btn-secondary" data-ft-prep-pick="${escapeHtml(opt)}">${escapeHtml(opt)}</button>`).join("")}
        </div>
        ${ftFeedback ? `<div class="cl-analytics-empty">${escapeHtml(ftFeedback)}</div>` : ""}
        <button type="button" class="cl-btn cl-btn-ghost" data-ft-next>Weiter →</button>
      </div>
    `;
  } else if (ftTab === "dialogue") {
    const item = QUICK_DIALOGUE_DRILLS[ftIdx % QUICK_DIALOGUE_DRILLS.length];
    bodyHtml = `
      <div class="bm-item-box">
        <div class="ft-dialogue">
          <div class="ft-bubble is-a"><strong>${escapeHtml(item.speakerA)}:</strong> ${escapeHtml(item.lineA)}</div>
          <div class="ft-bubble is-b"><strong>Du:</strong> …</div>
        </div>
        <div class="gr-options-grid">
          ${item.options.map((opt) => `<button type="button" class="gr-option-btn" data-ft-dial-pick="${escapeHtml(opt)}">${escapeHtml(opt)}</button>`).join("")}
        </div>
        ${ftFeedback ? `<div class="cl-analytics-empty">${escapeHtml(ftFeedback)}</div>` : ""}
        <button type="button" class="cl-btn cl-btn-ghost" data-ft-next>Weiter →</button>
      </div>
    `;
  } else {
    // Touch-native Math Lab: Number-line slider + clickable fraction tiles (3/6 = 1/2)
    const targetNum = 3;
    const totalTiles = 6;
    const tilesHtml = Array.from({ length: totalTiles }, (_, idx) => {
      const filled = ftFracSelected.has(idx);
      return `<button type="button" class="ft-frac-tile ${filled ? "is-filled" : ""}" data-ft-frac-tile="${idx}">${filled ? "✓" : ""}</button>`;
    }).join("");
    bodyHtml = `
      <div class="bm-item-box">
        <div class="ft-slider-wrap">
          <strong>Zahlenstrahl: Schätze 65 auf [0–100]</strong>
          <input type="range" min="0" max="100" step="1" value="${ftSliderVal}" data-ft-slider />
          <div class="bm-row">
            <span class="tabular-nums">Gewählt: <strong data-ft-slider-val>${ftSliderVal}</strong></span>
            <button type="button" class="cl-btn cl-btn-secondary" data-ft-check-slider>Prüfen</button>
          </div>
        </div>
        <div class="ft-slider-wrap">
          <strong>Bruch-Kacheln: Markiere ${targetNum}/${totalTiles}</strong>
          <div class="ft-fraction-grid">${tilesHtml}</div>
          <button type="button" class="cl-btn cl-btn-primary" data-ft-check-frac>Prüfen</button>
        </div>
        ${ftFeedback ? `<div class="cl-analytics-empty">${escapeHtml(ftFeedback)}</div>` : ""}
      </div>
    `;
  }

  fehlerTresorCard.innerHTML = `
    <div class="gr-header">
      <div>
        <div class="gr-level-tag">Lern-Labor</div>
        <h2 class="gr-title">Fehler-Tresor &amp; Mini-Drills</h2>
      </div>
      <button type="button" class="cb-close-btn" data-ft-close aria-label="Schließen">&times;</button>
    </div>
    <div class="ft-tabs">
      <button type="button" class="ft-tab-btn ${ftTab === "tresor" ? "is-active" : ""}" data-ft-tab="tresor">Fehler-Tresor</button>
      <button type="button" class="ft-tab-btn ${ftTab === "sort" ? "is-active" : ""}" data-ft-tab="sort">3-Spuren</button>
      <button type="button" class="ft-tab-btn ${ftTab === "prep" ? "is-active" : ""}" data-ft-tab="prep">Präpositionen</button>
      <button type="button" class="ft-tab-btn ${ftTab === "dialogue" ? "is-active" : ""}" data-ft-tab="dialogue">Mini-Dialog</button>
      <button type="button" class="ft-tab-btn ${ftTab === "math" ? "is-active" : ""}" data-ft-tab="math">Mathe-Labor</button>
    </div>
    ${bodyHtml}
  `;
}

function openFehlerTresorModal(initialTab = "tresor") {
  ftTab = initialTab;
  ftFeedback = "";
  renderFehlerTresorModal();
  if (fehlerTresorOverlay) fehlerTresorOverlay.hidden = false;
}

function renderUmlautQuickBarHtml(quickChars = null) {
  const chars = Array.isArray(quickChars) && quickChars.length ? quickChars : UMLAUT_QUICK_BAR_TOKENS;
  const extraEndings = UMLAUT_QUICK_BAR_TOKENS.filter((tok) => !chars.includes(tok));
  const combined = [...chars, ...extraEndings];
  return `
    <div class="gr-umlaut-bar" role="group" aria-label="Umlaute &amp; Endungen">
      ${combined
        .map(
          (tok) =>
            `<button type="button" class="gr-umlaut-btn" data-q-insert-char="${escapeHtml(tok)}">${escapeHtml(tok)}</button>`,
        )
        .join("")}
    </div>
  `;
}

// Wave 4 HUD & iPad ergonomics state
const TOUCH_MODE_STORAGE_KEY = "geminisland_touch_controls_mode_v1";
let touchControlsMode = (() => {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(TOUCH_MODE_STORAGE_KEY) : null;
    if (raw === "touch" || raw === "keyboard" || raw === "auto") return raw;
  } catch {
    // ignore storage errors
  }
  return "auto";
})();
let joyAutoSprinting = false;
let bossHudBarEl = null;
let touchModeBtnEl = null;

const SPECTATOR_POWERS = [
  { kind: "boost", cost: 30, tone: "buff", icon: "⚡", labelKey: "powerBoost" },
  { kind: "shield", cost: 40, tone: "buff", icon: "🛡️", labelKey: "powerShield" },
  { kind: "frost", cost: 35, tone: "hazard", icon: "❄️", labelKey: "powerFrost" },
  { kind: "boing", cost: 45, tone: "hazard", icon: "🦘", labelKey: "powerBoing" },
];

function getSyncedNowMs() {
  return Date.now() + serverClockOffsetMs;
}

function clearTntTimer() {
  if (tntTimerId) {
    clearInterval(tntTimerId);
    tntTimerId = null;
  }
}

function showVocabBanner(orb) {
  if (!orb || !vocabBanner) return;
  const meaningSuffix = getLang() === "en" && orb.meaningEn ? ` (${orb.meaningEn})` : "";
  vocabBanner.innerHTML = `
    <div class="vocab-banner-eyebrow">${escapeHtml(t("vocabBannerEyebrow"))}</div>
    <div class="vocab-banner-term">${escapeHtml(orb.termDe)}${escapeHtml(meaningSuffix)}</div>
    <div class="vocab-banner-tip">${escapeHtml(pickLang(orb.tipDe, orb.tipEn))}</div>
  `;
  vocabBanner.hidden = false;
  if (vocabBannerTimer) clearTimeout(vocabBannerTimer);
  vocabBannerTimer = setTimeout(() => {
    vocabBanner.hidden = true;
  }, 4400);
}

function renderWorldPromptBanner(info, wrongMsg = "") {
  if (!worldPromptBanner) return;
  if ((!info && !wrongMsg) || uiState !== "playing") {
    worldPromptBanner.hidden = true;
    return;
  }
  const isBridge = info?.mode === "word_bridge";
  const eyebrow = isBridge
    ? t("sentenceBridgeEyebrow", { done: info?.done ?? 0, total: info?.total ?? 0 })
    : t("choiceWallEyebrow");
  const promptText = info?.promptDe || "";
  const subText = wrongMsg || info?.hintDe || "";
  worldPromptBanner.className =
    "world-prompt-banner" + (isBridge ? " is-bridge" : "") + (wrongMsg ? " is-wrong" : "");
  worldPromptBanner.innerHTML = `
    <div class="world-prompt-eyebrow">${escapeHtml(eyebrow)}</div>
    ${promptText ? `<div class="world-prompt-text">${escapeHtml(promptText)}</div>` : ""}
    ${subText ? `<div class="world-prompt-sub">${escapeHtml(subText)}</div>` : ""}
  `;
  worldPromptBanner.hidden = false;
}

function setUiState(nextState) {
  if (nextState !== "math") {
    clearTntTimer();
    if (mathResumeTimer) {
      clearTimeout(mathResumeTimer);
      mathResumeTimer = null;
    }
  }
  closeHudSettingsMenu();
  uiState = nextState;
  document.body.dataset.state = nextState;
  engine?.setGameState(nextState);

  titleOverlay.hidden = nextState !== "title";
  gameHud.hidden =
    nextState === "title" ||
    nextState === "lobby_wait" ||
    nextState === "countdown" ||
    nextState === "spectating";
  questionOverlay.hidden = nextState !== "question";
  if (mathOverlay) {
    mathOverlay.hidden = nextState !== "math";
    mathOverlay.classList.toggle("is-tnt-overlay", nextState === "math" && activeMathMode === "tnt");
  }
  pauseOverlay.hidden = nextState !== "paused";
  resultsOverlay.hidden = nextState !== "gameover";
  if (lobbyWaitOverlay) lobbyWaitOverlay.hidden = nextState !== "lobby_wait";
  if (countdownOverlay) countdownOverlay.hidden = nextState !== "countdown";
  if (spectatorTopBar) spectatorTopBar.hidden = nextState !== "spectating";
  if (spectatorLoungeDock) {
    const showDock =
      nextState === "spectating" || (nextState === "lobby_wait" && lobbyWarmupOpen);
    spectatorLoungeDock.hidden = !showDock;
  }

  if (nextState !== "playing") {
    if (vocabBanner) vocabBanner.hidden = true;
    if (worldPromptBanner) worldPromptBanner.hidden = true;
  } else if (activeWorldPrompt) {
    renderWorldPromptBanner(activeWorldPrompt);
  }

  if (nextState === "lobby_wait") renderLobbyWaitOverlay();
  if (nextState === "spectating") {
    renderSpectatorTopBar();
    renderSpectatorLoungeDock();
  } else if (nextState === "lobby_wait" && lobbyWarmupOpen) {
    renderSpectatorLoungeDock();
  }
  syncHostRoundBar();
  syncMobileControlsVisibility();
  if (nextState !== "playing") syncBossHudBar(null);
}

function isTouchOrMobileViewport() {
  if (touchControlsMode === "touch") return true;
  if (touchControlsMode === "keyboard") return false;
  if (sawTouchInput) return true;
  if (window.matchMedia?.("(pointer: coarse)")?.matches) return true;
  if ((navigator.maxTouchPoints || 0) > 0 && window.innerWidth <= 1180) return true;
  return window.innerWidth <= 820;
}

function formatBossDisplayName(nameKey) {
  if (!nameKey) return t("worldBossTag") || "Boss";
  const translated = t(nameKey);
  if (translated && translated !== nameKey) return translated;
  return String(nameKey)
    .replace(/^world_/, "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function ensureBossHudBar() {
  if (bossHudBarEl) return bossHudBarEl;
  const el = document.createElement("div");
  el.id = "boss-hud-bar";
  el.className = "boss-hud-bar";
  el.setAttribute("role", "status");
  el.setAttribute("aria-live", "polite");
  el.hidden = true;
  document.body.appendChild(el);
  bossHudBarEl = el;
  return el;
}

function syncBossHudBar(bossState) {
  if (!bossState || !bossState.active || uiState !== "playing") {
    if (bossHudBarEl) bossHudBarEl.hidden = true;
    return;
  }
  const el = ensureBossHudBar();
  const maxHp = Math.max(1, Math.trunc(Number(bossState.maxHp) || 3));
  const hp = Math.max(0, Math.min(maxHp, Math.trunc(Number(bossState.hp) || 0)));
  const phase = Math.max(1, Math.min(3, Math.trunc(Number(bossState.phase) || 1)));
  const name = formatBossDisplayName(bossState.nameKey);
  const phaseLabel = getLang() === "de" ? `Phase ${phase}/3` : `Phase ${phase}/3`;
  const pipsHtml = Array.from({ length: maxHp }, (_, i) => {
    const filled = i < hp;
    return `<span class="boss-hp-pip ${filled ? "is-filled" : "is-empty"}" aria-hidden="true"></span>`;
  }).join("");
  el.innerHTML = `
    <div class="boss-hud-top">
      <span class="boss-hud-name">${escapeHtml(name)}</span>
      <span class="boss-hud-phase tabular-nums">${escapeHtml(phaseLabel)}</span>
    </div>
    <div class="boss-hud-track" aria-label="${escapeHtml(`${name} ${hp}/${maxHp}`)}">
      ${pipsHtml}
    </div>
  `;
  el.hidden = false;
}

function getTouchModeLabel() {
  const de = getLang() === "de";
  const valLabel =
    touchControlsMode === "touch"
      ? "Touch"
      : touchControlsMode === "keyboard"
        ? de
          ? "Tastatur"
          : "Keyboard"
        : "Auto";
  return de ? `Steuerung: ${valLabel}` : `Controls: ${valLabel}`;
}

function syncTouchModeSettingsItem() {
  if (!hudSettingsMenu) return;
  if (!touchModeBtnEl) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "hud-touch-mode-btn";
    btn.className = "hud-menu-item hud-touch-mode-btn";
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      touchControlsMode =
        touchControlsMode === "auto"
          ? "touch"
          : touchControlsMode === "touch"
            ? "keyboard"
            : "auto";
      try {
        if (typeof localStorage !== "undefined") {
          localStorage.setItem(TOUCH_MODE_STORAGE_KEY, touchControlsMode);
        }
      } catch {
        // ignore storage errors
      }
      syncTouchModeSettingsItem();
      syncMobileControlsVisibility();
      if (!isTouchOrMobileViewport() && joyAutoSprinting) {
        joyAutoSprinting = false;
        if (sprintPointerId === null) engine.setMobileSprint(false);
      }
      showToast(getTouchModeLabel(), 1500);
    });
    hudSettingsMenu.appendChild(btn);
    touchModeBtnEl = btn;
  }
  touchModeBtnEl.textContent = getTouchModeLabel();
  touchModeBtnEl.setAttribute("data-mode", touchControlsMode);
}

function syncMobileControlsVisibility() {
  const show = uiState === "playing" && isTouchOrMobileViewport();
  mobileControls.hidden = !show;
  document.body.classList.toggle("is-touch-controls", show);
  if (!show) resetJoystick();
}

function syncMuteUi() {
  const muted = soundFX.isMuted();
  if (muteBtn) muteBtn.setAttribute("aria-pressed", muted ? "true" : "false");
  if (muteIconOn) muteIconOn.hidden = muted;
  if (muteIconOff) muteIconOff.hidden = !muted;
}

function syncSlapUi(slapEnabled, cooldownFrac = 0) {
  const pvpOn = Boolean(slapEnabled);
  const cooling = cooldownFrac > 0.01;
  if (hudSlapBtn) {
    hudSlapBtn.disabled = false;
    hudSlapBtn.classList.toggle("is-pvp-off", !pvpOn);
    hudSlapBtn.classList.toggle("is-cooldown", cooling);
    hudSlapBtn.title = pvpOn ? t("slapHudTitleOn") : t("slapHudTitleOff");
    const lbl = hudSlapBtn.querySelector(".hud-btn-text");
    if (lbl) lbl.textContent = pvpOn ? t("slapHudBtn") : t("slapBotBtn");
  }
  if (mobileSlapBtn) {
    mobileSlapBtn.hidden = false;
    mobileSlapBtn.classList.toggle("is-cooldown", cooling);
    mobileSlapBtn.textContent = t("mobileSlapLabel");
  }
}

function syncComboPill() {
  if (!hudComboPill) return;
  if (comboStreak >= 2) {
    const mult = Math.min(4, 1 + Math.floor(comboStreak / 2));
    hudComboPill.textContent = t("comboStreakBadge", { streak: comboStreak, mult });
    hudComboPill.hidden = false;
  } else {
    hudComboPill.hidden = true;
  }
}

function syncStaminaUi(staminaVal = 100, overcharge = false, sprinting = false) {
  const pct = Math.max(0, Math.min(100, Math.round(Number(staminaVal) || 0)));
  if (staminaFill) {
    staminaFill.style.width = `${pct}%`;
    staminaFill.classList.toggle("is-low", pct <= 25 && !overcharge);
    staminaFill.classList.toggle("is-overcharge", Boolean(overcharge));
  }
  if (hudStaminaPct) {
    hudStaminaPct.textContent = overcharge ? t("boostBadge") : `${pct}%`;
    hudStaminaPct.classList.toggle("is-overcharge", Boolean(overcharge));
  }
  hudMathBtn?.classList.toggle("is-low", pct <= 35 && !overcharge);
  mobileMathBtn?.classList.toggle("is-low", pct <= 35 && !overcharge);
  mobileSprintBtn?.classList.toggle("is-active", Boolean(sprinting));
}

function buildGateHudElements(course) {
  const gates = course?.gates || [];
  const count = gates.length || 10;

  if (hudGatePips) {
    hudGatePips.innerHTML = Array.from({ length: count }, (_, idx) => {
      return `<span class="gate-pip">${idx + 1}</span>`;
    }).join("");
  }

  if (trackBar) {
    trackBar.querySelectorAll(".track-marker").forEach((el) => el.remove());
    const crownEl = trackBar.querySelector(".track-crown-mark");
    gates.forEach((g, idx) => {
      const marker = document.createElement("span");
      marker.className = "track-marker";
      marker.style.left = `${Math.round((g.progressPct || 0) * 100)}%`;
      marker.title = t("gateTitle", { n: idx + 1 });
      if (crownEl) trackBar.insertBefore(marker, crownEl);
      else trackBar.appendChild(marker);
    });
    trackMarkers = trackBar.querySelectorAll(".track-marker");
  }
}

function syncTrackMarkers(gateMarkers) {
  if (!Array.isArray(gateMarkers) || !gateMarkers.length) return;
  if (trackMarkers.length !== gateMarkers.length && trackBar) {
    const crownEl = trackBar.querySelector(".track-crown-mark");
    trackBar.querySelectorAll(".track-marker").forEach((el) => el.remove());
    gateMarkers.forEach((pct, idx) => {
      const marker = document.createElement("span");
      marker.className = "track-marker";
      marker.style.left = `${Math.round((pct || 0) * 100)}%`;
      marker.title = t("gateTitle", { n: idx + 1 });
      if (crownEl) trackBar.insertBefore(marker, crownEl);
      else trackBar.appendChild(marker);
    });
    trackMarkers = trackBar.querySelectorAll(".track-marker");
  } else {
    trackMarkers.forEach((m, idx) => {
      const pct = gateMarkers[idx];
      if (typeof pct === "number" && Number.isFinite(pct)) {
        m.style.left = `${Math.round(pct * 100)}%`;
      }
    });
  }
}

function performLocalSlap() {
  if (uiState !== "playing") return;
  const res = engine.triggerLocalSlap();
  if (!res?.ok) return;
  if (res.payload) {
    mpClient?.sendSlap?.(res.payload);
  }
}

function syncAvatarSwatchDot(app) {
  const col = app?.topColor || app?.hatColor || "#4c82d4";
  if (titleAvatarDot) titleAvatarDot.style.backgroundColor = col;
}

function syncGatePips() {
  if (!hudGatePips) return;
  const pips = hudGatePips.querySelectorAll(".gate-pip");
  pips.forEach((pip, idx) => {
    pip.classList.remove("is-done", "is-wrong");
    const state = gateCorrectness[idx];
    if (state === true) pip.classList.add("is-done");
    else if (state === false) pip.classList.add("is-wrong");
  });
  trackMarkers.forEach((m, idx) => {
    m.classList.toggle("is-open", gateCorrectness[idx] !== null && gateCorrectness[idx] !== undefined);
  });
}

function syncTitleHeader() {
  const { joined, hosting, student, room } = latestSessionInfo;
  if (titleClassLabel) {
    titleClassLabel.textContent = joined && room && student
      ? t("classPrefix", { code: room.code, name: student.name })
      : hosting && room
        ? t("rosterPrefix", { code: room.code })
        : t("joinHostClass");
  }
  if (hudClassBadge) {
    if (joined && room && student) {
      hudClassBadge.textContent = `${room.code} · ${student.name}`;
      hudClassBadge.hidden = false;
    } else if (hosting && room) {
      hudClassBadge.textContent = `${t("clTeacherName")} ${room.code}`;
      hudClassBadge.hidden = false;
    } else {
      hudClassBadge.hidden = true;
    }
  }
}

function getCurrentWorldAndLevel() {
  const world = getWorldById(selectedWorldId);
  const levelCfg = getWorldLevel(world.id, selectedWorldLevelIndex);
  return { world, levelCfg };
}

function clampSelectionToRealProgress() {
  if (debugModeActive) return;
  if (isWorldLevelUnlocked(worldProgress, selectedWorldId, selectedWorldLevelIndex, false)) return;
  // Find highest unlocked world & level cleanly
  for (let i = WORLDS.length - 1; i >= 0; i--) {
    const w = WORLDS[i];
    const unlockedLvl = worldProgress.unlockedByWorld?.[w.id] || 0;
    if (unlockedLvl >= 1) {
      selectedWorldId = w.id;
      selectedWorldLevelIndex = Math.min(w.levels.length, unlockedLvl);
      selectedLevel = getWorldLevel(selectedWorldId, selectedWorldLevelIndex).grammarLevel;
      return;
    }
  }
  selectedWorldId = WORLDS[0].id;
  selectedWorldLevelIndex = 1;
  selectedLevel = getWorldLevel(selectedWorldId, 1).grammarLevel;
}

function renderWorldCardGrid() {
  if (!worldCardGrid) return;
  worldCardGrid.innerHTML = WORLDS.map((w) => {
    const isSelected = w.id === selectedWorldId;
    const unlockedCount = debugModeActive
      ? w.levels.length
      : Math.max(0, Math.min(w.levels.length, worldProgress.unlockedByWorld?.[w.id] || 0));
    const locked = !isWorldUnlocked(worldProgress, w.id, debugModeActive);
    return `
      <button
        type="button"
        class="world-card ${isSelected ? "is-selected" : ""} ${locked ? "is-locked" : ""}"
        data-world-select="${escapeHtml(w.id)}"
        role="tab"
        aria-selected="${isSelected ? "true" : "false"}"
      >
        <div class="world-swatch-bar" aria-hidden="true">
          <span style="background:${escapeHtml(w.palette.trackMain)}"></span>
          <span style="background:${escapeHtml(w.palette.trackTrim)}"></span>
          <span style="background:${escapeHtml(w.palette.hazardColor)}"></span>
          <span style="background:${escapeHtml(w.palette.accentColor)}"></span>
        </div>
        <div class="world-card-name">${escapeHtml(t(w.nameKey))}</div>
        <div class="world-card-meta">${escapeHtml(locked ? t("worldLockedBadge") : t("worldUnlockedCount", { unlocked: unlockedCount, total: w.levels.length }))}</div>
      </button>
    `;
  }).join("");
}

function renderTitleLevelGrid() {
  if (!titleLevelGrid) return;
  clampSelectionToRealProgress();
  renderWorldCardGrid();

  const { world, levelCfg } = getCurrentWorldAndLevel();
  selectedLevel = levelCfg.grammarLevel;

  titleLevelGrid.innerHTML = world.levels
    .map((lvlCfg) => {
      const unlocked = isWorldLevelUnlocked(worldProgress, world.id, lvlCfg.index, debugModeActive);
      const locked = !unlocked;
      const isSelected = lvlCfg.index === selectedWorldLevelIndex;
      const best = getBestTime(worldProgress, world.id, lvlCfg.index);
      const bestStr = best !== null ? formatRunTimer(best) : t("worldBestTimeNone");
      const st = stations.find((s) => s.level === lvlCfg.grammarLevel);
      const statusBadge = locked
        ? t("worldLockedBadge")
        : lvlCfg.boss
          ? t("worldBossTag")
          : `${t("worldBestTimeLabel")}: ${bestStr}`;

      return `
        <button
          type="button"
          class="level-tile ${isSelected ? "is-selected" : ""} ${locked ? "is-locked" : ""}"
          data-world-level-select="${lvlCfg.index}"
          ${locked ? "disabled" : ""}
        >
          <div class="level-tile-top">
            <span>${escapeHtml(t("worldDifficultyLabel", { diff: lvlCfg.difficulty }))}</span>
            <span class="${lvlCfg.boss && !locked ? "level-boss-tag" : "level-tile-stars"}">${escapeHtml(statusBadge)}</span>
          </div>
          <div class="level-tile-title">${escapeHtml(t(lvlCfg.nameKey))}</div>
          <div class="level-tile-topic">${escapeHtml(st ? `${st.title} · ${pickLang(st.topicDe, st.topicEn)}` : t(world.descKey))}</div>
          <div class="level-tile-meta-row tabular-nums">
            <span>${escapeHtml(t("worldLengthUnit", { m: lvlCfg.length }))}</span>
            <span>${escapeHtml(t("worldCheckpointsCount", { count: lvlCfg.checkpoints }))}</span>
            <span>${escapeHtml(best !== null ? bestStr : "")}</span>
          </div>
        </button>
      `;
    })
    .join("");

  if (startRunLabel) {
    startRunLabel.textContent = `${t(world.nameKey)} · ${t(levelCfg.nameKey)}`;
  }
}

function syncDebugPanelTranslations() {
  if (debugBadgeText) debugBadgeText.textContent = t("debugBadgeText");
  if (debugBadgePanelBtn) debugBadgePanelBtn.textContent = t("debugBadgePanelBtn");
  if (debugBadgeOffBtn) debugBadgeOffBtn.textContent = t("debugBadgeOffBtn");
  if (debugPanelTitle) debugPanelTitle.textContent = t("debugPanelTitle");
  if (debugFpsLabel) debugFpsLabel.textContent = t("debugFpsLabel");
  if (debugJumpWorldLabel) debugJumpWorldLabel.textContent = t("debugJumpWorldLabel");
  if (debugJumpLevelLabel) debugJumpLevelLabel.textContent = t("debugJumpLevelLabel");
  if (debugJumpBtn) debugJumpBtn.textContent = t("debugJumpBtn");
  if (debugInvulnLabel) debugInvulnLabel.textContent = t("debugInvulnerableLabel");
  if (debugFreeflyLabel) debugFreeflyLabel.textContent = t("debugFreeFlyLabel");
  if (debugFreeflyHint) debugFreeflyHint.textContent = t("debugFreeFlyHint");
  if (debugHitboxLabel) debugHitboxLabel.textContent = t("debugFpsHitboxLabel");
  if (debugSpeedLabel) debugSpeedLabel.textContent = t("debugSpeedLabel");
  if (debugCheckpointBtn) debugCheckpointBtn.textContent = t("debugSetCheckpointBtn");
  if (debugSkipBtn) debugSkipBtn.textContent = t("debugSkipLevelBtn");
  if (debugDisableBtn) debugDisableBtn.textContent = t("debugDisableBtn");
  if (debugAuthEyebrow) debugAuthEyebrow.textContent = t("debugAuthEyebrow");
  if (debugAuthTitle) debugAuthTitle.textContent = t("debugAuthTitle");
  if (debugAuthSub) debugAuthSub.textContent = t("debugAuthSubWithCode");
  if (debugAuthInput) debugAuthInput.placeholder = t("debugAuthPlaceholder");
  if (debugAuthCancel) debugAuthCancel.textContent = t("debugAuthCancel");
  if (debugAuthSubmit) debugAuthSubmit.textContent = t("debugAuthSubmit");
  if (titleDebugLabel) titleDebugLabel.textContent = t("debugBtnLabel");
  if (titleDebugBtn) titleDebugBtn.title = t("debugBtnTitle");
  if (hudDebugBtn) hudDebugBtn.title = t("debugBtnTitle");
  if (hudDebugText) hudDebugText.textContent = t("hudDebugRowLabel");
  if (debugQuickWorldsLabel) debugQuickWorldsLabel.textContent = t("debugQuickWorldsLabel");
  if (debugCodeLabel) debugCodeLabel.textContent = t("devCodeLabel");
  if (debugCodeInput) debugCodeInput.placeholder = t("devCodePlaceholder");
  if (debugCodeApplyBtn) debugCodeApplyBtn.textContent = t("devCodeApplyBtn");
  syncUnlockedSkinUi();
}

function renderDebugQuickWorlds() {
  if (!debugQuickWorlds) return;
  debugQuickWorlds.innerHTML = WORLDS.map((w) => {
    const isCur = w.id === selectedWorldId;
    return `
      <button
        type="button"
        class="debug-world-jump-btn ${isCur ? "is-current" : ""}"
        data-debug-world-jump="${escapeHtml(w.id)}"
      >
        <span class="debug-world-swatch" style="background:${escapeHtml(w.palette.trackMain)}"></span>
        <span>${escapeHtml(t(w.nameKey))}</span>
      </button>
    `;
  }).join("");
}

function syncDebugJumpSelectors() {
  if (debugWorldSelect) {
    debugWorldSelect.innerHTML = WORLDS.map((w) => {
      const sel = w.id === selectedWorldId ? "selected" : "";
      return `<option value="${escapeHtml(w.id)}" ${sel}>${escapeHtml(t(w.nameKey))}</option>`;
    }).join("");
  }
  const world = getWorldById(debugWorldSelect?.value || selectedWorldId);
  if (debugLevelSelect) {
    debugLevelSelect.innerHTML = world.levels
      .map((l) => {
        const sel = world.id === selectedWorldId && l.index === selectedWorldLevelIndex ? "selected" : "";
        return `<option value="${l.index}" ${sel}>${escapeHtml(t(l.nameKey))}</option>`;
      })
      .join("");
  }
  renderDebugQuickWorlds();
}

function syncDebugUi() {
  if (debugBadge) debugBadge.hidden = !debugModeActive;
  document.body.classList.toggle("has-debug-badge", Boolean(debugModeActive));
  if (debugPanel) debugPanel.hidden = !(debugModeActive && debugPanelOpen);
  if (titleDebugBtn) titleDebugBtn.classList.toggle("is-active", debugModeActive);
  if (hudDebugBtn) hudDebugBtn.classList.toggle("is-active", debugModeActive);
  document.body.classList.toggle("is-debug-freefly", debugModeActive && debugFreeFly);
  if (debugInvulnToggle) debugInvulnToggle.checked = debugInvulnerable;
  if (debugFreeflyToggle) debugFreeflyToggle.checked = debugFreeFly;
  if (debugFreeflyHint) debugFreeflyHint.hidden = !debugFreeFly;
  if (debugHitboxToggle) debugHitboxToggle.checked = debugShowHitboxes;
  if (debugSpeedSlider) debugSpeedSlider.value = String(debugSpeedMultiplier);
  if (debugSpeedVal) debugSpeedVal.textContent = `${debugSpeedMultiplier.toFixed(1)}x`;
  if (debugModeActive) syncDebugJumpSelectors();
}

function openDebugAuthModal() {
  if (!debugAuthOverlay) return;
  syncDebugPanelTranslations();
  if (debugAuthError) {
    debugAuthError.textContent = "";
    debugAuthError.hidden = true;
  }
  if (debugAuthInput) debugAuthInput.value = "";
  debugAuthOverlay.hidden = false;
  setTimeout(() => debugAuthInput?.focus(), 20);
}

function closeDebugAuthModal() {
  if (!debugAuthOverlay) return;
  if (debugAuthInput) debugAuthInput.value = "";
  if (debugAuthError) {
    debugAuthError.textContent = "";
    debugAuthError.hidden = true;
  }
  debugAuthOverlay.hidden = true;
}

function enableDebugMode() {
  debugModeActive = true;
  debugPanelOpen = true;
  if (uiState === "playing" || uiState === "paused" || uiState === "question" || uiState === "math") {
    currentRunTaintedByDebug = true;
  }
  syncDebugPanelTranslations();
  syncDebugUi();
  renderTitleLevelGrid();
  showToast(t("debugUnlockedToast"), 3200);
}

function disableDebugMode() {
  debugModeActive = false;
  debugPanelOpen = false;
  debugInvulnerable = false;
  debugSpeedMultiplier = 1.0;
  debugFreeFly = false;
  debugShowHitboxes = false;
  engine.setDebugInvulnerable(false);
  engine.setDebugSpeedMultiplier(1.0);
  engine.setDebugFreeFly(false);
  engine.setDebugShowHitboxes(false);
  clampSelectionToRealProgress();
  syncDebugUi();
  renderTitleLevelGrid();
  const { world, levelCfg } = getCurrentWorldAndLevel();
  const curCourse = engine.getCurrentCourse();
  const needsReload =
    uiState === "title" ||
    (curCourse && (curCourse.worldId !== world.id || curCourse.level !== levelCfg.grammarLevel));
  if (needsReload) {
    engine.loadLevel(levelCfg.grammarLevel, buildWorldCourseOptions(world, levelCfg));
    if (uiState !== "title") {
      setUiState("title");
    }
  }
  showToast(t("debugDisabledToast"), 3000);
}

function applyStaticTranslations() {
  document.documentElement.lang = getLang();
  document.title = t("pageTitle");
  const descMeta = document.querySelector('meta[name="description"]');
  if (descMeta) descMeta.setAttribute("content", t("pageDesc"));

  if (titlePremise) titlePremise.textContent = t("titlePremise");
  if (worldMapTitle) worldMapTitle.textContent = t("worldMapTitle");
  if (worldMapHint) worldMapHint.textContent = t("worldMapHint");
  if (titleAvatarLabel) titleAvatarLabel.textContent = t("runnerBtn");
  if (titleControlsHint) titleControlsHint.textContent = t("controlsHint");
  if (titleLangSwitch) titleLangSwitch.innerHTML = renderLangSwitchHtml("title-lang");
  if (pauseLangSwitch) pauseLangSwitch.innerHTML = renderLangSwitchHtml("pause-lang");

  if (hudGatesTitle) hudGatesTitle.textContent = t("gatesHudTitle");
  if (hudCenter) hudCenter.setAttribute("aria-label", t("trackAria"));
  if (trackCrownMark) trackCrownMark.title = t("finishCrownTitle");
  if (staminaPill) staminaPill.title = t("staminaTitle");
  if (hudMathBtn) {
    hudMathBtn.textContent = t("mathHudBtn");
    hudMathBtn.title = t("mathHudTitle");
  }
  if (unstuckBtn) unstuckBtn.title = t("autoHudTitle");
  if (unstuckText) unstuckText.textContent = t("autoHudBtn");
  if (muteBtn) muteBtn.title = t("muteTitle");
  if (muteText) muteText.textContent = t("muteTitle");
  if (hudPauseBtn) hudPauseBtn.title = t("pauseTitle");
  if (hudPauseText) hudPauseText.textContent = t("hudPauseRowLabel");
  if (hudSettingsBtn) {
    hudSettingsBtn.title = t("hudSettingsTitle");
    hudSettingsBtn.setAttribute("aria-label", t("hudSettingsBtn"));
  }
  syncUnlockedSkinUi();

  if (mobileMathBtn) mobileMathBtn.setAttribute("aria-label", t("mobileMathAria"));
  if (mobileSprintBtn) mobileSprintBtn.textContent = t("mobileSprintLabel");
  if (mobileSlapBtn) mobileSlapBtn.textContent = t("mobileSlapLabel");
  if (mobileJumpBtn) mobileJumpBtn.textContent = t("mobileJumpLabel");

  if (pauseEyebrow) pauseEyebrow.textContent = t("pausedEyebrow");
  if (resumeBtn) resumeBtn.textContent = t("resumeRunBtn");
  if (pauseRestartBtn) pauseRestartBtn.textContent = t("restartCourseBtn");
  if (pauseAvatarBtn) pauseAvatarBtn.textContent = t("customizeRunnerBtn");
  if (pauseClassBtn) pauseClassBtn.textContent = t("classroomRosterBtn");
  if (pauseTitleBtn) pauseTitleBtn.textContent = t("levelSelectBtn");

  const course = engine?.getCurrentCourse?.();
  if (course) {
    const worldLabel = course.worldId ? `${t(getWorldById(course.worldId).nameKey)} · ` : "";
    if (hudLevelLabel) {
      hudLevelLabel.textContent = `${worldLabel}${t("lvlShort", { level: course.level })} · ${course.title}`;
    }
    if (pauseLevelTitle) {
      pauseLevelTitle.textContent = `${worldLabel}${t("levelWord", { level: course.level })} · ${course.title}`;
    }
  }
  trackMarkers.forEach((m, idx) => {
    m.title = t("gateTitle", { n: idx + 1 });
  });

  syncTitleHeader();
  syncComboPill();
  syncSlapUi(engine?.isSlapEnabled?.() ?? true, 0);
  syncDebugPanelTranslations();
  syncDebugUi();
  renderTitleLevelGrid();
  engine?.refreshLocalizedTextures?.();

  if (uiState === "question" && activeQuestion) renderQuestionCard();
  else if (uiState === "math" && activeMathQuestion) renderMathCard();
  else if (uiState === "gameover") {
    if (resultsViewMode === "podium") renderRoundPodiumOverlay();
    else if (lastResultsSummary) renderResultsOverlay();
  } else if (uiState === "playing" && activeWorldPrompt) renderWorldPromptBanner(activeWorldPrompt);
  else if (uiState === "lobby_wait") {
    renderLobbyWaitOverlay();
    if (lobbyWarmupOpen) renderSpectatorLoungeDock();
  } else if (uiState === "spectating") {
    renderSpectatorTopBar();
    renderSpectatorLoungeDock();
  }
  syncHostRoundBar();
}

function startCourseRun(levelNum = selectedLevel, opts = {}) {
  clearTntTimer();
  const useWorldTheme = opts.useWorldTheme !== false;
  let worldOptions = null;
  if (useWorldTheme) {
    const { world, levelCfg } = getCurrentWorldAndLevel();
    selectedLevel = levelCfg.grammarLevel;
    worldOptions = buildWorldCourseOptions(world, levelCfg);
  } else {
    selectedLevel = Math.max(1, Math.min(stations.length || 7, levelNum));
  }

  currentRunTaintedByDebug = debugModeActive;
  answersByTask = {};
  activeQuestion = null;
  activeMathQuestion = null;
  activeMathMode = "stamina";
  activeTntCrate = null;
  comboStreak = 0;
  maxComboStreak = 0;
  unmasteredGateIndices = [];
  mistakeHistory = [];
  pendingFinishSummary = null;
  lastResultsSummary = null;
  activeWorldPrompt = null;
  if (worldPromptWrongTimer) {
    clearTimeout(worldPromptWrongTimer);
    worldPromptWrongTimer = null;
  }
  if (vocabBanner) vocabBanner.hidden = true;
  if (worldPromptBanner) worldPromptBanner.hidden = true;

  engine.loadLevel(selectedLevel, worldOptions);
  engine.setMasteryPendingCount(0);
  const course = engine.getCurrentCourse();
  const totalGates = course?.gates?.length || 10;
  gateCorrectness = new Array(totalGates).fill(null);
  buildGateHudElements(course);
  syncGatePips();
  syncComboPill();

  const worldPrefix = course?.worldId ? `${t(getWorldById(course.worldId).nameKey)} · ` : "";
  if (hudLevelLabel && course) {
    hudLevelLabel.textContent = `${worldPrefix}${t("lvlShort", { level: course.level })} · ${course.title}`;
  }
  if (pauseLevelTitle && course) {
    pauseLevelTitle.textContent = `${worldPrefix}${t("levelWord", { level: course.level })} · ${course.title}`;
  }
  setUiState("playing");
  soundFX.ensureCtx();
}

function startWorldRun(worldId, levelIndex) {
  const world = getWorldById(worldId);
  const lvl = getWorldLevel(world.id, levelIndex);
  selectedWorldId = world.id;
  selectedWorldLevelIndex = lvl.index;
  selectedLevel = lvl.grammarLevel;
  renderTitleLevelGrid();
  syncDebugUi();
  startCourseRun(lvl.grammarLevel, { useWorldTheme: true });
  if (debugFreeFly) {
    engine.recenterFreeFly?.();
  }
}

// ---------------- Synchronized Classroom Lobby, Host Round Bar & Early-Finisher Spectator Lounge ----------------

function getRoundRemainingSec() {
  if (!currentRoundState || !currentRoundState.roundEndsAt) return 0;
  return Math.max(0, (currentRoundState.roundEndsAt - getSyncedNowMs()) / 1000);
}

function nextLoungeBlitzQuestion() {
  loungeBlitzCount += 1;
  const targetLvl = Math.max(
    1,
    Math.min(7, Number(currentRoundState?.roundLevel || selectedLevel || 1)),
  );
  const preferGerman = loungeBlitzCount % 2 === 1 && stations.length > 0;
  if (preferGerman) {
    const buildChoicePool = (list) => {
      const pool = [];
      for (const st of list) {
        for (const task of st.tasks || []) {
          if (task.kind === "choice" && Array.isArray(task.options) && task.options.length >= 2) {
            pool.push({ station: st, task });
          }
        }
      }
      return pool;
    };
    const scopedStations = stations.filter(
      (s) => s.level >= targetLvl - 1 && s.level <= targetLvl + 1,
    );
    let choicePool = buildChoicePool(scopedStations);
    if (choicePool.length === 0) {
      choicePool = buildChoicePool(stations);
    }
    if (choicePool.length > 0) {
      const pick = choicePool[Math.floor(Math.random() * choicePool.length)];
      loungeBlitzItem = {
        kind: "de",
        prompt: pick.task.promptDe,
        options: pick.task.options,
        stationId: pick.station.id,
        taskId: pick.task.id,
        explanationDe: pick.task.explanationDe || pick.task.promptHintDe || "",
        explanationEn: pick.task.explanation || pick.task.promptHint || pick.task.explanationDe || "",
      };
      return;
    }
  }
  const mathQ = generateMathQuizQuestion(targetLvl);
  loungeBlitzItem = {
    kind: "math",
    prompt: mathQ.prompt,
    options: mathQ.options.map((v) => String(v)),
    mathQuestion: mathQ,
    explanationDe: mathQ.hintDe || mathQ.hint || "",
    explanationEn: mathQ.hint || mathQ.hintDe || "",
  };
}

function syncHostRoundBar() {
  if (!hostRoundBar) return;
  const hosting = classroomCtrl?.isHostingRoom?.() && latestSessionInfo?.room?.code;
  const show = Boolean(hosting && uiState !== "title");
  hostRoundBar.hidden = !show;
  document.body.classList.toggle("has-host-bar", show);
  if (!show) {
    lastHostRoundBarHtml = "";
    return;
  }

  const room = latestSessionInfo.room;
  const round = currentRoundState || room.round || { phase: "lobby", roundLevel: 1, durationSec: 420 };
  hostDraftDurationMin = Math.max(2, Math.min(15, Math.round((round.durationSec || 420) / 60)));
  hostDraftRoundLevel = round.roundLevel || 1;
  const levelOpts = (stations.length ? stations : Array.from({ length: 7 }, (_, i) => ({ level: i + 1, title: `Level ${i + 1}`, isHardcore: i === 6 })))
    .map((s) => {
      const hc = s.isHardcore ? ` (${t("hardcoreBadge")})` : "";
      return `<option value="${s.level}" ${hostDraftRoundLevel === s.level ? "selected" : ""}>${escapeHtml(`L${s.level} · ${s.title}${hc}`)}</option>`;
    })
    .join("");
  const clockStr =
    round.phase === "running" && round.roundEndsAt
      ? `<span class="host-bar-clock tabular-nums" data-host-bar-clock>${formatRoundClock(getRoundRemainingSec())}</span>`
      : "";

  const nextHtml = `
    <span class="host-bar-code">${escapeHtml(room.code)} · ${room.studentCount ?? (room.students?.length || 0)}</span>
    <select class="host-bar-select" data-host-bar-level aria-label="${escapeHtml(t("roundLevelLabel"))}">${levelOpts}</select>
    <label class="host-bar-slider-wrap">
      <input type="range" min="2" max="15" step="1" value="${hostDraftDurationMin}" data-host-bar-duration />
      <span class="tabular-nums" data-host-bar-min>${escapeHtml(t("roundMinUnit", { min: hostDraftDurationMin }))}</span>
    </label>
    ${clockStr}
    ${
      round.phase === "running" || round.phase === "countdown"
        ? `<button type="button" class="host-bar-btn is-danger" data-host-bar-end>${escapeHtml(t("roundEndBtn"))}</button>`
        : `<button type="button" class="host-bar-btn is-primary" data-host-bar-start>${escapeHtml(round.phase === "ended" ? t("roundRestartBtn") : t("roundStartBtn"))}</button>`
    }
    ${
      round.phase !== "lobby"
        ? `<button type="button" class="host-bar-btn is-ghost" data-host-bar-lobby>${escapeHtml(t("roundLobbyBtn"))}</button>`
        : ""
    }
    <button type="button" class="host-bar-btn ${room.freezeState?.active ? "is-freeze-active" : "is-ghost"}" data-host-bar-freeze>${escapeHtml(room.freezeState?.active ? "Fortsetzen" : "Freeze")}</button>
    <button type="button" class="host-bar-btn is-ghost" data-host-bar-roster>${escapeHtml(t("rosterPrefix", { code: room.code }))}</button>
  `;
  // Avoid thrashing DOM/select focus while user is interacting with the host bar
  if (lastHostRoundBarHtml !== "" && nextHtml === lastHostRoundBarHtml) return;
  const activeEl = document.activeElement;
  if (lastHostRoundBarHtml !== "" && activeEl && hostRoundBar.contains(activeEl)) {
    const clockEl = hostRoundBar.querySelector("[data-host-bar-clock]");
    if (clockEl && round.phase === "running" && round.roundEndsAt) {
      clockEl.textContent = formatRoundClock(getRoundRemainingSec());
    }
    return;
  }
  lastHostRoundBarHtml = nextHtml;
  hostRoundBar.innerHTML = nextHtml;
}

function renderLobbyWaitOverlay() {
  if (!lobbyWaitOverlay || uiState !== "lobby_wait") return;
  const room = latestSessionInfo?.room || classroomCtrl?.getActiveRoom?.();
  const round = currentRoundState || room?.round || { phase: "lobby", roundLevel: 1, durationSec: 420 };
  const hosting = classroomCtrl?.isHostingRoom?.();
  const durMin = Math.max(2, Math.min(15, Math.round((round.durationSec || 420) / 60)));
  const count = Math.max(mpClient?.getOnlineCount?.() || 1, room?.studentCount || room?.students?.length || 0);
  const st = stations.find((s) => s.level === (round.roundLevel || 1));

  const nextHtml = `
    <div class="lobby-wait-card">
      <div class="cl-eyebrow">${escapeHtml(t("lobbyWaitEyebrow", { code: room?.code || "----" }))}</div>
      <h2 class="cl-title">${escapeHtml(t("lobbyWaitTitle"))}</h2>
      <p class="cl-lead">${escapeHtml(hosting ? t("lobbyWaitHostSub") : t("lobbyWaitSub"))}</p>
      <div class="lobby-wait-meta-row">
        <span class="lobby-wait-chip tabular-nums">${escapeHtml(t("lobbyWaitPlayers", { count }))}</span>
        <span class="lobby-wait-chip tabular-nums">${escapeHtml(t("lobbyWaitConfig", { level: round.roundLevel || 1, min: durMin }))}${st ? ` · ${escapeHtml(st.title)}` : ""}</span>
      </div>
      <div class="lobby-wait-actions">
        ${
          hosting
            ? `<button type="button" class="cl-btn cl-btn-primary" data-lobby-start-round>${escapeHtml(t("roundStartBtn"))}</button>`
            : ""
        }
        <button type="button" class="cl-btn cl-btn-secondary" data-lobby-toggle-warmup>
          ${escapeHtml(lobbyWarmupOpen ? t("lobbyWarmupClose") : t("lobbyWarmupOpen"))}
        </button>
        <button type="button" class="cl-btn cl-btn-secondary" data-lobby-avatar>${escapeHtml(t("customizeRunnerBtn"))}</button>
        <button type="button" class="cl-btn cl-btn-ghost" data-lobby-class>${escapeHtml(t("classroomRosterBtn"))}</button>
      </div>
    </div>
  `;
  if (lastLobbyWaitOverlayHtml !== "" && nextHtml === lastLobbyWaitOverlayHtml) return;
  lastLobbyWaitOverlayHtml = nextHtml;
  lobbyWaitOverlay.innerHTML = nextHtml;
}

function renderSpectatorTopBar() {
  if (!spectatorTopBar || uiState !== "spectating") return;
  const activeRunners = engine?.getActiveRemoteRunners?.() || [];
  const currentTargetId = engine?.getSpectatorTargetId?.() || null;
  if (activeRunners.length > 0 && !activeRunners.some((r) => r.id === currentTargetId)) {
    engine.setSpectatorTarget(activeRunners[0].id);
  }
  const selectedId = engine?.getSpectatorTargetId?.() || null;
  const hostingOnly = classroomCtrl?.isHostingRoom?.() && !classroomCtrl?.isJoinedPlayer?.();
  const badgeText = hostingOnly
    ? t("specTeacherWatching")
    : t("specFinishedRank", { rank: myRoundFinishRank || 1 });
  const clockText = formatRoundClock(getRoundRemainingSec());

  const tabsHtml = activeRunners.length
    ? activeRunners
        .map((r) => {
          const isActive = r.id === selectedId;
          return `<button type="button" class="spec-runner-tab tabular-nums ${isActive ? "is-active" : ""}" data-spec-target="${escapeHtml(r.id)}">${escapeHtml(r.name)} · ${r.progressPct}%</button>`;
        })
        .join("")
    : `<span class="hud-chip">${escapeHtml(t("specNoRunners"))}</span>`;

  const nextHtml = `
    <div class="spec-cluster">
      <span class="spec-badge">${escapeHtml(badgeText)}</span>
      <span class="hud-chip hud-round-timer tabular-nums" data-spec-round-clock>${escapeHtml(clockText)}</span>
    </div>
    <div class="spec-cluster spec-runner-tabs">${tabsHtml}</div>
    <div class="spec-cluster">
      ${
        lastResultsSummary
          ? `<button type="button" class="ui-chip-btn" data-spec-own-results>${escapeHtml(t("specOwnSummary"))}</button>`
          : ""
      }
      <button type="button" class="ui-chip-btn" data-spec-class>${escapeHtml(t("classroomRosterBtn"))}</button>
    </div>
  `;
  if (lastSpectatorTopBarHtml !== "" && nextHtml === lastSpectatorTopBarHtml) return;
  lastSpectatorTopBarHtml = nextHtml;
  spectatorTopBar.innerHTML = nextHtml;
}

function renderSpectatorLoungeDock() {
  if (!spectatorLoungeDock) return;
  const isWarmup = uiState === "lobby_wait";
  if (uiState !== "spectating" && !(isWarmup && lobbyWarmupOpen)) {
    spectatorLoungeDock.hidden = true;
    lastSpectatorLoungeDockHtml = "";
    return;
  }
  spectatorLoungeDock.hidden = false;
  spectatorLoungeDock.classList.toggle("is-collapsed", !loungeExpanded);
  if (!loungeBlitzItem) nextLoungeBlitzQuestion();

  const activeRunners = engine?.getActiveRemoteRunners?.() || [];
  const targetId = engine?.getSpectatorTargetId?.() || null;
  const targetRunner = activeRunners.find((r) => r.id === targetId) || activeRunners[0] || null;
  const energyPct = Math.max(0, Math.min(100, loungeEnergy));
  const tagText = loungeBlitzItem.kind === "de" ? t("specBlitzDeTag") : t("specBlitzMathTag");

  const optsHtml = (loungeBlitzItem.options || [])
    .map(
      (opt) =>
        `<button type="button" class="lounge-opt-btn" data-lounge-opt="${escapeHtml(opt)}" ${loungeBlitzBusy ? "disabled" : ""}>${escapeHtml(opt)}</button>`,
    )
    .join("");

  const powersHtml = !isWarmup
    ? `
      <div class="lounge-powers-head">
        ${escapeHtml(targetRunner ? t("specPowersTitle", { name: targetRunner.name }) : t("specSelectTarget"))}
      </div>
      <div class="lounge-powers-grid">
        ${SPECTATOR_POWERS.map((p) => {
          const disabled = !targetRunner || loungeEnergy < p.cost;
          return `
            <button
              type="button"
              class="lounge-power-btn is-${p.tone}"
              data-lounge-power="${p.kind}"
              ${disabled ? "disabled" : ""}
            >
              <span>${p.icon} ${escapeHtml(t(p.labelKey))}</span>
              <span class="lounge-power-cost tabular-nums">${p.cost} ⚡</span>
            </button>
          `;
        }).join("")}
      </div>
    `
    : "";

  const nextHtml = `
    <div class="lounge-bar-head">
      <div class="lounge-head-left">
        <span class="lounge-title">${escapeHtml(isWarmup ? t("specBlitzWarmupTitle") : t("specBlitzTitle"))}</span>
        ${
          !isWarmup
            ? `
          <span class="lounge-energy-wrap tabular-nums">
            <span>⚡ ${loungeEnergy}/100</span>
            <span class="lounge-energy-track"><span class="lounge-energy-fill" style="width:${energyPct}%"></span></span>
          </span>
        `
            : ""
        }
        <span class="lounge-bonus-pill tabular-nums">${escapeHtml(t("specBonusPts", { pts: loungeBonusPts }))}</span>
      </div>
      <button type="button" class="lounge-toggle-btn" data-lounge-toggle>
        ${escapeHtml(loungeExpanded ? t("specDockCollapse") : t("specDockExpand"))}
      </button>
    </div>
    <div class="lounge-body">
      <div class="lounge-blitz-card">
        <div class="lounge-blitz-top">
          <span class="lounge-blitz-tag">${escapeHtml(tagText)}</span>
          ${
            loungeFeedback
              ? `<span class="lounge-blitz-feedback ${loungeFeedback.pass ? "is-pass" : "is-fail"}">${escapeHtml(loungeFeedback.text)}</span>`
              : ""
          }
        </div>
        <div class="lounge-blitz-prompt">${escapeHtml(loungeBlitzItem.prompt)}</div>
        <div class="lounge-blitz-opts">${optsHtml}</div>
      </div>
      ${powersHtml}
    </div>
  `;
  if (lastSpectatorLoungeDockHtml !== "" && nextHtml === lastSpectatorLoungeDockHtml) return;
  lastSpectatorLoungeDockHtml = nextHtml;
  spectatorLoungeDock.innerHTML = nextHtml;
}

async function handleLoungeBlitzAnswer(chosen) {
  if (!loungeBlitzItem || loungeBlitzBusy) return;
  const currentItem = loungeBlitzItem;
  loungeBlitzBusy = true;
  let isCorrect = false;
  let serverExpl = "";
  if (currentItem.kind === "math" && currentItem.mathQuestion) {
    isCorrect = checkMathQuizAnswer(currentItem.mathQuestion, Number(chosen));
  } else if (currentItem.kind === "de" && currentItem.stationId && currentItem.taskId) {
    const res = await classroomCtrl.checkSingleTask(
      currentItem.stationId,
      currentItem.taskId,
      chosen,
    );
    isCorrect = Boolean(res?.ok && res.correct);
    serverExpl = pickLang(res?.explanationDe || res?.explanation, res?.explanation || res?.explanationDe) || "";
  }
  loungeBlitzBusy = false;

  if (isCorrect) {
    soundFX.playCorrect();
    loungeEnergy = Math.min(100, loungeEnergy + 25);
    loungeBonusPts += 15;
    loungeFeedback = { pass: true, text: t("specBlitzCorrect") };
    if (classroomCtrl?.isJoinedPlayer?.()) {
      void classroomCtrl.addLoungeBonus(15);
    }
  } else {
    soundFX.playWrong();
    const rawExpl =
      serverExpl ||
      pickLang(
        currentItem.explanationDe || currentItem.explanationEn,
        currentItem.explanationEn || currentItem.explanationDe,
      ) ||
      "";
    const shortExpl = rawExpl.replace(/\s+/g, " ").trim().slice(0, 110);
    loungeFeedback = {
      pass: false,
      text: shortExpl ? `${t("specBlitzWrong")} · ${shortExpl}` : t("specBlitzWrong"),
    };
  }
  nextLoungeBlitzQuestion();
  renderSpectatorLoungeDock();
}

function handleLoungePowerCast(powerKind) {
  const spec = SPECTATOR_POWERS.find((p) => p.kind === powerKind);
  if (!spec) return;
  if (loungeEnergy < spec.cost) {
    showToast(t("powerNeedEnergy"), 1800);
    return;
  }
  const activeRunners = engine?.getActiveRemoteRunners?.() || [];
  const targetId = engine?.getSpectatorTargetId?.() || activeRunners[0]?.id || null;
  const targetRunner = activeRunners.find((r) => r.id === targetId);
  if (!targetRunner) {
    showToast(t("powerNeedRunner"), 1800);
    return;
  }
  const sent = mpClient?.sendPowerCast?.({ targetId: targetRunner.id, powerKind });
  if (!sent) return;
  loungeEnergy = Math.max(0, loungeEnergy - spec.cost);
  soundFX.playPowerCast();
  showToast(
    t("powerSentToast", { power: t(spec.labelKey), name: targetRunner.name }),
    2000,
  );
  renderSpectatorLoungeDock();
}

function renderRoundPodiumOverlay() {
  if (!resultsCard) return;
  resultsViewMode = "podium";
  const round = currentRoundState || { roundNumber: 1, roundLevel: selectedLevel, finishers: [] };
  const st = stations.find((s) => s.level === (round.roundLevel || 1));
  const hosting = classroomCtrl?.isHostingRoom?.();
  const finishers = Array.isArray(round.finishers) ? round.finishers : [];
  const selfStudentId = classroomCtrl?.getActiveStudent?.()?.id || null;

  const rowsHtml = finishers.length
    ? finishers
        .map((f) => {
          const isMe = selfStudentId && f.studentId === selfStudentId;
          const starsStr = "★".repeat(Math.max(0, Math.min(3, f.stars || 0)));
          return `
            <tr class="${isMe ? "is-self" : ""}">
              <td class="tabular-nums"><strong>#${f.rank}</strong></td>
              <td>
                <span class="cr-dot" style="background:${escapeHtml(f.color || "#3b82f6")}"></span>
                <span>${escapeHtml(f.name)}${isMe ? escapeHtml(t("clYouSuffix")) : ""}</span>
              </td>
              <td class="tabular-nums">${formatRunTimer(f.elapsedSec)}</td>
              <td>${starsStr || "—"}</td>
              <td class="tabular-nums">+${f.loungeBonus || 0}</td>
            </tr>
          `;
        })
        .join("")
    : `<tr><td colspan="5" class="cr-empty-row">${escapeHtml(t("roundPodiumEmpty"))}</td></tr>`;

  resultsCard.innerHTML = `
    <div class="cl-eyebrow">${escapeHtml(t("roundEndedEyebrow", { num: round.roundNumber || 1 }))}</div>
    <h2 class="gr-summary-title">${escapeHtml(t("roundEndedTitle"))}</h2>
    <p class="gr-summary-sub">
      ${escapeHtml(t("roundEndedSub", { level: round.roundLevel || 1, title: st?.title || "", count: finishers.length }))}
    </p>

    <div class="round-podium-wrap">
      <table class="cl-table">
        <thead>
          <tr>
            <th>${escapeHtml(t("roundPodiumColRank"))}</th>
            <th>${escapeHtml(t("roundPodiumColRunner"))}</th>
            <th>${escapeHtml(t("roundPodiumColTime"))}</th>
            <th>${escapeHtml(t("roundPodiumColStars"))}</th>
            <th>${escapeHtml(t("roundPodiumColBonus"))}</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>

    <div class="gr-footer-actions">
      ${
        hosting
          ? `
            <button type="button" class="start-run-btn" data-podium-host-start>${escapeHtml(t("roundStartAgainHost"))}</button>
            <button type="button" class="cl-btn cl-btn-secondary cl-btn-lg" data-podium-host-lobby>${escapeHtml(t("roundReturnLobbyHost"))}</button>
          `
          : `<p class="gr-summary-sub">${escapeHtml(t("roundWaitingNext"))}</p>`
      }
      ${
        lastResultsSummary
          ? `<button type="button" class="cl-btn cl-btn-ghost cl-btn-lg" data-podium-own-review>${escapeHtml(t("specOwnSummary"))}</button>`
          : ""
      }
    </div>
  `;
}

function tickSynchronizedRoundClock() {
  if (!classroomCtrl?.isInClassroom?.() || !currentRoundState) {
    if (hudRoundTimer) hudRoundTimer.hidden = true;
    return;
  }
  const now = getSyncedNowMs();
  const round = currentRoundState;

  if (round.phase === "countdown" && round.countdownEndsAt) {
    const remMs = round.countdownEndsAt - now;
    const remSec = Math.ceil(remMs / 1000);
    if (countdownNumber) {
      if (remSec <= 0) {
        countdownNumber.textContent = t("countdownGo");
        countdownNumber.classList.add("is-go");
      } else {
        countdownNumber.textContent = String(remSec);
        countdownNumber.classList.remove("is-go");
      }
    }
    if (remSec < lastCountdownBeepSec && remSec >= 0) {
      lastCountdownBeepSec = remSec;
      soundFX.playCountdownTick(remSec <= 0);
    }
    if (hudRoundTimer) hudRoundTimer.hidden = true;
    return;
  }

  if (round.phase === "running" && round.roundEndsAt) {
    const remSec = Math.max(0, (round.roundEndsAt - now) / 1000);
    const formatted = formatRoundClock(remSec);
    if (hudRoundTimer) {
      hudRoundTimer.textContent = `${t("roundClockPrefix")} ${formatted}`;
      hudRoundTimer.classList.toggle("is-urgent", remSec <= 30);
      hudRoundTimer.hidden = false;
    }
    const specClock = spectatorTopBar?.querySelector("[data-spec-round-clock]");
    if (specClock) {
      specClock.textContent = formatted;
      specClock.classList.toggle("is-urgent", remSec <= 30);
    }
    const hostClock = hostRoundBar?.querySelector("[data-host-bar-clock]");
    if (hostClock) hostClock.textContent = formatted;
    if (uiState === "spectating") {
      renderSpectatorTopBar();
    }
    return;
  }

  if (hudRoundTimer) hudRoundTimer.hidden = true;
}

function ensureRoundClockInterval() {
  if (roundClockInterval) return;
  roundClockInterval = setInterval(tickSynchronizedRoundClock, 250);
}

function applyClassroomRoundState(round, serverNow = Date.now(), room = null) {
  if (typeof serverNow === "number" && Number.isFinite(serverNow)) {
    serverClockOffsetMs = serverNow - Date.now();
  }
  if (room) {
    latestSessionInfo = { ...latestSessionInfo, room };
  }
  if (!round || !classroomCtrl?.isInClassroom?.()) {
    serverClockOffsetMs = 0; // Wave 2: reset stale clock skew when leaving classroom
    currentRoundState = null;
    if (hudRoundTimer) hudRoundTimer.hidden = true;
    syncHostRoundBar();
    return;
  }

  const prevPhase = currentRoundState?.phase || null;
  const prevRoundNum = currentRoundState?.roundNumber || 0;
  currentRoundState = round;
  ensureRoundClockInterval();

  const hostingOnly = classroomCtrl.isHostingRoom() && !classroomCtrl.isJoinedPlayer();
  const targetLvl = Math.max(1, Math.min(stations.length || 7, round.roundLevel || 1));

  if (round.phase === "lobby") {
    activeStartedRoundNumber = 0;
    finishedCurrentRoundNumber = 0;
    myRoundFinishRank = null;
    persistEarlyFinisherState(null, 0, null);
    if (selectedLevel !== targetLvl) {
      selectedLevel = targetLvl;
      engine.loadLevel(targetLvl);
    } else if (prevPhase !== "lobby") {
      engine.loadLevel(targetLvl);
    }
    if (!avatarDialog?.open && !classroomDialog?.open && uiState !== "lobby_wait") {
      setUiState("lobby_wait");
    } else if (uiState === "lobby_wait") {
      renderLobbyWaitOverlay();
    }
    syncHostRoundBar();
    return;
  }

  if (round.phase === "countdown") {
    if (prevRoundNum !== round.roundNumber) {
      finishedCurrentRoundNumber = 0;
      myRoundFinishRank = null;
      persistEarlyFinisherState(null, 0, null);
      loungeEnergy = 35;
      loungeBonusPts = 0;
      loungeFeedback = null;
    }
    lastCountdownBeepSec = 99;
    selectedLevel = targetLvl;
    engine.loadLevel(targetLvl);
    const st = stations.find((s) => s.level === targetLvl);
    if (countdownSub) {
      countdownSub.textContent = t("countdownSub", {
        num: round.roundNumber || 1,
        level: targetLvl,
        title: st?.title || "",
      });
    }
    if (classroomDialog?.open) classroomDialog.close();
    if (avatarDialog?.open) avatarDialog.close();
    setUiState("countdown");
    tickSynchronizedRoundClock();
    return;
  }

  if (round.phase === "running") {
    if (hostingOnly) {
      if (selectedLevel !== targetLvl || prevPhase !== "running") {
        selectedLevel = targetLvl;
        engine.loadLevel(targetLvl);
      }
      if (uiState !== "spectating") {
        loungeExpanded = false; // Collapse Blitz Lounge by default for teacher host
        setUiState("spectating");
      } else {
        renderSpectatorTopBar();
      }
      syncHostRoundBar();
      tickSynchronizedRoundClock();
      return;
    }

    if (room?.code && finishedCurrentRoundNumber !== round.roundNumber) {
      const savedFin = readEarlyFinisherState(room.code, round.roundNumber);
      if (savedFin) {
        finishedCurrentRoundNumber = Number(savedFin.roundNumber) || 0;
        myRoundFinishRank = savedFin.rank ?? myRoundFinishRank;
      }
    }

    if (finishedCurrentRoundNumber === round.roundNumber) {
      if (uiState !== "spectating") {
        setUiState("spectating");
      } else {
        renderSpectatorTopBar();
      }
      syncHostRoundBar();
      tickSynchronizedRoundClock();
      return;
    }

    if (activeStartedRoundNumber !== round.roundNumber) {
      activeStartedRoundNumber = round.roundNumber;
      if (classroomDialog?.open) classroomDialog.close();
      if (avatarDialog?.open) avatarDialog.close();
      startCourseRun(targetLvl, { useWorldTheme: false });
    }
    syncHostRoundBar();
    tickSynchronizedRoundClock();
    return;
  }

  if (round.phase === "ended") {
    if (uiState !== "gameover" || resultsViewMode !== "podium") {
      setUiState("gameover");
    }
    renderRoundPodiumOverlay();
    syncHostRoundBar();
  }
}

// ---------------- Question Gate & Mastery Trial Modal ----------------

function renderQuestionCard() {
  if (!activeQuestion || !questionCard) return;
  const { gateIndex, station, task, checked, showHint, selectedTileIndices, isMasteryTrial } = activeQuestion;

  const promptHtml = escapeHtml(task.promptDe).replace(
    "___",
    `<span class="gr-blank">${
      checked?.correct ? escapeHtml(checked.correctAnswerDisplay) : "____"
    }</span>`,
  );

  let interactionHtml = "";
  if (task.kind === "choice") {
    const chosenVal = activeQuestion.lastSubmitted ?? answersByTask[task.id];
    const optsHtml = task.options
      .map((opt, idx) => {
        let stateCls = "";
        if (checked) {
          if (opt === checked.correctAnswerDisplay && (!isMasteryTrial || checked.correct)) {
            stateCls = "is-correct";
          } else if (opt === chosenVal && !checked.correct) {
            stateCls = "is-wrong";
          }
        }
        return `
          <button
            type="button"
            class="gr-option-btn ${stateCls}"
            data-q-option="${escapeHtml(opt)}"
            ${checked ? "disabled" : ""}
          >
            <span class="gr-option-key">${idx + 1}</span>
            <span>${escapeHtml(opt)}</span>
          </button>
        `;
      })
      .join("");
    interactionHtml = `<div class="gr-options-grid">${optsHtml}</div>`;
  } else if (task.kind === "error_spotting" && Array.isArray(task.tokens)) {
    const chosenIdx = Number(activeQuestion.lastSubmitted);
    const tokensHtml = task.tokens
      .map((tok, idx) => {
        let cls = "";
        if (checked) {
          if (idx === Number(task.errorIndex) && (!isMasteryTrial || checked.correct)) cls = "is-correct";
          else if (idx === chosenIdx && !checked.correct) cls = "is-wrong";
        }
        return `
          <button
            type="button"
            class="gr-error-token-btn ${cls}"
            data-q-error-token="${idx}"
            ${checked ? "disabled" : ""}
          >${escapeHtml(tok)}</button>
        `;
      })
      .join("");
    interactionHtml = `<div class="gr-error-tokens" role="group">${tokensHtml}</div>`;
  } else if (task.kind === "morph_cloze" || task.kind === "sentence_transform") {
    const sourceHtml =
      task.kind === "sentence_transform" && task.sourceSentence
        ? `<div class="gr-transform-source">${escapeHtml(task.sourceSentence)}</div>`
        : "";
    const curVal = activeQuestion.textDraft ?? "";
    interactionHtml = `
      ${sourceHtml}
      <form class="gr-cloze-form" data-q-cloze-form autocomplete="off">
        <div class="gr-cloze-input-row">
          <input
            type="text"
            class="gr-cloze-input"
            data-q-cloze-input
            value="${escapeHtml(curVal)}"
            placeholder="${escapeHtml(task.kind === "sentence_transform" ? (task.targetHintDe || "Satz umformen…") : "Antwort eingeben…")}"
            autocapitalize="off"
            autocorrect="off"
            spellcheck="false"
            ${checked ? "disabled" : ""}
          />
          <button type="submit" class="cl-btn cl-btn-primary" ${checked ? "disabled" : ""}>
            ${escapeHtml(t("checkSentenceBtn"))}
          </button>
        </div>
        ${!checked ? renderUmlautQuickBarHtml(task.quickChars) : ""}
      </form>
    `;
  } else {
    const selectedWords = selectedTileIndices.map((i) => task.tiles[i]);
    const builtHtml = selectedWords.length
      ? selectedWords
          .map(
            (word, orderIdx) => `
              <button
                type="button"
                class="gr-tile-btn is-placed"
                data-q-remove-pos="${orderIdx}"
                ${checked ? "disabled" : ""}
              >
                ${escapeHtml(word)}
              </button>
            `,
          )
          .join("")
      : `<span class="gr-tray-placeholder">${escapeHtml(t("wordOrderPlaceholder"))}</span>`;

    const bankHtml = task.tiles
      .map((word, idx) => {
        const used = selectedTileIndices.includes(idx);
        return `
          <button
            type="button"
            class="gr-tile-btn ${used ? "is-used" : ""}"
            data-q-pick-tile="${idx}"
            ${used || checked ? "disabled" : ""}
          >
            ${escapeHtml(word)}
          </button>
        `;
      })
      .join("");

    interactionHtml = `
      <div class="gr-tray">${builtHtml}</div>
      <div class="gr-bank">${bankHtml}</div>
      ${
        !checked
          ? `
        <div class="gr-word-actions">
          <button type="button" class="cl-btn cl-btn-secondary" data-q-clear ${
            selectedWords.length ? "" : "disabled"
          }>${escapeHtml(t("clearBtn"))}</button>
          <button type="button" class="cl-btn cl-btn-primary" data-q-check-tiles ${
            selectedWords.length === task.tiles.length ? "" : "disabled"
          }>${escapeHtml(t("checkSentenceBtn"))}</button>
        </div>
      `
          : ""
      }
    `;
  }

  let feedbackHtml = "";
  if (checked) {
    const explanationText = pickLang(checked.explanationDe || checked.explanation, checked.explanation);
    if (isMasteryTrial) {
      if (checked.correct) {
        const remAfter = unmasteredGateIndices.length;
        const btnText = remAfter > 0 ? t("masteryNextBtn") : t("masteryUnlockFinish");
        feedbackHtml = `
          <div class="gr-feedback is-pass">
            <div class="gr-feedback-head">${escapeHtml(t("correctMasteryHead"))}</div>
            <div class="gr-feedback-body">${escapeHtml(explanationText)}</div>
          </div>
          <button type="button" class="cl-btn cl-btn-primary cl-btn-lg" data-q-smash>
            ${escapeHtml(btnText)}
          </button>
        `;
      } else {
        feedbackHtml = `
          <div class="gr-feedback is-fail">
            <div class="gr-feedback-head">${escapeHtml(t("masteryWrongRetry"))}</div>
            <div class="gr-feedback-body">${escapeHtml(explanationText)}</div>
          </div>
          <button type="button" class="cl-btn cl-btn-primary cl-btn-lg" data-q-mastery-retry>
            ${escapeHtml(t("tryAgainBtn"))}
          </button>
        `;
      }
    } else {
      const headText = checked.correct
        ? t("correctGateHead", { streak: Math.max(1, comboStreak) })
        : t("solutionPrefix", { answer: checked.correctAnswerDisplay });
      const extraWrongNote = !checked.correct
        ? `<div class="gr-feedback-body"><strong>${escapeHtml(t("wrongGateQueuedNote"))}</strong></div>`
        : "";
      feedbackHtml = `
        <div class="gr-feedback ${checked.correct ? "is-pass" : "is-fail"}">
          <div class="gr-feedback-head">${escapeHtml(headText)}</div>
          <div class="gr-feedback-body">${escapeHtml(explanationText)}</div>
          ${extraWrongNote}
        </div>
        <button type="button" class="cl-btn cl-btn-primary cl-btn-lg" data-q-smash>
          ${escapeHtml(t("smashKeepRunning"))}
        </button>
      `;
    }
  }

  const totalGates = gateCorrectness.length || 10;
  const tagText = isMasteryTrial
    ? t("masteryTrialTag", {
        idx: 1,
        total: Math.max(1, unmasteredGateIndices.length + (checked?.correct ? 1 : 0)),
      })
    : t("questionGateTag", {
        idx: gateIndex + 1,
        total: totalGates,
        level: station.level,
      });

  const hintText = pickLang(task.promptHintDe || task.promptHint, task.promptHint);
  const ttsAvailable = isSpeechTtsAvailable();
  const micAvailable = Boolean(getSpeechRecognitionCtor()) && !checked && (task.kind === "choice" || task.kind === "morph_cloze" || task.kind === "sentence_transform");
  const kasusCue = detectKasusCue(task, station);
  const kasusBadgeHtml = kasusCue
    ? `<span class="gr-kasus-badge is-${kasusCue.key}">${escapeHtml(kasusCue.label)}</span>`
    : "";
  const ttsRowHtml =
    ttsAvailable || micAvailable
      ? `
      <div class="gr-tts-row">
        ${
          ttsAvailable
            ? `<button type="button" class="gr-tts-btn" data-q-tts="0.8" aria-label="Langsam vorlesen (0,8×)">🔊 0.8×</button>
               <button type="button" class="gr-tts-btn" data-q-tts="1.0" aria-label="Normal vorlesen (1,0×)">🔊 1.0×</button>`
            : ""
        }
        ${
          micAvailable
            ? `<button type="button" class="gr-mic-btn" data-q-mic aria-label="Antwort sprechen">🎤 Sprechen</button>`
            : ""
        }
      </div>
    `
      : "";

  questionCard.innerHTML = `
    <div class="gr-header">
      <div>
        <div class="gr-level-tag ${isMasteryTrial ? "mastery-tag" : ""}">${escapeHtml(tagText)}${kasusBadgeHtml}</div>
        <h2 class="gr-title">${escapeHtml(station.title)}</h2>
        <p class="gr-topic">${escapeHtml(pickLang(station.topicDe, station.topicEn))}</p>
        ${isMasteryTrial ? `<p class="mastery-note">${escapeHtml(t("masteryTrialNote"))}</p>` : ""}
      </div>
    </div>

    <div class="gr-prompt-card">
      <div class="gr-prompt-de">${promptHtml}</div>
      ${ttsRowHtml}
      <div class="gr-hint-row">
        <button type="button" class="cl-link-btn" data-q-hint>
          ${escapeHtml(showHint ? t("grammarTipHide") : t("grammarTipShow"))}
        </button>
        ${showHint ? `<span class="gr-hint-text">${escapeHtml(hintText)}</span>` : ""}
      </div>
    </div>

    ${interactionHtml}
    ${feedbackHtml}
  `;
}

function openQuestionGate(gate) {
  const station = stations.find((s) => s.level === selectedLevel);
  const task = station?.tasks?.[gate.index] || station?.tasks?.find((tItem) => tItem.id === gate.taskId);
  if (!station || !task) {
    engine.unlockGate(gate.index);
    return;
  }
  activeQuestion = {
    gateIndex: gate.index,
    station,
    task,
    checked: null,
    lastSubmitted: null,
    showHint: false,
    selectedTileIndices: [],
    isMasteryTrial: false,
  };
  renderQuestionCard();
  setUiState("question");
}

function openNextMasteryTrialQuestion() {
  if (!unmasteredGateIndices.length) {
    activeQuestion = null;
    if (pendingFinishSummary) {
      const s = pendingFinishSummary;
      pendingFinishSummary = null;
      void handleFinishComplete(s);
    } else {
      setUiState("playing");
    }
    return;
  }
  const nextGateIdx = unmasteredGateIndices[0];
  const course = engine.getCurrentCourse();
  const gate = course?.gates?.[nextGateIdx];
  const station = stations.find((s) => s.level === selectedLevel);
  const task =
    station?.tasks?.[nextGateIdx] ||
    (gate ? station?.tasks?.find((tItem) => tItem.id === gate.taskId) : null);

  if (!station || !task) {
    unmasteredGateIndices.shift();
    engine.setMasteryPendingCount(unmasteredGateIndices.length);
    openNextMasteryTrialQuestion();
    return;
  }

  activeQuestion = {
    gateIndex: nextGateIdx,
    station,
    task,
    checked: null,
    lastSubmitted: null,
    showHint: false,
    selectedTileIndices: [],
    isMasteryTrial: true,
  };
  renderQuestionCard();
  setUiState("question");
}

async function submitGateAnswer(answerVal) {
  if (!activeQuestion || activeQuestion.checked || activeQuestion.submitting) return;
  const reqQuestion = activeQuestion;
  const { gateIndex, station, task, isMasteryTrial } = reqQuestion;
  reqQuestion.submitting = true;
  reqQuestion.lastSubmitted = answerVal;

  let res = null;
  try {
    res = await classroomCtrl.checkSingleTask(station.id, task.id, answerVal);
  } finally {
    reqQuestion.submitting = false;
  }
  if (!res?.ok || activeQuestion !== reqQuestion) return;

  reqQuestion.checked = res;

  if (isMasteryTrial) {
    if (res.correct) {
      // Preserve first-attempt answersByTask[task.id] so server grading reflects real accuracy.
      gateCorrectness[gateIndex] = true;
      unmasteredGateIndices = unmasteredGateIndices.filter((idx) => idx !== gateIndex);
      engine.setMasteryPendingCount(unmasteredGateIndices.length);
      soundFX.playCorrect();
    } else {
      soundFX.playWrong();
    }
    syncGatePips();
    renderQuestionCard();
    return;
  }

  answersByTask[task.id] = answerVal;
  gateCorrectness[gateIndex] = Boolean(res.correct);

  if (res.correct) {
    recordLeitnerOutcome(task.id, task.promptDe, res.correctAnswerDisplay, true);
    comboStreak += 1;
    maxComboStreak = Math.max(maxComboStreak, comboStreak);
    if (comboStreak >= 2) {
      engine.triggerComboSurge(2.5);
      showToast(t("toastComboBoost", { streak: comboStreak }), 1900);
    }
    soundFX.playCorrect();
  } else {
    comboStreak = 0;
    if (!unmasteredGateIndices.includes(gateIndex)) {
      unmasteredGateIndices.push(gateIndex);
    }
    engine.setMasteryPendingCount(unmasteredGateIndices.length);
    const chosenDisplay = Array.isArray(answerVal) ? answerVal.join(" ") : String(answerVal ?? "");
    recordLeitnerOutcome(task.id, task.promptDe, res.correctAnswerDisplay, false);
    mistakeHistory.push({
      gateIndex,
      taskId: task.id,
      promptDe: task.promptDe,
      chosenDisplay,
      correctDisplay: res.correctAnswerDisplay || "",
      explanationDe: res.explanationDe || res.explanation || "",
      explanationEn: res.explanation || res.explanationDe || "",
    });
    showToast(t("toastWrongGateMark"), 2400);
    soundFX.playWrong();
  }

  syncGatePips();
  syncComboPill();
  renderQuestionCard();
}

function smashActiveGateAndResume() {
  if (!activeQuestion || !activeQuestion.checked) return;
  stopGermanSpeech();
  if (activeQuestion.isMasteryTrial) {
    if (!activeQuestion.checked.correct) {
      activeQuestion.checked = null;
      activeQuestion.lastSubmitted = null;
      activeQuestion.selectedTileIndices = [];
      activeQuestion.textDraft = "";
      renderQuestionCard();
      return;
    }
    openNextMasteryTrialQuestion();
    return;
  }
  const gateIdx = activeQuestion.gateIndex;
  activeQuestion = null;
  engine.unlockGate(gateIdx);
  setUiState("playing");
}

// ---------------- Math Stamina Refill & 10s TNT Defusal Modal ----------------

function updateTntTimerDom() {
  if (activeMathMode !== "tnt" || !mathCard) return;
  const totalSec = Math.max(5, Number(activeTntCrate?.countdownSec) || 10);
  const pct = Math.max(0, Math.min(100, (tntRemainingSec / totalSec) * 100));
  const txtEl = mathCard.querySelector("#tnt-timer-text");
  const fillEl = mathCard.querySelector("#tnt-timer-fill");
  const urgent = tntRemainingSec <= 3.5;
  mathCard.classList.toggle("is-urgent", urgent);
  if (txtEl) {
    txtEl.textContent = t("tntCountdownLabel", { sec: tntRemainingSec.toFixed(1) });
    txtEl.classList.toggle("is-urgent", urgent);
  }
  if (fillEl) {
    fillEl.style.width = `${pct.toFixed(1)}%`;
    fillEl.classList.toggle("is-urgent", urgent);
  }
}

function renderMathCard() {
  if (!activeMathQuestion || !mathCard) return;
  const { question, chosen, correct, timedOut } = activeMathQuestion;
  const isTnt = activeMathMode === "tnt";
  const mathHint = pickLang(question.hintDe || question.hint, question.hint);

  const optsHtml = question.options
    .map((val, idx) => {
      let cls = "";
      if (correct !== null) {
        if (val === question.correctAnswer) cls = "is-correct";
        else if (val === chosen && !correct) cls = "is-wrong";
      }
      return `
        <button
          type="button"
          class="gr-option-btn ${cls}"
          data-math-option="${val}"
          ${correct !== null ? "disabled" : ""}
        >
          <span class="gr-option-key">${idx + 1}</span>
          <span>${val}</span>
        </button>
      `;
    })
    .join("");

  let feedbackHtml = "";
  if (isTnt) {
    if (correct === true) {
      feedbackHtml = `
        <div class="gr-feedback is-pass">
          <div class="gr-feedback-head">${escapeHtml(t("tntDefusedHead", { bonus: 200 }))}</div>
          <div class="gr-feedback-body">${escapeHtml(question.prompt)} → <strong>${question.correctAnswer}</strong></div>
        </div>
        <button type="button" class="cl-btn cl-btn-primary cl-btn-lg" data-math-resume>
          ${escapeHtml(t("mathResumeBtn"))}
        </button>
      `;
    } else if (correct === false) {
      feedbackHtml = `
        <div class="gr-feedback is-fail">
          <div class="gr-feedback-head">${escapeHtml(timedOut ? t("tntBoomHead") : t("mathFailHead", { hint: mathHint }))}</div>
          <div class="gr-feedback-body">${escapeHtml(t("tntBoomSub", { answer: question.correctAnswer }))}</div>
        </div>
        <button type="button" class="cl-btn cl-btn-primary cl-btn-lg" data-math-resume>
          ${escapeHtml(t("tntBoomBtn"))}
        </button>
      `;
    }
  } else {
    feedbackHtml =
      correct === true
        ? `
          <div class="gr-feedback is-pass">
            <div class="gr-feedback-head">${escapeHtml(t("mathPassHead"))}</div>
            <div class="gr-feedback-body">${escapeHtml(question.prompt)} → <strong>${question.correctAnswer}</strong></div>
          </div>
          <button type="button" class="cl-btn cl-btn-primary cl-btn-lg" data-math-resume>
            ${escapeHtml(t("mathResumeBtn"))}
          </button>
        `
        : correct === false
          ? `
            <div class="gr-feedback is-fail">
              <div class="gr-feedback-head">${escapeHtml(t("mathFailHead", { hint: mathHint }))}</div>
              <div class="gr-feedback-body">${escapeHtml(t("mathAnswerLine", { answer: question.correctAnswer }))}</div>
            </div>
            <div class="gr-footer-actions">
              <button type="button" class="cl-btn cl-btn-primary" data-math-new>${escapeHtml(t("mathTryAnother"))}</button>
              <button type="button" class="cl-btn cl-btn-secondary" data-math-cancel>${escapeHtml(t("backToRun"))}</button>
            </div>
          `
          : `
            <div class="gr-footer-actions">
              <button type="button" class="cl-btn cl-btn-ghost" data-math-cancel>${escapeHtml(t("cancelEsc"))}</button>
            </div>
          `;
  }

  const totalSec = Math.max(5, Number(activeTntCrate?.countdownSec) || 10);
  const pct = Math.max(0, Math.min(100, (tntRemainingSec / totalSec) * 100));
  const urgent = tntRemainingSec <= 3.5;

  mathOverlay?.classList.toggle("is-tnt-overlay", isTnt);
  mathCard.classList.toggle("tnt-card", isTnt);
  mathCard.classList.toggle("is-urgent", isTnt && urgent);
  mathCard.innerHTML = `
    <div class="gr-header">
      <div>
        <div class="gr-level-tag ${isTnt ? "is-tnt" : ""}">${escapeHtml(isTnt ? t("tntTag") : t("mathTag"))}</div>
        <h2 class="gr-title">${escapeHtml(isTnt ? t("tntTitle") : t("mathTitle"))}</h2>
        <p class="gr-topic">${escapeHtml(isTnt ? t("tntSub") : t("mathSub"))}</p>
      </div>
    </div>

    ${
      isTnt
        ? `
      <div class="tnt-timer-wrap">
        <div class="tnt-timer-bar">
          <div id="tnt-timer-fill" class="tnt-timer-fill ${urgent ? "is-urgent" : ""}" style="width: ${pct.toFixed(1)}%"></div>
        </div>
        <span id="tnt-timer-text" class="tnt-timer-text tabular-nums ${urgent ? "is-urgent" : ""}">${escapeHtml(
            t("tntCountdownLabel", { sec: tntRemainingSec.toFixed(1) }),
          )}</span>
      </div>
    `
        : ""
    }

    <div class="gr-prompt-card math-prompt-card">
      <div class="math-prompt-text">${escapeHtml(question.prompt)}</div>
    </div>

    <div class="gr-options-grid math-options-grid">${optsHtml}</div>
    ${feedbackHtml}
  `;
}

function openMathRefillQuiz() {
  if (uiState !== "playing") return;
  clearTntTimer();
  activeMathMode = "stamina";
  activeTntCrate = null;
  activeMathQuestion = {
    question: generateMathQuizQuestion(selectedLevel),
    chosen: null,
    correct: null,
    timedOut: false,
  };
  renderMathCard();
  setUiState("math");
}

function handleTntTimeout() {
  if (!activeMathQuestion || activeMathMode !== "tnt") return;
  clearTntTimer();
  comboStreak = 0;
  syncComboPill();
  const crateId = activeTntCrate?.id;
  closeMathAndResume();
  if (crateId) {
    engine.triggerTntBlastLaunch(crateId, 1.4);
  }
  showToast(t("tntBoomFlightToast"), 2500);
}

function openTntCrateQuiz(crate) {
  if (uiState !== "playing" || !crate) return;
  clearTntTimer();
  activeMathMode = "tnt";
  activeTntCrate = crate;
  const totalSec = Math.max(5, Number(crate.countdownSec) || 10);
  tntRemainingSec = totalSec;
  tntDeadlineMs = performance.now() + totalSec * 1000;
  lastTntBeepSec = Math.ceil(totalSec);
  activeMathQuestion = {
    question: generateMathQuizQuestion(selectedLevel),
    chosen: null,
    correct: null,
    timedOut: false,
  };
  renderMathCard();
  setUiState("math");

  tntTimerId = setInterval(() => {
    if (uiState !== "math" || activeMathMode !== "tnt" || !activeMathQuestion || activeMathQuestion.correct !== null) {
      clearTntTimer();
      return;
    }
    tntRemainingSec = Math.max(0, (tntDeadlineMs - performance.now()) / 1000);
    updateTntTimerDom();
    const nextSecInt = Math.ceil(tntRemainingSec);
    if (tntRemainingSec > 0 && nextSecInt < lastTntBeepSec) {
      lastTntBeepSec = nextSecInt;
      if (nextSecInt <= 5) {
        soundFX.playTntTick(nextSecInt <= 3);
      }
    }
    if (tntRemainingSec <= 0) {
      handleTntTimeout();
    }
  }, 50);
}

function submitMathAnswer(val) {
  if (!activeMathQuestion || activeMathQuestion.correct !== null) return;
  const num = Number(val);
  const isRight = checkMathQuizAnswer(activeMathQuestion.question, num);
  activeMathQuestion.chosen = num;
  activeMathQuestion.correct = isRight;

  if (activeMathMode === "tnt") {
    clearTntTimer();
    const crateId = activeTntCrate?.id;
    if (isRight) {
      comboStreak += 1;
      maxComboStreak = Math.max(maxComboStreak, comboStreak);
      syncComboPill();
      closeMathAndResume();
      if (crateId) {
        engine.defuseTntCrate(crateId);
      }
      if (comboStreak >= 2) {
        engine.triggerComboSurge(2.5);
      }
      showToast(t("toastTntDefused"), 2200);
    } else {
      comboStreak = 0;
      syncComboPill();
      closeMathAndResume();
      if (crateId) {
        engine.triggerTntBlastLaunch(crateId, 1.4);
      }
      showToast(t("tntBoomFlightToast"), 2500);
    }
    return;
  }

  if (isRight) {
    soundFX.playStaminaRefill();
    engine.refillStaminaFromMath(6);
    renderMathCard();
    if (mathResumeTimer) clearTimeout(mathResumeTimer);
    mathResumeTimer = setTimeout(() => {
      if (uiState === "math") closeMathAndResume();
    }, 850);
  } else {
    soundFX.playWrong();
    renderMathCard();
  }
}

function closeMathAndResume() {
  clearTntTimer();
  if (mathResumeTimer) {
    clearTimeout(mathResumeTimer);
    mathResumeTimer = null;
  }
  activeMathQuestion = null;
  activeTntCrate = null;
  activeMathMode = "stamina";
  if (uiState === "math") {
    setUiState("playing");
  }
}

// ---------------- Results Overlay & Mistake Review ----------------

function renderResultsOverlay() {
  if (!lastResultsSummary || !resultsCard) return;
  const {
    runSummary,
    passed,
    stars,
    correctCount,
    totalTasks,
    nextStation,
    station,
    tntDefusedCount,
    vocabCollectedCount,
    isDebugRun,
    newBestTime,
    nextWorldTarget,
    worldName,
    worldLevelName,
  } = lastResultsSummary;
  const starsStr = stars > 0 ? "★".repeat(stars) + "☆".repeat(3 - stars) : "☆☆☆";

  const reviewHtml = mistakeHistory.length
    ? `
      <div class="mistake-review">
        <div class="mistake-review-title">${escapeHtml(t("mistakeReviewTitle", { count: mistakeHistory.length }))}</div>
        <div class="mistake-review-list">
          ${mistakeHistory
            .map((m) => {
              const exp = pickLang(m.explanationDe, m.explanationEn);
              return `
                <div class="mistake-item">
                  <div class="mistake-item-prompt">#${m.gateIndex + 1} · ${escapeHtml(m.promptDe)}</div>
                  <div class="mistake-item-answers">
                    <span class="mistake-wrong">${escapeHtml(t("yourAnswerLabel"))} ${escapeHtml(m.chosenDisplay)}</span>
                    <span class="mistake-right">${escapeHtml(t("correctAnswerLabel"))} ${escapeHtml(m.correctDisplay)}</span>
                  </div>
                  ${exp ? `<div class="mistake-item-exp">${escapeHtml(exp)}</div>` : ""}
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
    `
    : `<div class="mistake-perfect-banner">${escapeHtml(t("mistakeReviewPerfect", { total: totalTasks }))}</div>`;

  const eyebrowText = worldName && worldLevelName
    ? `${worldName} · ${worldLevelName} · ${station.title}`
    : `${t("levelWord", { level: station.level })} · ${station.title}`;

  resultsCard.innerHTML = `
    <div class="cl-eyebrow">${escapeHtml(eyebrowText)}</div>
    <div class="gr-stars ${passed ? "" : "is-retry"}">${starsStr}</div>
    ${isDebugRun ? `<div class="results-debug-note">${escapeHtml(t("debugBestTimeIgnored"))}</div>` : ""}
    <h2 class="gr-summary-title">
      ${escapeHtml(
        passed
          ? nextWorldTarget || nextStation
            ? t("courseClearTitle", { next: nextWorldTarget ? nextWorldTarget.levelIndex : nextStation.level })
            : t("allCoursesDoneTitle")
          : t("scoreLowTitle"),
      )}
    </h2>
    <p class="gr-summary-sub">
      ${escapeHtml(
        passed
          ? `${t("crossCrownSub", { correct: correctCount, total: totalTasks })}${newBestTime ? ` · ${t("worldNewBestTimeBadge")}` : ""}`
          : t("scoreLowSub", {
              correct: correctCount,
              total: totalTasks,
              need: station.passingScore,
              next: station.level + 1,
            }),
      )}
    </p>

    <div class="results-stats-grid">
      <div class="result-stat-box">
        <div class="result-stat-val">${formatRunTimer(runSummary.elapsedSec)}</div>
        <div class="result-stat-label">${escapeHtml(t("clearTimeLabel"))}</div>
      </div>
      <div class="result-stat-box">
        <div class="result-stat-val">${correctCount}/${totalTasks}</div>
        <div class="result-stat-label">${escapeHtml(t("grammarGatesLabel"))}</div>
      </div>
      <div class="result-stat-box">
        <div class="result-stat-val">&#9733; ${runSummary.starsCollected}/${runSummary.totalStars}</div>
        <div class="result-stat-label">${escapeHtml(t("courseStarsLabel"))}</div>
      </div>
      <div class="result-stat-box">
        <div class="result-stat-val">${Math.max(0, maxComboStreak)}</div>
        <div class="result-stat-label">${escapeHtml(t("streakStatLabel"))}</div>
      </div>
      <div class="result-stat-box">
        <div class="result-stat-val">${tntDefusedCount}</div>
        <div class="result-stat-label">${escapeHtml(t("tntStatLabel"))}</div>
      </div>
      <div class="result-stat-box">
        <div class="result-stat-val">${vocabCollectedCount}</div>
        <div class="result-stat-label">${escapeHtml(t("vocabStatLabel"))}</div>
      </div>
    </div>

    ${reviewHtml}

    <div class="gr-footer-actions">
      ${
        resultsViewMode === "own_mid_round" && currentRoundState?.phase === "running"
          ? `<button type="button" class="start-run-btn" data-res-back-spec>${escapeHtml(t("specBackToWatch"))}</button>`
          : resultsViewMode === "own_mid_round" && currentRoundState?.phase === "ended"
            ? `<button type="button" class="start-run-btn" data-res-back-podium>${escapeHtml(t("roundEndedTitle"))}</button>`
            : `
              ${
                passed && nextWorldTarget
                  ? `<button type="button" class="start-run-btn" data-start="true" data-res-next-world="${escapeHtml(nextWorldTarget.worldId)}" data-res-next-lvl="${nextWorldTarget.levelIndex}">${escapeHtml(`${t(getWorldById(nextWorldTarget.worldId).nameKey)} · ${t(getWorldLevel(nextWorldTarget.worldId, nextWorldTarget.levelIndex).nameKey)}`)}</button>`
                  : passed && nextStation
                    ? `<button type="button" class="start-run-btn" data-start="true" data-res-next="${nextStation.level}">${escapeHtml(t("nextLevelBtn", { level: nextStation.level, title: nextStation.title }))}</button>`
                    : `<button type="button" class="start-run-btn" data-start="true" data-res-retry>${escapeHtml(t("runAgainBtn", { level: station.level }))}</button>`
              }
              <button type="button" class="cl-btn cl-btn-secondary cl-btn-lg" data-res-title>
                ${escapeHtml(t("levelSelectBtn"))}
              </button>
              <button type="button" class="cl-btn cl-btn-ghost cl-btn-lg" data-res-open-tresor>
                Fehler-Tresor &amp; Drills
              </button>
            `
      }
    </div>
  `;
}

async function handleFinishComplete(runSummary) {
  const station = stations.find((s) => s.level === runSummary.level);
  if (!station) return;

  const inRunningClassRound =
    classroomCtrl?.isJoinedPlayer?.() && currentRoundState?.phase === "running";
  const isDebugRun = Boolean(debugModeActive || currentRunTaintedByDebug || runSummary?.debugSkipped);

  resultsViewMode = inRunningClassRound ? "own_mid_round" : "solo";
  resultsCard.innerHTML = `
    <div class="cl-eyebrow">${escapeHtml(t("finishReachedEyebrow"))}</div>
    <h2 class="gr-summary-title">${escapeHtml(t("checkingResultsTitle", { level: station.level }))}</h2>
  `;
  setUiState("gameover");

  const res = isDebugRun
    ? null
    : await classroomCtrl.submitCourseCompletion(station.id, answersByTask);
  const ev = res?.ok ? res.evaluation : null;
  const fallbackTotal = gateCorrectness.length || 10;
  const missedCount = new Set(mistakeHistory.map((m) => m.gateIndex)).size;
  const fallbackCorrect = Math.max(0, fallbackTotal - missedCount);
  const fallbackPassed = fallbackCorrect >= Math.ceil(fallbackTotal * 0.7);
  const fallbackStars =
    fallbackCorrect >= fallbackTotal ? 3 : fallbackCorrect >= Math.ceil(fallbackTotal * 0.8) ? 2 : fallbackPassed ? 1 : 0;
  const passed = ev ? ev.passed : isDebugRun ? true : fallbackPassed;
  const stars = ev ? ev.stars : isDebugRun ? 3 : fallbackStars;
  const correctCount = ev ? ev.correctCount : isDebugRun ? fallbackTotal : fallbackCorrect;
  const totalTasks = ev ? ev.totalTasks : fallbackTotal;
  const nextStation = stations.find((s) => s.level === station.level + 1) || null;
  const snap = engine.getSnapshot();

  const course = engine.getCurrentCourse();
  const activeWorldId = course?.worldId || selectedWorldId;
  const { world, levelCfg } = {
    world: getWorldById(activeWorldId),
    levelCfg: getWorldLevel(activeWorldId, selectedWorldLevelIndex),
  };

  let newBestTime = false;
  let nextWorldTarget = course?.worldId ? getNextWorldLevel(world.id, levelCfg.index) : null;
  if (course?.worldId) {
    const clearRes = recordWorldLevelClear(worldProgress, world.id, levelCfg.index, runSummary.elapsedSec, {
      passed,
      isDebugRun,
    });
    if (!isDebugRun && clearRes.updated) {
      worldProgress = saveWorldProgress(undefined, clearRes.progress);
      newBestTime = clearRes.newBestTime;
      if (clearRes.unlockedNext) {
        const uw = getWorldById(clearRes.unlockedNext.worldId);
        showToast(t("worldUnlockedNextToast", { world: t(uw.nameKey), lvl: clearRes.unlockedNext.levelIndex }), 3200);
      }
    }
  }

  if (passed) soundFX.playVictory();
  else soundFX.playRetry();

  renderTitleLevelGrid();

  lastResultsSummary = {
    runSummary,
    ev,
    passed,
    stars,
    correctCount,
    totalTasks,
    nextStation,
    station,
    tntDefusedCount: snap.tntDefusedCount || 0,
    vocabCollectedCount: snap.vocabCollectedCount || 0,
    isDebugRun,
    newBestTime,
    nextWorldTarget,
    worldName: course?.worldId ? t(world.nameKey) : null,
    worldLevelName: course?.worldId ? t(levelCfg.nameKey) : null,
  };

  if (inRunningClassRound && currentRoundState?.phase === "running" && !isDebugRun) {
    finishedCurrentRoundNumber = currentRoundState.roundNumber;
    const finRes = await classroomCtrl.recordRoundFinish({
      elapsedSec: runSummary.elapsedSec,
      stars,
    });
    myRoundFinishRank = finRes?.finisher?.rank || (currentRoundState.finishers?.length || 0) + 1;
    persistEarlyFinisherState(
      latestSessionInfo?.room?.code || classroomCtrl.getActiveRoom?.()?.code || "",
      finishedCurrentRoundNumber,
      myRoundFinishRank,
    );
    loungeExpanded = true;
    loungeFeedback = null;
    nextLoungeBlitzQuestion();
    showToast(t("earlyFinishToast", { rank: myRoundFinishRank }), 3400);
    setUiState("spectating");
    return;
  }

  renderResultsOverlay();
}

async function handleReachFinishCrown(runSummary) {
  if (unmasteredGateIndices.length > 0 && !debugModeActive && !runSummary?.debugSkipped) {
    pendingFinishSummary = runSummary;
    showToast(t("toastMasteryStart", { count: unmasteredGateIndices.length }), 2800);
    openNextMasteryTrialQuestion();
    return;
  }
  await handleFinishComplete(runSummary);
}

// ---------------- Engine, Classroom & Avatar Initialization ----------------

let mpClient = null;

const engine = createRunnerEngine(worldCanvas, {
  onCourseLoaded(course) {
    const worldPrefix = course?.worldId ? `${t(getWorldById(course.worldId).nameKey)} · ` : "";
    if (hudLevelLabel && course) {
      hudLevelLabel.textContent = `${worldPrefix}${t("lvlShort", { level: course.level })} · ${course.title}`;
    }
    if (pauseLevelTitle && course) {
      pauseLevelTitle.textContent = `${worldPrefix}${t("levelWord", { level: course.level })} · ${course.title}`;
    }
    if (course?.gates) {
      buildGateHudElements(course);
    }
    if (mpClient) {
      mpClient.sendProfile(engine.getLocalAppearance());
      mpClient.forcePoseSync();
    }
  },
  onHudUpdate(info) {
    if (trackFill) {
      trackFill.style.width = `${Math.round((info.progressPct || 0) * 100)}%`;
    }
    if (info.gateMarkers) {
      syncTrackMarkers(info.gateMarkers);
    }
    if (hudTimer) {
      hudTimer.textContent = formatRunTimer(info.elapsedSec);
    }
    if (hudStars) {
      hudStars.textContent = `${info.starsCollected}`;
    }
    if (debugFpsVal && typeof info.fps === "number") {
      debugFpsVal.textContent = String(info.fps);
    }
    syncSlapUi(info.slapEnabled !== false, info.slapCooldownFrac || 0);
    syncStaminaUi(info.stamina, info.staminaOvercharge, info.sprinting);
    syncBossHudBar(info.bossState);
  },
  onReachQuestionGate(gate) {
    openQuestionGate(gate);
  },
  onApproachInWorldGate(info) {
    activeWorldPrompt = info || null;
    if (worldPromptWrongTimer) {
      clearTimeout(worldPromptWrongTimer);
      worldPromptWrongTimer = null;
    }
    renderWorldPromptBanner(activeWorldPrompt);
  },
  onInWorldSwitchProgress({ done, total, word, wordSwitch }) {
    if (activeWorldPrompt && activeWorldPrompt.mode === "word_bridge") {
      activeWorldPrompt = { ...activeWorldPrompt, done, total };
      renderWorldPromptBanner(activeWorldPrompt);
    } else if (wordSwitch) {
      activeWorldPrompt = {
        mode: "word_bridge",
        gateIndex: wordSwitch.gateIndex,
        taskId: wordSwitch.taskId,
        promptDe: wordSwitch.promptDe,
        hintDe: wordSwitch.hintDe,
        done,
        total,
      };
      renderWorldPromptBanner(activeWorldPrompt);
    }
    showToast(t("sentenceBridgeStep", { done, total, word }), 1400);
  },
  onInWorldGateResult({ mode, gateIndex, taskId, correct, firstAttempt, chosen, wall, wordSwitch }) {
    const station = stations.find((s) => s.level === selectedLevel);
    const task =
      station?.tasks?.[gateIndex] || station?.tasks?.find((item) => item.id === taskId) || null;
    const hintText =
      pickLang(
        task?.promptHintDe || task?.promptHint || wall?.hintDe || wordSwitch?.hintDe,
        task?.promptHint || wall?.hintDe || wordSwitch?.hintDe,
      ) || "";

    if (correct) {
      if (gateCorrectness[gateIndex] === null) {
        gateCorrectness[gateIndex] = Boolean(firstAttempt);
      }
      if (firstAttempt) {
        answersByTask[taskId] =
          mode === "word_bridge" && wordSwitch ? [...wordSwitch.correctOrder] : chosen;
      }
      comboStreak += 1;
      maxComboStreak = Math.max(maxComboStreak, comboStreak);
      if (comboStreak >= 2) {
        engine.triggerComboSurge(2.5);
      }
      activeWorldPrompt = null;
      if (worldPromptBanner) worldPromptBanner.hidden = true;
      showToast(
        mode === "choice_wall"
          ? t("choiceWallPass", { answer: chosen, streak: comboStreak })
          : t("sentenceBridgeOpen", { idx: gateIndex + 1 }),
        2100,
      );
      syncGatePips();
      syncComboPill();
      return;
    }

    comboStreak = 0;
    syncComboPill();
    if (firstAttempt) {
      answersByTask[taskId] = mode === "word_bridge" ? [chosen] : chosen;
      gateCorrectness[gateIndex] = false;
      if (!unmasteredGateIndices.includes(gateIndex)) {
        unmasteredGateIndices.push(gateIndex);
      }
      engine.setMasteryPendingCount(unmasteredGateIndices.length);
      const taskCorrectDisplay = task
        ? Array.isArray(task.correctOrder)
          ? task.correctOrder.join(" ")
          : task.correctAnswer || task.correctOption || ""
        : "";
      const correctDisplay =
        taskCorrectDisplay ||
        wall?.correctAnswer ||
        (Array.isArray(wordSwitch?.correctOrder) ? wordSwitch.correctOrder.join(" ") : "") ||
        "";
      const explanationDe =
        task?.explanationDe || wall?.explanationDe || wordSwitch?.explanationDe || "";
      const explanationEn =
        task?.explanation || task?.explanationDe || wall?.explanationDe || wordSwitch?.explanationDe || "";
      mistakeHistory.push({
        gateIndex,
        taskId,
        promptDe: task?.promptDe || wall?.promptDe || wordSwitch?.promptDe || "",
        chosenDisplay: String(chosen ?? ""),
        correctDisplay,
        explanationDe,
        explanationEn,
      });
      syncGatePips();
    }

    if (mode === "word_bridge" && activeWorldPrompt) {
      activeWorldPrompt = { ...activeWorldPrompt, done: 0 };
    }
    const errMsg =
      mode === "choice_wall"
        ? t("choiceWallWrong", { hint: hintText })
        : t("sentenceBridgeWrong", { hint: hintText });
    showToast(errMsg, 2200);
    renderWorldPromptBanner(activeWorldPrompt, errMsg);
    if (worldPromptWrongTimer) clearTimeout(worldPromptWrongTimer);
    worldPromptWrongTimer = setTimeout(() => {
      renderWorldPromptBanner(activeWorldPrompt);
    }, 1800);
  },
  onReachTntCrate(crate) {
    openTntCrateQuiz(crate);
  },
  onClimbZoneChange(zone) {
    if (uiState !== "playing") return;
    if (zone) {
      const msg = isTouchOrMobileViewport()
        ? getLang() === "de"
          ? "2D-Kletterturm! Links / Rechts + SPRUNG"
          : "2D Climb Tower! Left / Right + JUMP"
        : t("toastClimbEnter");
      showToast(msg, 3200);
    } else {
      showToast(t("toastClimbExit"), 2000);
    }
  },
  onMidCheckpoint() {
    showToast(t("toastMidCheckpoint"), 1900);
  },
  onCollectVocabOrb(orb) {
    showVocabBanner(orb);
  },
  onCheckpointRespawn() {
    showToast(t("toastRespawn"), 2100);
  },
  onSlapImpact({ hit, victim, hitEnemy, targetName, attackerName }) {
    if (hitEnemy) showToast(t("toastEnemySmashed"), 1400);
    else if (hit) showToast(t("toastSlappedTarget", { name: targetName }), 1900);
    else if (victim) showToast(t("toastSlappedBy", { name: attackerName }), 1900);
  },
  onReachFinish(summary) {
    void handleReachFinishCrown(summary);
  },
});

window.__geminIslandEngine = engine;
window.__geminIslandSnapshot = () => engine.getSnapshot();

const characterBuilder = createCharacterBuilderController({
  dialogEl: avatarDialog,
  onChange(app) {
    engine.setLocalAppearance(app);
    syncAvatarSwatchDot(app);
  },
  onSave(app) {
    engine.setLocalAppearance(app);
    syncAvatarSwatchDot(app);
    if (classroomCtrl.isJoinedPlayer() && app?.name) {
      void classroomCtrl.syncStudentProfile({
        name: app.name,
        ...(app.topColor ? { color: app.topColor } : {}),
      });
    }
    mpClient?.sendProfile?.(app);
    if (pendingEnterRunAfterAvatar) {
      pendingEnterRunAfterAvatar = false;
      const roomRound = classroomCtrl.getRoomRoundState();
      if (classroomCtrl.isInClassroom() && roomRound) {
        applyClassroomRoundState(roomRound, Date.now(), classroomCtrl.getActiveRoom());
      } else {
        const prog = classroomCtrl.getProgressState();
        const targetLvl = Math.min(stations.length || 7, Math.max(1, prog.unlockedLevel || 1));
        startCourseRun(targetLvl, { useWorldTheme: false });
      }
    }
  },
});

avatarDialog?.addEventListener("close", () => {
  if (pendingEnterRunAfterAvatar) {
    pendingEnterRunAfterAvatar = false;
    const roomRound = classroomCtrl.getRoomRoundState();
    if (classroomCtrl.isInClassroom() && roomRound) {
      applyClassroomRoundState(roomRound, Date.now(), classroomCtrl.getActiveRoom());
    } else {
      const prog = classroomCtrl.getProgressState();
      const targetLvl = Math.min(stations.length || 7, Math.max(1, prog.unlockedLevel || 1));
      startCourseRun(targetLvl, { useWorldTheme: false });
    }
  }
});

// Ensure Teacher Host exits Title Screen properly after creating a room and closing the modal
classroomDialog?.addEventListener("close", () => {
  if (classroomCtrl.isInClassroom() && currentRoundState && uiState === "title") {
    applyClassroomRoundState(currentRoundState, Date.now(), classroomCtrl.getActiveRoom());
  }
});

const classroomCtrl = createClassroomController({
  hudEl: null,
  classroomBtnEl: null,
  hudCodeEl: null,
  hudLevelEl: null,
  nextStationBtnEl: null,
  classroomDialogEl: classroomDialog,
  grammarDialogEl: null,
  buildHeaders: buildVisitorHeaders,
  getActiveLevel: () => selectedLevel,
  onShowToast: (msg) => showToast(msg),
  onFocusStation(stationId) {
    const st = stations.find((s) => s.id === stationId);
    if (st) {
      selectedLevel = st.level;
      renderTitleLevelGrid();
      if (classroomCtrl.isInClassroom() && currentRoundState?.phase === "lobby") {
        setUiState("lobby_wait");
      } else {
        startCourseRun(st.level, { useWorldTheme: false });
      }
    }
  },
  onOpenAvatarBuilder() {
    characterBuilder.open(engine.getLocalAppearance());
  },
  onStudentFreshJoined({ student }) {
    pendingEnterRunAfterAvatar = true;
    const nextApp = {
      ...engine.getLocalAppearance(),
      name: student?.name || engine.getLocalAppearance().name,
      ...(student?.color ? { topColor: student.color } : {}),
    };
    engine.setLocalAppearance(nextApp);
    syncAvatarSwatchDot(nextApp);
    characterBuilder.open(nextApp);
  },
  onRoomSettingsChanged({ slapEnabled }) {
    engine.setSlapEnabled(slapEnabled);
    syncSlapUi(slapEnabled, 0);
  },
  onRoundStateChanged({ round, serverNow, room }) {
    applyClassroomRoundState(round, serverNow, room);
  },
  onFreezeStateChanged({ freezeState }) {
    if (freezeState) {
      currentFreezeState = freezeState;
      renderFreezeTeachOverlay();
    }
  },
  onPlayerSessionChanged({ joined, hosting, student, room, reconnectRoom }) {
    const nextCode = room?.code || "";
    if ((!joined && !hosting) || (lastFreezeRoomCode && nextCode !== lastFreezeRoomCode)) {
      serverClockOffsetMs = 0; // Wave 2: reset clock skew on leave/room switch
      currentFreezeState = { active: false, promptDe: "", choices: [] };
      renderFreezeTeachOverlay();
    }
    lastFreezeRoomCode = nextCode;
    latestSessionInfo = {
      joined: Boolean(joined),
      hosting: Boolean(hosting),
      student: student || null,
      room: room || null,
    };
    syncTitleHeader();
    if (joined && student) {
      const nextApp = {
        ...engine.getLocalAppearance(),
        name: student.name,
        ...(student.color ? { topColor: student.color } : {}),
      };
      characterBuilder.setAppearance(nextApp);
      engine.setLocalAppearance(nextApp);
      syncAvatarSwatchDot(nextApp);
      mpClient?.sendProfile?.(nextApp);
    }
    const slapOn = classroomCtrl.getSlapEnabled();
    engine.setSlapEnabled(slapOn);
    syncSlapUi(slapOn, 0);
    renderTitleLevelGrid();
    if (room?.round && (joined || hosting)) {
      applyClassroomRoundState(room.round, room.serverNow || Date.now(), room);
    } else if (!joined && !hosting) {
      currentRoundState = null;
      syncHostRoundBar();
      if (uiState === "lobby_wait" || uiState === "countdown" || uiState === "spectating") {
        setUiState("title");
      }
    }
    if (reconnectRoom) mpClient?.reconnectRoom?.();
  },
});

mpClient = createMultiplayerClient({
  multiplayerEnabled: true,
  getLocalPose: () => engine.getLocalMultiplayerPose(),
  getLocalProfile: () => engine.getLocalAppearance(),
  getRoomContext: () => classroomCtrl.getRoomContext(),
  getExtraHeaders: () => buildVisitorHeaders(),
  onWorldMessage(msg) {
    if (msg?.type === "classroom_progress") {
      classroomCtrl.handleRoomProgressMessage(msg);
      if (uiState === "lobby_wait") renderLobbyWaitOverlay();
      syncHostRoundBar();
    }
  },
  onWelcome(msg) {
    engine.syncMultiplayerWelcome(msg?.players || []);
    updateOnlineCount(msg?.onlineCount);
    if (typeof msg?.slapEnabled === "boolean") {
      engine.setSlapEnabled(msg.slapEnabled);
      syncSlapUi(msg.slapEnabled, 0);
      classroomCtrl.handleRoomSettingsMessage({
        slapEnabled: msg.slapEnabled,
        roomCode: classroomCtrl.getRoomContext().roomCode,
      });
    }
  },
  onPeerJoin(player, msg) {
    engine.upsertRemotePlayer(player);
    updateOnlineCount(msg?.onlineCount);
    if (uiState === "lobby_wait") renderLobbyWaitOverlay();
    if (uiState === "spectating") renderSpectatorTopBar();
  },
  onPeerPose(poseMsg) {
    engine.updateRemotePlayerPose(poseMsg);
  },
  onPeerProfile(profileMsg) {
    engine.updateRemotePlayerProfile(profileMsg);
  },
  onPeerEmote(emoteMsg) {
    engine.triggerRemotePlayerEmote(emoteMsg);
  },
  onPeerSlap(slapMsg, selfId) {
    engine.applyNetworkSlap(slapMsg, selfId);
  },
  onRoomSettings(settingsMsg) {
    classroomCtrl.handleRoomSettingsMessage(settingsMsg);
    if (typeof settingsMsg?.slapEnabled === "boolean") {
      showToast(settingsMsg.slapEnabled ? t("toastSlapOn") : t("toastSlapOff"), 2200);
    }
  },
  onRoundState(roundMsg) {
    classroomCtrl.handleRoundStateMessage(roundMsg);
  },
  onFreezeState(freezeMsg) {
    classroomCtrl.handleFreezeStateMessage(freezeMsg);
  },
  onPowerEffect(powerMsg, selfId) {
    if (!powerMsg || !powerMsg.powerKind) return;
    if (powerMsg.targetId === selfId && uiState === "playing") {
      engine.applyIncomingPowerEffect({
        powerKind: powerMsg.powerKind,
        senderName: powerMsg.senderName,
      });
      const toastKey =
        powerMsg.powerKind === "boost"
          ? "powerReceivedBoost"
          : powerMsg.powerKind === "shield"
            ? "powerReceivedShield"
            : powerMsg.powerKind === "frost"
              ? "powerReceivedFrost"
              : "powerReceivedBoing";
      showToast(t(toastKey, { name: powerMsg.senderName || "Runner" }), 2600);
    }
  },
  onPeerLeave(id, msg) {
    engine.removeRemotePlayer(id);
    updateOnlineCount(msg?.onlineCount);
    if (uiState === "lobby_wait") renderLobbyWaitOverlay();
    if (uiState === "spectating") renderSpectatorTopBar();
  },
  onOnlineCountChange: updateOnlineCount,
});

function updateOnlineCount(count) {
  if (!onlinePill || typeof count !== "number" || !Number.isFinite(count) || count < 1) {
    if (onlinePill) onlinePill.hidden = true;
    return;
  }
  if (onlineCountEl) onlineCountEl.textContent = String(Math.max(1, Math.trunc(count)));
  onlinePill.hidden = false;
  if (uiState === "lobby_wait") renderLobbyWaitOverlay();
}

// ---------------- Event Listeners ----------------

worldCardGrid?.addEventListener("click", (e) => {
  const btn = e.target instanceof Element ? e.target.closest("[data-world-select]") : null;
  if (!btn) return;
  const worldId = btn.getAttribute("data-world-select");
  if (!worldId) return;
  selectedWorldId = worldId;
  const world = getWorldById(worldId);
  if (!isWorldLevelUnlocked(worldProgress, world.id, selectedWorldLevelIndex, debugModeActive)) {
    selectedWorldLevelIndex = Math.max(1, Math.min(world.levels.length, worldProgress.unlockedByWorld?.[world.id] || 1));
  }
  const lvlCfg = getWorldLevel(world.id, selectedWorldLevelIndex);
  selectedLevel = lvlCfg.grammarLevel;
  if (isWorldLevelUnlocked(worldProgress, world.id, lvlCfg.index, debugModeActive)) {
    engine.loadLevel(lvlCfg.grammarLevel, buildWorldCourseOptions(world, lvlCfg));
  }
  renderTitleLevelGrid();
  syncDebugUi();
});

titleLevelGrid?.addEventListener("click", (e) => {
  const btn = e.target instanceof Element ? e.target.closest("[data-world-level-select]") : null;
  if (!btn) return;
  const lvlIdx = Number(btn.getAttribute("data-world-level-select"));
  if (!Number.isInteger(lvlIdx)) return;
  if (btn.hasAttribute("disabled") || !isWorldLevelUnlocked(worldProgress, selectedWorldId, lvlIdx, debugModeActive)) {
    showToast(t("worldLevelLockedToast"), 2400);
    return;
  }
  selectedWorldLevelIndex = lvlIdx;
  const { world, levelCfg } = getCurrentWorldAndLevel();
  selectedLevel = levelCfg.grammarLevel;
  engine.loadLevel(levelCfg.grammarLevel, buildWorldCourseOptions(world, levelCfg));
  renderTitleLevelGrid();
  syncDebugUi();
});

startRunBtn?.addEventListener("click", () => {
  if (classroomCtrl.isInClassroom() && currentRoundState) {
    applyClassroomRoundState(currentRoundState, Date.now(), classroomCtrl.getActiveRoom());
    return;
  }
  if (!isWorldLevelUnlocked(worldProgress, selectedWorldId, selectedWorldLevelIndex, debugModeActive)) {
    showToast(t("worldLevelLockedToast"), 2400);
    return;
  }
  startCourseRun(selectedLevel, { useWorldTheme: true });
});

// Debug Mode & Secret Skin Code Event Listeners
debugAuthForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const pw = debugAuthInput?.value ?? "";
  if (verifyDebugPassword(pw)) {
    closeDebugAuthModal();
    enableDebugMode();
  } else if (verifySkinUnlockCode(pw) === SETSNA_SUPERMOTO_SKIN_ID) {
    closeDebugAuthModal();
    unlockAndEquipSetsnaSkin();
  } else {
    if (debugAuthInput) debugAuthInput.value = "";
    if (debugAuthError) {
      debugAuthError.textContent = t("debugAuthError");
      debugAuthError.hidden = false;
    }
    debugAuthInput?.focus();
  }
});

debugCodeForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const code = debugCodeInput?.value ?? "";
  if (verifySkinUnlockCode(code) === SETSNA_SUPERMOTO_SKIN_ID) {
    if (debugCodeInput) debugCodeInput.value = "";
    unlockAndEquipSetsnaSkin();
  } else if (verifyDebugPassword(code)) {
    if (debugCodeInput) debugCodeInput.value = "";
    enableDebugMode();
  } else {
    showToast(t("devCodeInvalidToast"), 2200);
  }
});

function handleSetsnaSkinToggle() {
  if (!isSkinUnlocked(SETSNA_SUPERMOTO_SKIN_ID)) return;
  const cur = engine.getLocalAppearance();
  const nextSkin = cur?.specialSkin === SETSNA_SUPERMOTO_SKIN_ID ? "" : SETSNA_SUPERMOTO_SKIN_ID;
  equipSpecialSkin(nextSkin);
  closeHudSettingsMenu();
}

hudSkinToggleBtn?.addEventListener("click", handleSetsnaSkinToggle);
debugSkinToggleBtn?.addEventListener("click", handleSetsnaSkinToggle);

hudSettingsBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  syncTouchModeSettingsItem();
  setHudSettingsOpen(!hudSettingsOpen);
});

hudSettingsMenu?.addEventListener("click", (e) => {
  const item = e.target instanceof Element ? e.target.closest(".hud-menu-item") : null;
  if (item && item.id !== "mute-btn" && item.id !== "hud-touch-mode-btn") {
    closeHudSettingsMenu();
  }
});

document.addEventListener("click", (e) => {
  if (!hudSettingsOpen) return;
  const target = e.target instanceof Node ? e.target : null;
  if (target && !hudSettingsMenu?.contains(target) && !hudSettingsBtn?.contains(target)) {
    closeHudSettingsMenu();
  }
});

debugAuthCancel?.addEventListener("click", () => {
  closeDebugAuthModal();
});

debugAuthOverlay?.addEventListener("click", (e) => {
  if (e.target === debugAuthOverlay) closeDebugAuthModal();
});

debugBadgePanelBtn?.addEventListener("click", () => {
  if (!debugModeActive) return;
  debugPanelOpen = !debugPanelOpen;
  syncDebugUi();
});

debugPanelClose?.addEventListener("click", () => {
  debugPanelOpen = false;
  syncDebugUi();
});

debugBadgeOffBtn?.addEventListener("click", () => {
  disableDebugMode();
});

debugDisableBtn?.addEventListener("click", () => {
  disableDebugMode();
});

debugWorldSelect?.addEventListener("change", () => {
  const world = getWorldById(debugWorldSelect.value);
  if (debugLevelSelect) {
    debugLevelSelect.innerHTML = world.levels
      .map((l) => `<option value="${l.index}">${escapeHtml(t(l.nameKey))}</option>`)
      .join("");
  }
});

function handleDebugWrenchClick() {
  if (!debugModeActive) {
    openDebugAuthModal();
  } else {
    debugPanelOpen = !debugPanelOpen;
    syncDebugUi();
  }
}

titleDebugBtn?.addEventListener("click", handleDebugWrenchClick);
hudDebugBtn?.addEventListener("click", handleDebugWrenchClick);

debugQuickWorlds?.addEventListener("click", (e) => {
  if (!debugModeActive) return;
  const target = e.target instanceof Element ? e.target.closest("[data-debug-world-jump]") : null;
  if (!target) return;
  const wId = target.getAttribute("data-debug-world-jump");
  if (!wId) return;
  const world = getWorldById(wId);
  const nextLvl = Math.min(selectedWorldLevelIndex || 1, world.levels.length);
  startWorldRun(world.id, nextLvl);
});

debugJumpBtn?.addEventListener("click", () => {
  if (!debugModeActive) return;
  const wId = debugWorldSelect?.value || selectedWorldId;
  const lIdx = Number(debugLevelSelect?.value) || 1;
  startWorldRun(wId, lIdx);
});

debugInvulnToggle?.addEventListener("change", () => {
  if (!debugModeActive) return;
  debugInvulnerable = Boolean(debugInvulnToggle.checked);
  engine.setDebugInvulnerable(debugInvulnerable);
});

debugFreeflyToggle?.addEventListener("change", () => {
  if (!debugModeActive) return;
  debugFreeFly = Boolean(debugFreeflyToggle.checked);
  engine.setDebugFreeFly(debugFreeFly);
  syncDebugUi();
});

debugHitboxToggle?.addEventListener("change", () => {
  if (!debugModeActive) return;
  debugShowHitboxes = Boolean(debugHitboxToggle.checked);
  engine.setDebugShowHitboxes(debugShowHitboxes);
});

debugSpeedSlider?.addEventListener("input", () => {
  if (!debugModeActive) return;
  debugSpeedMultiplier = Math.max(0.5, Math.min(3.0, Number(debugSpeedSlider.value) || 1.0));
  if (debugSpeedVal) debugSpeedVal.textContent = `${debugSpeedMultiplier.toFixed(1)}x`;
  engine.setDebugSpeedMultiplier(debugSpeedMultiplier);
});

debugCheckpointBtn?.addEventListener("click", () => {
  if (!debugModeActive) return;
  engine.setDebugCheckpointHere();
  showToast(t("debugCheckpointSavedToast"), 2200);
});

debugSkipBtn?.addEventListener("click", () => {
  if (!debugModeActive) return;
  currentRunTaintedByDebug = true;
  if (uiState !== "playing") {
    setUiState("playing");
  }
  engine.skipLevelDebug();
});

setInterval(() => {
  if (debugModeActive && debugPanelOpen && debugFpsVal) {
    const stats = engine.getDebugStats?.();
    if (stats && typeof stats.fps === "number") {
      debugFpsVal.textContent = String(stats.fps);
    }
  }
}, 250);

// Floating Host Round Bar Listeners
hostRoundBar?.addEventListener("input", (e) => {
  const el = e.target;
  if (el instanceof HTMLInputElement && el.hasAttribute("data-host-bar-duration")) {
    hostDraftDurationMin = Math.max(2, Math.min(15, Number(el.value) || 7));
    const lbl = hostRoundBar.querySelector("[data-host-bar-min]");
    if (lbl) lbl.textContent = t("roundMinUnit", { min: hostDraftDurationMin });
  }
});

hostRoundBar?.addEventListener("change", (e) => {
  const el = e.target;
  if (el instanceof HTMLInputElement && el.hasAttribute("data-host-bar-duration")) {
    hostDraftDurationMin = Math.max(2, Math.min(15, Number(el.value) || 7));
    void classroomCtrl.controlRound("config", { durationSec: hostDraftDurationMin * 60 });
  } else if (el instanceof HTMLSelectElement && el.hasAttribute("data-host-bar-level")) {
    hostDraftRoundLevel = Number(el.value) || 1;
    void classroomCtrl.controlRound("config", { roundLevel: hostDraftRoundLevel });
  }
});

hostRoundBar?.addEventListener("click", (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  if (target.closest("[data-host-bar-start]")) {
    void classroomCtrl.controlRound("start", {
      durationSec: hostDraftDurationMin * 60,
      roundLevel: hostDraftRoundLevel,
    });
  } else if (target.closest("[data-host-bar-end]")) {
    void classroomCtrl.controlRound("end");
  } else if (target.closest("[data-host-bar-lobby]")) {
    void classroomCtrl.controlRound("lobby");
  } else if (target.closest("[data-host-bar-freeze]")) {
    const isFrozen = Boolean(currentFreezeState?.active);
    void classroomCtrl.setFreezeState(
      isFrozen
        ? { active: false }
        : { active: true, promptDe: "Kurze Pause: Wir besprechen die Aufgabe gemeinsam." },
    );
  } else if (target.closest("[data-host-bar-roster]")) {
    classroomCtrl.openClassroomDialog("host");
  }
});

// Pre-Round Waiting Lobby Listeners
lobbyWaitOverlay?.addEventListener("click", (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  if (target.closest("[data-lobby-start-round]")) {
    void classroomCtrl.controlRound("start", {
      durationSec: hostDraftDurationMin * 60,
      roundLevel: hostDraftRoundLevel,
    });
  } else if (target.closest("[data-lobby-toggle-warmup]")) {
    lobbyWarmupOpen = !lobbyWarmupOpen;
    loungeExpanded = true;
    renderLobbyWaitOverlay();
    renderSpectatorLoungeDock();
  } else if (target.closest("[data-lobby-avatar]")) {
    characterBuilder.open(engine.getLocalAppearance());
  } else if (target.closest("[data-lobby-class]")) {
    classroomCtrl.openClassroomDialog(classroomCtrl.isHostingRoom() ? "host" : "join");
  }
});

// Early-Finisher Spectator Top Bar Listeners
spectatorTopBar?.addEventListener("click", (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  const tab = target.closest("[data-spec-target]");
  if (tab) {
    const id = tab.getAttribute("data-spec-target");
    if (id) {
      engine.setSpectatorTarget(id);
      renderSpectatorTopBar();
      renderSpectatorLoungeDock();
    }
    return;
  }
  if (target.closest("[data-spec-own-results]") && lastResultsSummary) {
    resultsViewMode = "own_mid_round";
    setUiState("gameover");
    renderResultsOverlay();
    return;
  }
  if (target.closest("[data-spec-class]")) {
    classroomCtrl.openClassroomDialog(classroomCtrl.isHostingRoom() ? "host" : "join");
  }
});

// Collapsible Blitz Mini-Game Lounge Listeners
spectatorLoungeDock?.addEventListener("click", (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  if (target.closest("[data-lounge-toggle]")) {
    loungeExpanded = !loungeExpanded;
    renderSpectatorLoungeDock();
    return;
  }
  const optBtn = target.closest("[data-lounge-opt]");
  if (optBtn) {
    const val = optBtn.getAttribute("data-lounge-opt");
    if (val !== null) void handleLoungeBlitzAnswer(val);
    return;
  }
  const powerBtn = target.closest("[data-lounge-power]");
  if (powerBtn) {
    const kind = powerBtn.getAttribute("data-lounge-power");
    if (kind) handleLoungePowerCast(kind);
  }
});

const handleLangClick = (e) => {
  const btn = e.target instanceof Element ? e.target.closest("[data-lang-set]") : null;
  if (btn) setLang(btn.getAttribute("data-lang-set"));
};
titleLangSwitch?.addEventListener("click", handleLangClick);
pauseLangSwitch?.addEventListener("click", handleLangClick);

titleClassBtn?.addEventListener("click", () => {
  classroomCtrl.openClassroomDialog("join");
});

titleAvatarBtn?.addEventListener("click", () => {
  characterBuilder.open(engine.getLocalAppearance());
});

hudSlapBtn?.addEventListener("click", () => {
  performLocalSlap();
  hudSlapBtn.blur();
});

hudMathBtn?.addEventListener("click", () => {
  openMathRefillQuiz();
  hudMathBtn.blur();
});

unstuckBtn?.addEventListener("click", () => {
  engine.respawnAtCheckpoint();
  unstuckBtn.blur();
});

muteBtn?.addEventListener("click", () => {
  soundFX.toggleMute();
  syncMuteUi();
  muteBtn.blur();
});

hudPauseBtn?.addEventListener("click", () => {
  if (uiState === "playing") setUiState("paused");
  hudPauseBtn.blur();
});

resumeBtn?.addEventListener("click", () => {
  if (uiState === "paused") setUiState("playing");
});

pauseRestartBtn?.addEventListener("click", () => {
  startCourseRun(selectedLevel, { useWorldTheme: Boolean(engine.getCurrentCourse()?.worldId) });
});

pauseAvatarBtn?.addEventListener("click", () => {
  characterBuilder.open(engine.getLocalAppearance());
});

pauseClassBtn?.addEventListener("click", () => {
  classroomCtrl.openClassroomDialog("join");
});

pauseTitleBtn?.addEventListener("click", () => {
  renderTitleLevelGrid();
  setUiState("title");
});

questionCard?.addEventListener("click", (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;

  if (target.closest("[data-q-hint]") && activeQuestion) {
    activeQuestion.showHint = !activeQuestion.showHint;
    renderQuestionCard();
    return;
  }

  const ttsBtn = target.closest("[data-q-tts]");
  if (ttsBtn && activeQuestion?.task) {
    const rate = Number(ttsBtn.getAttribute("data-q-tts")) || 1.0;
    const spokenText =
      activeQuestion.task.sourceSentence ||
      activeQuestion.task.promptDe ||
      "";
    speakGermanPrompt(spokenText, rate);
    return;
  }

  const micBtn = target.closest("[data-q-mic]");
  if (micBtn && activeQuestion?.task && !activeQuestion.checked) {
    micBtn.classList.add("is-listening");
    const started = startGermanSpeechRecognition(
      (spoken) => {
        const lower = spoken.toLowerCase();
        if (activeQuestion.task.kind === "choice" && Array.isArray(activeQuestion.task.options)) {
          const match = activeQuestion.task.options.find(
            (opt) => lower.includes(String(opt).toLowerCase()) || String(opt).toLowerCase() === lower,
          );
          if (match) void submitGateAnswer(match);
          else showToast(`Gehört: "${spoken}"`, 2200);
        } else {
          const input = questionCard.querySelector("[data-q-cloze-input]");
          if (input instanceof HTMLInputElement) {
            input.value = spoken;
            activeQuestion.textDraft = spoken;
          }
        }
      },
      () => micBtn.classList.remove("is-listening"),
    );
    if (!started) micBtn.classList.remove("is-listening");
    return;
  }

  const insertBtn = target.closest("[data-q-insert-char]");
  if (insertBtn && activeQuestion && !activeQuestion.checked) {
    const rawTok = insertBtn.getAttribute("data-q-insert-char") || "";
    const toInsert = rawTok.startsWith("-") ? rawTok.slice(1) : rawTok;
    const input = questionCard.querySelector("[data-q-cloze-input]");
    if (input instanceof HTMLInputElement) {
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? input.value.length;
      const nextVal = input.value.slice(0, start) + toInsert + input.value.slice(end);
      input.value = nextVal;
      activeQuestion.textDraft = nextVal;
      input.focus();
      const caret = start + toInsert.length;
      try {
        input.setSelectionRange(caret, caret);
      } catch {
        // ignore selection issues on Safari
      }
    }
    return;
  }

  const errTokBtn = target.closest("[data-q-error-token]");
  if (errTokBtn && activeQuestion && !activeQuestion.checked) {
    const idx = Number(errTokBtn.getAttribute("data-q-error-token"));
    if (Number.isInteger(idx)) void submitGateAnswer(idx);
    return;
  }

  const optBtn = target.closest("[data-q-option]");
  if (optBtn) {
    const val = optBtn.getAttribute("data-q-option");
    if (val !== null) void submitGateAnswer(val);
    return;
  }

  const pickBtn = target.closest("[data-q-pick-tile]");
  if (pickBtn && activeQuestion && !activeQuestion.checked) {
    const idx = Number(pickBtn.getAttribute("data-q-pick-tile"));
    if (Number.isInteger(idx) && !activeQuestion.selectedTileIndices.includes(idx)) {
      activeQuestion.selectedTileIndices.push(idx);
      renderQuestionCard();
    }
    return;
  }

  const remBtn = target.closest("[data-q-remove-pos]");
  if (remBtn && activeQuestion && !activeQuestion.checked) {
    const pos = Number(remBtn.getAttribute("data-q-remove-pos"));
    if (Number.isInteger(pos)) {
      activeQuestion.selectedTileIndices.splice(pos, 1);
      renderQuestionCard();
    }
    return;
  }

  if (target.closest("[data-q-clear]") && activeQuestion && !activeQuestion.checked) {
    activeQuestion.selectedTileIndices = [];
    renderQuestionCard();
    return;
  }

  if (target.closest("[data-q-check-tiles]") && activeQuestion && !activeQuestion.checked) {
    const words = activeQuestion.selectedTileIndices.map((i) => activeQuestion.task.tiles[i]);
    void submitGateAnswer(words);
    return;
  }

  if (target.closest("[data-q-mastery-retry]") && activeQuestion) {
    activeQuestion.checked = null;
    activeQuestion.lastSubmitted = null;
    activeQuestion.selectedTileIndices = [];
    renderQuestionCard();
    return;
  }

  if (target.closest("[data-q-smash]")) {
    smashActiveGateAndResume();
  }
});

questionCard?.addEventListener("input", (e) => {
  const target = e.target;
  if (target instanceof HTMLInputElement && target.hasAttribute("data-q-cloze-input") && activeQuestion) {
    activeQuestion.textDraft = target.value;
  }
});

questionCard?.addEventListener("submit", (e) => {
  const form = e.target;
  if (!(form instanceof HTMLFormElement) || !form.hasAttribute("data-q-cloze-form")) return;
  e.preventDefault();
  if (!activeQuestion || activeQuestion.checked) return;
  const input = form.querySelector("[data-q-cloze-input]");
  const val = input instanceof HTMLInputElement ? input.value.trim() : "";
  if (!val) return;
  activeQuestion.textDraft = val;
  void submitGateAnswer(val);
});

let lastMathTouchMs = 0;
let mathTouchDownOpt = null;
// iPad: react on finger-up right away, so a re-render or a tiny finger move can't swallow the tap.
// The finger must have gone down on the same answer, so a finger that opened the quiz can't answer it.
mathCard?.addEventListener("pointerdown", (e) => {
  const target = e.target instanceof Element ? e.target : null;
  mathTouchDownOpt = target?.closest("[data-math-option]") || null;
});
mathCard?.addEventListener("pointerup", (e) => {
  if (e.pointerType !== "touch") return;
  const target = e.target instanceof Element ? e.target : null;
  const optBtn = target?.closest("[data-math-option]");
  if (!optBtn || optBtn !== mathTouchDownOpt) return;
  mathTouchDownOpt = null;
  lastMathTouchMs = performance.now();
  e.preventDefault();
  submitMathAnswer(optBtn.getAttribute("data-math-option"));
});

// Watchdog: never stay inside a math overlay that has no question anymore.
setInterval(() => {
  if (uiState === "math" && !activeMathQuestion) closeMathAndResume();
}, 1000);

mathCard?.addEventListener("click", (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  if (performance.now() - lastMathTouchMs < 600 && target.closest("[data-math-option]")) return;

  const optBtn = target.closest("[data-math-option]");
  if (optBtn) {
    submitMathAnswer(optBtn.getAttribute("data-math-option"));
    return;
  }
  if (target.closest("[data-math-resume]") || target.closest("[data-math-cancel]")) {
    closeMathAndResume();
    return;
  }
  if (target.closest("[data-math-new]")) {
    activeMathQuestion = {
      question: generateMathQuizQuestion(selectedLevel),
      chosen: null,
      correct: null,
      timedOut: false,
    };
    renderMathCard();
  }
});

resultsCard?.addEventListener("click", (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;

  if (target.closest("[data-res-back-spec]")) {
    setUiState("spectating");
    return;
  }
  if (target.closest("[data-res-back-podium]")) {
    renderRoundPodiumOverlay();
    return;
  }
  if (target.closest("[data-podium-own-review]") && lastResultsSummary) {
    resultsViewMode = "own_mid_round";
    renderResultsOverlay();
    return;
  }
  if (target.closest("[data-podium-host-start]")) {
    void classroomCtrl.controlRound("start", {
      durationSec: hostDraftDurationMin * 60,
      roundLevel: hostDraftRoundLevel,
    });
    return;
  }
  if (target.closest("[data-podium-host-lobby]")) {
    void classroomCtrl.controlRound("lobby");
    return;
  }

  const nextWorldBtn = target.closest("[data-res-next-world]");
  if (nextWorldBtn) {
    const nwId = nextWorldBtn.getAttribute("data-res-next-world");
    const nlIdx = Number(nextWorldBtn.getAttribute("data-res-next-lvl"));
    if (nwId && Number.isInteger(nlIdx)) {
      startWorldRun(nwId, nlIdx);
      return;
    }
  }
  const nextBtn = target.closest("[data-res-next]");
  if (nextBtn) {
    const nextLvl = Number(nextBtn.getAttribute("data-res-next"));
    if (Number.isInteger(nextLvl)) {
      startCourseRun(nextLvl, { useWorldTheme: false });
      return;
    }
  }
  if (target.closest("[data-res-retry]")) {
    startCourseRun(selectedLevel, { useWorldTheme: Boolean(engine.getCurrentCourse()?.worldId) });
    return;
  }
  if (target.closest("[data-res-open-tresor]")) {
    openFehlerTresorModal("tresor");
    return;
  }
  if (target.closest("[data-res-title]")) {
    renderTitleLevelGrid();
    setUiState("title");
  }
});

fehlerTresorCard?.addEventListener("click", (e) => {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  if (target.closest("[data-ft-close]")) {
    if (fehlerTresorOverlay) fehlerTresorOverlay.hidden = true;
    return;
  }
  const tabBtn = target.closest("[data-ft-tab]");
  if (tabBtn) {
    ftTab = tabBtn.getAttribute("data-ft-tab") || "tresor";
    ftFeedback = "";
    renderFehlerTresorModal();
    return;
  }
  if (target.closest("[data-ft-next]")) {
    ftIdx += 1;
    ftFeedback = "";
    renderFehlerTresorModal();
    return;
  }
  const okId = target.closest("[data-ft-leitner-ok]")?.getAttribute("data-ft-leitner-ok");
  if (okId) {
    recordLeitnerOutcome(okId, "", "", true);
    renderFehlerTresorModal();
    return;
  }
  const missId = target.closest("[data-ft-leitner-miss]")?.getAttribute("data-ft-leitner-miss");
  if (missId) {
    recordLeitnerOutcome(missId, "", "", false);
    renderFehlerTresorModal();
    return;
  }
  const sortPick = target.closest("[data-ft-sort-pick]")?.getAttribute("data-ft-sort-pick");
  if (sortPick) {
    const item = QUICK_SORT_DRILLS[ftIdx % QUICK_SORT_DRILLS.length];
    ftFeedback = sortPick === item.answer ? `Richtig! ${item.expl}` : `Lösung: ${item.answer} · ${item.expl}`;
    renderFehlerTresorModal();
    return;
  }
  const prepPick = target.closest("[data-ft-prep-pick]")?.getAttribute("data-ft-prep-pick");
  if (prepPick) {
    const item = QUICK_PREP_DRILLS[ftIdx % QUICK_PREP_DRILLS.length];
    ftFeedback = prepPick === item.answer ? "Richtig!" : `Lösung: ${item.answer}`;
    renderFehlerTresorModal();
    return;
  }
  const dialPick = target.closest("[data-ft-dial-pick]")?.getAttribute("data-ft-dial-pick");
  if (dialPick) {
    const item = QUICK_DIALOGUE_DRILLS[ftIdx % QUICK_DIALOGUE_DRILLS.length];
    ftFeedback = dialPick === item.answer ? `Richtig! ${item.expl}` : `Lösung: ${item.answer} · ${item.expl}`;
    renderFehlerTresorModal();
    return;
  }
  const fracBtn = target.closest("[data-ft-frac-tile]");
  if (fracBtn) {
    const idx = Number(fracBtn.getAttribute("data-ft-frac-tile"));
    if (ftFracSelected.has(idx)) ftFracSelected.delete(idx);
    else ftFracSelected.add(idx);
    renderFehlerTresorModal();
    return;
  }
  if (target.closest("[data-ft-check-slider]")) {
    ftFeedback = Math.abs(ftSliderVal - 65) <= 6 ? "Super geschätzt!" : `Knapp daneben — Ziel ist 65 (du: ${ftSliderVal}).`;
    renderFehlerTresorModal();
    return;
  }
  if (target.closest("[data-ft-check-frac]")) {
    ftFeedback = ftFracSelected.size === 3 ? "Richtig! 3/6 = 1/2!" : `Markiert: ${ftFracSelected.size}/6 — Ziel sind 3 Kacheln.`;
    renderFehlerTresorModal();
  }
});

fehlerTresorCard?.addEventListener("input", (e) => {
  const el = e.target;
  if (el instanceof HTMLInputElement && el.hasAttribute("data-ft-slider")) {
    ftSliderVal = Number(el.value) || 0;
    const lbl = fehlerTresorCard.querySelector("[data-ft-slider-val]");
    if (lbl) lbl.textContent = String(ftSliderVal);
  }
});

// Keyboard Shortcuts for Debug Gate (Ctrl+Shift+D), Title, Gate Answers (1-4 / Enter), Math Refill (X / 1-4), Pause (Esc / P), Mute (M)
window.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === "KeyD" && !e.repeat) {
    e.preventDefault();
    if (debugAuthOverlay && !debugAuthOverlay.hidden) {
      closeDebugAuthModal();
    } else if (!debugModeActive) {
      openDebugAuthModal();
    } else {
      debugPanelOpen = !debugPanelOpen;
      syncDebugUi();
    }
    return;
  }

  if (debugAuthOverlay && !debugAuthOverlay.hidden) {
    if (e.code === "Escape") {
      e.preventDefault();
      closeDebugAuthModal();
    }
    return;
  }

  const tag = e.target instanceof Element ? e.target.tagName : "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  if (avatarDialog?.open || classroomDialog?.open) return;

  if (e.code === "KeyM" && !e.repeat) {
    soundFX.toggleMute();
    syncMuteUi();
    return;
  }

  if (uiState === "title") {
    if (debugFreeFly) return;
    if (e.code === "Enter" || e.code === "Space") {
      e.preventDefault();
      startCourseRun(selectedLevel, { useWorldTheme: true });
    }
    return;
  }

  if (uiState === "question" && activeQuestion) {
    if (!activeQuestion.checked && activeQuestion.task.kind === "choice") {
      const keyNum = Number(e.key);
      if (keyNum >= 1 && keyNum <= activeQuestion.task.options.length) {
        e.preventDefault();
        void submitGateAnswer(activeQuestion.task.options[keyNum - 1]);
        return;
      }
    }
    if (activeQuestion.isMasteryTrial && e.code === "Escape") {
      e.preventDefault();
      activeQuestion = null;
      pendingFinishSummary = null;
      engine.resetFinishTrigger();
      setUiState("playing");
      return;
    }
    if (activeQuestion.checked && (e.code === "Enter" || e.code === "Space")) {
      e.preventDefault();
      smashActiveGateAndResume();
    }
    return;
  }

  if (uiState === "math" && activeMathQuestion) {
    if (activeMathQuestion.correct === null) {
      const keyNum = Number(e.key);
      if (keyNum >= 1 && keyNum <= activeMathQuestion.question.options.length) {
        e.preventDefault();
        submitMathAnswer(activeMathQuestion.question.options[keyNum - 1]);
        return;
      }
      if (e.code === "Escape" && activeMathMode !== "tnt") {
        e.preventDefault();
        closeMathAndResume();
      }
    } else if (e.code === "Enter" || e.code === "Space" || e.code === "Escape") {
      e.preventDefault();
      closeMathAndResume();
    }
    return;
  }

  if (uiState === "playing" && e.code === "KeyF" && !e.repeat) {
    e.preventDefault();
    performLocalSlap();
    return;
  }

  if (uiState === "playing" && e.code === "KeyX" && !e.repeat) {
    e.preventDefault();
    openMathRefillQuiz();
    return;
  }

  if (uiState === "playing" && (e.code === "Escape" || e.code === "KeyP") && !e.repeat) {
    e.preventDefault();
    if (hudSettingsOpen) {
      closeHudSettingsMenu();
      return;
    }
    setUiState("paused");
    return;
  }

  if (uiState === "paused" && (e.code === "Escape" || e.code === "KeyP") && !e.repeat) {
    e.preventDefault();
    setUiState("playing");
    return;
  }

  if (uiState === "gameover" && (e.code === "Enter" || e.code === "Space")) {
    e.preventDefault();
    const startBtn = resultsCard?.querySelector('[data-start="true"]');
    if (startBtn instanceof HTMLElement) startBtn.click();
  }
});

// Mobile Virtual Joystick & Jump Button
function resetJoystick() {
  joyPointerId = null;
  walkJoystick?.classList.remove("is-active");
  walkJoystickKnob?.setAttribute("transform", "translate(0 0)");
  walkJoyUp?.classList.remove("is-lit");
  walkJoyDown?.classList.remove("is-lit");
  walkJoyLeft?.classList.remove("is-lit");
  walkJoyRight?.classList.remove("is-lit");
  if (joyAutoSprinting) {
    joyAutoSprinting = false;
    if (sprintPointerId === null) engine.setMobileSprint(false);
  }
  engine.setJoystickInput(0, 0);
}

function updateJoystickFromPoint(clientX, clientY) {
  if (!walkJoystick) return;
  const rect = walkJoystick.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const maxPx = Math.max(24, rect.width * 0.31);
  const dx = clientX - cx;
  const dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  const clamped = Math.min(maxPx, dist);
  const ux = dist > 1e-4 ? dx / dist : 0;
  const uy = dist > 1e-4 ? dy / dist : 0;

  walkJoystickKnob?.setAttribute(
    "transform",
    `translate(${(ux * (clamped / maxPx) * 34).toFixed(1)} ${(uy * (clamped / maxPx) * 34).toFixed(1)})`,
  );

  const mag = clamped / maxPx;
  const eff = mag <= 0.08 ? 0 : (mag - 0.08) / 0.92;
  const right = ux * eff;
  const fwd = -uy * eff;
  walkJoyUp?.classList.toggle("is-lit", fwd > 0.25);
  walkJoyDown?.classList.toggle("is-lit", fwd < -0.25);
  walkJoyLeft?.classList.toggle("is-lit", right < -0.25);
  walkJoyRight?.classList.toggle("is-lit", right > 0.25);
  const wantAutoSprint = uiState === "playing" && isTouchOrMobileViewport() && mag > 0.82;
  if (wantAutoSprint !== joyAutoSprinting) {
    joyAutoSprinting = wantAutoSprint;
    engine.setMobileSprint(joyAutoSprinting || sprintPointerId !== null);
  }
  engine.setJoystickInput(right, fwd);
}

walkJoystick?.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  e.stopPropagation();
  // A new touch always takes over. If an old pointer got lost (iOS gesture, overlay,
  // interrupted touch), the joystick must never stay blocked by it.
  if (joyPointerId !== null && joyPointerId !== e.pointerId) {
    try {
      walkJoystick.releasePointerCapture(joyPointerId);
    } catch {
      // ignore
    }
  }
  joyPointerId = e.pointerId;
  walkJoystick.classList.add("is-active");
  try {
    walkJoystick.setPointerCapture(e.pointerId);
  } catch {
    // ignore
  }
  updateJoystickFromPoint(e.clientX, e.clientY);
});

walkJoystick?.addEventListener("pointermove", (e) => {
  if (joyPointerId !== e.pointerId) return;
  e.preventDefault();
  updateJoystickFromPoint(e.clientX, e.clientY);
});

const endJoystick = (e) => {
  if (joyPointerId === null) return;
  if (e && e.pointerId !== undefined && joyPointerId !== e.pointerId) return;
  resetJoystick();
};
walkJoystick?.addEventListener("pointerup", endJoystick);
walkJoystick?.addEventListener("pointercancel", endJoystick);
walkJoystick?.addEventListener("lostpointercapture", endJoystick);
// Safety nets: only clear joystick if page loses focus or all touches end.
window.addEventListener("touchend", (e) => {
  if (e.touches.length === 0) endJoystick();
}, { passive: true });
window.addEventListener("blur", () => endJoystick());
document.addEventListener("visibilitychange", () => {
  if (document.hidden) endJoystick();
});

mobileMathBtn?.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  e.stopPropagation();
  openMathRefillQuiz();
});

let sprintPointerId = null;
const stopMobileSprint = (e) => {
  if (e && sprintPointerId !== null && e.pointerId !== undefined && e.pointerId !== sprintPointerId) return;
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  sprintPointerId = null;
  engine.setMobileSprint(joyAutoSprinting);
};

mobileSprintBtn?.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  e.stopPropagation();
  sprintPointerId = e.pointerId;
  try {
    mobileSprintBtn.setPointerCapture(e.pointerId);
  } catch {
    // ignore if pointer capture unsupported
  }
  engine.setMobileSprint(true);
});
mobileSprintBtn?.addEventListener("pointerup", stopMobileSprint);
mobileSprintBtn?.addEventListener("pointercancel", stopMobileSprint);
mobileSprintBtn?.addEventListener("lostpointercapture", stopMobileSprint);

mobileSlapBtn?.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  e.stopPropagation();
  performLocalSlap();
});

let jumpPointerId = null;
const stopMobileJump = (e) => {
  if (e && jumpPointerId !== null && e.pointerId !== undefined && e.pointerId !== jumpPointerId) return;
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  jumpPointerId = null;
  engine.releaseJump();
};

mobileJumpBtn?.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  e.stopPropagation();
  jumpPointerId = e.pointerId;
  try {
    mobileJumpBtn.setPointerCapture(e.pointerId);
  } catch {
    // ignore if pointer capture unsupported
  }
  engine.triggerJump();
});
mobileJumpBtn?.addEventListener("pointerup", stopMobileJump);
mobileJumpBtn?.addEventListener("pointercancel", stopMobileJump);
mobileJumpBtn?.addEventListener("lostpointercapture", stopMobileJump);
window.addEventListener("blur", () => {
  sprintPointerId = null;
  jumpPointerId = null;
  engine.setMobileSprint(false);
  engine.releaseJump();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    sprintPointerId = null;
    jumpPointerId = null;
    engine.setMobileSprint(false);
    engine.releaseJump();
  }
});

// ---------------- Zoom lock (Safari / iPad) ----------------
// iOS Safari ignores user-scalable=no, so pinch and double-tap zoom are blocked here.
for (const evt of ["gesturestart", "gesturechange", "gestureend"]) {
  document.addEventListener(evt, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener(
  "touchmove",
  (e) => {
    if (e.touches.length > 1) e.preventDefault();
  },
  { passive: false },
);
let lastTouchEndMs = 0;
document.addEventListener(
  "touchend",
  (e) => {
    const now = Date.now();
    const target = e.target instanceof Element ? e.target : null;
    const interactive = target?.closest("button, a, input, select, textarea, label, [data-math-option]");
    // Only swallow a double tap on non-interactive areas so buttons keep working.
    if (!interactive && now - lastTouchEndMs <= 350) e.preventDefault();
    lastTouchEndMs = now;
  },
  { passive: false },
);
document.addEventListener("dblclick", (e) => e.preventDefault(), { passive: false });

// If the page still ends up zoomed in, re-apply the viewport to snap it back.
function resetZoomIfNeeded() {
  const vv = window.visualViewport;
  if (!vv || vv.scale <= 1.01) return;
  const meta = document.querySelector('meta[name="viewport"]');
  if (!meta) return;
  const original = meta.getAttribute("content");
  meta.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover");
  window.scrollTo(0, 0);
  setTimeout(() => meta.setAttribute("content", original), 50);
}
window.visualViewport?.addEventListener("resize", resetZoomIfNeeded);

window.addEventListener(
  "pointerdown",
  (e) => {
    if ((e.pointerType === "touch" || e.pointerType === "pen") && !sawTouchInput) {
      sawTouchInput = true;
      syncMobileControlsVisibility();
    }
  },
  { passive: true },
);
window.addEventListener("resize", syncMobileControlsVisibility);

// ---------------- Boot ----------------

onLangChange(() => {
  applyStaticTranslations();
});

async function boot() {
  applyStaticTranslations();
  syncMuteUi();
  syncAvatarSwatchDot(engine.getLocalAppearance());
  const loadedStations = await classroomCtrl.init({ initialJoinCode });
  stations = Array.isArray(loadedStations) && loadedStations.length ? loadedStations : [];
  worldProgress = loadWorldProgress();
  clampSelectionToRealProgress();
  const { world, levelCfg } = getCurrentWorldAndLevel();
  selectedLevel = levelCfg.grammarLevel;
  renderTitleLevelGrid();
  engine.loadLevel(levelCfg.grammarLevel, buildWorldCourseOptions(world, levelCfg));

  const roomRound = classroomCtrl.getRoomRoundState();
  if (classroomCtrl.isInClassroom() && roomRound) {
    applyClassroomRoundState(roomRound, Date.now(), classroomCtrl.getActiveRoom());
  } else if (autoStartParam) {
    startCourseRun(selectedLevel, { useWorldTheme: true });
  } else {
    setUiState("title");
  }
}

void boot();
