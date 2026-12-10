import type { ModelDelta, ModelTurnRequest } from "@omnidesk/omniroute-client";
export interface ModelPort {
  streamTurn(
    request: ModelTurnRequest,
    signal: AbortSignal,
  ): AsyncIterable<ModelDelta>;
}
export interface ToolPort {
  invoke(
    name: ToolName,
    args: ToolArguments,
    signal: AbortSignal,
  ): Promise<unknown>;
}
export type ToolName =
  | "workspace_list"
  | "workspace_read"
  | "workspace_search"
  | "workspace_propose"
  | "command_propose";
export type ToolArguments = {
  path?: string;
  startLine?: number;
  endLine?: number;
  query?: string;
  operation?: "create" | "modify" | "delete";
  content?: string;
  profile?: "node-test" | "npm-test" | "npm-build";
};
export type EngineEvent =
  | { type: "assistant.delta"; text: string }
  | { type: "tool.started"; callId: string; name: ToolName }
  | { type: "tool.completed"; callId: string; name: ToolName; ok: boolean };
export interface EnginePorts {
  charge?: (kind: "request" | "tool") => void;
  checkpoint?: (observations: { name: ToolName; result: unknown }[]) => void;
  model: ModelPort;
  tools: ToolPort;
  beforeRound: () => void | Promise<void>;
  emit: (event: EngineEvent) => void;
  redact: (text: string) => string;
}
