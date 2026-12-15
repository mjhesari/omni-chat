import "server-only";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { AgentError } from "@omnidesk/agent-protocol";
import { authorizeLocal } from "@/lib/server/omniroute";
export interface AgentSession {
  csrf: string;
  origin: string;
  created: number;
  used: number;
  tokens?: {
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
    clientId: string;
  };
  runtimeId?: string;
  runtimeUrl?: string;
  runtimeHome?: string;
  project?: { rootPath: string; repository?: string; branch?: string };
  projectOpening?: boolean;
  refresh?: Promise<void>;
}
const COOKIE = "omnidesk-agent-session";
const globalSessions = globalThis as typeof globalThis & {
  __omniAgentSessions?: Map<string, AgentSession>;
};
const sessions = (globalSessions.__omniAgentSessions ??= new Map<
  string,
  AgentSession
>());
const random = () => randomBytes(32).toString("hex");
const key = (token: string) => createHash("sha256").update(token).digest("hex");
export function agentOrigin(request: Request) {
  authorizeLocal(request);
  return (
    process.env.OMNIDESK_APP_ORIGIN ??
    `http://${request.headers.get("host") ?? new URL(request.url).host}`
  );
}
function cleanup() {
  const now = Date.now();
  for (const [id, s] of sessions)
    if (now - s.created > 8 * 3600000 || now - s.used > 1800000)
      sessions.delete(id);
}
export function sessionFor(request: Request, create = false) {
  const origin = agentOrigin(request);
  cleanup();
  const raw = request.headers
    .get("cookie")
    ?.split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(COOKIE + "="))
    ?.slice(COOKIE.length + 1);
  const old = raw ? sessions.get(key(raw)) : undefined;
  if (old && old.origin === origin) {
    old.used = Date.now();
    return { session: old, cookie: undefined as string | undefined };
  }
  if (!create) throw new AgentError("unauthorized");
  if (sessions.size >= 200) throw new AgentError("busy");
  const token = random();
  const session: AgentSession = {
    csrf: random(),
    origin,
    created: Date.now(),
    used: Date.now(),
  };
  sessions.set(key(token), session);
  return {
    session,
    cookie: `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${origin.startsWith("https:") ? "; Secure" : ""}`,
  };
}
export function requireAgentSession(request: Request) {
  const { session } = sessionFor(request);
  if (!session.tokens) throw new AgentError("unauthorized");
  return session;
}
export function requireCsrf(request: Request, session: AgentSession) {
  if (request.headers.get("origin") !== session.origin)
    throw new AgentError("forbidden");
  const supplied = request.headers.get("x-omnidesk-csrf") ?? "";
  if (
    Buffer.byteLength(supplied) !== Buffer.byteLength(session.csrf) ||
    !timingSafeEqual(Buffer.from(supplied), Buffer.from(session.csrf))
  )
    throw new AgentError("forbidden");
}
export function clearSession(session: AgentSession) {
  session.tokens = undefined;
  session.runtimeId = undefined;
  session.runtimeUrl = undefined;
  session.runtimeHome = undefined;
  session.project = undefined;
}
export function resetAgentSessionsForTests() {
  sessions.clear();
}

export function rotateSession(session: AgentSession) {
  for (const [k, value] of sessions) if (value === session) sessions.delete(k);
  const token = random();
  session.csrf = random();
  sessions.set(key(token), session);
  return `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${session.origin.startsWith("https:") ? "; Secure" : ""}`;
}
