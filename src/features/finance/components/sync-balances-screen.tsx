import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/features/auth/queries";
import { BALANCES_STALE_DAYS } from "@/features/dashboard/catch-up";
import { addDays, formatDate } from "@/lib/dates";
import { Tr } from "@/lib/i18n/client";
import { getI18n } from "@/lib/i18n/server";
import { ensureFinanceDefaults, lastActivityTransactionDate, listAccounts } from "../queries";
import { moneyToday } from "../queries/today";
import { SyncBalancesForm } from "./sync-balances-form";

export async function SyncBalancesScreen({ variant }: { variant: "page" | "sheet" }) {
  await requireUser();
  await ensureFinanceDefaults();
  const [{ today }, { intl }, lastLogged] = await Promise.all([moneyToday(), getI18n(), lastActivityTransactionDate()]);
  // The month a balance set here applies to, in the user's own time zone.
  const monthLabel = formatDate(`${today.slice(0, 7)}-01`, { month: "long" }, intl);
  // After a gap, say when the app last heard from you (nothing when you've been here lately).
  const lastLoggedLabel =
    lastLogged !== null && lastLogged <= addDays(today, -BALANCES_STALE_DAYS)
      ? formatDate(lastLogged, { day: "numeric", month: "long" }, intl)
      : null;
  const accounts = (await listAccounts())
    .filter((a) => !a.archived)
    .map((a) => ({
      id: a.id,
      name: a.name,
      type: a.type,
      color: a.color,
      icon: a.icon,
      balance: a.balance.toString(),
    }));

  if (variant === "sheet") {
    return <SyncBalancesForm accounts={accounts} monthLabel={monthLabel} lastLogged={lastLoggedLabel} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <BackLink href="/money">
        <Tr k="Money" />
      </BackLink>
      <PageHeader title="Update balances" description="Match your accounts to your bank and wallet apps." />
      <SyncBalancesForm accounts={accounts} monthLabel={monthLabel} lastLogged={lastLoggedLabel} />
    </div>
  );
}
