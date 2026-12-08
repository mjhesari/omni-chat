import { handleAgent } from "@/lib/server/agent/handler";
export const runtime = "nodejs";
export const maxDuration = 130;
async function handle(
  request: Request,
  context: { params: Promise<{ segments: string[] }> },
) {
  return handleAgent(request, (await context.params).segments);
}
export const GET = handle;
export const POST = handle;
