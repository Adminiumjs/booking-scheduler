// SPDX-License-Identifier: AGPL-3.0-only
/**
 * THIS APP'S WORDS: WHERE THEY WERE, AND WHICH PART EACH GOES TO.
 *
 * `convert.mjs` reads this. The other scripts here are the same in every app;
 * an app that copies them writes its own of this file.
 */

/** The customer pages' modules, one per language, by a short name (the English one is `en.ts`). */
const CUSTOMER_FILES = {
  'en.ts': 'en-US',
  'de.ts': 'de-DE',
  'fr.ts': 'fr-FR',
  'da.ts': 'da-DK',
  'cs.ts': 'cs-CZ',
  'ar.ts': 'ar-EG',
  'zh-CN.ts': 'zh-CN',
  'zh-TW.ts': 'zh-TW',
};

/** The desk's modules, one per language by its tag, with the English beside their folder. */
const DESK_FILES = {
  '../en.ts': 'en-US',
  'de-DE.ts': 'de-DE',
  'fr-FR.ts': 'fr-FR',
  'da-DK.ts': 'da-DK',
  'cs-CZ.ts': 'cs-CZ',
  'ar-EG.ts': 'ar-EG',
  'zh-CN.ts': 'zh-CN',
  'zh-TW.ts': 'zh-TW',
};

export default {
  /** `|` plural forms, one per plural category of the language. */
  plural: 'pipe',

  /**
   * The plural categories the app's own runtimes (the customer pages' and the desk's, the same table) wrote each
   * language's `|` forms in before the folder (their `PLURAL_ORDER`): a word moves with every category given the form
   * that runtime showed (`pipe.mjs`).
   */
  pluralOrder: {
    'en-US': ['one', 'other'],
    'de-DE': ['one', 'other'],
    'fr-FR': ['one', 'other'],
    'da-DK': ['one', 'other'],
    'cs-CZ': ['one', 'few', 'other'],
    'zh-CN': ['other'],
    'zh-TW': ['other'],
    'ar-EG': ['zero', 'one', 'two', 'few', 'many', 'other'],
  },

  /**
   * The screens' words before the folder. The customer pages kept theirs as one module per language (layout
   * `per-language`), with their legal words in an area module of their own (layout `areas`, under `law.`, since two
   * of its keys are also the pages' own) and the four text pages as functions of the studio's figures (layout
   * `templates`). The desk kept one module per language too, with the skin screen's words laid over each.
   */
  screens: [
    {
      layout: 'per-language',
      dir: 'src/customer/words',
      area: 'customer',
      files: CUSTOMER_FILES,
      others: ['index.ts', 'legal.ts', 'docs.ts', 'docs.de.ts', 'docs.fr.ts', 'docs.da.ts', 'docs.cs.ts', 'docs.ar.ts', 'docs.zh-CN.ts', 'docs.zh-TW.ts'],
    },
    { layout: 'areas', dir: 'src/customer/words', areas: ['legal'], prefix: 'law.' },
    {
      layout: 'templates',
      file: 'src/customer/words/docs.ts',
      sets: 'docWords',
      prefix: 'docs',
      holes: ['hours', 'hold', 'notice', 'window', 'deposits', 'currency'],
      switches: { hasDeposits: { true: 'deposits', false: 'none' } },
    },
    {
      layout: 'per-language',
      dir: 'src/desk/i18n/locales',
      area: 'desk',
      files: DESK_FILES,
      merge: [{ file: 'src/desk/i18n/skin.ts', name: 'SKIN_WORDS' }],
    },
  ],

  /**
   * Each key's part by the area it was written in: the customer pages and the desk never read each other's words
   * (two runtimes, two bundles), so where a key was written is where it is shown.
   */
  areaParts: { areas: { customer: 'customer', legal: 'customer', docs: 'customer', desk: 'staff' }, other: 'shared' },

  /**
   * The manifest's labels before the folder: modules keyed by the English label (layout `english-keyed`). The legal
   * module words "From the waiting list" for the bookings' own formula column (`shown_from_list`), which the
   * general module words for the waiting-list link: it is keyed by that place, and the column asks for it there.
   */
  manifest: {
    layout: 'english-keyed',
    places: { 'src/manifest/words-legal.ts': { 'From the waiting list': 'table:bookings.shown_from_list' } },
    modules: [
      { file: 'src/manifest/words.ts', name: 'WORDS' },
      { file: 'src/manifest/words-legal.ts', name: 'LEGAL_WORDS' },
      { file: 'src/manifest/words-theme.ts', name: 'THEME_WORDS' },
    ],
  },

  /** Where keys are looked for, were parts decided by usage (they are not: `areaParts`). */
  scan: { root: 'src', skip: ['src/customer/words', 'src/desk/i18n', 'src/manifest', 'src/testing', 'src/contract'] },
  sides: { customer: ['src/customer/'], staff: ['src/desk/'] },

  /** No review ledger: the app kept none before the folder, so there is no `translations/status/` to write. */
  status: undefined,

  /**
   * Keys nobody may change on a server in the languages the app ships. The three lines of the box for texts on the
   * booking form (the consent log keeps them as the wording the guest saw, `TEXT_BOX` in `src/manifest/texts.ts`,
   * built from these), the box's "no review request" line beside it, and Bookings' own two legal lines (under the
   * early-start tick, and that the legal right of withdrawal stays), and joining a membership's button ("Join and pay",
   * the law's "Zahlungspflichtig bestellen") and the line under its early-start tick. A first run writes these into
   * `index.json`; after that the folder's own list stands.
   */
  locked: ['textBox', 'textBoxSub', 'textBoxOptional', 'noReview', 'law.earlyRequired', 'law.rightStays', 'law.joinPay', 'law.earlyRequiredJoin'],

  /** Keys read on signed-out screens, or announced: none named. */
  sensitive: [],
  accessibleNames: [],
};
