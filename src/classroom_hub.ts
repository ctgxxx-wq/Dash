import fs from "node:fs";
import nodeCrypto from "node:crypto";
import path from "node:path";
import {
  type EvaluatedStationResult,
  TOTAL_GRAMMAR_LEVELS,
  evaluateStationSubmission,
  getStationById,
} from "./german_curriculum";
import { checkIslandContentPolicy } from "./content_policy";
import { sanitizePlainText } from "./security";
import type {
  ClassroomRoomAnalytics,
  ClassroomRoundFinisher,
  ClassroomRoundState,
  ClassroomTaskAnalyticsEntry,
  ClassroomTaskAnalyticsReportItem,
} from "./types";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_ROOMS = 200;
const MAX_STUDENTS_PER_ROOM = 80;
const ROOM_IDLE_TTL_MS = 1000 * 60 * 60 * 24;
const PERSIST_PATH = path.resolve("/tmp/geminisland_classrooms_v1.json");
const DEFAULT_ROUND_DURATION_SEC = 420; // 7 minutes
const MIN_ROUND_DURATION_SEC = 120; // 2 minutes
const MAX_ROUND_DURATION_SEC = 900; // 15 minutes
const ROUND_COUNTDOWN_MS = 5_000;
const MIN_FINISH_ELAPSED_SEC = 5;
const LOUNGE_BONUS_MIN_INTERVAL_MS = 1_500;
const DEFAULT_CLASS_STAR_GOAL = 30;
const MAX_DISTRACTOR_KEYS_PER_TASK = 25;
const MAX_DISTRACTOR_LEN = 120;

export interface ClassroomStudent {
  id: string;
  studentToken: string;
  name: string;
  color: string;
  unlockedLevel: number;
  completedStationIds: string[];
  stationStars: Record<string, number>;
  loungeBonus: number;
  totalScore: number;
  joinedAt: number;
  lastActiveAt: number;
}

export interface ClassroomRoomSettings {
  slapEnabled: boolean;
}

export interface ClassroomRoom {
  code: string;
  title: string;
  hostToken: string;
  createdAt: number;
  lastActivityAt: number;
  settings?: ClassroomRoomSettings;
  cooperativeMode?: boolean;
  classStarsEarned?: number;
  classStarGoal?: number;
  taskAnalytics?: Record<string, ClassroomTaskAnalyticsEntry>;
  round: ClassroomRoundState;
  students: Record<string, ClassroomStudent>;
}

export interface PublicClassroomStudent {
  id: string;
  name: string;
  color: string;
  unlockedLevel: number;
  completedStationIds: string[];
  stationStars: Record<string, number>;
  loungeBonus: number;
  totalScore: number;
  joinedAt: number;
  lastActiveAt: number;
}

export interface PublicClassroomSummary {
  code: string;
  title: string;
  createdAt: number;
  slapEnabled: boolean;
  cooperativeMode: boolean;
  classStarsEarned: number;
  classStarGoal: number;
  round: ClassroomRoundState;
  serverNow: number;
  studentCount: number;
  students: PublicClassroomStudent[];
}

export function normalizeClassCode(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
}

function sanitizeAvatarColor(raw: unknown): string {
  if (typeof raw === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim().toLowerCase();
  }
  return "#3b82f6";
}

function clampRoundDurationSec(raw: unknown, fallback = DEFAULT_ROUND_DURATION_SEC): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(MIN_ROUND_DURATION_SEC, Math.min(MAX_ROUND_DURATION_SEC, Math.round(n)));
}

function clampRoundLevel(raw: unknown, fallback = 1): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1, Math.min(TOTAL_GRAMMAR_LEVELS, Math.trunc(n)));
}

function createInitialRoundState(): ClassroomRoundState {
  return {
    phase: "lobby",
    roundNumber: 0,
    roundLevel: 1,
    durationSec: DEFAULT_ROUND_DURATION_SEC,
    countdownEndsAt: null,
    roundEndsAt: null,
    finishers: [],
  };
}

function cloneRoundState(round: ClassroomRoundState): ClassroomRoundState {
  return {
    phase: round.phase,
    roundNumber: round.roundNumber,
    roundLevel: round.roundLevel,
    durationSec: round.durationSec,
    countdownEndsAt: round.countdownEndsAt,
    roundEndsAt: round.roundEndsAt,
    finishers: round.finishers.map((f) => ({ ...f })),
  };
}

function safeCompareTokens(a: unknown, b: unknown): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const cleanA = a.trim();
  const cleanB = b.trim();
  if (!cleanA || !cleanB) return false;
  const da = nodeCrypto.createHmac("sha256", "cl-tok").update(cleanA).digest();
  const db = nodeCrypto.createHmac("sha256", "cl-tok").update(cleanB).digest();
  return nodeCrypto.timingSafeEqual(da, db);
}

function computeStudentTotalScore(student: ClassroomStudent): number {
  let score = 0;
  for (const sid of student.completedStationIds) {
    const stars = student.stationStars[sid] || 1;
    score += 50 + stars * 25;
  }
  return score + Math.max(0, Math.trunc(student.loungeBonus || 0));
}

function toPublicStudent(s: ClassroomStudent): PublicClassroomStudent {
  return {
    id: s.id,
    name: s.name,
    color: s.color,
    unlockedLevel: s.unlockedLevel,
    completedStationIds: [...s.completedStationIds],
    stationStars: { ...s.stationStars },
    loungeBonus: Math.max(0, Math.trunc(s.loungeBonus || 0)),
    totalScore: s.totalScore,
    joinedAt: s.joinedAt,
    lastActiveAt: s.lastActiveAt,
  };
}

