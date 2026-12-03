# Changelog

## 0.2.3

Two fixes to the booking page. It needs **Adminium 0.3.83 or later**, as 0.2.2 did, and asks nothing more of it. Every
booking, client and sale is kept as it was, and there is nothing to do after updating.

- **The menu on a phone works again.** It opened, but nothing in it could be pressed or reached with the keyboard,
  so on a narrow screen a guest could not get to the menu's pages from it. Now its links and its close button work,
  the focus moves into it as it opens, and its dimmed backdrop covers the whole page.
- **The website's demo ticks the early-start box** when it shows another guest taking your time, so it shows the
  answer that the time has gone, and not the note asking for the tick.

## 0.2.2

Bookings 0.2.2 brings the legal duties of selling bookings, gift cards and packs online to consumers in the EU into
the app. It needs **Adminium 0.3.83 or later**: that release opens the legal pages and "Cancel a contract" on every
customer page, a closed or members-only one too, with no sign-in. Update Adminium first. If one server holds several
copies of Bookings, update every copy back to back. When you update, Adminium asks you to allow the booking page to
show visitors a little more: your legal pages, which services are leisure, and on a customer's own bookings whether
the early-start tick was asked for and given, and when they last bought a pack. Allow it, or the update stops. Every booking, client
and sale is kept as it was. This is not
legal advice: have the wording read by someone who knows your country's law.

**What you should do after updating**

1. **Mark your leisure services honestly.** In **Services**, each service has a new switch, **Leisure on a set date
   (no right of withdrawal)**, off for every service. Turn it on only where it is true: a class, a tour, a court on a
   set date. A haircut, a treatment or a massage most likely is not leisure. While it is off, a customer may withdraw
   within 14 days of booking, and a deposit you kept for a late cancel inside those days is likely owed back. Marking
   a service as leisure is how your late-cancellation rule keeps applying, and only where the law allows it.
2. **Write your legal pages** in **Settings → Legal pages**: your legal notice (who runs the studio and how to reach
   it), your withdrawal information, and if you have them your own privacy notice and terms. Today reminds you while
   the legal notice or the withdrawal information is empty. Bookings still go through. Until you write your own
   privacy notice and terms, the booking page keeps showing the app's own short ones.
3. **Check "Cancellations to check" on Today** now and then. Nothing is refunded by itself.

**What your customers now see**

- **The order buttons say that the customer pays:** "Book and pay" ("Zahlungspflichtig buchen") for a booking,
  paid online, by deposit or at the studio; "Buy and pay" ("Zahlungspflichtig bestellen") for a gift card or a pack;
  a plain "Book" ("Buchen") for a visit paid from a pack. The button never carries the amount; the total is shown
  above it. The words are the same in every language and cannot be changed.
- **The early-start tick.** For a visit less than 14 days away, of a service not marked leisure, the customer ticks
  "I ask you to start before my 14-day withdrawal period ends…" to book that time, or to take a waiting-list offer
  for it. Adminium decides when it is needed and refuses the booking without it. The tick and the moment it was
  given are kept on the booking. A visit paid from a pack bought less than 14 days before it asks for the tick on the
  booking page too. Moving a booking later does not ask again.
- **A legal band on every page**, after the footer: Legal notice, Terms, Privacy, Withdrawal information, and
  **Cancel a contract**. In a booking frame on your own website the same links sit in the frame's foot and open in a
  new tab.
- **Cancel a contract** in two steps, with no account and no lookup: the customer types their name, the booking or
  order number, the whole or a part, and an e-mail; they check it and confirm. They get the same answer whatever they
  typed, and a receipt by e-mail at once. You see it on Today, linked to the booking where the number matches.
- **The cancellation policy page** says that the legal right of withdrawal is not affected, and names the services
  you marked as leisure.
- **Confirmations.** The booking confirmation now carries your terms, the cancellation policy with that line, and
  either the withdrawal information with the EU model withdrawal form, or for a leisure booking the line "No right of
  withdrawal: a booking for a set date"; and the early-start request when it was ticked. A pack or a gift card bought
  now gets its own confirmation with its reference, the policy and the withdrawal information. Gift card amounts carry
  no VAT words.

**For the desk**

- **Today** lists every "Cancel a contract" not yet checked, with what was typed and the booking it seems to be about,
  and a **Mark checked** button. A deposit kept for a late cancel inside 14 days of booking, for a service not marked
  leisure, booked online, shows as **Deposit likely owed back**, with **Refund** opening the usual refund, which asks
  first. It stays on Today until the money is given back.
- **Services** shows "14 days" or "No withdrawal" beside each service.

**If you edited the confirmation e-mails** in Adminium, the legal blocks are part of the app's templates: an edited
template that drops them no longer carries them. Open each edited template once and keep its legal blocks, or go back
to the app's.
