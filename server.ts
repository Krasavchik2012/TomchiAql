import express from "express";
import fs from "fs";
import path from "path";
import http from "http";
import crypto from "crypto";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { WebSocketServer, WebSocket } from "ws";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY sozlanmagan. AI Studio Settings > Secrets bo'limida kalitni tekshiring."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

let cachedTtsClient: GoogleGenAI | null = null;
function getGeminiTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY sozlanmagan. AI Studio Settings > Secrets bo'limida kalitni tekshiring."
    );
  }
  if (!cachedTtsClient) {
    cachedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return cachedTtsClient;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientGeminiError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("503") ||
    msg.includes("unavailable") ||
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("429") ||
    msg.includes("resource_exhausted") ||
    msg.includes("econnreset") ||
    msg.includes("etimedout")
  );
}

function formatFriendlyAiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes("503") || lower.includes("unavailable") || lower.includes("high demand")) {
    return "Hozir Gemini AI serverlarida yuklama vaqtincha yuqori. Iltimos, 5–10 soniyadan keyin qayta yuboring.";
  }
  if (lower.includes("429") || lower.includes("resource_exhausted") || lower.includes("quota")) {
    return "API so'rov limiti vaqtincha to'ldi. Birozdan so'ng qayta urinib ko'ring.";
  }
  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403")) {
    return "GEMINI_API_KEY noto'g'ri yoki ruxsati cheklangan. Kalitni tekshiring.";
  }
  return raw;
}

async function generateWithFallback(
  ai: GoogleGenAI,
  primaryModel: string,
  fallbackModel: string,
  contents: unknown,
  config?: Record<string, unknown>
) {
  const attempts: { model: string; delayMs: number }[] = [
    { model: primaryModel, delayMs: 0 },
    { model: primaryModel, delayMs: 800 },
    { model: fallbackModel, delayMs: 400 },
  ];

  let lastErr: unknown;
  for (const step of attempts) {
    if (step.delayMs > 0) await sleep(step.delayMs);
    const stepConfig =
      step.model === "gemini-3.1-flash-lite" && config
        ? { ...config, thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } }
        : config;

    try {
      return await ai.models.generateContent({
        model: step.model,
        contents: contents as never,
        config: stepConfig as never,
      });
    } catch (err) {
      lastErr = err;
      if (!isTransientGeminiError(err)) {
        throw err;
      }
      console.warn(`[Gemini retry] ${step.model} transient error, trying next fallback...`);
    }
  }
  throw lastErr;
}


type ClientAuthMode = "demo" | "local" | "supabase";
type TrackedUserStatus = "active" | "blocked";

interface AdminCredentialRecord {
  username: string;
  passwordSalt: string;
  passwordHash: string;
  updatedAt: string;
}

interface TrackedUserRecord {
  clientId: string;
  supabaseUserId?: string;
  displayName: string;
  email: string;
  authMode: ClientAuthMode;
  farmCount: number;
  fieldCount: number;
  totalAreaHa: number;
  lastView: string;
  deviceLabel: string;
  firstSeenAt: string;
  lastSeenAt: string;
  heartbeatCount: number;
  status: TrackedUserStatus;
  adminNote: string;
}

interface AuditLogEntry {
  id: string;
  action: string;
  actor: string;
  target: string;
  details: string;
  createdAt: string;
}

interface PlatformMetrics {
  aiAssistantCount: number;
  aiDiagnoseCount: number;
  aiTranscribeCount: number;
  aiTtsCount: number;
  weatherCount: number;
  geocodeCount: number;
  booksCount: number;
}

interface DirectMessageRecord {
  id: string;
  conversationKey: string;
  senderId: string;
  recipientId: string;
  text: string;
  createdAt: string;
  readAt: string | null;
}

interface ChatGroupRecord {
  id: string;
  name: string;
  canalName: string;
  description: string;
  createdBy: string;
  createdAt: string;
}

interface ChatGroupMessageRecord {
  id: string;
  groupId: string;
  senderId: string;
  senderName: string;
  senderShortCode: string;
  text: string;
  isAnnouncement?: boolean;
  createdAt: string;
}

interface WaterExchangeRecord {
  id: string;
  kind: "offer" | "request" | "swap";
  canalName: string;
  region: string;
  date: string;
  timeSlot: string;
  hours: number;
  authorName: string;
  contactNote: string;
  description: string;
  status: "open" | "reserved";
  reservedBy?: string;
  createdAt: string;
}

interface WaterIncidentRecord {
  id: string;
  type: "canal_leak" | "pipe_burst" | "saline_seep" | "waste";
  severity: "low" | "medium" | "high";
  title: string;
  description: string;
  lat: number;
  lon: number;
  reporterName: string;
  status: "open" | "resolved";
  photoDataUrl?: string;
  createdAt: string;
  resolvedAt?: string;
}

interface PlatformStore {
  admin: AdminCredentialRecord | null;
  users: Record<string, TrackedUserRecord>;
  metrics: PlatformMetrics;
  auditLogs: AuditLogEntry[];
  directMessages: Record<string, DirectMessageRecord[]>;
  chatSecrets: Record<string, string>;
  chatGroups: ChatGroupRecord[];
  groupMessages: Record<string, ChatGroupMessageRecord[]>;
  waterExchanges: WaterExchangeRecord[];
  waterIncidents: WaterIncidentRecord[];
}

const DATA_DIR = path.resolve(__dirname, ".data");
const STORE_PATH = path.join(DATA_DIR, "platform_store.json");

function createDefaultChatGroups(): ChatGroupRecord[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: "umumiy_fermerlar",
      name: "Umumiy fermerlar chati",
      canalName: "Respublika bo‘yicha",
      description: "Barcha fermerlar va agronomlar o‘rtasida tajriba almashish hamda tezkor savol-javob.",
      createdBy: "system",
      createdAt: nowIso,
    },
    {
      id: "suv_navbati_elonlar",
      name: "Suv navbati va e’lonlar",
      canalName: "Barcha kanallar",
      description: "Ariq va kanallarda suv ochilishi, navbat jadvali hamda shoshilinch ogohlantirishlar.",
      createdBy: "system",
      createdAt: nowIso,
    },
  ];
}

function createDefaultStore(): PlatformStore {
  return {
    admin: null,
    users: {},
    metrics: {
      aiAssistantCount: 0,
      aiDiagnoseCount: 0,
      aiTranscribeCount: 0,
      aiTtsCount: 0,
      weatherCount: 0,
      geocodeCount: 0,
      booksCount: 0,
    },
    auditLogs: [],
    directMessages: {},
    chatSecrets: {},
    chatGroups: createDefaultChatGroups(),
    groupMessages: {},
    waterExchanges: [],
    waterIncidents: [],
  };
}

function loadPlatformStore(): PlatformStore {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return createDefaultStore();
    }
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<PlatformStore>;
    const defaults = createDefaultStore();
    return {
      admin: parsed.admin && parsed.admin.username && parsed.admin.passwordHash ? parsed.admin : null,
      users: parsed.users && typeof parsed.users === "object" ? parsed.users : {},
      metrics: { ...defaults.metrics, ...(parsed.metrics ?? {}) },
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs.slice(0, 100) : [],
      directMessages:
        parsed.directMessages && typeof parsed.directMessages === "object"
          ? parsed.directMessages
          : {},
      chatSecrets:
        parsed.chatSecrets && typeof parsed.chatSecrets === "object"
          ? parsed.chatSecrets
          : {},
      chatGroups:
        Array.isArray(parsed.chatGroups) && parsed.chatGroups.length > 0
          ? parsed.chatGroups
          : createDefaultChatGroups(),
      groupMessages:
        parsed.groupMessages && typeof parsed.groupMessages === "object"
          ? parsed.groupMessages
          : {},
      waterExchanges: Array.isArray(parsed.waterExchanges)
        ? parsed.waterExchanges.slice(0, 200)
        : [],
      waterIncidents: Array.isArray(parsed.waterIncidents)
        ? parsed.waterIncidents.slice(0, 200)
        : [],
    };
  } catch (err) {
    console.warn("[store] Failed to load platform_store.json, starting fresh:", err);
    return createDefaultStore();
  }
}

type StorageMode = "supabase" | "supabase_needs_table" | "local_file";

const SUPABASE_URL =
  String(process.env.SUPABASE_URL ?? "").trim() || "https://hpdghlyntmwsnfsbnovy.supabase.co";
const SUPABASE_SERVICE_ROLE_KEY = String(process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();

const supabaseAdmin: SupabaseClient | null =
  SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
    : null;

function isMissingTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table")
  );
}

let storageMode: StorageMode = supabaseAdmin ? "supabase" : "local_file";

async function loadInitialPlatformStore(): Promise<PlatformStore> {
  const localStore = loadPlatformStore();
  if (!supabaseAdmin) {
    storageMode = "local_file";
    return localStore;
  }

  try {
    const queryPromise = supabaseAdmin
      .from("tomchiaql_admin_state")
      .select("state")
      .eq("id", "primary")
      .maybeSingle();
    const timeoutPromise = new Promise<{ data: null; error: { message: string } }>((resolve) =>
      setTimeout(() => resolve({ data: null, error: { message: "Supabase startup check timeout" } }), 2500)
    );
    const { data, error } = await Promise.race([queryPromise, timeoutPromise]);

    if (error) {
      if (isMissingTableError(error)) {
        storageMode = "supabase_needs_table";
        console.warn("[store] Supabase table tomchiaql_admin_state not created yet; using local fallback.");
      } else {
        storageMode = "local_file";
        console.warn("[store] Supabase read error, using local fallback:", error.message);
      }
      return localStore;
    }

    storageMode = "supabase";
    if (data?.state && typeof data.state === "object") {
      const parsed = data.state as Partial<PlatformStore>;
      const defaults = createDefaultStore();
      return {
        admin: parsed.admin && parsed.admin.username && parsed.admin.passwordHash ? parsed.admin : localStore.admin,
        users: {
          ...localStore.users,
          ...(parsed.users && typeof parsed.users === "object" ? parsed.users : {}),
        },
        metrics: { ...defaults.metrics, ...(parsed.metrics ?? {}) },
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs.slice(0, 100) : localStore.auditLogs,
        directMessages:
          parsed.directMessages && typeof parsed.directMessages === "object"
            ? parsed.directMessages
            : localStore.directMessages,
        chatSecrets:
          parsed.chatSecrets && typeof parsed.chatSecrets === "object"
            ? { ...localStore.chatSecrets, ...parsed.chatSecrets }
            : localStore.chatSecrets,
        chatGroups:
          Array.isArray(parsed.chatGroups) && parsed.chatGroups.length > 0
            ? parsed.chatGroups
            : localStore.chatGroups,
        groupMessages:
          parsed.groupMessages && typeof parsed.groupMessages === "object"
            ? { ...localStore.groupMessages, ...parsed.groupMessages }
            : localStore.groupMessages,
        waterExchanges: Array.isArray(parsed.waterExchanges)
          ? parsed.waterExchanges
          : localStore.waterExchanges,
        waterIncidents: Array.isArray(parsed.waterIncidents)
          ? parsed.waterIncidents
          : localStore.waterIncidents,
      };
    }

    // Table exists and is empty: seed from localStore if anything exists
    await pushStoreToSupabase(localStore);
    return localStore;
  } catch (err) {
    console.warn("[store] Supabase init exception, using local fallback:", err);
    return localStore;
  }
}

