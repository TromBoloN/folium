import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { SheetRow } from "../lib/month-sheet";

/**
 * The balance sheet of every account for each month from `from` to `to` (dates in those months):
 * `account_month_sheet`, the one place the month figures are worked out. Amounts arrive as text
 * and are read as exact bigints.
 */
export const listMonthSheet = cache(async (from: string, to: string): Promise<SheetRow[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("account_month_sheet", { p_from: from, p_to: to });
  if (error) throw new Error(`Couldn't load the balance sheet: ${error.message}`);
  return data.map((r) => ({
    accountId: r.account_id,
    month: r.month_start,
    opening: BigInt(r.opening),
    moneyIn: BigInt(r.money_in),
    moneyOut: BigInt(r.money_out),
    debts: BigInt(r.debts),
    transfers: BigInt(r.transfers),
    adjustments: BigInt(r.adjustments),
    notTracked: BigInt(r.not_tracked),
    closing: BigInt(r.closing),
    tracked: r.tracked,
  }));
});
