import { ChevronRight, Pause, Plus, Repeat } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/features/auth/queries";
import { BillRow } from "@/features/finance/components/bills";
import { ListRowsSkeleton } from "@/features/finance/components/money-skeletons";
import { formatIdr } from "@/features/finance/lib/format-idr";
import { addDays } from "@/features/finance/lib/local-date";
import { cadenceLabel, monthlyEquivalent } from "@/features/finance/lib/recurrence";
import { RULE_TEMPLATES } from "@/features/finance/lib/rule-templates";
import { ensureFinanceDefaults, listCategories } from "@/features/finance/queries";
import { ensureRecurringGenerated, listBills, listPaidFromRules, listRules } from "@/features/finance/queries/planning";
import { moneyToday } from "@/features/finance/queries/today";
import { monthBounds } from "@/features/finance/schemas/money-math";
import { formatDate } from "@/lib/dates";
import { getI18n, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Recurring") };
}

export default function RecurringPage() {
  return (
    <SectionErrorBoundary label="Recurring">
      <Suspense fallback={<ListRowsSkeleton rows={5} label="Loading recurring" />}>
        <Recurring />
      </Suspense>
    </SectionErrorBoundary>
  );
}

function Group({ title, children, count }: { title: string; children: React.ReactNode; count: number }) {
  if (count === 0) return null;
  return (
    <section className="flex flex-col gap-1.5" aria-label={title}>
      <h2 className="px-1 font-medium text-sm">
        {title} <span className="text-muted-foreground">· {count}</span>
      </h2>
      <ul className="tile flex flex-col divide-y divide-border-soft overflow-hidden">{children}</ul>
    </section>
  );
}

