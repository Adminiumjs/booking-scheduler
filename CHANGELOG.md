# Changelog

## 0.2.22 (January 2027)

Bookings 0.2.22 needs **Adminium 0.4.34 or later**, which also writes members' payments down after a studio changed its currency.

- **Points to check.** Adminium lists, in Studio beside your legal texts, 27 matters where the law or the tax office may
  ask something of a studio: what the app does, why it can matter, and what we chose. Each says whether to ask a lawyer
  or a tax adviser, and for which countries it is. In eight languages.
- **A tax rate for each service.** Visits at different rates can now go to your books. A service without a rate of its
  own takes the one you chose for visits. Adminium no longer asks whether everything you sell has one rate. **If you had
  answered no to that question after switching the days on, switch the days of Bookings off in your books before you
  update,** set the rates, then switch them on again: the days held back would go out at the rate for visits.
- **A price typed with a comma keeps its cents.** In a membership plan "29,50" became 2950; a joining fee too.
- **No cash on an online refund.** Money paid online goes back the way it came; the desk no longer lets you note it as
  given back in cash.
- **What you keep of a late cancel.** The page and the e-mail now say that guests get the difference back if they show
  that you lost less.
- **A new pack is good for three years** unless you choose another time; it used to be one. Packs you have keep theirs.
- **Your price is the whole price:** the page on how booking works now says that any tax is in it.

## 0.2.21 (December 2026)

Bookings 0.2.21 needs **Adminium 0.4.25 or later**, as 0.2.20 did. It updates a studio on 0.2.20 in place, keeps every row
and asks you to allow nothing new.

- **Your takings go to the books.** Connect a business's books in Adminium, and Bookings hands over each day: visits done,
  deposits, what you keep of late cancels and no-shows, gift cards, packs and members' payments, and money given back of
  each. You see every day before it goes, and Adminium compares the books with your own rows.
- **Each on its own day.** A deposit is no income until the visit is done. A gift card is owed until it pays for a visit.
  A refund counts on the day it was made, by the way it went back.
- **Rows from before the update count too.** Choose the first day of your books yourself.
- **One tax rate for each kind.** You choose a rate for visits, one for packs and one for memberships. Visits at different
  rates can't be sent yet: tell Adminium so when it asks, and enter them yourself.
- **Keep corrections switched on in the books.** They are off until you turn on **Corrections** under **Switches** in your
  accounting add-on. Without them, whatever changes after its day was sent stays as it was: a gift card that gets its
  value back after a cancelled visit, a deposit handed back before the visit was cancelled, a visit paid again on a later
  day. The comparison names each.
- **A cancel in time:** here too a deposit counts as income until you have given it back.

## 0.2.20 (December 2026)

Bookings 0.2.20 needs **Adminium 0.4.25 or later** (0.2.19 needed 0.4.18): update Adminium first, then the app. It
updates a studio on 0.2.19 in place and keeps every row.

- **Refund a sale from the desk.** A new page, **Sales**, lists the gift cards, packs and membership payments you took
  money for, with what went back and how each refund stands. Press Refund, choose the amount and a reason, and check it
  once more before the money goes.
- **Gift cards and packs go back in full.** Refund one that wasn't used: its sale is cancelled and the card or the pack
  can't be used any more. A part of one can't be given back here yet, because the card would keep its whole value.
- **Membership payments go back in full or in part.** A part leaves the membership as it is; all of it ends that period.
- **When a refund doesn't go through,** the page says so and shows the sale under "Refund owed", to try again. The gift
  card or the pack stays ended.
- **Refund owed.** A cancelled sale whose money was never sent back has its own filter, and the same button.
- **Taken in cash or on your card reader?** The page writes down what you gave back. No money is sent by itself.
- **While a bank disputes a payment,** it can't be refunded, and the page says so before anything is cancelled.
- **Refund cards and packs on this page only.** A refund row added by hand to the table "Refunds of sales" sends the
  money back, but the gift card or the pack keeps its value until its sale is cancelled.
- **Not here yet:** a gift card that was partly spent, and a pack that was partly used. The page says so, tells you how
  to do it in Adminium, and names the sum.
- **Who may refund.** The owner. To let somebody else, an admin gives them the new role "Refunds" beside their own.
- **Never more than was paid.** Refunds of a payment can't come to more than the payment, also when two people press at
  once.
