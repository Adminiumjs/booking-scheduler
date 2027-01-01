/**
 * What of this app goes to the business's books, a day at a time, where the
 * owner connects them in Adminium: which rows are sales, what of them is a
 * gift card, a pack or a membership, and how the money came. Adminium reads
 * these columns, adds up the day and proves it against the rows; nothing
 * leaves before the owner says so.
 *
 *   bookings     a visit marked done, on that moment, at its price after
 *                codes, packs and member prices. A deposit is open money until
 *                then. Cancelled or missed: what was paid and not given back
 *                stays with the studio as income. A gift card's part goes back
 *                to the card by itself on a free cancel (`gives_back`). Many
 *                studios take the rest at the counter and never enter it, so
 *                the owner is asked whether every payment is entered here.
 *   purchases    gift cards and packs, on the moment they were paid. A card
 *                sold is owed to whoever holds it; a pack is income. A
 *                cancelled sale stays one, and its refund takes it back: money
 *                that was not sent back yet is still owed to the buyer.
 *   memberships  each paid period, difference and joining fee, on the day of
 *                the payment that filled it.
 *
 * Money given back counts once, each on its own day:
 *   by the payment service, as Adminium heard it (a refund from the app, on
 *   the service's own page, or taken by the customer's bank);
 *   by hand, as a payment row of the kind "given back";
 *   of a sale or a period, as a row of its refunds, by the way it was handed
 *   back (`given_as`), and where that is empty by the way it was paid.
 * `returned` and `went_elsewhere` are what a payment says went back in all,
 * and beside those rows: what no row and no message explains is not lost.
 *
 * Tax is inside every price. A visit goes at its service's own rate
 * (`services.tax_rate`), each rate a line of its own. A service with none, and
 * packs and memberships, go at the rate the owner matches their line with:
 * their rate is empty and no tax stands beside it. All three say so
 * (`ownRate`), or Adminium would ask whether everything sold here has one
 * rate, stop at a "no", and ask again at each new rate.
 */
const GIVEN_BACK = { column: "kind", in: ["given_back"] };

export const BOOKS = {
  takings: [
    {
      id: "bookings",
      table: "bookings",
      number: "code",
      sold: { when: { column: "state", in: ["done"] }, at: "done_at" },
      kept: ["cancelled", "no_show"],
      none: ["offered", "paying", "booked", "arrived", "lapsed"],
      unentered: "ask",
      total: "books_total",
      ownRate: true,
      parts: [{ as: "sales", net: "books_net", tax: "books_tax", rate: "tax_rate" }],
      money: { less: ["returned"], minus: GIVEN_BACK, undone: { method: ["gift_card"], when: { column: "gives_back", in: [1] } } },
      paid: { column: "paid", refunds: "taken-off" },
    },
    {
      id: "purchases",
      table: "purchases",
      number: "code",
      sold: { when: { column: "state", in: ["paid", "cancelled"] }, at: "paid_at" },
      none: ["paying", "lapsed"],
      total: "total",
      parts: [
        { as: "cards", amount: "cards_sold" },
        { as: "packs", net: "packs_sold", tax: "books_tax", rate: "books_rate" },
      ],
      ownRate: true,
      money: { less: ["went_elsewhere"], minus: GIVEN_BACK },
      paid: { column: "paid", refunds: "taken-off" },
      refunds: { at: "made_at", way: "given_as", done: "refund_done_at" },
    },
    {
      id: "memberships",
      table: "membership_periods",
      number: "code",
      sold: { when: { column: "state", in: ["paid", "disputed", "refunded"] }, at: "paid" },
      none: ["due", "void"],
      total: "amount",
      ownRate: true,
      parts: [{ as: "memberships", net: "amount", tax: "books_tax", rate: "books_rate" }],
      money: { less: ["went_elsewhere"], minus: GIVEN_BACK },
      refunds: { at: "made_at", way: "given_as", done: "refund_done_at" },
    },
  ],
};
