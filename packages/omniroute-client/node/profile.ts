import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  AgentError,
  record,
  exact,
  id,
  string,
} from "@omnidesk/agent-protocol";
export interface SavedConnection {
  version: 1;
  revision: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  managementKey: string;
  chatMode: "mock" | "gateway";
  managementMode: "mock" | "gateway";
}
export interface SharedProfile {
  format: "omnidesk.gateway-profile/1";
  id: string;
  active: boolean;
  connection: SavedConnection;
  contextCharacters: number;
  maxOutputTokens: number;
}
export interface ProfilePointer {
  version: 2;
  profilePath: string;
  profileId: string;
}
export function connection(value: unknown): SavedConnection {
  const v = record(value);
  exact(v, [
    "version",
    "revision",
    "name",
    "baseUrl",
    "apiKey",
    "managementKey",
    "chatMode",
    "managementMode",
  ]);
  if (
    v.version !== 1 ||
    !["mock", "gateway"].includes(String(v.chatMode)) ||
    !["mock", "gateway"].includes(String(v.managementMode))
  )
    throw new AgentError("invalid_request");
  string(v.name, 60);
  string(v.revision, 64);
  const base = new URL(string(v.baseUrl, 2000));
  if (
    !["http:", "https:"].includes(base.protocol) ||
    base.origin !== v.baseUrl ||
    base.username ||
    base.password
  )
    throw new AgentError("invalid_request");
  for (const field of ["apiKey", "managementKey"])
    if (
      typeof v[field] !== "string" ||
      String(v[field]).length > 4000 ||
      /[\r\n\u0000]/.test(String(v[field]))
    )
      throw new AgentError("invalid_request");
  if (v.chatMode === "gateway" && !v.apiKey)
    throw new AgentError("invalid_request");
  return v as unknown as SavedConnection;
}
function privateDirectory(directory: string) {
  const stat = fs.lstatSync(/* turbopackIgnore: true */ directory);
  if (
    !stat.isDirectory() ||
    stat.isSymbolicLink() ||
    (stat.mode & 0o777) !== 0o700 ||
    (process.getuid && stat.uid !== process.getuid())
  )
    throw new AgentError("forbidden");
}
export function readProfile(filename: string): SharedProfile {
  privateDirectory(path.dirname(filename));
  const fd = fs.openSync(
    /* turbopackIgnore: true */ filename,
    fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW,
  );
  try {
    const st = fs.fstatSync(fd);
    if (
      !st.isFile() ||
      st.nlink !== 1 ||
      st.size > 24000 ||
      (st.mode & 0o777) !== 0o600 ||
      (process.getuid && st.uid !== process.getuid())
    )
      throw new AgentError("forbidden");
    const v = record(JSON.parse(fs.readFileSync(fd, "utf8")));
    exact(v, [
      "format",
      "id",
      "active",
      "connection",
      "contextCharacters",
      "maxOutputTokens",
    ]);
    id(v.id);
    if (
      v.format !== "omnidesk.gateway-profile/1" ||
      typeof v.active !== "boolean" ||
      !Number.isSafeInteger(v.contextCharacters) ||
      Number(v.contextCharacters) < 8000 ||
      Number(v.contextCharacters) > 64000 ||
      !Number.isSafeInteger(v.maxOutputTokens) ||
      Number(v.maxOutputTokens) < 128 ||
      Number(v.maxOutputTokens) > 4096
    )
      throw new AgentError("invalid_request");
    connection(v.connection);
    return v as unknown as SharedProfile;
  } finally {
    fs.closeSync(fd);
  }
}
export function writeProfile(filename: string, value: SharedProfile) {
  privateDirectory(path.dirname(filename));
  const temporary = filename + "." + randomUUID() + ".tmp";
  try {
    fs.writeFileSync(
      /* turbopackIgnore: true */ temporary,
      JSON.stringify(value),
      { mode: 0o600, flag: "wx" },
    );
    fs.renameSync(/* turbopackIgnore: true */ temporary, filename);
  } finally {
    fs.rmSync(/* turbopackIgnore: true */ temporary, { force: true });
  }
}
export function decodePointer(value: unknown): ProfilePointer {
  const v = record(value);
  exact(v, ["version", "profilePath", "profileId"]);
  if (
    v.version !== 2 ||
    typeof v.profilePath !== "string" ||
    !path.isAbsolute(v.profilePath) ||
    path.basename(v.profilePath) !== "gateway-profile.json"
  )
    throw new AgentError("invalid_request");
  id(v.profileId);
  return v as unknown as ProfilePointer;
}
export function readPointer(value: unknown) {
  const pointer = decodePointer(value),
    profile = readProfile(pointer.profilePath);
  if (profile.id !== pointer.profileId) throw new AgentError("conflict");
  return profile;
}
