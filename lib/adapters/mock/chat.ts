import type { ChatAdapter } from "@/lib/types/chat";
import { createMockReply, mockTargets } from "./chat-data";

function pause(milliseconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const timer = setTimeout(() => { signal.removeEventListener("abort", abort); resolve(); }, milliseconds);
    function abort() { clearTimeout(timer); reject(new DOMException("Aborted", "AbortError")); }
    signal.addEventListener("abort", abort, { once: true });
  });
}

export const mockChatAdapter: ChatAdapter = {
  async listTargets(signal) {
    await pause(400, signal);
    return mockTargets.map((target) => ({ ...target }));
  },
  async *streamResponse(request, signal) {
    await pause(450, signal);
    if (request.scenario === "error") throw new Error("خطای آزمایشی در تولید پاسخ. این خطا از Mock adapter است و به اتصال درگاه مربوط نیست.");
    if (request.scenario === "empty") return;
    const prompt = request.messages.findLast((message) => message.role === "user")?.content ?? "";
    const reply = createMockReply(prompt, request.target);
    for (const chunk of reply.match(/[\s\S]{1,14}/g) ?? []) {
      await pause(35, signal);
      yield chunk;
    }
  },
};
