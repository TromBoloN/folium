import { describe, expect, it } from "vitest";
import { monthTotals, netWorthSeries, type SheetRow } from "./month-sheet";

const row = (accountId: string, month: string, over: Partial<SheetRow> = {}): SheetRow => ({
  accountId,
  month,
  opening: 0n,
  moneyIn: 0n,
  moneyOut: 0n,
  debts: 0n,
  transfers: 0n,
  adjustments: 0n,
  notTracked: 0n,
  closing: 0n,
  tracked: false,
  ...over,
});

describe("monthTotals", () => {
  it("adds the accounts up per month and doesn't touch the rows it was given", () => {
    const a = row("a", "2026-10-01", { opening: 100n, moneyIn: 50n, closing: 150n, tracked: true });
    const b = row("b", "2026-10-01", { opening: 20n, moneyOut: -5n, notTracked: 3n, closing: 15n });
    const totals = monthTotals([a, b, row("a", "2026-11-01", { opening: 150n, closing: 150n })]);
    expect(totals.get("2026-10-01")).toMatchObject({
      opening: 120n,
      moneyIn: 50n,
      moneyOut: -5n,
      notTracked: 3n,
      closing: 165n,
      tracked: true,
    });
    expect(totals.get("2026-11-01")).toMatchObject({ opening: 150n, closing: 150n, tracked: false });
    expect(a.opening).toBe(100n);
  });

  it("is tracked when any account was", () => {
    const totals = monthTotals([row("a", "2026-10-01"), row("b", "2026-10-01", { tracked: true })]);
    expect(totals.get("2026-10-01")?.tracked).toBe(true);
  });
});

describe("netWorthSeries", () => {
  const rows = [
    row("a", "2026-09-01", { closing: 100n, tracked: true }),
    row("b", "2026-09-01", { closing: 40n }),
    row("a", "2026-10-01", { closing: 100n }),
    row("b", "2026-10-01", { closing: 40n }),
    row("a", "2026-11-01", { closing: 90n, tracked: true }),
    row("b", "2026-11-01", { closing: 40n }),
  ];

  it("is the total closing of each tracked month", () => {
    expect(netWorthSeries(rows, ["2026-09-01", "2026-11-01"])).toEqual([
      { month: "2026-09-01", total: 140n },
      { month: "2026-11-01", total: 130n },
    ]);
  });

  it("breaks the line where nothing was tracked, instead of drawing a flat guess", () => {
    expect(netWorthSeries(rows, ["2026-10-01"])).toEqual([{ month: "2026-10-01", total: null }]);
  });

  it("has no total before the first account or past the data", () => {
    expect(netWorthSeries(rows, ["2026-08-01", "2026-12-01"])).toEqual([
      { month: "2026-08-01", total: null },
      { month: "2026-12-01", total: null },
    ]);
  });
});