- **"E-mail not proved" shows on every such booking.** A guest's booking could reach the desk without that warning when it
  didn't come through your booking page itself.
- **Amounts with a comma.** Where you refund, 1,50 is one and a half, no longer 150.
- **Put right on a member's page:** "Refund" always answered with an error, and the owner wasn't offered it. It works
  now, for whoever may refund a sale. The blank entry under "More" is gone.

## 0.2.19 (December 2026)

Bookings 0.2.19 needs **Adminium 0.4.18 or later** (0.2.18 needed 0.4.17): update Adminium first, then the app. It
updates a studio on 0.2.18 in place and keeps every row.

- **Money refunded counts once.** When you refunded a gift card, a pack or a membership payment that was paid online, the
  refund was taken off twice: 50.00 paid and 50.00 refunded read as -50.00 kept. **The money sent back was right**: each
  customer got the refund once, in the amount you gave.
- **Wrong since:** 0.2.0 for gift cards and packs, 0.2.13 for membership payments. The figures were "Kept" on the
  Payments page and "Paid", "Still to pay" and "Refunded" on the Purchases page, in Adminium, and what you exported
  from them. If you gave such a figure to your bookkeeping, take it again after the update.
- **Always right:** visits and their deposits, the studio's overview, the desk, members' pages, points and e-mails, and
  a payment refunded only at the payment service or by the customer's bank.
- **The update puts the earlier figures right by itself,** and your online payments stay switched on. (Coming from a
  version before 0.2.13, Studio › Payments shows Bookings as off, because memberships are new there and start switched
  off. Visits and sales go on taking payments.)
- **One thing to check:** if you typed a payment only to make such a figure right, note the same amount as given back
  after the update. Otherwise it counts as money you took.
- **A cancel that was never paid back.** On Adminium 0.4.17 and earlier, a sale or a visit cancelled in the seconds its
  online payment was still being recorded was not refunded, and nothing said so. From 0.4.18 such a refund is still not
  sent by itself, but within about seven minutes Adminium marks the payment "Refund owed" under Studio › Payments and
  tells whoever may refund. The mark goes once the payment service has confirmed the refund.
- **Look for earlier cases once.** They get no mark from the update, and nothing is sent for them. Sales: on the
  Purchases page in Adminium, look for those that are cancelled, still show an amount under "Paid" and were paid online.
  Visits: look for cancelled ones whose deposit was paid online and not given back; a deposit you keep after a late
  cancel is right.
- **How to send the money back.** A visit: the owner opens it and presses Refund. A gift card, a pack or a membership
  payment: an admin of Adminium adds a row to the table "Refunds of sales", with the payment and the amount. Adminium
  sends the money for it, once.
- **"Refund" on a member's page doesn't work yet.** The owner isn't offered it. An admin of Adminium is, but Adminium
  answers "Refund this payment in its app" and sends nothing. Until a later version mends it, refund a membership
  payment with a row in "Refunds of sales", as above. One entry under "More" there is blank: leave it alone.
- **Still so:** while a refund started in Bookings is on its way, another one made at the payment service shows only once
  the first is done.

## 0.2.18 (December 2026)

Bookings 0.2.18 needs **Adminium 0.4.17 or later**, as 0.2.17 did: update the app, then Offers & gift cards. It updates a studio on 0.2.17 in place and keeps every row.

- **A visit brings the points it was booked at.** Change the rate in Offers & gift cards (1.0.62 or later), and visits
  already booked still count as the page said then.
- **A change of the program shows at once.** The booking page reads the program from Offers itself, so nobody has to
  open the desk after a change. After you add or update Offers, open the desk once as the owner.
- **"Every point" says why.** A customer reads the reason you wrote when you changed their points by hand, the reward's
  name, and where else they collected. Before they leave, the page says what is kept and for how long.
- **Sales are told apart.** Every sale keeps how much of it was gift cards and how much packs, for earlier sales too, and
  a refund the day it was done.
- **Payments stay as they were made.** No role of the app changes or deletes one; money given back is a line of its own.
  Only the owner's desk keeps the points program's row.

## 0.2.17 (December 2026)

Bookings 0.2.17 needs **Adminium 0.4.17 or later** (0.2.16 needed 0.4.3): update Adminium first, then the app, then
Offers & gift cards. It updates a studio on 0.2.16 in place and keeps every row.

