/**
 * The add-ons Lumen works better with. It needs none: booking, the desk and
 * paying a deposit all run on Adminium alone. Without one, its feature is off
 * and the rest of the studio works as before.
 *
 * The two calendar add-ons are the ones a person's own calendar connects
 * through. They and Google reviews come in the same release round as this app.
 *
 * Memberships are charged by a payment add-on that bills subscriptions (card
 * payments or PayPal), and give their credits and member prices through
 * Offers: without Offers a membership still runs, with no credits and no
 * member price.
 *
 * Points are Offers' too: one member and one balance for every app on the
 * server. A done visit brings them, a reward comes off the next booking.
 */
import { l } from "./labels.ts";

/** The add-ons release that first carries the calendars and Google reviews. */
export const ADD_ONS_RANGE = "^1.0.34";
/** Offers & gift cards from the release that keeps points, their rewards and what a customer does with them on their own page. */
export const OFFERS_RANGE = "^1.0.58";
export const CALENDAR_ADD_ONS = ["calendar-google", "calendar-microsoft"];

export const ADD_ONS = {
  suggests: [
    { key: "forms", range: ADD_ONS_RANGE, checked: true, reason: l("Take reviews from customers after their visit.") },
    { key: "offers", range: OFFERS_RANGE, checked: true, reason: l("Sell gift cards and packs of visits, take them at booking, and let customers collect points.") },
    { key: "holiday-calendars", range: ADD_ONS_RANGE, reason: l("Bring public holidays in as closures.") },
    { key: "calendar-google", range: ADD_ONS_RANGE, reason: l("Connect each person's Google Calendar: bookings go out, busy times come in.") },
    { key: "calendar-microsoft", range: ADD_ONS_RANGE, reason: l("Connect each person's Outlook Calendar: bookings go out, busy times come in.") },
    { key: "google-reviews", range: ADD_ONS_RANGE, reason: l("Show your Google reviews on the booking page when a visitor asks.") },
    { key: "payments-stripe", range: ADD_ONS_RANGE, reason: l("Sell memberships paid by card, renewed every period.") },
    { key: "payments-paypal", range: ADD_ONS_RANGE, reason: l("Sell memberships paid through PayPal, renewed every period.") },
  ],
  features: [
    { id: "reviews", label: l("Customer reviews"), requires: ["forms"] },
    { id: "offers", label: l("Gift cards and packs"), requires: ["offers"] },
    { id: "memberships", label: l("Membership credits and member prices"), requires: ["offers"] },
    // Points a done visit brings, kept by Offers & gift cards for every app on the server.
    { id: "points", label: l("Points"), requires: ["offers"] },
  ],
};
