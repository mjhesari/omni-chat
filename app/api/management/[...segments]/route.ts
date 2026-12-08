import { AdapterError } from "@/lib/adapters/errors";
import {
  authorizeLocal,
  errorResponse,
  readJsonBounded,
} from "@/lib/server/omniroute";
import { managementAction } from "@/lib/server/management-actions";
import {
  managementCatalog,
  managementAnalytics,
  managementLogs,
  managementPayload,
  managementTrace,
} from "@/lib/server/management";

export const runtime = "nodejs";
export async function POST(
  request: Request,
  context: { params: Promise<{ segments: string[] }> },
) {
  try {
    authorizeLocal(request);
    const { segments } = await context.params;
    if (segments.join("/") !== "actions") throw new AdapterError("unsupported");
    if (
      request.headers.get("content-type")?.split(";")[0].trim() !==
        "application/json" ||
      !request.body
    )
      throw new AdapterError("invalid_request");
    const signal = AbortSignal.any([
      request.signal,
      AbortSignal.timeout(20000),
    ]);
    const value = await readJsonBounded(request.body, 65536, signal);
    return Response.json(await managementAction(value, signal), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function GET(
  request: Request,
  context: { params: Promise<{ segments: string[] }> },
) {
  try {
    authorizeLocal(request);
    const { segments } = await context.params;
    const path = segments.join("/");
    const query = new URL(request.url).searchParams;
    let value: unknown;
    if (path === "catalog") value = await managementCatalog(request.signal);
    else if (path === "analytics")
      value = await managementAnalytics(query, request.signal);
    else if (path === "logs")
      value = await managementLogs(query, request.signal);
    else if (
      segments.length === 3 &&
      segments[0] === "logs" &&
      segments[2] === "payload"
    )
      value = await managementPayload(segments[1], request.signal);
    else if (segments.length === 2 && segments[0] === "trace")
      value = await managementTrace(segments[1], request.signal);
    else throw new AdapterError("unsupported");
    return Response.json(value, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
