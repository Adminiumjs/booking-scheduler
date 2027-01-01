# Declared diffs: what the skin seam moved on purpose

The baselines under `__screenshots__/linux/` are Bookings' customer side as it
is in 0.2.2 (the default look). A later step that moves pixels on purpose is
listed here, with what moved and why; a state not listed as moved must still
match its baseline. Linux baselines are made again in the Playwright image
(`mcr.microsoft.com/playwright:v1.62.1-noble`) only for the steps below.

"Moved" is measured with no tolerance at all (`maxDiffPixels: 0`,
`threshold: 0`) against the step before, on the Mac; the committed run keeps its
antialiasing tolerance (0.2%), so a state can move here and still pass there.

## 1. The shared token set, with Studio's values

`src/customer/tokens.css` gives the customer side the skin kit's names
(`--border-control`, `--accent-2`, the shadow colour and its three shadows, the
radii, the type scale, the weights, the faces, the photo scrim) with Studio's
values, and the colours the sheet typed as literals get names of Studio's own
(`--lm-scrim`, `--lm-knob`, `--lm-shadow-launcher`). `src/customer/tokens.test.ts`
measures every pair the kit holds a skin to, in both themes.

**Colours:** light `--pos`, `--warn` and `--danger` are 3% darker (`#0b7956`,
`#a45500`, `#c8263a`, Maker Shop's values): on the kit's derived chip (the tone
at 12% over `--surface`) the canonical ones read 4.34 to 4.37:1, under AA. The
desk keeps the canonical tones. The toast, a sheet and the frame's launcher draw
their shadows in the canonical shadow colour (rgb 20 20 35 at the alpha each
always had) instead of rgb 10 10 20: no state shows them.

**States moved** (light only; the error, status and badge words in a tone):
withdraw-refused (1280, 390-ar), gift-refused, book-tick-error (1280, 390-ar),
account, booked, visit (1280, 390, 390-ar), visit-late, visit-past, gift-done,
pack-done (1280, 390-ar), pay-failed, pay-confirming, review-sent-5, book-time
(390, 390-ar): 20 shots.

## 2. The sheet and the screens onto tokens

Every `border-radius`, `font-size`, `font-weight` and `font-family` in
`src/customer/customer.css` (201) and in the customer screens' inline styles
(`style={{ fontSize: 13.5 }}`, 206) now reads a token, and every colour reads a
named one (`src/customer/sheets.test.ts` holds both). Nothing merged:
a size or corner between the steps is written as its step and an offset
(`calc(var(--text-sm) + 0.5px)`, `calc(var(--radius-card) + 4px)`), the
headings read `--font-heading` (the home page's name `--font-display`), all
Manrope as before.

**States moved: none.** The whole table compared with no tolerance against §1:
100 of 100 identical.

## 3. The default look's contrast failures, fixed (comp map O1, ruled A)

Only the failing values moved; `src/customer/tokens.test.ts` holds each pair,
and their five `ALLOWED` entries in `bookings.visual.ts` are deleted (axe is
green without them).

| What | Before | After |
|---|---|---|
| The "Today" chip on the hours card | the accent on a second layer of the row's accent-soft: 4.45:1 light, 3.84:1 dark | on `--surface`: 5.90:1 light, 7.87:1 dark |
| The day strip: the pressed day's small words | white at .8 on `#007167`, 4.39:1 | at full strength, 5.90:1 (dark 5.87 → 8.19) |
| The day strip: a full day's and a closed day's small words | `--fg-subtle` at .8, `#7b7b84` on white, 4.19:1 | at full strength, 6.81:1 (6.52:1 on `--surface-2`) |
| A team member's initials | the tint at 72% over `--fg`: 4.03 to 4.72:1 on Studio's tints | 60% (`--lm-ink-share`): 5.01 to 5.74:1; dark keeps 72% (5.78:1 or more) |
| Links in running text ("Have an account? Sign in", the Find page's, the help and legal pages') | the accent with no underline, 1.48:1 against the words around them | underlined |
| A control's edge: a field, a radio's ring, a time, a day, the more-days button, a filter chip | `--border-strong` `#e2e2e8`: 1.14 to 1.29:1 (dark white 13%: 1.38 to 1.50:1) | `--border-control` `#84848f`: 3.28 to 3.70:1 (dark `#7a7a86`: 3.63 to 4.67:1) |

The accent itself passes as words on every ground (5.24:1 or more) and under
white (5.90:1): this build's teal is `#007167`, not the comp's `#0d9488`, so it
is unchanged.

**States moved: 50 shots.** book-service (1280, 390, 390-ar), book-who,
book-time (1280, dark, 390, 390-ar), book-full-day, book-waitlist-form,
book-taken, book-pay-studio (1280, dark, 390, 390-ar, 390-de), book-tick-error
(1280, 390-ar), book-pay-deposit (1280, dark, 390), book-pack-visit, find,
find-code, sign-in, review, gift (1280, dark, 390, 390-ar), gift-refused,
withdraw (1280, dark, 390, 390-ar), help, policy, terms (1280, dark, 390-ar),
home (1280, dark), frame-inline (1280, dark, 390), frame-inline-foot (1280,
390-ar), frame-button-open (1280, 390), frame-floating-open.

## 4. The phone menu works

The phone menu was drawn inside `.lm-shell`, which the focus trap (`useTrap`)
marks `inert` while a dialog is open, so nothing in the menu could be pressed or
focused; and inside the sticky header, whose blur held the menu's scrim to the
header's own box. It is now drawn beside the page (a portal into `.lm-root`):
the focus moves to its close button, Tab stays in it, the page behind is inert,
and the scrim dims and blurs the whole page as it was meant to. The state's
`blind` mark is gone, so axe's contrast and target-size rules run on it.

**States moved:** menu (390, 390-ar, dark-390): 3 shots.

## 5. Names and landmarks the table found

- **A finished step has a name at 390.** Below 720px only the current step's
  words show; the others were `display: none`, so a finished step was a check
  mark with no name. They are clipped out of the flow instead and stay the
  button's name. No pixel moved.
- **A frame's foot is a landmark, and its links are targets.** The frame's
  links, its legal links and the studio's name sit in a `<footer>` of their own
  (`FrameFoot`), and each small link is at least 24px high.

Their three `ALLOWED` entries (`button-name`, `region` and `target-size` on the
frame's foot) are deleted; the two left are the demo's stand-in website's.

**States moved:** frame-inline-foot (1280, 390-ar): 2 shots.

The run also waits for the card's own press of Thursday's 10 AM before step 4
(`checkoutStudio`), where it could press the first time itself and draw another
visit (seen once in book-tick-error 390-ar).

## 6. The contract button is the skin kit's

"Book and pay" and "Buy and pay" (every press that creates a duty to pay: a
booking, paid at the studio too; the press again after a payment failed; a gift
card; a pack) are the kit's locked `ContractButton` (`kit-contract`,
`data-kit-contract`), in Studio's own face and colours (`--app-contract-*`),
outside every slot, never the amount. A pack-paid visit's "Book" stays the app's
own primary button (comp map O3). The run checks every drawn contract button
with the kit's rules (both marks, outside every slot, no figure or currency,
the app's text face) and that "Book" is none.

**States moved: none** (100 of 100 identical with no tolerance).

## 7. The chrome and the home page cut into slots

The header, the footer, the home page's five sections (`home.hero`,
`home.services`, `home.team`, `home.visit`, `home.reviews`), a service's card
(`service.card`), a review's card (`review.card`, on the home page and the
reviews page) and the help page's text (`page.text`) are skin slots with typed
props (`src/customer/skin/props.ts`), drawn by Studio from those props alone
(`skin/studio.tsx`); the nav, the theme switch, the account link, "Book now"
and the phone menu are the page's own controls a slot places (`skin/hosts.tsx`).
The legal band, the contract button, the figures above it and the model form are
never in a slot; a rules screen has no slot in its page; an embedded frame draws
Studio's structure with no slot at all (`.lm-root[data-embed]`). The run checks
all of it on every state.

