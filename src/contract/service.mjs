/**
 * A PAYMENT SERVICE FOR THE CONTRACT, beside a running Adminium.
 *
 * No service stands behind a contract's server, and what it does of itself is a rehearsal, whose refunds never reach the
 * app's tables. So this small program runs Adminium's OWN code for a live payment (`apps/server/dist/payments`) on the
 * same two databases, with a pretend service behind it: it marks a payment as taken online as Adminium marks it, refunds
 * it as the owner's refund does, and hears of refunds made at the service and of lost disputes.
 *
 * It reads one JSON object from its input (`{ dsn, connection, meta, steps }`) and answers with one. Tests only.
 */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const repo = process.env.ADMINIUM_REPO;
const load = (...path) => import(pathToFileURL(join(repo, ...path)).href);
const server = (...path) => load("apps", "server", "dist", ...path);
const Database = createRequire(join(repo, "apps", "server", "package.json"))("better-sqlite3");

const input = JSON.parse(readFileSync(0, "utf8"));
const [{ createSqliteMetaDb, paymentAttemptsRepo, refundsRepo }, { AdapterRegistry }, { registerAdapters }, { ConnectionManager }, { createPayableSources }, { createWriteService }, { writeStores }, { askAppRefund }, { refundEvent, disputeEvent, settleRefund }, { normalizeWriteValue }] = await Promise.all([
  load("packages", "meta", "dist", "index.js"),
  load("packages", "engine", "dist", "adapter.js"),
  server("connections", "register-adapters.js"),
  server("connections", "manager.js"),
  server("payments", "payables.js"),
  server("crud", "write-service.js"),
  server("crud", "write-stores.js"),
  server("payments", "app-refunds.js"),
  server("payments", "refunds.js"),
  server("crud", "write-values.js"),
]);

const meta = createSqliteMetaDb({ database: new Database(input.meta, { timeout: 30_000 }) });
const registry = new AdapterRegistry();
await registerAdapters(registry);
// The server keeps the address under a secret of its own: it is handed in.
const manager = new ConnectionManager({ meta, crypto: { encrypt: (value) => value, decrypt: () => input.dsn }, registry, metaDsn: null, blockLoopback: false });
const sources = createPayableSources({ meta, manager });
const writes = createWriteService(writeStores(meta));
const attempts = paymentAttemptsRepo(meta);

const asked = new Map();
const answer = (ref) => ({ ok: true, ref, currency: "USD", failureMessage: null, ...asked.get(ref) });
const service = {
  refund: async ({ paymentRef, amount }) => {
    const ref = `re_${randomUUID()}`;
    asked.set(ref, { paymentRef, amount, status: input.answers ?? "succeeded" });
    return answer(ref);
  },
  refundStatus: async (ref) => answer(ref),
};
const warned = [];
/** Offers runs in the server alone, so a refunded sale's own state (its pack taken back) stays as it was. The money is written all the same. */
const STATE_ONLY = /status rule did not apply The add-on this depends on cannot be asked/;
const warn = (fields, message) => {
  const said = `${message} ${String(fields?.err?.message ?? "")}`;
  if (!STATE_ONLY.test(said)) warned.push(said);
};
const deps = {
  meta,
  sources,
  providerFor: async () => ({ ok: true, provider: service, refunder: service }),
  enqueue: async () => undefined,
  log: { warn, info: () => undefined, error: warn },
};

/** As Adminium writes a payment: nobody's request, and past the guard that keeps everybody else out. */
const PAYMENT = { origin: "payment", hops: 0, actor: { kind: "system", id: null, label: "Online payment" }, request: null };
const tableOf = async (ref) => {
  for (const id of [`main.${ref}`, `public.${ref}`, `${input.database}.${ref}`]) {
    const found = await sources.table(input.connection, id).catch(() => null);
    if (found !== null) return found;
  }
  throw new Error(`no table ${ref}`);
};
const prepared = (found, values) => Object.fromEntries(Object.entries(values).map(([column, value]) => [column, normalizeWriteValue(found.table.columns.get(column), value)]));
const payments = await tableOf("bookings_payments");
const refunds = await tableOf("bookings_purchase_refunds");
const attemptOf = async (payment) => {
  const row = await sources.readRow(input.connection, payments.table.id, String(payment));
  return attempts.byId(String(row.payment_ref));
};

