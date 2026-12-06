/**
 * What a reset to Rp 0 sends to `set_month_balances`: a target of 0 for every account that isn't
 * archived and doesn't already sit at 0 (an overdrawn one counts). Nothing is deleted and no
 * transaction is added; this month's opening is set so each of them reads 0.
 */
export function resetItems(accounts: readonly { id: string; balance: bigint; archived: boolean }[]) {
  return accounts.filter((a) => !a.archived && a.balance !== 0n).map((a) => ({ account_id: a.id, real_balance: 0 }));
}
