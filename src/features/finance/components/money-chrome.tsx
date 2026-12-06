"use client";

import { Download, Landmark, Plus, Settings2, Tags } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SectionTabs, tabClass } from "@/components/section-tabs";
import { Button } from "@/components/ui/button";
import { DisclosureMenu, disclosureItem } from "@/components/ui/disclosure-menu";
import { useT } from "@/lib/i18n/client";
import { isMoneyManagePath, MONEY_MORE_TABS, MONEY_TABS } from "@/lib/sections";
import { cn } from "@/lib/utils";

/** Full-page forms (no-JS fallback for the sheets) get no chrome: they have their own header and back link. */
const isFormPage = (path: string) =>
  path === "/money/new" || path === "/money/sync" || /^\/money\/[^/]+\/edit$/.test(path);
const isTab = (path: string) => [...MONEY_TABS, ...MONEY_MORE_TABS].some((t) => t.href === path.replace(/\/+$/, ""));

/**
 * The shared /money shell: title and actions, a tab bar, and the quick-add bar
 * (on the tabs), so adding works from every tab. The quick-add bar arrives as a
 * server-rendered slot.
 */
export function MoneyChrome({ quick, children }: { quick: React.ReactNode; children: React.ReactNode }) {
  const pathname = usePathname();
  const t = useT();
  if (isFormPage(pathname)) return children;
  const tab = isTab(pathname);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        {tab ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-display font-medium text-3xl tracking-tight md:text-4xl">{t("Money")}</h1>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href="/money/new">
                  <Plus aria-hidden />
                  {t("Add with details")}
                </Link>
              </Button>
              <SetupMenu />
            </div>
          </div>
        ) : null}
        <SectionTabs
          label="Money"
          items={MONEY_TABS}
          more={{ label: "More", items: MONEY_MORE_TABS }}
          extra={
            isMoneyManagePath(pathname) ? (
              <span aria-current="page" className={cn(tabClass, "border-primary")}>
                <Settings2 aria-hidden className="size-4" />
                {t("Setup")}
              </span>
            ) : null
          }
        />
      </div>
      {tab ? quick : null}
      {children}
    </div>
  );
}

/** Setup, not daily use: accounts, categories, import and export. */
function SetupMenu() {
  const t = useT();
  return (
    <DisclosureMenu
      label={t("Accounts, categories, import")}
      summaryClassName="flex min-h-(--hit) min-w-(--hit) items-center justify-center rounded-md border border-border bg-surface-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/30"
      summary={<Settings2 aria-hidden className="size-4" />}
    >
      <Link href="/money/accounts" className={disclosureItem}>
        <Landmark aria-hidden className="size-4 text-muted-foreground" />
        {t("Accounts")}
      </Link>
      <Link href="/money/categories" className={disclosureItem}>
        <Tags aria-hidden className="size-4 text-muted-foreground" />
        {t("Categories")}
      </Link>
      <Link href="/money/import" className={disclosureItem}>
        <Download aria-hidden className="size-4 text-muted-foreground" />
        {t("Import and export")}
      </Link>
    </DisclosureMenu>
  );
}
