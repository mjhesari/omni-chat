import "server-only";
import { AgentError } from "@omnidesk/agent-protocol";
import {
  discoverRuntime,
  rotateGrant,
  nativeRequest,
  nativeJson,
  decodeTokens,
} from "@omnidesk/agent-client";
import type { AgentSession } from "./session";
import { clearSession } from "./session";
import { touchProject } from "./projects";
export { nativeRequest, nativeJson, decodeTokens };
export async function sessionRequest(
  session: AgentSession,
  route: string,
  body?: unknown,
  signal?: AbortSignal,
) {
  if (!session.tokens || !session.runtimeId || !session.runtimeUrl)
    throw new AgentError("unauthorized");
  const target = discoverRuntime(session.runtimeHome);
  if (session.runtimeHome) touchProject(session.runtimeHome);
  if (target.runtimeId !== session.runtimeId) {
    clearSession(session);
    throw new AgentError("unauthorized");
  }
  session.runtimeUrl = target.url;
  if (session.tokens.expiresAt < Date.now() + 10000) {
    if (!session.refresh) {
      const captured = session.tokens,
        runtimeId = session.runtimeId;
      session.refresh = (async () => {
        try {
          await rotateGrant(
            captured,
            () =>
              session.runtimeId === runtimeId ? session.tokens : undefined,
            async (tokens) =>
              decodeTokens(
                await nativeJson(
                  await nativeRequest(target, "/v1/refresh", {
                    refreshToken: tokens.refreshToken,
                  }),
                ),
              ),
            (tokens) => {
              session.tokens = tokens;
            },
            async (tokens) => {
              await nativeRequest(target, "/v1/revoke", {}, tokens.accessToken);
            },
          );
        } catch (error) {
          if (session.tokens === captured) clearSession(session);
          throw error;
        }
      })().finally(() => {
        session.refresh = undefined;
      });
    }
    await session.refresh;
  }
  if (!session.tokens) throw new AgentError("unauthorized");
  const sentTokens = session.tokens;
  try {
    return await nativeRequest(
      target,
      route,
      body,
      sentTokens.accessToken,
      signal,
    );
  } catch (error) {
    if (
      error instanceof AgentError &&
      error.code === "unauthorized" &&
      session.tokens === sentTokens
    )
      clearSession(session);
    throw error;
  }
}
