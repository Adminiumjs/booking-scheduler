import { readFileSync } from "node:fs";

import { expect, it } from "vitest";

import { AGAIN, againWords } from "./again.ts";
import { LOCALE_TAGS } from "./i18n/locales.ts";

it("the words of a start that failed are the translations' own, in every language", () => {
  expect(Object.keys(AGAIN)).toHaveLength(LOCALE_TAGS.length);
  for (const tag of LOCALE_TAGS) {
    const words = JSON.parse(readFileSync(new URL(`../translations/customer/${tag}.json`, import.meta.url), "utf8")) as Record<string, string>;
    expect(againWords([tag]), tag).toEqual([words["catch.title"], words["catch.body"], words["catch.again"]]);
  }
  expect([againWords(["nl", "de-AT", "en"])[2], againWords([])[2]]).toEqual(["Neu laden", "Load again"]);
});
