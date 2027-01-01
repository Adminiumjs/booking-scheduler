/** A sum typed the way people of eight languages type it, read as the one Adminium takes. */
import { describe, expect, it } from "vitest";

import { amountKeys, amountTyped, percentTyped } from "./format.ts";

const read = (value: string, currency = "USD") => amountTyped(amountKeys(value), currency);

describe("a sum somebody typed", () => {
  it("takes a comma and a point for the cents", () => {
    expect(["1,50", "1.50", "$1.50", "1,5 €", ".5", ",50", "12", "007"].map((v) => read(v))).toEqual(["1.50", "1.50", "1.50", "1.5", "0.5", "0.50", "12", "7"]);
  });

  it("takes either for the thousands when three digits follow, never for a sum a thousand times smaller", () => {
    expect(["1,250", "1.250", "1,250.50", "1.250,50", "1 250,50", "1,234,567", "1.234.567,8"].map((v) => read(v))).toEqual(["1250", "1250", "1250.50", "1250.50", "1250.50", "1234567", "1234567.8"]);
  });

  it("reads Arabic, Persian and full-width digits with their own marks", () => {
    expect(["١٢٫٥٠", "١٬٢٥٠", "۱۲٫۵", "１２．５０"].map((v) => read(v))).toEqual(["12.50", "1250", "12.5", "12.50"]);
  });

  it("knows the currency's coin: none for yen, three places for Kuwaiti dinars", () => {
    expect([read("1,250", "JPY"), read("1.5", "JPY"), read("1,250", "KWD"), read("1.2505", "KWD")]).toEqual(["1250", null, "1.250", null]);
  });

  it("refuses what is no sum", () => {
    expect(["", ".", "1.505.2", "1,50,5", "12,34.5", "1.2345", "abc", "-7", "−7,50"].map((v) => amountTyped(v, "USD"))).toEqual([null, null, null, null, null, null, null, null, null]);
  });
});

describe("a tax rate somebody typed", () => {
  it("takes a comma and a point, and three decimals are never thousands", () => {
    expect(["19", "8,875", "8.875", "7,7", "0", "٥"].map(percentTyped)).toEqual(["19", "8.875", "8.875", "7.7", "0", "5"]);
  });

  it("refuses what is no rate", () => {
    expect(["", "8.8755", "51", "1900", ",", "-7", "−7"].map(percentTyped)).toEqual([null, null, null, null, null, null, null]);
  });
});
