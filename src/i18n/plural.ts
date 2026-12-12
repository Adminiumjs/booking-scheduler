/**
 * A `|` word's form for a count, in the language the word is written in.
 *
 * A word that counts has one form per plural category of its language, in
 * CLDR's order (zero, one, two, few, many, other), the categories being the
 * ones `Intl` names for that language: English writes two, French three,
 * Czech four, Arabic six, Chinese one. So a language the server offers writes
 * its own forms, and a word read in English takes English's. The customer
 * pages and the desk both pick their forms here.
 */

/** CLDR's plural categories, in the order translators write `|` variants. */
const CLDR_ORDER: readonly Intl.LDMLPluralRule[] = ["zero", "one", "two", "few", "many", "other"];

/** A language's plural categories in CLDR's order, as `Intl` names them; `other` alone for a tag it cannot read. */
export function pluralOrder(tag: string): Intl.LDMLPluralRule[] {
  try {
    const categories = new Intl.PluralRules(tag).resolvedOptions().pluralCategories;
    return CLDR_ORDER.filter((category) => categories.includes(category));
  } catch {
    return ["other"];
  }
}

/** The form of a `|` word for `count`, in the language the word is written in (`tag`). */
export function pluralForm(raw: string, count: number, tag: string): string {
  const variants = raw.split("|");
  let category: Intl.LDMLPluralRule = "other";
  try {
    category = new Intl.PluralRules(tag).select(count);
  } catch {
    // A tag Intl cannot read has one form.
  }
  const at = pluralOrder(tag).indexOf(category);
  return variants[at === -1 ? variants.length - 1 : Math.min(at, variants.length - 1)]!;
}
