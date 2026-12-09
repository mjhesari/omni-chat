import { AgentError, record, exact } from "@omnidesk/agent-protocol";
import { streamAgentTurn, type InferenceProfile } from "./transport.js";
import type { ModelMessage, ToolDefinition } from "./tools.js";
export const MODEL_CONTRACT = "omnidesk.omniroute-chat-tools/1";
/** Two synthetic inference requests. Caller owns explicit cost consent/membership. */
export async function probeToolSupport(
  profile: InferenceProfile,
  model: string,
  signal: AbortSignal,
  beforeRound: () => void = () => {},
) {
  const nonce = crypto.randomUUID(),
    tool: ToolDefinition = {
      type: "function",
      function: {
        name: "omnidesk_probe",
        description: "Synthetic no-side-effect capability check",
        parameters: {
          type: "object",
          properties: { nonce: { type: "string", enum: [nonce] } },
          required: ["nonce"],
          additionalProperties: false,
        },
      },
    };
  const messages: ModelMessage[] = [
    {
      role: "user",
      content:
        "Call omnidesk_probe with nonce " +
        nonce +
        ". After its result, reply with the result token only.",
    },
  ];
  let first: Extract<ModelMessage, { role: "assistant" }> | undefined;
  beforeRound();
  for await (const event of streamAgentTurn(
    profile,
    {
      model,
      messages,
      tools: [tool],
      maxOutputTokens: 1024,
      toolChoice: { type: "function", function: { name: "omnidesk_probe" } },
    },
    signal,
  ))
    if (event.type === "turn.complete") first = event.message;
  const call = first?.tool_calls?.[0];
  if (
    !first ||
    first.tool_calls?.length !== 1 ||
    !call ||
    call.function.name !== "omnidesk_probe"
  )
    throw new AgentError("invalid_model_response");
  const args = record(JSON.parse(call.function.arguments));
  exact(args, ["nonce"]);
  if (args.nonce !== nonce) throw new AgentError("invalid_model_response");
  messages.push(first, {
    role: "tool",
    tool_call_id: call.id,
    content: "verified-" + nonce,
  });
  let answer = "";
  beforeRound();
  for await (const event of streamAgentTurn(
    profile,
    {
      model,
      messages,
      tools: [tool],
      maxOutputTokens: 1024,
      toolChoice: "none",
    },
    signal,
  ))
    if (event.type === "turn.complete") {
      if (event.finish !== "stop" || event.message.tool_calls?.length)
        throw new AgentError("invalid_model_response");
      answer = event.message.content ?? "";
    }
  if (!answer.includes("verified-" + nonce))
    throw new AgentError("invalid_model_response");
  beforeRound();
  return { status: "verified" as const };
}
