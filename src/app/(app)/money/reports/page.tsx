import { ArrowDownLeft, ArrowUpRight, BarChart3, Info } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { requireUser } from "@/features/auth/queries";
import { BalanceSheet } from "@/features/finance/components/balance-sheet";
import { MonthNav } from "@/features/finance/components/money-overview";
import { PanelSkeleton } from "@/features/finance/components/money-skeletons";
import { compareMonths, resolveMonth, shiftMonth } from "@/features/finance/lib/compare-months";
import { formatIdr } from "@/features/finance/lib/format-idr";
import { addDays } from "@/features/finance/lib/local-date";
import { netWorthSeries } from "@/features/finance/lib/month-sheet";
import {
  categoryTrends,
  insights,
  monthlyInOut,
  type ReportRow,
  savingsRate,
  topPayees,
} from "@/features/finance/lib/reports";
import { OTHER, rollupByCategory, type Slice, UNCATEGORISED } from "@/features/finance/lib/rollup-by-category";
import { ensureFinanceDefaults, listAccounts, listCategories, listPostedSince } from "@/features/finance/queries";
import { listMonthSheet } from "@/features/finance/queries/month-sheet";
import { ensureRecurringGenerated, listBills } from "@/features/finance/queries/planning";
import { moneyToday } from "@/features/finance/queries/today";
import { monthBounds } from "@/features/finance/schemas/money-math";
import { formatDate } from "@/lib/dates";
import { plural } from "@/lib/i18n/core";
import { getI18n, getT } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Reports") };
}

export default function ReportsPage({ searchParams }: PageProps<"/money/reports">) {
  return (
    <SectionErrorBoundary label="Reports">
      <Suspense fallback={<PanelSkeleton label="Loading reports" rows={6} />}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </SectionErrorBoundary>
  );
}

const short = (n: bigint) => {
  const abs = n < 0n ? -n : n;
  const sign = n < 0n ? "−" : "";
  if (abs >= 1_000_000n) return `${sign}${(Number(abs) / 1_000_000).toFixed(1).replace(".0", "")}jt`;
  if (abs >= 1_000n) return `${sign}${Math.round(Number(abs) / 1_000)}rb`;
  return `${sign}${abs}`;
};

function sliceHref(slice: Slice, month: string) {
  if (slice.id === UNCATEGORISED) return `/money/transactions?category=none&kind=expense&month=${month}`;
  if (slice.id === OTHER) return `/money/transactions?kind=expense&month=${month}`;
  return `/money/transactions?category=${slice.id}&month=${month}`;
}

function sliceColor(slice: Slice) {
  if (slice.id === UNCATEGORISED) return "var(--border)";
  return slice.color ?? "var(--muted-foreground)";
}

