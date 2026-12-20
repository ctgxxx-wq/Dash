import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import stream from "node:stream";
import url from "node:url";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import { BaumeisterStore, ClassroomHub } from "./src/classroom_hub";
import { checkIslandContentPolicy } from "./src/content_policy";
import { type AppEnv, resolveRuntimeEnv } from "./src/env_types";
import { extractJsonObject } from "./src/gemini_models";
import {
  evaluateStationSubmission,
  evaluateTaskAnswer,
  evaluateWorldTaskAnswer,
  getPublicStations,
  getPublicWorldLevelStation,
} from "./src/german_curriculum";
import { resolveWorldLiveFeeds } from "./src/live_feeds";
import { chooseMoveWithGeminiFlashLite, validateMinigameRequest } from "./src/minigame_ai";
import { MultiplayerHub } from "./src/multiplayer_hub";
import {
  buildClearClassroomSessionHeaders,
  buildSecurityHeaders,
  extractBearerToken,
  isRequestHttps,
  readBoundedJsonBody,
  redactSecrets,
  resolveVisitorIdentity,
  safeLogError,
  sanitizePlainText,
  signClassroomSessionCookie,
  validateImageDataUrl,
  verifyClassroomSessionCookie,
  verifyMutationSecurity,
} from "./src/security";
import type { TrafficIncidentReason } from "./src/types";
import { WorldStore } from "./src/world_store";

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

type NodeIncomingReq = {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
};

type NodeServerRes = {
  statusCode: number;
  headersSent?: boolean;
  setHeader(name: string, value: string | string[]): void;
  end(chunk?: unknown): void;
};

type NodeUpgradeSocket = {
  write(chunk: string | Uint8Array): boolean;
  destroy(): void;
};

const minigameBuckets = new Map<string, { windowStart: number; count: number }>();
function allowMinigameMove(ipHash: string): boolean {
  const now = Date.now();
  if (minigameBuckets.size > 1024) {
    for (const [k, b] of minigameBuckets.entries()) {
      if (now - b.windowStart > 60_000) minigameBuckets.delete(k);
    }
  }
  const cur = minigameBuckets.get(ipHash);
  if (!cur || now - cur.windowStart > 60_000) {
    minigameBuckets.set(ipHash, { windowStart: now, count: 1 });
    return true;
  }
  if (cur.count >= 90) return false;
  cur.count++;
  return true;
}

const incidentBuckets = new Map<string, { windowStart: number; count: number }>();
function allowTrafficIncidentReport(ipHash: string): boolean {
  const now = Date.now();
  if (incidentBuckets.size > 1024) {
    for (const [k, b] of incidentBuckets.entries()) {
      if (now - b.windowStart > 60_000) incidentBuckets.delete(k);
    }
  }
  const cur = incidentBuckets.get(ipHash);
  if (!cur || now - cur.windowStart > 60_000) {
    incidentBuckets.set(ipHash, { windowStart: now, count: 1 });
    return true;
  }
  if (cur.count >= 24) return false;
  cur.count++;
  return true;
}

const packGenBuckets = new Map<string, { windowStart: number; count: number }>();
function allowPackGeneration(ipHash: string): boolean {
  const now = Date.now();
  if (packGenBuckets.size > 1024) {
    for (const [k, b] of packGenBuckets.entries()) {
      if (now - b.windowStart > 60_000) packGenBuckets.delete(k);
    }
  }
  const cur = packGenBuckets.get(ipHash);
  if (!cur || now - cur.windowStart > 60_000) {
    packGenBuckets.set(ipHash, { windowStart: now, count: 1 });
    return true;
  }
  if (cur.count >= 12) return false;
  cur.count++;
  return true;
}

const baumeisterCreateBuckets = new Map<string, { windowStart: number; count: number }>();
function allowBaumeisterCreate(ipHash: string): boolean {
  const now = Date.now();
  if (baumeisterCreateBuckets.size > 1024) {
    for (const [k, b] of baumeisterCreateBuckets.entries()) {
      if (now - b.windowStart > 60_000) baumeisterCreateBuckets.delete(k);
    }
  }
  const cur = baumeisterCreateBuckets.get(ipHash);
  if (!cur || now - cur.windowStart > 60_000) {
    baumeisterCreateBuckets.set(ipHash, { windowStart: now, count: 1 });
    return true;
  }
  if (cur.count >= 15) return false;
  cur.count++;
  return true;
}

const baumeisterRecordBuckets = new Map<string, { windowStart: number; count: number }>();
function allowBaumeisterRecord(ipHash: string): boolean {
  const now = Date.now();
  if (baumeisterRecordBuckets.size > 1024) {
    for (const [k, b] of baumeisterRecordBuckets.entries()) {
      if (now - b.windowStart > 60_000) baumeisterRecordBuckets.delete(k);
    }
  }
  const cur = baumeisterRecordBuckets.get(ipHash);
  if (!cur || now - cur.windowStart > 60_000) {
    baumeisterRecordBuckets.set(ipHash, { windowStart: now, count: 1 });
    return true;
  }
  if (cur.count >= 60) return false;
  cur.count++;
  return true;
}

function jsonResponse(
  request: Request,
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
  setCookies?: string[],
): Response {
  const isHttps = isRequestHttps(request);
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    ...buildSecurityHeaders(isHttps),
    ...(extraHeaders ?? {}),
  });
  if (setCookies && setCookies.length > 0) {
    for (const c of setCookies) {
      headers.append("set-cookie", c);
    }
  }
  return new Response(JSON.stringify(body), {
    status,
    headers,
  });
}

function toWebRequest(req: NodeIncomingReq): Request {
  const proto =
    (typeof req.headers["x-forwarded-proto"] === "string" &&
      req.headers["x-forwarded-proto"].split(",")[0].trim()) ||
    "http";
  const host =
    (typeof req.headers["x-forwarded-host"] === "string" &&
      req.headers["x-forwarded-host"].split(",")[0].trim()) ||
    req.headers.host ||
    `localhost:${PORT}`;
  const fullUrl = `${proto}://${host}${req.url || "/"}`;

  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (typeof v === "string") {
      headers.set(k, v);
    } else if (Array.isArray(v)) {
      headers.set(k, v.join(", "));
    }
  }

  const method = (req.method || "GET").toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";
  const init: RequestInit & { duplex?: "half" } = {
    method,
    headers,
  };
  if (hasBody) {
    init.body = stream.Readable.toWeb(
      req as unknown as Parameters<typeof stream.Readable.toWeb>[0],
    ) as unknown as ReadableStream<Uint8Array>;
    init.duplex = "half";
  }
  return new Request(fullUrl, init);
}

