/**
 * Live payments beside a contract's server: Adminium's own code for them (`service.mjs`), on the server's two databases,
 * with a pretend payment service behind it that answers as the test says.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { expect } from "vitest";

import type { Engine } from "./harness.ts";
import { dbName, type Row, type Stand } from "./stand.ts";

const SERVICE = fileURLToPath(new URL("./service.mjs", import.meta.url));
const CLOCK = new URL("./clock.mjs", import.meta.url).href;

/** `member` and `period` are a member and what they owe, as Adminium writes them; every other step is about a payment. */
export type LiveStep = ({ do: "take" | "here" | "back" | "send" | "settle" | "there" | "disputed" | "lost"; payment: unknown } | { do: "period"; membership: unknown } | { do: "member"; customer: unknown }) & Row;

/**
 * Runs steps on the stand booted at `port` under `name`, on the server's clock; `answers` is what the service says to a
 * refund. The rows the steps made, one for each step (null where it made none).
 */
export function liveSteps(stand: Stand, engine: Engine, port: number, name: string, steps: LiveStep[], answers = "succeeded"): unknown[] {
  const database = dbName(name, engine);
  let dsn = `sqlite:${join(tmpdir(), `${database}-${String(port)}.db`)}`;
  if (engine !== "sqlite") {
    const url = new URL(engine === "postgres" ? process.env["TEST_POSTGRES_URL"]! : process.env["TEST_MYSQL_URL"]!);
    url.pathname = `/${database}`;
    dsn = url.toString();
  }
  const dir = readFileSync(join(tmpdir(), `adminium-e2e-datadir-${String(port)}.txt`), "utf8").trim();
  const meta = readdirSync(dir).filter((file) => file.endsWith(".db")).map((file) => join(dir, file))[0]!;
  const said = execFileSync(process.execPath, [SERVICE], { input: JSON.stringify({ dsn, database, connection: stand.connectionId, meta, answers, steps }), encoding: "utf8", timeout: 120_000, env: { ...process.env, CONTRACT_NOW: String(stand.server.now()), CONTRACT_CLOCK_FILE: "", NODE_OPTIONS: `--import=${CLOCK}` } });
  const { made, ...rest } = JSON.parse(said) as { made: unknown[]; done: number; warned: string[] };
  expect(rest, said).toEqual({ done: steps.length, warned: [] });
  return made;
}
