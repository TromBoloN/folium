import { describe, expect, it } from "vitest";
import { resetItems } from "./reset-balances";

const account = (id: string, balance: bigint, archived = false) => ({ id, balance, archived });

describe("resetItems", () => {
  it("targets Rp 0 for every account that has money in it", () => {
    expect(resetItems([account("cash", 150_000n), account("bank", 2_000_000n)])).toEqual([
      { account_id: "cash", real_balance: 0 },
      { account_id: "bank", real_balance: 0 },
    ]);
  });

  it("includes an overdrawn account, since it isn't at 0 either", () => {
    expect(resetItems([account("card", -75_000n)])).toEqual([{ account_id: "card", real_balance: 0 }]);
  });

  it("leaves out accounts already at 0 and archived ones", () => {
    expect(resetItems([account("empty", 0n), account("old", 500_000n, true), account("cash", 10n)])).toEqual([
      { account_id: "cash", real_balance: 0 },
    ]);
  });

  it("returns nothing when there's nothing to reset", () => {
    expect(resetItems([])).toEqual([]);
    expect(resetItems([account("empty", 0n)])).toEqual([]);
  });
});
