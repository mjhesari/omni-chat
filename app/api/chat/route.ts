import { AdapterError } from "@/lib/adapters/errors";
import {
  authorizeLocal,
  errorResponse,
  readJsonBounded,
  safeError,
  startChat,
} from "@/lib/server/omniroute";

export const runtime = "nodejs";
export const maxDuration = 130;
export async function POST(request: Request) {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(new AdapterError("timeout")),
    120000,
  );
  const abort = () => controller.abort(request.signal.reason);
  request.signal.addEventListener("abort", abort, { once: true });
  if (request.signal.aborted) abort();
  const cleanup = () => {
    clearTimeout(timeout);
    request.signal.removeEventListener("abort", abort);
  };
  try {
    authorizeLocal(request);
    if (
      request.headers.get("content-type")?.split(";")[0].trim() !==
        "application/json" ||
      !request.body
    )
      throw new AdapterError("invalid_request");
    const input = await readJsonBounded(
      request.body,
      524288,
      controller.signal,
    );
    const iterator = await startChat(input, controller.signal);
    const encoder = new TextEncoder();
    const frame = (value: unknown) =>
      encoder.encode(`data: ${JSON.stringify(value)}\n\n`);
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      async pull(output) {
        try {
          const next = await iterator.next();
          controller.signal.throwIfAborted();
          output.enqueue(
            frame(
              next.done ? { type: "done" } : { type: "text", text: next.value },
            ),
          );
          if (next.done) {
            cleanup();
            controller.abort();
            output.close();
          }
        } catch (error) {
          if (cancelled) return;
          const safe = safeError(
            controller.signal.aborted ? controller.signal.reason : error,
          );
          output.enqueue(frame({ type: "error", code: safe.code }));
          output.close();
          cleanup();
          controller.abort();
          await iterator.return(undefined).catch(() => {});
        }
      },
      async cancel() {
        cancelled = true;
        controller.abort();
        cleanup();
        await iterator.return(undefined).catch(() => {});
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-store, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    const reason = controller.signal.aborted ? controller.signal.reason : error;
    cleanup();
    controller.abort();
    return errorResponse(reason);
  }
}
