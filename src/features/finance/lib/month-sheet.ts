import type { IsoDate } from "./local-date";

/**
 * One account's balance sheet for one month, as `account_month_sheet` returns it. Movements are
 * signed (money out is negative). `notTracked` is what happened outside the app: the opening set
 * for the month minus last month's closing carried forward.
 */
export type SheetRow = {
  accountId: string;
  /** The first day of the month. */
  month: IsoDate;
  opening: bigint;
  moneyIn: bigint;
  moneyOut: bigint;
  debts: bigint;
  transfers: bigint;
  adjustments: bigint;
  notTracked: bigint;
  closing: bigint;
  /** The month has an opening set or at least one posted row. */
  tracked: boolean;
};

export type MonthTotal = Omit<SheetRow, "accountId">;

/** The accounts' figures for each month added up. A month is tracked when any account was. */
export function monthTotals(rows: readonly SheetRow[]): Map<IsoDate, MonthTotal> {
  const totals = new Map<IsoDate, MonthTotal>();
  for (const row of rows) {
    const sum = totals.get(row.month);
    if (!sum) {
      const { accountId: _account, ...rest } = row;
      totals.set(row.month, rest);
      continue;
    }
    sum.opening += row.opening;
    sum.moneyIn += row.moneyIn;
    sum.moneyOut += row.moneyOut;
    sum.debts += row.debts;
    sum.transfers += row.transfers;
    sum.adjustments += row.adjustments;
    sum.notTracked += row.notTracked;
    sum.closing += row.closing;
    sum.tracked ||= row.tracked;
  }
  return totals;
}

/**
 * Total balance at the end of each month, from the sheets. A month nothing was tracked in (or
 * before the first account) has no total: the chart breaks there instead of guessing.
 */
export function netWorthSeries(
  rows: readonly SheetRow[],
  months: readonly IsoDate[],
): { month: IsoDate; total: bigint | null }[] {
  const totals = monthTotals(rows);
  return months.map((month) => {
    const sum = totals.get(month);
    return { month, total: sum?.tracked ? sum.closing : null };
  });
}
