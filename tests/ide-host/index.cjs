/* eslint-disable @typescript-eslint/no-require-imports -- VS Code loads its extension-host test entrypoint through CommonJS. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vscode = require("vscode");

exports.run = async function run() {
  const filename = process.env.OMNIDESK_IDE_HANDOFF;
  if (!filename) throw new Error("missing_test_handoff");
  const fixture = JSON.parse(fs.readFileSync(filename, "utf8"));
  const result = {
    editor: vscode.env.appName,
    apiVersion: vscode.version,
    embeddedNode: process.versions.node,
    trustedLocalWorkspace: false,
    packagedActivation: false,
    registeredCommands: false,
    panelCommand: false,
    nativeSecretStorage: false,
    sharedTaskReplay: false,
    explicitTakeover: false,
    dirtyBufferBoundary: false,
    ideStartedTask: false,
    disconnected: false,
  };
  try {
    assert.equal(vscode.workspace.isTrusted, true);
    assert.equal(vscode.env.remoteName, undefined);
    assert.equal(vscode.workspace.workspaceFolders.length, 1);
    const {
      RuntimeClient,
      workspaceRoot,
      savedSelection,
      assertSavedReference,
      dirtyPaths,
    } = require(path.join(__dirname, "client.cjs"));
    const root = workspaceRoot();
    assert.equal(root, fixture.root);
    result.trustedLocalWorkspace = true;
    const extension = vscode.extensions.getExtension(
      "omnidesk.omnidesk-local-agent",
    );
    assert.ok(extension, "packaged_extension_missing");
    await extension.activate();
    assert.equal(extension.isActive, true);
    result.packagedActivation = true;
    const commands = await vscode.commands.getCommands(true);
    for (const command of [
      "omnidesk.open",
      "omnidesk.attachSelection",
      "omnidesk.disconnect",
    ])
      assert.ok(commands.includes(command), "extension_command_missing");
    result.registeredCommands = true;
    await vscode.commands.executeCommand("omnidesk.open");
    result.panelCommand = true;

    const companion = vscode.extensions.getExtension("omnidesk.smoke-fixture");
    assert.ok(companion, "companion_extension_missing");
    const { secrets } = await companion.activate();
    const key = "omnidesk.session:" + vscode.Uri.file(root).toString();
    await secrets.store(
      key,
      JSON.stringify({
        runtimeId: fixture.runtimeId,
        root,
        tokens: fixture.tokens,
      }),
    );
    const stored = await secrets.get(key);
    assert.equal(JSON.parse(stored).runtimeId, fixture.runtimeId);
    result.nativeSecretStorage = true;
    const client = new RuntimeClient(secrets);
    try {
      const bound = await client.connect();
      assert.equal(bound.id, fixture.workspaceId);
      const task = await client.task(fixture.sharedTaskId);
      assert.equal(task.taskId, fixture.sharedTaskId);
      assert.equal(task.canControl, false);
      const events = [];
      for await (const event of client.events(
        task.taskId,
        0,
        AbortSignal.timeout(10000),
      ))
        events.push(event);
      assert.ok(events.length > 0);
      assert.deepEqual(
        events.map((event) => event.seq),
        events.map((_, index) => index + 1),
      );
      result.sharedTaskReplay = true;
      await client.command({
        type: "task.acquire-control",
        taskId: task.taskId,
        expectedControlRevision: task.controlRevision,
      });
      assert.equal((await client.task(task.taskId)).canControl, true);
      result.explicitTakeover = true;

      const document = await vscode.workspace.openTextDocument(
        vscode.Uri.file(path.join(root, "fixture.ts")),
      );
      const editor = await vscode.window.showTextDocument(document);
      editor.selection = new vscode.Selection(0, 0, 0, 6);
      const reference = await savedSelection(root, (relative) =>
        client.referenceHash(relative),
      );
      assert.equal(reference.path, "fixture.ts");
      await editor.edit((edit) =>
        edit.insert(new vscode.Position(0, 0), "// dirty\n"),
      );
      assert.ok(dirtyPaths(root).includes("fixture.ts"));
      await assert.rejects(
        savedSelection(root, (relative) => client.referenceHash(relative)),
      );
      assert.throws(() => assertSavedReference(root, reference));
      await client.reportEditors(dirtyPaths(root));
      assert.equal(await document.save(), true);
      assert.ok(!dirtyPaths(root).includes("fixture.ts"));
      await client.reportEditors([]);
      assert.notEqual(
        await client.referenceHash("fixture.ts"),
        reference.sha256,
      );
      result.dirtyBufferBoundary = true;

      const ideTaskId = await client.command({
        type: "task.start",
        mode: "inspect",
      });
      let ideTask;
      for (let index = 0; index < 100; index++) {
        ideTask = await client.task(ideTaskId);
        if (!["queued", "running"].includes(ideTask.status)) break;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      assert.equal(ideTask.status, "completed");
      assert.equal(ideTask.canControl, true);
      result.ideStartedTask = true;
    } finally {
      await client.disconnect();
      await secrets.delete(key);
    }
    assert.equal(await secrets.get(key), undefined);
    result.disconnected = true;
    fs.writeFileSync(fixture.report, JSON.stringify({ ok: true, ...result }), {
      mode: 0o600,
    });
  } catch (error) {
    fs.writeFileSync(
      fixture.report,
      JSON.stringify({
        ok: false,
        ...result,
        failure: error.code ?? error.name ?? "host_failure",
      }),
      { mode: 0o600 },
    );
    // Avoid credentials, runtime addresses and private fixture paths in host logs.
    throw new Error("omnidesk_ide_host_smoke_failed");
  }
};
