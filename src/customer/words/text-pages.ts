/**
 * The four text pages (help, the cancellation policy, privacy and terms) from
 * the customer pages' words. Every promise reads the studio's own settings, so
 * a page can never say what the booking rules don't do: its figures fill the
 * words' holes (`{hours}`, `{hold}`, `{notice}`, `{window}`, `{deposits}`,
 * `{currency}`), and where a sentence depends on whether any service takes a
 * payment online, the words hold one sentence for each (`….deposits`,
 * `….none`).
 *
 * The words are `docs.<page>.title`, `docs.<page>.intro` and, per item, its
 * heading `docs.<page>.items.<i>.0` and its text `docs.<page>.items.<i>.1`, in
 * `translations/customer/`.
 */
import { EN, type Params, type Word } from "./index.ts";

export interface DocFacts {
  hours: number;
  hold: number;
  notice: number;
  window: number;
  /** "Root Color ($50), Balayage ($50)". */
  deposits: string;
  hasDeposits: boolean;
  currency: string;
}

export interface Doc {
  title: string;
  intro: string;
  items: [string, string][];
}

export type DocPage = "help" | "policy" | "privacy" | "terms";

const has = (key: string): key is Word => key in EN;

/** How many items a page has: as many as the English writes. */
const itemsOf = (page: DocPage): number => {
  let n = 0;
  while (has(`docs.${page}.items.${String(n)}.0`)) n += 1;
  return n;
};

/** A page in the language `say` speaks, with the studio's figures in. */
export function docOf(say: (word: Word, params?: Params) => string, page: DocPage, f: DocFacts): Doc {
  const params: Params = { hours: String(f.hours), hold: String(f.hold), notice: String(f.notice), window: String(f.window), deposits: f.deposits, currency: f.currency };
  const word = (key: string): string => {
    const plain = key;
    const switched = `${key}.${f.hasDeposits ? "deposits" : "none"}`;
    return has(plain) ? say(plain, params) : has(switched) ? say(switched, params) : "";
  };
  const items: [string, string][] = [];
  for (let i = 0; i < itemsOf(page); i += 1) items.push([word(`docs.${page}.items.${String(i)}.0`), word(`docs.${page}.items.${String(i)}.1`)]);
  return { title: word(`docs.${page}.title`), intro: word(`docs.${page}.intro`), items };
}