const STEPS = {
  /** Taken online: the attempt a service charged, and the payment marked with it. */
  async take({ payment, table, record }) {
    const of = await tableOf(table);
    const made = await attempts.create({ provider: "fakepay", mode: "live", accountId: "acct", payable: { kind: "profile", connectionId: input.connection, tableName: of.table.id, rowKey: String(record) }, payableLabel: `P-${String(payment)}`, amount: "50.00", currency: "USD", linkId: null, nonce: randomUUID().replaceAll("-", ""), payerKey: null, idempotencyKey: `ik_${randomUUID()}` });
    await attempts.move(made.id, "open", { providerRef: `cs_${made.id}` });
    await attempts.move(made.id, "succeeded", { takenAmount: "50.00", takenCurrency: "USD", paymentRef: `pi_${made.id}`, paidWith: { method: "card", label: "Visa", delayed: false } });
    await attempts.move(made.id, "recording", {});
    await writes.update({ target: payments.target, pk: { id: payment }, values: prepared(payments, { method: "online", payment_ref: made.id, provider: "fakepay", currency: "USD" }), context: PAYMENT, announce: async () => undefined });
    await attempts.move(made.id, "recorded", { recordedKey: `row:${payments.table.id}:${String(payment)}`, recordedAt: Date.now() });
  },
  /** Refunded in Adminium: its row, sent to the service and stamped. */
  async here({ payment, amount }) {
    const row = await writes.create({ target: refunds.target, values: prepared(refunds, { payment_id: payment, amount }), context: PAYMENT, announce: async () => undefined });
    await askAppRefund(deps, { connectionId: input.connection, table: refunds.table.id, rowKey: String(row.id) });
  },
  /** A refund row somebody wrote: asked of the service as the server's own job does (once, whoever comes first), and stamped. */
  async send({ payment, refund }) {
    const row = { connectionId: input.connection, table: refunds.table.id, rowKey: String(refund) };
    await askAppRefund(deps, row);
    // Asked by the server already, while no service was there: asked again now that one is.
    for (const one of await refundsRepo(meta).forAttempt((await attemptOf(payment)).id)) if (one.state === "requested") await settleRefund(deps, one.id);
    await askAppRefund(deps, row);
  },
  /** Refunded on the service's own pages: Adminium hears of it. */
  async there({ payment, amount }) {
    const ref = `re_${randomUUID()}`;
    asked.set(ref, { paymentRef: (await attemptOf(payment)).paymentRef, amount, status: "succeeded" });
    await refundEvent(deps, { provider: "fakepay", mode: "live", refundRef: ref });
  },
  /** The customer's bank asks for it back: nothing is decided yet. */
  async disputed({ payment, amount }) {
    const attempt = await attemptOf(payment);
    await disputeEvent(deps, attempt, { type: "charge.dispute.created", occurredAt: Date.now(), dispute: { ref: `dp_${attempt.id}`, status: "open", outcome: null, closed: false, amount, currency: "USD" } });
  },
  /** Taken back by the customer's bank. */
  async lost({ payment, amount }) {
    const attempt = await attemptOf(payment);
    await disputeEvent(deps, attempt, { type: "charge.dispute.closed", occurredAt: Date.now(), dispute: { ref: `dp_${attempt.id}`, status: "lost", outcome: "lost", closed: true, amount, currency: "USD" } });
  },
};

for (const step of input.steps) await STEPS[step.do](step);
await manager.disposeAll();
await meta.db.destroy();
process.stdout.write(JSON.stringify({ done: input.steps.length, warned }));
