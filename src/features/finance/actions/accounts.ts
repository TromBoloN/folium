"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { type ActionResult, type FormState, fieldErrorsFrom, formValues, fromSheet } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "../../auth/queries";
import { markBalancesChecked } from "../../settings/actions";
import { getSettings } from "../../settings/queries";
import { localDateFor } from "../lib/local-date";
import { resetItems } from "../lib/reset-balances";
import { listAccounts } from "../queries";
import {
  accountFormSchema,
  type BalanceChange,
  balanceChangesSchema,
  realBalanceSchema,
  signedAmount,
} from "../schemas";

function refresh() {
  revalidatePath("/money", "layout");
  revalidatePath("/");
}

export async function saveAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const values = formValues(formData);
  const parsed = accountFormSchema.safeParse({
    name: formData.get("name") ?? "",
    type: formData.get("type") ?? "",
    color: formData.get("color") ?? "",
    icon: formData.get("icon") ?? "",
    openingBalance: formData.get("openingBalance") ?? "",
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: "Check the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
      values,
    };
  }
  const a = parsed.data;
  const row = {
    name: a.name,
    type: a.type,
    color: a.color,
    icon: a.icon,
    is_spendable: formData.get("isSpendable") === "on",
  };
  const id = z.uuid().safeParse(formData.get("id"));
  const supabase = await createClient();
  // The starting balance is only set when an account is created; after that a balance is set
  // per month ("Set balance"), so editing an account never rewrites it.
  const { error } = id.success
    ? await supabase.from("accounts").update(row).eq("id", id.data)
    : await supabase.from("accounts").insert({ ...row, opening_balance: Number(a.openingBalance) });
  if (error) {
    console.error("[finance] account", error.code, error.message);
    const message =
      error.code === "23505"
        ? "You already have an account with that name."
        : "Couldn't save the account. Please try again.";
    return { ok: false, error: message, fieldErrors: error.code === "23505" ? { name: message } : undefined, values };
  }
  refresh();
  redirect("/money/accounts");
}

export async function setAccountArchived(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "That account no longer exists." };
  const supabase = await createClient();
  const archive = formData.get("archive") === "true";
  const { error } = await supabase
    .from("accounts")
    .update({ archived_at: archive ? new Date().toISOString() : null })
    .eq("id", id.data);
  if (error) return { ok: false, error: "Couldn't update the account. Please try again." };
  refresh();
  return { ok: true };
}

function parseReal(formData: FormData) {
  return realBalanceSchema.safeParse({ accountId: formData.get("accountId"), real: formData.get("real") ?? "" });
}

/**
 * Sets real balances through `set_month_balances`. For each account it writes this month's
 * opening so the account reads exactly the real balance (the client sends the real balance,
 * never the difference, so a double tap changes nothing). No transaction is added: the gap from
 * what was tracked shows on the balance sheet as "not tracked". Returns what changed, with the
 * opening each change replaced, for Undo.
 */
async function setBalances(items: { account_id: string; real_balance: number }[]) {
  const { preferences } = await getSettings();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_month_balances", {
    p_items: items,
    p_today: localDateFor(new Date(), preferences.timeZone),
  });
  if (error) return { ok: false as const, code: error.code, message: error.message };
  const changes = balanceChangesSchema.safeParse(data);
  if (!changes.success) return { ok: false as const, code: "unexpected", message: changes.error.message };
  return { ok: true as const, changes: changes.data };
}

/** "Set balance" on an account's page: from this month on, the account reads what the bank shows. */
export async function setAccountBalance(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const values = formValues(formData);
  const parsed = parseReal(formData);
  if (!parsed.success)
    return {
      ok: false,
      error: "Enter the balance your bank app shows.",
      fieldErrors: { real: parsed.error.issues[0]?.message ?? "" },
      values,
    };
  const result = await setBalances([{ account_id: parsed.data.accountId, real_balance: Number(parsed.data.real) }]);
  if (!result.ok) {
    if (result.code === "P0002") return { ok: false, error: "That account no longer exists.", values };
    console.error("[finance] set balance", result.code, result.message);
    return { ok: false, error: "Couldn't update the balance. Please try again.", values };
  }
  refresh();
  redirect(`/money/accounts/${parsed.data.accountId}?matched=1`);
}

