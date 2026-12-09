import * as vscode from "vscode";
import type { ChangeProposal } from "@omnidesk/agent-protocol";
// Immutable virtual documents. Neither URI resolves to the live filesystem.
export class ChangeDiffProvider implements vscode.TextDocumentContentProvider {
  private images = new Map<string, string>();
  provideTextDocumentContent(uri: vscode.Uri) {
    return (
      this.images.get(uri.toString()) ??
      "Proposal image is no longer available. Reopen its review."
    );
  }
  async show(p: ChangeProposal) {
    const before = vscode.Uri.from({
      scheme: "omnidesk-change",
      authority: p.id,
      path: "/before/" + p.path,
    });
    const after = vscode.Uri.from({
      scheme: "omnidesk-change",
      authority: p.id,
      path: "/after/" + p.path,
    });
    this.images.set(before.toString(), p.before ?? "");
    this.images.set(after.toString(), p.after ?? "");
    while (this.images.size > 32)
      this.images.delete(this.images.keys().next().value!);
    await vscode.commands.executeCommand(
      "vscode.diff",
      before,
      after,
      `${p.operation}: ${p.path} · proposed`,
      { preview: true },
    );
  }
}
