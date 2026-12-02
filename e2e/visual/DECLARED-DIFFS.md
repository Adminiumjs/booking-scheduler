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