/**
 * Update balances (/money/sync): the client sends the real balance of each account the user
 * filled in; blank ones are left alone. Also stamps balancesCheckedOn.
 */
export async function syncBalances(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const values = formValues(formData);
  const rawIds = formData.getAll("accountId").filter((v): v is string => typeof v === "string");
  const uniqueIds = [...new Set(rawIds)].filter((id) => z.uuid().safeParse(id).success);

  const items: { account_id: string; real_balance: number }[] = [];
  const fieldErrors: Record<string, string> = {};

  for (const id of uniqueIds) {
    const rawReal = String(formData.get(`real:${id}`) ?? "").trim();
    if (!rawReal) continue;
    const parsedReal = signedAmount.safeParse(rawReal);
    if (!parsedReal.success) {
      fieldErrors[`real:${id}`] = parsedReal.error.issues[0]?.message ?? "Enter an amount like 25.000, 25k or 1,5jt.";
      continue;
    }
    items.push({ account_id: id, real_balance: Number(parsedReal.data) });
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, error: "Check the highlighted fields.", fieldErrors, values };
  }

  let changes: BalanceChange[] = [];
  if (items.length > 0) {
    const result = await setBalances(items);
    if (!result.ok) {
      if (result.code === "P0002") return { ok: false, error: "One of those accounts no longer exists.", values };
      console.error("[finance] update balances", result.code, result.message);
      return { ok: false, error: "Couldn't update the balances. Please try again.", values };
    }
    changes = result.changes;
  }

  await markBalancesChecked();
  refresh();
  if (fromSheet(formData)) {
    return { ok: true, result: { changes: JSON.stringify(changes), count: String(changes.length) } };
  }
  redirect("/money");
}

/** Inline set-balance on an account card: one account, with the changes for Undo. */
export async function setAccountBalanceInline(input: {
  accountId: string;
  real: string;
}): Promise<ActionResult<{ changes: BalanceChange[]; balance: string }>> {
  await requireUser();
  const parsed = realBalanceSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter an amount like 25.000, 25k or 1,5jt." };
  }
  const result = await setBalances([{ account_id: parsed.data.accountId, real_balance: Number(parsed.data.real) }]);
  if (!result.ok) {
    if (result.code === "P0002") return { ok: false, error: "That account no longer exists." };
    console.error("[finance] inline balance", result.code, result.message);
    return { ok: false, error: "Couldn't update the balance. Please try again." };
  }
  await markBalancesChecked();
  refresh();
  return { ok: true, data: { changes: result.changes, balance: parsed.data.real.toString() } };
}

/**
 * Quick reset: every account to Rp 0, with the history left alone. It sets this month's opening
 * so each account that isn't already at 0 reads 0 (see `setBalances`), so Reports and Budgets are
 * unaffected and `undoBalanceChange` puts the openings back. It takes no input: the accounts and
 * their balances are read here, never trusted from the client.
 */
export async function resetBalances(_prev: FormState): Promise<FormState> {
  await requireUser();
  const items = resetItems(await listAccounts());
  if (items.length === 0) return { ok: true, result: { changes: "[]", count: "0" } };
  const result = await setBalances(items);
  if (!result.ok) {
    console.error("[finance] reset balances", result.code, result.message);
    return { ok: false, error: "Couldn't reset the balances. Please try again." };
  }
  refresh();
  return { ok: true, result: { changes: JSON.stringify(result.changes), count: String(result.changes.length) } };
}

/** Undo for the actions above: put each month opening back, or remove the one that wasn't there. */
export async function undoBalanceChange(changes: BalanceChange[]): Promise<ActionResult> {
  await requireUser();
  const parsed = balanceChangesSchema.min(1).safeParse(changes);
  if (!parsed.success) return { ok: false, error: "Couldn't undo." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("undo_month_balances", { p_items: parsed.data });
  if (error) return { ok: false, error: "Couldn't undo." };
  refresh();
  return { ok: true };
}
