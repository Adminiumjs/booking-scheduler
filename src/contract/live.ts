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

export type LiveStep = { do: "take" | "here" | "send" | "there" | "disputed" | "lost"; payment: unknown } & Row;

/** Runs steps on the stand booted at `port` under `name`; `answers` is what the service says to a refund. */
export function liveSteps(stand: Stand, engine: Engine, port: number, name: string, steps: LiveStep[], answers = "succeeded"): void {
  const database = dbName(name, engine);
  let dsn = `sqlite:${join(tmpdir(), `${database}-${String(port)}.db`)}`;
  if (engine !== "sqlite") {
    const url = new URL(engine === "postgres" ? process.env["TEST_POSTGRES_URL"]! : process.env["TEST_MYSQL_URL"]!);
    url.pathname = `/${database}`;
    dsn = url.toString();
  }
  const dir = readFileSync(join(tmpdir(), `adminium-e2e-datadir-${String(port)}.txt`), "utf8").trim();
  const meta = readdirSync(dir).filter((file) => file.endsWith(".db")).map((file) => join(dir, file))[0]!;
  const said = execFileSync(process.execPath, [SERVICE], { input: JSON.stringify({ dsn, database, connection: stand.connectionId, meta, answers, steps }), encoding: "utf8", timeout: 120_000 });
  expect(JSON.parse(said), said).toEqual({ done: steps.length, warned: [] });
}
