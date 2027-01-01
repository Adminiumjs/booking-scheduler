/** What a service costs, asks and is taxed at, as the owner types it on the service's sheet. */
import { describe, expect, it } from "vitest";

import { serviceMoney } from "./Sheets.tsx";

const FORM = { price: "78", online: "none", deposit: "", taxRate: "" };

describe("sums typed on a service", () => {
  it("take a comma for the cents", () => {
    expect(serviceMoney({ price: "1,50", online: "deposit", deposit: "0,75", taxRate: "8,875" }, "EUR")).toEqual({ bad: {}, values: { price: "1.50", deposit: "0.75", tax_rate: "8.875" } });
  });

  it("leave the deposit and the tax rate empty where there is none, and a free service costs nothing", () => {
    expect(serviceMoney({ ...FORM, price: "0", deposit: "20" }, "USD")).toEqual({ bad: {}, values: { price: "0", deposit: null, tax_rate: null } });
  });

  it("refuse what can't be read, a deposit past the price, and a rate past 50", () => {
    expect(serviceMoney({ ...FORM, price: "" }, "USD").bad).toEqual({ price: true });
    expect(serviceMoney({ price: "1,50", online: "deposit", deposit: "1,51", taxRate: "1900" }, "USD").bad).toEqual({ deposit: true, taxRate: true });
  });
});
