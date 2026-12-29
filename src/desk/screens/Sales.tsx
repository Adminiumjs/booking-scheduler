/**
 * Sales: the gift cards, packs and membership payments money was taken for,
 * and giving money back of one. Shown to whoever may refund: the owner, and
 * whoever holds the right "Refunds".
 *
 * All of a sale that nothing was used of is given back by cancelling it, which
 * takes the card or the pack with it; a part leaves both as they are. What was
 * used in part cannot be given back here yet, and the sheet says what works.
 */
import { CreditCard, Gift, Info, Search, Ticket, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import type { PaymentPanel } from "../door.ts";
import { useData, useEnv, useRun } from "../env.tsx";
import { amountKeys, amountTyped, coinDigits, useFmt, type Fmt } from "../format.ts";
import { useDeskT, type DeskKey, type DeskT } from "../i18n/index.ts";
import { blockOf, findSales, packShare, saleOf, salesOf, wayOf, wholeOnly, type Sale, type SaleFilter, type SaleKind, type SaleRefund } from "../sales.ts";
import { closeSheet, openSheet, useDesk } from "../store.ts";
import { Chip, FieldError, Fig, type Tone } from "../ui.tsx";
import { num, same, text, type Id } from "../wire.ts";
import { providerName } from "./Members.tsx";
import { Frame } from "./Sheets.tsx";

/** Why money of a sale goes back, as its refund keeps it. */
export const SALE_WHY: { word: DeskKey; reason: string }[] = [
  { word: "sales.whyMistake", reason: "mistake" },
  { word: "refund.whyGoodwill", reason: "goodwill" },
  { word: "sales.whyTwice", reason: "twice" },
  { word: "refund.whyOther", reason: "other" },
];

const ICON: Record<SaleKind, ReactNode> = {
  card: <Gift size={18} aria-hidden="true" />,
  pack: <Ticket size={18} aria-hidden="true" />,
  period: <CreditCard size={18} aria-hidden="true" />,
};

const titleOf = (t: DeskT, fmt: Fmt, sale: Sale): string =>
  sale.kind === "card" ? t("sales.card", { amt: fmt.money(sale.total) }) : t(sale.kind === "pack" ? "sales.pack" : "sales.period", { name: sale.title ?? "" });

/** How a sale stands, in one chip. */
function chipOf(sale: Sale): { word: DeskKey; tone: Tone } {
  if (sale.owed) return { word: "sales.owed", tone: "warn" };
  if (sale.settling || sale.refunds.some((r) => r.look === "going")) return { word: "sales.going", tone: "info" };
  if (sale.held <= 0) return { word: "sales.back", tone: "neutral" };
  if (sale.state === "disputed") return { word: "sales.disputedChip", tone: "danger" };
  return sale.refunded > 0 ? { word: "sales.partly", tone: "info" } : { word: "sales.paid", tone: "pos" };
}

function refundWord(refund: SaleRefund): DeskKey {
  if (refund.look === "not-sent") return "sales.refundNot";
  if (refund.look === "going") return "sales.refundGoing";
  return refund.byHand ? "sales.refundHand" : "sales.refundDone";
}

export function SalesScreen() {
  const { door } = useEnv();
  const data = useData();
  const t = useDeskT();
  const fmt = useFmt();
  const filter = useDesk((s) => s.saleFilter);
  const [query, setQuery] = useState("");
  const [many, setMany] = useState(50);
  const sales = salesOf(data, door.now());
  const shown = findSales(sales, filter, query);
  const filters: { id: SaleFilter; word: DeskKey }[] = [
    { id: "all", word: "sales.all" },
    { id: "owed", word: "sales.owed" },
  ];
  return (
    <div className="lm-page">
      <div className="lm-page-head">
        <h1 className="lm-page-title">{t("nav.sales")}</h1>
        <label className="lm-search lm-members-search">
          <Search size={15} aria-hidden="true" />
          <input type="search" dir="auto" value={query} placeholder={t("sales.search")} aria-label={t("sales.search")} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      <div role="group" aria-label={t("nav.sales")} className="lm-chip-row">
        {filters.map((f) => (
          <button key={f.id} type="button" aria-pressed={filter === f.id} className={`lm-chip${filter === f.id ? " is-on" : ""}`} onClick={() => useDesk.setState({ saleFilter: f.id })}>
            {t(f.word)} <Fig>{fmt.number(findSales(sales, f.id, "").length)}</Fig>
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="lm-empty-box">
          <strong>{query.trim() !== "" ? t("sales.noMatch", { query: query.trim() }) : t(filter === "owed" ? "sales.noneOwed" : "sales.emptyTitle")}</strong>
          {query.trim() === "" && filter === "all" && <span>{t("sales.emptySub")}</span>}
        </div>
      ) : (
        <ul className="lm-card lm-sales">
          {shown.slice(0, many).map((sale) => (
            <SaleLine key={sale.key} sale={sale} />
          ))}
        </ul>
      )}
      {shown.length > many && (
        <button type="button" className="lm-btn lm-self-start" onClick={() => setMany(many + 50)}>
          {t("sales.more")}
        </button>
      )}
    </div>
  );
}

/** A day in the page's own letters: words, not a number to compare. */
const Day = ({ children }: { children: ReactNode }) => <bdi className="lm-sale-day">{children}</bdi>;

function SaleLine({ sale }: { sale: Sale }) {
  const t = useDeskT();
  const fmt = useFmt();
  const chip = chipOf(sale);
  const title = titleOf(t, fmt, sale);
  const who = sale.who ?? sale.email ?? t("common.noName");
  return (
    <li className="lm-sale">
      <span className="lm-sale-ico" aria-hidden="true">
        {ICON[sale.kind]}
      </span>
      <div className="lm-sale-what">
        <strong dir="auto">{title}</strong>
        <small>
          <bdi>{who}</bdi> · <Fig>{sale.code}</Fig>
          {sale.at !== null && <> · <Day>{fmt.day(sale.at)}</Day></>}
        </small>
        {sale.refunds.map((refund) => (
          <small key={refund.key} className={refund.look === "not-sent" ? "lm-sale-not" : undefined}>
            {t(refundWord(refund), { amt: fmt.money(refund.amount) })}
            {refund.at !== null && <> · <Day>{fmt.day(refund.at)}</Day></>}
          </small>
        ))}
      </div>
      <div className="lm-sale-end">
        <span className="lm-sale-sum">
          <Fig strong>{fmt.money(sale.total)}</Fig>
          <Chip tone={chip.tone}>{t(chip.word)}</Chip>
        </span>
        {sale.held > 0 && !sale.settling && (
          <button type="button" className={sale.owed ? "lm-btn lm-btn--primary" : "lm-btn"} aria-label={t("sales.refundOf", { what: title, name: who })} onClick={() => openSheet({ kind: "saleRefund", sale: sale.kind, id: sale.row.id })}>
            {t("refund.title")}
          </button>
        )}
      </div>
    </li>
  );
}

const Note = ({ icon, children }: { icon?: ReactNode; children: ReactNode }) => (
  <p className="lm-sheet-line">
    {icon ?? <Info size={15} aria-hidden="true" />}
    <span>{children}</span>
  </p>
);

/** What becomes of the card, the pack or the membership with this refund. */
function afterwards(t: DeskT, fmt: Fmt, sale: Sale, amount: number, to: string | null): string | null {
  // After an earlier part it is the rest that goes back, not all of it.
  const rest = sale.refunded > 0;
  const amt = fmt.money(amount);
  // A joining fee or an upgrade's difference: its money goes back, and the period it came with goes on.
  if (sale.kind === "period" && (sale.row["kind"] ?? "period") !== "period") return t("sales.staysMember");
  if (sale.kind === "period") return amount < sale.held ? t("sales.staysPeriod") : rest ? t("sales.restPeriod", { amt }) : t("ms.refund.ends");
  if (sale.state !== "paid") return t("sales.onlyMoney");
  if (sale.kind === "pack") return rest ? t("sales.restPack", { amt }) : t("sales.cancelsPack");
  const card = rest ? t("sales.restCard", { amt }) : t("sales.cancelsCard");
  return to === null ? card : `${card} ${t("sales.givenTo", { to })}`;
}

/** Money of a sale given back, in two steps. */
export function SaleRefundSheet({ kind, id }: { kind: SaleKind; id: Id }) {
  const { door } = useEnv();
  const data = useData();
  const t = useDeskT();
  const fmt = useFmt();
  const { busy, run } = useRun();
  const sale = saleOf(data, door.now(), kind, id);
  const [panel, setPanel] = useState<PaymentPanel | null | undefined>(undefined);
  const [step, setStep] = useState(1);
  const [typed, setTyped] = useState<string | null>(null);
  const [why, setWhy] = useState<number | null>(null);
  const [method, setMethod] = useState<"cash" | "card">("cash");
  const [errs, setErrs] = useState<{ amount?: boolean; why?: boolean }>({});
  const [failed, setFailed] = useState(0);
  const retry = useRef<{ what: string; key: string } | null>(null);
  const online = sale?.online === true;
  const paymentKey = sale?.payment?.id;
  useEffect(() => {
    if (!online) {
      setPanel(null);
      setMethod(sale?.payment?.["method"] === "card" ? "card" : "cash");
      return;
    }
    let live = true;
    void door.salePanel(kind === "period" ? "period" : "purchase", id).then((got) => live && setPanel(got), () => live && setPanel(null));
    return () => {
      live = false;
    };
  }, [door, kind, String(id), online, String(paymentKey), failed]);
  if (sale === undefined) return null;
  const name = sale.who ?? sale.email ?? t("common.noName");
  const asked = panel?.payments.find((p) => p.attemptId !== null && same(p.attemptId, sale.payment?.["payment_ref"]));
  // Adminium did not answer, or shows this person nothing of the payment: that says nothing of the money.
  const lost = online && panel !== undefined && asked === undefined;
  // What Adminium still lets go back of the payment: what the service or the bank gave back already is taken off.
  const max = online ? Math.min(sale.max, num(asked?.refundable) ?? 0) : sale.max;
  const whole = wholeOnly(sale);
  // All or nothing, and the payment service has less of it left than the sale says: not in one go.
  // Adminium says it can't go back now (its bank disputes it): said before anything is pressed, for the cancel would take the card all the same.
  const refused = online ? (asked?.refundRefusal ?? null) : null;
  const block = blockOf(sale) ?? (refused !== null ? (asked?.refundRefusalCode === "DISPUTED" ? "disputed" : "refused") : whole && online && asked !== undefined && max > 0 && max < sale.held ? "split" : null);
  const { currency } = door.facts();
  const field = typed ?? String(max);
  const amount = whole ? String(max) : (amountTyped(field, currency) ?? "");
  const share = packShare(sale, coinDigits(currency));
  const provider = providerName(text(sale.payment?.["provider"])) || t("refund.theService");
  const line = data.sales?.lines.find((l) => same(l["purchase_id"], sale.row.id));
  const given = kind === "card" ? text(line?.["to_name"]) : null;
  const to = given !== null && given.trim().toLowerCase() !== name.trim().toLowerCase() ? given : null;
  const ready = block === null && (!online || panel !== undefined) && max > 0;
  const next = () => {
    const n = Number(amount);
    const bad = { amount: !(n > 0 && n <= max), why: why === null };
    setErrs(bad);
    if (!bad.amount && !bad.why) setStep(2);
  };
  const send = () => {
    const way = wayOf(sale, Number(amount));
    const what = JSON.stringify({ payment: sale.payment!.id, held: sale.held, amount, why, method });
    if (retry.current?.what !== what) retry.current = { what, key: crypto.randomUUID().replace(/-/g, "") };
    const key = retry.current.key;
    void run(async (d) => {
      await d.refundSale({ cancel: way.cancels ? sale.row : null, payment: sale.payment!, studio: sale.studio, amount, sends: way.sends, reason: SALE_WHY[why!]!.reason, method, key });
      closeSheet();
      return t(way.sends === "by-hand" ? "toast.givenBack" : "toast.refundPending", { amt: fmt.money(amount), name });
    }).then((went) => {
      if (went) return;
      // Some of it may be noted already: the sale was read again, and the sum is typed anew for what is left now.
      setFailed((times) => times + 1);
      setTyped("");
      setStep(1);
    });
  };
  const after = ready ? afterwards(t, fmt, sale, Number(amount), to) : null;
  return (
    <Frame
      alert={step === 2}
      title={t("refund.title")}
      foot={
        !ready ? (
          <button type="button" className="lm-btn lm-btn--big" onClick={closeSheet}>
            {t("common.close")}
          </button>
        ) : step === 1 ? (
          <>
            <button type="button" className="lm-btn lm-btn--big" onClick={closeSheet}>
              {t("common.cancel")}
            </button>
            <button type="button" className="lm-btn lm-btn--primary lm-btn--big" onClick={next}>
              {t("refund.continue")}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="lm-btn lm-btn--big" onClick={() => setStep(1)}>
              {t("common.back")}
            </button>
            <button type="button" className="lm-btn lm-btn--danger lm-btn--big" disabled={busy} onClick={send}>
              {t(online ? "refund.go" : "sales.handGo", { amt: fmt.money(amount) })}
            </button>
          </>
        )
      }
    >
      <p className="lm-strong" dir="auto">{titleOf(t, fmt, sale)}</p>
      {block === "used" && sale.used !== null && (
        <>
          <p>{sale.used.kind === "card" ? t("sales.usedCard", { spent: fmt.money(sale.used.spent), total: fmt.money(sale.used.total) }) : t("sales.usedPack", { used: fmt.number(sale.used.used), uses: fmt.number(sale.used.uses) })}</p>
          {sale.used.kind === "card" && sale.used.left > 0 && <p>{t("sales.usedCardMost", { left: fmt.money(Math.min(sale.used.left, sale.held)) })}</p>}
          <Note>{sale.used.kind === "card" && sale.used.left <= 0 ? t("sales.usedAll") : t(sale.used.kind === "card" ? "sales.usedCardHow" : "sales.usedPackHow", { code: sale.code })}</Note>
        </>
      )}
      {sale.used?.kind === "pack" && block === "used" && share !== null && <p className="lm-sheet-line lm-sale-eg">{t("sales.usedPackSum", { paid: fmt.money(sale.held), used: fmt.number(sale.used.used), uses: fmt.number(sale.used.uses), sum: fmt.money(share) })}</p>}
      {block === "split" && (
        <>
          <p>{t("sales.split")}</p>
          <Note>{t("sales.splitHow", { code: sale.code })}</Note>
        </>
      )}
      {block === "settling" && <p>{t("sales.settling")}</p>}
      {block === "disputed" && <p>{t("sales.disputed")}</p>}
      {block === "refused" && <p>{asked?.refundRefusalCode === "FULLY_REFUNDED" ? t("sales.nothing") : t("sales.notNow")}</p>}
      {block === "nothing" && <p>{t("sales.nothing")}</p>}
      {block === null && lost && <p>{t("sales.lost")}</p>}
      {block === null && online && panel === undefined && <p className="lm-muted-sm">{t("common.loading")}</p>}
      {block === null && online && panel !== undefined && !lost && max <= 0 && <p>{t("sales.nothing")}</p>}
      {ready && step === 1 && (
        <>
          <p>{t(online ? "refund.lead" : "sales.leadHand", { name, amt: fmt.money(sale.payment!["amount"]), provider })}</p>
          {asked?.refundFailed != null && <Note icon={<TriangleAlert size={15} aria-hidden="true" />}>{t("sales.failed", { why: asked.refundFailed })}</Note>}
          {failed > 0 && sale.refunds.map((r) => <Note key={r.key}>{t(refundWord(r), { amt: fmt.money(r.amount) })}</Note>)}
          {whole && (
            <div className="lm-field">
              <span className="lm-label">{t("refund.amount")}</span>
              <strong className="lm-sale-whole"><Fig strong>{fmt.money(max)}</Fig></strong>
              <span className="lm-hint">{t(sale.kind === "card" ? "sales.wholeCard" : "sales.wholePack")}</span>
            </div>
          )}
          {!whole && <div className="lm-field">
            <label htmlFor="lm-sale-amount">{t("refund.amount")}</label>
            <input id="lm-sale-amount" inputMode="decimal" className="lm-input-mono" value={field} aria-invalid={errs.amount === true} aria-describedby={errs.amount ? "lm-sale-amount-err" : "lm-sale-amount-max"} onChange={(e) => { setTyped(amountKeys(e.target.value)); setErrs({}); }} />
            <span id="lm-sale-amount-max" className="lm-hint">{t("sales.max", { max: fmt.money(max) })}</span>
            {errs.amount && <FieldError id="lm-sale-amount-err">{t("sales.errAmount", { max: fmt.money(max) })}</FieldError>}
          </div>}
          {!online && (
            <div className="lm-field">
              <label htmlFor="lm-sale-how">{t("sales.how")}</label>
              <select id="lm-sale-how" value={method} onChange={(e) => setMethod(e.target.value === "card" ? "card" : "cash")}>
                <option value="cash">{t("sales.cash")}</option>
                <option value="card">{t("sales.cardReader")}</option>
              </select>
            </div>
          )}
          <div className="lm-field">
            <label htmlFor="lm-sale-why">{t("refund.reason")}</label>
            <select id="lm-sale-why" value={why ?? ""} aria-invalid={errs.why === true} aria-describedby={errs.why ? "lm-sale-why-err" : undefined} onChange={(e) => { setWhy(e.target.value === "" ? null : Number(e.target.value)); setErrs({}); }}>
              <option value="">{t("refund.chooseReason")}</option>
              {SALE_WHY.map((r, i) => (
                <option key={r.word} value={i}>
                  {t(r.word)}
                </option>
              ))}
            </select>
            {errs.why && <FieldError id="lm-sale-why-err">{t("refund.errReason")}</FieldError>}
          </div>
          {after !== null && Number(amount) > 0 && <Note>{after}</Note>}
        </>
      )}
      {ready && step === 2 && (
        <>
          <p className="lm-strong">{t(online ? "refund.sentence" : "sales.handSentence", { amt: fmt.money(amount), name, provider })}</p>
          {after !== null && <Note>{after}</Note>}
        </>
      )}
    </Frame>
  );
}
