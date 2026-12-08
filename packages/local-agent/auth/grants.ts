import {
  randomBytes,
  randomUUID,
  createHash,
  timingSafeEqual,
} from "node:crypto";
import { AgentError } from "@omnidesk/agent-protocol";
import type { Store } from "../storage/sqlite.js";
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const secret = () => randomBytes(32).toString("hex");
export interface Tokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  clientId: string;
}
export class Grants {
  private challenge:
    | { digest: string; expires: number; attempts: number; reserved: boolean }
    | undefined;
  private failures: number[] = [];
  constructor(
    private store: Store,
    private now: () => number,
    readonly origin: string,
    private confirm: () => Promise<boolean>,
  ) {}
  issue() {
    const code = secret();
    this.challenge = {
      digest: hash(code),
      expires: this.now() + 300000,
      attempts: 0,
      reserved: false,
    };
    return code;
  }
  async redeem(code: string, origin: string): Promise<Tokens> {
    this.failures = this.failures.filter((t) => this.now() - t < 60000);
    if (this.failures.length >= 5) throw new AgentError("forbidden");
    const c = this.challenge;
    this.failures.push(this.now());
    if (
      !c ||
      c.reserved ||
      c.expires <= this.now() ||
      c.attempts++ >= 5 ||
      origin !== this.origin ||
      !timingSafeEqual(
        Buffer.from(hash(code), "hex"),
        Buffer.from(c.digest, "hex"),
      )
    )
      throw new AgentError("forbidden");
    c.reserved = true;
    if (!(await this.confirm()) || c.expires <= this.now())
      throw new AgentError("forbidden");
    this.challenge = undefined;
    const clientId = randomUUID(),
      accessToken = secret(),
      refreshToken = secret(),
      expiresAt = this.now() + 900000;
    this.store.db
      .prepare("INSERT INTO grants VALUES (?,?,?,?,?,?,0)")
      .run(
        clientId,
        hash(accessToken),
        hash(refreshToken),
        expiresAt,
        this.now() + 8 * 3600000,
        this.now(),
      );
    return { clientId, accessToken, refreshToken, expiresAt };
  }
  authenticate(token: string) {
    const row = this.store.db
      .prepare("SELECT * FROM grants WHERE access=?")
      .get(hash(token));
    if (
      !row ||
      row.revoked ||
      Number(row.access_exp) <= this.now() ||
      Number(row.refresh_exp) <= this.now() ||
      this.now() - Number(row.last_use) > 1800000
    )
      throw new AgentError("unauthorized");
    this.store.db
      .prepare("UPDATE grants SET last_use=? WHERE client=?")
      .run(this.now(), String(row.client));
    return String(row.client);
  }
  refresh(token: string): Tokens {
    return this.store.transaction(() => {
      const digest = hash(token);
      const spent = this.store.db
        .prepare("SELECT client FROM spent WHERE hash=?")
        .get(digest);
      // Commit family revocation before reporting a replay; do not roll it back.
      if (spent)
        return {
          clientId: String(spent.client),
          accessToken: "",
          refreshToken: "",
          expiresAt: 0,
        };
      const row = this.store.db
        .prepare("SELECT * FROM grants WHERE refresh=?")
        .get(digest);
      if (
        !row ||
        row.revoked ||
        Number(row.refresh_exp) <= this.now() ||
        this.now() - Number(row.last_use) > 1800000
      )
        throw new AgentError("unauthorized");
      const accessToken = secret(),
        refreshToken = secret(),
        expiresAt = this.now() + 900000;
      this.store.db
        .prepare("INSERT INTO spent VALUES (?,?)")
        .run(digest, String(row.client));
      this.store.db
        .prepare(
          "UPDATE grants SET access=?,refresh=?,access_exp=?,last_use=? WHERE client=?",
        )
        .run(
          hash(accessToken),
          hash(refreshToken),
          expiresAt,
          this.now(),
          String(row.client),
        );
      return {
        clientId: String(row.client),
        accessToken,
        refreshToken,
        expiresAt,
      };
    });
  }
  revoke(client: string) {
    this.store.db
      .prepare("UPDATE grants SET revoked=1 WHERE client=?")
      .run(client);
  }
  revokeAll() {
    this.store.db.exec("UPDATE grants SET revoked=1");
  }
}