async function sendWebResponse(res: NodeServerRes, webRes: Response): Promise<void> {
  res.statusCode = webRes.status;
  webRes.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
  const setCookies = (webRes.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.();
  if (setCookies && setCookies.length > 0) {
    res.setHeader("set-cookie", setCookies);
  }
  if (!webRes.body) {
    res.end();
    return;
  }
  const buf = Buffer.from(await webRes.arrayBuffer());
  res.end(buf);
}

const MIME_BY_EXT: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function tryServeStaticFile(req: NodeIncomingReq, res: NodeServerRes, rootDir: string): boolean {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  let urlPath: string;
  try {
    urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  } catch {
    res.statusCode = 400;
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.setHeader("x-content-type-options", "nosniff");
    res.end("Bad Request");
    return true;
  }
  const cleanRel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const resolvedRoot = path.resolve(rootDir);
  const resolved = path.resolve(resolvedRoot, cleanRel);
  if (resolved !== resolvedRoot && !resolved.startsWith(resolvedRoot + path.sep)) {
    return false;
  }
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    return false;
  }
  const ext = path.extname(resolved).toLowerCase();
  res.statusCode = 200;
  res.setHeader("content-type", MIME_BY_EXT[ext] || "application/octet-stream");
  res.setHeader("x-content-type-options", "nosniff");
  if (ext === ".html") {
    res.setHeader("cache-control", "no-store, no-cache, must-revalidate");
  } else if (ext === ".png" || ext === ".jpg" || ext === ".ico") {
    res.setHeader("cache-control", "public, max-age=3600");
  }
  if (req.method === "HEAD") {
    res.end();
    return true;
  }
  fs.createReadStream(resolved).pipe(res as unknown as NodeJS.WritableStream);
  return true;
}

