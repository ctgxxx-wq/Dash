// Classroom Join / Teacher Host & German Grammar Challenge UI for GeminIsland
import { renderQrSvg } from "../src/qr_svg.ts";
import { onLangChange, renderLangSwitchHtml, setLang, t } from "./i18n.js";

const STORAGE_CLASSROOM_KEY = "geminisland_classroom_session_v1";
const STORAGE_SOLO_PROGRESS_KEY = "geminisland_grammar_solo_v1";

const STUDENT_COLORS = [
  { label: "Cobalt", hex: "#3b82f6" },
  { label: "Meadow", hex: "#2c7a4b" },
  { label: "Coral", hex: "#d96b43" },
  { label: "Plum", hex: "#7c5cdb" },
  { label: "Teal", hex: "#1c8c99" },
  { label: "Amber", hex: "#d49a1a" },
];

let audioCtx = null;
function playGrammarFeedbackTone(isCorrect) {
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    if (!audioCtx) audioCtx = new AudioCtor();
    if (audioCtx.state === "suspended") {
      void audioCtx.resume();
    }
    const now = audioCtx.currentTime;
    const notes = isCorrect ? [523.25, 659.25, 783.99] : [260, 210];
    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = isCorrect ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      gain.gain.setValueAtTime(0.001, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.07, now + idx * 0.065 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.16);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.18);
    });
  } catch {
    // Ignore WebAudio autoplay restrictions
  }
}

function normalizeCode(raw) {
  return String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
}

