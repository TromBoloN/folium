import { AlertTriangle, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Tile } from "@/components/ui/tile";
import { formatDate } from "@/lib/dates";
import { plural } from "@/lib/i18n/core";
import { getI18n, getT } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import type { SeriesPoint } from "../lib/balance-series";
import { formatIdr } from "../lib/format-idr";
import type { SafeToSpend } from "../lib/safe-to-spend";
import type { Account } from "../queries";
import { ACCOUNT_TYPE_LABELS } from "../schemas";
import { AccountBalanceInline } from "./account-balance-inline";
import { MoneyCountUp } from "./money-count-up";
import { accountGlyph, IconBadge } from "./money-icon";
import { ResetBalances } from "./reset-balances";

/** A tiny line of day-end balances. Decorative. */
function Sparkline({ points }: { points: SeriesPoint[] }) {
  if (points.length < 2) return null;
  const values = points.map((p) => Number(p.balance));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const [w, h, pad] = [100, 28, 2];
  const xy = values.map((v, i) => [
    (i / (values.length - 1)) * w,
    max === min ? h / 2 : pad + (1 - (v - min) / span) * (h - pad * 2),
  ]);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  if (max === min) {
    return (
      <svg
        aria-hidden
        data-slot="sparkline"
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        className="h-7 w-full text-border"
        focusable="false"
      >
        <path
          d={`M0 ${h / 2} L${w} ${h / 2}`}
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  }
  return (
    <svg
      aria-hidden
      data-slot="sparkline"
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className="money-ink h-7 w-full overflow-visible"
      focusable="false"
    >
      <path d={`${line} L${w} ${h} L0 ${h} Z`} fill="currentColor" opacity="0.1" />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        vectorEffect="non-scaling-stroke"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** An active account with its day-end balances for the sparkline. */
export type AccountWithSeries = { account: Account; series: SeriesPoint[] };

/**
 * The one focal block of Money: a solid Total tile (total, what's safe to spend, update balances),
 * then an account card each (name, inline balance, sparkline). A negative total is the one state
 * that isn't solid: red text on the accent fill wouldn't read, so the tile goes plain.
 */
export async function AccountCards({
  accounts,
  safe,
  firstNegative,
  today,
}: {
  accounts: AccountWithSeries[];
  safe: SafeToSpend;
  firstNegative: string | null;
  today: string;
}) {
  const { t, intl } = await getI18n();
  const total = accounts.reduce((sum, { account }) => sum + account.balance, 0n);
  const overdrawn = total < 0n;
  const notAtZero = accounts.filter(({ account }) => account.balance !== 0n).length;
  return (
    <section aria-labelledby="accounts-h" className="flex flex-col gap-4">
      <div
        style={
          overdrawn
            ? undefined
            : ({ "--solid": "var(--primary)", "--on-solid": "var(--primary-foreground)" } as React.CSSProperties)
        }
        className={cn(
          "tile reveal flex flex-wrap items-end justify-between gap-x-6 gap-y-4 p-4 sm:p-5",
          !overdrawn && "tile-solid",
        )}
      >
        <div className="flex min-w-0 flex-col gap-1.5">
          <h2 id="accounts-h" className={cn("font-medium text-sm", overdrawn && "text-muted-foreground")}>
            {t("Total balance")}
          </h2>
          <p
            data-slot="amount-total"
            className={cn("amount font-display font-medium text-figure tracking-tight", overdrawn && "text-money-out")}
          >
            <MoneyCountUp amount={total.toString()} durationMs={900} />
          </p>
          <p className="flex flex-wrap items-baseline gap-x-1.5 text-sm">
            <span>{t("Safe to spend")}</span>
            {safe.state === "left" ? (
              <>
                <span className="amount font-semibold">{formatIdr(safe.perDay)}</span>
                <span>
                  {t(plural(safe.days, "a day for {days} day", "a day for {days} days"), { days: safe.days })}
                </span>
              </>
            ) : (
              <span className={cn("flex items-center gap-1.5 font-semibold", overdrawn && "text-money-out")}>
                <AlertTriangle aria-hidden className="size-3.5 shrink-0" />
                {t("Over by {amount}", { amount: formatIdr(safe.over) })}
              </span>
            )}
          </p>
          {firstNegative ? (
            <p
              role="note"
              className={cn("flex items-start gap-1.5 font-medium text-sm", overdrawn && "text-money-out")}
            >
              <AlertTriangle aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              {firstNegative === today
                ? t("Planned bills already take you below zero.")
                : t("Below zero on {date} if nothing changes.", {
                    date: formatDate(firstNegative, { weekday: "short", day: "numeric", month: "short" }, intl),
                  })}
            </p>
          ) : null}
        </div>
        <Button asChild size="sm" variant="outline" className="text-foreground">
          <Link href="/money/sync">
            <RefreshCw aria-hidden className="size-3.5" />
            {t("Update balances")}
          </Link>
        </Button>
      </div>

      <ul className="auto-grid gap-3 [--col-min:12rem]">
        {accounts.map(({ account: a, series }, i) => {
          const negative = a.balance < 0n;
          return (
            <li key={a.id}>
              <Tile
                reveal={i + 1}
                className={cn(
                  "relative flex h-full flex-col gap-2 overflow-hidden p-4 pl-5 transition-transform duration-(--dur-fast) hover:-translate-y-0.5",
                  negative && "ring-1 ring-money-out/40",
                )}
                style={{ "--c": a.color } as React.CSSProperties}
              >
                <span aria-hidden className="money-accent absolute inset-y-0 left-0 w-1" />
                <Link
                  href={`/money/transactions?account=${a.id}`}
                  className="flex min-w-0 items-center gap-2 text-sm outline-none after:absolute after:inset-0 focus-visible:after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-ring"
                >
                  <IconBadge icon={accountGlyph(a)} color={a.color} size="sm" />
                  <span className="truncate font-medium">{a.name}</span>
                  {/* Keeps the card link's accessible name (type + balance) for screen readers and e2e. */}
                  <span className="sr-only">
                    {t(", {type}, balance {amount} ", {
                      type: t(ACCOUNT_TYPE_LABELS[a.type]),
                      amount: formatIdr(a.balance),
                    })}
                  </span>
                </Link>
                <AccountBalanceInline
                  accountId={a.id}
                  accountName={a.name}
                  balance={a.balance.toString()}
                  negative={negative}
                />
                {negative ? <span className="font-medium text-money-out text-xs">{t("Overdrawn")}</span> : null}
                <Sparkline points={series} />
              </Tile>
            </li>
          );
        })}
      </ul>
      {notAtZero > 0 ? <ResetBalances count={notAtZero} /> : null}
    </section>
  );
}

/** Previous / next month links (?month=YYYY-MM). No "next" past the current month. */
export async function MonthNav({
  prevHref,
  nextHref,
  label,
}: {
  prevHref: string;
  nextHref: string | null;
  label: string;
}) {
  const t = await getT();
  const base =
    "flex size-(--hit) items-center justify-center rounded-full border border-border-soft text-muted-foreground transition-colors duration-(--dur-fast) hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30 active:scale-95";
  return (
    <nav aria-label={t("Month: {label}", { label })} className="flex items-center gap-1">
      <Link href={prevHref} className={base} aria-label={t("Previous month")} scroll={false}>
        <ChevronLeft aria-hidden className="size-4" />
      </Link>
      {nextHref ? (
        <Link href={nextHref} className={base} aria-label={t("Next month")} scroll={false}>
          <ChevronRight aria-hidden className="size-4" />
        </Link>
      ) : (
        <span aria-hidden className={cn(base, "pointer-events-none opacity-40")}>
          <ChevronRight className="size-4" />
        </span>
      )}
    </nav>
  );
}
