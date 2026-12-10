/* global acquireVsCodeApi */
(() => {
  const api = acquireVsCodeApi();
  const byId = (id) => document.getElementById(id);
  for (const button of document.querySelectorAll("button[data-action]")) {
    button.addEventListener("click", () =>
      api.postMessage({ type: button.dataset.action }),
    );
  }
  window.addEventListener("message", ({ data }) => {
    if (!data || data.type !== "state") return;
    const s = data.state;
    byId("connection").textContent = s.connected
      ? `Connected · ${s.workspace}`
      : "Connect a trusted local workspace.";
    byId("context").textContent = s.context || "No selection attached.";
    byId("error").textContent = s.error || "";
    byId("status").textContent = s.task ? s.task.status : "No task attached";
    byId("taskId").textContent = s.task ? s.task.id : "";
    byId("model").textContent = s.task
      ? s.task.model || "Deterministic inspection"
      : "";
    byId("prompt").textContent = s.task ? s.task.prompt || "" : "";
    byId("answer").textContent = s.task ? s.task.answer : "";
    byId("activity").replaceChildren(
      ...s.activity.map((label) => {
        const item = document.createElement("li");
        item.textContent = label;
        return item;
      }),
    );
    const active =
      s.task &&
      [
        "queued",
        "running",
        "completed",
        "cancelled",
        "interrupted",
        "failed",
      ].includes(s.task.status);
    for (const button of document.querySelectorAll("button[data-action]")) {
      const action = button.dataset.action;
      button.disabled =
        s.busy ||
        (action !== "connect" && !s.connected) ||
        (["cancel", "takeControl"].includes(action) && !active) ||
        (action === "cancel" &&
          (!s.task?.canControl ||
            !["queued", "running"].includes(s.task.status))) ||
        (action === "takeControl" && s.task?.canControl) ||
        (["copyTask", "reviewChanges", "reviewCommands", "resume"].includes(
          action,
        ) &&
          !s.task);
    }
  });
  api.postMessage({ type: "ready" });
})();