- **Customers collect points.** With Offers & gift cards 1.0.58 or later and its points switched on, a customer joins on
  their own page with a press of their own, and a visit brings points once it is done, for what it came to. The page
  shows what they have, what it is good for and when it ends; they swap points for a reward, undo it, and leave. While
  booking, a reward goes on the visit with one press. Packs and visits a membership includes bring none.
- **One program with your other apps.** A customer who collects in Point of Sale or Online Ordering under the same
  e-mail address is one member with one balance.
- **The desk sees a client's points** and rewards on their panel. A refund after a visit is done leaves its points, and
  the refund sheet says so.
- **Open the desk once after you switch points on or change them:** that is how the booking page learns of it.
- **The booking button waits** until packs, cards and rewards are checked. Before, a quick press could book and pay a
  visit that a pack would have covered.
- **Deleting your details** asks first whether a membership still has to be cancelled, and changes nothing if so.
  Before, the visits ahead could already be cancelled when the delete was then refused. After a cancellation the pages
  promise that money comes back, not that it has already been sent.
- **A pack is offered for a visit in the next 14 days too.** Before, the page asked about the pack without the box such a
  visit needs, got no answer, and did not offer it.
- **The front desk sees a client's packs and gift cards** on their panel. Before, only an administrator did: whose they
  are is an e-mail address, which the front desk's role could not read.
- **Offers & gift cards switched off, not removed,** no longer stops bookings: a visit with nothing of it is taken as
  ever, and a code, a pack, a gift card or a reward is refused with words that say it can't be used right now.
- **A page left open during an update** says so and offers "Load again", instead of going blank.
- **Without Offers & gift cards nothing changes** for your customers.
- **The update asks you to allow** visitors' pages to read the points program, and the front desk and the owner to keep
  it, to read Offers' points settings, members and levels, and to read whose a pack or a gift card is.

## 0.2.16 (December 2026)

Bookings 0.2.16 needs **Adminium 0.4.3 or later**, as 0.2.15 did. It updates a studio on 0.2.15 in place and changes no
table.

- Licensed under MIT from this version (earlier versions stay AGPL-3.0); built on Adminium's MIT packages 0.4.4.

## 0.2.15 (December 2026)

Bookings 0.2.15 needs **Adminium 0.4.3 or later** (0.2.14 needed 0.4.0-rc.15): update Adminium first. Adminium 0.4.4
adds the price consent below. It updates a studio on 0.2.14 in place and changes no table.

- **Cancel contracts here.** A "Cancel contracts here" link stands next to "Withdraw from contract" in the footer of
  every page and opens the cancel page at once, with no sign-in (§ 312k BGB). It asks only what the law names: ordinary
  or extraordinary (with the serious reason), the name, the e-mail for the confirmation, which membership where the
  guest holds more than one, and the end day (the earliest possible unless they pick one); then "Cancel now". Once
  sent, the page shows the declaration with the moment it arrived, ready to print or save, and Adminium mails the
  confirmation. The page's words are the legal kit's, in eight languages.
- **Key information for UK members.** Where Adminium's UK subscription rules apply, the join step shows how long a
  plan runs, the least a member pays, when the reminders come and the 14-day cooling-off, above the join button.
- **A dearer price waits for the member's yes.** With Adminium 0.4.4 and price consent on (a German studio, or the
  switch in Studio › Payments › Memberships), "Move to the plan's new price" on the Members screen offers the new
  price instead of moving it, and says so. The member gets an e-mail; their membership page then shows both prices and
  the day, and "Accept the new price" in a second step. Until they accept, their renewal is charged, and shown, at
  their own price. The Members screen shows whether the offer still waits or was accepted, and from when it is charged.
- Built with the 0.4.4 public client and legal kit.

## 0.2.14 (December 2026)

Bookings 0.2.14 needs **Adminium 0.4.0-rc.15 or later** (0.2.13 needed 0.4.0-rc.14): update Adminium first. It
updates a studio on 0.2.13 in place and changes no table.

- **A plan change moves the member's price group.** A member who moves to a plan with another Offers group now leaves
  the old group and joins the new one when the change takes effect; a move to a plan with no group takes them out.
  Before, they stayed in the group of the plan they joined on.
- **A cancelled free trial can be kept.** A guest who cancels a trial sees the day it ends and a "Keep it" button
  until then. Before, their membership page still read as a running trial and offered no way back.
