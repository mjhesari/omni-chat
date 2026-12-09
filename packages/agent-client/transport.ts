import {
  randomBytes,
  createHmac,
  createHash,
  timingSafeEqual,
} from "node:crypto";
import {
  channelRequestText,
  channelResponseText,
} from "@omnidesk/agent-protocol";
import {
  AgentError,
  record,
  string,
  type AgentCode,
} from "@omnidesk/agent-protocol";
const codes: AgentCode[] = [
  "invalid_request",
  "unauthorized",
  "forbidden",
  "conflict",
  "busy",
  "limit_exceeded",
  "unavailable",
  "model_unverified",
  "gateway_error",
  "context_limit",
  "invalid_model_response",
];
export async function nativeRequest(
  destination: { url: string; runtimeId: string; transportKey: string },
  route: string,
  body?: unknown,
  access?: string,
  signal?: AbortSignal,
) {
  try {
    const nonce = Date.now() + "." + randomBytes(16).toString("hex");
    const method = body === undefined ? "GET" : "POST";
    const authorization = access ? "Bearer " + access : "";
    const sign = (text: string) =>
      createHmac("sha256", destination.transportKey).update(text).digest("hex");
    const proof = sign(
      channelRequestText(
        nonce,
        method,
        route,
        authorization,
        createHash("sha256")
          .update(body === undefined ? "" : JSON.stringify(body))
          .digest("hex"),
      ),
    );
    const response = await fetch(destination.url + route, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "X-OmniDesk-Runtime": destination.runtimeId,
        "X-OmniDesk-Nonce": nonce,
        "X-OmniDesk-Proof": proof,
        ...(access ? { Authorization: "Bearer " + access } : {}),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: signal ?? AbortSignal.timeout(15000),
      redirect: "error",
      cache: "no-store",
    });
    const peerProof = response.headers.get("x-omnidesk-proof") ?? "";
    const expected = sign(
      channelResponseText(nonce, method, route, response.status),
    );
    if (
      response.headers.get("x-omnidesk-runtime") !== destination.runtimeId ||
      !/^[a-f0-9]{64}$/.test(peerProof) ||
      !timingSafeEqual(
        Buffer.from(peerProof, "hex"),
        Buffer.from(expected, "hex"),
      )
    ) {
      await response.body?.cancel();
      throw new AgentError("unavailable");
    }
    if (!response.ok) {
      let code: unknown;
      try {
        const value = record(await nativeJson(response));
        code = record(value.error).code;
      } catch {}
      throw new AgentError(
        codes.includes(code as AgentCode) ? (code as AgentCode) : "unavailable",
      );
    }
    return response;
  } catch (error) {
    if (signal?.aborted) throw error;
    throw error instanceof AgentError ? error : new AgentError("unavailable");
  }
}
export async function nativeJson(response: Response) {
  if (!response.body) throw new AgentError("unavailable");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const item = await reader.read();
      if (item.done) break;
      length += item.value.byteLength;
      if (length > 2 * 1024 * 1024) throw new AgentError("limit_exceeded");
      chunks.push(item.value);
    }
    return JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
    );
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
export function decodeTokens(input: unknown) {
  const v = record(input);
  if (!Number.isSafeInteger(v.expiresAt) || Number(v.expiresAt) <= Date.now())
    throw new AgentError("unavailable");
  return {
    accessToken: string(v.accessToken, 128),
    refreshToken: string(v.refreshToken, 128),
    clientId: string(v.clientId, 36),
    expiresAt: Number(v.expiresAt),
  };
}
