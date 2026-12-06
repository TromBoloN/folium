/** The note stored on each adjustment a reset adds, so the history says what happened. */
export const RESET_NOTE = "Reset to Rp 0";

/**
 * What a reset to Rp 0 sends to `sync_account_balances`: one target of 0 for every
 * account that isn't archived and doesn't already sit at 0 (an overdrawn one counts).
 * Nothing is deleted; the database adds one silent adjustment per account that brings it to 0.
 */
export function resetItems(accounts: readonly { id: string; balance: bigint; archived: boolean }[]) {
  return accounts
    .filter((a) => !a.archived && a.balance !== 0n)
    .map((a) => ({ account_id: a.id, real_balance: 0, note: RESET_NOTE }));
}