- **Prices add up to the cent.** A plan's price and its joining fee, and a price for several places, are added in
  cents before they are shown.

## 0.2.13 (December 2026)

Bookings 0.2.13 needs **Adminium 0.4.0-rc.14 or later** (0.2.12 needed 0.4.0-rc.11): update Adminium first. It
updates a studio on 0.2.12 in place and adds tables and columns only. Memberships stay off until the studio switches
them on.

- **Memberships.** The studio sells membership plans that renew each month or year: paid by card through Stripe or
  PayPal (with the Card payments or Wallet payments add-on), by a pay link each period, or started as a free trial,
  with or without a card. A plan can give a number of classes or visits each period, for every service or for some,
  and members-only services are booked only by members.
- **For guests:** a plans page, joining, and "Your membership": what they hold, when it renews, the classes left,
  their payments, and upgrade, change, cancel and withdraw, each with what it costs or gives back first. A guest who
  picks a members-only service is offered the plans that cover it.
- **For the studio:** a Members screen with each membership, its periods and every action the studio may take:
  pause, cancel, change or upgrade a plan, take a desk payment, refund a period, end a trial early. It shows why a
  payment failed, when a grace ends and when a dispute opened.
- **Member prices:** with the Offers add-on (1.0.47 or later), a member is kept in a group while their membership
  counts, so an offer limited to the group is a member price.
- **Fourteen membership e-mails**, in the guest's language: welcome, renewals, a payment due or failed, a trial ending,
  a plan or price change, a pause, the end.
- Updating asks the operator to let the owner role read Offers' member groups, and to show visitors which services
  are for members.

## 0.2.12 (December 2026)

Bookings 0.2.12 needs **Adminium 0.4.0-rc.11 or later** (0.2.11 needed 0.4.0-rc.9): update Adminium first. It
updates a studio on 0.2.11 in place and changes no table.

- **A walk-in booked at the desk gets a customer record.** A booking made on the dashboard's booking form with no
  customer picked and an address nobody has yet now makes the customer, with the booking's name, phone and language,
  and links the booking to them. So the visit is asked for a review afterwards, when "Told about the review e-mail"
  was ticked. An address already on file links nobody: pick the customer on the form. Bookings made before the update stay as they were.
- **An offer from the waiting list carries the "Told about the review e-mail" tick**, with the sentence to read out
  beside it, as a new booking does. The offered visit is asked for a review afterwards only when it was ticked.

## 0.2.11 (December 2026)

Bookings 0.2.11 needs **Adminium 0.4.0-rc.9 or later** (0.2.10 needed 0.3.99): update Adminium first. It updates a
studio on 0.2.10 in place and adds columns only.

- **Choose how new reviews go out**, on the Reviews screen: "Check each one first", "Publish at once, hold flagged
  ones" or "Publish at once, no filter". A new install starts on the second; an updated studio keeps checking each
  one and is offered the change once. A change applies to reviews sent after it.
- **A held review says why**: a phone number, a web address, the same words as another review, shouting or abuse.
  In "Check each one first" the reasons are shown as advice, since every review waits anyway.
- **"Show reviews on our site"** switches the guest pages' reviews off and on. While it is off nothing can be
  published, and a review sent then stays private for good. The review e-mails say "We publish good and bad reviews
  alike" only while it is on.
- **Delete a review for good**, with a reason from a fixed list and "This can't be undone". Only the Super Admin and
  the Admin can.
- **The review page tells the guest what happens to it**: checked first, on the site at once, or read only by the
  team, and how to have it taken down. The thanks say whether it is on the site now or waiting to be checked, as
  Adminium answered.
- **A booking made by staff is asked for a review only when they told the guest.** New booking at the desk and the
  dashboard's booking form carry a "Told about the review e-mail" tick, with the sentence to read out beside it,
  saying the guest can say no at any time, at no charge. Bookings made on the booking pages are asked as before.
  Staff bookings made before the update are not asked.
- **A review is at most 2,000 characters**, as Adminium takes it.

## 0.2.10 (December 2026)

Bookings 0.2.10 needs **Adminium 0.3.99 or later**, as 0.2.9 did. It updates a studio on 0.2.9 in place and changes
no table.

- **"Cancel a contract" never says it isn't open when the studio only can't be reached.** If the page can't reach the
  studio just then, it says so, offers **Try again**, and gives the e-mail way: the guest's name, the booking or order
  number, and what they cancel. An e-mail counts as the cancellation. Before, a slow network read as "Cancelling a
  contract online isn't open here yet", though the law keeps the button there for the whole period.
