import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { AgentError, PROTOCOL, id, record } from "@omnidesk/agent-protocol";
export function discoverRuntime(stateHome?: string) {
  try {
    const home =
      stateHome ??
      process.env.OMNIDESK_AGENT_HOME ??
      path.join(os.homedir(), ".omnidesk-agent");
    const directory = fs.lstatSync(/* turbopackIgnore: true */ home);
    if (
      directory.isSymbolicLink() ||
      (directory.mode & 0o777) !== 0o700 ||
      (process.getuid && directory.uid !== process.getuid())
    )
      throw new Error();
    const filename = path.join(home, "discovery.json");
    const info = fs.lstatSync(/* turbopackIgnore: true */ filename);
    if (
      !info.isFile() ||
      info.isSymbolicLink() ||
      info.size > 2000 ||
      (info.mode & 0o777) !== 0o600 ||
      (process.getuid && info.uid !== process.getuid())
    )
      throw new Error();
    const value = record(
      JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ filename, "utf8")),
    );
    if (
      value.protocol !== PROTOCOL ||
      !Number.isSafeInteger(value.port) ||
      Number(value.port) < 1 ||
      Number(value.port) > 65535
    )
      throw new Error();
    const keyPath = path.join(home, "channel.key");
    const keyInfo = fs.lstatSync(/* turbopackIgnore: true */ keyPath);
    if (
      !keyInfo.isFile() ||
      keyInfo.isSymbolicLink() ||
      (keyInfo.mode & 0o777) !== 0o600 ||
      (process.getuid && keyInfo.uid !== process.getuid())
    )
      throw new Error();
    const transportKey = fs.readFileSync(
      /* turbopackIgnore: true */ keyPath,
      "utf8",
    );
    if (!/^[a-f0-9]{64}$/.test(transportKey)) throw new Error();
    let appOrigin: string | undefined;
    if (value.origin !== undefined) {
      const origin = new URL(String(value.origin));
      if (
        origin.protocol !== "http:" ||
        !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname) ||
        origin.origin !== value.origin
      )
        throw new Error();
      appOrigin = origin.origin;
    }
    return {
      appOrigin,
      transportKey,
      runtimeId: id(value.runtimeId),
      url: `http://127.0.0.1:${value.port}`,
    };
  } catch {
    throw new AgentError("unavailable");
  }
}
