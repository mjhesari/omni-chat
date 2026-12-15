import "server-only";
import { AgentError, record, string } from "@omnidesk/agent-protocol";
import { decodePointer, readProfile } from "@omnidesk/omniroute-client/node/profile";
import path from "node:path";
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
  if (session.runtimeHome) {
    let current;
    try { current = readProfile(path.join(session.runtimeHome, "gateway-profile.json")); }
    catch (error) { if (!(error && typeof error === "object" && "code" in error && error.code === "ENOENT")) throw error; }
    if (current?.active) {
      return nativeJson(await sessionRequest(session, "/v1/gateway/profile", {
        revision: current.connection.revision, connection: saved,
      }));
    }
    const adopted = record(await nativeJson(await sessionRequest(session, "/v1/gateway/adopt", { connection: saved })));
    const pointer = decodePointer(adopted.pointer);
    return nativeJson(await sessionRequest(session, "/v1/gateway/commit", {
      profileId: pointer.profileId, revision: string(adopted.revision, 64),
    }));
  }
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
    // Managed profiles are snapshots; they do not own an earlier standalone
    // runtime's canonical connection pointer.
    if (session.runtimeHome) throw new AgentError("unauthorized");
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
