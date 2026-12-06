import { type BalanceChange, balanceChangesSchema } from "../schemas";

/**
 * The changes a balance action returned as text (form results are strings), for Undo.
 * Unreadable text gives no changes, so no Undo is offered rather than a wrong one.
 */
export function parseBalanceChanges(text: string): BalanceChange[] {
  try {
    const parsed = balanceChangesSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}
