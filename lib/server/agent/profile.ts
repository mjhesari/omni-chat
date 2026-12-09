import "server-only";
import { AgentError, record, string } from "@omnidesk/agent-protocol";
import { decodePointer } from "@omnidesk/omniroute-client/node/profile";
import {
  readConnection,
  sharedConnectionPointer,
  adoptConnectionPointer,
  connectionCandidate,
  publicConnection,
} from "@/lib/server/connection-settings";
import { AdapterError } from "@/lib/adapters/errors";
import { requireAgentSession, type AgentSession } from "./session";
import { sessionRequest, nativeJson } from "./runtime-client";
export async function adoptGateway(session: AgentSession, revision: string) {
  const { source, ...saved } = readConnection();
  void source;
  if (saved.chatMode !== "gateway" || !saved.apiKey)
    throw new AgentError("invalid_request");
  if (saved.revision !== revision) throw new AgentError("conflict");
  let pointer = sharedConnectionPointer();
  if (!pointer) {
    const result = record(
      await nativeJson(
        await sessionRequest(
          session,
          "/v1/gateway/adopt",
          { connection: saved },
          AbortSignal.timeout(120000),
        ),
      ),
    );
    pointer = decodePointer(result.pointer);
    const canonicalRevision = string(result.revision, 64);
    if (!session.tokens) throw new AgentError("unauthorized");
    adoptConnectionPointer(pointer, revision);
    return nativeJson(
      await sessionRequest(session, "/v1/gateway/commit", {
        profileId: pointer.profileId,
        revision: canonicalRevision,
      }),
    );
  }
  return nativeJson(
    await sessionRequest(session, "/v1/gateway/commit", {
      profileId: pointer.profileId,
      revision: saved.revision,
    }),
  );
}
export async function saveAdoptedConnection(request: Request, input: unknown) {
  try {
    const session = requireAgentSession(request),
      old = readConnection(),
      candidate = connectionCandidate(input);
    await nativeJson(
      await sessionRequest(
        session,
        "/v1/gateway/profile",
        { revision: old.revision, connection: candidate },
        AbortSignal.timeout(120000),
      ),
    );
    return publicConnection();
  } catch (error) {
    if (error instanceof AdapterError) throw error;
    throw new AdapterError(
      error instanceof AgentError &&
        ["forbidden", "unauthorized", "conflict"].includes(error.code)
        ? (error.code as "forbidden" | "unauthorized" | "conflict")
        : "not_configured",
    );
  }
}