async function Recurring() {
  await requireUser();
  await ensureFinanceDefaults();
  const { today } = await moneyToday();
  await ensureRecurringGenerated(today);
  const { from, to: monthEnd } = monthBounds(today.slice(0, 7));
  const [bills, rules, categories, paid, { t, intl }] = await Promise.all([
    listBills(),
    listRules(),
    listCategories(),
    listPaidFromRules(from, monthEnd),
    getI18n(),
  ]);
  const weekEnd = addDays(today, 7);
  const overdue = bills.filter((b) => (b.dueOn ?? b.occurredOn) < today);
  const thisWeek = bills.filter((b) => (b.dueOn ?? b.occurredOn) >= today && (b.dueOn ?? b.occurredOn) <= weekEnd);
  const laterMonth = bills.filter((b) => (b.dueOn ?? b.occurredOn) > weekEnd && (b.dueOn ?? b.occurredOn) <= monthEnd);
  const paused = rules.filter((r) => !r.active || (r.pausedUntil && r.pausedUntil >= today));

  const outgoing = (k: string) => k === "expense";
  const fixedMonthly = rules
    .filter((r) => r.active && outgoing(r.kind))
    .reduce((s, r) => s + monthlyEquivalent(r.amount, r.cadence, r.intervalCount), 0n);
  const paidThisMonth = paid.filter((t) => outgoing(t.kind)).reduce((s, t) => s + t.amount, 0n);
  const remainingThisMonth = bills
    .filter((b) => outgoing(b.kind) && (b.dueOn ?? b.occurredOn) <= monthEnd)
    .reduce((s, b) => s + b.amount, 0n);
  const next30 = bills
    .filter(
      (b) => outgoing(b.kind) && (b.dueOn ?? b.occurredOn) >= today && (b.dueOn ?? b.occurredOn) <= addDays(today, 30),
    )
    .reduce((s, b) => s + b.amount, 0n);

  return (
    <div className="flex flex-col gap-6">
      {rules.length > 0 ? (
        <section aria-labelledby="still-to-pay-h" className="flex flex-col gap-1">
          <h2 id="still-to-pay-h" className="text-muted-foreground text-sm">
            {t("Still to pay this month")}
          </h2>
          <p className="amount font-display font-medium text-figure">{formatIdr(remainingThisMonth)}</p>
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="text-muted-foreground">{t("Next 30 days")}</span>
            <span className="amount font-medium">{formatIdr(next30)}</span>
          </p>
          <details className="group mt-1">
            <summary className="flex min-h-(--hit) w-fit cursor-pointer list-none items-center gap-1.5 rounded-md text-muted-foreground text-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30">
              {t("Monthly totals")}
              <ChevronRight aria-hidden className="size-4 transition-transform group-open:rotate-90" />
            </summary>
            <dl className="grid grid-cols-[auto_auto] justify-start gap-x-6 gap-y-1 text-sm">
              <dt className="text-muted-foreground">{t("Fixed per month")}</dt>
              <dd className="amount font-medium">{formatIdr(fixedMonthly)}</dd>
              <dt className="text-muted-foreground">{t("Paid this month")}</dt>
              <dd className="amount font-medium">{formatIdr(paidThisMonth)}</dd>
            </dl>
          </details>
        </section>
      ) : null}

      <section aria-labelledby="templates-h" className="flex flex-col gap-2">
        <h2 id="templates-h" className="px-1 font-medium text-sm">
          {t("Start from a template")}
        </h2>
        <ul className="flex flex-wrap gap-2">
          {RULE_TEMPLATES.map((tpl) => (
            <li key={tpl.key}>
              <Link
                href={`/money/recurring/new?template=${tpl.key}`}
                className="inline-flex min-h-(--hit) items-center gap-1.5 rounded-lg border border-border bg-surface-1 px-3 py-1.5 text-sm transition-colors duration-(--dur-fast) hover:border-foreground/25 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30 active:scale-95"
              >
                <Plus aria-hidden className="size-3.5" />
                {t(tpl.label)}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {rules.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="Nothing recurring yet"
          description="Add kos, UKT, subscriptions or your allowance once. They show up here when they're due and count toward what's safe to spend."
        >
          <Button asChild size="sm">
            <Link href="/money/recurring/new?template=kos">{t("Add your kos")}</Link>
          </Button>
        </EmptyState>
      ) : (
        <>
          <Group title={t("Overdue")} count={overdue.length}>
            {overdue.map((b) => (
              <BillRow key={b.id} bill={b} today={today} categories={categories} />
            ))}
          </Group>
          <Group title={t("Due this week")} count={thisWeek.length}>
            {thisWeek.map((b) => (
              <BillRow key={b.id} bill={b} today={today} categories={categories} />
            ))}
          </Group>
          <Group title={t("Later this month")} count={laterMonth.length}>
            {laterMonth.map((b) => (
              <BillRow key={b.id} bill={b} today={today} categories={categories} />
            ))}
          </Group>
          {overdue.length + thisWeek.length + laterMonth.length === 0 ? (
            <p className="px-1 text-muted-foreground text-sm">{t("Nothing left to pay this month.")}</p>
          ) : null}

          <section aria-labelledby="rules-h" className="flex flex-col gap-1.5">
            <h2 id="rules-h" className="px-1 font-medium text-sm">
              {t("All recurring")} <span className="text-muted-foreground">· {rules.length}</span>
            </h2>
            <ul className="tile flex flex-col divide-y divide-border-soft overflow-hidden">
              {rules.map((r) => {
                const isPaused = paused.includes(r);
                return (
                  <li key={r.id} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="flex min-w-0 flex-1 flex-col">
                      <Link href={`/money/recurring/${r.id}`} className="truncate font-medium text-sm hover:underline">
                        {r.name}
                      </Link>
                      <span className="text-muted-foreground text-xs">
                        {cadenceLabel(r, t)}
                        {r.instalmentsTotal ? t(" · {n} payments", { n: r.instalmentsTotal }) : ""}
                        {isPaused
                          ? r.pausedUntil
                            ? t(" · paused until {date}", {
                                date: formatDate(r.pausedUntil, { day: "numeric", month: "short" }, intl),
                              })
                            : t(" · paused")
                          : ""}
                      </span>
                    </div>
                    {isPaused ? <Pause aria-label={t("Paused")} className="size-4 text-muted-foreground" /> : null}
                    <span className="amount shrink-0 font-medium text-sm">
                      {r.isEstimate ? "~" : null}
                      {formatIdr(r.amount)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
