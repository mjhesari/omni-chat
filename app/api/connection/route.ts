import {
  authorizeLocal,
  errorResponse,
  readJsonBounded,
} from "@/lib/server/omniroute";
import {
  connectionCandidate,
  publicConnection,
  saveConnection,
  sharedConnectionPointer,
} from "@/lib/server/connection-settings";
import { AdapterError } from "@/lib/adapters/errors";
import { saveAdoptedConnection } from "@/lib/server/agent/profile";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    authorizeLocal(request);
    return Response.json(publicConnection(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function POST(request: Request) {
  try {
    authorizeLocal(request);
    if (
      !request.body ||
      request.headers.get("content-type")?.split(";")[0].trim() !==
        "application/json"
    )
      throw new AdapterError("invalid_request");
    const input = await readJsonBounded(request.body, 20000, request.signal);
    if (new URL(request.url).searchParams.get("test") !== "1")
      return Response.json(
        sharedConnectionPointer()
          ? await saveAdoptedConnection(request, input)
          : saveConnection(input),
        {
          headers: { "Cache-Control": "no-store" },
        },
      );
    const candidate = connectionCandidate(input);
    const signal = AbortSignal.any([
      request.signal,
      AbortSignal.timeout(10000),
    ]);
    async function probe(path: string, key: string) {
      try {
        const response = await fetch(candidate.baseUrl + path, {
          headers: {
            Authorization: `Bearer ${key}`,
            Accept: "application/json",
          },
          redirect: "error",
          cache: "no-store",
          signal,
        });
        const status = response.status;
        if (!response.ok) {
          await response.body?.cancel();
          return { ok: false, status };
        }
        if (
          !response.body ||
          !response.headers.get("content-type")?.includes("application/json")
        ) {
          await response.body?.cancel();
          return { ok: false, status, invalid: true };
        }
        const data = await readJsonBounded(
          response.body,
          2 * 1024 * 1024,
          signal,
        );
        const valid =
          !!data &&
          typeof data === "object" &&
          (path.startsWith("/v1")
            ? "data" in data && Array.isArray(data.data)
            : "connections" in data && Array.isArray(data.connections));
        return { ok: valid, status };
      } catch {
        if (request.signal.aborted) throw request.signal.reason;
        return { ok: false, status: 0 };
      }
    }
    const [chat, management] = await Promise.all([
      probe("/v1/models", candidate.apiKey),
      candidate.managementMode === "gateway"
        ? probe(
            "/api/providers?limit=1&offset=0",
            candidate.managementKey || candidate.apiKey,
          )
        : Promise.resolve(null),
    ]);
    return Response.json(
      { chat, management },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