async function pushStoreToSupabase(store: PlatformStore): Promise<void> {
  if (!supabaseAdmin) return;
  try {
    const { error } = await supabaseAdmin.from("tomchiaql_admin_state").upsert(
      {
        id: "primary",
        state: store,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );
    if (error) {
      if (isMissingTableError(error)) {
        storageMode = "supabase_needs_table";
      } else {
        console.warn("[store] Supabase upsert warning:", error.message);
      }
    } else {
      storageMode = "supabase";
    }
  } catch (err) {
    console.warn("[store] Supabase upsert exception:", err);
  }
}

let storeWriteTimer: NodeJS.Timeout | null = null;
function writePlatformStoreSync(store: PlatformStore) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), "utf8");
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.error("[store] Failed to persist platform_store.json:", err);
  }
  void pushStoreToSupabase(store);
}

function schedulePlatformStoreWrite(store: PlatformStore) {
  if (storeWriteTimer) return;
  storeWriteTimer = setTimeout(() => {
    storeWriteTimer = null;
    writePlatformStoreSync(store);
  }, 1500);
}

function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash: derived };
}

function safeEqualText(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  try {
    const { hash } = hashPassword(password, salt);
    const bufA = Buffer.from(hash, "hex");
    const bufB = Buffer.from(expectedHash, "hex");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function detectDeviceLabel(userAgent: string): string {
  const ua = userAgent.toLowerCase();
  if (ua.includes("android")) return "Android";
  if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ios")) return "iPhone / iOS";
  if (ua.includes("windows")) return "Windows kompyuter";
  if (ua.includes("mac os") || ua.includes("macintosh")) return "Mac kompyuter";
  if (ua.includes("linux")) return "Linux";
  return "Brauzer";
}

function getClientIp(req: express.Request): string {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || req.ip || "unknown";
}

async function startServer() {
  const app = express();
  const portArgIdx = process.argv.indexOf("--port");
  const cliPort = portArgIdx !== -1 ? Number(process.argv[portArgIdx + 1]) : NaN;
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  const defaultAppPort = Number(process.env.DEFAULT_APP_PORT) || 3000;
  const port =
    Number.isFinite(cliPort) && cliPort > 0
      ? cliPort
      : envPort && (!nginxPort || envPort !== nginxPort)
      ? envPort
      : defaultAppPort;

  app.use(express.json({ limit: "15mb" }));

  const store = await loadInitialPlatformStore();
  if (!Array.isArray(store.chatGroups) || store.chatGroups.length === 0) {
    store.chatGroups = createDefaultChatGroups();
    schedulePlatformStoreWrite(store);
  }

  // If ADMIN_USERNAME and ADMIN_PASSWORD env vars are provided, load them into runtime credential state
  const envUser = String(process.env.ADMIN_USERNAME ?? "").trim();
  const envPass = String(process.env.ADMIN_PASSWORD ?? "");
  const envManaged = Boolean(envUser && envPass);
  let activeAdmin: AdminCredentialRecord | null = envManaged
    ? (() => {
        const { salt, hash } = hashPassword(envPass);
        return {
          username: envUser,
          passwordSalt: salt,
          passwordHash: hash,
          updatedAt: new Date().toISOString(),
        };
      })()
    : store.admin;

  const adminSessions = new Map<string, { username: string; expiresAt: number }>();
  const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

  const authRateLimits = new Map<string, { failures: number; resetAt: number }>();
  const RATE_WINDOW_MS = 10 * 60 * 1000;
  const MAX_AUTH_FAILURES = 8;

  function isRateLimited(ip: string): boolean {
    const rec = authRateLimits.get(ip);
    if (!rec) return false;
    if (Date.now() > rec.resetAt) {
      authRateLimits.delete(ip);
      return false;
    }
    return rec.failures >= MAX_AUTH_FAILURES;
  }

  function recordAuthFailure(ip: string) {
    const now = Date.now();
    const rec = authRateLimits.get(ip);
    if (!rec || now > rec.resetAt) {
      authRateLimits.set(ip, { failures: 1, resetAt: now + RATE_WINDOW_MS });
    } else {
      rec.failures += 1;
    }
  }

  function clearAuthFailure(ip: string) {
    authRateLimits.delete(ip);
  }

  function appendAuditLog(action: string, actor: string, target: string, details: string) {
    store.auditLogs.unshift({
      id: crypto.randomUUID(),
      action,
      actor,
      target,
      details,
      createdAt: new Date().toISOString(),
    });
    if (store.auditLogs.length > 100) {
      store.auditLogs.length = 100;
    }
  }

  function issueAdminToken(username: string): string {
    const token = crypto.randomBytes(32).toString("hex");
    adminSessions.set(token, {
      username,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    return token;
  }

  function getAdminSessionFromReq(req: express.Request): { token: string; username: string } | null {
    const authHeader = String(req.headers.authorization || "");
    if (!authHeader.startsWith("Bearer ")) return null;
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    const session = adminSessions.get(token);
    if (!session) return null;
    if (Date.now() > session.expiresAt) {
      adminSessions.delete(token);
      return null;
    }
    return { token, username: session.username };
  }

  function requireAdmin(
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) {
    const session = getAdminSessionFromReq(req);
    if (!session) {
      return res.status(401).json({ error: "Admin sessiyasi yaroqsiz yoki muddati tugagan." });
    }
    res.locals.adminToken = session.token;
    res.locals.adminUsername = session.username;
    return next();
  }

  function enforceNotBlocked(req: express.Request, res: express.Response): boolean {
    const clientId = String(req.headers["x-client-id"] || "").trim();
    const userRec = clientId ? store.users[clientId] : undefined;
    const linkedSupa = userRec?.supabaseUserId
      ? store.users[`supa_${userRec.supabaseUserId}`]
      : undefined;
    if (userRec?.status === "blocked" || linkedSupa?.status === "blocked") {
      res.status(403).json({
        error: "Sizning kirish huquqingiz administrator tomonidan vaqtincha cheklangan.",
      });
      return false;
    }
    return true;
  }

  // Health & AI capability check (never exposes secrets)
  app.get("/api/health", (_req, res) => {
    const key = process.env.GEMINI_API_KEY;
    res.json({
      ok: true,
      version: "3.0.0",
      aiConfigured: Boolean(key && key !== "MY_GEMINI_API_KEY"),
    });
  });

  // Public client telemetry heartbeat (tracks active usage and enforces blocks)
  app.post("/api/telemetry/heartbeat", (req, res) => {
    const body = req.body ?? {};
    const clientId = String(body.clientId ?? "").trim();
    if (!/^[a-zA-Z0-9_-]{6,80}$/.test(clientId)) {
      return res.status(400).json({ error: "Noto‘g‘ri mijoz identifikatori." });
    }

    const authModeRaw = String(body.authMode ?? "local");
    const authMode: ClientAuthMode =
      authModeRaw === "demo" || authModeRaw === "supabase" ? authModeRaw : "local";

    const displayName = String(body.displayName ?? "Fermer").trim().slice(0, 60) || "Fermer";
    const email = String(body.email ?? "").trim().slice(0, 100);
    const supabaseUserId = String(body.supabaseUserId ?? "").trim().slice(0, 80);
    const farmCount = Math.max(0, Math.min(500, Math.round(Number(body.farmCount) || 0)));
    const fieldCount = Math.max(0, Math.min(5000, Math.round(Number(body.fieldCount) || 0)));
    const totalAreaHa = Math.max(0, Math.min(1000000, Number(Number(body.totalAreaHa || 0).toFixed(2))));
    const lastView = String(body.lastView ?? "dashboard").trim().slice(0, 40) || "dashboard";
    const deviceLabel = detectDeviceLabel(String(req.headers["user-agent"] || ""));
    const nowIso = new Date().toISOString();

    const existing = store.users[clientId];
    if (existing) {
      existing.displayName = displayName;
      if (email) existing.email = email;
      if (supabaseUserId) existing.supabaseUserId = supabaseUserId;
      existing.authMode = authMode;
      existing.farmCount = farmCount;
      existing.fieldCount = fieldCount;
      existing.totalAreaHa = totalAreaHa;
      existing.lastView = lastView;
      existing.deviceLabel = deviceLabel;
      existing.lastSeenAt = nowIso;
      existing.heartbeatCount += 1;
    } else {
      store.users[clientId] = {
        clientId,
        ...(supabaseUserId ? { supabaseUserId } : {}),
        displayName,
        email,
        authMode,
        farmCount,
        fieldCount,
        totalAreaHa,
        lastView,
        deviceLabel,
        firstSeenAt: nowIso,
        lastSeenAt: nowIso,
        heartbeatCount: 1,
        status: "active",
        adminNote: "",
      };
    }

    // Check if either this clientId or linked Supabase user record was blocked
    const supaEntry = supabaseUserId ? store.users[`supa_${supabaseUserId}`] : undefined;
    const effectiveStatus: TrackedUserStatus =
      store.users[clientId]?.status === "blocked" || supaEntry?.status === "blocked"
        ? "blocked"
        : "active";
    const effectiveNote =
      store.users[clientId]?.adminNote || supaEntry?.adminNote || "";

    schedulePlatformStoreWrite(store);
    return res.json({
      status: effectiveStatus,
      note: effectiveNote,
    });
  });

  // Admin status check (never exposes credentials)
  app.get("/api/admin/status", (_req, res) => {
    res.json({
      initialized: Boolean(activeAdmin),
      envManaged,
    });
  });

  // One-time first-run admin claim when no admin credential exists yet
  app.post("/api/admin/bootstrap", (req, res) => {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      return res.status(429).json({
        error: "Juda ko‘p urinish. 10 daqiqadan so‘ng qayta urinib ko‘ring.",
      });
    }

    if (activeAdmin) {
      return res.status(409).json({
        error: "Admin hisobi allaqachon faollashtirilgan. Kirish formasidan foydalaning.",
      });
    }

    const username = String(req.body?.username ?? "").trim();
    const password = String(req.body?.password ?? "");

    if (username.length < 3 || username.length > 50) {
      recordAuthFailure(ip);
      return res.status(400).json({ error: "Login kamida 3 ta belgidan iborat bo‘lishi kerak." });
    }
    if (password.length < 6 || password.length > 100) {
      recordAuthFailure(ip);
      return res.status(400).json({ error: "Parol kamida 6 ta belgidan iborat bo‘lishi kerak." });
    }

    const { salt, hash } = hashPassword(password);
    activeAdmin = {
      username,
      passwordSalt: salt,
      passwordHash: hash,
      updatedAt: new Date().toISOString(),
    };
    store.admin = activeAdmin;
    appendAuditLog("Admin faollashtirildi", username, username, "Birinchi ishga tushirishda admin hisobi o‘rnatildi");
    writePlatformStoreSync(store);
    clearAuthFailure(ip);

    const token = issueAdminToken(username);
    return res.json({ token, username, envManaged });
  });

  // Admin login
  app.post("/api/admin/login", (req, res) => {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      return res.status(429).json({
        error: "Juda ko‘p noto‘g‘ri urinish. 10 daqiqadan so‘ng qayta urinib ko‘ring.",
      });
    }

    if (!activeAdmin) {
      return res.status(409).json({
        error: "Admin hisobi hali o‘rnatilmagan. Avval boshlang‘ich login va parolni yarating.",
      });
    }

    const username = String(req.body?.username ?? "").trim();
    const password = String(req.body?.password ?? "");

    const userOk = safeEqualText(username, activeAdmin.username);
    const passOk = verifyPassword(password, activeAdmin.passwordSalt, activeAdmin.passwordHash);

    if (!userOk || !passOk) {
      recordAuthFailure(ip);
      return res.status(401).json({ error: "Login yoki parol noto‘g‘ri." });
    }

    clearAuthFailure(ip);
    const token = issueAdminToken(activeAdmin.username);
    appendAuditLog("Admin kirishi", activeAdmin.username, "Admin panel", "Muvaffaqiyatli tizimga kirildi");
    schedulePlatformStoreWrite(store);
    return res.json({ token, username: activeAdmin.username, envManaged });
  });

  // Admin logout
  app.post("/api/admin/logout", requireAdmin, (req, res) => {
    const token = String(res.locals.adminToken || "");
    const username = String(res.locals.adminUsername || "admin");
    adminSessions.delete(token);
    appendAuditLog("Admin chiqishi", username, "Admin panel", "Sessiya yakunlandi");
    schedulePlatformStoreWrite(store);
    return res.json({ ok: true });
  });

  // Update admin username & password
  app.post("/api/admin/credentials", requireAdmin, (req, res) => {
    if (!activeAdmin) {
      return res.status(400).json({ error: "Admin hisobi topilmadi." });
    }

    const currentPassword = String(req.body?.currentPassword ?? "");
    const newUsername = String(req.body?.newUsername ?? "").trim();
    const newPassword = String(req.body?.newPassword ?? "");

    if (!verifyPassword(currentPassword, activeAdmin.passwordSalt, activeAdmin.passwordHash)) {
      return res.status(403).json({ error: "Joriy parol noto‘g‘ri kiritildi." });
    }
    if (newUsername.length < 3 || newUsername.length > 50) {
      return res.status(400).json({ error: "Yangi login 3–50 ta belgi oralig‘ida bo‘lishi kerak." });
    }
    if (newPassword.length < 6 || newPassword.length > 100) {
      return res.status(400).json({ error: "Yangi parol kamida 6 ta belgidan iborat bo‘lishi kerak." });
    }

    const { salt, hash } = hashPassword(newPassword);
    const oldUsername = activeAdmin.username;
    activeAdmin = {
      username: newUsername,
      passwordSalt: salt,
      passwordHash: hash,
      updatedAt: new Date().toISOString(),
    };
    store.admin = activeAdmin;

    const currentToken = String(res.locals.adminToken || "");
    const session = adminSessions.get(currentToken);
    if (session) {
      session.username = newUsername;
    }

    appendAuditLog(
      "Xavfsizlik yangilandi",
      oldUsername,
      newUsername,
      "Admin login va paroli o‘zgartirildi"
    );
    writePlatformStoreSync(store);

    return res.json({
      ok: true,
      username: newUsername,
      envManaged,
    });
  });

  // Recheck Supabase storage connection/table
  app.post("/api/admin/storage/recheck", requireAdmin, async (_req, res) => {
    if (!supabaseAdmin) {
      storageMode = "local_file";
      return res.json({ storageMode });
    }
    await pushStoreToSupabase(store);
    return res.json({ storageMode });
  });

  // Admin overview & analytics
  app.get("/api/admin/overview", requireAdmin, async (_req, res) => {
    let supabaseRegisteredUsers = 0;

    // If Supabase service role is configured, sync registered Auth users & saved cloud workspaces
    if (supabaseAdmin) {
      try {
        const [{ data: authList }, { data: workspaces }] = await Promise.all([
          supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 }),
          supabaseAdmin.from("tomchiaql_workspaces").select("user_id, workspace, updated_at"),
        ]);

        const workspaceMap = new Map<string, { farms: number; fields: number; area: number; updatedAt: string; name: string }>();
        if (Array.isArray(workspaces)) {
          for (const row of workspaces as Array<{ user_id: string; workspace?: Record<string, any>; updated_at?: string }>) {
            const ws = row.workspace || {};
            const farms = Array.isArray(ws.farms) ? ws.farms.length : 0;
            const fieldsArr = Array.isArray(ws.fields) ? ws.fields : [];
            const area = Number(
              fieldsArr.reduce((sum: number, f: Record<string, any>) => sum + (Number(f?.area) || 0), 0).toFixed(2)
            );
            workspaceMap.set(row.user_id, {
              farms,
              fields: fieldsArr.length,
              area,
              updatedAt: row.updated_at || "",
              name: String(ws.profile?.name || ""),
            });
          }
        }

        const supaUsers = authList?.users ?? [];
        supabaseRegisteredUsers = supaUsers.length;
        let storeDirty = false;

        for (const su of supaUsers) {
          const alreadyTracked = Object.values(store.users).some(
            (u) => u.supabaseUserId === su.id || (su.email && u.email && u.email.toLowerCase() === su.email.toLowerCase())
          );
          const wsInfo = workspaceMap.get(su.id);
          if (!alreadyTracked) {
            const key = `supa_${su.id}`;
            store.users[key] = {
              clientId: key,
              supabaseUserId: su.id,
              displayName:
                wsInfo?.name ||
                String(su.user_metadata?.full_name || "").trim() ||
                (su.email ? su.email.split("@")[0] : "Fermer"),
              email: su.email || "",
              authMode: "supabase",
              farmCount: wsInfo?.farms ?? 0,
              fieldCount: wsInfo?.fields ?? 0,
              totalAreaHa: wsInfo?.area ?? 0,
              lastView: "dashboard",
              deviceLabel: "Supabase hisobi",
              firstSeenAt: su.created_at || new Date().toISOString(),
              lastSeenAt: su.last_sign_in_at || wsInfo?.updatedAt || su.created_at || new Date().toISOString(),
              heartbeatCount: 1,
              status: "active",
              adminNote: "",
            };
            storeDirty = true;
          }
        }

        if (storeDirty) {
          schedulePlatformStoreWrite(store);
        }
      } catch (err) {
        console.warn("[admin] Supabase users sync skipped:", err);
      }
    }

    const now = Date.now();
    const fiveMinAgo = now - 5 * 60 * 1000;
    const oneDayAgo = now - 24 * 60 * 60 * 1000;

    const usersList = Object.values(store.users).sort(
      (a, b) => new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime()
    );

    const onlineUsers = usersList.filter((u) => new Date(u.lastSeenAt).getTime() >= fiveMinAgo && u.status === "active").length;
    const activeTodayUsers = usersList.filter((u) => new Date(u.lastSeenAt).getTime() >= oneDayAgo).length;
    const blockedUsers = usersList.filter((u) => u.status === "blocked").length;

    const totalFarms = usersList.reduce((sum, u) => sum + (u.farmCount || 0), 0);
    const totalFields = usersList.reduce((sum, u) => sum + (u.fieldCount || 0), 0);
    const totalAreaHa = Number(usersList.reduce((sum, u) => sum + (u.totalAreaHa || 0), 0).toFixed(2));

    const authBreakdown = {
      supabase: usersList.filter((u) => u.authMode === "supabase").length,
      local: usersList.filter((u) => u.authMode === "local").length,
      demo: usersList.filter((u) => u.authMode === "demo").length,
    };

    const totalAiCalls =
      store.metrics.aiAssistantCount +
      store.metrics.aiDiagnoseCount +
      store.metrics.aiTranscribeCount +
      store.metrics.aiTtsCount;

    return res.json({
      username: activeAdmin?.username || String(res.locals.adminUsername || "admin"),
      envManaged,
      storageMode,
      supabaseRegisteredUsers,
      kpis: {
        totalUsers: usersList.length,
        onlineUsers,
        activeTodayUsers,
        blockedUsers,
        totalFarms,
        totalFields,
        totalAreaHa,
        totalAiCalls,
      },
      authBreakdown,
      metrics: store.metrics,
      users: usersList,
      auditLogs: store.auditLogs.slice(0, 40),
    });
  });

  // Block / unblock / add note to user
  app.patch("/api/admin/users/:clientId", requireAdmin, (req, res) => {
    const clientId = String(req.params.clientId || "").trim();
    const user = store.users[clientId];
    if (!user) {
      return res.status(404).json({ error: "Foydalanuvchi topilmadi." });
    }

    const nextStatus = req.body?.status;
    if (nextStatus !== undefined) {
      if (nextStatus !== "active" && nextStatus !== "blocked") {
        return res.status(400).json({ error: "Noto‘g‘ri holat qiymati." });
      }
      user.status = nextStatus;
    }

    if (typeof req.body?.adminNote === "string") {
      user.adminNote = req.body.adminNote.trim().slice(0, 200);
    }

    const actor = String(res.locals.adminUsername || "admin");
    appendAuditLog(
      user.status === "blocked" ? "Foydalanuvchi bloklandi" : "Foydalanuvchi faollashtirildi",
      actor,
      `${user.displayName} (${clientId.slice(0, 8)})`,
      user.adminNote || `Holat: ${user.status}`
    );
    writePlatformStoreSync(store);
    return res.json({ user });
  });

  // Delete tracked user record
  app.delete("/api/admin/users/:clientId", requireAdmin, (req, res) => {
    const clientId = String(req.params.clientId || "").trim();
    const user = store.users[clientId];
    if (!user) {
      return res.status(404).json({ error: "Foydalanuvchi topilmadi." });
    }

    const actor = String(res.locals.adminUsername || "admin");
    const targetName = `${user.displayName} (${clientId.slice(0, 8)})`;
    delete store.users[clientId];
    appendAuditLog("Foydalanuvchi o‘chirildi", actor, targetName, "Kuzatuv ro‘yxatidan olib tashlandi");
    writePlatformStoreSync(store);
    return res.json({ ok: true });
  });

  // --- Real-Time Private 1-to-1 Chat ---
  const CHAT_SIGNING_SECRET =
    String(process.env.CHAT_TOKEN_SECRET || "").trim() ||
    crypto.randomBytes(32).toString("hex");
  const CHAT_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
  const SUPABASE_PUBLISHABLE_PUBLIC = "sb_publishable_ryy4C5srKRJFscJP4w60eA_Et_2P2Nc";
  const chatSockets = new Map<string, Set<WebSocket>>();

  function signChatToken(peerId: string): string {
    const payload = Buffer.from(
      JSON.stringify({ peerId, exp: Date.now() + CHAT_TOKEN_TTL_MS }),
      "utf8"
    ).toString("base64url");
    const sig = crypto
      .createHmac("sha256", CHAT_SIGNING_SECRET)
      .update(payload)
      .digest("base64url");
    return `${payload}.${sig}`;
  }

  function verifyChatToken(token: string): string | null {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payloadB64, sigB64] = parts;
    try {
      const expected = crypto
        .createHmac("sha256", CHAT_SIGNING_SECRET)
        .update(payloadB64)
        .digest("base64url");
      if (!safeEqualText(sigB64, expected)) return null;
      const decoded = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as {
        peerId?: string;
        exp?: number;
      };
      if (!decoded.peerId || !decoded.exp || Date.now() > decoded.exp) return null;
      return decoded.peerId;
    } catch {
      return null;
    }
  }

  function isPeerBlocked(peerId: string): boolean {
    if (store.users[peerId]?.status === "blocked") return true;
    for (const u of Object.values(store.users)) {
      const canonical = u.supabaseUserId ? `supa_${u.supabaseUserId}` : u.clientId;
      if (canonical === peerId && u.status === "blocked") return true;
    }
    return false;
  }

  function getConversationKey(peerA: string, peerB: string): string {
    return [peerA, peerB].sort().join("__");
  }

  function sendWsToPeer(peerId: string, eventObj: Record<string, unknown>) {
    const sockets = chatSockets.get(peerId);
    if (!sockets || sockets.size === 0) return;
    const payload = JSON.stringify(eventObj);
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    }
  }

  function broadcastChatEvent(eventObj: Record<string, unknown>) {
    const payload = JSON.stringify(eventObj);
    for (const sockets of chatSockets.values()) {
      for (const ws of sockets) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(payload);
        }
      }
    }
  }

  function requireChatAuth(
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) {
    const authHeader = String(req.headers.authorization || "");
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Chat sessiyasi topilmadi." });
    }
    const token = authHeader.slice(7).trim();
    const peerId = verifyChatToken(token);
    if (!peerId) {
      return res.status(401).json({ error: "Chat sessiyasi muddati tugagan." });
    }
    if (isPeerBlocked(peerId)) {
      return res.status(403).json({
        error: "Kirish huquqingiz administrator tomonidan cheklangan.",
      });
    }
    res.locals.chatPeerId = peerId;
    return next();
  }

  function getCanonicalPeersMap(): Map<
    string,
    {
      peerId: string;
      displayName: string;
      authMode: ClientAuthMode;
      lastSeenAt: string;
      status: TrackedUserStatus;
    }
  > {
    const map = new Map<
      string,
      {
        peerId: string;
        displayName: string;
        authMode: ClientAuthMode;
        lastSeenAt: string;
        status: TrackedUserStatus;
      }
    >();

    for (const u of Object.values(store.users)) {
      const peerId = u.supabaseUserId ? `supa_${u.supabaseUserId}` : u.clientId;
      const existing = map.get(peerId);
      if (!existing) {
        map.set(peerId, {
          peerId,
          displayName: u.displayName || "Fermer",
          authMode: u.authMode,
          lastSeenAt: u.lastSeenAt,
          status: u.status,
        });
      } else {
        if (new Date(u.lastSeenAt).getTime() >= new Date(existing.lastSeenAt).getTime()) {
          existing.lastSeenAt = u.lastSeenAt;
          if (u.displayName) existing.displayName = u.displayName;
          existing.authMode = u.authMode;
        }
        if (u.status === "blocked") {
          existing.status = "blocked";
        }
      }
    }
    return map;
  }

  // Issue verified chat session token
  app.post("/api/chat/session", async (req, res) => {
    const body = req.body ?? {};
    const supabaseAccessToken = String(body.supabaseAccessToken ?? "").trim();
    const clientId = String(body.clientId ?? "").trim();
    const clientSecret = String(body.clientSecret ?? "").trim();
    const displayName = String(body.displayName ?? "Fermer").trim().slice(0, 60) || "Fermer";

    let peerId = "";
    let authMode: ClientAuthMode = "local";
    let email = "";
    let supabaseUserId = "";

    if (supabaseAccessToken) {
      try {
        let verifiedUser: { id: string; email?: string; user_metadata?: Record<string, any> } | null = null;
        if (supabaseAdmin) {
          const { data, error } = await supabaseAdmin.auth.getUser(supabaseAccessToken);
          if (!error && data?.user?.id) {
            verifiedUser = data.user;
          }
        } else {
          const authRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
            headers: {
              apikey: SUPABASE_PUBLISHABLE_PUBLIC,
              Authorization: `Bearer ${supabaseAccessToken}`,
            },
            signal: AbortSignal.timeout(6000),
          });
          if (authRes.ok) {
            const json = (await authRes.json()) as { id?: string; email?: string; user_metadata?: Record<string, any> };
            if (json?.id) verifiedUser = { id: json.id, email: json.email, user_metadata: json.user_metadata };
          }
        }
        if (!verifiedUser) {
          return res.status(401).json({ error: "Supabase sessiyasi tasdiqlanmadi." });
        }
        supabaseUserId = verifiedUser.id;
        peerId = `supa_${verifiedUser.id}`;
        authMode = "supabase";
        email = String(verifiedUser.email || "");
      } catch {
        return res.status(401).json({ error: "Chat autentifikatsiyasida xatolik." });
      }
    } else {
      if (!/^[a-zA-Z0-9_-]{6,80}$/.test(clientId) || clientSecret.length < 16) {
        return res.status(400).json({ error: "Qurilma identifikatori yaroqsiz." });
      }
      const secretDigest = crypto.createHash("sha256").update(clientSecret).digest("hex");
      const existingDigest = store.chatSecrets[clientId];
      if (existingDigest) {
        if (!safeEqualText(secretDigest, existingDigest)) {
          return res.status(403).json({ error: "Ushbu ID boshqa qurilmaga tegishli." });
        }
      } else {
        store.chatSecrets[clientId] = secretDigest;
      }
      peerId = clientId;
      authMode = body.authMode === "demo" ? "demo" : "local";
    }

    if (isPeerBlocked(peerId)) {
      return res.status(403).json({ error: "Kirish huquqingiz cheklangan." });
    }

    const nowIso = new Date().toISOString();
    const recordKey = supabaseUserId ? `supa_${supabaseUserId}` : clientId;
    const existingRecord = store.users[recordKey];
    if (existingRecord) {
      existingRecord.displayName = displayName;
      if (email) existingRecord.email = email;
      existingRecord.lastSeenAt = nowIso;
    } else {
      store.users[recordKey] = {
        clientId: recordKey,
        ...(supabaseUserId ? { supabaseUserId } : {}),
        displayName,
        email,
        authMode,
        farmCount: 0,
        fieldCount: 0,
        totalAreaHa: 0,
        lastView: "chat",
        deviceLabel: detectDeviceLabel(String(req.headers["user-agent"] || "")),
        firstSeenAt: nowIso,
        lastSeenAt: nowIso,
        heartbeatCount: 1,
        status: "active",
        adminNote: "",
      };
    }

    schedulePlatformStoreWrite(store);
    const token = signChatToken(peerId);
    return res.json({
      token,
      peerId,
      shortCode: peerId.replace(/^supa_|^u_/, "").slice(0, 6).toUpperCase(),
      displayName,
    });
  });

  // List available chat peers with last message & unread counts
  app.get("/api/chat/peers", requireChatAuth, (_req, res) => {
    const myPeerId = String(res.locals.chatPeerId);
    const peersMap = getCanonicalPeersMap();
    const now = Date.now();
    const twoMinAgo = now - 2 * 60 * 1000;

    const peers = [];
    for (const p of peersMap.values()) {
      if (p.peerId === myPeerId || p.status === "blocked") continue;
      const convKey = getConversationKey(myPeerId, p.peerId);
      const msgs = store.directMessages[convKey] ?? [];
      const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
      const unreadCount = msgs.filter(
        (m) => m.recipientId === myPeerId && !m.readAt
      ).length;
      const wsOnline = (chatSockets.get(p.peerId)?.size ?? 0) > 0;
      const recentlySeen = new Date(p.lastSeenAt).getTime() >= twoMinAgo;

      peers.push({
        peerId: p.peerId,
        shortCode: p.peerId.replace(/^supa_|^u_/, "").slice(0, 6).toUpperCase(),
        displayName: p.displayName,
        authMode: p.authMode,
        online: wsOnline || recentlySeen,
        lastSeenAt: p.lastSeenAt,
        lastMessage: lastMsg ? lastMsg.text : "",
        lastMessageAt: lastMsg ? lastMsg.createdAt : null,
        unreadCount,
      });
    }

    peers.sort((a, b) => {
      if (a.lastMessageAt && b.lastMessageAt) {
        return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
      }
      if (a.lastMessageAt) return -1;
      if (b.lastMessageAt) return 1;
      if (a.online !== b.online) return a.online ? -1 : 1;
      return new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime();
    });

    return res.json({ peers });
  });

  // Fetch private 1-to-1 messages with target peer
  app.get("/api/chat/messages/:peerId", requireChatAuth, (req, res) => {
    const myPeerId = String(res.locals.chatPeerId);
    const targetPeerId = String(req.params.peerId || "").trim();
    if (!targetPeerId || targetPeerId === myPeerId) {
      return res.status(400).json({ error: "Noto‘g‘ri suhbatdosh tanlandi." });
    }
    const convKey = getConversationKey(myPeerId, targetPeerId);
    const messages = store.directMessages[convKey] ?? [];
    return res.json({ messages });
  });

  // Send private 1-to-1 message
  app.post("/api/chat/messages/:peerId", requireChatAuth, (req, res) => {
    const myPeerId = String(res.locals.chatPeerId);
    const targetPeerId = String(req.params.peerId || "").trim();
    if (!targetPeerId || targetPeerId === myPeerId) {
      return res.status(400).json({ error: "Noto‘g‘ri qabul qiluvchi tanlandi." });
    }
    const peersMap = getCanonicalPeersMap();
    const targetPeer = peersMap.get(targetPeerId);
    if (!targetPeer || targetPeer.status === "blocked") {
      return res.status(404).json({ error: "Foydalanuvchi topilmadi yoki bloklangan." });
    }

    const text = String(req.body?.text ?? "").trim();
    if (!text) {
      return res.status(400).json({ error: "Xabar matni bo‘sh bo‘lmasligi kerak." });
    }
    if (text.length > 2000) {
      return res.status(400).json({ error: "Xabar 2000 ta belgidan oshmasligi kerak." });
    }

    const convKey = getConversationKey(myPeerId, targetPeerId);
    const message: DirectMessageRecord = {
      id: crypto.randomUUID(),
      conversationKey: convKey,
      senderId: myPeerId,
      recipientId: targetPeerId,
      text,
      createdAt: new Date().toISOString(),
      readAt: null,
    };

    const list = store.directMessages[convKey] ?? [];
    list.push(message);
    if (list.length > 200) {
      list.splice(0, list.length - 200);
    }
    store.directMessages[convKey] = list;
    schedulePlatformStoreWrite(store);

    sendWsToPeer(targetPeerId, { type: "message:new", message });
    sendWsToPeer(myPeerId, { type: "message:new", message });

    return res.json({ message });
  });

  // Mark messages from peer as read
  app.post("/api/chat/read/:peerId", requireChatAuth, (req, res) => {
    const myPeerId = String(res.locals.chatPeerId);
    const targetPeerId = String(req.params.peerId || "").trim();
    if (!targetPeerId || targetPeerId === myPeerId) {
      return res.json({ ok: true });
    }

    const convKey = getConversationKey(myPeerId, targetPeerId);
    const list = store.directMessages[convKey];
    if (!list || list.length === 0) {
      return res.json({ ok: true });
    }

    const nowIso = new Date().toISOString();
    let changed = false;
    for (const m of list) {
      if (m.senderId === targetPeerId && m.recipientId === myPeerId && !m.readAt) {
        m.readAt = nowIso;
        changed = true;
      }
    }

    if (changed) {
      schedulePlatformStoreWrite(store);
      sendWsToPeer(targetPeerId, {
        type: "message:read",
        byPeerId: myPeerId,
        withPeerId: targetPeerId,
        readAt: nowIso,
      });
      sendWsToPeer(myPeerId, {
        type: "message:read",
        byPeerId: myPeerId,
        withPeerId: targetPeerId,
        readAt: nowIso,
      });
    }

    return res.json({ ok: true });
  });

  function formatGroupSummary(group: ChatGroupRecord) {
    const msgs = store.groupMessages[group.id] ?? [];
    const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
    return {
      ...group,
      lastMessage: lastMsg ? lastMsg.text : "",
      lastMessageAt: lastMsg ? lastMsg.createdAt : null,
      messageCount: msgs.length,
    };
  }

  // List group chats & canal announcement channels
  app.get("/api/chat/groups", requireChatAuth, (_req, res) => {
    const groups = (store.chatGroups ?? []).map(formatGroupSummary);
    groups.sort((a, b) => {
      if (a.lastMessageAt && b.lastMessageAt) {
        return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
      }
      if (a.lastMessageAt) return -1;
      if (b.lastMessageAt) return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return res.json({ groups });
  });

  // Create a new group chat or canal announcement channel
  app.post("/api/chat/groups", requireChatAuth, (req, res) => {
    const myPeerId = String(res.locals.chatPeerId);
    const name = String(req.body?.name ?? "").trim().slice(0, 60);
    const canalName = String(req.body?.canalName ?? "").trim().slice(0, 60);
    const description = String(req.body?.description ?? "").trim().slice(0, 160);

    if (name.length < 2) {
      return res.status(400).json({ error: "Guruh nomi kamida 2 ta belgidan iborat bo‘lishi kerak." });
    }

    const group: ChatGroupRecord = {
      id: `grp_${crypto.randomUUID().slice(0, 8)}`,
      name,
      canalName: canalName || "Umumiy hudud",
      description: description || "Fermerlar guruhi va suv navbati muloqoti.",
      createdBy: myPeerId,
      createdAt: new Date().toISOString(),
    };

    store.chatGroups = [group, ...(store.chatGroups ?? [])];
    schedulePlatformStoreWrite(store);

    const summary = formatGroupSummary(group);
    broadcastChatEvent({ type: "group:created", group: summary });
    return res.json({ group: summary });
  });

  // Fetch messages for a group room
  app.get("/api/chat/groups/:groupId/messages", requireChatAuth, (req, res) => {
    const groupId = String(req.params.groupId || "").trim();
    const exists = (store.chatGroups ?? []).some((g) => g.id === groupId);
    if (!exists) {
      return res.status(404).json({ error: "Tanlangan guruh topilmadi." });
    }
    const messages = store.groupMessages[groupId] ?? [];
    return res.json({ messages });
  });

  // Send a message (or canal queue announcement) to a group room
  app.post("/api/chat/groups/:groupId/messages", requireChatAuth, (req, res) => {
    const myPeerId = String(res.locals.chatPeerId);
    const groupId = String(req.params.groupId || "").trim();
    const exists = (store.chatGroups ?? []).some((g) => g.id === groupId);
    if (!exists) {
      return res.status(404).json({ error: "Tanlangan guruh topilmadi." });
    }

    const text = String(req.body?.text ?? "").trim();
    if (!text) {
      return res.status(400).json({ error: "Xabar matni bo‘sh bo‘lmasligi kerak." });
    }
    if (text.length > 2000) {
      return res.status(400).json({ error: "Xabar 2000 ta belgidan oshmasligi kerak." });
    }

    const peersMap = getCanonicalPeersMap();
    const senderInfo = peersMap.get(myPeerId) ?? store.users[myPeerId];
    const senderName = String(senderInfo?.displayName || "Fermer").slice(0, 60);
    const senderShortCode = myPeerId.replace(/^supa_|^u_/, "").slice(0, 6).toUpperCase();

    const message: ChatGroupMessageRecord = {
      id: crypto.randomUUID(),
      groupId,
      senderId: myPeerId,
      senderName,
      senderShortCode,
      text,
      isAnnouncement: Boolean(req.body?.isAnnouncement),
      createdAt: new Date().toISOString(),
    };

    const list = store.groupMessages[groupId] ?? [];
    list.push(message);
    if (list.length > 200) {
      list.splice(0, list.length - 200);
    }
    store.groupMessages[groupId] = list;
    schedulePlatformStoreWrite(store);

    broadcastChatEvent({ type: "group:message:new", message });
    return res.json({ message });
  });

  // AI Agronomik Yordamchi (multi-turn chat + farm context)
  app.post("/api/ai/assistant", async (req, res) => {
    if (!enforceNotBlocked(req, res)) return;
    try {
      const { question, history, context } = req.body ?? {};
      const cleanQuestion = String(question ?? "").trim();
      if (!cleanQuestion) {
        return res.status(400).json({ error: "Savol matni bo'sh bo'lishi mumkin emas." });
      }
      store.metrics.aiAssistantCount += 1;
      schedulePlatformStoreWrite(store);

      const ai = getGeminiClient();

      const contextSummary = JSON.stringify(context ?? {}, null, 2);
      const historyLines = Array.isArray(history)
        ? history
            .slice(-8)
            .map((m: { role?: string; text?: string }) => {
              const speaker = m.role === "user" ? "Fermer" : "Agronom AI";
              return `${speaker}: ${String(m.text ?? "").trim()}`;
            })
            .join("\n")
        : "";

      const prompt = [
        "FERMER XO'JALIGI KONTEKSTI (JSON):",
        contextSummary,
        historyLines ? `\nOLDINGI SUHBAT:\n${historyLines}` : "",
        `\nJORIY SAVOL:\n${cleanQuestion}`,
      ]
        .filter(Boolean)
        .join("\n");

      const response = await generateWithFallback(
        ai,
        "gemini-4-hydrogen",
        "gemini-3.1-flash-lite",
        prompt,
        {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            "Siz O'zbekiston sharoitida ishlaydigan tajribali raqamli agronom va suv xo'jaligi mutaxassisisiz (TOMCHIAQL platformasi). " +
            "Barcha javoblarni tushunarli, amaliy va aniq o'zbek tilida (lotin alifbosida) bering. " +
            "Agar fermerning xo'jalik, dala, tuproq namligi, harorati, sho'rlanish yoki ob-havo ma'lumotlari kontekstda berilgan bo'lsa, ulardan aniq foydalaning va raqamlarga tayaning. " +
            "Suv hisobida 1 mm = 10 m³/ga qoidasi, ETc = ET₀ × Kc formulasi, sho'r yuvish (EC bo'yicha), defitsit sug'orish ustuvorligi va ayoz/garmseldan himoya choralarini yodda tuting. " +
            "Hech qachon kimyoviy pestitsid yoki gerbitsidning aniq dozasini tavsiya qilmang — faqat xavfsiz agrotexnik choralar va mahalliy agronom yoki fitopatolog bilan maslahatlashish zarurligini eslating. " +
            "Javobni lo'nda sarlavhalar va raqamlangan amaliy qadamlar bilan tuzing (120–250 so'z atrofida).",
        }
      );

      const answer = (response.text ?? "").trim();
      if (!answer) {
        return res.status(502).json({ error: "AI modelidan javob bo'sh qaytdi." });
      }

      return res.json({ answer });
    } catch (err) {
      const message = formatFriendlyAiError(err);
      console.error("[/api/ai/assistant] error:", err);
      return res.status(500).json({ error: message });
    }
  });

  // AI Ekin Kasalligini Tekshirish (Multimodal Vision + Structured JSON)
  app.post("/api/ai/diagnose", async (req, res) => {
    if (!enforceNotBlocked(req, res)) return;
    try {
      const { imageBase64, mimeType, crop, symptoms, farm } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== "string") {
        return res.status(400).json({ error: "Rasm ma'lumotlari yuborilmadi." });
      }
      store.metrics.aiDiagnoseCount += 1;
      schedulePlatformStoreWrite(store);

      const validMime =
        typeof mimeType === "string" && mimeType.startsWith("image/")
          ? mimeType
          : "image/jpeg";

      const ai = getGeminiClient();

      const textPrompt = [
        `Ekin turi: ${String(crop || "Noma'lum")}`,
        symptoms ? `Fermer kuzatgan belgilar: ${String(symptoms)}` : "Qo'shimcha belgilar kiritilmagan.",
        farm?.name ? `Xo'jalik: ${String(farm.name)} (${String(farm.location || "")})` : "",
        "Ushbu o'simlik/barg suratini diqqat bilan tahlil qiling. Agar suratda o'simlik aniq ko'rinmasa yoki rasm sifatsiz bo'lsa, buni ochiq ayting. Javobni faqat o'zbek tilida (lotin alifbosida) JSON shaklida qaytaring.",
      ]
        .filter(Boolean)
        .join("\n");

      const response = await generateWithFallback(
        ai,
        "gemini-4-hydrogen",
        "gemini-3.1-flash-lite",
        {
          parts: [
            {
              inlineData: {
                mimeType: validMime,
                data: imageBase64,
              },
            },
            {
              text: textPrompt,
            },
          ],
        },
        {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            "Siz o'simliklar patologiyasi va agronomiya bo'yicha yordamchi AI tizimisiz. " +
            "Suratdagi barg, poya yoki mevadagi belgilarga asoslanib dastlabki ehtimoliy tahlil bering. " +
            "Bu laboratoriya tashxisi emasligini eslating. Kimyoviy dorilarning aniq dozasini yozmang; xavfsiz agrotexnik choralarni va diagnostika qadamlarini bering.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summaryTitle: {
                type: Type.STRING,
                description: "Qisqa tashxis sarlavhasi, masalan: Ehtimoliy un-shudring yoki azot yetishmovchiligi",
              },
              visualObservations: {
                type: Type.STRING,
                description: "Suratda ko'rinayotgan asosiy belgilar tavsifi",
              },
              possibleCauses: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "2-4 ta ehtimoliy sabablar ro'yxati",
              },
              safeActions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "3-5 ta xavfsiz amaliy tavsiyalar",
              },
              confidenceNote: {
                type: Type.STRING,
                description: "Ishonchlilik darajasi va surat sifati haqida qisqa izoh",
              },
              agronomistWarning: {
                type: Type.STRING,
                description: "Mutaxassis yoki laboratoriya tekshiruvi haqida ogohlantirish",
              },
            },
            required: [
              "summaryTitle",
              "visualObservations",
              "possibleCauses",
              "safeActions",
              "confidenceNote",
              "agronomistWarning",
            ],
          },
        }
      );

      const raw = (response.text ?? "{}").trim();
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = {
          summaryTitle: "Dastlabki tahlil natijasi",
          visualObservations: raw,
          possibleCauses: [],
          safeActions: ["Mahalliy agronom bilan tasdiqlang."],
          confidenceNote: "Matn formatida qaytdi.",
          agronomistWarning: "Bu laboratoriya tashxisi emas.",
        };
      }

      return res.json({ result: parsed });
    } catch (err) {
      const message = formatFriendlyAiError(err);
      console.error("[/api/ai/diagnose] error:", err);
      return res.status(500).json({ error: message });
    }
  });

  // AI Ovozli savolni matnga o'girish (Gemini Audio Transcription)
  app.post("/api/ai/transcribe", async (req, res) => {
    if (!enforceNotBlocked(req, res)) return;
    try {
      const { audioBase64, mimeType } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== "string") {
        return res.status(400).json({ error: "Ovozli yozuv yuborilmadi." });
      }
      store.metrics.aiTranscribeCount += 1;
      schedulePlatformStoreWrite(store);
      const validMime =
        typeof mimeType === "string" && mimeType.startsWith("audio/")
          ? mimeType.split(";")[0]
          : "audio/webm";

      const ai = getGeminiClient();
      const response = await generateWithFallback(
        ai,
        "gemini-3.5-transcribe",
        "gemini-3.1-flash-lite",
        {
          parts: [
            {
              inlineData: {
                mimeType: validMime,
                data: audioBase64,
              },
            },
            {
              text: "Transcribe this farmer's speech accurately. If spoken in Uzbek, output clean Uzbek Latin script. Return only the transcribed text without extra commentary.",
            },
          ],
        }
      );

      const transcript = (response.text ?? "").trim();
      if (!transcript) {
        return res.status(422).json({ error: "Ovoz aniq eshitilmadi, qayta urinib ko'ring." });
      }
      return res.json({ text: transcript });
    } catch (err) {
      const message = formatFriendlyAiError(err);
      console.error("[/api/ai/transcribe] error:", err);
      return res.status(500).json({ error: message });
    }
  });

  // AI Ovozli Dala Kundaligi (tabiiy o'zbek tilidagi gapdan strukturali yozuvlar ajratish)
  app.post("/api/ai/voice-diary", async (req, res) => {
    if (!enforceNotBlocked(req, res)) return;
    try {
      const { text, fields } = req.body ?? {};
      const cleanText = String(text ?? "").trim();
      if (cleanText.length < 3) {
        return res.status(400).json({ error: "Kundalik matni juda qisqa." });
      }
      if (cleanText.length > 2000) {
        return res.status(400).json({ error: "Matn 2000 belgidan oshmasligi kerak." });
      }

      const safeFields = Array.isArray(fields)
        ? fields.slice(0, 40).map((f: Record<string, unknown>) => ({
            id: String(f.id ?? ""),
            name: String(f.name ?? ""),
            crop: String(f.crop ?? ""),
            areaHa: Number(f.areaHa ?? 0),
          }))
        : [];

      store.metrics.aiAssistantCount += 1;
      schedulePlatformStoreWrite(store);

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction:
          "Siz TOMCHIAQL O'zbekiston agroplatformasining ovozli dala kundaligi tahlilchisisiz. " +
          "Fermerning o'zbekcha (lotin yoki kirill) tabiiy gapidan quyidagi strukturali yozuvlarni ajrating: " +
          "tuproq namligi/harorati (sensors), sug'orilgan suv hajmi (waterLogs — 1 kub = 1000 litr), " +
          "nasos ishlashi/elektr/dizel xarajati (pumpExpenses), bajarilgan yoki rejadagi agro-vazifa (agroTasks), " +
          "hamda boshqa kuzatuv izohi (observations). " +
          "Faqat foydalanuvchi aniq aytgan qiymatlarni kiriting — taxminiy yoki uydirma raqam yozmang! " +
          "Dala nomini berilgan dalalar ro'yxatidan eng mosiga bog'lang (fieldId va fieldName). " +
          "Agar bitta dalagina berilgan bo'lsa va foydalanuvchi dala nomini aytmagan bo'lsa, o'sha yagona dalaga bog'lang. " +
          "Agar dala aniq bo'lmasa fieldId bo'sh qoldiring.",
        input:
          `MAVJUD DALALAR RO'YXATI:\n${JSON.stringify(safeFields, null, 2)}\n\n` +
          `FERMERNING XABARI:\n${cleanText}`,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              summary: {
                type: "string",
                description: "Short Uzbek Latin summary of extracted actions.",
              },
              sensorEntries: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    fieldId: { type: "string" },
                    fieldName: { type: "string" },
                    moisture: { type: "number" },
                    soilTemp: { type: "number" },
                  },
                  required: ["fieldId", "fieldName", "moisture", "soilTemp"],
                },
              },
              waterLogs: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    fieldId: { type: "string" },
                    fieldName: { type: "string" },
                    liters: { type: "number" },
                    source: { type: "string" },
                  },
                  required: ["fieldId", "fieldName", "liters", "source"],
                },
              },
              pumpExpenses: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    fieldId: { type: "string" },
                    fieldName: { type: "string" },
                    pumpType: { type: "string", enum: ["electric", "diesel"] },
                    hours: { type: "number" },
                    ratePerHr: { type: "number" },
                    unitPriceUzs: { type: "number" },
                    notes: { type: "string" },
                  },
                  required: ["fieldId", "fieldName", "pumpType", "hours", "notes"],
                },
              },
              agroTasks: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    fieldId: { type: "string" },
                    fieldName: { type: "string" },
                    title: { type: "string" },
                    category: {
                      type: "string",
                      enum: ["irrigation", "fertilizer", "cultivation", "protection", "harvest"],
                    },
                    done: { type: "boolean" },
                    dueDate: { type: "string" },
                  },
                  required: ["fieldId", "fieldName", "title", "category", "done"],
                },
              },
              observations: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    fieldId: { type: "string" },
                    fieldName: { type: "string" },
                    note: { type: "string" },
                  },
                  required: ["fieldId", "fieldName", "note"],
                },
              },
            },
            required: [
              "summary",
              "sensorEntries",
              "waterLogs",
              "pumpExpenses",
              "agroTasks",
              "observations",
            ],
          },
        },
      });

      const rawOutput = (interaction.output_text ?? "").trim();
      if (!rawOutput) {
        return res.status(502).json({ error: "AI javobi bo'sh qaytdi." });
      }
      const parsed = JSON.parse(rawOutput);
      return res.json(parsed);
    } catch (err) {
      const message = formatFriendlyAiError(err);
      console.error("[/api/ai/voice-diary] error:", err);
      return res.status(500).json({ error: message });
    }
  });

  // --- Mahalla / Ariq Suv Navbati Birjasi ---
  app.get("/api/community/exchanges", (_req, res) => {
    const items = [...store.waterExchanges].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    return res.json({ items });
  });

  app.post("/api/community/exchanges", (req, res) => {
    if (!enforceNotBlocked(req, res)) return;
    const b = req.body ?? {};
    const canalName = String(b.canalName ?? "").trim().slice(0, 120);
    const region = String(b.region ?? "").trim().slice(0, 80);
    const date = String(b.date ?? "").trim().slice(0, 20);
    const timeSlot = String(b.timeSlot ?? "").trim().slice(0, 40);
    const hours = Number(b.hours ?? 0);
    const authorName = String(b.authorName ?? "Fermer").trim().slice(0, 80) || "Fermer";
    const contactNote = String(b.contactNote ?? "").trim().slice(0, 120);
    const description = String(b.description ?? "").trim().slice(0, 400);
    const kind = b.kind === "request" || b.kind === "swap" ? b.kind : "offer";

    if (!canalName || !date || !Number.isFinite(hours) || hours <= 0 || hours > 48) {
      return res.status(400).json({
        error: "Kanal nomi, sana va soat miqdori (1–48) to'g'ri kiritilishi shart.",
      });
    }

    const record: WaterExchangeRecord = {
      id: crypto.randomUUID(),
      kind,
      canalName,
      region: region || "O‘zbekiston",
      date,
      timeSlot: timeSlot || "Kelishuv bo‘yicha",
      hours: Number(hours.toFixed(1)),
      authorName,
      contactNote,
      description,
      status: "open",
      createdAt: new Date().toISOString(),
    };
    store.waterExchanges.unshift(record);
    store.waterExchanges = store.waterExchanges.slice(0, 200);
    schedulePlatformStoreWrite(store);
    return res.status(201).json({ item: record });
  });

  app.patch("/api/community/exchanges/:id", (req, res) => {
    if (!enforceNotBlocked(req, res)) return;
    const item = store.waterExchanges.find((x) => x.id === req.params.id);
    if (!item) return res.status(404).json({ error: "E'lon topilmadi." });
    const nextStatus = req.body?.status === "open" ? "open" : "reserved";
    item.status = nextStatus;
    item.reservedBy =
      nextStatus === "reserved"
        ? String(req.body?.reservedBy ?? "Fermer").trim().slice(0, 80)
        : undefined;
    schedulePlatformStoreWrite(store);
    return res.json({ item });
  });

  app.delete("/api/community/exchanges/:id", (req, res) => {
    if (!enforceNotBlocked(req, res)) return;
    const before = store.waterExchanges.length;
    store.waterExchanges = store.waterExchanges.filter((x) => x.id !== req.params.id);
    if (store.waterExchanges.length === before) {
      return res.status(404).json({ error: "E'lon topilmadi." });
    }
    schedulePlatformStoreWrite(store);
    return res.json({ ok: true });
  });

  // --- Suv Isrofi va Avariya Xaritasi ---
  app.get("/api/community/incidents", (_req, res) => {
    const items = [...store.waterIncidents].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    return res.json({ items });
  });

  app.post("/api/community/incidents", (req, res) => {
    if (!enforceNotBlocked(req, res)) return;
    const b = req.body ?? {};
    const validTypes = ["canal_leak", "pipe_burst", "saline_seep", "waste"] as const;
    const validSeverities = ["low", "medium", "high"] as const;
    const type = validTypes.includes(b.type) ? b.type : "canal_leak";
    const severity = validSeverities.includes(b.severity) ? b.severity : "medium";
    const title = String(b.title ?? "").trim().slice(0, 120);
    const description = String(b.description ?? "").trim().slice(0, 500);
    const lat = Number(b.lat);
    const lon = Number(b.lon);
    const reporterName = String(b.reporterName ?? "Fermer").trim().slice(0, 80) || "Fermer";
    const rawPhoto = typeof b.photoDataUrl === "string" ? b.photoDataUrl : "";
    const photoDataUrl =
      rawPhoto.startsWith("data:image/") && rawPhoto.length <= 450000 ? rawPhoto : undefined;

    if (!title || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      return res.status(400).json({
        error: "Muammo sarlavhasi va xaritadagi koordinatalar majburiy.",
      });
    }

    const record: WaterIncidentRecord = {
      id: crypto.randomUUID(),
      type,
      severity,
      title,
      description,
      lat,
      lon,
      reporterName,
      status: "open",
      photoDataUrl,
      createdAt: new Date().toISOString(),
    };
    store.waterIncidents.unshift(record);
    store.waterIncidents = store.waterIncidents.slice(0, 200);
    schedulePlatformStoreWrite(store);
    return res.status(201).json({ item: record });
  });

  app.patch("/api/community/incidents/:id", (req, res) => {
    if (!enforceNotBlocked(req, res)) return;
    const item = store.waterIncidents.find((x) => x.id === req.params.id);
    if (!item) return res.status(404).json({ error: "Nuqta topilmadi." });
    const nextStatus = req.body?.status === "open" ? "open" : "resolved";
    item.status = nextStatus;
    item.resolvedAt = nextStatus === "resolved" ? new Date().toISOString() : undefined;
    schedulePlatformStoreWrite(store);
    return res.json({ item });
  });

  app.delete("/api/community/incidents/:id", (req, res) => {
    if (!enforceNotBlocked(req, res)) return;
    const before = store.waterIncidents.length;
    store.waterIncidents = store.waterIncidents.filter((x) => x.id !== req.params.id);
    if (store.waterIncidents.length === before) {
      return res.status(404).json({ error: "Nuqta topilmadi." });
    }
    schedulePlatformStoreWrite(store);
    return res.json({ ok: true });
  });

  // AI Javobni ovozda o'qib berish (Gemini TTS)
  app.post("/api/ai/tts", async (req, res) => {
    if (!enforceNotBlocked(req, res)) return;
    try {
      const rawText = String(req.body?.text ?? "").trim();
      if (!rawText) {
        return res.status(400).json({ error: "Ovoz chiqarish uchun matn bo'sh." });
      }
      store.metrics.aiTtsCount += 1;
      schedulePlatformStoreWrite(store);
      const cleanText = rawText
        .replace(/[*_`#>]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 1400);

      const ttsAi = getGeminiTtsClient();
      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style: "Clear, calm, helpful agricultural advisor speaking in Uzbek",
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: "Kore" },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: "Ovozli javob yaratilmadi." });
      }
      return res.json({ audioBase64: base64Audio, mimeType: "audio/wav" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Ovoz yaratishda xatolik.";
      console.error("[/api/ai/tts] error:", err);
      return res.status(500).json({ error: message });
    }
  });

  // Weather proxy (Open-Meteo current + 7-day forecast + ET0 + hourly frost/garmsel telemetry)
  app.get("/api/weather", async (req, res) => {
    try {
      const lat = Number(req.query.lat);
      const lon = Number(req.query.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        return res.status(400).json({ error: "Koordinatalar noto'g'ri." });
      }
      store.metrics.weatherCount += 1;
      schedulePlatformStoreWrite(store);

      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
        lat
      )}&longitude=${encodeURIComponent(
        lon
      )}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,et0_fao_evapotranspiration&timezone=auto&forecast_days=7`;

      const upstream = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (!upstream.ok) {
        return res.status(502).json({ error: "Ob-havo xizmati javob bermadi." });
      }
      const data = await upstream.json();
      return res.json(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Ob-havo yuklanmadi.";
      return res.status(500).json({ error: message });
    }
  });

  // Keyless Place Search / Geocoding proxy (Nominatim + Open-Meteo fallback)
  app.get("/api/geocode", async (req, res) => {
    const q = String(req.query.q ?? "").trim();
    if (q.length < 2) {
      return res.json({ results: [] });
    }
    store.metrics.geocodeCount += 1;
    schedulePlatformStoreWrite(store);

    try {
      const nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
        q
      )}&countrycodes=uz&accept-language=uz,en,ru&addressdetails=1&limit=6`;
      const nomRes = await fetch(nomUrl, {
        headers: {
          "User-Agent": "TOMCHIAQL-Agronomy/2.0 (contact@tomchiaql.uz)",
        },
        signal: AbortSignal.timeout(7000),
      });
      if (nomRes.ok) {
        const nomData = await nomRes.json();
        if (Array.isArray(nomData) && nomData.length > 0) {
          const results = nomData.map((item: Record<string, any>) => ({
            id: String(item.place_id || Math.random()),
            name: String(item.display_name || q),
            lat: Number(item.lat),
            lon: Number(item.lon),
            boundingbox: Array.isArray(item.boundingbox)
              ? item.boundingbox.map(Number)
              : null,
          }));
          return res.json({ results });
        }
      }
    } catch (err) {
      console.warn("Nominatim geocode fallback triggered:", err);
    }

    try {
      const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        q
      )}&count=6&language=uz&format=json`;
      const omRes = await fetch(omUrl, { signal: AbortSignal.timeout(7000) });
      if (omRes.ok) {
        const omData = await omRes.json();
        const items = Array.isArray(omData.results) ? omData.results : [];
        const results = items.map((item: Record<string, any>) => ({
          id: String(item.id || Math.random()),
          name: [item.name, item.admin1, item.country].filter(Boolean).join(", "),
          lat: Number(item.latitude),
          lon: Number(item.longitude),
          boundingbox: null,
        }));
        return res.json({ results });
      }
    } catch (err) {
      console.warn("Open-Meteo geocode failed:", err);
    }

    return res.json({ results: [] });
  });

  // Agronomic Library Book Search proxy (Google Books + Open Library fallback)
  app.get("/api/books/search", async (req, res) => {
    const q = String(req.query.q ?? "").trim();
    if (!q) {
      return res.status(400).json({ error: "Qidiruv so'zi kiritilmadi." });
    }
    store.metrics.booksCount += 1;
    schedulePlatformStoreWrite(store);

    try {
      const gbUrl = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(
        q
      )}&maxResults=15&printType=books&orderBy=relevance`;
      const gbRes = await fetch(gbUrl, { signal: AbortSignal.timeout(8000) });
      if (gbRes.ok) {
        const gbJson = await gbRes.json();
        const items = Array.isArray(gbJson.items) ? gbJson.items : [];
        if (items.length > 0) {
          const books = items.map((item: Record<string, any>) => {
            const v = item.volumeInfo || {};
            const a = item.accessInfo || {};
            const sale = item.saleInfo || {};
            const pdf = a.pdf || {};
            return {
              id: String(item.id || Math.random()),
              title: String(v.title || "Nomsiz kitob"),
              authors: Array.isArray(v.authors) ? v.authors : ["Muallif ko'rsatilmagan"],
              publishedDate: String(v.publishedDate || ""),
              description: String(v.description || "").slice(0, 220),
              thumbnail: v.imageLinks?.thumbnail
                ? String(v.imageLinks.thumbnail).replace(/^http:/, "https:")
                : null,
              pdfLink: pdf.isAvailable && pdf.downloadLink ? String(pdf.downloadLink) : null,
              previewLink: v.previewLink ? String(v.previewLink) : null,
              buyLink: sale.buyLink ? String(sale.buyLink) : null,
              source: "Google Books",
            };
          });
          return res.json({ books, source: "Google Books" });
        }
      }
    } catch (err) {
      console.warn("Google Books fallback triggered:", err);
    }

    // Fallback to Open Library
    try {
      const olUrl = `https://openlibrary.org/search.json?q=${encodeURIComponent(
        q
      )}&fields=title,author_name,first_publish_year,cover_i,key&limit=15`;
      const olRes = await fetch(olUrl, { signal: AbortSignal.timeout(9000) });
      if (!olRes.ok) {
        throw new Error("Open Library xizmati javob bermadi.");
      }
      const olJson = await olRes.json();
      const docs = Array.isArray(olJson.docs) ? olJson.docs : [];
      const books = docs.map((d: Record<string, any>) => ({
        id: String(d.key || Math.random()),
        title: String(d.title || "Nomsiz kitob"),
        authors: Array.isArray(d.author_name) ? d.author_name.slice(0, 2) : ["Muallif ko'rsatilmagan"],
        publishedDate: d.first_publish_year ? String(d.first_publish_year) : "",
        description: "",
        thumbnail: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
        pdfLink: null,
        previewLink: d.key ? `https://openlibrary.org${d.key}` : null,
        buyLink: null,
        source: "Open Library",
      }));
      return res.json({ books, source: "Open Library" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Kitob katalogiga ulanib bo'lmadi.";
      return res.status(502).json({ error: message });
    }
  });

  // --- ESP32 / IoT live soil sensor bridge ---
  interface IoTPacket {
    id: string;
    deviceId: string;
    fieldName: string;
    moisturePct: number;
    tempC: number;
    ecDsM: number | null;
    ph: number | null;
    batteryPct: number | null;
    receivedAt: string;
  }

  const iotPackets: IoTPacket[] = [];

  app.get("/api/iot/readings", (_req, res) => {
    return res.json({
      count: iotPackets.length,
      readings: iotPackets.slice(0, 25),
    });
  });

  app.post("/api/iot/ingest", (req, res) => {
    const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
    const deviceId = String(body.deviceId ?? "ESP32-DEMO-01").trim().slice(0, 40) || "ESP32-DEMO-01";
    const fieldName = String(body.fieldName ?? "Dala 1").trim().slice(0, 60) || "Dala 1";

    const moisturePct = Number(body.moisturePct);
    const tempC = Number(body.tempC);
    if (!Number.isFinite(moisturePct) || moisturePct < 0 || moisturePct > 100) {
      return res.status(400).json({ error: "moisturePct 0–100 oralig‘ida bo‘lishi kerak." });
    }
    if (!Number.isFinite(tempC) || tempC < -30 || tempC > 75) {
      return res.status(400).json({ error: "tempC -30 dan 75 °C gacha bo‘lishi kerak." });
    }

    const rawEc = body.ecDsM === undefined || body.ecDsM === null || body.ecDsM === "" ? null : Number(body.ecDsM);
    const rawPh = body.ph === undefined || body.ph === null || body.ph === "" ? null : Number(body.ph);
    const rawBatt = body.batteryPct === undefined || body.batteryPct === null || body.batteryPct === "" ? null : Number(body.batteryPct);

    const ecDsM = rawEc !== null && Number.isFinite(rawEc) && rawEc >= 0 && rawEc <= 30 ? Number(rawEc.toFixed(2)) : null;
    const ph = rawPh !== null && Number.isFinite(rawPh) && rawPh >= 0 && rawPh <= 14 ? Number(rawPh.toFixed(1)) : null;
    const batteryPct = rawBatt !== null && Number.isFinite(rawBatt) && rawBatt >= 0 && rawBatt <= 100 ? Math.round(rawBatt) : null;

    const packet: IoTPacket = {
      id: `iot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      deviceId,
      fieldName,
      moisturePct: Number(moisturePct.toFixed(1)),
      tempC: Number(tempC.toFixed(1)),
      ecDsM,
      ph,
      batteryPct,
      receivedAt: new Date().toISOString(),
    };

    iotPackets.unshift(packet);
    if (iotPackets.length > 50) {
      iotPackets.length = 50;
    }

    return res.status(201).json({ ok: true, packet });
  });

  // Vite dev middleware or production static serving
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
    });

    // Vite 8's /@vite/client still opens an HMR WebSocket even with ws:false.
    // Serve a compatible no-socket client shim so styles still inject cleanly
    // without triggering "WebSocket closed without opened." behind the proxy.
    app.get("/@vite/client", (_req, res) => {
      res.type("application/javascript; charset=utf-8").send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== "." && url[0] !== "/")) return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + hash;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {
  constructor(err) {
    super();
    this.textContent = err?.message || "Build error";
  }
}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath, { index: false }));
    app.get("*", (req, res) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
        const proto = forwardedProto || req.protocol || "https";
        const host = req.get("host");
        const requestOrigin = host ? `${proto}://${host}` : process.env.APP_URL || "https://tomchiaql.onrender.com";
        let html = fs.readFileSync(indexFile, "utf8");
        html = html.replace(/https:\/\/tomchiaql\.onrender\.com/g, requestOrigin.replace(/\/$/, ""));
        res.type("html").send(html);
      } else {
        res.status(404).send("Build files not found.");
      }
    });
  }

  const httpServer = http.createServer(app);
  const chatWss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (req, socket, head) => {
    const reqUrl = String(req.url || "");
    if (!reqUrl.startsWith("/ws/chat")) {
      return;
    }
    chatWss.handleUpgrade(req, socket, head, (ws) => {
      chatWss.emit("connection", ws, req);
    });
  });

  chatWss.on("connection", (ws) => {
    let authedPeerId: string | null = null;
    const authTimer = setTimeout(() => {
      if (!authedPeerId) {
        ws.close(4001, "Auth timeout");
      }
    }, 10000);

    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as Record<string, any>;
        if (!authedPeerId) {
          if (msg.type === "auth" && typeof msg.token === "string") {
            const peerId = verifyChatToken(msg.token);
            if (!peerId || isPeerBlocked(peerId)) {
              ws.close(4003, "Unauthorized");
              return;
            }
            authedPeerId = peerId;
            clearTimeout(authTimer);
            let set = chatSockets.get(peerId);
            if (!set) {
              set = new Set();
              chatSockets.set(peerId, set);
            }
            set.add(ws);
            ws.send(JSON.stringify({ type: "auth:ok", peerId }));
            broadcastChatEvent({ type: "presence:update", peerId, online: true });
          }
          return;
        }

        if (msg.type === "ping") {
          ws.send(JSON.stringify({ type: "pong" }));
          return;
        }

        if (msg.type === "typing" && typeof msg.toPeerId === "string") {
          sendWsToPeer(msg.toPeerId, {
            type: "typing",
            fromPeerId: authedPeerId,
            isTyping: Boolean(msg.isTyping),
          });
        }
      } catch {
        // Ignore malformed frame
      }
    });

    ws.on("close", () => {
      clearTimeout(authTimer);
      if (!authedPeerId) return;
      const set = chatSockets.get(authedPeerId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          chatSockets.delete(authedPeerId);
          broadcastChatEvent({
            type: "presence:update",
            peerId: authedPeerId,
            online: false,
          });
        }
      }
    });
  });

  httpServer.on("error", (err) => {
    console.error("TOMCHIAQL HTTP server error:", err);
    process.exit(1);
  });

  httpServer.listen(port, "0.0.0.0", () => {
    console.log(`TOMCHIAQL v3 server running at http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Fatal TOMCHIAQL server startup error:", err);
  process.exit(1);
});
