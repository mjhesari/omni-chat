import "server-only";
import { AdapterError } from "@/lib/adapters/errors";
import { isRecord } from "@/lib/integration/chat-protocol";
import { rows } from "@/lib/integration/management-mapping";
import { managementRequest, validId } from "./management";

function exact(value: Record<string, unknown>, fields: string[]) {
  if (Object.keys(value).some((key) => !fields.includes(key)))
    throw new AdapterError("invalid_request");
}
function text(value: unknown, max: number, blank = false): string {
  if (
    typeof value !== "string" ||
    value.length > max ||
    (!blank && !value.trim())
  )
    throw new AdapterError("invalid_request");
  return value.trim();
}
function revision(current: Record<string, unknown>, expected: unknown) {
  if (typeof current.updatedAt === "string" && expected !== current.updatedAt)
    throw new AdapterError("conflict");
}
function comboFields(value: Record<string, unknown>, create: boolean) {
  exact(value, ["name", "description", "strategy", "models"]);
  const body: Record<string, unknown> = {};
  if (create || value.name !== undefined) {
    const name = text(value.name, 100);
    if (!/^[a-zA-Z0-9_/.\-\[\] ]+$/.test(name))
      throw new AdapterError("invalid_request");
    body.name = name;
  }
  if (value.description !== undefined)
    body.description = text(value.description, 2000, true);
  if (value.strategy !== undefined || create) {
    if (!["priority", "round-robin"].includes(String(value.strategy)))
      throw new AdapterError("unsupported");
    body.strategy = value.strategy;
  }
  if (create || value.models !== undefined) {
    if (
      !Array.isArray(value.models) ||
      !value.models.length ||
      value.models.length > 20 ||
      value.models.some(
        (model) =>
          typeof model !== "string" || model.length > 300 || !model.trim(),
      ) ||
      new Set(value.models).size !== value.models.length
    )
      throw new AdapterError("invalid_request");
    body.models = value.models.map((model) => ({
      kind: "model",
      model,
      weight: 1,
    }));
  }
  if (!Object.keys(body).length) throw new AdapterError("invalid_request");
  return body;
}
async function checkModels(models: unknown, signal: AbortSignal) {
  if (!Array.isArray(models)) return;
  const catalog = rows(
    await managementRequest("/api/models?withLimits=1", signal),
    "models",
  );
  for (const step of models)
    if (
      !isRecord(step) ||
      !catalog.some(
        (row) => row.fullModel === step.model && row.available === true,
      )
    )
      throw new AdapterError("unsupported");
}
/** Narrow mutations only. Raw remote records/configuration never get spread into a write. */
export async function managementAction(input: unknown, signal: AbortSignal) {
  if (!isRecord(input)) throw new AdapterError("invalid_request");
  exact(input, [
    "kind",
    "id",
    "revision",
    "expectedAlias",
    "confirmation",
    "value",
  ]);
  if (input.kind === "combo-create") {
    if (!isRecord(input.value)) throw new AdapterError("invalid_request");
    const body = comboFields(input.value, true);
    if (input.confirmation !== body.name)
      throw new AdapterError("invalid_request");
    await checkModels(body.models, signal);
    const result = await managementRequest("/api/combos", signal, "POST", body);
    if (!isRecord(result) || typeof result.id !== "string")
      throw new AdapterError("invalid_response");
    return { ok: true, id: result.id };
  }
  if (input.kind === "combo-update" || input.kind === "combo-delete") {
    const id = validId(text(input.id, 200));
    const current = await managementRequest(
      `/api/combos/${encodeURIComponent(id)}`,
      signal,
    );
    if (
      !isRecord(current) ||
      current.id !== id ||
      typeof current.name !== "string"
    )
      throw new AdapterError("invalid_response");
    revision(current, input.revision);
    if (input.confirmation !== current.name)
      throw new AdapterError("invalid_request");
    if (input.kind === "combo-delete") {
      await managementRequest(
        `/api/combos/${encodeURIComponent(id)}`,
        signal,
        "DELETE",
      );
    } else {
      if (!isRecord(input.value)) throw new AdapterError("invalid_request");
      const body = comboFields(input.value, false);
      await checkModels(body.models, signal);
      await managementRequest(
        `/api/combos/${encodeURIComponent(id)}`,
        signal,
        "PUT",
        body,
      );
    }
    return { ok: true, id };
  }
  if (input.kind === "provider-update") {
    const id = validId(text(input.id, 200));
    if (!isRecord(input.value)) throw new AdapterError("invalid_request");
    exact(input.value, ["name", "priority", "isActive"]);
    const body: Record<string, unknown> = {};
    if (input.value.name !== undefined)
      body.name = text(input.value.name, 200, true);
    if (input.value.priority !== undefined) {
      const number = input.value.priority;
      if (
        typeof number !== "number" ||
        !Number.isInteger(number) ||
        number < 1 ||
        number > 100000
      )
        throw new AdapterError("invalid_request");
      body.priority = number;
    }
    if (input.value.isActive !== undefined) {
      if (typeof input.value.isActive !== "boolean")
        throw new AdapterError("invalid_request");
      body.isActive = input.value.isActive;
    }
    if (!Object.keys(body).length || input.confirmation !== id)
      throw new AdapterError("invalid_request");
    const result = await managementRequest(
      `/api/providers/${encodeURIComponent(id)}`,
      signal,
    );
    if (
      !isRecord(result) ||
      !isRecord(result.connection) ||
      result.connection.id !== id
    )
      throw new AdapterError("invalid_response");
    revision(result.connection, input.revision);
    await managementRequest(
      `/api/providers/${encodeURIComponent(id)}`,
      signal,
      "PUT",
      body,
    );
    return { ok: true, id };
  }
  if (input.kind === "model-alias") {
    if (!isRecord(input.value)) throw new AdapterError("invalid_request");
    exact(input.value, ["model", "alias"]);
    const model = text(input.value.model, 300),
      alias = text(input.value.alias, 100);
    if (input.confirmation !== model) throw new AdapterError("invalid_request");
    const current = rows(
      await managementRequest("/api/models?withLimits=1", signal),
      "models",
    ).find((row) => row.fullModel === model);
    if (!current) throw new AdapterError("not_recorded");
    if (current.alias !== input.expectedAlias)
      throw new AdapterError("conflict");
    await managementRequest("/api/models", signal, "PUT", { model, alias });
    return { ok: true, id: model };
  }
  throw new AdapterError("unsupported");
}