function clampClassStarGoal(raw: unknown, fallback = DEFAULT_CLASS_STAR_GOAL): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1, Math.min(10_000, Math.trunc(n)));
}

function formatDistractorKey(rawAnswer: unknown): string {
  const rawStr = Array.isArray(rawAnswer)
    ? rawAnswer
        .map((part) => (typeof part === "string" ? part.replace(/\s+/g, " ").trim() : ""))
        .filter(Boolean)
        .join(" ")
    : typeof rawAnswer === "string"
      ? rawAnswer.replace(/\s+/g, " ").trim()
      : "";
  if (!rawStr) return "(blank)";
  return rawStr.slice(0, MAX_DISTRACTOR_LEN);
}

function toPublicRoom(room: ClassroomRoom): PublicClassroomSummary {
  const students = Object.values(room.students)
    .map(toPublicStudent)
    .sort((a, b) => {
      if (b.unlockedLevel !== a.unlockedLevel) return b.unlockedLevel - a.unlockedLevel;
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      return a.joinedAt - b.joinedAt;
    });
  return {
    code: room.code,
    title: room.title,
    createdAt: room.createdAt,
    slapEnabled: room.settings?.slapEnabled !== false,
    cooperativeMode: room.cooperativeMode !== false,
    classStarsEarned: Math.max(0, Math.trunc(Number(room.classStarsEarned) || 0)),
    classStarGoal: clampClassStarGoal(room.classStarGoal, DEFAULT_CLASS_STAR_GOAL),
    round: cloneRoundState(room.round),
    serverNow: Date.now(),
    studentCount: students.length,
    students,
  };
}

interface RoomTimerHandles {
  countdown?: ReturnType<typeof setTimeout>;
  end?: ReturnType<typeof setTimeout>;
}

export class ClassroomHub {
  private rooms = new Map<string, ClassroomRoom>();
  private roundTimers = new Map<string, RoomTimerHandles>();
  private lastLoungeBonusMs = new Map<string, number>();
  private onRoomEvent?: (roomCode: string, payload: unknown) => void;

  constructor(options?: { onRoomEvent?: (roomCode: string, payload: unknown) => void }) {
    this.onRoomEvent = options?.onRoomEvent;
    this.loadFromDisk();
  }

  public dispose(): void {
    for (const code of [...this.roundTimers.keys()]) {
      this.clearRoomTimers(code);
    }
    this.lastLoungeBonusMs.clear();
  }

  private clearRoomBonusTimestamps(code: string): void {
    const prefix = `${code}:`;
    for (const key of this.lastLoungeBonusMs.keys()) {
      if (key.startsWith(prefix)) {
        this.lastLoungeBonusMs.delete(key);
      }
    }
  }

  private clearRoomTimers(code: string): void {
    const handles = this.roundTimers.get(code);
    if (!handles) return;
    if (handles.countdown) clearTimeout(handles.countdown);
    if (handles.end) clearTimeout(handles.end);
    this.roundTimers.delete(code);
  }

  private broadcastRoundState(room: ClassroomRoom): void {
    const summary = toPublicRoom(room);
    this.onRoomEvent?.(room.code, {
      type: "mp_round_state",
      roomCode: room.code,
      round: summary.round,
      serverNow: summary.serverNow,
      room: summary,
    });
  }

