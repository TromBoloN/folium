import { addDays } from "../lib/local-date";

/** "2026-02" → first and last day, leap years included. */
export function monthBounds(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  const nextFirst = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return { from: `${month}-01`, to: addDays(nextFirst, -1) };
}

/** Rows in day groups, newest day first, keeping the given order inside a day. */
export function groupByDay<T extends { occurredOn: string }>(rows: readonly T[]): { date: string; rows: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const row of rows) groups.set(row.occurredOn, [...(groups.get(row.occurredOn) ?? []), row]);
  return [...groups].sort((a, b) => b[0].localeCompare(a[0])).map(([date, list]) => ({ date, rows: list }));
}

/** Income and expense totals (transfers and adjustments don't count as money in or out). */
export function monthTotals(rows: readonly { kind: string; amount: bigint }[]): { income: bigint; expense: bigint } {
  let income = 0n;
  let expense = 0n;
  for (const r of rows) {
    if (r.kind === "income") income += r.amount;
    else if (r.kind === "expense") expense += r.amount;
  }
  return { income, expense };
}
