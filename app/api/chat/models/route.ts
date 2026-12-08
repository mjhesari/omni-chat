import {
  authorizeLocal,
  errorResponse,
  liveTargets,
} from "@/lib/server/omniroute";

export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    authorizeLocal(request);
    return Response.json(
      { targets: await liveTargets(request.signal) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