  private generateUniqueCode(): string {
    for (let attempt = 0; attempt < 24; attempt++) {
      let code = "";
      const bytes = nodeCrypto.randomBytes(6);
      for (let i = 0; i < 6; i++) {
        code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
      }
      if (!this.rooms.has(code)) return code;
    }
    return `DE${nodeCrypto.randomBytes(2).toString("hex").toUpperCase()}`;
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      if (now - room.lastActivityAt > ROOM_IDLE_TTL_MS) {
        this.clearRoomTimers(code);
        this.clearRoomBonusTimestamps(code);
        this.rooms.delete(code);
      }
    }
    while (this.rooms.size >= MAX_ROOMS) {
      let oldestCode: string | null = null;
      let oldestTs = Infinity;
      for (const [code, room] of this.rooms.entries()) {
        if (room.lastActivityAt < oldestTs) {
          oldestTs = room.lastActivityAt;
          oldestCode = code;
        }
      }
      if (!oldestCode) break;
      this.clearRoomTimers(oldestCode);
      this.clearRoomBonusTimestamps(oldestCode);
      this.rooms.delete(oldestCode);
    }
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(PERSIST_PATH)) return;
      const raw = fs.readFileSync(PERSIST_PATH, "utf8");
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed?.rooms)) return;
      const now = Date.now();
      for (const r of parsed.rooms) {
        if (!r || typeof r.code !== "string" || typeof r.hostToken !== "string") continue;
        if (now - (Number(r.lastActivityAt) || 0) > ROOM_IDLE_TTL_MS) continue;
        const students: Record<string, ClassroomStudent> = {};
        if (r.students && typeof r.students === "object") {
          for (const [sid, sRaw] of Object.entries(r.students as Record<string, Record<string, unknown>>)) {
            if (!sRaw || typeof sRaw !== "object" || typeof sRaw.id !== "string" || typeof sRaw.name !== "string") {
              continue;
            }
            const tok =
              typeof sRaw.studentToken === "string" && sRaw.studentToken.length >= 16
                ? sRaw.studentToken
                : nodeCrypto.randomBytes(16).toString("hex");
            students[sid] = {
              id: sRaw.id,
              studentToken: tok,
              name: sRaw.name,
              color: sanitizeAvatarColor(sRaw.color),
              unlockedLevel: Math.max(1, Math.trunc(Number(sRaw.unlockedLevel) || 1)),
              completedStationIds: Array.isArray(sRaw.completedStationIds)
                ? sRaw.completedStationIds.filter((x): x is string => typeof x === "string")
                : [],
              stationStars:
                sRaw.stationStars && typeof sRaw.stationStars === "object"
                  ? { ...(sRaw.stationStars as Record<string, number>) }
                  : {},
              loungeBonus: Math.max(0, Math.trunc(Number(sRaw.loungeBonus) || 0)),
              totalScore: Math.max(0, Math.trunc(Number(sRaw.totalScore) || 0)),
              joinedAt: Number(sRaw.joinedAt) || now,
              lastActiveAt: Number(sRaw.lastActiveAt) || now,
            };
          }
        }
        const rawRound = r.round && typeof r.round === "object" ? r.round : null;
        const round: ClassroomRoundState = createInitialRoundState();
        if (rawRound) {
          round.roundNumber = Math.max(0, Math.trunc(Number(rawRound.roundNumber) || 0));
          round.roundLevel = clampRoundLevel(rawRound.roundLevel, 1);
          round.durationSec = clampRoundDurationSec(rawRound.durationSec, DEFAULT_ROUND_DURATION_SEC);
          // After a server restart, safely return mid-round rooms to lobby or ended
          if (rawRound.phase === "ended") {
            round.phase = "ended";
          } else {
            round.phase = "lobby";
          }
          if (Array.isArray(rawRound.finishers)) {
            round.finishers = rawRound.finishers
              .filter((f: unknown): f is ClassroomRoundFinisher => Boolean(f && typeof f === "object"))
              .map((f: ClassroomRoundFinisher, idx: number) => ({
                studentId: String(f.studentId || ""),
                name: String(f.name || "Runner"),
                color: sanitizeAvatarColor(f.color),
                rank: idx + 1,
                elapsedSec: Math.max(0, Number(f.elapsedSec) || 0),
                stars: Math.max(0, Math.min(3, Math.trunc(Number(f.stars) || 0))),
                loungeBonus: Math.max(0, Math.trunc(Number(f.loungeBonus) || 0)),
                finishedAt: Number(f.finishedAt) || now,
              }));
          }
        }
        const taskAnalytics: Record<string, ClassroomTaskAnalyticsEntry> = {};
        if (r.taskAnalytics && typeof r.taskAnalytics === "object") {
          for (const [key, entryRaw] of Object.entries(r.taskAnalytics as Record<string, Record<string, unknown>>)) {
            if (
              !entryRaw ||
              typeof entryRaw !== "object" ||
              typeof entryRaw.taskId !== "string" ||
              typeof entryRaw.stationId !== "string"
            ) {
              continue;
            }
            const wrongCounts: Record<string, number> = {};
            if (entryRaw.wrongCounts && typeof entryRaw.wrongCounts === "object") {
              let kept = 0;
              for (const [wk, wv] of Object.entries(entryRaw.wrongCounts as Record<string, unknown>)) {
                if (kept >= MAX_DISTRACTOR_KEYS_PER_TASK) break;
                const count = Math.max(0, Math.trunc(Number(wv) || 0));
                if (count > 0 && wk.length > 0) {
                  wrongCounts[wk.slice(0, MAX_DISTRACTOR_LEN)] = count;
                  kept++;
                }
              }
            }
            taskAnalytics[key] = {
              taskId: entryRaw.taskId,
              stationId: entryRaw.stationId,
              attempts: Math.max(0, Math.trunc(Number(entryRaw.attempts) || 0)),
              correctCount: Math.max(0, Math.trunc(Number(entryRaw.correctCount) || 0)),
              wrongCounts,
            };
          }
        }
        this.rooms.set(r.code, {
          code: r.code,
          title: typeof r.title === "string" ? r.title : `Deutsch-Klasse ${r.code}`,
          hostToken: r.hostToken,
          createdAt: Number(r.createdAt) || now,
          lastActivityAt: Number(r.lastActivityAt) || now,
          settings: { slapEnabled: r.settings?.slapEnabled !== false },
          cooperativeMode: r.cooperativeMode !== false,
          classStarsEarned: Math.max(0, Math.trunc(Number(r.classStarsEarned) || 0)),
          classStarGoal: clampClassStarGoal(r.classStarGoal, DEFAULT_CLASS_STAR_GOAL),
          taskAnalytics,
          round,
          students,
        });
      }
    } catch {
      // Ignore corrupt tmp persistence file
    }
  }

  private saveToDisk(): void {
    const tmpPath = `${PERSIST_PATH}.${process.pid}.${nodeCrypto.randomBytes(6).toString("hex")}.tmp`;
    try {
      fs.mkdirSync(path.dirname(PERSIST_PATH), { recursive: true });
      const payload = JSON.stringify({
        rooms: Array.from(this.rooms.values()),
      });
      fs.writeFileSync(tmpPath, payload, "utf8");
      fs.renameSync(tmpPath, PERSIST_PATH);
    } catch {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // Non-fatal cleanup
      }
      // Non-fatal in read-only or ephemeral environments
    }
  }

  public createRoom(
    rawTitle?: unknown,
    options?: {
      slapEnabled?: unknown;
      durationSec?: unknown;
      roundLevel?: unknown;
      cooperativeMode?: unknown;
      classStarGoal?: unknown;
    },
  ): {
    room: PublicClassroomSummary;
    hostToken: string;
  } {
    this.pruneExpired();
    const now = Date.now();
    const code = this.generateUniqueCode();
    let title = sanitizePlainText(rawTitle, 42, true) || `Deutsch-Klasse ${code}`;
    const policy = checkIslandContentPolicy(title);
    if (!policy.allowed) {
      title = `Deutsch-Klasse ${code}`;
    }
    const hostToken = nodeCrypto.randomBytes(16).toString("hex");
    const slapEnabled =
      typeof options?.slapEnabled === "boolean" ? options.slapEnabled : true;
    const cooperativeMode =
      typeof options?.cooperativeMode === "boolean" ? options.cooperativeMode : true;
    const classStarGoal = clampClassStarGoal(options?.classStarGoal, DEFAULT_CLASS_STAR_GOAL);
    const round = createInitialRoundState();
    round.durationSec = clampRoundDurationSec(options?.durationSec, DEFAULT_ROUND_DURATION_SEC);
    round.roundLevel = clampRoundLevel(options?.roundLevel, 1);

    const room: ClassroomRoom = {
      code,
      title,
      hostToken,
      createdAt: now,
      lastActivityAt: now,
      settings: { slapEnabled },
      cooperativeMode,
      classStarsEarned: 0,
      classStarGoal,
      taskAnalytics: {},
      round,
      students: {},
    };
    this.rooms.set(code, room);
    this.saveToDisk();
    return {
      room: toPublicRoom(room),
      hostToken,
    };
  }

  public isSlapEnabled(rawCode: unknown): boolean {
    const code = normalizeClassCode(rawCode);
    if (!code || code === "PUBLIC") return true;
    const room = this.rooms.get(code);
    if (!room) return true;
    return room.settings?.slapEnabled !== false;
  }

  public getRoundState(rawCode: unknown): ClassroomRoundState | null {
    const code = normalizeClassCode(rawCode);
    if (!code || code === "PUBLIC") return null;
    const room = this.rooms.get(code);
    if (!room) return null;
    return cloneRoundState(room.round);
  }

  public verifyHostToken(rawCode: unknown, rawHostToken: unknown): boolean {
    const code = normalizeClassCode(rawCode);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room) return false;
    return safeCompareTokens(rawHostToken, room.hostToken);
  }

  public verifyStudentToken(
    rawCode: unknown,
    rawStudentId: unknown,
    rawStudentToken: unknown,
  ): PublicClassroomStudent | null {
    const code = normalizeClassCode(rawCode);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room || typeof rawStudentId !== "string") return null;
    const student = room.students[rawStudentId];
    if (!student) return null;
    if (!safeCompareTokens(rawStudentToken, student.studentToken)) return null;
    return toPublicStudent(student);
  }

  public updateRoomSettings(
    rawCode: unknown,
    rawHostToken: unknown,
    patch: { slapEnabled?: unknown },
  ):
    | { ok: true; room: PublicClassroomSummary }
    | { ok: false; status: number; error: string } {
    const code = normalizeClassCode(rawCode);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room) {
      return { ok: false, status: 404, error: "Classroom session not found." };
    }
    if (!safeCompareTokens(rawHostToken, room.hostToken)) {
      return { ok: false, status: 403, error: "Only the classroom host can change room settings." };
    }
    if (!room.settings) {
      room.settings = { slapEnabled: true };
    }
    if (typeof patch.slapEnabled === "boolean") {
      room.settings.slapEnabled = patch.slapEnabled;
    }
    room.lastActivityAt = Date.now();
    this.saveToDisk();

    const summary = toPublicRoom(room);
    this.onRoomEvent?.(room.code, {
      type: "mp_room_settings",
      roomCode: room.code,
      slapEnabled: summary.slapEnabled,
      room: summary,
    });
    return { ok: true, room: summary };
  }

  public setCooperativeMode(
    rawCode: unknown,
    rawHostToken: unknown,
    enabled: unknown,
  ):
    | { ok: true; room: PublicClassroomSummary }
    | { ok: false; status: number; error: string } {
    const code = normalizeClassCode(rawCode);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room) {
      return { ok: false, status: 404, error: "Classroom session not found." };
    }
    if (!safeCompareTokens(rawHostToken, room.hostToken)) {
      return { ok: false, status: 403, error: "Only the classroom host can toggle cooperative mode." };
    }
    if (typeof enabled !== "boolean") {
      return { ok: false, status: 400, error: "Cooperative mode value must be a boolean." };
    }
    room.cooperativeMode = enabled;
    room.lastActivityAt = Date.now();
    this.saveToDisk();

    const summary = toPublicRoom(room);
    this.onRoomEvent?.(room.code, {
      type: "mp_room_settings",
      roomCode: room.code,
      slapEnabled: summary.slapEnabled,
      cooperativeMode: summary.cooperativeMode,
      classStarsEarned: summary.classStarsEarned,
      classStarGoal: summary.classStarGoal,
      room: summary,
    });
    return { ok: true, room: summary };
  }

  public getRoomAnalytics(
    rawCode: unknown,
    rawHostToken: unknown,
  ):
    | { ok: true; analytics: ClassroomRoomAnalytics }
    | { ok: false; status: number; error: string } {
    const code = normalizeClassCode(rawCode);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room) {
      return { ok: false, status: 404, error: "Classroom session not found." };
    }
    if (!safeCompareTokens(rawHostToken, room.hostToken)) {
      return { ok: false, status: 403, error: "Only the classroom host can view room analytics." };
    }
    const store = room.taskAnalytics || {};
    const tasks: ClassroomTaskAnalyticsReportItem[] = Object.values(store).map((entry) => {
      const attempts = Math.max(0, Math.trunc(Number(entry.attempts) || 0));
      const correctCount = Math.max(0, Math.trunc(Number(entry.correctCount) || 0));
      const accuracyPct = attempts > 0 ? Math.round((correctCount / attempts) * 1000) / 10 : 0;
      let topWrongDistractor: string | null = null;
      let topWrongCount = 0;
      for (const [distractor, rawCount] of Object.entries(entry.wrongCounts || {})) {
        const count = Math.max(0, Math.trunc(Number(rawCount) || 0));
        if (
          count > topWrongCount ||
          (count > 0 && count === topWrongCount && (topWrongDistractor === null || distractor < topWrongDistractor))
        ) {
          topWrongDistractor = distractor;
          topWrongCount = count;
        }
      }
      return {
        taskId: entry.taskId,
        stationId: entry.stationId,
        attempts,
        correctCount,
        accuracyPct,
        topWrongDistractor,
        topWrongCount,
      };
    });
    tasks.sort((a, b) => {
      if (a.accuracyPct !== b.accuracyPct) return a.accuracyPct - b.accuracyPct;
      if (b.attempts !== a.attempts) return b.attempts - a.attempts;
      if (a.stationId !== b.stationId) return a.stationId.localeCompare(b.stationId);
      return a.taskId.localeCompare(b.taskId);
    });
    return {
      ok: true,
      analytics: {
        code: room.code,
        generatedAt: Date.now(),
        tasks,
      },
    };
  }

  public updateRoundConfig(
    rawCode: unknown,
    rawHostToken: unknown,
    patch: { durationSec?: unknown; roundLevel?: unknown },
  ):
    | { ok: true; room: PublicClassroomSummary }
    | { ok: false; status: number; error: string } {
    const code = normalizeClassCode(rawCode);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room) {
      return { ok: false, status: 404, error: "Classroom session not found." };
    }
    if (!safeCompareTokens(rawHostToken, room.hostToken)) {
      return { ok: false, status: 403, error: "Only the classroom host can configure rounds." };
    }
    if (patch.durationSec !== undefined) {
      room.round.durationSec = clampRoundDurationSec(patch.durationSec, room.round.durationSec);
    }
    if (patch.roundLevel !== undefined) {
      room.round.roundLevel = clampRoundLevel(patch.roundLevel, room.round.roundLevel);
    }
    room.lastActivityAt = Date.now();
    this.saveToDisk();
    this.broadcastRoundState(room);
    return { ok: true, room: toPublicRoom(room) };
  }

  public startRound(
    rawCode: unknown,
    rawHostToken: unknown,
    opts?: { durationSec?: unknown; roundLevel?: unknown; countdownMs?: number },
  ):
    | { ok: true; room: PublicClassroomSummary }
    | { ok: false; status: number; error: string } {
    const code = normalizeClassCode(rawCode);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room) {
      return { ok: false, status: 404, error: "Classroom session not found." };
    }
    if (!safeCompareTokens(rawHostToken, room.hostToken)) {
      return { ok: false, status: 403, error: "Only the classroom host can start a round." };
    }

    this.clearRoomTimers(room.code);
    if (opts?.durationSec !== undefined) {
      room.round.durationSec = clampRoundDurationSec(opts.durationSec, room.round.durationSec);
    }
    if (opts?.roundLevel !== undefined) {
      room.round.roundLevel = clampRoundLevel(opts.roundLevel, room.round.roundLevel);
    }

    const now = Date.now();
    const countdownMs =
      typeof opts?.countdownMs === "number" && Number.isFinite(opts.countdownMs)
        ? Math.max(0, Math.min(10_000, Math.round(opts.countdownMs)))
        : ROUND_COUNTDOWN_MS;
    const countdownEndsAt = now + countdownMs;
    const roundEndsAt = countdownEndsAt + room.round.durationSec * 1000;

    room.round.roundNumber += 1;
    room.round.finishers = [];
    room.round.phase = countdownMs > 0 ? "countdown" : "running";
    room.round.countdownEndsAt = countdownMs > 0 ? countdownEndsAt : null;
    room.round.roundEndsAt = roundEndsAt;
    room.lastActivityAt = now;
    this.saveToDisk();

    const handles: RoomTimerHandles = {};
    const expectedRoundNum = room.round.roundNumber;

    if (countdownMs > 0) {
      handles.countdown = setTimeout(() => {
        const cur = this.rooms.get(room.code);
        if (!cur || cur.round.roundNumber !== expectedRoundNum || cur.round.phase !== "countdown") {
          return;
        }
        cur.round.phase = "running";
        cur.round.countdownEndsAt = null;
        cur.lastActivityAt = Date.now();
        this.saveToDisk();
        this.broadcastRoundState(cur);
      }, countdownMs);
      handles.countdown.unref?.();
    }

    handles.end = setTimeout(() => {
      const cur = this.rooms.get(room.code);
      if (!cur || cur.round.roundNumber !== expectedRoundNum) return;
      if (cur.round.phase !== "running" && cur.round.phase !== "countdown") return;
      cur.round.phase = "ended";
      cur.round.countdownEndsAt = null;
      cur.round.roundEndsAt = Date.now();
      cur.lastActivityAt = Date.now();
      this.clearRoomTimers(cur.code);
      this.saveToDisk();
      this.broadcastRoundState(cur);
    }, Math.max(50, roundEndsAt - now));
    handles.end.unref?.();

    this.roundTimers.set(room.code, handles);
    this.broadcastRoundState(room);
    return { ok: true, room: toPublicRoom(room) };
  }

  public endRound(
    rawCode: unknown,
    rawHostToken: unknown,
  ):
    | { ok: true; room: PublicClassroomSummary }
    | { ok: false; status: number; error: string } {
    const code = normalizeClassCode(rawCode);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room) {
      return { ok: false, status: 404, error: "Classroom session not found." };
    }
    if (!safeCompareTokens(rawHostToken, room.hostToken)) {
      return { ok: false, status: 403, error: "Only the classroom host can end the round." };
    }
    this.clearRoomTimers(room.code);
    const now = Date.now();
    room.round.phase = "ended";
    room.round.countdownEndsAt = null;
    room.round.roundEndsAt = now;
    room.lastActivityAt = now;
    this.saveToDisk();
    this.broadcastRoundState(room);
    return { ok: true, room: toPublicRoom(room) };
  }

  public resetToLobby(
    rawCode: unknown,
    rawHostToken: unknown,
  ):
    | { ok: true; room: PublicClassroomSummary }
    | { ok: false; status: number; error: string } {
    const code = normalizeClassCode(rawCode);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room) {
      return { ok: false, status: 404, error: "Classroom session not found." };
    }
    if (!safeCompareTokens(rawHostToken, room.hostToken)) {
      return { ok: false, status: 403, error: "Only the classroom host can return to the lobby." };
    }
    this.clearRoomTimers(room.code);
    room.round.phase = "lobby";
    room.round.countdownEndsAt = null;
    room.round.roundEndsAt = null;
    room.round.finishers = [];
    room.lastActivityAt = Date.now();
    this.saveToDisk();
    this.broadcastRoundState(room);
    return { ok: true, room: toPublicRoom(room) };
  }

  public recordRoundFinish(
    rawCode: unknown,
    params: {
      studentId: unknown;
      studentToken: unknown;
      elapsedSec?: unknown;
      stars?: unknown;
    },
  ):
    | { ok: true; finisher: ClassroomRoundFinisher; room: PublicClassroomSummary }
    | { ok: false; status: number; error: string } {
    const code = normalizeClassCode(rawCode);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room) {
      return { ok: false, status: 404, error: "Classroom session not found." };
    }
    const studentId = typeof params.studentId === "string" ? params.studentId : "";
    const student = room.students[studentId];
    if (!student) {
      return { ok: false, status: 404, error: "Student record not found in this classroom." };
    }
    if (!safeCompareTokens(params.studentToken, student.studentToken)) {
      return { ok: false, status: 403, error: "Invalid student session token." };
    }
    if (room.round.phase !== "running" && room.round.phase !== "ended") {
      return { ok: false, status: 409, error: "No active round is currently running." };
    }

    const existing = room.round.finishers.find((f) => f.studentId === student.id);
    if (existing) {
      return { ok: true, finisher: { ...existing }, room: toPublicRoom(room) };
    }

    const now = Date.now();
    const rawElapsed = Number(params.elapsedSec);
    if (!Number.isFinite(rawElapsed) || rawElapsed < MIN_FINISH_ELAPSED_SEC) {
      return {
        ok: false,
        status: 400,
        error: "Invalid round finish time.",
      };
    }
    const elapsedSec = Math.min(MAX_ROUND_DURATION_SEC, Math.round(rawElapsed * 10) / 10);
    const rawStars = Number(params.stars);
    if (params.stars !== undefined && (!Number.isFinite(rawStars) || rawStars < 0 || rawStars > 3)) {
      return {
        ok: false,
        status: 400,
        error: "Invalid star count.",
      };
    }
    const stars = Number.isFinite(rawStars) ? Math.max(0, Math.min(3, Math.trunc(rawStars))) : 0;

    const finisher: ClassroomRoundFinisher = {
      studentId: student.id,
      name: student.name,
      color: student.color,
      rank: room.round.finishers.length + 1,
      elapsedSec,
      stars,
      loungeBonus: 0,
      finishedAt: now,
    };
    room.round.finishers.push(finisher);
    room.classStarsEarned = Math.max(0, Math.trunc(Number(room.classStarsEarned) || 0)) + stars;
    student.lastActiveAt = now;
    room.lastActivityAt = now;
    this.saveToDisk();
    this.broadcastRoundState(room);
    return { ok: true, finisher: { ...finisher }, room: toPublicRoom(room) };
  }

  public addLoungeBonus(
    rawCode: unknown,
    params: {
      studentId: unknown;
      studentToken: unknown;
      points?: unknown;
    },
  ):
    | { ok: true; student: PublicClassroomStudent; room: PublicClassroomSummary }
    | { ok: false; status: number; error: string } {
    const code = normalizeClassCode(rawCode);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room) {
      return { ok: false, status: 404, error: "Classroom session not found." };
    }
    const studentId = typeof params.studentId === "string" ? params.studentId : "";
    const student = room.students[studentId];
    if (!student) {
      return { ok: false, status: 404, error: "Student record not found in this classroom." };
    }
    if (!safeCompareTokens(params.studentToken, student.studentToken)) {
      return { ok: false, status: 403, error: "Invalid student session token." };
    }
    if (room.round.phase !== "running" && room.round.phase !== "ended") {
      return {
        ok: false,
        status: 409,
        error: "Lounge bonus points are only awarded during or after a round.",
      };
    }
    const now = Date.now();
    const rateKey = `${room.code}:${student.id}`;
    const lastBonusAt = this.lastLoungeBonusMs.get(rateKey) ?? 0;
    if (now - lastBonusAt < LOUNGE_BONUS_MIN_INTERVAL_MS) {
      return {
        ok: false,
        status: 429,
        error: "Too many bonus claims — please wait a moment.",
      };
    }
    this.lastLoungeBonusMs.set(rateKey, now);

    const pts = Math.max(10, Math.min(50, Math.trunc(Number(params.points) || 15)));
    student.loungeBonus = Math.min(5000, (student.loungeBonus || 0) + pts);
    student.totalScore = computeStudentTotalScore(student);
    student.lastActiveAt = now;
    room.lastActivityAt = now;
    room.classStarsEarned = Math.max(0, Math.trunc(Number(room.classStarsEarned) || 0)) + 1;

    const finisher = room.round.finishers.find((f) => f.studentId === student.id);
    if (finisher) {
      finisher.loungeBonus += pts;
    }

    this.saveToDisk();
    const summary = toPublicRoom(room);
    const pubStudent = toPublicStudent(student);
    this.onRoomEvent?.(room.code, {
      type: "classroom_progress",
      code: room.code,
      student: pubStudent,
      room: summary,
    });
    if (finisher) {
      this.broadcastRoundState(room);
    }
    return { ok: true, student: pubStudent, room: summary };
  }

  public getRoomSummary(rawCode: unknown): PublicClassroomSummary | null {
    const code = normalizeClassCode(rawCode);
    if (!code) return null;
    const room = this.rooms.get(code);
    if (!room) return null;
    return toPublicRoom(room);
  }

  public joinStudent(
    rawCode: unknown,
    params: {
      name?: unknown;
      color?: unknown;
      studentId?: unknown;
      studentToken?: unknown;
    },
  ):
    | { ok: true; student: PublicClassroomStudent; studentToken: string; room: PublicClassroomSummary }
    | { ok: false; status: number; error: string } {
    const code = normalizeClassCode(rawCode);
    if (!code || code.length < 4) {
      return { ok: false, status: 400, error: "Please enter a valid class code." };
    }
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, status: 404, error: `No active class found for code "${code}".` };
    }

    const cleanName = sanitizePlainText(params.name, 16, true);
    if (!cleanName || cleanName.length < 1) {
      return { ok: false, status: 400, error: "Please enter your name to join." };
    }
    const policy = checkIslandContentPolicy(cleanName);
    if (!policy.allowed) {
      return { ok: false, status: 400, error: "Please choose a classroom-friendly name." };
    }

    const now = Date.now();
    const requestedStudentId =
      typeof params.studentId === "string" && /^st-[a-zA-Z0-9_-]{6,32}$/.test(params.studentId)
        ? params.studentId
        : "";
    const color = sanitizeAvatarColor(params.color);

    let student = requestedStudentId ? room.students[requestedStudentId] : undefined;
    if (student) {
      if (!safeCompareTokens(params.studentToken, student.studentToken)) {
        return {
          ok: false,
          status: 403,
          error: "Could not verify player session. Please join with a fresh entry.",
        };
      }
      student.name = cleanName;
      if (params.color) student.color = color;
      student.lastActiveAt = now;
    } else {
      const existingCount = Object.keys(room.students).length;
      if (existingCount >= MAX_STUDENTS_PER_ROOM) {
        return { ok: false, status: 429, error: "This classroom session is full." };
      }
      const studentId = `st-${nodeCrypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
      const studentToken = nodeCrypto.randomBytes(16).toString("hex");
      student = {
        id: studentId,
        studentToken,
        name: cleanName,
        color,
        unlockedLevel: 1,
        completedStationIds: [],
        stationStars: {},
        loungeBonus: 0,
        totalScore: 0,
        joinedAt: now,
        lastActiveAt: now,
      };
      room.students[studentId] = student;
    }

    room.lastActivityAt = now;
    this.saveToDisk();

    const summary = toPublicRoom(room);
    const pubStudent = toPublicStudent(student);
    this.onRoomEvent?.(room.code, {
      type: "classroom_progress",
      code: room.code,
      student: pubStudent,
      room: summary,
    });

    return { ok: true, student: pubStudent, studentToken: student.studentToken, room: summary };
  }

  public leaveStudent(
    rawCode: unknown,
    params: {
      studentId: unknown;
      studentToken: unknown;
    },
  ):
    | { ok: true; removed: boolean; room: PublicClassroomSummary }
    | { ok: false; status: number; error: string } {
    const code = normalizeClassCode(rawCode);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room) {
      return { ok: false, status: 404, error: "Classroom session not found." };
    }
    const studentId = typeof params.studentId === "string" ? params.studentId : "";
    const student = room.students[studentId];
    if (!student) {
      return { ok: true, removed: false, room: toPublicRoom(room) };
    }
    if (!safeCompareTokens(params.studentToken, student.studentToken)) {
      return { ok: false, status: 403, error: "Invalid student session token." };
    }
    delete room.students[studentId];
    this.lastLoungeBonusMs.delete(`${room.code}:${studentId}`);
    room.lastActivityAt = Date.now();
    this.saveToDisk();

    const summary = toPublicRoom(room);
    this.onRoomEvent?.(room.code, {
      type: "classroom_progress",
      code: room.code,
      room: summary,
    });
    return { ok: true, removed: true, room: summary };
  }

  public updateStudentProfile(
    rawCode: unknown,
    params: {
      studentId: unknown;
      studentToken: unknown;
      name?: unknown;
      color?: unknown;
    },
  ):
    | { ok: true; student: PublicClassroomStudent; room: PublicClassroomSummary }
    | { ok: false; status: number; error: string } {
    const code = normalizeClassCode(rawCode);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room) {
      return { ok: false, status: 404, error: "Classroom session not found." };
    }
    const studentId = typeof params.studentId === "string" ? params.studentId : "";
    const student = room.students[studentId];
    if (!student) {
      return { ok: false, status: 404, error: "Student record not found in this classroom." };
    }
    if (!safeCompareTokens(params.studentToken, student.studentToken)) {
      return { ok: false, status: 403, error: "Invalid student session token." };
    }
    if (params.name !== undefined) {
      const cleanName = sanitizePlainText(params.name, 16, true);
      if (cleanName) {
        const policy = checkIslandContentPolicy(cleanName);
        if (!policy.allowed) {
          return { ok: false, status: 400, error: "Please choose a classroom-friendly name." };
        }
        student.name = cleanName;
      }
    }
    if (params.color !== undefined) {
      student.color = sanitizeAvatarColor(params.color);
    }
    student.lastActiveAt = Date.now();
    room.lastActivityAt = student.lastActiveAt;
    this.saveToDisk();

    const summary = toPublicRoom(room);
    const pubStudent = toPublicStudent(student);
    this.onRoomEvent?.(room.code, {
      type: "classroom_progress",
      code: room.code,
      student: pubStudent,
      room: summary,
    });
    return { ok: true, student: pubStudent, room: summary };
  }

  public submitStationAttempt(
    rawCode: unknown,
    params: {
      studentId: unknown;
      studentToken: unknown;
      stationId: unknown;
      answers: Record<string, unknown>;
    },
  ):
    | {
        ok: true;
        evaluation: EvaluatedStationResult;
        unlockedNextLevel: boolean;
        student: PublicClassroomStudent;
        room: PublicClassroomSummary;
      }
    | { ok: false; status: number; error: string } {
    const code = normalizeClassCode(rawCode);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room) {
      return { ok: false, status: 404, error: "Classroom session not found." };
    }

    const studentId = typeof params.studentId === "string" ? params.studentId : "";
    const student = room.students[studentId];
    if (!student) {
      return { ok: false, status: 404, error: "Student record not found in this classroom." };
    }
    if (!safeCompareTokens(params.studentToken, student.studentToken)) {
      return { ok: false, status: 403, error: "Invalid or expired student session token." };
    }

    const stationId = typeof params.stationId === "string" ? params.stationId : "";
    const station = getStationById(stationId);
    if (!station) {
      return { ok: false, status: 404, error: "Grammar station not found." };
    }

    const isActiveRoundLevel =
      room.round.phase === "running" && room.round.roundLevel === station.level;
    if (station.level > student.unlockedLevel && !station.isHardcore && !isActiveRoundLevel) {
      return {
        ok: false,
        status: 403,
        error: `Complete Level ${station.level - 1} first to unlock Level ${station.level}.`,
      };
    }

    const evalRes = evaluateStationSubmission(stationId, params.answers || {});
    if (!evalRes.ok) {
      return { ok: false, status: 400, error: evalRes.error };
    }

    const { evaluation } = evalRes;
    const now = Date.now();
    student.lastActiveAt = now;
    room.lastActivityAt = now;

    if (!room.taskAnalytics) {
      room.taskAnalytics = {};
    }
    const submittedAnswers = params.answers || {};
    for (const item of evaluation.results) {
      const key = `${station.id}::${item.taskId}`;
      let entry = room.taskAnalytics[key];
      if (!entry) {
        entry = {
          taskId: item.taskId,
          stationId: station.id,
          attempts: 0,
          correctCount: 0,
          wrongCounts: {},
        };
        room.taskAnalytics[key] = entry;
      }
      entry.attempts += 1;
      if (item.correct) {
        entry.correctCount += 1;
      } else {
        const distractor = formatDistractorKey(submittedAnswers[item.taskId]);
        if (
          Object.prototype.hasOwnProperty.call(entry.wrongCounts, distractor) ||
          Object.keys(entry.wrongCounts).length < MAX_DISTRACTOR_KEYS_PER_TASK
        ) {
          entry.wrongCounts[distractor] = (entry.wrongCounts[distractor] || 0) + 1;
        }
      }
    }

    let unlockedNextLevel = false;
    if (evaluation.passed) {
      if (!student.completedStationIds.includes(station.id)) {
        student.completedStationIds.push(station.id);
      }
      const prevStars = student.stationStars[station.id] || 0;
      if (evaluation.stars > prevStars) {
        student.stationStars[station.id] = evaluation.stars;
      }
      if (
        !station.isHardcore &&
        station.level >= student.unlockedLevel &&
        student.unlockedLevel < TOTAL_GRAMMAR_LEVELS + 1
      ) {
        const nextUnlock = Math.min(TOTAL_GRAMMAR_LEVELS + 1, station.level + 1);
        if (nextUnlock > student.unlockedLevel) {
          student.unlockedLevel = nextUnlock;
          unlockedNextLevel = true;
        }
      }
    }

    student.totalScore = computeStudentTotalScore(student);
    this.saveToDisk();

    const summary = toPublicRoom(room);
    const pubStudent = toPublicStudent(student);
    this.onRoomEvent?.(room.code, {
      type: "classroom_progress",
      code: room.code,
      student: pubStudent,
      room: summary,
    });

    return {
      ok: true,
      evaluation,
      unlockedNextLevel,
      student: pubStudent,
      room: summary,
    };
  }
}
