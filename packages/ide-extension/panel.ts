import * as vscode from "vscode";
import { randomBytes } from "node:crypto";
export interface PanelState {
  connected: boolean;
  workspace?: string;
  context?: string;
  task?: {
    id: string;
    status: string;
    model?: string;
    prompt?: string;
    answer: string;
    canControl: boolean;
  };
  activity: string[];
  error?: string;
  busy: boolean;
}
export function createPanel(uri: vscode.Uri) {
  const media = vscode.Uri.joinPath(uri, "media");
  const panel = vscode.window.createWebviewPanel(
    "omnidesk.agent",
    "OmniDesk · Local Agent",
    vscode.ViewColumn.Beside,
    {
      enableScripts: true,
      localResourceRoots: [media],
      retainContextWhenHidden: false,
    },
  );
  const nonce = randomBytes(24).toString("hex");
  const script = panel.webview.asWebviewUri(
    vscode.Uri.joinPath(media, "panel.js"),
  );
  const style = panel.webview.asWebviewUri(
    vscode.Uri.joinPath(media, "panel.css"),
  );
  panel.webview.html = `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src ${panel.webview.cspSource}; connect-src 'none'; img-src 'none'; font-src 'none'; base-uri 'none'; form-action 'none';">
<link rel="stylesheet" href="${style}"><title>OmniDesk</title></head><body>
<header><span class="eyebrow">OmniDesk · Local Agent</span><h1>Your local workspace</h1><p id="connection">Connect a trusted local workspace.</p></header>
<nav aria-label="Connection"><button data-action="connect">Connect</button><button data-action="attach">Attach recent task</button><button data-action="disconnect">Disconnect</button></nav>
<section><h2>Workspace tools</h2><p>Tasks read permitted files by default. You can opt into proposals; applying requires exact review and local terminal approval.</p><div class="actions"><button data-action="inspect">Inspect structure</button><button data-action="ask" class="primary">Ask your project</button><button data-action="selection">Attach saved selection</button><button data-action="clearSelection">Clear selection</button></div><p id="context">No selection attached.</p></section>
<p id="error" role="alert"></p><section aria-label="Task"><div class="task-heading"><h2 id="status">No task attached</h2><button data-action="copyTask">Copy task ID</button></div><code id="taskId"></code><p id="model"></p><p id="prompt" dir="auto"></p><div class="actions"><button data-action="takeControl">Take control</button><button data-action="cancel">Cancel task</button><button data-action="reviewChanges">Review file changes</button><button data-action="reviewCommands">Review command execution</button><button data-action="resume">Recovery / Continue</button></div><pre id="answer" dir="auto"></pre></section>
<section><h2>Activity</h2><ol id="activity"></ol></section><footer>Opening or attaching retrieves saved state. It never starts a new model request.</footer>
<script nonce="${nonce}" src="${script}"></script></body></html>`;
  return panel;
}
