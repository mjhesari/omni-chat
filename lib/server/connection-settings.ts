import "server-only";
import {
  readFileSync,
  mkdirSync,
  writeFileSync,
  renameSync,
  chmodSync,
} from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { AdapterError } from "@/lib/adapters/errors";
import {
  decodePointer,
  readPointer,
  type ProfilePointer,
} from "@omnidesk/omniroute-client/node/profile";

type Mode = "mock" | "gateway";
interface StoredConnection {
  version: 1;
  revision: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  managementKey: string;
  chatMode: Mode;
  managementMode: Mode;
}
export function connectionFile() {
  return (
    process.env.OMNIDESK_CONFIG_FILE ||
    path.join(process.cwd(), ".omnidesk", "connection.json")
  );
}
function mode(value: unknown, fallback: Mode): Mode {
  if (value === undefined) return fallback;
  if (value !== "mock" && value !== "gateway")
    throw new AdapterError("not_configured");
  return value;
}
export function readConnection(): StoredConnection & {
  source: "app" | "environment" | "empty";
} {
  if (process.env.OMNIDESK_IGNORE_SAVED_CONNECTION !== "1") {
    try {
      const raw = readFileSync(
        /* turbopackIgnore: true */ connectionFile(),
        "utf8",
      );
      if (raw.length > 20000) throw new Error("oversized");
      const stored = JSON.parse(raw);
      const value = (
        stored?.version === 2 ? readPointer(stored).connection : stored
      ) as StoredConnection;
      if (
        value.version !== 1 ||
        typeof value.revision !== "string" ||
        typeof value.name !== "string" ||
        typeof value.baseUrl !== "string" ||
        typeof value.apiKey !== "string" ||
        typeof value.managementKey !== "string"
      )
        throw new Error("invalid");
      return {
        ...value,
        chatMode: mode(value.chatMode, "gateway"),
        managementMode: mode(value.managementMode, "gateway"),
        source: "app",
      };
    } catch (error) {
      if (!(
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "ENOENT"
      ))
        throw new AdapterError("not_configured");
    }
  }
  return {
    version: 1,
    revision: "initial",
    name: "OmniRoute",
    baseUrl: process.env.OMNIROUTE_BASE_URL || "http://127.0.0.1:20128",
    apiKey: process.env.OMNIROUTE_API_KEY?.trim() || "",
    managementKey: process.env.OMNIROUTE_MANAGEMENT_KEY?.trim() || "",
    chatMode: mode(process.env.OMNIDESK_CHAT_MODE, "gateway"),
    managementMode: mode(process.env.OMNIDESK_MANAGEMENT_MODE, "gateway"),
    source: process.env.OMNIROUTE_API_KEY ? "environment" : "empty",
  };
}
export function publicConnection() {
  const value = readConnection();
  let baseUrl = "";
  try {
    baseUrl = new URL(value.baseUrl).origin;
  } catch {}
  return {
    revision: value.revision,
    name: value.name,
    baseUrl,
    hasApiKey: !!value.apiKey,
    hasManagementKey: !!value.managementKey,
    mode: value.chatMode,
    managementEnabled: value.managementMode === "gateway",
    source: value.source,
  };
}
export function connectionCandidate(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new AdapterError("invalid_request");
  const value = input as Record<string, unknown>;
  if (
    Object.keys(value).some(
      (key) =>
        ![
          "revision",
          "name",
          "baseUrl",
          "apiKey",
          "managementKey",
          "clearManagementKey",
          "mode",
          "managementEnabled",
        ].includes(key),
    )
  )
    throw new AdapterError("invalid_request");
  const old = readConnection();
  if (value.revision !== old.revision) throw new AdapterError("conflict");
  if (
    typeof value.name !== "string" ||
    !value.name.trim() ||
    value.name.length > 60 ||
    typeof value.baseUrl !== "string" ||
    value.baseUrl.length > 2000 ||
    typeof value.apiKey !== "string" ||
    typeof value.managementKey !== "string" ||
    value.apiKey.length > 4000 ||
    value.managementKey.length > 4000 ||
    /[\r\n]/.test(value.apiKey + value.managementKey) ||
    typeof value.managementEnabled !== "boolean" ||
    (value.clearManagementKey !== undefined &&
      typeof value.clearManagementKey !== "boolean")
  )
    throw new AdapterError("invalid_request");
  let url: URL;
  try {
    url = new URL(value.baseUrl.trim());
  } catch {
    throw new AdapterError("invalid_request");
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !["/", "/v1", "/v1/"].includes(url.pathname)
  )
    throw new AdapterError("invalid_request");
  if (url.origin === process.env.OMNIDESK_APP_ORIGIN)
    throw new AdapterError("invalid_request");
  const baseUrl = url.origin;
  const sameDestination = old.baseUrl.replace(/\/$/, "") === baseUrl;
  const apiKey = value.apiKey.trim() || (sameDestination ? old.apiKey : "");
  const managementKey = value.clearManagementKey
    ? ""
    : value.managementKey.trim() || (sameDestination ? old.managementKey : "");
  const selectedMode = mode(value.mode, "gateway");
  if (selectedMode === "gateway" && !apiKey)
    throw new AdapterError("not_configured");
  return {
    version: 1 as const,
    revision: randomUUID(),
    name: value.name.trim(),
    baseUrl,
    apiKey,
    managementKey,
    chatMode: selectedMode,
    managementMode:
      selectedMode === "mock"
        ? ("mock" as const)
        : value.managementEnabled
          ? ("gateway" as const)
          : ("mock" as const),
  };
}
export function saveConnection(input: unknown) {
  if (sharedConnectionPointer()) throw new AdapterError("conflict");
  const value = connectionCandidate(input);
  const target = connectionFile();
  mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 });
  const temporary = `${target}.${randomUUID()}.tmp`;
  writeFileSync(temporary, JSON.stringify(value), { mode: 0o600, flag: "wx" });
  renameSync(temporary, target);
  chmodSync(target, 0o600);
  return publicConnection();
}
export function sharedConnectionPointer(): ProfilePointer | undefined {
  if (process.env.OMNIDESK_IGNORE_SAVED_CONNECTION === "1") return;
  try {
    const value = JSON.parse(
      readFileSync(/* turbopackIgnore: true */ connectionFile(), "utf8"),
    );
    return value?.version === 2 ? decodePointer(value) : undefined;
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ENOENT"
    )
      return;
    throw new AdapterError("not_configured");
  }
}
export function adoptConnectionPointer(
  pointer: ProfilePointer,
  expectedRevision: string,
) {
  if (readConnection().revision !== expectedRevision)
    throw new AdapterError("conflict");
  const value = decodePointer(pointer),
    target = connectionFile();
  mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 });
  const temporary = target + "." + randomUUID() + ".tmp";
  writeFileSync(/* turbopackIgnore: true */ temporary, JSON.stringify(value), {
    mode: 0o600,
    flag: "wx",
  });
  renameSync(/* turbopackIgnore: true */ temporary, target);
  chmodSync(target, 0o600);
}