export async function startServer(customPort?: number) {
  let classroomHubRef: ClassroomHub | null = null;
  const mpHub = new MultiplayerHub({
    isSlapEnabled: (code) => (classroomHubRef ? classroomHubRef.isSlapEnabled(code) : true),
    getRoomRoundState: (code) => (classroomHubRef ? classroomHubRef.getRoundState(code) : null),
    getRoomFreezeState: (code) => (classroomHubRef ? classroomHubRef.getFreezeState(code) : null),
  });
  const classroomHub = new ClassroomHub({
    onRoomEvent: (code, payload) => {
      mpHub.broadcastToRoom(code, payload);
    },
  });
  classroomHubRef = classroomHub;
  const baumeisterStore = new BaumeisterStore();

  const worldStore = new WorldStore({
    getEnv: () => resolveRuntimeEnv(),
    onBroadcast: (payload) => {
      mpHub.broadcastWorldEvent(payload);
    },
  });

  async function handleApiRequest(
    request: Request,
    env: AppEnv,
    remoteAddress?: string,
  ): Promise<Response> {
    const url = new URL(request.url);

    try {
      if (url.pathname === "/api/mp") {
        if (request.method !== "POST") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const csrfErr = verifyMutationSecurity(request);
        if (csrfErr) {
          return jsonResponse(request, { ok: false, error: csrfErr }, 403);
        }
        const parsed = await readBoundedJsonBody(request, 32_768);
        if (!parsed.ok) {
          return jsonResponse(request, { ok: false, error: parsed.error }, parsed.status);
        }
        const syncRes = mpHub.handleHttpSync(parsed.data);
        return jsonResponse(request, syncRes, 200);
      }

      if (url.pathname === "/api/world") {
        if (request.method !== "GET") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const id = await resolveVisitorIdentity(request, env, remoteAddress);
        const snapshot = worldStore.getWorldSnapshot(id.cookieId, id.dayKey);
        return jsonResponse(
          request,
          {
            ...snapshot,
            visitorToken: id.visitorToken,
          },
          200,
          id.setCookieHeader ? { "Set-Cookie": id.setCookieHeader } : undefined,
        );
      }

      if (url.pathname === "/api/job") {
        if (request.method !== "GET") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const id = await resolveVisitorIdentity(request, env, remoteAddress);
        const jobId = sanitizePlainText(url.searchParams.get("id") ?? "", 64, true);
        const statusRes = worldStore.getBuildJobStatus(jobId || null, id.cookieId, id.dayKey);
        const feeds = statusRes.world
          ? await resolveWorldLiveFeeds(statusRes.world.creations)
          : undefined;
        return jsonResponse(
          request,
          {
            ok: true,
            job: statusRes.job,
            visitorToken: id.visitorToken,
            ...(statusRes.world ? { world: statusRes.world } : {}),
            ...(feeds ? { feeds } : {}),
          },
          200,
          id.setCookieHeader ? { "Set-Cookie": id.setCookieHeader } : undefined,
        );
      }

      if (url.pathname === "/api/feeds") {
        if (request.method !== "GET") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const snapshot = worldStore.getWorldSnapshot("", "");
        const feeds = await resolveWorldLiveFeeds(snapshot.creations);
        return jsonResponse(request, { ok: true, feeds }, 200, {
          "cache-control": "public, max-age=20",
        });
      }

      if (url.pathname === "/api/audit") {
        if (request.method !== "GET") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const report = worldStore.getWorldAuditReport();
        return jsonResponse(request, report, 200, {
          "cache-control": "public, max-age=10",
        });
      }

      if (url.pathname === "/api/eta") {
        if (request.method !== "GET") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const telemetry = worldStore.getBuildEtaTelemetry();
        const diagnostics = worldStore.getBuildDiagnostics();
        return jsonResponse(
          request,
          { ok: true, telemetry, diagnostics },
          200,
          { "cache-control": "public, max-age=5" },
        );
      }

      if (url.pathname === "/api/traffic-incident") {
        if (request.method !== "POST") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const csrfErr = verifyMutationSecurity(request);
        if (csrfErr) {
          return jsonResponse(request, { ok: false, error: csrfErr }, 403);
        }
        const id = await resolveVisitorIdentity(request, env, remoteAddress);
        if (!allowTrafficIncidentReport(id.ipHash)) {
          return jsonResponse(request, { ok: false, error: "Rate limited." }, 429);
        }
        const parsedBody = await readBoundedJsonBody(request, 4_096);
        if (!parsedBody.ok) {
          return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
        }
        const raw = parsedBody.data;
        const vehicleId = sanitizePlainText(raw.vehicleId, 64, true);
        const peerVehicleId = raw.peerVehicleId
          ? sanitizePlainText(raw.peerVehicleId, 64, true)
          : null;
        const allowedReasons = new Set<TrafficIncidentReason>([
          "clash_gridlock",
          "turnaround_blocked",
          "building_obstruction",
          "self_restored",
        ]);
        const rawReason = sanitizePlainText(raw.reason, 32, true) as TrafficIncidentReason;
        const reason: TrafficIncidentReason = allowedReasons.has(rawReason)
          ? rawReason
          : "self_restored";
        const x = typeof raw.x === "number" && Number.isFinite(raw.x) ? raw.x : 0;
        const z = typeof raw.z === "number" && Number.isFinite(raw.z) ? raw.z : 0;
        if (!vehicleId) {
          return jsonResponse(request, { ok: false, error: "vehicleId required." }, 400);
        }
        const result = worldStore.reportTrafficIncident({
          vehicleId,
          peerVehicleId,
          x,
          z,
          reason,
        });
        return jsonResponse(request, result, result.ok ? 200 : 404);
      }

      if (url.pathname === "/api/minigame-move") {
        if (request.method !== "POST") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const csrfErr = verifyMutationSecurity(request);
        if (csrfErr) {
          return jsonResponse(request, { ok: false, error: csrfErr }, 403);
        }
        const apiKey = env.GEMINI_API_KEY;
        if (!apiKey) {
          return jsonResponse(
            request,
            { ok: false, error: "Gemini opponent is temporarily unavailable." },
            503,
          );
        }
        const id = await resolveVisitorIdentity(request, env, remoteAddress);
        if (!allowMinigameMove(id.ipHash)) {
          return jsonResponse(
            request,
            { ok: false, error: "Too many rapid moves — pause a moment." },
            429,
          );
        }
        const parsedBody = await readBoundedJsonBody(request, 8_192);
        if (!parsedBody.ok) {
          return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
        }
        const validated = validateMinigameRequest(parsedBody.data);
        if (!validated.ok) {
          return jsonResponse(request, { ok: false, error: validated.error }, 400);
        }
        const result = await chooseMoveWithGeminiFlashLite({
          apiKey,
          configuredModel: env.MINIGAME_MODEL,
          req: validated.req,
          validMoves: validated.validMoves,
        });
        return jsonResponse(request, { ok: true, ...result }, 200);
      }

      if (url.pathname === "/api/build") {
        if (request.method !== "POST") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const csrfErr = verifyMutationSecurity(request);
        if (csrfErr) {
          return jsonResponse(request, { ok: false, error: csrfErr }, 403);
        }
        const apiKey = env.GEMINI_API_KEY;
        if (!apiKey) {
          return jsonResponse(
            request,
            { ok: false, error: "Sculpting service requires GEMINI_API_KEY." },
            503,
          );
        }

        const parsedBody = await readBoundedJsonBody(request, 5_000_000);
        if (!parsedBody.ok) {
          return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
        }
        const body = parsedBody.data;
        const prompt = sanitizePlainText(body.prompt, 480, true);
        const imgCheck = validateImageDataUrl(body.imageDataUrl);
        if (!imgCheck.ok) {
          return jsonResponse(request, { ok: false, error: imgCheck.error }, imgCheck.status);
        }
        if (!prompt && !imgCheck.base64) {
          return jsonResponse(
            request,
            { ok: false, error: "Add a photo or short description first." },
            400,
          );
        }
        if (prompt) {
          const policyRes = checkIslandContentPolicy(prompt);
          if (!policyRes.allowed) {
            return jsonResponse(request, { ok: false, error: policyRes.reason }, 400);
          }
        }

        const id = await resolveVisitorIdentity(request, env, remoteAddress);
        const cookieHeaders = id.setCookieHeader ? { "Set-Cookie": id.setCookieHeader } : undefined;

        const enqueued = await worldStore.enqueueBuildJob({
          ipHash: id.ipHash,
          cookieId: id.cookieId,
          dayKey: id.dayKey,
          prompt,
          imageBase64: imgCheck.base64,
          imageMimeType: imgCheck.mimeType,
          x: typeof body.x === "number" && Number.isFinite(body.x) ? body.x : null,
          z: typeof body.z === "number" && Number.isFinite(body.z) ? body.z : null,
          yaw: typeof body.yaw === "number" && Number.isFinite(body.yaw) ? body.yaw : null,
        });

        if (!enqueued.ok) {
          const extra = {
            ...(cookieHeaders ?? {}),
            ...(enqueued.retryAfterSec ? { "Retry-After": String(enqueued.retryAfterSec) } : {}),
          };
          return jsonResponse(
            request,
            {
              ok: false,
              ...(enqueued.alreadyPlaced
                ? { alreadyPlaced: true, myCreationId: enqueued.myCreationId }
                : {}),
              error: enqueued.error,
            },
            enqueued.status,
            extra,
          );
        }

        return jsonResponse(
          request,
          {
            ok: true,
            queued: true,
            job: enqueued.job,
            visitorToken: id.visitorToken,
          },
          200,
          cookieHeaders,
        );
      }

      if (url.pathname === "/api/grammar/stations") {
        if (request.method !== "GET") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const rawWorldLevelId = sanitizePlainText(url.searchParams.get("worldLevelId") ?? "", 32, true);
        const worldLevelId = /^[a-zA-Z0-9_-]{1,32}$/.test(rawWorldLevelId) ? rawWorldLevelId : "";
        if (worldLevelId) {
          const rawLvl = Number(url.searchParams.get("level"));
          const fallbackLevel = Number.isFinite(rawLvl)
            ? Math.max(1, Math.min(7, Math.trunc(rawLvl)))
            : 1;
          return jsonResponse(
            request,
            {
              ok: true,
              stations: getPublicStations(),
              worldStation: getPublicWorldLevelStation(worldLevelId, fallbackLevel),
            },
            200,
          );
        }
        return jsonResponse(request, { ok: true, stations: getPublicStations() }, 200);
      }

      if (url.pathname === "/api/grammar/check-task") {
        if (request.method !== "POST") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const csrfErr = verifyMutationSecurity(request);
        if (csrfErr) {
          return jsonResponse(request, { ok: false, error: csrfErr }, 403);
        }
        const parsedBody = await readBoundedJsonBody(request, 8_192);
        if (!parsedBody.ok) {
          return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
        }
        const stationId = sanitizePlainText(parsedBody.data.stationId, 48, true);
        const taskId = sanitizePlainText(parsedBody.data.taskId, 48, true);
        const rawWorldLevelId = sanitizePlainText(parsedBody.data.worldLevelId, 32, true);
        const worldLevelId = /^[a-zA-Z0-9_-]{1,32}$/.test(rawWorldLevelId) ? rawWorldLevelId : "";
        let res;
        if (worldLevelId) {
          const rawLvl = Number(parsedBody.data.level);
          const inferredLvl = Number.isFinite(rawLvl)
            ? Math.max(1, Math.min(7, Math.trunc(rawLvl)))
            : (() => {
                const m = stationId.match(/(\d+)/);
                return m ? Math.max(1, Math.min(7, Math.trunc(Number(m[1])))) : 1;
              })();
          res = evaluateWorldTaskAnswer(worldLevelId, inferredLvl, taskId, parsedBody.data.answer);
        } else {
          res = evaluateTaskAnswer(stationId, taskId, parsedBody.data.answer);
        }
        if (!res.ok) {
          return jsonResponse(request, { ok: false, error: res.error }, 404);
        }
        return jsonResponse(request, res, 200);
      }

      if (url.pathname === "/api/grammar/complete-solo") {
        if (request.method !== "POST") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const csrfErr = verifyMutationSecurity(request);
        if (csrfErr) {
          return jsonResponse(request, { ok: false, error: csrfErr }, 403);
        }
        const parsedBody = await readBoundedJsonBody(request, 16_384);
        if (!parsedBody.ok) {
          return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
        }
        const stationId = sanitizePlainText(parsedBody.data.stationId, 48, true);
        const answers =
          parsedBody.data.answers && typeof parsedBody.data.answers === "object"
            ? (parsedBody.data.answers as Record<string, unknown>)
            : {};
        const evalRes = evaluateStationSubmission(stationId, answers);
        if (!evalRes.ok) {
          return jsonResponse(request, { ok: false, error: evalRes.error }, 400);
        }
        return jsonResponse(request, { ok: true, evaluation: evalRes.evaluation }, 200);
      }

      if (url.pathname === "/api/curriculum/generate-pack") {
        if (request.method !== "POST") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const csrfErr = verifyMutationSecurity(request);
        if (csrfErr) {
          return jsonResponse(request, { ok: false, error: csrfErr }, 403);
        }
        const parsedBody = await readBoundedJsonBody(request, 8_192);
        if (!parsedBody.ok) {
          return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
        }
        const raw = parsedBody.data;
        const topic = sanitizePlainText(raw.topic, 120, true);
        if (!topic) {
          return jsonResponse(request, { ok: false, error: "topic is required." }, 400);
        }
        const rawLevel = raw.level === undefined ? 1 : Number(raw.level);
        if (!Number.isFinite(rawLevel) || rawLevel < 1 || rawLevel > 7) {
          return jsonResponse(request, { ok: false, error: "level must be between 1 and 7." }, 400);
        }
        const level = Math.trunc(rawLevel);
        const rawCount = raw.count === undefined ? 4 : Number(raw.count);
        if (!Number.isFinite(rawCount) || rawCount < 1 || rawCount > 10) {
          return jsonResponse(request, { ok: false, error: "count must be between 1 and 10." }, 400);
        }
        const count = Math.trunc(rawCount);

        const apiKey = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY || "";
        if (!apiKey) {
          return jsonResponse(
            request,
            {
              ok: false,
              error: "GEMINI_API_KEY not configured",
              fallbackAvailable: true,
            },
            503,
          );
        }

        const id = await resolveVisitorIdentity(request, env, remoteAddress);
        if (!allowPackGeneration(id.ipHash)) {
          return jsonResponse(
            request,
            { ok: false, error: "Too many pack generation requests — pause a moment." },
            429,
          );
        }

        try {
          const ai = new GoogleGenAI({ apiKey });
          const model = env.MINIGAME_MODEL?.split(",")[0]?.trim() || "gemini-3.8-flash";
          const response = await ai.models.generateContent({
            model,
            contents: `Create a JSON pack of ${count} German grammar multiple-choice tasks for CEFR/school level ${level}/7 on the topic "${topic}". Each task must have a clear German prompt with a blank (___), an English gloss, 3 to 4 distinct choices, the exact correct answer matching one choice, a short German explanation (explanationDe), and a skillTag (one of: artikel, akkusativ, dativ, genitiv, perfekt, nebensatz, satzbau, praeposition).`,
            config: {
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  topic: { type: Type.STRING },
                  level: { type: Type.INTEGER },
                  tasks: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        promptDe: { type: Type.STRING },
                        promptEn: { type: Type.STRING },
                        choices: {
                          type: Type.ARRAY,
                          items: { type: Type.STRING },
                        },
                        answer: { type: Type.STRING },
                        explanationDe: { type: Type.STRING },
                        skillTag: { type: Type.STRING },
                      },
                      required: ["promptDe", "choices", "answer", "explanationDe"],
                    },
                  },
                },
                required: ["title", "tasks"],
              },
            },
          });

          const rawText = (response.text ?? "").trim();
          const parsedPack = extractJsonObject(rawText) as {
            title?: unknown;
            topic?: unknown;
            level?: unknown;
            tasks?: unknown;
          } | null;

          if (!parsedPack || !Array.isArray(parsedPack.tasks) || parsedPack.tasks.length === 0) {
            return jsonResponse(
              request,
              {
                ok: false,
                error: "Model returned an empty or invalid topic pack.",
                fallbackAvailable: true,
              },
              502,
            );
          }

          const tasks = parsedPack.tasks
            .slice(0, count)
            .map((item, idx) => {
              const obj = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
              const choices = Array.isArray(obj.choices)
                ? obj.choices.map((c) => sanitizePlainText(c, 80, true)).filter(Boolean).slice(0, 4)
                : [];
              return {
                id: `gen-${level}-${idx + 1}`,
                promptDe: sanitizePlainText(obj.promptDe, 240, true),
                promptEn: sanitizePlainText(obj.promptEn, 240, true),
                choices,
                answer: sanitizePlainText(obj.answer, 80, true),
                explanationDe: sanitizePlainText(obj.explanationDe, 280, true),
                skillTag: sanitizePlainText(obj.skillTag, 32, true) || "satzbau",
              };
            })
            .filter((t) => t.promptDe && t.choices.length >= 2 && t.answer);

          if (tasks.length === 0) {
            return jsonResponse(
              request,
              {
                ok: false,
                error: "Generated tasks failed validation.",
                fallbackAvailable: true,
              },
              502,
            );
          }

          return jsonResponse(
            request,
            {
              ok: true,
              pack: {
                title: sanitizePlainText(parsedPack.title, 100, true) || `${topic} (Level ${level})`,
                topic,
                level,
                tasks,
              },
            },
            200,
          );
        } catch (err) {
          safeLogError("curriculum_generate_pack", redactSecrets(err, [apiKey]), [apiKey]);
          return jsonResponse(
            request,
            {
              ok: false,
              error: "Failed to generate topic pack.",
              fallbackAvailable: true,
            },
            502,
          );
        }
      }

      if (url.pathname === "/api/classroom/session") {
        if (request.method !== "GET") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const isHttps = isRequestHttps(request);
        const sess = verifyClassroomSessionCookie(request, env);
        const stationsList = getPublicStations();
        if (!sess) {
          return jsonResponse(
            request,
            { ok: true, authenticated: false, isHost: false, isStudent: false, role: null, room: null, student: null, stations: stationsList },
            200,
          );
        }
        const summary = classroomHub.getRoomSummary(sess.code);
        if (!summary) {
          return jsonResponse(
            request,
            { ok: true, authenticated: false, isHost: false, isStudent: false, role: null, room: null, student: null, stations: stationsList },
            200,
            undefined,
            buildClearClassroomSessionHeaders(isHttps),
          );
        }
        const isHost = Boolean(sess.hostToken && classroomHub.verifyHostToken(sess.code, sess.hostToken));
        const verifiedStudent =
          sess.studentId && sess.studentToken
            ? classroomHub.verifyStudentToken(sess.code, sess.studentId, sess.studentToken)
            : null;
        if (!isHost && !verifiedStudent) {
          return jsonResponse(
            request,
            { ok: true, authenticated: false, isHost: false, isStudent: false, role: null, room: null, student: null, stations: stationsList },
            200,
            undefined,
            buildClearClassroomSessionHeaders(isHttps),
          );
        }
        return jsonResponse(
          request,
          {
            ok: true,
            authenticated: true,
            isHost,
            isStudent: Boolean(verifiedStudent),
            role: verifiedStudent ? "student" : "host",
            room: summary,
            student: verifiedStudent,
            stations: stationsList,
          },
          200,
        );
      }

      if (url.pathname === "/api/classroom/leave") {
        if (request.method !== "POST") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const csrfErr = verifyMutationSecurity(request);
        if (csrfErr) {
          return jsonResponse(request, { ok: false, error: csrfErr }, 403);
        }
        const parsedBody = await readBoundedJsonBody(request, 4_096).catch(() => ({
          ok: false as const,
          error: "",
          status: 400,
        }));
        const body = parsedBody.ok ? parsedBody.data : {};
        const cookieSess = verifyClassroomSessionCookie(request, env);
        const rawCode =
          typeof body.code === "string" && body.code.trim()
            ? body.code
            : cookieSess?.code || "";
        const cleanCode = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
        const reqStudentId =
          typeof body.studentId === "string" && body.studentId.trim()
            ? body.studentId
            : cookieSess?.code === cleanCode
              ? cookieSess.studentId || ""
              : "";
        const cookieTok =
          cookieSess && cookieSess.code === cleanCode && cookieSess.studentId === reqStudentId
            ? cookieSess.studentToken
            : undefined;
        const studentToken =
          extractBearerToken(request) ||
          (typeof body.studentToken === "string" ? body.studentToken : "") ||
          cookieTok ||
          "";
        if (cleanCode && reqStudentId && studentToken) {
          const leaveRes = classroomHub.leaveStudent(cleanCode, {
            studentId: reqStudentId,
            studentToken,
          });
          if (!leaveRes.ok && leaveRes.status === 403) {
            return jsonResponse(request, { ok: false, error: leaveRes.error }, 403);
          }
        }
        return jsonResponse(
          request,
          { ok: true },
          200,
          undefined,
          buildClearClassroomSessionHeaders(isRequestHttps(request)),
        );
      }

      if (url.pathname === "/api/classroom/create") {
        if (request.method !== "POST") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const csrfErr = verifyMutationSecurity(request);
        if (csrfErr) {
          return jsonResponse(request, { ok: false, error: csrfErr }, 403);
        }
        const parsedBody = await readBoundedJsonBody(request, 8_192);
        if (!parsedBody.ok) {
          return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
        }
        const created = classroomHub.createRoom(parsedBody.data.title, {
          slapEnabled: parsedBody.data.slapEnabled,
          durationSec: parsedBody.data.durationSec,
          roundLevel: parsedBody.data.roundLevel,
        });
        const cookieHeader = signClassroomSessionCookie(
          {
            code: created.room.code,
            hostToken: created.hostToken,
          },
          env,
          isRequestHttps(request),
        );
        return jsonResponse(
          request,
          {
            ok: true,
            room: created.room,
            hostToken: created.hostToken,
            stations: getPublicStations(),
          },
          200,
          undefined,
          [cookieHeader],
        );
      }

      if (url.pathname === "/api/classroom/analytics") {
        if (request.method !== "GET") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const cookieSess = verifyClassroomSessionCookie(request, env);
        const rawCode = url.searchParams.get("code") || cookieSess?.code || "";
        const cleanCode = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (!cleanCode) {
          return jsonResponse(request, { ok: false, error: "Room code is required." }, 400);
        }
        const cookieHostTok =
          cookieSess && cookieSess.code === cleanCode ? cookieSess.hostToken : undefined;
        const hostToken =
          extractBearerToken(request) ||
          url.searchParams.get("hostToken") ||
          request.headers.get("x-host-token") ||
          cookieHostTok ||
          "";
        if (!classroomHub.getRoomSummary(cleanCode)) {
          return jsonResponse(request, { ok: false, error: "Classroom session not found." }, 404);
        }
        if (!hostToken || !classroomHub.verifyHostToken(cleanCode, hostToken)) {
          return jsonResponse(request, { ok: false, error: "Host authorization required." }, 403);
        }
        const analyticsFn = (
          classroomHub as unknown as {
            getRoomAnalytics?: (code: string, token: string) => unknown;
          }
        ).getRoomAnalytics;
        if (typeof analyticsFn !== "function") {
          return jsonResponse(
            request,
            { ok: false, error: "Room analytics not available.", tasks: [] },
            404,
          );
        }
        const analyticsRes = analyticsFn.call(classroomHub, cleanCode, hostToken);
        if (analyticsRes === null || analyticsRes === undefined) {
          return jsonResponse(request, { ok: false, error: "Classroom session not found." }, 404);
        }
        if (typeof analyticsRes === "object" && "ok" in (analyticsRes as Record<string, unknown>)) {
          const resObj = analyticsRes as Record<string, unknown>;
          if (resObj.ok === false) {
            const status = typeof resObj.status === "number" ? resObj.status : 403;
            return jsonResponse(
              request,
              { ok: false, error: typeof resObj.error === "string" ? resObj.error : "Forbidden." },
              status,
            );
          }
          return jsonResponse(request, resObj, 200);
        }
        return jsonResponse(request, { ok: true, analytics: analyticsRes }, 200);
      }

      if (url.pathname === "/api/classroom/cooperative") {
        if (request.method !== "POST") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const csrfErr = verifyMutationSecurity(request);
        if (csrfErr) {
          return jsonResponse(request, { ok: false, error: csrfErr }, 403);
        }
        const parsedBody = await readBoundedJsonBody(request, 8_192);
        if (!parsedBody.ok) {
          return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
        }
        const body = parsedBody.data;
        const cookieSess = verifyClassroomSessionCookie(request, env);
        const rawCode =
          typeof body.code === "string" && body.code.trim()
            ? body.code
            : url.searchParams.get("code") || cookieSess?.code || "";
        const cleanCode = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (!cleanCode) {
          return jsonResponse(request, { ok: false, error: "Room code is required." }, 400);
        }
        const cookieHostTok =
          cookieSess && cookieSess.code === cleanCode ? cookieSess.hostToken : undefined;
        const hostToken =
          extractBearerToken(request) ||
          (typeof body.hostToken === "string" ? body.hostToken : "") ||
          request.headers.get("x-host-token") ||
          cookieHostTok ||
          "";
        if (!classroomHub.getRoomSummary(cleanCode)) {
          return jsonResponse(request, { ok: false, error: "Classroom session not found." }, 404);
        }
        if (!hostToken || !classroomHub.verifyHostToken(cleanCode, hostToken)) {
          return jsonResponse(request, { ok: false, error: "Host authorization required." }, 403);
        }
        const enabled =
          typeof body.enabled === "boolean"
            ? body.enabled
            : typeof body.cooperativeMode === "boolean"
              ? body.cooperativeMode
              : null;
        if (enabled === null) {
          return jsonResponse(
            request,
            { ok: false, error: "Boolean enabled or cooperativeMode is required." },
            400,
          );
        }
        const setCoopFn = (
          classroomHub as unknown as {
            setCooperativeMode?: (code: string, token: string, enabled: boolean) => unknown;
          }
        ).setCooperativeMode;
        let coopRes: unknown = undefined;
        if (typeof setCoopFn === "function") {
          coopRes = setCoopFn.call(classroomHub, cleanCode, hostToken, enabled);
          if (
            coopRes &&
            typeof coopRes === "object" &&
            (coopRes as Record<string, unknown>).ok === false
          ) {
            const errObj = coopRes as Record<string, unknown>;
            const status = typeof errObj.status === "number" ? errObj.status : 400;
            return jsonResponse(
              request,
              { ok: false, error: typeof errObj.error === "string" ? errObj.error : "Update failed." },
              status,
            );
          }
        }
        mpHub.broadcastToRoom(cleanCode, {
          type: "mp_room_settings",
          roomCode: cleanCode,
          slapEnabled: classroomHub.isSlapEnabled(cleanCode),
          cooperativeMode: enabled,
        });
        if (coopRes && typeof coopRes === "object" && (coopRes as Record<string, unknown>).ok === true) {
          return jsonResponse(request, coopRes, 200);
        }
        return jsonResponse(
          request,
          {
            ok: true,
            cooperativeMode: enabled,
            room: classroomHub.getRoomSummary(cleanCode),
          },
          200,
        );
      }

      if (url.pathname === "/api/baumeister" || url.pathname.startsWith("/api/baumeister/")) {
        const subPath =
          url.pathname === "/api/baumeister"
            ? ""
            : url.pathname.slice("/api/baumeister/".length);
        const segments = subPath ? subPath.split("/").filter(Boolean) : [];
        const rawCode = segments[0] || "";
        const subAction = segments[1] || "";

        if (!rawCode) {
          if (request.method !== "POST") {
            return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
          }
          const csrfErr = verifyMutationSecurity(request);
          if (csrfErr) {
            return jsonResponse(request, { ok: false, error: csrfErr }, 403);
          }
          const id = await resolveVisitorIdentity(request, env, remoteAddress);
          if (!allowBaumeisterCreate(id.ipHash)) {
            return jsonResponse(request, { ok: false, error: "Rate limited." }, 429);
          }
          const parsedBody = await readBoundedJsonBody(request, 24_576);
          if (!parsedBody.ok) {
            return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
          }
          const created = baumeisterStore.createChallenge(parsedBody.data);
          if (!created.ok) {
            return jsonResponse(request, { ok: false, error: created.error }, created.status);
          }
          return jsonResponse(request, created, 201);
        }

        if (!subAction) {
          if (request.method !== "GET") {
            return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
          }
          const challenge = baumeisterStore.getChallenge(rawCode);
          if (!challenge) {
            return jsonResponse(request, { ok: false, error: "Baumeister challenge not found." }, 404);
          }
          return jsonResponse(request, { ok: true, challenge }, 200);
        }

        if (subAction === "stats") {
          if (request.method !== "GET") {
            return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
          }
          const stats = baumeisterStore.getChallengeStats(rawCode);
          if (!stats) {
            return jsonResponse(request, { ok: false, error: "Baumeister challenge not found." }, 404);
          }
          return jsonResponse(request, { ok: true, ...stats }, 200);
        }

        if (subAction === "stumble") {
          if (request.method !== "POST") {
            return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
          }
          const csrfErr = verifyMutationSecurity(request);
          if (csrfErr) {
            return jsonResponse(request, { ok: false, error: csrfErr }, 403);
          }
          const id = await resolveVisitorIdentity(request, env, remoteAddress);
          if (!allowBaumeisterRecord(id.ipHash)) {
            return jsonResponse(request, { ok: false, error: "Rate limited." }, 429);
          }
          const parsedBody = await readBoundedJsonBody(request, 8_192);
          if (!parsedBody.ok) {
            return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
          }
          const recorded = baumeisterStore.recordStumble(rawCode, {
            itemId: parsedBody.data.itemId,
            correct: parsedBody.data.correct,
            results: parsedBody.data.results,
            played: parsedBody.data.played,
          });
          if (!recorded.ok) {
            return jsonResponse(request, { ok: false, error: recorded.error }, recorded.status);
          }
          return jsonResponse(request, recorded, 200);
        }

        return jsonResponse(request, { ok: false, error: "Not found." }, 404);
      }

      if (url.pathname === "/api/classroom/freeze") {
        if (request.method !== "POST") {
          return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
        }
        const csrfErr = verifyMutationSecurity(request);
        if (csrfErr) {
          return jsonResponse(request, { ok: false, error: csrfErr }, 403);
        }
        const parsedBody = await readBoundedJsonBody(request, 8_192);
        if (!parsedBody.ok) {
          return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
        }
        const body = parsedBody.data;
        const cookieSess = verifyClassroomSessionCookie(request, env);
        const rawCode =
          typeof body.code === "string" && body.code.trim()
            ? body.code
            : url.searchParams.get("code") || cookieSess?.code || "";
        const cleanCode = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (!cleanCode) {
          return jsonResponse(request, { ok: false, error: "Room code is required." }, 400);
        }
        const cookieHostTok =
          cookieSess && cookieSess.code === cleanCode ? cookieSess.hostToken : undefined;
        const hostToken =
          extractBearerToken(request) ||
          (typeof body.hostToken === "string" ? body.hostToken : "") ||
          request.headers.get("x-host-token") ||
          cookieHostTok ||
          "";
        const freezeRes = classroomHub.setFreezeState(cleanCode, hostToken, {
          active: body.active,
          promptDe: body.promptDe,
          promptEn: body.promptEn,
          taskId: body.taskId,
          stationId: body.stationId,
          note: body.note,
          choices: body.choices,
        });
        if (!freezeRes.ok) {
          return jsonResponse(request, { ok: false, error: freezeRes.error }, freezeRes.status);
        }
        return jsonResponse(request, freezeRes, 200);
      }

      if (url.pathname === "/api/classroom" || url.pathname.startsWith("/api/classroom/")) {
        const subPath = url.pathname === "/api/classroom"
          ? ""
          : url.pathname.slice("/api/classroom/".length);
        const segments = subPath ? subPath.split("/").filter(Boolean) : [];
        const rawCode = segments[0] || url.searchParams.get("code") || "";
        const action = segments[1] || "";

        if (!action) {
          if (request.method !== "GET") {
            return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
          }
          const summary = classroomHub.getRoomSummary(rawCode);
          if (!summary) {
            return jsonResponse(request, { ok: false, error: "Classroom session not found." }, 404);
          }
          return jsonResponse(
            request,
            { ok: true, room: summary, stations: getPublicStations() },
            200,
          );
        }

        if (action === "join") {
          if (request.method !== "POST") {
            return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
          }
          const csrfErr = verifyMutationSecurity(request);
          if (csrfErr) {
            return jsonResponse(request, { ok: false, error: csrfErr }, 403);
          }
          const parsedBody = await readBoundedJsonBody(request, 8_192);
          if (!parsedBody.ok) {
            return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
          }
          const cookieSess = verifyClassroomSessionCookie(request, env);
          const reqStudentId = parsedBody.data.studentId;
          const bearerTok = extractBearerToken(request);
          const cookieStudentTok =
            cookieSess &&
            cookieSess.code === rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "") &&
            cookieSess.studentId === reqStudentId
              ? cookieSess.studentToken
              : undefined;
          const providedStudentToken =
            bearerTok ||
            (typeof parsedBody.data.studentToken === "string" ? parsedBody.data.studentToken : "") ||
            cookieStudentTok ||
            "";

          const joinRes = classroomHub.joinStudent(rawCode, {
            name: parsedBody.data.name,
            color: parsedBody.data.color,
            studentId: reqStudentId,
            studentToken: providedStudentToken,
          });
          if (!joinRes.ok) {
            return jsonResponse(request, { ok: false, error: joinRes.error }, joinRes.status);
          }

          // Preserve valid host privilege if teacher clicks "Also Join as Player" in their own room
          const preservedHostToken =
            cookieSess &&
            cookieSess.code === joinRes.room.code &&
            cookieSess.hostToken &&
            classroomHub.verifyHostToken(joinRes.room.code, cookieSess.hostToken)
              ? cookieSess.hostToken
              : undefined;

          const cookieHeader = signClassroomSessionCookie(
            {
              code: joinRes.room.code,
              ...(preservedHostToken ? { hostToken: preservedHostToken } : {}),
              studentId: joinRes.student.id,
              studentToken: joinRes.studentToken,
            },
            env,
            isRequestHttps(request),
          );

          return jsonResponse(
            request,
            {
              ok: true,
              isHost: Boolean(preservedHostToken),
              student: joinRes.student,
              studentToken: joinRes.studentToken,
              room: joinRes.room,
              stations: getPublicStations(),
            },
            200,
            undefined,
            [cookieHeader],
          );
        }

        if (action === "submit") {
          if (request.method !== "POST") {
            return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
          }
          const csrfErr = verifyMutationSecurity(request);
          if (csrfErr) {
            return jsonResponse(request, { ok: false, error: csrfErr }, 403);
          }
          const parsedBody = await readBoundedJsonBody(request, 16_384);
          if (!parsedBody.ok) {
            return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
          }
          const cookieSess = verifyClassroomSessionCookie(request, env);
          const cleanCode = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
          const reqStudentId = parsedBody.data.studentId;
          const cookieTok =
            cookieSess && cookieSess.code === cleanCode && cookieSess.studentId === reqStudentId
              ? cookieSess.studentToken
              : undefined;
          const studentToken =
            extractBearerToken(request) ||
            (typeof parsedBody.data.studentToken === "string" ? parsedBody.data.studentToken : "") ||
            cookieTok ||
            "";
          const answers =
            parsedBody.data.answers && typeof parsedBody.data.answers === "object"
              ? (parsedBody.data.answers as Record<string, unknown>)
              : {};
          const submitRes = classroomHub.submitStationAttempt(rawCode, {
            studentId: reqStudentId,
            studentToken,
            stationId: parsedBody.data.stationId,
            answers,
          });
          if (!submitRes.ok) {
            return jsonResponse(request, { ok: false, error: submitRes.error }, submitRes.status);
          }
          return jsonResponse(request, submitRes, 200);
        }

        if (action === "profile") {
          if (request.method !== "POST") {
            return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
          }
          const csrfErr = verifyMutationSecurity(request);
          if (csrfErr) {
            return jsonResponse(request, { ok: false, error: csrfErr }, 403);
          }
          const parsedBody = await readBoundedJsonBody(request, 8_192);
          if (!parsedBody.ok) {
            return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
          }
          const cookieSess = verifyClassroomSessionCookie(request, env);
          const cleanCode = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
          const reqStudentId =
            typeof parsedBody.data.studentId === "string"
              ? parsedBody.data.studentId
              : cookieSess?.code === cleanCode
                ? cookieSess.studentId
                : "";
          const cookieTok =
            cookieSess && cookieSess.code === cleanCode && cookieSess.studentId === reqStudentId
              ? cookieSess.studentToken
              : undefined;
          const studentToken =
            extractBearerToken(request) ||
            (typeof parsedBody.data.studentToken === "string" ? parsedBody.data.studentToken : "") ||
            cookieTok ||
            "";
          const updRes = classroomHub.updateStudentProfile(rawCode, {
            studentId: reqStudentId,
            studentToken,
            name: parsedBody.data.name,
            color: parsedBody.data.color,
          });
          if (!updRes.ok) {
            return jsonResponse(request, { ok: false, error: updRes.error }, updRes.status);
          }
          return jsonResponse(request, updRes, 200);
        }

        if (action === "freeze") {
          if (request.method !== "POST") {
            return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
          }
          const csrfErr = verifyMutationSecurity(request);
          if (csrfErr) {
            return jsonResponse(request, { ok: false, error: csrfErr }, 403);
          }
          const parsedBody = await readBoundedJsonBody(request, 8_192);
          if (!parsedBody.ok) {
            return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
          }
          const body = parsedBody.data;
          const cookieSess = verifyClassroomSessionCookie(request, env);
          const cleanCode = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
          const cookieHostTok =
            cookieSess && cookieSess.code === cleanCode ? cookieSess.hostToken : undefined;
          const hostToken =
            extractBearerToken(request) ||
            (typeof body.hostToken === "string" ? body.hostToken : "") ||
            request.headers.get("x-host-token") ||
            cookieHostTok ||
            "";
          const freezeRes = classroomHub.setFreezeState(rawCode, hostToken, {
            active: body.active,
            promptDe: body.promptDe,
            promptEn: body.promptEn,
            taskId: body.taskId,
            stationId: body.stationId,
            note: body.note,
            choices: body.choices,
          });
          if (!freezeRes.ok) {
            return jsonResponse(request, { ok: false, error: freezeRes.error }, freezeRes.status);
          }
          return jsonResponse(request, freezeRes, 200);
        }

        if (action === "settings") {
          if (request.method !== "POST") {
            return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
          }
          const csrfErr = verifyMutationSecurity(request);
          if (csrfErr) {
            return jsonResponse(request, { ok: false, error: csrfErr }, 403);
          }
          const parsedBody = await readBoundedJsonBody(request, 8_192);
          if (!parsedBody.ok) {
            return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
          }
          const cookieSess = verifyClassroomSessionCookie(request, env);
          const cleanCode = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
          const cookieHostTok =
            cookieSess && cookieSess.code === cleanCode ? cookieSess.hostToken : undefined;
          const hostToken =
            extractBearerToken(request) ||
            (typeof parsedBody.data.hostToken === "string" ? parsedBody.data.hostToken : "") ||
            cookieHostTok ||
            "";
          const updateRes = classroomHub.updateRoomSettings(rawCode, hostToken, {
            slapEnabled: parsedBody.data.slapEnabled,
          });
          if (!updateRes.ok) {
            return jsonResponse(request, { ok: false, error: updateRes.error }, updateRes.status);
          }
          return jsonResponse(request, updateRes, 200);
        }

        if (action === "round") {
          if (request.method !== "POST") {
            return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
          }
          const csrfErr = verifyMutationSecurity(request);
          if (csrfErr) {
            return jsonResponse(request, { ok: false, error: csrfErr }, 403);
          }
          const parsedBody = await readBoundedJsonBody(request, 8_192);
          if (!parsedBody.ok) {
            return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
          }
          const cookieSess = verifyClassroomSessionCookie(request, env);
          const cleanCode = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
          const cookieHostTok =
            cookieSess && cookieSess.code === cleanCode ? cookieSess.hostToken : undefined;
          const hostToken =
            extractBearerToken(request) ||
            (typeof parsedBody.data.hostToken === "string" ? parsedBody.data.hostToken : "") ||
            cookieHostTok ||
            "";
          const roundAction = sanitizePlainText(parsedBody.data.action, 24, true);
          let roundRes:
            | { ok: true; room: unknown }
            | { ok: false; status: number; error: string };
          if (roundAction === "start") {
            roundRes = classroomHub.startRound(rawCode, hostToken, {
              durationSec: parsedBody.data.durationSec,
              roundLevel: parsedBody.data.roundLevel,
            });
          } else if (roundAction === "end") {
            roundRes = classroomHub.endRound(rawCode, hostToken);
          } else if (roundAction === "lobby") {
            roundRes = classroomHub.resetToLobby(rawCode, hostToken);
          } else if (roundAction === "config") {
            roundRes = classroomHub.updateRoundConfig(rawCode, hostToken, {
              durationSec: parsedBody.data.durationSec,
              roundLevel: parsedBody.data.roundLevel,
            });
          } else {
            return jsonResponse(request, { ok: false, error: "Unknown round action." }, 400);
          }
          if (!roundRes.ok) {
            return jsonResponse(request, { ok: false, error: roundRes.error }, roundRes.status);
          }
          return jsonResponse(request, roundRes, 200);
        }

        if (action === "finish-round") {
          if (request.method !== "POST") {
            return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
          }
          const csrfErr = verifyMutationSecurity(request);
          if (csrfErr) {
            return jsonResponse(request, { ok: false, error: csrfErr }, 403);
          }
          const parsedBody = await readBoundedJsonBody(request, 8_192);
          if (!parsedBody.ok) {
            return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
          }
          const cookieSess = verifyClassroomSessionCookie(request, env);
          const cleanCode = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
          const reqStudentId =
            typeof parsedBody.data.studentId === "string"
              ? parsedBody.data.studentId
              : cookieSess?.code === cleanCode
                ? cookieSess.studentId
                : "";
          const cookieTok =
            cookieSess && cookieSess.code === cleanCode && cookieSess.studentId === reqStudentId
              ? cookieSess.studentToken
              : undefined;
          const studentToken =
            extractBearerToken(request) ||
            (typeof parsedBody.data.studentToken === "string" ? parsedBody.data.studentToken : "") ||
            cookieTok ||
            "";
          const finishRes = classroomHub.recordRoundFinish(rawCode, {
            studentId: reqStudentId,
            studentToken,
            elapsedSec: parsedBody.data.elapsedSec,
            stars: parsedBody.data.stars,
          });
          if (!finishRes.ok) {
            return jsonResponse(request, { ok: false, error: finishRes.error }, finishRes.status);
          }
          return jsonResponse(request, finishRes, 200);
        }

        if (action === "lounge-bonus") {
          if (request.method !== "POST") {
            return jsonResponse(request, { ok: false, error: "Method not allowed." }, 405);
          }
          const csrfErr = verifyMutationSecurity(request);
          if (csrfErr) {
            return jsonResponse(request, { ok: false, error: csrfErr }, 403);
          }
          const parsedBody = await readBoundedJsonBody(request, 4_096);
          if (!parsedBody.ok) {
            return jsonResponse(request, { ok: false, error: parsedBody.error }, parsedBody.status);
          }
          const cookieSess = verifyClassroomSessionCookie(request, env);
          const cleanCode = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
          const reqStudentId =
            typeof parsedBody.data.studentId === "string"
              ? parsedBody.data.studentId
              : cookieSess?.code === cleanCode
                ? cookieSess.studentId
                : "";
          const cookieTok =
            cookieSess && cookieSess.code === cleanCode && cookieSess.studentId === reqStudentId
              ? cookieSess.studentToken
              : undefined;
          const studentToken =
            extractBearerToken(request) ||
            (typeof parsedBody.data.studentToken === "string" ? parsedBody.data.studentToken : "") ||
            cookieTok ||
            "";
          const bonusRes = classroomHub.addLoungeBonus(rawCode, {
            studentId: reqStudentId,
            studentToken,
            points: parsedBody.data.points,
          });
          if (!bonusRes.ok) {
            return jsonResponse(request, { ok: false, error: bonusRes.error }, bonusRes.status);
          }
          mpHub.creditPowerEnergy(cleanCode, reqStudentId);
          return jsonResponse(request, bonusRes, 200);
        }
      }

      return jsonResponse(request, { ok: false, error: "Not found." }, 404);
    } catch (err) {
      safeLogError("api_unhandled", err, [env.GEMINI_API_KEY, env.CREATOR_HMAC_SECRET]);
      return jsonResponse(request, { ok: false, error: "Internal server error." }, 500);
    }
  }

  const isProd = process.env.NODE_ENV === "production";
  const distDir = path.join(__dirname, "dist");
  const publicDir = path.join(__dirname, "public");

  const httpServer = http.createServer();

  let viteMiddleware: ((req: NodeIncomingReq, res: NodeServerRes, next: () => void) => void) | null =
    null;

  if (!isProd || !fs.existsSync(path.join(distDir, "index.html"))) {
    const vite = await createViteServer({
      root: __dirname,
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        allowedHosts: true,
      },
      appType: "spa",
    });
    viteMiddleware = vite.middlewares as unknown as (
      req: NodeIncomingReq,
      res: NodeServerRes,
      next: () => void,
    ) => void;
  }

  httpServer.on("request", async (req: NodeIncomingReq, res: NodeServerRes) => {
    const urlPath = (req.url || "/").split("?")[0];

    if (urlPath.startsWith("/api/")) {
      const env = resolveRuntimeEnv();
      const webReq = toWebRequest(req);
      const webRes = await handleApiRequest(webReq, env, req.socket?.remoteAddress);
      await sendWebResponse(res, webRes);
      return;
    }

    if (viteMiddleware) {
      viteMiddleware(req, res, () => {
        if (!res.headersSent) {
          res.statusCode = 404;
          res.end("Not Found");
        }
      });
      return;
    }

    if (tryServeStaticFile(req, res, distDir)) return;
    if (tryServeStaticFile(req, res, publicDir)) return;

    const indexPath = path.join(distDir, "index.html");
    if (fs.existsSync(indexPath)) {
      res.statusCode = 200;
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.setHeader("cache-control", "no-store, no-cache, must-revalidate");
      fs.createReadStream(indexPath).pipe(res as unknown as NodeJS.WritableStream);
      return;
    }
    res.statusCode = 404;
    res.end("Not Found");
  });

  httpServer.on("upgrade", (req: NodeIncomingReq, socket: NodeUpgradeSocket, head: Uint8Array) => {
    const handled = mpHub.handleUpgrade(req, socket, head);
    if (!handled && !viteMiddleware) {
      socket.destroy();
    }
  });

  const listenPort = customPort ?? PORT;
  await new Promise<void>((resolve) => {
    httpServer.listen(listenPort, HOST, () => {
      console.log(`GeminIsland server listening on http://${HOST}:${listenPort}`);
      resolve();
    });
  });

  return {
    httpServer,
    worldStore,
    mpHub,
    close: () =>
      new Promise<void>((resolve) => {
        classroomHub.dispose();
        mpHub.dispose();
        httpServer.close(() => resolve());
      }),
  };
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(url.fileURLToPath(import.meta.url));

if (isMainModule) {
  void startServer();
}