function escapeHtml(raw) {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function readJsonStorage(key) {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJsonStorage(key, value) {
  try {
    if (typeof localStorage !== "undefined") {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Ignore storage errors in restricted iframes
  }
}

export function createClassroomController({
  hudEl,
  classroomBtnEl,
  hudCodeEl,
  hudLevelEl,
  nextStationBtnEl,
  classroomDialogEl,
  grammarDialogEl,
  buildHeaders,
  getActiveLevel,
  onShowToast,
  onPlayerSessionChanged,
  onRoomSettingsChanged,
  onRoundStateChanged,
  onFocusStation,
  onOpenAvatarBuilder,
  onStudentFreshJoined,
  onFreezeStateChanged,
} = {}) {
  let stations = [];
  let savedDraft = readJsonStorage(STORAGE_CLASSROOM_KEY);
  let soloProgress = readJsonStorage(STORAGE_SOLO_PROGRESS_KEY) || {
    unlockedLevel: 1,
    completedStationIds: [],
    stationStars: {},
    totalScore: 0,
  };

  // Active authenticated state (tokens remain strictly in memory & HttpOnly server cookie, never localStorage)
  let activeRole = null; // "student" | "host" | null
  let hasHostCapability = false;
  let activeRoom = null;
  let activeStudent = null;
  let hostToken = null;
  let studentToken = null;
  let showHostJoinAsPlayerForm = false;

  // Dialog UI state
  let classroomTab = "join"; // "join" | "host"
  let joinCodeDraft = normalizeCode(savedDraft?.code || savedDraft?.room?.code || "");
  let joinNameDraft = String(savedDraft?.name || savedDraft?.student?.name || "").slice(0, 16);
  let joinColorDraft = savedDraft?.color || savedDraft?.student?.color || STUDENT_COLORS[0].hex;
  let classroomError = "";
  let hostTitleDraft = "";
  let hostSlapEnabledDraft = true;
  let hostDurationMinDraft = 7;
  let hostRoundLevelDraft = 1;
  let copiedLinkTimer = null;
  let copiedLinkActive = false;
  let roomRefreshTimer = null;
  let lastClassroomDialogHtml = "";
  let analyticsOpen = false;
  let analyticsLoading = false;
  let analyticsData = null;
  let analyticsError = "";

  // Wave 4: Freeze & Teach state
  let freezePromptDraft = "";
  let freezeNoteDraft = "";

  // Wave 4: Baumeister Challenge Studio state
  let baumeisterOpen = false;
  let bmMode = "play"; // "play" | "create" | "stats"
  let bmLoadCode = "";
  let bmActiveChallenge = null;
  let bmPlayIdx = 0;
  let bmPlayFeedback = "";
  let bmStats = null;
  let bmError = "";
  let bmBusy = false;
  let bmTitleDraft = "";
  let bmBiomeDraft = "beach";
  let bmItemKindDraft = "choice_wall";
  let bmItemsDraft = [];
  let bmCreatedCode = "";

  // Scrub any legacy pre-upgrade session containing tokens in localStorage
  if (savedDraft && ("hostToken" in savedDraft || "studentToken" in savedDraft || "room" in savedDraft)) {
    writeJsonStorage(STORAGE_CLASSROOM_KEY, {
      code: joinCodeDraft,
      name: joinNameDraft,
      color: joinColorDraft,
    });
  }

  // Active grammar challenge state
  let currentStationId = null;
  let currentTaskIndex = 0;
  let answersByTask = {};
  let checkedCurrentTask = null;
  let showHint = false;
  let selectedTileIndices = [];
  let stationSummary = null;
  let busySubmit = false;

  function isJoinedPlayer() {
    return Boolean(activeRoom?.code && activeStudent?.id);
  }

  function isHostingRoom() {
    return Boolean(activeRoom?.code && hasHostCapability);
  }

  function getProgressState() {
    if (isJoinedPlayer() && activeStudent) {
      return {
        unlockedLevel: activeStudent.unlockedLevel || 1,
        completedStationIds: activeStudent.completedStationIds || [],
        stationStars: activeStudent.stationStars || {},
        totalScore: activeStudent.totalScore || 0,
      };
    }
    return {
      unlockedLevel: soloProgress.unlockedLevel || 1,
      completedStationIds: soloProgress.completedStationIds || [],
      stationStars: soloProgress.stationStars || {},
      totalScore: soloProgress.totalScore || 0,
    };
  }

  function getNextTargetStation() {
    if (!stations.length) return null;
    const prog = getProgressState();
    const doneSet = new Set(prog.completedStationIds || []);
    const nextIncomplete = stations.find(
      (s) => s.level <= prog.unlockedLevel && !doneSet.has(s.id),
    );
    if (nextIncomplete) return nextIncomplete;
    const byUnlocked = stations.find((s) => s.level === prog.unlockedLevel);
    return byUnlocked || stations[stations.length - 1];
  }

  function persistUiDraft() {
    writeJsonStorage(STORAGE_CLASSROOM_KEY, {
      code: activeRoom?.code || joinCodeDraft || "",
      name: activeStudent?.name || joinNameDraft || "",
      color: activeStudent?.color || joinColorDraft || STUDENT_COLORS[0].hex,
    });
  }

  function persistSoloProgress() {
    writeJsonStorage(STORAGE_SOLO_PROGRESS_KEY, soloProgress);
  }

  function isInClassroom() {
    return Boolean(activeRoom?.code && (isJoinedPlayer() || isHostingRoom()));
  }

  function getRoomRoundState() {
    return activeRoom?.round || null;
  }

  function getRoomContext() {
    const activeLvl = Math.max(
      1,
      Math.min(stations.length || 7, Math.trunc(Number(getActiveLevel?.()) || activeStudent?.unlockedLevel || 1)),
    );
    if (isJoinedPlayer()) {
      return {
        roomCode: activeRoom.code,
        studentId: activeStudent.id,
        level: activeLvl,
        name: activeStudent.name,
      };
    }
    if (isHostingRoom()) {
      return {
        roomCode: activeRoom.code,
        studentId: null,
        level: activeLvl,
        name: t("clTeacherName"),
      };
    }
    return {
      roomCode: "PUBLIC",
      studentId: null,
      level: activeLvl,
    };
  }

  function buildJoinShareUrl(code) {
    try {
      const u = new URL(window.location.href);
      u.search = "";
      u.hash = "";
      u.searchParams.set("join", code);
      return u.toString();
    } catch {
      return `${window.location.origin}/?join=${encodeURIComponent(code)}`;
    }
  }

  function syncHud() {
    if (!hudEl) return;
    const prog = getProgressState();
    const total = stations.length || 7;
    const completedCount = (prog.completedStationIds || []).length;
    const nextSt = getNextTargetStation();

    if (hudCodeEl) {
      if (isJoinedPlayer()) {
        hudCodeEl.textContent = `${activeRoom.code} · ${activeStudent.name}`;
        hudCodeEl.hidden = false;
      } else if (isHostingRoom()) {
        hudCodeEl.textContent = `${t("classPrefix", { code: activeRoom.code, name: activeRoom.studentCount || 0 })}`;
        hudCodeEl.hidden = false;
      } else {
        hudCodeEl.hidden = true;
      }
    }

    if (hudLevelEl) {
      if (isHostingRoom() && !isJoinedPlayer()) {
        hudLevelEl.textContent = t("clSessionHost");
      } else if (completedCount >= total) {
        hudLevelEl.textContent = t("clDoneStatus");
      } else {
        hudLevelEl.textContent = `${t("lvlShort", { level: Math.min(total, prog.unlockedLevel || 1) })}/${total}`;
      }
      hudLevelEl.hidden = !isJoinedPlayer() && !isHostingRoom() && completedCount === 0;
    }

    if (classroomBtnEl) {
      if (isJoinedPlayer()) {
        classroomBtnEl.textContent = t("clSessionJoined");
      } else if (isHostingRoom()) {
        classroomBtnEl.textContent = t("rosterPrefix", { code: activeRoom?.code || "" });
      } else {
        classroomBtnEl.textContent = t("joinHostClass");
      }
    }

    if (nextStationBtnEl) {
      if (nextSt) {
        nextStationBtnEl.hidden = false;
        nextStationBtnEl.textContent = t("startLevelBtn", {
          level: nextSt.level,
          title: nextSt.title,
        });
      } else {
        nextStationBtnEl.hidden = true;
      }
    }
  }

  function emitSessionChange(reconnectRoom = false) {
    syncHud();
    onPlayerSessionChanged?.({
      joined: isJoinedPlayer(),
      hosting: isHostingRoom(),
      student: activeStudent,
      room: activeRoom,
      progress: getProgressState(),
      reconnectRoom,
    });
  }

  function getFreezeState() {
    return activeRoom?.freezeState || { active: false, promptDe: "", choices: [] };
  }

  function renderBaumeisterPanelHtml() {
    if (!baumeisterOpen) return "";
    const items = Array.isArray(bmActiveChallenge?.items) ? bmActiveChallenge.items : [];
    const curItem = items[bmPlayIdx] || null;
    let bodyHtml = "";

    if (bmMode === "create") {
      const listHtml = bmItemsDraft.length
        ? bmItemsDraft
            .map(
              (it, i) => `
              <div class="bm-stat-bar">
                <span>${i + 1}. <strong>${escapeHtml(it.kind)}</strong> · ${escapeHtml(it.promptDe)}</span>
                <button type="button" class="cl-btn cl-btn-ghost" data-bm-remove-item="${i}">&times;</button>
              </div>
            `,
            )
            .join("")
        : `<div class="cl-analytics-empty">Füge 1–5 Aufgaben hinzu.</div>`;
      bodyHtml = `
        <div class="bm-card">
          <div class="bm-row">
            <input type="text" class="cl-input" placeholder="Titel der Challenge…" value="${escapeHtml(bmTitleDraft)}" data-bm-title maxlength="60" />
            <select class="cl-select" data-bm-biome>
              <option value="beach" ${bmBiomeDraft === "beach" ? "selected" : ""}>Beach</option>
              <option value="jungle" ${bmBiomeDraft === "jungle" ? "selected" : ""}>Jungle</option>
              <option value="ice_cave" ${bmBiomeDraft === "ice_cave" ? "selected" : ""}>Ice Cave</option>
              <option value="lava_volcano" ${bmBiomeDraft === "lava_volcano" ? "selected" : ""}>Lava</option>
              <option value="ruins" ${bmBiomeDraft === "ruins" ? "selected" : ""}>Ruins</option>
            </select>
          </div>
          <div class="bm-item-box">
            <div class="bm-row">
              <select class="cl-select" data-bm-item-kind>
                <option value="choice_wall" ${bmItemKindDraft === "choice_wall" ? "selected" : ""}>Choice Wall</option>
                <option value="cloze" ${bmItemKindDraft === "cloze" ? "selected" : ""}>Lückentext (Cloze)</option>
                <option value="sentence_bridge" ${bmItemKindDraft === "sentence_bridge" ? "selected" : ""}>Satz-Brücke</option>
              </select>
              <input type="text" class="cl-input" placeholder="Aufgabentext (DE)…" data-bm-item-prompt maxlength="140" />
            </div>
            <input type="text" class="cl-input" placeholder="${bmItemKindDraft === "choice_wall" ? "Optionen mit Komma (z.B. der, die, das)" : bmItemKindDraft === "sentence_bridge" ? "Wörter in richtiger Reihenfolge (Leerzeichen)" : "Hinweis (optional)"}" data-bm-item-extra maxlength="180" />
            <div class="bm-row">
              <input type="text" class="cl-input" placeholder="Richtige Antwort…" data-bm-item-answer maxlength="80" />
              <button type="button" class="cl-btn cl-btn-secondary" data-bm-add-item ${bmItemsDraft.length >= 5 ? "disabled" : ""}>+ Aufgabe</button>
            </div>
          </div>
          <div>${listHtml}</div>
          <button type="button" class="cl-btn cl-btn-primary" data-bm-publish ${bmBusy || !bmItemsDraft.length ? "disabled" : ""}>
            Veröffentlichen &amp; Code erstellen
          </button>
          ${bmCreatedCode ? `<div class="cl-analytics-empty"><strong>6-Zeichen-Code:</strong> <code>${escapeHtml(bmCreatedCode)}</code></div>` : ""}
        </div>
      `;
    } else if (bmMode === "stats") {
      const statsArr = Array.isArray(bmStats?.itemStats) ? bmStats.itemStats : [];
      bodyHtml = `
        <div class="bm-card">
          <div class="bm-row">
            <input type="text" class="cl-input cl-input-code" placeholder="6-ZEICHEN" maxlength="6" value="${escapeHtml(bmLoadCode)}" data-bm-code-input />
            <button type="button" class="cl-btn cl-btn-secondary" data-bm-load-stats ${bmBusy ? "disabled" : ""}>Statistik laden</button>
          </div>
          ${
            statsArr.length
              ? statsArr
                  .map(
                    (st, i) => `
                    <div class="bm-stat-bar">
                      <span>#${i + 1} · ${escapeHtml(st.itemId || "")}</span>
                      <span class="tabular-nums">${Number(st.misses) || 0} Fehler / ${Number(st.attempts) || 0} Versuche</span>
                    </div>
                  `,
                  )
                  .join("")
              : `<div class="cl-analytics-empty">Gib einen Code ein, um Stolperstellen zu sehen.</div>`
          }
        </div>
      `;
    } else {
      let playInner = `<div class="cl-analytics-empty">Gib einen 6-Zeichen-Code ein und starte die Challenge.</div>`;
      if (bmActiveChallenge && curItem) {
        const answerControls =
          curItem.kind === "choice_wall" && Array.isArray(curItem.choices)
            ? `<div class="bm-play-choices">${curItem.choices
                .map(
                  (c) =>
                    `<button type="button" class="cl-btn cl-btn-secondary" data-bm-answer="${escapeHtml(c)}">${escapeHtml(c)}</button>`,
                )
                .join("")}</div>`
            : `<div class="bm-row">
                <input type="text" class="cl-input" placeholder="${curItem.kind === "sentence_bridge" ? "Satz eintippen…" : "Lücke ausfüllen…"}" data-bm-play-input />
                <button type="button" class="cl-btn cl-btn-primary" data-bm-submit-text>Prüfen</button>
              </div>`;
        playInner = `
          <div class="bm-item-box">
            <div class="cl-setting-sub">${escapeHtml(bmActiveChallenge.title)} · Aufgabe ${bmPlayIdx + 1}/${items.length}</div>
            <strong>${escapeHtml(curItem.promptDe)}</strong>
            ${answerControls}
            ${bmPlayFeedback ? `<div class="cl-analytics-empty">${escapeHtml(bmPlayFeedback)}</div>` : ""}
            <div class="bm-row">
              ${bmPlayIdx + 1 < items.length ? `<button type="button" class="cl-btn cl-btn-ghost" data-bm-next-item>Weiter →</button>` : ""}
            </div>
          </div>
        `;
      }
      bodyHtml = `
        <div class="bm-card">
          <div class="bm-row">
            <input type="text" class="cl-input cl-input-code" placeholder="6-ZEICHEN" maxlength="6" value="${escapeHtml(bmLoadCode)}" data-bm-code-input />
            <button type="button" class="cl-btn cl-btn-primary" data-bm-load-code ${bmBusy ? "disabled" : ""}>Laden</button>
          </div>
          ${playInner}
        </div>
      `;
    }

    return `
      <div class="bm-panel">
        <div class="ft-tabs">
          <button type="button" class="ft-tab-btn ${bmMode === "play" ? "is-active" : ""}" data-bm-mode="play">Spielen</button>
          <button type="button" class="ft-tab-btn ${bmMode === "create" ? "is-active" : ""}" data-bm-mode="create">Erstellen</button>
          <button type="button" class="ft-tab-btn ${bmMode === "stats" ? "is-active" : ""}" data-bm-mode="stats">Stolperstellen</button>
        </div>
        ${bmError ? `<p class="cl-error" role="alert">${escapeHtml(bmError)}</p>` : ""}
        ${bodyHtml}
      </div>
    `;
  }

  function renderClassroomDialog(force = false) {
    if (!classroomDialogEl) return;
    const room = activeRoom;
    const joined = isJoinedPlayer();
    const hosting = isHostingRoom();
    let nextHtml = "";

    if ((joined || hosting) && !showHostJoinAsPlayerForm) {
      const shareUrl = buildJoinShareUrl(room.code);
      const students = Array.isArray(room.students) ? room.students : [];
      const rowsHtml = students.length
        ? students
            .map((st) => {
              const totalStars = Object.values(st.stationStars || {}).reduce(
                (acc, v) => acc + (Number(v) || 0),
                0,
              );
              const doneCount = (st.completedStationIds || []).length;
              const totalLevels = stations.length || 7;
              const isMe = activeStudent && st.id === activeStudent.id;
              return `
                <tr class="${isMe ? "is-self" : ""}">
                  <td>
                    <span class="cr-dot" style="background:${escapeHtml(st.color || "#3b82f6")}"></span>
                    <span>${escapeHtml(st.name)}${isMe ? escapeHtml(t("clYouSuffix")) : ""}</span>
                  </td>
                  <td>${doneCount >= totalLevels ? escapeHtml(t("clDoneStatus")) : escapeHtml(t("clLevelStatus", { lvl: st.unlockedLevel }))}</td>
                  <td>${doneCount}/${totalLevels}</td>
                  <td>${totalStars} ★</td>
                </tr>
              `;
            })
            .join("")
        : `<tr><td colspan="4" class="cr-empty-row">${escapeHtml(t("clEmptyStudents"))}</td></tr>`;

      let qrSvgHtml = "";
      try {
        qrSvgHtml = renderQrSvg(shareUrl, { sizePx: 124, quietModules: 2 });
      } catch {
        qrSvgHtml = "";
      }

      nextHtml = `
        <div class="cl-shell">
          <div class="cl-header">
            <div>
              <div class="cl-eyebrow">${escapeHtml(hosting ? t("clSessionHost") : t("clSessionJoined"))}</div>
              <h2 class="cl-title">${escapeHtml(room.title || `${t("clCodeLabel")} ${room.code}`)}</h2>
            </div>
            <div class="cl-header-actions">
              ${renderLangSwitchHtml("cl-lang")}
              <button type="button" class="cb-close-btn cl-close-btn" data-cl-close aria-label="Close">&times;</button>
            </div>
          </div>

          <div class="cl-code-card">
            <div class="cl-code-qr-row">
              <div class="cl-code-meta">
                <div class="cl-code-block">
                  <span class="cl-code-label">${escapeHtml(t("clIpadCode"))}</span>
                  <span class="cl-code-value">${escapeHtml(room.code)}</span>
                </div>
                <div class="cl-link-actions">
                  <button type="button" class="cl-btn cl-btn-primary" data-cl-copy-link>
                    ${escapeHtml(copiedLinkActive ? t("clLinkCopied") : t("clCopyLink"))}
                  </button>
                  <button type="button" class="cl-btn cl-btn-secondary" data-cl-refresh>
                    ${escapeHtml(t("clRefresh"))}
                  </button>
                </div>
                <div class="cl-share-url" title="${escapeHtml(shareUrl)}">${escapeHtml(shareUrl)}</div>
              </div>
              ${
                qrSvgHtml
                  ? `<div class="cl-qr-box" aria-label="QR ${escapeHtml(room.code)}">
                      ${qrSvgHtml}
                      <span class="cl-qr-caption">${escapeHtml(t("clScanIpad"))}</span>
                    </div>`
                  : ""
              }
            </div>
          </div>

          <div class="cl-setting-bar">
            <div>
              <div class="cl-setting-title">${escapeHtml(t("clSlapMode"))}</div>
              <div class="cl-setting-sub">
                ${escapeHtml(room.slapEnabled !== false ? t("clSlapOnSub") : t("clSlapOffSub"))}
              </div>
            </div>
            ${
              hosting
                ? `<button type="button" class="cl-toggle-pill ${room.slapEnabled !== false ? "is-on" : ""}" data-cl-toggle-slap aria-pressed="${room.slapEnabled !== false ? "true" : "false"}">${escapeHtml(room.slapEnabled !== false ? t("clOn") : t("clOff"))}</button>`
                : `<span class="cl-setting-badge ${room.slapEnabled !== false ? "is-on" : ""}">${escapeHtml(room.slapEnabled !== false ? t("clOn") : t("clOff"))}</span>`
            }
          </div>

          <div class="cl-setting-bar">
            <div>
              <div class="cl-setting-title">Kooperativ-Modus / Arcade</div>
              <div class="cl-setting-sub">
                ${escapeHtml(
                  room.cooperativeMode !== false
                    ? `Boosts für das Team${typeof room.classStarGoal === "number" ? ` · ${room.classStarsEarned || 0}/${room.classStarGoal} ★` : ""}`
                    : "Arcade-Chaos aktiv (Störer & Streiche)",
                )}
              </div>
            </div>
            ${
              hosting
                ? `<button type="button" class="cl-toggle-pill ${room.cooperativeMode !== false ? "is-on" : ""}" data-cl-toggle-cooperative aria-pressed="${room.cooperativeMode !== false ? "true" : "false"}">${escapeHtml(room.cooperativeMode !== false ? "Kooperativ" : "Arcade")}</button>`
                : `<span class="cl-setting-badge ${room.cooperativeMode !== false ? "is-on" : ""}">${escapeHtml(room.cooperativeMode !== false ? "Kooperativ" : "Arcade")}</span>`
            }
          </div>

          ${
            hosting
              ? (() => {
                  const round = room.round || { phase: "lobby", roundLevel: 1, durationSec: 420 };
                  const durMin = Math.max(2, Math.min(15, Math.round((round.durationSec || 420) / 60)));
                  const curLvl = round.roundLevel || 1;
                  const levelOpts = (stations.length ? stations : Array.from({ length: 7 }, (_, i) => ({ level: i + 1, title: `Level ${i + 1}`, isHardcore: i === 6 })))
                    .map((s) => {
                      const hc = s.isHardcore ? ` (${t("hardcoreBadge")})` : "";
                      return `<option value="${s.level}" ${curLvl === s.level ? "selected" : ""}>${escapeHtml(`Lvl ${s.level} · ${s.title}${hc}`)}</option>`;
                    })
                    .join("");
                  const phaseLabel =
                    round.phase === "running"
                      ? t("roundPhaseRunning")
                      : round.phase === "countdown"
                        ? t("roundPhaseCountdown")
                        : round.phase === "ended"
                          ? t("roundPhaseEnded")
                          : t("roundPhaseLobby");
                  const rawTasks = Array.isArray(analyticsData?.tasks)
                    ? analyticsData.tasks
                    : Array.isArray(analyticsData)
                      ? analyticsData
                      : [];
                  const analyticsRowsHtml = rawTasks
                    .slice(0, 12)
                    .map((row) => {
                      const attempts = Math.max(0, Number(row.attempts) || 0);
                      const acc =
                        typeof row.accuracyPct === "number"
                          ? Math.round(row.accuracyPct)
                          : typeof row.accuracy === "number"
                            ? Math.round(row.accuracy)
                            : attempts > 0
                              ? Math.round(((Number(row.correctCount) || 0) / attempts) * 100)
                              : 0;
                      const heatCls = acc >= 80 ? "is-good" : acc >= 55 ? "is-warn" : "is-bad";
                      const topWrong = row.topWrongAnswer || row.topDistractor || row.topWrong || "—";
                      const label = row.taskId || row.stationId || "Task";
                      return `
                        <tr>
                          <td class="cl-hm-task">${escapeHtml(label)}</td>
                          <td class="tabular-nums">${attempts}</td>
                          <td><span class="cl-hm-badge ${heatCls} tabular-nums">${acc}%</span></td>
                          <td class="cl-hm-wrong">${escapeHtml(String(topWrong))}</td>
                        </tr>
                      `;
                    })
                    .join("");
                  const analyticsBodyHtml = analyticsLoading
                    ? `<div class="cl-analytics-empty">Lade Analyse…</div>`
                    : analyticsError
                      ? `<div class="cl-analytics-empty">${escapeHtml(analyticsError)}</div>`
                      : rawTasks.length > 0
                        ? `<div class="cl-table-wrap cl-analytics-table-wrap">
                            <table class="cl-table cl-analytics-table">
                              <thead>
                                <tr>
                                  <th>Aufgabe</th>
                                  <th>Vers.</th>
                                  <th>Quote</th>
                                  <th>Häufigster Fehler</th>
                                </tr>
                              </thead>
                              <tbody>${analyticsRowsHtml}</tbody>
                            </table>
                          </div>`
                        : `<div class="cl-analytics-empty">Noch keine Antwortdaten vorhanden.</div>`;
                  return `
                    <div class="cl-round-panel">
                      <div class="cl-round-panel-head">
                        <span class="cl-setting-title">${escapeHtml(t("roundControlsTitle"))}</span>
                        <span class="cl-round-phase-tag is-${escapeHtml(round.phase || "lobby")}">${escapeHtml(phaseLabel)}</span>
                      </div>
                      <div class="cl-round-controls-grid">
                        <label class="cl-round-field">
                          <span>${escapeHtml(t("roundLevelLabel"))}</span>
                          <select class="cl-select" data-cl-round-level>${levelOpts}</select>
                        </label>
                        <label class="cl-round-field">
                          <span>${escapeHtml(t("roundDurationLabel"))}: <strong class="tabular-nums" data-cl-round-min-val>${escapeHtml(t("roundMinUnit", { min: durMin }))}</strong></span>
                          <input type="range" class="cl-range" min="2" max="15" step="1" value="${durMin}" data-cl-round-duration />
                        </label>
                      </div>
                      <div class="cl-round-actions">
                        <button type="button" class="cl-btn cl-btn-primary" data-cl-round-start>
                          ${escapeHtml(round.phase === "ended" ? t("roundRestartBtn") : t("roundStartBtn"))}
                        </button>
                        ${
                          round.phase === "running" || round.phase === "countdown"
                            ? `<button type="button" class="cl-btn cl-btn-secondary" data-cl-round-end>${escapeHtml(t("roundEndBtn"))}</button>`
                            : ""
                        }
                        ${
                          round.phase !== "lobby"
                            ? `<button type="button" class="cl-btn cl-btn-ghost" data-cl-round-lobby>${escapeHtml(t("roundLobbyBtn"))}</button>`
                            : ""
                        }
                      </div>
                    </div>

                    <div class="cl-analytics-panel">
                      <div class="cl-analytics-head">
                        <span class="cl-setting-title">Freeze &amp; Besprechen</span>
                        <button type="button" class="cl-btn ${room.freezeState?.active ? "cl-btn-primary" : "cl-btn-secondary"}" data-cl-toggle-freeze>
                          ${room.freezeState?.active ? "Fortsetzen" : "Alle iPads pausieren"}
                        </button>
                      </div>
                      <input type="text" class="cl-input" placeholder="Satz / Aufgabe zum Besprechen…" value="${escapeHtml(freezePromptDraft || room.freezeState?.promptDe || "")}" data-cl-freeze-prompt maxlength="200" />
                      <input type="text" class="cl-input" placeholder="Notiz für die Klasse (optional)…" value="${escapeHtml(freezeNoteDraft || room.freezeState?.note || "")}" data-cl-freeze-note maxlength="200" />
                    </div>

                    <div class="cl-analytics-panel">
                      <div class="cl-analytics-head">
                        <button type="button" class="cl-btn cl-btn-secondary cl-analytics-toggle" data-cl-toggle-analytics aria-expanded="${analyticsOpen ? "true" : "false"}">
                          ${analyticsOpen ? "Fehler-Heatmap ausblenden" : "Fehler-Heatmap anzeigen"}
                        </button>
                        ${
                          analyticsOpen
                            ? `<button type="button" class="cl-btn cl-btn-ghost cl-analytics-refresh" data-cl-refresh-analytics>${escapeHtml(t("clRefresh"))}</button>`
                            : ""
                        }
                      </div>
                      ${analyticsOpen ? analyticsBodyHtml : ""}
                    </div>
                  `;
                })()
              : ""
          }

          <div class="cl-roster-head">
            <span>${escapeHtml(t("clStudentsCount", { count: students.length }))}</span>
            ${
              joined
                ? `<button type="button" class="cl-link-btn" data-cl-customize>${escapeHtml(t("clCustomizeAvatar"))}</button>`
                : ""
            }
          </div>

          <div class="cl-table-wrap">
            <table class="cl-table">
              <thead>
                <tr>
                  <th>${escapeHtml(t("clColStudent"))}</th>
                  <th>${escapeHtml(t("clColStatus"))}</th>
                  <th>${escapeHtml(t("clColPlaces"))}</th>
                  <th>${escapeHtml(t("clColStars"))}</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>

          <div class="cl-analytics-panel">
            <div class="cl-analytics-head">
              <button type="button" class="cl-btn cl-btn-secondary cl-analytics-toggle" data-cl-toggle-baumeister aria-expanded="${baumeisterOpen ? "true" : "false"}">
                ${baumeisterOpen ? "Baumeister Studio ausblenden" : "Baumeister Studio"}
              </button>
            </div>
            ${renderBaumeisterPanelHtml()}
          </div>

          <div class="cl-footer">
            ${
              hosting && !joined
                ? `<button type="button" class="cl-btn cl-btn-secondary" data-cl-switch-student>${escapeHtml(t("clAlsoJoinPlayer"))}</button>`
                : `<button type="button" class="cl-btn cl-btn-primary" data-cl-goto-next>${escapeHtml(t("clGotoNextCourse"))}</button>`
            }
            <button type="button" class="cl-btn cl-btn-ghost" data-cl-leave>
              ${escapeHtml(hosting && !joined ? t("clCloseHost") : t("clLeaveClass"))}
            </button>
          </div>
        </div>
      `;
      if (!force && classroomDialogEl.innerHTML !== "" && nextHtml === lastClassroomDialogHtml) {
        return;
      }
      lastClassroomDialogHtml = nextHtml;
      classroomDialogEl.innerHTML = nextHtml;
      return;
    }

    const swatchesHtml = STUDENT_COLORS.map(
      (c) => `
        <button
          type="button"
          class="cl-swatch ${joinColorDraft === c.hex ? "is-active" : ""}"
          data-cl-color="${escapeHtml(c.hex)}"
          style="background:${escapeHtml(c.hex)}"
          aria-label="${escapeHtml(c.label)}"
        ></button>
      `,
    ).join("");

    nextHtml = `
      <div class="cl-shell">
        <div class="cl-header">
          <div>
            <div class="cl-eyebrow">${escapeHtml(t("clEyebrow"))}</div>
            <h2 class="cl-title">${escapeHtml(t("clTitle"))}</h2>
          </div>
          <div class="cl-header-actions">
            ${renderLangSwitchHtml("cl-lang")}
            <button type="button" class="cb-close-btn cl-close-btn" data-cl-close aria-label="Close">&times;</button>
          </div>
        </div>

        <div class="cl-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            class="cl-tab ${classroomTab === "join" ? "is-active" : ""}"
            aria-selected="${classroomTab === "join" ? "true" : "false"}"
            data-cl-tab="join"
          >
            ${escapeHtml(t("clJoinTab"))}
          </button>
          <button
            type="button"
            role="tab"
            class="cl-tab ${classroomTab === "host" ? "is-active" : ""}"
            aria-selected="${classroomTab === "host" ? "true" : "false"}"
            data-cl-tab="host"
          >
            ${escapeHtml(t("clHostTab"))}
          </button>
        </div>

        ${
          classroomTab === "join"
            ? `
          <form class="cl-form" data-cl-join-form>
            <label class="cl-field">
              <span>${escapeHtml(t("clCodeLabel"))}</span>
              <input
                type="text"
                name="code"
                class="cl-input cl-input-code"
                maxlength="8"
                autocomplete="off"
                autocapitalize="characters"
                placeholder="${escapeHtml(t("clCodePlaceholder"))}"
                value="${escapeHtml(joinCodeDraft)}"
                required
              />
            </label>

            <label class="cl-field">
              <span>${escapeHtml(t("clNameLabel"))}</span>
              <input
                type="text"
                name="name"
                class="cl-input"
                maxlength="16"
                autocomplete="given-name"
                placeholder="${escapeHtml(t("clNamePlaceholder"))}"
                value="${escapeHtml(joinNameDraft)}"
                required
              />
            </label>

            <div class="cl-field">
              <span>${escapeHtml(t("clColorLabel"))}</span>
              <div class="cl-swatches">${swatchesHtml}</div>
            </div>

            ${classroomError ? `<p class="cl-error" role="alert">${escapeHtml(classroomError)}</p>` : ""}

            <button type="submit" class="cl-btn cl-btn-primary cl-btn-lg">
              ${escapeHtml(t("clJoinSubmitBtn"))}
            </button>
          </form>
        `
            : `
          <form class="cl-form" data-cl-host-form>
            <p class="cl-lead">
              ${escapeHtml(t("clHostLead"))}
            </p>
            <label class="cl-field">
              <span>${escapeHtml(t("clHostTitleLabel"))}</span>
              <input
                type="text"
                name="title"
                class="cl-input"
                maxlength="40"
                placeholder="${escapeHtml(t("clHostTitlePlaceholder"))}"
                value="${escapeHtml(hostTitleDraft)}"
              />
            </label>

            <label class="cl-field">
              <span>${escapeHtml(t("roundDurationLabel"))}: <strong class="tabular-nums" data-cl-host-min-val>${escapeHtml(t("roundMinUnit", { min: hostDurationMinDraft }))}</strong></span>
              <input
                type="range"
                name="durationMin"
                class="cl-range"
                min="2"
                max="15"
                step="1"
                value="${hostDurationMinDraft}"
              />
            </label>

            <label class="cl-toggle-row">
              <input
                type="checkbox"
                name="slapEnabled"
                ${hostSlapEnabledDraft ? "checked" : ""}
              />
              <span>${escapeHtml(t("clAllowSlapLabel"))}</span>
            </label>

            ${classroomError ? `<p class="cl-error" role="alert">${escapeHtml(classroomError)}</p>` : ""}

            <button type="submit" class="cl-btn cl-btn-primary cl-btn-lg">
              ${escapeHtml(t("clCreateBtn"))}
            </button>
          </form>
        `
        }
      </div>
    `;
    if (!force && classroomDialogEl.innerHTML !== "" && nextHtml === lastClassroomDialogHtml) {
      return;
    }
    lastClassroomDialogHtml = nextHtml;
    classroomDialogEl.innerHTML = nextHtml;
  }

  function renderGrammarDialog() {
    if (!grammarDialogEl) return;
    const station = stations.find((s) => s.id === currentStationId);
    if (!station) return;

    const prog = getProgressState();
    const isLocked = !station.isHardcore && station.level > (prog.unlockedLevel || 1);
    const totalTasks = station.tasks?.length || 0;

    if (isLocked) {
      const neededLvl = Math.max(1, station.level - 1);
      grammarDialogEl.innerHTML = `
        <div class="gr-shell">
          <div class="gr-header">
            <div>
              <div class="gr-level-tag is-locked">Level ${station.level} · Locked</div>
              <h2 class="gr-title">${escapeHtml(station.title)}</h2>
              <p class="gr-topic">${escapeHtml(station.topicDe)} · ${escapeHtml(station.placeName)}</p>
            </div>
            <button type="button" class="cb-close-btn gr-close-btn" data-gr-close aria-label="Close">&times;</button>
          </div>
          <div class="gr-locked-box">
            <p class="gr-locked-copy">
              Complete <strong>Level ${neededLvl}</strong> first to unlock this German grammar station!
            </p>
            <button type="button" class="cl-btn cl-btn-primary cl-btn-lg" data-gr-goto-unlocked>
              Go to Level ${prog.unlockedLevel || 1}
            </button>
          </div>
        </div>
      `;
      return;
    }

    if (stationSummary) {
      const { evaluation, unlockedNextLevel } = stationSummary;
      const nextStation = stations.find((s) => s.level === station.level + 1) || null;
      const starsStr =
        evaluation.stars > 0
          ? "★".repeat(evaluation.stars) + "☆".repeat(Math.max(0, 3 - evaluation.stars))
          : "☆☆☆";

      grammarDialogEl.innerHTML = `
        <div class="gr-shell">
          <div class="gr-header">
            <div>
              <div class="gr-level-tag">Level ${station.level} of ${stations.length}</div>
              <h2 class="gr-title">${escapeHtml(station.title)}</h2>
              <p class="gr-topic">${escapeHtml(station.topicDe)}</p>
            </div>
            <button type="button" class="cb-close-btn gr-close-btn" data-gr-close aria-label="Close">&times;</button>
          </div>

          <div class="gr-summary">
            <div class="gr-stars ${evaluation.passed ? "is-pass" : "is-retry"}">${starsStr}</div>
            <h3 class="gr-summary-title">
              ${
                evaluation.passed
                  ? unlockedNextLevel && nextStation
                    ? `Level ${nextStation.level} Unlocked!`
                    : "Station Complete!"
                  : "Almost there — try again!"
              }
            </h3>
            <p class="gr-summary-sub">
              You answered <strong>${evaluation.correctCount} of ${evaluation.totalTasks}</strong> correctly
              ${evaluation.passed ? "" : `(need ${station.passingScore} to unlock Level ${station.level + 1})`}.
            </p>

            <div class="gr-footer-actions">
              ${
                evaluation.passed && nextStation
                  ? `<button type="button" class="cl-btn cl-btn-primary cl-btn-lg" data-gr-goto-station="${escapeHtml(nextStation.id)}">Go to Level ${nextStation.level}: ${escapeHtml(nextStation.title)}</button>`
                  : ""
              }
              <button type="button" class="cl-btn ${evaluation.passed && nextStation ? "cl-btn-secondary" : "cl-btn-primary"} cl-btn-lg" data-gr-retry>
                ${evaluation.passed ? "Practice Again" : "Try Again"}
              </button>
            </div>
          </div>
        </div>
      `;
      return;
    }

    const task = station.tasks[currentTaskIndex];
    if (!task) return;

    const stepsHtml = station.tasks
      .map((t, idx) => {
        const cls =
          idx < currentTaskIndex ? "is-done" : idx === currentTaskIndex ? "is-current" : "";
        return `<span class="gr-step-seg ${cls}"></span>`;
      })
      .join("");

    const promptHtml = escapeHtml(task.promptDe).replace(
      "___",
      `<span class="gr-blank">${
        checkedCurrentTask?.correct
          ? escapeHtml(checkedCurrentTask.correctAnswerDisplay)
          : "____"
      }</span>`,
    );

    let interactionHtml = "";
    if (task.kind === "choice") {
      const chosenVal = answersByTask[task.id];
      const optsHtml = task.options
        .map((opt) => {
          let stateCls = "";
          if (checkedCurrentTask) {
            if (opt === checkedCurrentTask.correctAnswerDisplay) stateCls = "is-correct";
            else if (opt === chosenVal && !checkedCurrentTask.correct) stateCls = "is-wrong";
          } else if (chosenVal === opt) {
            stateCls = "is-selected";
          }
          return `
            <button
              type="button"
              class="gr-option-btn ${stateCls}"
              data-gr-option="${escapeHtml(opt)}"
              ${checkedCurrentTask ? "disabled" : ""}
            >
              ${escapeHtml(opt)}
            </button>
          `;
        })
        .join("");
      interactionHtml = `<div class="gr-options-grid">${optsHtml}</div>`;
    } else {
      const selectedWords = selectedTileIndices.map((i) => task.tiles[i]);
      const builtHtml = selectedWords.length
        ? selectedWords
            .map(
              (word, orderIdx) => `
                <button
                  type="button"
                  class="gr-tile-btn is-placed"
                  data-gr-remove-pos="${orderIdx}"
                  ${checkedCurrentTask ? "disabled" : ""}
                >
                  ${escapeHtml(word)}
                </button>
              `,
            )
            .join("")
        : `<span class="gr-tray-placeholder">Tap word tiles below in the right German word order…</span>`;

      const bankHtml = task.tiles
        .map((word, idx) => {
          const used = selectedTileIndices.includes(idx);
          return `
            <button
              type="button"
              class="gr-tile-btn ${used ? "is-used" : ""}"
              data-gr-pick-tile="${idx}"
              ${used || checkedCurrentTask ? "disabled" : ""}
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
          !checkedCurrentTask
            ? `
          <div class="gr-word-actions">
            <button type="button" class="cl-btn cl-btn-secondary" data-gr-clear-tiles ${
              selectedWords.length ? "" : "disabled"
            }>
              Clear
            </button>
            <button type="button" class="cl-btn cl-btn-primary" data-gr-check-tiles ${
              selectedWords.length === task.tiles.length ? "" : "disabled"
            }>
              Check Sentence
            </button>
          </div>
        `
            : ""
        }
      `;
    }

    const feedbackHtml = checkedCurrentTask
      ? `
        <div class="gr-feedback ${checkedCurrentTask.correct ? "is-pass" : "is-fail"}">
          <div class="gr-feedback-head">
            ${checkedCurrentTask.correct ? "Richtig!" : `Lösung: ${escapeHtml(checkedCurrentTask.correctAnswerDisplay)}`}
          </div>
          <div class="gr-feedback-body">${escapeHtml(checkedCurrentTask.explanation)}</div>
        </div>
        <button type="button" class="cl-btn cl-btn-primary cl-btn-lg" data-gr-next ${busySubmit ? "disabled" : ""}>
          ${
            currentTaskIndex + 1 >= totalTasks
              ? busySubmit
                ? "Checking Level…"
                : "Finish Level"
              : "Next Task →"
          }
        </button>
      `
      : "";

    grammarDialogEl.innerHTML = `
      <div class="gr-shell">
        <div class="gr-header">
          <div>
            <div class="gr-level-tag">Level ${station.level} of ${stations.length} · ${escapeHtml(station.placeName)}</div>
            <h2 class="gr-title">${escapeHtml(station.title)}</h2>
            <p class="gr-topic">${escapeHtml(station.topicDe)}</p>
          </div>
          <button type="button" class="cb-close-btn gr-close-btn" data-gr-close aria-label="Close">&times;</button>
        </div>

        <div class="gr-progress-row">
          <div class="gr-steps">${stepsHtml}</div>
          <span class="gr-step-label">Task ${currentTaskIndex + 1} / ${totalTasks}</span>
        </div>

        <div class="gr-prompt-card">
          <div class="gr-prompt-de">${promptHtml}</div>
          <div class="gr-hint-row">
            <button type="button" class="cl-link-btn" data-gr-toggle-hint>
              ${showHint ? "Hide Tip" : "Grammar Tip"}
            </button>
            ${showHint ? `<span class="gr-hint-text">${escapeHtml(task.promptHint)}</span>` : ""}
          </div>
        </div>

        ${interactionHtml}
        ${feedbackHtml}
      </div>
    `;
  }

  async function refreshRoomFromServer(code = activeRoom?.code) {
    if (!code) return null;
    try {
      const res = await fetch(`/api/classroom/${encodeURIComponent(code)}`, {
        credentials: "same-origin",
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.ok || !data.room) return null;
      activeRoom = data.room;
      if (isJoinedPlayer() && activeStudent?.id) {
        const updatedSelf = data.room.students?.find((s) => s.id === activeStudent.id);
        if (updatedSelf) activeStudent = updatedSelf;
      }
      if (Array.isArray(data.stations) && data.stations.length) {
        stations = data.stations;
      }
      persistUiDraft();
      syncHud();
      if (data.room.round) {
        onRoundStateChanged?.({
          round: data.room.round,
          serverNow: data.room.serverNow || Date.now(),
          room: data.room,
        });
      }
      if (data.room.freezeState) {
        onFreezeStateChanged?.({
          freezeState: data.room.freezeState,
          room: data.room,
        });
      }
      if (classroomDialogEl?.open) {
        renderClassroomDialog();
      }
      return data.room;
    } catch {
      return null;
    }
  }

  async function joinRoomAsStudent({ code, name, color, studentId, token }) {
    const cleanCode = normalizeCode(code);
    const cleanName = String(name || "").trim();
    classroomError = "";
    try {
      const headers = buildHeaders({
        "content-type": "application/json",
        "x-meadow-client": "1",
      });
      if (token || studentToken) {
        headers.Authorization = `Bearer ${token || studentToken}`;
      }
      const res = await fetch(`/api/classroom/${encodeURIComponent(cleanCode)}/join`, {
        method: "POST",
        credentials: "same-origin",
        headers,
        body: JSON.stringify({
          name: cleanName,
          color: color || joinColorDraft,
          ...(studentId ? { studentId } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        classroomError =
          res.status === 404
            ? t("clCodeNotFound", { code: cleanCode })
            : data?.error || t("clJoinFailed");
        if (classroomDialogEl?.open) renderClassroomDialog();
        return { ok: false, error: classroomError };
      }

      if (Array.isArray(data.stations) && data.stations.length) {
        stations = data.stations;
      }
      activeRole = "student";
      if (typeof data.isHost === "boolean") {
        hasHostCapability = data.isHost;
      }
      activeRoom = data.room;
      activeStudent = data.student;
      studentToken = data.studentToken || studentToken || null;
      showHostJoinAsPlayerForm = false;
      joinCodeDraft = data.room.code;
      joinNameDraft = data.student.name;
      joinColorDraft = data.student.color || joinColorDraft;
      persistUiDraft();
      emitSessionChange(true);
      return { ok: true, student: data.student, room: data.room };
    } catch {
      classroomError = t("clNetJoinError");
      if (classroomDialogEl?.open) renderClassroomDialog();
      return { ok: false, error: classroomError };
    }
  }

  async function createClassAsHost(title, slapEnabled = true, durationMin = hostDurationMinDraft) {
    classroomError = "";
    try {
      const res = await fetch("/api/classroom/create", {
        method: "POST",
        credentials: "same-origin",
        headers: buildHeaders({
          "content-type": "application/json",
          "x-meadow-client": "1",
        }),
        body: JSON.stringify({
          title,
          slapEnabled: Boolean(slapEnabled),
          durationSec: Math.max(120, Math.min(900, Math.round((Number(durationMin) || 7) * 60))),
          roundLevel: hostRoundLevelDraft,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        classroomError = data?.error || t("clCreateFailed");
        if (classroomDialogEl?.open) renderClassroomDialog();
        return { ok: false, error: classroomError };
      }
      if (Array.isArray(data.stations) && data.stations.length) {
        stations = data.stations;
      }
      activeRole = "host";
      hasHostCapability = true;
      activeRoom = data.room;
      activeStudent = null;
      studentToken = null;
      hostToken = data.hostToken || null;
      showHostJoinAsPlayerForm = false;
      joinCodeDraft = data.room.code;
      persistUiDraft();
      emitSessionChange(true);
      onRoomSettingsChanged?.({ slapEnabled: data.room.slapEnabled !== false, room: data.room });
      if (data.room.round) {
        onRoundStateChanged?.({
          round: data.room.round,
          serverNow: data.room.serverNow || Date.now(),
          room: data.room,
        });
      }
      if (classroomDialogEl?.open) renderClassroomDialog();
      return { ok: true, room: data.room };
    } catch {
      classroomError = t("clNetCreateError");
      if (classroomDialogEl?.open) renderClassroomDialog();
      return { ok: false, error: classroomError };
    }
  }

  async function toggleHostSlapSetting() {
    if (!isHostingRoom() || !activeRoom?.code) return null;
    const nextSlap = activeRoom.slapEnabled === false;
    try {
      const headers = buildHeaders({
        "content-type": "application/json",
        "x-meadow-client": "1",
      });
      if (hostToken) {
        headers.Authorization = `Bearer ${hostToken}`;
      }
      const res = await fetch(`/api/classroom/${encodeURIComponent(activeRoom.code)}/settings`, {
        method: "POST",
        credentials: "same-origin",
        headers,
        body: JSON.stringify({ slapEnabled: nextSlap }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok || !data.room) {
        onShowToast?.(data?.error || t("clSettingsFailed"));
        return null;
      }
      activeRoom = data.room;
      persistUiDraft();
      onRoomSettingsChanged?.({ slapEnabled: data.room.slapEnabled !== false, room: data.room });
      onShowToast?.(
        data.room.slapEnabled !== false ? t("clSlapToastOn") : t("clSlapToastOff"),
      );
      if (classroomDialogEl?.open) renderClassroomDialog();
      return data.room;
    } catch {
      return null;
    }
  }

  async function toggleHostCooperativeSetting() {
    if (!isHostingRoom() || !activeRoom?.code) return null;
    const nextCoop = activeRoom.cooperativeMode === false;
    try {
      const headers = buildHeaders({
        "content-type": "application/json",
        "x-meadow-client": "1",
      });
      if (hostToken) {
        headers.Authorization = `Bearer ${hostToken}`;
      }
      const res = await fetch("/api/classroom/cooperative", {
        method: "POST",
        credentials: "same-origin",
        headers,
        body: JSON.stringify({
          code: activeRoom.code,
          cooperativeMode: nextCoop,
          enabled: nextCoop,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        onShowToast?.(data?.error || t("clSettingsFailed"));
        return null;
      }
      if (data.room) {
        activeRoom = data.room;
      } else {
        activeRoom = { ...activeRoom, cooperativeMode: nextCoop };
      }
      persistUiDraft();
      onRoomSettingsChanged?.({
        slapEnabled: activeRoom.slapEnabled !== false,
        cooperativeMode: activeRoom.cooperativeMode !== false,
        room: activeRoom,
      });
      onShowToast?.(
        activeRoom.cooperativeMode !== false
          ? "Kooperativ-Modus aktiviert"
          : "Arcade-Chaos-Modus aktiviert",
      );
      if (classroomDialogEl?.open) renderClassroomDialog(true);
      return activeRoom;
    } catch {
      onShowToast?.(t("clSettingsFailed"));
      return null;
    }
  }

  async function fetchHostAnalytics() {
    if (!isHostingRoom() || !activeRoom?.code) return null;
    analyticsLoading = true;
    analyticsError = "";
    if (classroomDialogEl?.open) renderClassroomDialog(true);
    try {
      const headers = buildHeaders({ "x-meadow-client": "1" });
      if (hostToken) {
        headers.Authorization = `Bearer ${hostToken}`;
      }
      const res = await fetch(
        `/api/classroom/analytics?code=${encodeURIComponent(activeRoom.code)}`,
        {
          credentials: "same-origin",
          headers,
        },
      );
      if (!res.ok) {
        analyticsData = null;
        analyticsError = res.status === 404 ? "Analyse noch nicht verfügbar." : "Analyse konnte nicht geladen werden.";
        return null;
      }
      const data = await res.json().catch(() => null);
      if (!data || data.ok === false) {
        analyticsData = null;
        analyticsError = data?.error || "Keine Analysedaten verfügbar.";
        return null;
      }
      analyticsData = data.analytics || data;
      analyticsError = "";
      return analyticsData;
    } catch {
      analyticsData = null;
      analyticsError = "Analyse derzeit nicht erreichbar.";
      return null;
    } finally {
      analyticsLoading = false;
      if (classroomDialogEl?.open) renderClassroomDialog(true);
    }
  }

  async function setFreezeState(params = {}) {
    if (!isHostingRoom() || !activeRoom?.code) return { ok: false };
    try {
      const headers = buildHeaders({
        "content-type": "application/json",
        "x-meadow-client": "1",
      });
      if (hostToken) {
        headers.Authorization = `Bearer ${hostToken}`;
      }
      const res = await fetch(`/api/classroom/${encodeURIComponent(activeRoom.code)}/freeze`, {
        method: "POST",
        credentials: "same-origin",
        headers,
        body: JSON.stringify(params),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        onShowToast?.(data?.error || t("clSettingsFailed"));
        return { ok: false, error: data?.error };
      }
      if (data.room) {
        activeRoom = data.room;
      } else if (data.freezeState) {
        activeRoom = { ...activeRoom, freezeState: data.freezeState };
      }
      onFreezeStateChanged?.({
        freezeState: data.freezeState || activeRoom?.freezeState,
        room: activeRoom,
      });
      if (classroomDialogEl?.open) renderClassroomDialog(true);
      return { ok: true, freezeState: data.freezeState || activeRoom?.freezeState, room: activeRoom };
    } catch {
      onShowToast?.(t("clSettingsFailed"));
      return { ok: false };
    }
  }

  function handleFreezeStateMessage(msg) {
    if (!msg || !msg.freezeState) return;
    if (activeRoom && (!msg.roomCode || activeRoom.code === msg.roomCode)) {
      activeRoom = {
        ...activeRoom,
        ...(msg.room && typeof msg.room === "object" ? msg.room : {}),
        freezeState: msg.freezeState,
      };
      if (classroomDialogEl?.open) {
        renderClassroomDialog();
      }
    }
    onFreezeStateChanged?.({
      freezeState: msg.freezeState,
      room: activeRoom,
    });
  }

  async function publishBaumeisterChallenge() {
    bmError = "";
    if (!bmTitleDraft.trim()) {
      bmError = "Bitte einen Titel eingeben.";
      renderClassroomDialog(true);
      return;
    }
    if (!bmItemsDraft.length) {
      bmError = "Bitte mindestens 1 Aufgabe hinzufügen.";
      renderClassroomDialog(true);
      return;
    }
    bmBusy = true;
    renderClassroomDialog(true);
    try {
      const res = await fetch("/api/baumeister", {
        method: "POST",
        credentials: "same-origin",
        headers: buildHeaders({ "content-type": "application/json", "x-meadow-client": "1" }),
        body: JSON.stringify({
          title: bmTitleDraft.trim(),
          biome: bmBiomeDraft,
          authorName: activeStudent?.name || (isHostingRoom() ? "Lehrer" : "Baumeister"),
          roomCode: activeRoom?.code || undefined,
          items: bmItemsDraft,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !data.challenge) {
        bmError = data?.error || "Challenge konnte nicht erstellt werden.";
      } else {
        bmCreatedCode = data.challenge.code;
        bmLoadCode = data.challenge.code;
        bmActiveChallenge = data.challenge;
        bmItemsDraft = [];
        onShowToast?.(`Baumeister-Code: ${bmCreatedCode}`);
      }
    } catch {
      bmError = "Netzwerkfehler beim Erstellen.";
    } finally {
      bmBusy = false;
      renderClassroomDialog(true);
    }
  }

  async function loadBaumeisterChallenge(code) {
    const clean = normalizeCode(code).slice(0, 6);
    bmLoadCode = clean;
    bmError = "";
    bmPlayFeedback = "";
    if (clean.length !== 6) {
      bmError = "Bitte einen 6-stelligen Code eingeben.";
      renderClassroomDialog(true);
      return;
    }
    bmBusy = true;
    renderClassroomDialog(true);
    try {
      const res = await fetch(`/api/baumeister/${encodeURIComponent(clean)}`, { credentials: "same-origin" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !data.challenge) {
        bmError = data?.error || "Challenge nicht gefunden.";
        bmActiveChallenge = null;
      } else {
        bmActiveChallenge = data.challenge;
        bmPlayIdx = 0;
      }
    } catch {
      bmError = "Netzwerkfehler beim Laden.";
    } finally {
      bmBusy = false;
      renderClassroomDialog(true);
    }
  }

  async function loadBaumeisterStats(code) {
    const clean = normalizeCode(code).slice(0, 6);
    bmLoadCode = clean;
    bmError = "";
    if (clean.length !== 6) {
      bmError = "Bitte einen 6-stelligen Code eingeben.";
      renderClassroomDialog(true);
      return;
    }
    bmBusy = true;
    renderClassroomDialog(true);
    try {
      const res = await fetch(`/api/baumeister/${encodeURIComponent(clean)}/stats`, { credentials: "same-origin" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        bmError = data?.error || "Statistik nicht gefunden.";
        bmStats = null;
      } else {
        bmStats = data;
      }
    } catch {
      bmError = "Netzwerkfehler beim Laden der Statistik.";
    } finally {
      bmBusy = false;
      renderClassroomDialog(true);
    }
  }

  async function recordBaumeisterStumble(code, itemId, correct) {
    try {
      await fetch(`/api/baumeister/${encodeURIComponent(code)}/stumble`, {
        method: "POST",
        credentials: "same-origin",
        headers: buildHeaders({ "content-type": "application/json", "x-meadow-client": "1" }),
        body: JSON.stringify({ itemId, correct: Boolean(correct) }),
      });
    } catch {
      // Non-fatal analytics write
    }
  }

  async function controlRound(action, opts = {}) {
    if (!isHostingRoom() || !activeRoom?.code) return { ok: false };
    try {
      const headers = buildHeaders({
        "content-type": "application/json",
        "x-meadow-client": "1",
      });
      if (hostToken) {
        headers.Authorization = `Bearer ${hostToken}`;
      }
      const res = await fetch(`/api/classroom/${encodeURIComponent(activeRoom.code)}/round`, {
        method: "POST",
        credentials: "same-origin",
        headers,
        body: JSON.stringify({
          action,
          ...(opts.durationSec !== undefined ? { durationSec: opts.durationSec } : {}),
          ...(opts.roundLevel !== undefined ? { roundLevel: opts.roundLevel } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok || !data.room) {
        onShowToast?.(data?.error || t("clSettingsFailed"));
        return { ok: false, error: data?.error };
      }
      activeRoom = data.room;
      persistUiDraft();
      if (data.room.round) {
        onRoundStateChanged?.({
          round: data.room.round,
          serverNow: data.room.serverNow || Date.now(),
          room: data.room,
        });
      }
      if (classroomDialogEl?.open) renderClassroomDialog();
      return { ok: true, room: data.room };
    } catch {
      return { ok: false };
    }
  }

  async function recordRoundFinish({ elapsedSec, stars } = {}) {
    if (!isJoinedPlayer() || !activeRoom?.code || !activeStudent?.id) return { ok: false };
    try {
      const headers = buildHeaders({
        "content-type": "application/json",
        "x-meadow-client": "1",
      });
      if (studentToken) {
        headers.Authorization = `Bearer ${studentToken}`;
      }
      const res = await fetch(`/api/classroom/${encodeURIComponent(activeRoom.code)}/finish-round`, {
        method: "POST",
        credentials: "same-origin",
        headers,
        body: JSON.stringify({
          studentId: activeStudent.id,
          elapsedSec,
          stars,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) return { ok: false, error: data?.error };
      if (data.room) {
        activeRoom = data.room;
        if (data.room.round) {
          onRoundStateChanged?.({
            round: data.room.round,
            serverNow: data.room.serverNow || Date.now(),
            room: data.room,
          });
        }
      }
      return { ok: true, finisher: data.finisher, room: data.room };
    } catch {
      return { ok: false };
    }
  }

  async function addLoungeBonus(points = 15) {
    if (!isJoinedPlayer() || !activeRoom?.code || !activeStudent?.id) return { ok: false };
    try {
      const headers = buildHeaders({
        "content-type": "application/json",
        "x-meadow-client": "1",
      });
      if (studentToken) {
        headers.Authorization = `Bearer ${studentToken}`;
      }
      const res = await fetch(`/api/classroom/${encodeURIComponent(activeRoom.code)}/lounge-bonus`, {
        method: "POST",
        credentials: "same-origin",
        headers,
        body: JSON.stringify({
          studentId: activeStudent.id,
          points,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) return { ok: false };
      if (data.student) activeStudent = data.student;
      if (data.room) {
        activeRoom = data.room;
        if (data.room.round) {
          onRoundStateChanged?.({
            round: data.room.round,
            serverNow: data.room.serverNow || Date.now(),
            room: data.room,
          });
        }
      }
      return { ok: true, student: data.student, room: data.room };
    } catch {
      return { ok: false };
    }
  }

  async function checkCurrentTaskAnswer(answerVal) {
    const station = stations.find((s) => s.id === currentStationId);
    const task = station?.tasks?.[currentTaskIndex];
    if (!station || !task || checkedCurrentTask) return;

    answersByTask[task.id] = answerVal;
    try {
      const res = await fetch("/api/grammar/check-task", {
        method: "POST",
        credentials: "same-origin",
        headers: buildHeaders({
          "content-type": "application/json",
          "x-meadow-client": "1",
        }),
        body: JSON.stringify({
          stationId: station.id,
          taskId: task.id,
          answer: answerVal,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) return;
      checkedCurrentTask = {
        correct: Boolean(data.correct),
        explanation: data.explanation || "",
        correctAnswerDisplay: data.correctAnswerDisplay || "",
      };
      playGrammarFeedbackTone(checkedCurrentTask.correct);
      renderGrammarDialog();
    } catch {
      // Ignore transient hiccup
    }
  }

  async function finishStationAttempt() {
    const station = stations.find((s) => s.id === currentStationId);
    if (!station || busySubmit) return;
    busySubmit = true;
    renderGrammarDialog();

    try {
      if (isJoinedPlayer()) {
        const headers = buildHeaders({
          "content-type": "application/json",
          "x-meadow-client": "1",
        });
        if (studentToken) {
          headers.Authorization = `Bearer ${studentToken}`;
        }
        const res = await fetch(
          `/api/classroom/${encodeURIComponent(activeRoom.code)}/submit`,
          {
            method: "POST",
            credentials: "same-origin",
            headers,
            body: JSON.stringify({
              studentId: activeStudent.id,
              stationId: station.id,
              answers: answersByTask,
            }),
          },
        );
        const data = await res.json();
        if (res.ok && data?.ok) {
          activeStudent = data.student;
          activeRoom = data.room;
          persistUiDraft();
          stationSummary = {
            evaluation: data.evaluation,
            unlockedNextLevel: Boolean(data.unlockedNextLevel),
          };
          emitSessionChange(false);
          if (data.unlockedNextLevel) {
            onShowToast?.(t("clLevelUnlockedToast", { lvl: Math.min(stations.length, activeStudent.unlockedLevel) }));
          }
        } else {
          onShowToast?.(data?.error || t("clSubmitAuthError"));
        }
      } else {
        const res = await fetch("/api/grammar/complete-solo", {
          method: "POST",
          credentials: "same-origin",
          headers: buildHeaders({
            "content-type": "application/json",
            "x-meadow-client": "1",
          }),
          body: JSON.stringify({
            stationId: station.id,
            answers: answersByTask,
          }),
        });
        const data = await res.json();
        if (res.ok && data?.ok) {
          const ev = data.evaluation;
          let unlockedNextLevel = false;
          if (ev.passed) {
            if (!soloProgress.completedStationIds.includes(station.id)) {
              soloProgress.completedStationIds.push(station.id);
            }
            const prevStars = soloProgress.stationStars[station.id] || 0;
            if (ev.stars > prevStars) soloProgress.stationStars[station.id] = ev.stars;
            if (station.level >= soloProgress.unlockedLevel && soloProgress.unlockedLevel < stations.length + 1) {
              soloProgress.unlockedLevel = Math.min(stations.length + 1, station.level + 1);
              unlockedNextLevel = true;
            }
            persistSoloProgress();
          }
          stationSummary = { evaluation: ev, unlockedNextLevel };
          emitSessionChange(false);
        }
      }
    } finally {
      busySubmit = false;
      renderGrammarDialog();
    }
  }

  function openClassroomDialog(initialTab = "join", prefillCode = "", opts = {}) {
    if (prefillCode) joinCodeDraft = normalizeCode(prefillCode);
    showHostJoinAsPlayerForm = Boolean(opts.showJoinForm);
    classroomTab = initialTab;
    if (!opts.preserveError) {
      classroomError = "";
    }
    renderClassroomDialog();
    if (!classroomDialogEl.open) {
      try {
        classroomDialogEl.showModal();
      } catch {
        classroomDialogEl.setAttribute("open", "");
      }
    }
    if (isJoinedPlayer() || isHostingRoom()) {
      void refreshRoomFromServer();
      if (roomRefreshTimer) clearInterval(roomRefreshTimer);
      roomRefreshTimer = setInterval(() => {
        if (classroomDialogEl.open && (isJoinedPlayer() || isHostingRoom())) {
          void refreshRoomFromServer();
        }
      }, 4_500);
    }
  }

  function openStationChallenge(stationId) {
    const station = stations.find((s) => s.id === stationId);
    if (!station || !grammarDialogEl) return false;
    currentStationId = station.id;
    currentTaskIndex = 0;
    answersByTask = {};
    checkedCurrentTask = null;
    showHint = false;
    selectedTileIndices = [];
    stationSummary = null;
    busySubmit = false;
    renderGrammarDialog();
    if (!grammarDialogEl.open) {
      grammarDialogEl.showModal();
    }
    return true;
  }

  function handleRoomProgressMessage(msg) {
    if (!msg || msg.type !== "classroom_progress" || !msg.room) return;
    if (!activeRoom || activeRoom.code !== msg.room.code) return;
    activeRoom = msg.room;
    if (isJoinedPlayer() && activeStudent?.id && msg.student?.id === activeStudent.id) {
      activeStudent = msg.student;
      persistUiDraft();
      emitSessionChange(false);
    } else {
      syncHud();
    }
    if (classroomDialogEl?.open) {
      renderClassroomDialog();
    }
  }

  function handleRoomSettingsMessage(msg) {
    if (!msg || typeof msg.slapEnabled !== "boolean") return;
    if (activeRoom && (!msg.roomCode || activeRoom.code === msg.roomCode)) {
      activeRoom = {
        ...activeRoom,
        ...(msg.room && typeof msg.room === "object" ? msg.room : {}),
        slapEnabled: msg.slapEnabled,
      };
      persistUiDraft();
      if (classroomDialogEl?.open) {
        renderClassroomDialog();
      }
    }
    onRoomSettingsChanged?.({ slapEnabled: msg.slapEnabled, room: activeRoom });
  }

  function handleRoundStateMessage(msg) {
    if (!msg || !msg.round) return;
    if (activeRoom && (!msg.roomCode || activeRoom.code === msg.roomCode)) {
      activeRoom = {
        ...activeRoom,
        ...(msg.room && typeof msg.room === "object" ? msg.room : {}),
        round: msg.round,
      };
      if (classroomDialogEl?.open) {
        renderClassroomDialog();
      }
    }
    onRoundStateChanged?.({
      round: msg.round,
      serverNow: msg.serverNow || Date.now(),
      room: activeRoom,
    });
  }

  async function leaveClassroomSession() {
    activeRole = null;
    hasHostCapability = false;
    activeRoom = null;
    activeStudent = null;
    hostToken = null;
    studentToken = null;
    showHostJoinAsPlayerForm = false;
    persistUiDraft();
    emitSessionChange(true);
    try {
      await fetch("/api/classroom/leave", {
        method: "POST",
        credentials: "same-origin",
        headers: buildHeaders({
          "content-type": "application/json",
          "x-meadow-client": "1",
        }),
        body: "{}",
      });
    } catch {
      // Non-fatal
    }
  }

  async function init({ initialJoinCode = "" } = {}) {
    try {
      const sessRes = await fetch("/api/classroom/session", { credentials: "same-origin" });
      if (sessRes.ok) {
        const sData = await sessRes.json();
        if (sData?.ok && Array.isArray(sData.stations) && sData.stations.length) {
          stations = sData.stations;
        }
        if (sData?.ok && sData.authenticated && sData.room) {
          activeRoom = sData.room;
          hasHostCapability = Boolean(sData.isHost);
          activeStudent = sData.isStudent && sData.student ? sData.student : null;
          activeRole = activeStudent ? "student" : hasHostCapability ? "host" : null;
          joinCodeDraft = activeRoom.code;
          if (activeStudent?.name) joinNameDraft = activeStudent.name;
          if (activeStudent?.color) joinColorDraft = activeStudent.color;
          persistUiDraft();
        }
      }
    } catch {
      // ignore offline
    }

    if (!stations.length) {
      try {
        const res = await fetch("/api/grammar/stations");
        if (res.ok) {
          const data = await res.json();
          if (data?.ok && Array.isArray(data.stations)) {
            stations = data.stations;
          }
        }
      } catch {
        // ignore offline
      }
    }

    const cleanUrlCode = normalizeCode(initialJoinCode);
    if (cleanUrlCode.length >= 4) {
      if (isJoinedPlayer() && activeRoom?.code === cleanUrlCode) {
        emitSessionChange(true);
        onShowToast?.(t("clWelcomeBack", { name: activeStudent.name, code: activeRoom.code }));
        const target = getNextTargetStation();
        if (target) setTimeout(() => onFocusStation?.(target.id), 450);
        return stations;
      }
      if (isHostingRoom() && activeRoom?.code === cleanUrlCode) {
        emitSessionChange(true);
        openClassroomDialog("join", cleanUrlCode);
        return stations;
      }
      // Read-only check so ?join=CODE never overwrites or destroys an active Teacher Host session
      let found = false;
      try {
        const res = await fetch(`/api/classroom/${encodeURIComponent(cleanUrlCode)}`, {
          credentials: "same-origin",
        });
        if (res.ok) {
          const data = await res.json();
          found = Boolean(data?.ok && data.room);
          if (found && Array.isArray(data.stations) && data.stations.length) {
            stations = data.stations;
          }
        }
      } catch {
        found = false;
      }
      const hadActiveHost = isHostingRoom();
      const hadActiveSession = hadActiveHost || isJoinedPlayer();
      if (!hadActiveSession) {
        activeRole = null;
        hasHostCapability = false;
        activeRoom = null;
        activeStudent = null;
        hostToken = null;
        studentToken = null;
      }
      emitSessionChange(hadActiveSession);
      if (found) {
        openClassroomDialog("join", cleanUrlCode, { showJoinForm: hadActiveHost });
      } else {
        classroomError = t("clCodeNotFound", { code: cleanUrlCode });
        openClassroomDialog("join", cleanUrlCode, {
          preserveError: true,
          showJoinForm: hadActiveHost,
        });
      }
      return stations;
    }

    emitSessionChange(Boolean(activeRoom));
    return stations;
  }

  // Event listeners
  classroomBtnEl?.addEventListener("click", () => {
    openClassroomDialog(isJoinedPlayer() || isHostingRoom() ? "join" : "join");
  });

  nextStationBtnEl?.addEventListener("click", () => {
    const nextSt = getNextTargetStation();
    if (nextSt) {
      onFocusStation?.(nextSt.id);
    }
  });

  function safeCloseClassroomDialog() {
    if (!classroomDialogEl) return;
    try {
      if (typeof classroomDialogEl.close === "function" && classroomDialogEl.open) {
        classroomDialogEl.close();
      } else {
        classroomDialogEl.removeAttribute("open");
      }
    } catch {
      classroomDialogEl.removeAttribute("open");
    }
  }

  classroomDialogEl?.addEventListener("close", () => {
    if (roomRefreshTimer) {
      clearInterval(roomRefreshTimer);
      roomRefreshTimer = null;
    }
    lastClassroomDialogHtml = "";
  });

  classroomDialogEl?.addEventListener("click", (e) => {
    const target = e.target;
    if (target === classroomDialogEl) {
      const shell = classroomDialogEl.querySelector(".cl-shell");
      if (shell) {
        const rect = shell.getBoundingClientRect();
        const outside =
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom;
        if (outside) safeCloseClassroomDialog();
      } else {
        safeCloseClassroomDialog();
      }
      return;
    }
    if (!(target instanceof Element)) return;

    const langBtn = target.closest("[data-lang-set]");
    if (langBtn) {
      setLang(langBtn.getAttribute("data-lang-set"));
      return;
    }

    if (target.closest("[data-cl-close]")) {
      classroomDialogEl.close();
      return;
    }
    const tabBtn = target.closest("[data-cl-tab]");
    if (tabBtn) {
      classroomTab = tabBtn.getAttribute("data-cl-tab") || "join";
      classroomError = "";
      renderClassroomDialog();
      return;
    }
    const colorBtn = target.closest("[data-cl-color]");
    if (colorBtn) {
      joinColorDraft = colorBtn.getAttribute("data-cl-color") || joinColorDraft;
      renderClassroomDialog();
      return;
    }
    if (target.closest("[data-cl-copy-link]") && activeRoom?.code) {
      const url = buildJoinShareUrl(activeRoom.code);
      const roomCode = activeRoom.code;
      const showCopiedOk = () => {
        copiedLinkActive = true;
        renderClassroomDialog(true);
        if (copiedLinkTimer) clearTimeout(copiedLinkTimer);
        copiedLinkTimer = setTimeout(() => {
          copiedLinkActive = false;
          if (classroomDialogEl.open) renderClassroomDialog(true);
        }, 2200);
        onShowToast?.(t("clCopiedToast", { code: roomCode }));
      };
      const showCopyFallback = () => {
        copiedLinkActive = false;
        const shareUrlEl = classroomDialogEl.querySelector(".cl-share-url");
        if (shareUrlEl) {
          try {
            const range = document.createRange();
            range.selectNodeContents(shareUrlEl);
            const sel = window.getSelection?.();
            sel?.removeAllRanges();
            sel?.addRange(range);
          } catch {
            // ignore selection restrictions
          }
        }
        const fallbackMsg =
          t("clLinkCopied") === "Link Copied!"
            ? "Could not auto-copy — please copy the link below manually."
            : "Link konnte nicht kopiert werden — bitte unten manuell kopieren.";
        onShowToast?.(fallbackMsg);
      };
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(url).then(showCopiedOk, showCopyFallback);
      } else {
        showCopyFallback();
      }
      return;
    }
    if (target.closest("[data-cl-toggle-slap]")) {
      void toggleHostSlapSetting();
      return;
    }
    if (target.closest("[data-cl-toggle-cooperative]")) {
      void toggleHostCooperativeSetting();
      return;
    }
    if (target.closest("[data-cl-toggle-analytics]")) {
      analyticsOpen = !analyticsOpen;
      if (analyticsOpen) {
        void fetchHostAnalytics();
      } else {
        renderClassroomDialog(true);
      }
      return;
    }
    if (target.closest("[data-cl-refresh-analytics]")) {
      void fetchHostAnalytics();
      return;
    }
    if (target.closest("[data-cl-toggle-freeze]")) {
      const curActive = Boolean(activeRoom?.freezeState?.active);
      if (curActive) {
        void setFreezeState({ active: false });
      } else {
        const promptInput = classroomDialogEl.querySelector("[data-cl-freeze-prompt]");
        const noteInput = classroomDialogEl.querySelector("[data-cl-freeze-note]");
        const pDe = promptInput instanceof HTMLInputElement ? promptInput.value.trim() : freezePromptDraft;
        const nDe = noteInput instanceof HTMLInputElement ? noteInput.value.trim() : freezeNoteDraft;
        void setFreezeState({
          active: true,
          promptDe: pDe || "Kurze Pause: Schauen wir uns die Aufgabe gemeinsam an!",
          note: nDe || "",
        });
      }
      return;
    }
    if (target.closest("[data-cl-toggle-baumeister]")) {
      baumeisterOpen = !baumeisterOpen;
      bmError = "";
      renderClassroomDialog(true);
      return;
    }
    const bmModeBtn = target.closest("[data-bm-mode]");
    if (bmModeBtn) {
      bmMode = bmModeBtn.getAttribute("data-bm-mode") || "play";
      bmError = "";
      renderClassroomDialog(true);
      return;
    }
    if (target.closest("[data-bm-add-item]")) {
      const promptEl = classroomDialogEl.querySelector("[data-bm-item-prompt]");
      const extraEl = classroomDialogEl.querySelector("[data-bm-item-extra]");
      const ansEl = classroomDialogEl.querySelector("[data-bm-item-answer]");
      const promptDe = promptEl instanceof HTMLInputElement ? promptEl.value.trim() : "";
      const extra = extraEl instanceof HTMLInputElement ? extraEl.value.trim() : "";
      const answer = ansEl instanceof HTMLInputElement ? ansEl.value.trim() : "";
      bmError = "";
      if (!promptDe) {
        bmError = "Bitte einen Aufgabentext eingeben.";
      } else if (bmItemKindDraft === "choice_wall") {
        const choices = extra.split(",").map((s) => s.trim()).filter(Boolean);
        if (choices.length < 2 || !answer) {
          bmError = "Mindestens 2 Optionen (Komma) und eine richtige Antwort angeben.";
        } else {
          bmItemsDraft.push({ kind: "choice_wall", promptDe, choices, answer });
        }
      } else if (bmItemKindDraft === "cloze") {
        if (!answer) bmError = "Bitte eine richtige Lücken-Antwort eingeben.";
        else bmItemsDraft.push({ kind: "cloze", promptDe, answer, ...(extra ? { hintDe: extra } : {}) });
      } else {
        const correctOrder = extra.split(/\s+/).filter(Boolean);
        if (correctOrder.length < 2) bmError = "Bitte mindestens 2 Wörter für die Satz-Brücke eingeben.";
        else bmItemsDraft.push({ kind: "sentence_bridge", promptDe, correctOrder });
      }
      renderClassroomDialog(true);
      return;
    }
    const bmRemBtn = target.closest("[data-bm-remove-item]");
    if (bmRemBtn) {
      const idx = Number(bmRemBtn.getAttribute("data-bm-remove-item"));
      if (Number.isInteger(idx)) bmItemsDraft.splice(idx, 1);
      renderClassroomDialog(true);
      return;
    }
    if (target.closest("[data-bm-publish]")) {
      void publishBaumeisterChallenge();
      return;
    }
    if (target.closest("[data-bm-load-code]")) {
      const codeEl = classroomDialogEl.querySelector("[data-bm-code-input]");
      void loadBaumeisterChallenge(codeEl instanceof HTMLInputElement ? codeEl.value : bmLoadCode);
      return;
    }
    if (target.closest("[data-bm-load-stats]")) {
      const codeEl = classroomDialogEl.querySelector("[data-bm-code-input]");
      void loadBaumeisterStats(codeEl instanceof HTMLInputElement ? codeEl.value : bmLoadCode);
      return;
    }
    const bmAnsBtn = target.closest("[data-bm-answer]");
    if (bmAnsBtn && bmActiveChallenge) {
      const item = bmActiveChallenge.items?.[bmPlayIdx];
      const chosen = bmAnsBtn.getAttribute("data-bm-answer") || "";
      if (item) {
        const ok = chosen.toLowerCase() === String(item.answer || "").toLowerCase();
        bmPlayFeedback = ok ? "Richtig!" : `Lösung: ${item.answer || ""}`;
        void recordBaumeisterStumble(bmActiveChallenge.code, item.id, ok);
        renderClassroomDialog(true);
      }
      return;
    }
    if (target.closest("[data-bm-submit-text]") && bmActiveChallenge) {
      const item = bmActiveChallenge.items?.[bmPlayIdx];
      const inp = classroomDialogEl.querySelector("[data-bm-play-input]");
      const val = inp instanceof HTMLInputElement ? inp.value.trim() : "";
      if (item && val) {
        const expected =
          item.kind === "sentence_bridge" && Array.isArray(item.correctOrder)
            ? item.correctOrder.join(" ")
            : String(item.answer || "");
        const ok = val.toLowerCase() === expected.toLowerCase();
        bmPlayFeedback = ok ? "Richtig!" : `Lösung: ${expected}`;
        void recordBaumeisterStumble(bmActiveChallenge.code, item.id, ok);
        renderClassroomDialog(true);
      }
      return;
    }
    if (target.closest("[data-bm-next-item]") && bmActiveChallenge) {
      bmPlayIdx = Math.min((bmActiveChallenge.items?.length || 1) - 1, bmPlayIdx + 1);
      bmPlayFeedback = "";
      renderClassroomDialog(true);
      return;
    }
    if (target.closest("[data-cl-round-start]")) {
      const lvlEl = classroomDialogEl.querySelector("[data-cl-round-level]");
      const durEl = classroomDialogEl.querySelector("[data-cl-round-duration]");
      const roundLevel = lvlEl instanceof HTMLSelectElement ? Number(lvlEl.value) : undefined;
      const durationSec = durEl instanceof HTMLInputElement ? Number(durEl.value) * 60 : undefined;
      void controlRound("start", { roundLevel, durationSec }).then((r) => {
        if (r?.ok) classroomDialogEl.close();
      });
      return;
    }
    if (target.closest("[data-cl-round-end]")) {
      void controlRound("end");
      return;
    }
    if (target.closest("[data-cl-round-lobby]")) {
      void controlRound("lobby");
      return;
    }
    if (target.closest("[data-cl-refresh]")) {
      void refreshRoomFromServer();
      return;
    }
    if (target.closest("[data-cl-customize]")) {
      classroomDialogEl.close();
      onOpenAvatarBuilder?.();
      return;
    }
    if (target.closest("[data-cl-goto-next]")) {
      classroomDialogEl.close();
      const nextSt = getNextTargetStation();
      if (nextSt) onFocusStation?.(nextSt.id);
      return;
    }
    if (target.closest("[data-cl-switch-student]")) {
      const code = activeRoom?.code || "";
      if (code) joinCodeDraft = code;
      showHostJoinAsPlayerForm = true;
      classroomTab = "join";
      classroomError = "";
      renderClassroomDialog();
      return;
    }
    if (target.closest("[data-cl-leave]")) {
      void leaveClassroomSession();
      classroomDialogEl.close();
    }
  });

  classroomDialogEl?.addEventListener("input", (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement)) return;
    if (el.name === "code") {
      const norm = normalizeCode(el.value);
      if (el.value !== norm) el.value = norm;
      joinCodeDraft = norm;
    } else if (el.name === "name") {
      joinNameDraft = el.value;
    } else if (el.name === "title") {
      hostTitleDraft = el.value;
    } else if (el.name === "slapEnabled") {
      hostSlapEnabledDraft = el.checked;
    } else if (el.name === "durationMin") {
      hostDurationMinDraft = Math.max(2, Math.min(15, Number(el.value) || 7));
      const lbl = classroomDialogEl.querySelector("[data-cl-host-min-val]");
      if (lbl) lbl.textContent = t("roundMinUnit", { min: hostDurationMinDraft });
    } else if (el.hasAttribute("data-cl-round-duration")) {
      const mins = Math.max(2, Math.min(15, Number(el.value) || 7));
      const lbl = classroomDialogEl.querySelector("[data-cl-round-min-val]");
      if (lbl) lbl.textContent = t("roundMinUnit", { min: mins });
    } else if (el.hasAttribute("data-cl-freeze-prompt")) {
      freezePromptDraft = el.value;
    } else if (el.hasAttribute("data-cl-freeze-note")) {
      freezeNoteDraft = el.value;
    } else if (el.hasAttribute("data-bm-title")) {
      bmTitleDraft = el.value;
    } else if (el.hasAttribute("data-bm-code-input")) {
      bmLoadCode = normalizeCode(el.value).slice(0, 6);
      if (el.value !== bmLoadCode) el.value = bmLoadCode;
    }
  });

  classroomDialogEl?.addEventListener("change", (e) => {
    const el = e.target;
    if (el instanceof HTMLInputElement && el.name === "slapEnabled") {
      hostSlapEnabledDraft = el.checked;
    } else if (el instanceof HTMLInputElement && el.hasAttribute("data-cl-round-duration")) {
      const mins = Math.max(2, Math.min(15, Number(el.value) || 7));
      void controlRound("config", { durationSec: mins * 60 });
    } else if (el instanceof HTMLSelectElement && el.hasAttribute("data-cl-round-level")) {
      const lvl = Number(el.value) || 1;
      void controlRound("config", { roundLevel: lvl });
    } else if (el instanceof HTMLSelectElement && el.hasAttribute("data-bm-biome")) {
      bmBiomeDraft = el.value;
    } else if (el instanceof HTMLSelectElement && el.hasAttribute("data-bm-item-kind")) {
      bmItemKindDraft = el.value;
      renderClassroomDialog(true);
    }
  });

  classroomDialogEl?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;

    if (form.hasAttribute("data-cl-join-form")) {
      const fd = new FormData(form);
      const res = await joinRoomAsStudent({
        code: fd.get("code"),
        name: fd.get("name"),
        color: joinColorDraft,
      });
      if (res.ok) {
        classroomDialogEl.close();
        onShowToast?.(t("clJoinedCustomizeToast", { title: res.room.title, name: res.student.name }));
        if (onStudentFreshJoined) {
          onStudentFreshJoined({ room: res.room, student: res.student });
        } else {
          const nextSt = getNextTargetStation();
          if (nextSt) onFocusStation?.(nextSt.id);
        }
      }
      return;
    }

    if (form.hasAttribute("data-cl-host-form")) {
      const fd = new FormData(form);
      const slapCheck = form.querySelector('input[name="slapEnabled"]');
      const allowSlap = slapCheck instanceof HTMLInputElement ? slapCheck.checked : true;
      const durMin = Number(fd.get("durationMin")) || hostDurationMinDraft;
      await createClassAsHost(fd.get("title"), allowSlap, durMin);
    }
  });

  grammarDialogEl?.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;

    if (target.closest("[data-gr-close]")) {
      grammarDialogEl.close();
      return;
    }
    if (target.closest("[data-gr-toggle-hint]")) {
      showHint = !showHint;
      renderGrammarDialog();
      return;
    }
    if (target.closest("[data-gr-goto-unlocked]")) {
      grammarDialogEl.close();
      const prog = getProgressState();
      const targetSt = stations.find((s) => s.level === (prog.unlockedLevel || 1)) || stations[0];
      if (targetSt) onFocusStation?.(targetSt.id);
      return;
    }
    const gotoBtn = target.closest("[data-gr-goto-station]");
    if (gotoBtn) {
      const sid = gotoBtn.getAttribute("data-gr-goto-station");
      grammarDialogEl.close();
      if (sid) onFocusStation?.(sid);
      return;
    }
    if (target.closest("[data-gr-retry]")) {
      openStationChallenge(currentStationId);
      return;
    }

    const optBtn = target.closest("[data-gr-option]");
    if (optBtn) {
      const chosen = optBtn.getAttribute("data-gr-option");
      if (chosen !== null) void checkCurrentTaskAnswer(chosen);
      return;
    }

    const pickTileBtn = target.closest("[data-gr-pick-tile]");
    if (pickTileBtn) {
      const idx = Number(pickTileBtn.getAttribute("data-gr-pick-tile"));
      if (Number.isInteger(idx) && !selectedTileIndices.includes(idx)) {
        selectedTileIndices.push(idx);
        renderGrammarDialog();
      }
      return;
    }

    const remTileBtn = target.closest("[data-gr-remove-pos]");
    if (remTileBtn) {
      const pos = Number(remTileBtn.getAttribute("data-gr-remove-pos"));
      if (Number.isInteger(pos) && pos >= 0 && pos < selectedTileIndices.length) {
        selectedTileIndices.splice(pos, 1);
        renderGrammarDialog();
      }
      return;
    }

    if (target.closest("[data-gr-clear-tiles]")) {
      selectedTileIndices = [];
      renderGrammarDialog();
      return;
    }

    if (target.closest("[data-gr-check-tiles]")) {
      const station = stations.find((s) => s.id === currentStationId);
      const task = station?.tasks?.[currentTaskIndex];
      if (task?.kind === "word_order") {
        const sentenceTokens = selectedTileIndices.map((i) => task.tiles[i]);
        void checkCurrentTaskAnswer(sentenceTokens);
      }
      return;
    }

    if (target.closest("[data-gr-next]")) {
      const station = stations.find((s) => s.id === currentStationId);
      if (!station) return;
      if (currentTaskIndex + 1 < station.tasks.length) {
        currentTaskIndex += 1;
        checkedCurrentTask = null;
        showHint = false;
        selectedTileIndices = [];
        renderGrammarDialog();
      } else {
        void finishStationAttempt();
      }
    }
  });

  async function checkSingleTask(stationId, taskId, answerVal) {
    try {
      const res = await fetch("/api/grammar/check-task", {
        method: "POST",
        headers: buildHeaders({
          "content-type": "application/json",
          "x-meadow-client": "1",
        }),
        body: JSON.stringify({
          stationId,
          taskId,
          answer: answerVal,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        return { ok: false, error: data?.error || "Check failed" };
      }
      return {
        ok: true,
        correct: Boolean(data.correct),
        explanation: data.explanation || "",
        explanationDe: data.explanationDe || data.explanation || "",
        correctAnswerDisplay: data.correctAnswerDisplay || "",
      };
    } catch {
      return { ok: false, error: "Network error" };
    }
  }

  async function submitCourseCompletion(stationId, answersMap) {
    const station = stations.find((s) => s.id === stationId);
    if (!station) return { ok: false, error: "Station not found" };

    try {
      if (isJoinedPlayer()) {
        const headers = buildHeaders({
          "content-type": "application/json",
          "x-meadow-client": "1",
        });
        if (studentToken) {
          headers.Authorization = `Bearer ${studentToken}`;
        }
        const res = await fetch(
          `/api/classroom/${encodeURIComponent(activeRoom.code)}/submit`,
          {
            method: "POST",
            credentials: "same-origin",
            headers,
            body: JSON.stringify({
              studentId: activeStudent.id,
              stationId: station.id,
              answers: answersMap,
            }),
          },
        );
        const data = await res.json();
        if (res.ok && data?.ok) {
          activeStudent = data.student;
          activeRoom = data.room;
          persistUiDraft();
          emitSessionChange(false);
          return {
            ok: true,
            evaluation: data.evaluation,
            unlockedNextLevel: Boolean(data.unlockedNextLevel),
          };
        }
        const errMsg = data?.error || t("clSubmitAuthError");
        onShowToast?.(errMsg);
        return { ok: false, error: errMsg };
      }

      const res = await fetch("/api/grammar/complete-solo", {
        method: "POST",
        credentials: "same-origin",
        headers: buildHeaders({
          "content-type": "application/json",
          "x-meadow-client": "1",
        }),
        body: JSON.stringify({
          stationId: station.id,
          answers: answersMap,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        const ev = data.evaluation;
        let unlockedNextLevel = false;
        if (ev.passed) {
          if (!soloProgress.completedStationIds.includes(station.id)) {
            soloProgress.completedStationIds.push(station.id);
          }
          const prevStars = soloProgress.stationStars[station.id] || 0;
          if (ev.stars > prevStars) soloProgress.stationStars[station.id] = ev.stars;
          if (!station.isHardcore && station.level >= soloProgress.unlockedLevel && soloProgress.unlockedLevel < stations.length + 1) {
            soloProgress.unlockedLevel = Math.min(stations.length + 1, station.level + 1);
            unlockedNextLevel = true;
          }
          persistSoloProgress();
        }
        emitSessionChange(false);
        return { ok: true, evaluation: ev, unlockedNextLevel };
      }
      return { ok: false, error: data?.error || "Submit failed" };
    } catch {
      return { ok: false, error: "Network error" };
    }
  }

  async function syncStudentProfile({ name, color } = {}) {
    if (!isJoinedPlayer() || !activeRoom?.code || !activeStudent?.id) return false;
    if (name) {
      activeStudent.name = String(name).slice(0, 16);
      joinNameDraft = activeStudent.name;
    }
    if (color) {
      activeStudent.color = color;
      joinColorDraft = color;
    }
    persistUiDraft();
    syncHud();
    try {
      const headers = buildHeaders({
        "content-type": "application/json",
        "x-meadow-client": "1",
      });
      if (studentToken) {
        headers.Authorization = `Bearer ${studentToken}`;
      }
      const res = await fetch(
        `/api/classroom/${encodeURIComponent(activeRoom.code)}/profile`,
        {
          method: "POST",
          credentials: "same-origin",
          headers,
          body: JSON.stringify({
            studentId: activeStudent.id,
            ...(name ? { name } : {}),
            ...(color ? { color } : {}),
          }),
        },
      );
      const data = await res.json();
      if (res.ok && data?.ok) {
        activeStudent = data.student;
        activeRoom = data.room;
        persistUiDraft();
        emitSessionChange(false);
        return true;
      }
    } catch {
      // Non-fatal
    }
    return false;
  }

  onLangChange(() => {
    syncHud();
    if (classroomDialogEl?.open) {
      renderClassroomDialog();
    }
  });

  return {
    init,
    openClassroomDialog,
    openStationChallenge,
    checkSingleTask,
    submitCourseCompletion,
    controlRound,
    setFreezeState,
    getFreezeState,
    recordRoundFinish,
    addLoungeBonus,
    getRoomContext,
    getRoomRoundState,
    getActiveRoom: () => activeRoom,
    getActiveStudent: () => activeStudent,
    getStations: () => stations,
    getProgressState,
    getSlapEnabled: () => (activeRoom ? activeRoom.slapEnabled !== false : true),
    isJoinedPlayer,
    isHostingRoom,
    isInClassroom,
    handleRoomProgressMessage,
    handleRoomSettingsMessage,
    handleRoundStateMessage,
    handleFreezeStateMessage,
    syncStudentProfile,
    setStudentNameLocally(newName) {
      if (activeStudent) {
        activeStudent.name = String(newName || activeStudent.name).slice(0, 16);
        persistUiDraft();
        syncHud();
      }
    },
  };
}
