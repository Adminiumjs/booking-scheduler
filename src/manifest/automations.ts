/**
 * The studio's rules.
 *
 * A SPECIALIST IS TOLD of a new booking of theirs
 * (e-mail 14). It goes to the person's Adminium sign-in, so someone with none
 * is told nothing and gets the private feed instead (MOD-17, FIL-11).
 *
 * Two triggers, because a booking that takes money is made `paying` or `offered`
 * and becomes `booked` later. The rule stamps the row, so an undo back to
 * `booked` (from Arrived or No-show) does not announce it a second time.
 *
 * SOMEBODY WHO DELETED THEIR DETAILS leaves nothing booked (cQ29): their visits
 * ahead are cancelled, an offer they hold is let go, and they leave the waiting
 * list. Here and not on the page, because only the delete itself says whether it
 * was made: a page that cancels first loses the visits of a delete Adminium then
 * refuses, and after it there is no session left to cancel with. Every five
 * minutes, on the rows whose name is empty: every door and the desk ask for one,
 * so it is empty only once the person is erased. The step before the write asks
 * whether that person deleted their details themselves (`left_at`): what somebody
 * the studio erased still has booked is the studio's to cancel, as before.
 *
 * A DONE VISIT COUNTS FOR POINTS also when it was booked before the studio
 * switched points on: a booking is made weeks ahead, and keeps what the
 * program's row said that day (`points_on`). Whoever marks it done, the
 * specialist too, the rule writes what the row says now (`points_later`).
 */
import { STAFF_TEMPLATE } from "./emails.ts";
import { l } from "./labels.ts";

const node = (id: string, kind: string, title: string, more: Record<string, unknown> = {}) => ({ id, kind, title: l(title), ...more });
const TELL = { kind: "email", templateKey: STAFF_TEMPLATE, to: { kind: "staff", column: "team_id.user_id" }, vars: { service_name: "{{service_id.name}}" } };
const NOT_TOLD = [
  { left: { field: "state" }, op: "is", right: "booked" },
  { left: { field: "specialist_told_at" }, op: "is_empty" },
];

const graph = (title: string) => ({
  version: 1,
  nodes: [
    node("t", "trigger", title),
    node("stamp", "action", "Note that they were told", { action: { kind: "record.update", values: { specialist_told_at: { now: true } } } }),
    node("tell", "action", "Tell the specialist", { action: TELL }),
  ],
});

/** The person the row belongs to deleted their own details. */
const LEFT_THEMSELVES = {
  left: { count: { table: "customers", matchColumn: "id", equalsField: "customer_id", where: { left: { field: "left_at" }, op: "not_empty" } } },
  op: "is",
  right: 1,
};
const NAMELESS = [
  { left: { field: "name" }, op: "is_empty" },
  { left: { field: "customer_id" }, op: "not_empty" },
];
/** Still ahead: a visit that has begun is the desk's to close. */
const AHEAD = { left: { field: "starts_at" }, op: "within_next", right: { amount: 3650, unit: "days" } };

/** What becomes of the rows of one state once their person deleted their details. */
const afterForget = (key: string, name: string, description: string, table: string, state: string, step: string, values: Record<string, string>, more: unknown[] = []) => ({
  key,
  name: l(name),
  description: l(description),
  enabled: true,
  trigger: { kind: "schedule", schedule: { kind: "interval", everyMinutes: "5" }, forEach: { table, where: [{ left: { field: "state" }, op: "is", right: state }, ...NAMELESS, ...more], once: true } },
  graph: {
    version: 1,
    nodes: [
      node("t", "trigger", "Every five minutes"),
      node("left", "condition", "They deleted their details", { condition: LEFT_THEMSELVES }),
      node("write", "action", step, { action: { kind: "record.update", values } }),
    ],
  },
});

export const AUTOMATIONS = [
  {
    key: "new-booking-told",
    name: l("A booking is made: its specialist is told"),
    description: l("E-mails the person the booking is with, at their Adminium sign-in. It names no guest and no price."),
    enabled: true,
    trigger: { kind: "record", event: "created", table: "bookings", when: NOT_TOLD },
    graph: graph("A booking is made"),
  },
  {
    key: "paid-booking-told",
    name: l("A booking is paid: its specialist is told"),
    description: l("The same e-mail for a booking that waited for its payment or was offered, once it is booked."),
    enabled: true,
    trigger: { kind: "record", event: "updated", table: "bookings", changedColumn: "state", when: NOT_TOLD },
    graph: graph("A booking is paid"),
  },
  {
    key: "done-visit-points",
    name: l("A visit is done: it counts for points"),
    description: l("A visit booked before you switched points on brings them too, once it is done. Without a points program it does nothing."),
    enabled: true,
    trigger: {
      kind: "record",
      event: "updated",
      table: "bookings",
      changedColumn: "state",
      when: [
        { left: { field: "state" }, op: "is", right: "done" },
        { left: { field: "points_on" }, op: "is_empty" },
        { left: { field: "points_later" }, op: "is_empty" },
      ],
    },
    graph: {
      version: 1,
      nodes: [node("t", "trigger", "A visit is done"), node("write", "action", "Count it as the program stands now", { action: { kind: "record.update", values: { points_later: { setting: { table: "points_rules", column: "points_on" } } } } })],
    },
  },
  afterForget(
    "deleted-details-visits",
    "Details deleted: the visits ahead are cancelled",
    "Within five minutes of a customer deleting their details, their visits ahead are cancelled as if they had cancelled them. Switched off, those visits stay booked.",
    "bookings",
    "booked",
    "Cancel the visit",
    { state: "cancelled", cancelled_by: "customer" },
    [AHEAD],
  ),
  afterForget(
    "deleted-details-offers",
    "Details deleted: an open offer is let go",
    "The time held for a customer who deleted their details is free again.",
    "bookings",
    "offered",
    "Let the offer go",
    { state: "lapsed", lapsed_by: "guest" },
  ),
  afterForget(
    "deleted-details-waiting-list",
    "Details deleted: they leave the waiting list",
    "A customer who deleted their details is no longer offered a time.",
    "waitlist",
    "waiting",
    "Close the entry",
    { state: "closed" },
  ),
];
