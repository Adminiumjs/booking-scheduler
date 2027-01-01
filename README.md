# Booking Scheduler

Online booking for a studio of specialists, installed into
[Adminium](https://adminium.dev). Guests pick a service, a person and an open
time, and look after their own booking. The studio runs the day from a desk
inside Adminium. Your own database holds the bookings, and Adminium applies the
booking rules when a booking is saved, so a page cannot book a time that is
taken.

The demo is dressed as **Lumen Studio**, a fictional studio with six
specialists and twelve services across hair, spa, nails and movement.

**Live demo → [adminium.dev/demo/booking-scheduler](https://adminium.dev/demo/booking-scheduler)**

## What it needs

- Adminium **0.4.33** or later, on SQLite, Postgres or MySQL.
- A working mail setup in Adminium, for the confirmations and reminders.
- For text messages, which are optional: the studio's own Twilio or Telnyx
  account, connected in Adminium under **Studio → Texts**. Without one,
  everything else works and no text is sent.
- Nothing else. Eight add-ons are offered at install, and booking, the desk and
  the mails all work with none of them:

| Add-on | Offered | What it adds | Without it |
|---|---|---|---|
| **Forms & surveys** | ticked | Reviews after a visit, which the studio can publish, hide and answer. | No review requests and no reviews page. |
| **Offers & gift cards** | ticked | Gift cards and packs of visits, sold online and used at booking; member prices; points and rewards. | No gift card or pack pages, no code box and no points. |
| **Holiday calendars** | unticked | Public holidays as closures. | Closures are entered by hand. |
| **Google Calendar** | unticked | Each person connects their calendar: bookings go out, busy times come in. | The person's private calendar feed still works. |
| **Outlook Calendar** | unticked | The same, for Microsoft accounts. | The same. |
| **Card payments** | unticked | Memberships paid by card through Stripe, renewed each period. | Memberships by pay link or free trial only. |
| **Wallet payments** | unticked | Memberships paid through PayPal, renewed each period. | The same. |
| **Google reviews** | unticked | Up to five of the studio's Google reviews, loaded in the visitor's browser only when they ask. Adminium neither fetches nor stores them. | Only the studio's "Review us on Google" link, if it has set one. |

To take deposits online, connect a payment provider in Adminium. Without one,
every service is paid at the studio. The money goes through the studio's own
provider account.

## What it does

**For guests**, at the studio's own booking page:

- Browse services, the team, reviews, opening hours and how to find the studio.
- Book a service with a chosen person or with "Anyone", at a time that is
  really open.
- Pay a deposit or the full price where the service asks for one.
- Find a booking by its code and e-mail, then move or cancel it.
- Join a waiting list for a day that is full.
- Sign in with a code sent by e-mail to see their visits, leave a review, turn
  review requests off, or delete their details.
- Book from the studio's own website, through an embedded page, a button or a
  floating button.
- Join a membership plan, or start a free trial, and see their membership:
  renewals, the classes left, payments, and upgrade, change, cancel or withdraw.
  Members-only services are booked by members.
- Collect points for their visits and swap them for a reward, where the studio
  has points on.

**For the studio**, in the Bookings section of Adminium:

- **Today:** the day's visits and what needs attention.
- **Calendar:** each person's day, with moves that follow the booking rules.
- **Clients, Services and Team:** the people, the menu, each person's services
  and hours, their time off and their calendar connection.
- **Waiting list:** offer a time that opens up to someone waiting.
- **Reviews:** publish, hide and answer them, and choose how new ones go out:
  checked first, published at once with the flagged ones held, or published at
  once with no filter. A held review says what the filter found. The Super
  Admin and the Admin can delete one for good, with a reason from a fixed list.
- **Settings:** the studio's details, booking rules, payments, review requests,
  the website snippet and the e-mails.
- **Members:** each membership with its periods; pause, cancel, change or
  upgrade a plan, take a desk payment, refund a period, end a trial early.
- **Sales:** the gift cards, packs and membership payments money was taken for,
  and giving the money of one back.
- **Overview:** the studio's numbers, for the owner.

**Four roles** come with it: owner, front desk and specialist, and "Refunds",
which the owner gives beside another to whoever may refund a sale. Each is limited
by Adminium on the server, including what it can read of a guest's details.

**Thirty e-mails** go out from the app's outbox. Twenty-nine go to guests, in
their language: booked, deposit receipt, deposit link, time let go, reminder,
moved, three kinds of cancellation, a waiting-list offer, a review request and
its reminder, a withdrawal receipt, a pack or a gift card bought, and fourteen
about a membership. One tells the specialist about a new booking.

**Two text messages** go out too, only through the studio's own text provider
and only to a guest who agreed:

- **A reminder** before the visit, beside the reminder e-mail. A guest agrees
  with a box of its own when they book, under the phone field. It is never
  ticked for them and never needed to book. A reminder that the studio's
  sending hours would push past the visit is skipped, never sent late.
- **A waiting-list offer**, beside the offer e-mail. It names the service, the
  day and the time and until when it can be taken, and sends the guest to the
  e-mail or to the phone, because a text carries no link.

Adminium adds the way to stop to every text and keeps the do-not-text list.
Review requests stay e-mail only. The owner can read and answer guests'
replies on Adminium's Texts page.

**Who is asked for a review:** a guest who booked on the booking pages, after
they arrived. A booking made at the desk or on the dashboard is asked only when
the person who made it ticked "Told about the review e-mail", once they had read
the guest the sentence printed beside the tick. A walk-in booked on the
dashboard's booking form with an address nobody has yet is made a customer from
the booking, so the request reaches them; for an address already on file, pick
the customer on the form.

**Eight languages:** English, German, French, Danish, Czech, Egyptian Arabic
(right to left), and Simplified and Traditional Chinese.

**Skins and the studio's look.** The booking page wears one of four built-in
skins: **Studio** (the app's own), **Soft**, **Editorial** and **Arch**. On the
desk, **Settings → Skin** picks one and sets the studio's colours, faces and
corners (held so text stays readable), the order of the home page's sections,
an announcement line and the footer's own lines and links. **Preview** shows the
changes in a tab only the owner sees; **Make it live** shows them to guests. A
skin package of the studio's own, uploaded and attached in **Studio → Apps**,
can draw the header, the footer and the home page instead: its contract is
`skin-contracts/1.1.json` (served as `skin-contract.json`), and `skins/fernlight`
is an example. The legal band, the order buttons and the legal pages' text are
never a skin's to draw.

**Legal texts.** The legal notice, privacy notice, terms and withdrawal
information are kept by Adminium for each install, as numbered versions written
and published in **Studio → Legal texts**. The booking page shows the newest,
each booking, gift card and pack keeps the version it was made under, and its
confirmation prints that version. Today lists what the texts still need. The
fixed legal lines (the order buttons, "Cancel a contract", the early-start
request) come from Adminium's legal kit. Product research, not legal advice.

**Landing pages and customer surfaces.** With the Landing pages add-on attached
in Studio, every live page shows on the booking page at `/pages/<address>`,
inside its header and footer. A customer surface (a page for signed-in
customers, for the ones the studio invites, or one switched off) shows its own
gate; the legal pages and "Cancel a contract" stay open on every one.

## Customers' points

With **Offers & gift cards** (1.0.58 or later) in use and its points switched on, customers collect points with their
visits and swap them for the rewards you set there. One program holds for every app that gives points: a customer who
also collects at the till of Point of Sale or in Online Ordering, under the same e-mail address, is one member with one
balance. Without the add-on, or with its points off, nothing of this shows anywhere.

> **After you add or update Offers & gift cards, open the desk once as the owner.** Until then the booking page shows no
> points. From Offers 1.0.62 on, the page then reads the program and every change of it from Offers itself, at once; with
> an earlier one it learns of a change from the owner's desk, about every ten minutes while it is open. The front desk's
> and a specialist's do not do it.

- **Nobody becomes a member without saying yes.** A customer signs in and presses Join on their own page, beside the
  terms you wrote in Offers (without terms there, nobody can join). A booking or a membership alone joins nobody.
- **A visit brings points once it is marked done**, for what it came to after codes, member prices and rewards, less what
  was given back before. With Offers 1.0.62 or later it counts by the rate it was booked at, whatever you change until
  then; with an earlier one, and for visits booked before 0.2.18, by the rate on the day it is done. "Done" taken back
  takes the points back. A visit booked before points were on brings them too, if it is done after.
- **A refund after the visit is done leaves its points.** The refund sheet says so; a manager corrects them in Offers.
- **What is paid beforehand brings none:** a visit from a pack, a visit a membership includes, and the sale of a pack, a
  gift card or a membership.
- **Rewards, packs and member prices go side by side.** A visit takes one pack or one reward, never both; a reward comes
  off after the member price when the offer behind that price may be combined with others in Offers.
- **The customer's page** shows the balance, what it is good for, when points end, and every point there was. A swap
  makes a reward that is theirs alone: used on a visit while booking, or undone until then. A visit cancelled in time
  gives it back. They can leave at any time; their name and e-mail address then go from the program, except where points
  are owed (kept for a year) or were swapped in the last 60 days (kept until those are over): the page says so before they leave.
- **The desk sees** a client's points and rewards on their panel, and changes none: giving or taking points by hand is
  done in Offers. A specialist sees none.
- **With the add-on switched off** (not removed), visits with nothing of Offers are booked, done and refunded as ever; a
  code, a pack, a gift card or a reward is refused, with words that say so.

## Your takings in the books

Where you connect a business's books in Adminium, Bookings hands over its takings a day at a time. Adminium shows you each
day, splits the tax, and compares the books with Bookings' own rows. Nothing is sent before you switch it on.

| In Bookings | In the books |
|---|---|
| A visit marked done | A sale on that day, at its price after codes, packs and member prices |
| A deposit | Money on the day it came, not yet income until the visit is done. Its tax counts on the day it came or on the day of the visit, as you answer in your books |
| A late cancel or a no-show | What was paid and not given back is income, from the day the books look |
| A gift card sold | Owed to whoever holds it, until it pays for a visit |
| A pack sold, a member's payment | Income on the day it was paid. A visit it covers brings nothing more |
| Money given back | On its own day, by the way it went back |

- **Is every payment entered in Bookings?** Adminium asks you once. If guests also pay at a till you don't note here,
  answer no: a visit then counts as far as its money is written down, and the rest is listed.
- **Visits at different tax rates:** prices include tax. Set **Tax rate** at each service that has one of its own; a
  service without one takes the rate you choose for visits when you connect the books. Packs and memberships have one
  rate each. A visit takes its service's rate on the day it is done, missed or cancelled, and keeps it. Visits that
  were over before you set the rates take the one for visits. Adminium no longer asks whether everything you sell has
  one tax rate. When the first visit at a new rate is done, choose that rate's account and tax code in Adminium.
- **A deposit's tax** counts on the day the deposit comes if your books say so; in euros, pounds and some other currencies
  they start that way. A day with a deposit for a service at a new rate then waits under "needs you" until the first
  visit at that rate is done and you have chosen its account.
- **Part of a deposit given back before the visit** makes the visit cheaper, unless it is paid again. The visit then
  goes to the books at what is left.
- **Keep corrections switched on in the books.** They are off until you turn them on: open **Switches** in your
  accounting add-on and turn on **Corrections**. Without them, whatever changes after its day was sent stays as it was: a
  gift card that gets its value back after a cancelled visit, a deposit handed back before the visit was cancelled, a
  visit paid again on a later day. The comparison names each.
- **Also after a cancel in time,** a deposit counts as income until you have given it back.
- **Part of a gift card's price given back** at your payment service or written down by hand leaves the card its whole
  value. The comparison names the difference on your gift cards until you lower the card in Offers & gift cards.
- **A payment or a refund typed later for an earlier day** is listed in the comparison from Adminium 0.4.30 on, if that
  day is before the first day of your books. On an earlier Adminium look for it yourself.

## Installing it

Install Bookings from Adminium's app catalog and choose the database it should
use. Adminium creates its 27 `bookings_*` tables, 20 pages, the four roles, the
guests' browser keys, the e-mails and the texts. Tick sample data at the install step to
start with Lumen Studio, or leave it off to start empty.

Once installed, the desk opens at `/a/bookings/` inside Adminium and the booking
pages are served at `/apps/bookings/customer/`.

**Coming from the old example.** The earlier version of this repo was a
standalone example with its own tables. This version installs beside those
tables under its own `bookings_` names and leaves them and their rows as they
were. It does not copy them across. An install of the 0.1.0 package cannot be
updated to this version.

## Updating to 0.2.22

Needs Adminium **0.4.34 or later** (0.2.21 needed 0.4.25): **update Adminium first, then the app**. It updates a studio on
0.2.21 in place and keeps every row.

- **Points to check** are new in Adminium, in Studio beside your legal texts: where the law or the tax office may ask
  something of a studio like yours, what the app does, and whom to ask. Nothing is blocked while one is open.
- **A tax rate for each service.** If Bookings already hands days to your books and you later answered no to "one tax rate
  for everything", **switch off the days of Bookings in your books before you update**. That question is gone, so the days
  held back would go out at the rate you chose for visits. After the update set the rates at your services, then switch
  the days on again. Visits that were over before the update go at the rate for visits; correct those in your books.
- **New packs are good for three years** unless you choose another time. Packs you have, and those already sold, keep
  theirs.
- **Read your page about late cancels again.** It now says that guests get the difference back if they show that you
  lost less. If you wrote these words yourself, yours stay.

## Updating to 0.2.21

0.2.21 needs **Adminium 0.4.25 or later**, as 0.2.20 did. It updates a studio on 0.2.20 in place, keeps every row and asks
you to allow nothing new. Your booking page and your online payments go on as they are.

- **Your takings can go to the books** (above). Nothing changes until you connect a business's books in Adminium.
- **Two sums are added** to the bookings and the payments, for the books alone, and filled for those you have.
- **Books can begin before the update:** choose an earlier first day, and the days since then are taken from the rows you
  have. With a later first day, nothing from before it is sent.

## Updating to 0.2.20

0.2.20 needs **Adminium 0.4.25 or later** (0.2.19 needed 0.4.18): **update Adminium first, then the app**. It updates a
studio on 0.2.19 in place and keeps every row: it adds the reason of a refund to the refunds and the sales, and to the
refunds how money taken at the studio was handed back.

- **The update asks you to allow** more for the owner's role: to refund a sale, and to read which gift card or pack came
  from it. A new role, "Refunds", comes with the update; nobody has it until you give it to them.
- **Refunds stop at what was paid.** A refund that would come to more is refused, and nothing is sent. Took money for a visit
  and never noted it? Note the payment first, then what you gave back.
- **In full:** a gift card or a pack goes back whole; only a membership payment can go back in part.
- **Refund cards and packs from the desk's Sales page.** A row added by hand to "Refunds of sales" sends the money back
  and leaves the card or the pack its value until its sale is cancelled. That holds for everybody who may refund.
- **Partly used:** the desk does not refund a gift card that was partly spent or a pack that was partly used. It says how
  to do it in Adminium.
- **Paid online, and you gave a part back by hand before:** the desk sends the rest. Adminium's Payments page may still
  say "Refund owed" for that payment. Nothing more is owed when the desk shows the sale as refunded; asked for there again,
  it is refused and nothing is sent.
- **Reload the desk** after the update.

## Updating to 0.2.19

0.2.19 needs **Adminium 0.4.18 or later** (0.2.18 needed 0.4.17): **update Adminium first, then the app**. It updates a studio on 0.2.18 in place, adds no column and
asks you to allow nothing new.

- **A refund of a gift card, a pack or a membership payment counts once.** Up to 0.2.18 one made in Adminium of a payment
  taken online was taken off twice in "Kept" (Payments) and in "Paid", "Still to pay" and "Refunded" (Purchases). The
  money sent back was right. The update puts the earlier figures right by itself; take a figure you exported again.
- **If you typed a payment only to make such a figure right,** note the same amount as given back after the update.
  Otherwise it counts as money you took.
- **Look once for cancels that were never paid back.** On Adminium 0.4.17 and earlier, a sale or a visit cancelled in the
  seconds its online payment was still being recorded was not refunded, and nothing said so. From 0.4.18 the payment is
  marked "Refund owed" for you to send back. Earlier cases get no mark: the changelog says how to find them, and how
  to send the money back.

## Updating to 0.2.18

0.2.18 needs **Adminium 0.4.17 or later**, as 0.2.17 did: **update the app, then Offers & gift cards** where you use it.
It updates a studio on 0.2.17 in place and keeps every row: it adds columns to the
bookings (the rate of a visit's points), the sales and their lines (how much was gift cards, how much packs) and the
refunds (the day one was done), and fills them for the sales you have.

- **Points** you use already go on. **Open the desk once as the owner** after updating Offers & gift cards to 1.0.62:
  from then on a visit keeps the rate it was booked at. Visits booked before count by the rate on the day they are done.
- **The front desk's rights are narrower:** it no longer keeps the points program's row. The owner records payments and
  money given back, and changes or deletes neither.
- **The update asks you to allow** one new thing: the booking page reads whether your Offers takes the rate a visit was
  booked at. Leave "Allow this public access" ticked: the booking page sends the rate with a booking, and without your
  yes it takes no bookings.
- **Reload the desk** after the update.

## Updating to 0.2.17

0.2.17 needs **Adminium 0.4.17 or later** (0.2.16 needed 0.4.3): **update Adminium first, then the app, then Offers &
gift cards** where you use it. It updates a studio on 0.2.16 in place and keeps every row: it adds the table
`points_rules` and four columns to the bookings (`points_on`, `points_later`, `points_due`, `points_base`).

- **Customers' points** (above) are new, and off until you switch them on in Offers & gift cards 1.0.58 or later. Then
  **open the desk once**, so the booking page learns of them. With an older Offers nothing changes: codes, packs, gift
  cards and member prices work as before.
- **The booking button waits** while a pack, a card or a reward is still being looked up. Before, a quick press could
  book and pay a visit that a pack would have covered.
- **Deleting your details** no longer cancels visits when a membership still has to be cancelled first: it says so and
  changes nothing.
- **The update asks you to allow** visitors' pages to read the points program, the front desk and the owner to keep it,
  and to read Offers' points settings, members and levels.
- **Reload the desk** after the update.

## Updating to 0.2.16

0.2.16 needs Adminium 0.4.3, as 0.2.15 did. It updates a studio on 0.2.15 in place and changes no table. It is the
first version licensed under MIT (earlier versions stay AGPL-3.0).

## Updating to 0.2.15

0.2.15 needs Adminium 0.4.3: update Adminium first (0.4.4 for price consent). It updates a studio on 0.2.14 in place
and changes no table.

- **The cancel page.** Every page's footer gains "Cancel contracts here" (§ 312k BGB), which opens the cancel page
  without a sign-in. A studio's own skin may link to it as the `cancel` route (skin contract 1.5); a skin made for an
  earlier contract fits as it is.
- **UK key information** shows on the join step where Adminium's UK subscription rules apply.
- **Price consent.** With Adminium 0.4.4 and price consent on, a dearer price is offered to each member, who accepts
  it on their membership page; members who never accept keep their price.

## Updating to 0.2.14

0.2.14 needs Adminium 0.4.0-rc.15: update Adminium first. It updates a studio on 0.2.13 in place and changes no table.

- **A member who moves to another plan now moves to its member price group.** Before, a member kept the Offers group
  of the plan they joined on after a change to a plan with another group. From this version the old group lets them
  go and the new plan's group takes them in, as the change takes effect. A member who changed plan before the update
  is put right the next time Adminium writes their membership (a renewal, say).

## Updating to 0.2.13

0.2.13 needs Adminium 0.4.0-rc.14: update Adminium first. It updates a studio on 0.2.12 in place and adds tables and
columns only; bookings, sales, reviews and your skin stay as they were.

- **Memberships** come with it, off until you switch them on under **Studio → Payments → Memberships**. Add your
  plans under Bookings first. Member prices need the Offers add-on 1.0.47 or later.
- The update asks you to let the owner role read Offers' member groups, and to show visitors which services are for
  members. Allow both, or keep the running version.

## Updating to 0.2.12

0.2.12 needs Adminium 0.4.0-rc.11: update Adminium first. It updates a studio on 0.2.11 in place and changes no
table; bookings, sales, reviews, your Landing pages and your skin stay as they were.

- **A walk-in booked at the desk now gets a customer record** when their address is new: a booking made on the
  dashboard's booking form with no customer picked makes the customer from the booking's name, address, phone and
  language and links the booking, so they get a review request after the visit (when "Told about the review e-mail"
  was ticked). For an address already on file nothing is linked: pick the customer on the form. Bookings made before
  the update are not changed.
- **An offer from the waiting list carries the "Told about the review e-mail" tick**, as a new booking does; the
  offered visit is asked for a review only when it was ticked.

## Updating to 0.2.11

0.2.11 needs Adminium 0.4.0-rc.9: update Adminium first. It updates a studio on 0.2.10 in place and adds columns
only; bookings, sales, reviews, your Landing pages and your skin stay as they were.

- **New reviews still wait for you**, as before: the update keeps "Check each one first". The Reviews screen offers
  the change to "Publish at once, hold flagged ones" once; either answer closes the note. A new install starts on
  "Publish at once, hold flagged ones". A change applies to reviews sent after it.
- **Bookings made by staff before the update are not asked for a review** after the visit, because nobody ticked
  that they told the guest. Bookings made on the booking pages before the update are still asked.
- **If Forms & surveys was already on this server for another app**, press Connect on this app's page
  (Studio › Apps › Bookings).

## Updating to 0.2.10

0.2.10 needs Adminium 0.3.99, as 0.2.9 did. It updates a studio on 0.2.9 in place and changes no table; bookings,
sales, your Landing pages and your skin stay as they were.

## Updating to 0.2.9

0.2.9 needs Adminium 0.3.99: update Adminium first. It updates a studio on 0.2.8 in place and changes no table;
bookings, sales, your Landing pages and your skin stay as they were. Its words can then be changed in Studio ›
Translations.

## Updating to 0.2.8

0.2.8 needs Adminium 0.3.98: update Adminium first. It updates a studio on 0.2.7 in place and changes no table;
bookings, sales, your Landing pages and your skin stay as they were.

## Updating to 0.2.7

0.2.7 needs Adminium 0.3.96: update Adminium first. It updates a studio on 0.2.6 in place, changes no table and asks
nothing new; bookings, sales, your Landing pages and your skin stay as they were.

## Updating to 0.2.6

0.2.6 needs Adminium 0.3.93: update Adminium first. It updates a studio on 0.2.5 in place, changes no table and asks
nothing new; bookings, sales, their legal texts versions and your skin stay as they were.

## Updating to 0.2.5

0.2.5 needs Adminium 0.3.91: update Adminium first. It updates a studio on 0.2.2, 0.2.3 or 0.2.4 in place; from 0.2.4
it changes no table and asks nothing new, and bookings, sales, their legal texts versions and your skin stay as they
were.

## Updating to 0.2.4

0.2.4 needs Adminium 0.3.87 and updates a studio on 0.2.2 or 0.2.3 in place. Your legal notice, privacy notice,
terms and withdrawal information move into Adminium, for this studio, as numbered versions: the texts you wrote in
Settings become version 1 at the update, and from then on you write and publish them in Studio → Legal texts. Each
booking and sale keeps the version it was made under, and its confirmation prints it. The booking page looks as it
did (the Studio skin, every new setting empty) until you choose a skin or your own look. If one server holds several
copies of Bookings, update them back to back: [`CHANGELOG.md`](CHANGELOG.md) says what changes.

## Updating to 0.2.3

0.2.3 needs Adminium 0.3.83, as 0.2.2 does. It fixes the menu on a phone, which opened but could not be used, and
nothing else changes for an install: there is nothing to do after updating. [`CHANGELOG.md`](CHANGELOG.md) has both fixes.

## Updating to 0.2.2

0.2.2 needs Adminium 0.3.83. It brings the legal duties of selling online to consumers in the EU: the
locked order buttons, the early-start tick, a legal band and "Cancel a contract" on every page, the studio's own
legal pages, a per-service "leisure on a set date" switch and the legal parts of the confirmations. After updating,
mark your leisure services honestly and write your legal pages: [`CHANGELOG.md`](CHANGELOG.md) says what to do.

## Updating to 0.2.1

0.2.1 needs Adminium 0.3.76, the release that sends text messages through a business's own
Twilio or Telnyx account. The add-ons it asks for are unchanged. Every row is kept as it was;
what changes:

- **Two texts beside two e-mails:** a reminder before the visit, beside the reminder e-mail, and
  a waiting-list offer, beside the offer e-mail. Each goes only through the studio's own text
  provider, and only to a guest who agreed and has not said STOP. With no provider set up,
  nothing is sent, and the desk says so on each booking.
- **A box of its own in step 4**, under the phone field: "Text me about my booking". It is never
  ticked for the guest and never needed to book. It shows only once a number is typed, and only
  while the studio can send texts. Adminium keeps the yes with the words the guest saw, for the
  number they typed, and a text goes to that number. No booking made before the update counts as
  a yes.
- **The desk** shows each booking's texts beside its e-mails, with what became of each one: sent,
  waiting for the sending hours, or not sent and why. The list and its page are now "E-mails and
  texts".
- **Studio phone**, a new setting. A text sent from a sender name, which cannot take a reply,
  gives this number for stopping, or the studio's e-mail when it is empty.
- **Replies:** the owner can read and answer what guests text back, on Adminium's Texts page.
  The front desk and specialists cannot.
- **The Help and Privacy pages** say when the studio texts.

## This app's words

Every word the booking pages and the desk show is in `translations/`, the folder Adminium
reads from 0.3.99 (format `adminium-translations/1`), in eight languages: English (US),
German, French, Danish, Czech, Arabic (Egypt) and Chinese (Simplified and Traditional). On a
server, the people who run it can change any of these words, add a language of their own,
and switch one off; the app reads what they wrote over its own words, opens in the server's
languages (the guest's browser language on the booking pages, the dashboard's language at
the desk), and shows English for a word nobody wrote in a language. Update Adminium first:
an older one never names a change, and the app's own words stand.

- **The parts.** The desk's words are in `translations/staff/`, the booking pages' in
  `customer/` (their Help, Policy, Privacy and Terms pages under `docs.`, the legal lines
  under `law.`). `manifest/` holds the dashboard's labels for this app, keyed by their
  English; one English worded differently where it sits is keyed `English#place`
  (`From the waiting list#table:bookings.shown_from_list`) and asked for there with
  `l(english, place)`. Each key is in one part only; no word is shown on both sides, so
  there is no `shared/`.
- **A new word.** Add its key and English to the English file of its part, and its words to
  each other language's file of that part. `npm run words -- --check` says whether the folder
  is in order, and the tests run it. A language that lacks a word is listed as partial in
  `translations/index.json` and shows the English for it.
- **Changing a word.** Edit it in its language's file and run `npm test`. The build writes
  `manifest.json`'s labels from `translations/manifest` (`npm run manifest`), and a test
  fails when the two differ.
- **Holes and plurals.** `{hours}`, `{deposits}` and the like are filled in by the page. A
  word that counts is written `{n} review|{n} reviews`: one form for each of the language's
  plural categories as `Intl` names them, in the order zero, one, two, few, many, other.
  English, German and Danish take two forms, French three, Czech four, Arabic six and
  Chinese one. A Help or Policy line that reads differently when no service takes a deposit
  has two keys, `….deposits` and `….none`.
- **Locked words.** The text-message box a guest ticks at booking (its label, the line under
  it and "Optional"), the box that asks for no review request after the visit, and the two lines on paying for a
  service before the withdrawal period ends are listed in `locked` in
  `translations/index.json`: Adminium's consent log keeps their wording with each yes, so no
  server may change them in the eight languages the app ships.
- **The legal kit's words** are the kit's, not in the folder: the "Book and pay" and "Buy
  and pay" buttons, "Cancel a contract" and its confirm, the early-start lines, the line on
  services with no right of withdrawal and the model withdrawal form (`src/legal/texts.ts`).
  They are locked in the kit's eight languages. In a language the server added they read the
  words written there for the kit, else the English; "How your contract is made" reads
  English there.
- **These stay where they are:** the e-mails' and texts' words (`src/manifest/email*.ts`,
  `src/manifest/texts.ts`, written into `manifest.json` with the templates), and the demo
  card's (`src/demo/card.ts`).

## Local development

```bash
npm install
npm run dev
```

Then open the URL Vite prints (default http://localhost:5173). It runs the demo:
the guest pages and the desk over a copy of Lumen Studio held in the page, which
keeps nothing.

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server (the demo). |
| `npm run build` | Type-check and build to `dist/`. |
| `npm run build:demo` | Build the website's demo, at base `/demo/booking-scheduler/app/`. |
| `npm run build:surface` | Build the two sides Adminium serves (`dist-surface/`). |
| `npm run manifest` | Write `manifest.json` from `src/manifest/`. |
| `npm run manifest:check` | Check `manifest.json` with Adminium's validator. |
| `npm run sample` | Write the sample in `seeds/`. |
| `npm test` | Run the unit tests. |
| `npm run contract` | Run the contract tests against a built Adminium. |
| `npm run visual` | Screenshot every guest state in a real browser and check it with axe (`e2e/visual/`). |

The contract tests install the app on a real server and drive it as each role.
They need a built Adminium checkout and a built add-ons checkout. SQLite always
runs. Postgres and MySQL run when their URLs are set:

```bash
ADMINIUM_REPO=../adminium ADD_ONS_REPO=../add-ons CONTRACT_OLD_ADD_ONS_REPO=../add-ons-1.0.57 \
TEST_POSTGRES_URL=postgres://… TEST_MYSQL_URL=mysql://… \
npm run contract
```

## Project structure

```
manifest.json  what Adminium installs (written from src/manifest/)
seeds/         the Lumen Studio sample
skin-contracts/ every released skin contract (the newest is served as skin-contract.json)
skins/         an example skin package (Fernlight)
e2e/visual/    the screenshot and axe run, and its Linux baselines
translations/  every word the pages and the desk show, and the dashboard's labels
src/
  manifest/    the tables and rules, pages, roles, public doors and e-mails
  customer/    the guest's booking pages, their skins and the skin start-up
  legal/       the fixed legal lines, from Adminium's legal kit
  desk/        the studio's desk
  demo/        the in-page studio the demo runs on, and the demo card's words
  sample/      the sample's figures
  contract/    the contract tests
  testing/     Adminium's manifest validator, vendored for the tests
public/fonts/  the app's fonts (woff2)
```

## License

[MIT](LICENSE) © 2026 Booking Scheduler. A demo shipped with Adminium.


## Building on this app with a coding agent

The Adminium skills teach Claude Code, Codex and other agents to build and change an app:
`npx skills add Adminiumjs/skills` — https://github.com/Adminiumjs/skills
