"use client";

import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { useToast } from "@/components/toast/toaster";
import { Button, buttonVariants } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";
import { plural } from "@/lib/i18n/core";
import { cn } from "@/lib/utils";
import { resetBalances, undoSyncedBalances } from "../actions/accounts";
import { ToastForm } from "./toast-form";

/**
 * "Reset to Rp 0", under the account cards, with a confirm step. It only changes balances:
 * every transaction stays, and each account gets one silent adjustment that brings it to 0.
 * `count` is how many accounts aren't at 0 (the parent doesn't render this when it's none).
 * A native <details> and a real form, so it works without JavaScript; with it, a toast
 * offers Undo, which removes the adjustments again.
 */
export function ResetBalances({ count }: { count: number }) {
  const { t, tl } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const details = useRef<HTMLDetailsElement>(null);

  const offerUndo = ({ ids: joined }: Record<string, string>) => {
    const ids = joined.split(",").filter(Boolean);
    toast({
      message:
        ids.length === 0
          ? t("Balances are already at Rp 0")
          : t(plural(ids.length, "Reset 1 account to Rp 0", "Reset {n} accounts to Rp 0"), { n: ids.length }),
      duration: 8000,
      action:
        ids.length === 0
          ? undefined
          : {
              label: t("Undo"),
              onClick: async () => {
                const undone = await undoSyncedBalances(ids);
                if (!undone.ok) toast({ message: tl(undone.error), tone: "error" });
                else router.refresh();
              },
            },
    });
  };

  return (
    <details ref={details} className="group">
      <summary
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden",
        )}
      >
        <RotateCcw aria-hidden />
        {t("Reset to Rp 0")}
      </summary>
      <ToastForm action={resetBalances} onSuccess={offerUndo} className="tile mt-2 max-w-prose gap-3 p-4">
        <p className="font-medium text-sm">
          {t(plural(count, "Set 1 account to Rp 0?", "Set {n} accounts to Rp 0?"), { n: count })}
        </p>
        <p className="text-muted-foreground text-sm">
          {t(
            "Your transactions stay. Each account gets one adjustment that brings it to Rp 0, and Undo is there right after.",
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit">{t(plural(count, "Reset 1 account", "Reset {n} accounts"), { n: count })}</Button>
          <Button type="button" variant="ghost" onClick={() => details.current?.removeAttribute("open")}>
            {t("Cancel")}
          </Button>
        </div>
      </ToastForm>
    </details>
  );
}
