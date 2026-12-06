import { describe, expect, it } from "vitest";
import { parseBalanceChanges } from "./balance-changes";

const id = "11111111-1111-4111-8111-111111111111";

describe("parseBalanceChanges", () => {
  it("reads what set_month_balances returned, with the opening it replaced or none", () => {
    const text = JSON.stringify([
      { account_id: id, month_start: "2026-12-01", previous: "1200000" },
      { account_id: id, month_start: "2026-12-01", previous: null },
    ]);
    expect(parseBalanceChanges(text)).toEqual([
      { account_id: id, month_start: "2026-12-01", previous: "1200000" },
      { account_id: id, month_start: "2026-12-01", previous: null },
    ]);
  });

  it("accepts a negative previous opening (an overdrawn account)", () => {
    expect(
      parseBalanceChanges(JSON.stringify([{ account_id: id, month_start: "2026-12-01", previous: "-5000" }])),
    ).toHaveLength(1);
  });

  it("gives no changes for anything it can't trust, so no wrong Undo is offered", () => {
    expect(parseBalanceChanges("")).toEqual([]);
    expect(parseBalanceChanges("not json")).toEqual([]);
    expect(
      parseBalanceChanges(JSON.stringify([{ account_id: "x", month_start: "2026-12-01", previous: null }])),
    ).toEqual([]);
    expect(
      parseBalanceChanges(JSON.stringify([{ account_id: id, month_start: "2026-12-15x", previous: null }])),
    ).toEqual([]);
    expect(
      parseBalanceChanges(JSON.stringify([{ account_id: id, month_start: "2026-12-01", previous: "12.5" }])),
    ).toEqual([]);
  });
});