**States moved: none** (100 of 100 identical with no tolerance, but for the
day strip's antialiasing in book-time, 5 to 8 pixels from run to run).

## 8. Figures, browser keys, licences, the studio's own look

Every figure (`.lm-mono`, `.lm-mono6`, a day's number, a time, a code) reads
the app's own mono face (`--app-font-mono`), whatever a skin sets; the browser
keys carry `@<install>` on a shared host (the demo's names are unchanged); the
OFL texts ship beside the faces; the studio's logo and accent come from its
settings (`logo`, `accent`, `accent_dark`, empty in the demo), the accent held
to AA by the kit's `holdOwnerTheme`.

**States moved: none.**

## The Linux baselines remade

Measured in the Playwright image on the PC with no tolerance against A0's
baselines: 68 of 100 shots moved, exactly the union of §1, §3, §4 and §5 (the
Mac's §1 and §3 lists, plus the menu and the frame's foot). Those 68 were made
again (`--update-snapshots=all --grep` on their names); the other 32 are A0's.
Then two compare runs with the committed tolerance: 100 and 100 passed.

## 9. Legal wiring on Adminium's legal texts (LW, Adminium 0.3.86)

- **The band links only pages the studio has written** (comp map CD37, V16): the
  legal notice goes once it has text. The demo studio has written none, so the
  band and a frame's foot lose "Legal notice"; Terms, Privacy (the app's own
  words stand in), Withdrawal information and "Cancel a contract" stay. The
  legal notice page itself still opens at its address.
- **The early-start request is legal-kit's** (`EARLY_START_REQUEST`, § 356(5),
  § 357a(2) BGB): the same sense, other words in German, French, Danish, Czech,
  Arabic and Chinese, so the tick's box is a line longer or shorter there.

**States moved** (measured on the PC against the committed baselines):
legal-band (390 light en-US and ar-EG, 390 dark),
legal-notice (390), frame-inline-foot (390 ar-EG), book-pay-studio (390 ar-EG,
390 de-DE), book-tick-error (390 ar-EG): 8 shots, made again in the Playwright
image (`--update-snapshots=all --grep` on their names). The home page at 1280
(full page) shows the band too and stayed inside the committed tolerance.
Then a compare run in the image with the committed tolerance: 100 passed (53 s).

## 10. The built-in skins: Soft, Editorial and Arch (A3)

The studio may wear a built-in skin (`src/customer/skins/`, Studio settings ›
Skin); Studio stays the default, with its id and its name. Each new skin has
its own reduced table (plan 84 §7.3), 35 shots, named
`<skin>-<state>--<theme>-<width>-<lang>.png`: home, reviews and help light and
dark at 1280 and 390, the home page in Arabic at 390, the phone menu in Arabic
(V24), the footer and band at 1280 and 390, nine rules screens light at 1280
and dark at 390, and "Zahlungspflichtig buchen" at 390 in German (V24). The
demo picks the skin by its address (`?skin=<id>`, demo build only).

**New: 105 shots** (3 × 35), made in the Playwright image on the PC.

**Studio's states moved: none.** One app rule was added to `customer.css`
(`.lm-root .kit-contract` keeps `--app-font-text`, since a skin's text face
otherwise reached the contract button through `.lm-root button { inherit }`);
under Studio the two faces are the same list. The 100 Studio shots compared in
the same run: 205 passed.

## 11. The owner's theme layer and the skin pane (A4)

The studio's theme over its skin (`src/customer/theme.ts`, `brand.ts`), set in
the desk's Settings › Skin (`src/desk/screens/Skin.tsx`) and made live there:
the colours held by the skin kit's `holdOwnerTheme`, the faces and corners, the
home page's sections in the owner's order, the announcement (contract 1.1) and
the footer's own lines; and the pane's Preview, the guest pages under it with
"Preview: not live". The states are driven through the pane itself, as the owner
uses it (the demo's Preview shows its own guest side, `src/demo/desk.ts`).

**New: 22 shots**, made in the Playwright image on the PC:

- `announcement` (the line and its link above the header): 1280 light, 390 dark,
  390 Arabic; and each built-in skin's own drawing at 1280 light (Arch's below
  the header, on the page's ground): `soft-`, `editorial-`, `arch-announcement`;
- `owner-theme` (a raspberry accent, a cream page and a dark brown one at night,
  a yellow second accent, serif headings, round corners, "Visit us" first and
  the team hidden, a footer line and an Instagram link): 1280 light and dark,
  390 light; and over each built-in skin at 1280 light;
- `preview` (Arch and an unsaved announcement, under the banner): 1280 light,
  390 Arabic;
- the desk's pane, axe swept on its own panel: `skin-pane` (1280 light and dark,
  390, 390 Arabic), `skin-pane-changed` (Editorial with a grey page "Shown as" a
  readable one, 1280 light and dark), `skin-pane-problems` (a dark accent that is
  no hex and a link with no `https:`, the bar naming both, "Make it live" off:
  1280 and 390).

**States moved: none.** The theme layer writes nothing while the studio sets
nothing (the demo's settings carry every new column, empty), the announcement
and the footer's own lines draw nothing while empty, and a team member's held
tint is the sample's own (each reads at 4.5:1 as it is). The 205 earlier shots
compared in the same runs: Mac 227 passed, PC 227 passed.

## 12. The studio's pages and the customer surface's gate (A5, F4)

The studio's Landing pages drawn inside the guest pages at `/pages/<address>`
(`src/customer/screens/Page.tsx`, the skin kit's page renderer), and the
customer surface's gate drawn in place of a screen the visitor may not see
(`src/customer/screens/Gate.tsx`). The demo serves its one Landing page ("Our
story", `src/demo/pages.ts`) only when opened with `?pages=on`, and draws a gate
only with `?gate=closed|sign-in|not-member` (`src/demo/surface.ts`): opened
plainly it is the install with no Landing pages add-on and one open surface, so
no earlier state names a page or moves.

**New: 23 shots**, made in the Playwright image on the PC:

- `page` ("Our story" at `/pages/our-story`, the nav naming it as the page
  showing, the footer naming it first): 1280 light and dark, 390 light, 390
  Arabic (the page's own `lang`/`dir` inside the right-to-left page); and
  wearing each built-in skin at 1280 light and 390 dark (`soft-`, `editorial-`,
  `arch-page`);
- `page-draft` (`/pages/visiting`, a draft: the page's own 404, the nav still
  naming the live page): 1280 light;
- `gate-closed` (a surface switched off, in place of the home page: the header
  with the theme switch only, the footer naming the policy, privacy and terms,
  no hours, the legal band with "Cancel a contract"): 1280 light and dark, 390
  light, 390 Arabic; and inside each built-in skin's header and footer at 1280
  light;
- `gate-closed-terms` (the terms behind the closed gate, as on any surface):
  1280 light;
- `gate-sign-in` (a surface for signed-in customers: "Sign in to book" with the
  sign-in, the header keeping Sign in): 1280 and 390;
- `gate-not-member` (signed in, not invited: "Ask the studio to invite you",
  "Write to the studio", "Sign in with another address"): 1280 and 390.

**States moved: none.** The nav, the phone menu and the footer name pages only
while some are served, the footer drops its hours only behind a gate, and the
hosts hide only behind one. The 227 earlier shots compared in the same runs:
Mac 250 passed, PC 250 passed. `linux/` 18 MB, 250 PNGs.

## 13. How reviews go out, and who is asked (Bookings 0.2.11, Adminium 0.4.0-rc.5)

The review page tells the guest what happens to their review, as the studio's
settings say (the demo publishes at once and holds flagged ones), and how to
have it taken down; its thanks say whether it is on the site now. The desk's
Reviews screen gains the card "How reviews go out" (the site switch and the
three modes), a Delete button for the Super Admin and the Admin (the demo's
owner holds it), and the delete sheet; New booking gains the "Told about the
review e-mail" tick with its sentence to read out.

**States moved: 2**, both on the review page at 1280 light:

- `review`: the line under the box is now "It goes on our site now, as
  "Ava R."." with the studio's address to have it taken down, and the "Shown
  as" row is gone (it is said only when the review stays private);
- `review-sent-5`: "Thank you for your review" over "It's on our site now.
  Would you also review us on Google?".

**New: 6 shots**, made in the Playwright image on the PC:

- `desk-reviews` (To read, with the card "How reviews go out" beside it):
  1280 light and dark, 390 Arabic;
- `desk-review-delete` (the delete sheet: why, from the five reasons, and
  "This can't be undone"): 1280 light, 390 Arabic;
- `desk-book-told` (New booking with the review tick and its sentence): 1280
  light.

Axe sweeps each new desk state's own pane: the page for the Reviews screen,
the sheet for the other two. The 250 earlier shots compared in the same run on
the PC: 248 passed, the two above moved.

## 15. Points (0.2.17)

The demo's customer now collects points: the account page has the card "Your
points" above the packs, and a reward can go on a visit while booking.

**States moved: 1**, `account` at 1280 light: the points card.

**New: 11 shots**, made in the Playwright image on the PC:

- `account-points` (the card, scrolled to): 1280 light and dark, 390 light,
  Arabic and dark;
- `points-swap` (the sheet that asks before a swap): 1280 light, 390 Arabic;
- `book-reward` (a reward on the visit, and what the visit brings): 1280
  light and dark, 390 light and Arabic.

The 256 earlier shots compared in the same run: 255 passed, the one above
moved.

## 0.2.22 (terms, the late cancel, an Arabic button)

### States that moved
- `terms`, `gate-closed-terms`, `soft-terms`, `arch-terms`, `editorial-terms`: "with any tax already in them" in place of "no tax line".
- `policy`: guests get the difference back if they show that the studio lost less.
- `arch-page`: headings in the look's own weight, no longer thickened by the browser (the shared site kit).
- `withdraw`, `withdraw-refused`, `frame-inline-foot` (390, Arabic): the title, the button and the link say "withdraw from the contract" alike.
