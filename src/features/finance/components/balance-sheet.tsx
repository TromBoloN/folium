import { getI18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import { formatIdr } from "../lib/format-idr";
import { monthTotals, type SheetRow } from "../lib/month-sheet";
import type { Account } from "../queries";
import { accountGlyph, IconBadge } from "./money-icon";

const signed = (amount: bigint) => (amount > 0n ? `+${formatIdr(amount)}` : formatIdr(amount));

/**
 * One month's figures: where it opened, what came in and went out, what was not tracked, where it
 * closed. Only the lines that aren't zero are drawn (a month's opening is always there). Used for
 * each account and for the total.
 */
async function Figures({
  sheet,
}: {
  sheet: {
    opening: bigint;
    moneyIn: bigint;
    moneyOut: bigint;
    debts: bigint;
    transfers: bigint;
    adjustments: bigint;
    notTracked: bigint;
  };
}) {
  const { t } = await getI18n();
  const lines: { label: string; amount: bigint; tone?: "in" | "out"; always?: boolean; attention?: boolean }[] = [
    { label: t("Opening balance"), amount: sheet.opening, always: true },
    { label: t("Money in"), amount: sheet.moneyIn, tone: "in" },
    { label: t("Money out"), amount: sheet.moneyOut, tone: "out" },
    { label: t("Debts"), amount: sheet.debts },
    { label: t("Transfers"), amount: sheet.transfers },
    { label: t("Adjustments"), amount: sheet.adjustments },
    { label: t("Not tracked"), amount: sheet.notTracked, attention: true },
  ];
  return (
    <dl className="auto-grid gap-x-4 gap-y-2 text-sm [--col-min:7.5rem]">
      {lines
        .filter((line) => line.always || line.amount !== 0n)
        .map((line) => (
          <div key={line.label} className="min-w-0">
            <dt className={cn("text-xs", line.attention ? "font-medium text-warning" : "text-muted-foreground")}>
              {line.label}
            </dt>
            <dd
              className={cn(
                "amount font-medium",
                line.tone === "in" && "text-money-in",
                line.tone === "out" && "text-money-out",
              )}
            >
              {line.always ? formatIdr(line.amount) : signed(line.amount)}
            </dd>
          </div>
        ))}
    </dl>
  );
}

/**
 * The balance sheet for one month, account by account and in total (Reports). A month nothing was
 * tracked in says so instead of showing carried-over numbers as if they were real.
 */
export async function BalanceSheet({
  rows,
  accounts,
  label,
  nav,
}: {
  /** The sheet rows of the selected month only. */
  rows: readonly SheetRow[];
  accounts: readonly Account[];
  /** "March 2026" */
  label: string;
  /** The month picker. */
  nav: React.ReactNode;
}) {
  const { t } = await getI18n();
  const accountById = new Map(accounts.map((a) => [a.id, a]));
  const total = [...monthTotals(rows).values()][0];
  return (
    <section aria-labelledby="sheet-h" className="tile flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="sheet-h" className="font-medium">
          {t("{month} balance sheet", { month: label })}
        </h2>
        {nav}
      </div>
      {!total ? (
        <p className="text-muted-foreground text-sm">{t("Nothing recorded for {month}.", { month: label })}</p>
      ) : (
        <>
          <ul className="flex flex-col divide-y divide-border-soft">
            {rows.map((row) => {
              const account = accountById.get(row.accountId);
              if (!account) return null;
              return (
                <li key={row.accountId} className="flex flex-col gap-2 py-3 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="flex min-w-0 items-center gap-2">
                      <IconBadge icon={accountGlyph(account)} color={account.color} size="sm" />
                      <span className="min-w-0 font-medium text-sm">{account.name}</span>
                    </span>
                    <span
                      className={cn("amount font-display font-medium text-lg", !row.tracked && "text-muted-foreground")}
                    >
                      {formatIdr(row.closing)}
                    </span>
                  </div>
                  {row.tracked ? (
                    <Figures sheet={row} />
                  ) : (
                    <p className="text-muted-foreground text-xs">{t("No record this month")}</p>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="flex flex-col gap-2 border-border-soft border-t pt-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="font-medium text-sm">{t("All accounts")}</span>
              <span className="amount font-display font-medium text-xl">{formatIdr(total.closing)}</span>
            </div>
            <Figures sheet={total} />
          </div>
          {rows.some((row) => row.notTracked !== 0n) ? (
            <p className="text-muted-foreground text-xs">
              {t(
                "Not tracked is what changed outside the app: the balance you set for the month minus last month's closing.",
              )}
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
