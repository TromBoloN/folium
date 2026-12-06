"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { DisclosureMenu, disclosureItem } from "@/components/ui/disclosure-menu";
import { useI18n } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/core";
import { activeTabHref, type SectionTab } from "@/lib/sections";
import { cn } from "@/lib/utils";

export const tabClass =
  "-mb-px flex min-h-(--hit) items-center gap-1.5 border-b-[3px] px-3 py-2 font-medium text-sm outline-none transition-colors duration-(--dur-fast) focus-visible:rounded-md focus-visible:ring-[3px] focus-visible:ring-ring/30";

const tabTone = (current: boolean) =>
  current ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground";

/** "page" on the tab's own URL, "true" on a page below it. */
const currentValue = (pathname: string, tab: SectionTab) =>
  pathname.replace(/\/+$/, "") === tab.href ? "page" : "true";

/**
 * A section's tab bar (School, Money). Plain links, so keyboard and no-JS just
 * work. The active tab (nested routes included, see `matchPrefix`) gets
 * aria-current: "page" on the tab's own URL, "true" below it. On a phone it
 * scrolls sideways and keeps the active tab in view.
 * - `more`: less frequent pages. On a phone they sit behind a menu at the end of the bar
 *   (outside the scrolling list, because a panel inside a scroller would be clipped; while one
 *   of its pages is open, the trigger shows that page's name). From `md` up there is room, so
 *   they are ordinary tabs and the menu isn't drawn.
 * - `extra`: appended as a last tab (Money's "Setup" marker).
 */
export function SectionTabs({
  label,
  items,
  more,
  extra,
}: {
  label: string;
  items: readonly SectionTab[];
  more?: { label: MessageKey; items: readonly SectionTab[] };
  extra?: React.ReactNode;
}) {
  const pathname = usePathname();
  const { t: tr, tl } = useI18n();
  const activeHref = activeTabHref(pathname, items);
  const moreHref = more ? activeTabHref(pathname, more.items) : null;
  const moreCurrent = more?.items.find((item) => item.href === moreHref);
  const active = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (pathname) active.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pathname]);
  const tab = (t: SectionTab, current: boolean, className?: string) => (
    <li key={t.href} className={className}>
      <Link
        ref={current ? active : undefined}
        href={t.href}
        aria-current={current ? currentValue(pathname, t) : undefined}
        className={cn(tabClass, tabTone(current))}
      >
        {tr(t.label)}
      </Link>
    </li>
  );
  return (
    <nav aria-label={tl(label)} data-slot="section-tabs" className="-mx-4 flex px-4 md:mx-0 md:px-0">
      <div className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
        <ul className="flex min-w-max items-center gap-1 border-border-soft border-b">
          {items.map((t) => tab(t, activeHref === t.href))}
          {more?.items.map((t) => tab(t, moreHref === t.href, "hidden md:block"))}
          {extra ? <li>{extra}</li> : null}
        </ul>
      </div>
      {more ? (
        <div className="flex shrink-0 items-end border-border-soft border-b pl-1 md:hidden">
          <DisclosureMenu
            current={Boolean(moreCurrent)}
            summaryClassName={cn(tabClass, tabTone(Boolean(moreCurrent)))}
            summary={
              <>
                {tr(moreCurrent ? moreCurrent.label : more.label)}
                <ChevronDown aria-hidden className="size-4" />
              </>
            }
          >
            {more.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.href === moreHref ? currentValue(pathname, item) : undefined}
                className={disclosureItem}
              >
                {tr(item.label)}
              </Link>
            ))}
          </DisclosureMenu>
        </div>
      ) : null}
    </nav>
  );
}