- **An install with no "Cancel a contract" door** now says the page can't take one, with the same e-mail way, in the
  eight languages Bookings ships.

## 0.2.9 (December 2026)

Bookings 0.2.9 needs **Adminium 0.3.99 or later** (0.2.8 needed 0.3.98): update Adminium first. It updates a studio on
0.2.8 in place and changes no table; bookings, sales, your Landing pages and your skin stay as they were.

- **Every word of the booking pages and the desk can now be changed on the server**, in Studio › Translations, for
  this studio or for every install, and so can the dashboard's labels for Bookings. A change stays across updates.
- **Languages the server adds are offered** on the booking pages (in the guest's browser language) and at the desk
  (in the dashboard's language). A word nobody has written in that language yet shows in English.
- **Some words cannot be changed**, in the eight languages Bookings ships: the text-message box a guest ticks when
  booking (with the line under it and "Optional"), the box that asks for no review request after the visit, and the
  two lines on paying for a service before the withdrawal period ends. Adminium keeps their wording with each yes.
  The legal buttons, "Cancel a contract", the early-start lines and the model withdrawal form stay the law's own
  words; in a language the server adds they read what was written there, else English.
- **A counted word has one form for each plural form of its language** in Studio › Translations (French three, Czech
  four, Arabic six). The pages and the desk read the same as before.
- **The "From the waiting list" column** on a booking keeps its own French wording, apart from the waiting-list link.

## 0.2.8 (December 2026)

Bookings 0.2.8 needs **Adminium 0.3.98 or later** (0.2.7 needed 0.3.96): update Adminium first. It updates a studio on
0.2.7 in place and changes no table.

- **The guest pages tell Adminium which screen a guest is shown**, by the screen's name (home, book, find, account, a
  legal page, one of the studio's pages and so on), for the owner's Visitors tab. Adminium decides whether any of it
  is counted; the pages keep no consent of their own.
- **A look at one service is counted under "Services".** When a guest picks a service to book, its row is read once,
  so the Visitors tab can show which services guests look at. Lists, bookings, sales, people and gift cards are never
  counted.
- **Adminium's visit banner and a "Visit counting" link** are drawn on the guest pages: the banner once, outside every
  skin slot, and the link in the legal band and in a frame's small foot. The demo draws neither.

## 0.2.7

Bookings 0.2.7 needs **Adminium 0.3.96 or later** (0.2.6 needed 0.3.93): update Adminium first. It updates a studio on
0.2.6 in place, changes no table and asks nothing new.

- **Landing pages in the site page format.** The guest pages ask Adminium for the pages the studio makes with Landing
  pages in the new site page format, and draw them with the renderer Adminium draws its own pages with. A server that
  still sends the older page format is drawn as before, so the pages keep showing whichever one Adminium serves.
- **The skin contract is 1.3**, and it only adds: the guest pages take their Landing pages in the site format (kit
  1.3). A skin written for 1.0, 1.1 or 1.2 works unchanged, and a skin's own pages may now be written in the site
  format too.
- A page may show any of the site format's icons, the arrows, menu, search, bag, cutlery, coffee, scissors, camera,
  music, gift, home and info among them.

## 0.2.6

Bookings 0.2.6 needs **Adminium 0.3.93 or later** (0.2.5 needed 0.3.91): update Adminium first. It updates a studio on
0.2.5 in place, changes no table and asks nothing new.

- **Skins that use only the published contract may be under any licence.** The licence says so now in plain words
  (AGPL section 7 permission). The files of the skins built into Bookings are MIT, so a copy may reuse them.
- **The Skin pane says who chose the skin.** When a skin package is worn, or was chosen by the server's admin for
  every studio, the pane names it and, for people who may manage add-ons, links to Studio, Skins.
- **The skin contract is 1.2**, with a heading slot on the page title.
- **The built-in looks are listed in the skin contract** (Studio, Soft, Editorial, Arch), so a copy of Bookings can
  be asked to wear one by name for a single visit. Nothing is stored by that.

## 0.2.5

Bookings 0.2.5 needs **Adminium 0.3.91 or later** (0.2.4 needed 0.3.87): update Adminium first. It updates a studio on
0.2.2, 0.2.3 or 0.2.4 in place; from 0.2.4 it changes no table and asks nothing new. This is not legal advice.

- **"How your contract is made"** above the price and total of every press that makes a duty to pay: a booking
  ("Book and pay"), a held time paid, an offered time taken, the press again after a payment failed, a gift card and
  a pack ("Buy and pay"). It is folded to its title and opens with one press; on the terms page it is open after your
  terms. The words are Adminium's legal kit's, in every language the page speaks: the steps to the contract and the
  button's own words, that the studio keeps every booking and sale, that the confirmation e-mail carries the terms,
  how to correct an entry before the press, the languages, and that the studio follows no code of conduct. A visit a
  pack pays makes no duty to pay and shows none.
- **The Settings row in Adminium's sidebar**, where the skin is chosen, is offered only to people who may change the
  studio's settings, as the desk's own sidebar already did. Settings still opens by its address.
- The withdrawal form's title in French and Traditional Chinese in the confirmations follows Adminium's legal kit
  ("Modèle de formulaire de rétractation", "撤銷表格範本").

## 0.2.4

Bookings 0.2.4 keeps your legal texts **in Adminium**, for this studio, as numbered versions, and gives your booking
page skins, your own colours and faces, an announcement, your Landing pages and customer surfaces. It needs **Adminium
0.3.87 or later** (0.2.3 needed 0.3.83): update Adminium first. It updates a studio on 0.2.2 or 0.2.3 in place. This
is not legal advice: have the wording read by someone who knows your country's law.

**Updating**

- **Update every copy of Bookings on one server back to back.** Adminium serves every copy the newest booking page it
  holds, so a copy still on 0.2.2 or 0.2.3 is already shown this one. It keeps working as before (the Studio look, its
  legal texts from its settings, nothing new sent with a booking or a sale), and it looks and reads as this release
  only once it is updated too.
- **Your legal texts move to Adminium.** The four texts you wrote in **Settings → Legal pages** (legal notice, privacy
  notice, terms, withdrawal information) are copied once into **Studio → Legal texts** as this studio's **version 1**,
  and leave the Settings page. Nothing is lost: the booking page keeps showing them, and if the copy fails, the update
  still goes through, Studio says so, and the next update tries again. Read version 1 once in Studio.
- **Adminium asks before it updates.** The studio's owner role may now write this studio's legal texts and business in
  Studio (and no other studio's), and the booking page may show visitors your logo and your skin and its settings.
  Allow both, or the update stops.
- **The booking page looks as it did.** The skin stays **Studio**, every home page section shows in its usual order,
  and every new setting (logo, colours, faces, corners, announcement, footer lines) is added empty. Nothing changes
  for your customers until you choose it.
- **Bookings and sales keep going.** One made before the update keeps no legal version, and its confirmation prints
  your settings' texts as before; every one made after it keeps the version it was made under.

**Your legal texts live in Adminium**

- From now on you write and publish them in **Studio → Legal texts**: write a draft, preview it, and **Publish as
  version N**. A published version is locked; each booking, gift card and pack keeps the version it was made under.
  **Settings → Legal pages** on the desk opens Studio for you. The business named on the texts is the one you write in
  Studio; until you do, your studio's name, address, e-mail and phone from Settings are used.

**What your customers now see**

- **The legal band** links your legal notice only once you have written one. Terms and Privacy are always there (the
  app's own short pages stand in until yours exist), and so are Withdrawal information and Cancel a contract.
- **Your texts** may use headings, lists and links (a small Markdown); they are always shown as text.
- **The fixed legal lines** now come from Adminium's legal kit, one source for every app: the button words, "Cancel a
  contract" and its confirm button, the early-start request and the "no right of withdrawal" line. The early-start
  request and the leisure line read slightly differently in some languages.
- **If you publish new texts while a customer is booking or buying**, their next press is refused once with "Our
  terms changed a moment ago", the page reads the new texts, and they press again. Nothing is booked or charged twice.
- **The Book and pay and Buy and pay buttons** keep their place while an order is under way or can't be sent yet:
  a keyboard or screen-reader user stays on the button, hears that it is busy or why it can't be pressed (online
  payments paused), and a second press sends nothing.
- **Cancel a contract** is capped at 2 a day per e-mail address, 3 an hour per visitor and 30 an hour for the studio,
  and at most 50 receipts a day are sent; one past that waits, marked **Held: today's limit reached** in E-mails and
  texts, until you let it go. The customer is answered the same either way.

**Confirmations**

- A booking's, a gift card's and a pack's confirmation print the texts of the version it was made under, never one
  published later, with "The legal texts that apply are version N" and when the customer accepted them. A booking
  made before the update, or while nothing was published, prints your settings' texts as before.
- The model withdrawal form names the business Adminium keeps for this studio.
- **If you edit a confirmation e-mail** in Adminium and drop one of its legal blocks (the policy's line, the terms and
  their version, the withdrawal information or the "no right of withdrawal" line, the form, the early-start record),
  Adminium adds the app's own block back at the end of the mail it sends. Your edited copy stays as you wrote it.

**For the desk**

- A booking keeps the version of the legal texts it was made under through every move on the desk, undoing an
  arrival included.
- **Today** says what your legal texts still need, as Adminium sees them: a legal notice, a privacy notice, terms,
  withdrawal information, the business named on them, or earlier texts not copied yet. Bookings still go through.

**Your booking page's skin**

- **Your logo.** Bookings' Settings in Adminium take a logo, shown in the header, the footer and the browser tab.
  Left empty, the page shows its own mark.
- **Settings → Skin** on the desk sets how your booking page looks. Pick a skin (**Studio**, as before; **Soft**,
  **Editorial** or **Arch**), then set its colours (accent, second accent, page background and surface, each with an
  optional dark-theme value), the faces for headings and text from the skin's own list, and the corners. A colour that
  would make text hard to read is shown as a nearby one that reads, and the pane says so. Order the home page's
  sections (welcome, services, team, visit us, reviews) and hide any you don't want: a hidden one leaves the menu too.
- **An announcement**: one line on every page, with an optional link to one of your pages (gift cards, packs, booking…)
  or a web or e-mail address. Off, or left empty, nothing shows.
- **The footer** can carry your own contact lines and links to your pages on Instagram, Facebook, Pinterest, LinkedIn
  or Mastodon.
- Nothing changes for your customers until you press **Make it live**. **Preview** opens your booking page in a new tab
  with your unsaved changes, marked "Preview: not live"; only you see it.
- A booking frame on your own website takes the colours, faces and corners only: no announcement, and every home page
  section in its usual order.
- With a skin package attached in **Studio → Apps**, your colours and corners still apply over it (held so text stays
  readable); its own faces stay.
- A skin package written for Bookings may now draw the announcement and the footer's own lines (skin contract 1.1);
  one written for 1.0 keeps working.

**Your Landing pages on the booking page**

- With the **Landing pages** add-on attached to Bookings and switched on (**Studio → Add-ons**), every live page you
  made there shows on your booking page at `/pages/<its address>`, inside your header and footer and in your skin. The
  menu and the footer name each one. A draft, or a page you switched off, is not shown: its address is the booking
  page's own "this page isn't here". Forms and the page's own footer and cookie banner are left out there.
- A skin package's own pages show the same way; where one of your Landing pages has the same address, yours wins.
- Without the add-on nothing changes.

**Several customer pages (customer surfaces)**

- If you add customer surfaces to Bookings in Studio (a page for signed-in customers, one for the customers you invite,
  or one you switch off), the booking page now says so to the visitor instead of "not connected": **"Sign in to
  book"** with the sign-in, **"Ask the studio to invite you"** with your e-mail and a way to sign in with another
  address, or **"These booking pages are closed"**. Your legal pages and **Cancel a contract** stay open on every one,
  with no sign-in.
- A sign-in link or code meant for another of your surfaces, used on this one, is refused without being used up and
  takes the customer to the right one, where the same link works.
- The link in Adminium's sign-in e-mail now opens the booking page's sign-in.

**Easier to read and to use**

- Text and controls on the booking page now read at 4.5:1 (3:1 for edges): the "Today" chip, the day strip's small
  words and full days, the team's initials, and the edges of fields, choices, times and days. Links inside running
  text are underlined.
- On a phone, each booking step keeps its name for a screen reader, and the legal links in a booking frame's foot sit
  in a landmark of their own and are large enough to press.

**Fixed**

- **Two copies of Bookings opened on the dashboard's host no longer share** a theme, a language, a signed-in guest or
  a booking on its way back from the pay page. At `/apps/bookings/<name>/customer/` each copy keeps its own; the bare
  address and your own domain keep what they kept.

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
