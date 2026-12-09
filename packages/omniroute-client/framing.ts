import { AgentError } from "@omnidesk/agent-protocol";
/** Bounded SSE framing; never emits an unterminated final frame. */
export async function* sseData(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<string> {
  const reader = body.getReader(),
    decoder = new TextDecoder("utf-8", { fatal: true });
  let buffer = "",
    data: string[] = [],
    eventSize = 0,
    skipLF = false;
  function line(value: string): string | undefined {
    if (value === "") {
      const result = data.length ? data.join("\n") : undefined;
      data = [];
      eventSize = 0;
      return result;
    }
    if (value.startsWith("data:")) {
      const part = value.slice(5).replace(/^ /, "");
      eventSize += part.length;
      if (eventSize > 131072) throw new AgentError("invalid_model_response");
      data.push(part);
    }
  }
  try {
    while (true) {
      const chunk = await reader.read();
      const decoded = chunk.done
        ? decoder.decode()
        : decoder.decode(chunk.value, { stream: true });
      for (const character of decoded) {
        if (skipLF) {
          skipLF = false;
          if (character === "\n") continue;
        }
        if (character === "\r" || character === "\n") {
          const event = line(buffer);
          buffer = "";
          skipLF = character === "\r";
          if (event !== undefined) yield event;
        } else {
          buffer += character;
          if (buffer.length > 131072)
            throw new AgentError("invalid_model_response");
        }
      }
      if (chunk.done) break;
    }
  } catch {
    throw new AgentError("invalid_model_response");
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