async function Reports({ searchParams }: Pick<PageProps<"/money/reports">, "searchParams">) {
  await requireUser();
  await ensureFinanceDefaults();
  const [{ today }, params, { t, tl, intl }] = await Promise.all([moneyToday(), searchParams, getI18n()]);
  await ensureRecurringGenerated(today);
  const current = today.slice(0, 7);
  const selected = resolveMonth(typeof params.month === "string" ? params.month : undefined, current);
  const previous = shiftMonth(selected, -1);
  const months = Array.from({ length: 12 }, (_, i) => shiftMonth(selected, i - 11));
  const firstEnd = monthBounds(months[0]).from;

  const [rows, accounts, categories, bills, sheet] = await Promise.all([
    listPostedSince(addDays(firstEnd, -1)),
    listAccounts(),
    listCategories(),
    listBills(),
    listMonthSheet(`${months[0]}-01`, `${selected}-01`),
  ]);
  const report: ReportRow[] = rows;
  const inOut = monthlyInOut(report, months);
  const anything = inOut.some((m) => m.income > 0n || m.expense > 0n);
  if (!anything) {
    return (
      <EmptyState
        icon={BarChart3}
        title="Nothing to report yet"
        description="Reports fill in as you add income and spending: month by month, categories, top payees and your net worth."
      />
    );
  }
  const total = accounts.reduce((s, a) => s + a.balance, 0n);
  // From the balance sheets, so a month nothing was tracked in is a gap, not a back-calculated guess.
  const worth = netWorthSeries(
    sheet,
    months.map((m) => `${m}-01`),
  );
  const trends = categoryTrends(report, categories, selected, previous);
  const trendById = new Map(trends.map((tr) => [tr.categoryId, tr]));
  const monthRows = report.filter((r) => r.occurredOn.startsWith(selected));
  const { slices, total: monthSpent } = rollupByCategory(
    monthRows.map((r) => ({ ...r, status: "posted" })),
    categories,
  );

  const year = selected.slice(0, 4);
  const yearRows = inOut.filter((m) => m.month.startsWith(year));
  const yearIncome = yearRows.reduce((s, m) => s + m.income, 0n);
  const yearExpense = yearRows.reduce((s, m) => s + m.expense, 0n);

  const selectedSummary = inOut[inOut.length - 1];
  const prevSummary = inOut[inOut.length - 2];
  const selectedNet = selectedSummary.income - selectedSummary.expense;
  const comparison = compareMonths(selectedSummary.expense, prevSummary.expense);
  const rate = savingsRate(selectedSummary.income, selectedSummary.expense);
  const yearRate = savingsRate(yearIncome, yearExpense);

  const weekEnd = addDays(today, 7);
  const renewing = bills.filter(
    (b) => b.kind === "expense" && (b.dueOn ?? b.occurredOn) >= today && (b.dueOn ?? b.occurredOn) <= weekEnd,
  ).length;
  const prevLabel = formatDate(`${previous}-01`, { month: "long" }, intl);
  const selectedLabel = formatDate(`${selected}-01`, { month: "long", year: "numeric" }, intl);
  const prevHref = `/money/reports?month=${previous}`;
  const nextHref =
    selected < current
      ? shiftMonth(selected, 1) === current
        ? "/money/reports"
        : `/money/reports?month=${shiftMonth(selected, 1)}`
      : null;

  const notes = insights({ trends, previousLabel: prevLabel, renewingThisWeek: renewing, t });
  let maxBar = 1n;
  for (const x of inOut) for (const v of [x.income, x.expense]) if (v > maxBar) maxBar = v;
  const worthValues = worth.map((w) => (w.total === null ? null : Number(w.total)));
  const worthKnown = worthValues.filter((v): v is number => v !== null);
  const wMin = Math.min(...worthKnown, 0);
  const wMax = Math.max(...worthKnown, 0);
  const wSpan = wMax - wMin || 1;
  // Pen down at the first known month, lifted over every month with no record.
  let pen = false;
  const worthPath = worthValues
    .map((v, i) => {
      if (v === null) {
        pen = false;
        return null;
      }
      const command = pen ? "L" : "M";
      pen = true;
      return `${command}${((i / (worthValues.length - 1)) * 100).toFixed(1)} ${((1 - (v - wMin) / wSpan) * 40).toFixed(1)}`;
    })
    .filter((part): part is string => part !== null)
    .join(" ");
  const firstWorth = worth.find((w) => w.total !== null);
  const monthName = (m: string) => formatDate(`${m}-01`, { month: "short" }, intl);

  return (
    <div className="flex flex-col gap-6">
      <BalanceSheet
        rows={sheet.filter((r) => r.month === `${selected}-01`)}
        accounts={accounts}
        label={selectedLabel}
        nav={<MonthNav prevHref={prevHref} nextHref={nextHref} label={selectedLabel} />}
      />

      {/* Merged: selected month In/Out/Net + comparison + 12-month history in one section */}
      <section aria-labelledby="inout-h" className="tile flex flex-col gap-4 p-5">
        <div>
          <h2 id="inout-h" className="font-medium">
            {t("In and out, last 12 months")}
          </h2>
          <p className="text-muted-foreground text-xs">
            {selectedLabel} ·{" "}
            {rate === null ? t("No income this month") : t("Kept {n}% of this month's income", { n: rate })}
          </p>
        </div>

        <dl
          data-slot="amount-summary"
          className="auto-grid gap-x-6 gap-y-3 border-border-soft border-y py-3 text-sm [--col-min:9rem]"
        >
          <div>
            <dt className="flex items-center gap-1 text-muted-foreground text-sm">
              <ArrowDownLeft aria-hidden className="size-3.5 text-money-in" />
              {t("In")}
            </dt>
            <dd className="amount font-display font-medium text-lg text-money-in sm:text-xl">
              {formatIdr(selectedSummary.income)}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-muted-foreground text-sm">
              <ArrowUpRight aria-hidden className="size-3.5 text-money-out" />
              {t("Out")}
            </dt>
            <dd className="amount font-display font-medium text-lg text-money-out sm:text-xl">
              {formatIdr(selectedSummary.expense)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">{t("Net")}</dt>
            <dd
              className={cn(
                "amount font-display font-medium text-lg sm:text-xl",
                selectedNet < 0n && "text-money-out",
                selectedNet > 0n && "text-money-in",
              )}
            >
              {selectedNet > 0n ? `+${formatIdr(selectedNet)}` : formatIdr(selectedNet)}
            </dd>
          </div>
        </dl>
        {comparison ? (
          <p className="text-muted-foreground text-sm">
            {comparison.direction === "same"
              ? t("Spent the same as {month}.", { month: prevLabel })
              : t(comparison.direction === "more" ? "Spent {n}% more than {month}." : "Spent {n}% less than {month}.", {
                  n: comparison.percent,
                  month: prevLabel,
                })}
          </p>
        ) : null}

        <div aria-hidden className="flex h-36 items-end gap-1.5">
          {inOut.map((m) => (
            <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <div className="flex h-full w-full items-end justify-center gap-0.5">
                <span
                  className="w-1/2 max-w-3 rounded-t-sm bg-money-in"
                  style={{ height: `${Number((m.income * 100n) / maxBar)}%` }}
                />
                <span
                  className="w-1/2 max-w-3 rounded-t-sm bg-money-out"
                  style={{ height: `${Number((m.expense * 100n) / maxBar)}%` }}
                />
              </div>
              <span className="text-muted-foreground text-xs">
                <span className="sm:hidden">{monthName(m.month).slice(0, 1)}</span>
                <span className="hidden sm:inline">{monthName(m.month).slice(0, 3)}</span>
              </span>
            </div>
          ))}
        </div>
        <details>
          <summary className="cursor-pointer text-muted-foreground text-sm hover:text-foreground">
            {t("Show the numbers")}
          </summary>
          <table className="mt-2 w-full text-sm tabular-nums">
            <caption className="sr-only">{t("Income and expenses by month")}</caption>
            <thead>
              <tr className="text-left text-muted-foreground text-xs">
                <th scope="col" className="py-1 font-normal">
                  {t("Month")}
                </th>
                <th scope="col" className="py-1 text-right font-normal">
                  {t("In")}
                </th>
                <th scope="col" className="py-1 text-right font-normal">
                  {t("Out")}
                </th>
                <th scope="col" className="py-1 text-right font-normal">
                  {t("Net")}
                </th>
              </tr>
            </thead>
            <tbody>
              {[...inOut].reverse().map((m) => (
                <tr key={m.month} className="border-border-soft border-t">
                  <th scope="row" className="py-1 text-left font-normal">
                    {formatDate(`${m.month}-01`, { month: "long", year: "numeric" }, intl)}
                  </th>
                  <td className="py-1 text-right text-money-in">{formatIdr(m.income)}</td>
                  <td className="py-1 text-right text-money-out">{formatIdr(m.expense)}</td>
                  <td className={cn("py-1 text-right", m.income - m.expense < 0n && "text-money-out")}>
                    {formatIdr(m.income - m.expense)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-muted-foreground text-sm">
          <span>{t("{year} so far", { year })}</span>
          <span>
            {t("In")} <span className="amount font-medium text-money-in">{short(yearIncome)}</span>
          </span>
          <span>
            {t("Out")} <span className="amount font-medium text-money-out">{short(yearExpense)}</span>
          </span>
          {yearRate === null ? null : (
            <span>
              {t("Kept")} <span className="amount font-medium text-foreground">{yearRate}%</span>
            </span>
          )}
          <span title={t("Transfers, adjustments and debts aren't counted.")}>
            <Info aria-hidden className="size-4" />
            <span className="sr-only">{t("Transfers, adjustments and debts aren't counted.")}</span>
          </span>
        </p>
      </section>

      {notes.length > 0 ? (
        <section aria-labelledby="insights-h" className="tile flex flex-col gap-2 p-5">
          <h2 id="insights-h" className="font-medium">
            {t("Notes for this month")}
          </h2>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex flex-col gap-6">
        <section aria-labelledby="worth-h" className="tile flex flex-col gap-3 p-5">
          <h2 id="worth-h" className="font-medium">
            {t("Net worth")}
          </h2>
          <p className="amount font-display font-medium text-2xl">{formatIdr(total)}</p>
          {worthKnown.length > 1 ? (
            <svg
              aria-hidden
              data-slot="sparkline"
              viewBox="0 0 100 40"
              preserveAspectRatio="none"
              className="h-24 w-full overflow-visible"
              focusable="false"
            >
              <path
                d={worthPath}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="1.75"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          ) : null}
          {firstWorth?.total != null ? (
            <p className="text-muted-foreground text-sm">
              {t("{amount} at the end of {month}; all accounts together (money lent out not included).", {
                amount: formatIdr(firstWorth.total),
                month: formatDate(firstWorth.month, { month: "long", year: "numeric" }, intl),
              })}{" "}
              {worthKnown.length < worth.length ? t("Months with no record are left out of the line.") : null}
            </p>
          ) : null}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Merged: spending breakdown bar + share % + vs previous month trend in one card */}
        <section aria-labelledby="trends-h" className="tile flex flex-col gap-3 p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="trends-h" className="font-medium">
              {t("Categories vs {month}", { month: prevLabel })}
            </h2>
            {monthSpent > 0n ? (
              <span className="text-muted-foreground text-xs tabular-nums">{formatIdr(monthSpent)}</span>
            ) : null}
          </div>
          {slices.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("No spending this month yet.")}</p>
          ) : (
            <>
              <div aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden rounded-pill">
                {slices.map((s) =>
                  s.percent > 0 ? (
                    <span
                      key={s.id}
                      className="money-accent h-full first:rounded-l-full last:rounded-r-full"
                      style={{ width: `${s.percent}%`, "--c": sliceColor(s) } as React.CSSProperties}
                    />
                  ) : null,
                )}
              </div>
              <ul className="flex flex-col divide-y divide-border-soft text-sm">
                {slices.map((s) => {
                  const trend = trendById.get(s.id);
                  return (
                    <li key={s.id}>
                      <Link
                        href={sliceHref(s, selected)}
                        className="-mx-2 flex min-h-(--hit) flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-md px-2 py-2 transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30"
                      >
                        <span
                          aria-hidden
                          className="money-accent size-2.5 shrink-0 rounded-full"
                          style={{ "--c": sliceColor(s) } as React.CSSProperties}
                        />
                        {s.id === UNCATEGORISED ? (
                          <span className="flex min-w-0 flex-1 basis-28 flex-wrap items-baseline gap-x-2">
                            <span className="truncate text-muted-foreground">{tl(s.name)}</span>
                            <span className="font-medium text-primary text-xs underline underline-offset-2">
                              {t("Categorise")}
                            </span>
                          </span>
                        ) : (
                          <span className="min-w-0 flex-1 basis-28 truncate">
                            {s.id === OTHER ? tl(s.name) : s.name}
                          </span>
                        )}
                        <span className="amount">{formatIdr(s.amount)}</span>
                        <span className="min-w-8 text-right text-muted-foreground text-xs tabular-nums">
                          {s.percent}%
                        </span>
                        {trend ? (
                          <span
                            className={cn(
                              "min-w-20 text-right text-xs tabular-nums",
                              trend.change?.direction === "more"
                                ? "text-money-out"
                                : trend.change?.direction === "less"
                                  ? "text-money-in"
                                  : "text-muted-foreground",
                            )}
                          >
                            {trend.change === null
                              ? t("new")
                              : trend.change.direction === "same"
                                ? t("same")
                                : trend.change.direction === "more"
                                  ? t("▲ {n}% more", { n: trend.change.percent })
                                  : t("▼ {n}% less", { n: trend.change.percent })}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>

        <section aria-labelledby="payees-h" className="tile flex flex-col gap-3 p-5">
          <h2 id="payees-h" className="font-medium">
            {t("Top payees this month")}
          </h2>
          {(() => {
            const payees = topPayees(monthRows);
            return payees.length === 0 ? (
              <p className="text-muted-foreground text-sm">{t("No payees this month yet.")}</p>
            ) : (
              <ol className="flex flex-col divide-y divide-border-soft text-sm">
                {payees.map((p) => (
                  <li key={p.payee} className="flex items-center gap-3 py-2">
                    <span className="min-w-0 flex-1 truncate">{p.payee}</span>
                    <span className="text-muted-foreground text-xs">
                      {t(plural(p.count, "1 time", "{n} times"), { n: p.count })}
                    </span>
                    <span className="amount">{formatIdr(p.total)}</span>
                  </li>
                ))}
              </ol>
            );
          })()}
        </section>
      </div>
    </div>
  );
}
